// BETA M304 s1 (assets, 2026-11-29): THE ASSET LEDGER page /shimmer/dev/assets. OWNER, 1280x800 (desktop only since M305), box browser (no 3D on the page).
// Page loads, counts render for every ledger area + TOTAL, audio counts render from sounds.json (matching the sounds route), the
// first-30 filter narrows, a status flip through the page saves and survives a reload, then it is flipped back (the file ends
// byte-identical), the route 403s without the owner cookie, 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m304-assets-ledger-check.mts [--url https://ather.games] [--out docs/looks/m304-2026-11-29]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { ASSET_AREAS } from '../src/app/shimmer/open/shared/assets-ledger'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), KEY = process.env.OWNER_KEY
const out = flag('--out', 'docs/looks/m304-2026-11-30'); mkdirSync(out, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const ID = 'spirit-biped-rig'
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let restore: (() => Promise<unknown>) | null = null
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await sleep(1000); errs.length = 0
  const get = () => p.evaluate(async () => {
    const r = await fetch('/shimmer/save-asset-status', { cache: 'no-store' })
    return { status: r.status, assets: ((await r.json().catch(() => ({}))) as { assets?: { id: string; status: string }[] }).assets ?? [] }
  })
  const g0 = await get(), was = g0.assets.find(a => a.id === ID)?.status
  ok(g0.status === 200 && g0.assets.length >= 50 && !!was, `owner GET reads the ledger (${g0.assets.length} entries, ${ID} = ${was})`)
  restore = () => p.evaluate(async (id: string, s: string) => (await fetch('/shimmer/save-asset-status', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, status: s }) })).status, ID, was!)

  const anon = await (await br.createBrowserContext()).newPage()
  await anon.goto(`${url}/`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  const a = await anon.evaluate(async () => [(await fetch('/shimmer/save-asset-status')).status,
    (await fetch('/shimmer/save-asset-status', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'tidepalm', status: 'done' }) })).status])
  ok(a[0] === 403 && a[1] === 403, `non-owner: GET ${a[0]}, POST ${a[1]}`)
  await anon.close()
  const bad = await p.evaluate(async () => (await fetch('/shimmer/save-asset-status', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'tidepalm', status: 'nope' }) })).status)
  ok(bad === 400, `owner: a bad status is refused (${bad})`)

  const open = async () => {
    await p.goto(`${url}/shimmer/dev/assets`, { waitUntil: 'networkidle2', timeout: 120000 }); await dismissStartCard(p).catch(() => false)
    await p.waitForFunction(() => document.body.innerText.includes('Live file.'), { timeout: 30000, polling: 300 }).catch(() => {})
    await sleep(800)
  }
  await open()
  ok(await p.evaluate(() => document.body.innerText.includes('Live file.')), 'the page reads the live file (route GET)')
  const areaRows = await p.evaluate(() => [...document.querySelectorAll('[data-area-row]')].map(e => (e as HTMLElement).dataset.areaRow))
  ok(ASSET_AREAS.every(x => areaRows.includes(x)) && areaRows.includes('TOTAL'), `counts render for every area + TOTAL (${areaRows.length} rows)`)
  const tot = await p.evaluate(() => Number(document.querySelector('[data-area-row="TOTAL"] [data-c="total"]')?.textContent))
  ok(tot === g0.assets.length, `TOTAL = ledger size (${tot} vs ${g0.assets.length})`)
  const snd = await p.evaluate(async () => ((await (await fetch('/shimmer/save-sound-vote', { cache: 'no-store' })).json()) as { sounds: { status: string }[] }).sounds)
  const audioNeeded = await p.evaluate(() => Number(document.querySelector('[data-audio-row="TOTAL"] [data-c="needed"]')?.textContent))
  const audioRows = await p.evaluate(() => document.querySelectorAll('[data-audio-row]').length)
  ok(audioRows >= 2 && audioNeeded === snd.filter(s => s.status === 'needed').length, `audio counts from sounds.json (${audioRows} rows, needed ${audioNeeded} = ${snd.filter(s => s.status === 'needed').length})`)
  // M304 s2: music (the Suno takes, read live from sounds.json) shows in its own row, and every audio row sums to its total
  const music = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-audio-row="music"] [data-c]')].map(e => [(e as HTMLElement).dataset.c, Number(e.textContent)])) as Record<string, number>)
  const mWant = (s: string) => snd.filter(x => (x as unknown as { area: string }).area === 'music' && x.status === s).length
  ok(music.total > 0 && music.proposed === mWant('proposed') && music.needed === mWant('needed') && music.total === snd.filter(x => (x as unknown as { area: string }).area === 'music').length,
    `music row from sounds.json (proposed ${music.proposed} = ${mWant('proposed')}, needed ${music.needed} = ${mWant('needed')}, all ${music.total})`)
  const sums = await p.evaluate(() => [...document.querySelectorAll('[data-audio-row]')].every(r => { const n = (c: string) => Number(r.querySelector(`[data-c="${c}"]`)?.textContent);
    return n('needed') + n('proposed') + n('yay') + n('nay') === n('total') }))
  ok(sums, 'every audio row sums to its total (needed + proposed + yay + nay)')
  await p.screenshot({ path: `${out}/a-counts-1280.png` })
  await p.screenshot({ path: `${out}/b-list-1280.png`, fullPage: true })

  const allCards = await p.evaluate(() => document.querySelectorAll('[data-asset]').length)
  await p.click('[data-first30]'); await sleep(300)
  const f30 = await p.evaluate(() => document.querySelectorAll('[data-asset]').length)
  const f30want = g0.assets.filter(x => (x as unknown as { first30: boolean }).first30).length
  ok(f30 > 0 && f30 < allCards && f30 === f30want, `first-30 filter narrows (${allCards} -> ${f30}, ledger says ${f30want})`)
  await p.screenshot({ path: `${out}/c-first30-1280.png` })
  await p.click('[data-first30]'); await sleep(300)

  const target = was === 'review' ? 'art-locked' : 'review'
  await p.evaluate((id: string, s: string) => (document.querySelector(`[data-asset="${id}"] [data-set="${s}"]`) as HTMLElement | null)?.click(), ID, target)
  await p.waitForFunction(() => /Saved\.|Not saved/.test(document.querySelector('[data-said]')?.textContent ?? ''), { timeout: 15000 }).catch(() => {})
  const said = await p.evaluate(() => document.querySelector('[data-said]')?.textContent ?? '')
  ok(said.includes(`${ID} = ${target}. Saved.`), `the page flip saves (${said})`)
  await p.screenshot({ path: `${out}/d-flipped-1280.png` })
  await open()
  const after = await p.evaluate((id: string) => document.querySelector(`[data-asset="${id}"] [data-status]`)?.textContent, ID)
  ok(after === target, `the flip survives a reload (${ID} = ${after})`)
  await p.evaluate((id: string, s: string) => (document.querySelector(`[data-asset="${id}"] [data-set="${s}"]`) as HTMLElement | null)?.click(), ID, was!)
  await p.waitForFunction((s: string) => (document.querySelector('[data-said]')?.textContent ?? '').includes(`= ${s}. Saved.`), { timeout: 15000 }, was!).catch(() => {})
  const back = (await get()).assets.find(x => x.id === ID)?.status
  ok(back === was, `flipped back through the page (${ID} = ${back})`)
  if (back === was) restore = null
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} catch (e) { console.log('FAIL threw', e); fails++ }
finally { if (restore) console.log('restore status', await restore().catch(e => String(e))); await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
