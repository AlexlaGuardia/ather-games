// BETA M402 s6 on prod, OWNER (box), desktop 1280x800: THE SPINE'S ACT 6, Greg folds the keeper's garden. NOTHING IS SAVED
// to the server (every non-GET answered locally).
//   NO FLAG: a keeper at the live fold (Lamps Out thanked) still gets the live fold offer (FOLD_TEXT.offer + ask), unchanged.
//   ?spine=1&spinejump=6 (owner): spine act 6 -> E at Greg: greg.t6.fold.1 (+ scene) .. .3, gift.1 (+ scene) .. .4 word for word
//   (spine-fold-lines.ts = 12-03k), the three gifts in the bag ONCE (Health Salve x3, the bundle, the alchemy set), table.1, the
//   M282 chain (grimoire.1-4, seeds pick, bed.1-2), bed.3, close, btw.1-3 (Lingston named), "To my garden" -> the plot; marker
//   table -> tablet -> planters (window.__spine), spine act 7 (target atc), the garden on the map (tut folded); a re-talk never
//   refolds or regifts. 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m402s6-fold-check.mts [--url https://ather.games] [--out docs/looks/m402-s6-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { FOLD_TEXT } from '../src/app/shimmer/open/ather/garden-fold'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { GLADE_LINES } from '../src/app/shimmer/open/ather/glade-tutorial-lines'
import { FOLD_LINES, FOLD_SCRIPT, CLOSE_SCRIPT, FOLD_SCENE, GIFT_SCENE } from '../src/app/shimmer/open/shared/spine-fold-lines'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m402-s6-2026-12-04'), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const L = (id: string) => FOLD_LINES[id] ?? GLADE_LINES[id]?.text ?? (() => { throw new Error(`no line ${id}`) })()
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => { errs.push(String(e).slice(0, 200)); console.log('PAGEERROR', String((e as Error).stack ?? e).slice(0, 600)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true })
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const S = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__spine?.[f]?.(...a), fn, args) as Promise<any>
  const bubble = () => p.evaluate(() => { const b = document.querySelector('[data-talk-bubble]'); if (!b) return null; const sc = b.querySelector('[data-talk-scene]')?.textContent ?? ''; return (b.firstElementChild?.textContent ?? '').slice(sc.length) }) as Promise<string | null>
  const scene = () => p.evaluate(() => document.querySelector('[data-talk-bubble] [data-talk-scene]')?.textContent ?? '') as Promise<string>
  const opts = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].map(e => (e.textContent ?? '').replace(/^›/, '').replace(/short$/i, '').trim())) as Promise<string[]>
  const pick = async (label: string) => { const r = await p.evaluate((l: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('[data-talk-option]')].find(e => (e.textContent ?? '').includes(l)); b?.click(); return !!b }, label); await sleep(700); return r }
  const store = (suffix: string) => p.evaluate((s: string) => { const k = Object.keys(localStorage).find(x => x.endsWith(s)); return k ? JSON.parse(localStorage.getItem(k) ?? 'null') : null }, suffix) as Promise<any>
  const count = async (id: string) => { const inv = await store('open.inv.v1'); let n = 0; for (const s of inv?.slots ?? []) if (s?.id === id) n += s.n ?? s.count ?? 1; return n }
  const greg = async () => { await A('open', 'greg'); await poll(async () => !!(await bubble()), 10000); await sleep(400); return (await bubble()) ?? '' }
  const closeTalk = async () => { await p.keyboard.press('Escape'); await sleep(500); if (await p.$('[data-talk-choices]')) { await pick(ANSWERS.bye); await sleep(500) } }
  const hear = async () => { await poll(async () => !!(await bubble()), 6000); return (await bubble()) ?? '' }

  // ── born, no flag ──
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 })
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 60000)) {
    await sleep(800)
    await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('button')) if (/^BE BORN/i.test((e.innerText ?? '').trim())) { e.click(); break } })
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await p.evaluate(() => (document.querySelector('[data-creator-done]') as HTMLElement | null)?.click()); await passBirthKit(p, 15000)
  }
  await sleep(1500); await dismissStartCard(p).catch(() => {})
  ok(await poll(async () => (await A('zone')) === 'glade', 60000), `born in the Glade (zone ${await A('zone')})`)
  await sleep(2500)
  // NO FLAG: the live fold, as today (a keeper back from Lamps Out)
  await p.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith('open.tutorial.v1'))!; const o = JSON.parse(localStorage.getItem(k)!)
    Object.assign(o, { greg: { welcome: true, moglins: true, spirits: true, wilds: true }, fs: 'done', m70: 'thanked', folded: false }); localStorage.setItem(k, JSON.stringify(o)) })
  await A('grant', 130); await sleep(500)
  let g = await greg()
  ok(g === FOLD_TEXT.offer && (await opts()).includes(FOLD_TEXT.ask), `no flag: Greg's live fold offer unchanged ("${g.slice(0, 50)}" / ${(await opts()).join(' | ')})`)
  ok(!(await p.evaluate(() => !!(window as any).__spine?.flag?.())), 'no flag: the spine is off')
  await p.screenshot({ path: `${out}/a-noflag-live-fold.png` })
  await closeTalk()

  // ── ?spine=1&spinejump=6 ──
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=1&spinejump=6`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => !p.url().includes('spinejump') && (await S('state'))?.act === 6, 120000), `spinejump=6 (owner): spine act 6 (${JSON.stringify(await S('state'))?.slice(0, 120)})`)
  await sleep(1500); await dismissStartCard(p).catch(() => {})
  ok(await poll(async () => (await A('zone')) === 'glade', 60000), `in the Glade (zone ${await A('zone')})`)
  const tut0 = await store('open.tutorial.v1')
  ok(tut0?.folded === false && tut0?.mapOpen?.brightstead === 'open', `act 6 starts unfolded, Brightstead open (${JSON.stringify({ f: tut0?.folded, m: tut0?.mapOpen })})`)
  await A('grant', 130); await sleep(500)
  const salve0 = await count('potion:health:D'), desk0 = await count('alc_desk')
  await sleep(2500)
  g = await greg()
  const heard: string[] = [g]; let scenes: string[] = [await scene()]
  for (let k = 1; k < FOLD_SCRIPT.length; k++) { await pick(ANSWERS.more); heard.push(await hear()); scenes.push(await scene()); if (k === 3) await p.screenshot({ path: `${out}/b-fold-gifts.png` }) }
  ok(heard.join('|') === FOLD_SCRIPT.map(L).join('|'), `12-03k fold.1-3, gift.1-4, table.1 word for word (${heard.map(s => s.slice(0, 14)).join(' | ')})`)
  ok(scenes[0].includes(FOLD_SCENE) && scenes[3].includes(GIFT_SCENE), 'the fold scene on fold.1, the gift scene on gift.1')
  const tut1 = await store('open.tutorial.v1'), sp1 = await S('state')
  ok(tut1?.folded === true && sp1?.gifted === true, `folded + gifted (${tut1?.folded}/${sp1?.gifted})`)
  const salve1 = await count('potion:health:D'), plank1 = await count('goldwood_plank')
  ok(salve1 === salve0 + 3 && plank1 >= 10, `draughts + bundle in the bag (Health Salve ${salve0} -> ${salve1}, planks ${plank1})`)
  const invIds = ((await store('open.inv.v1'))?.slots ?? []).filter(Boolean).map((s: any) => s.id) as string[]
  ok(invIds.some(i => /alc|desk/i.test(i)), `the alchemy basics in the bag (${invIds.filter(i => /alc|desk/i.test(i)).join(',')})`)
  // the M282 chain
  await pick(ANSWERS.more); const gr: string[] = [await hear()]
  for (let k = 0; k < 3; k++) { await pick(ANSWERS.more); gr.push(await hear()) }
  ok(gr.join('|') === [1, 2, 3, 4].map(n => L(`greg.grimoire.${n}`)).join('|'), 'then greg.grimoire.1-4 (the tablet)')
  await pick(ANSWERS.more); await hear(); await pick(ANSWERS.more); await hear(); await pick(ANSWERS.more)
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="seed-pick"]')), 8000), 'the seed pick panel')
  const seed = await p.evaluate(() => document.querySelector<HTMLButtonElement>('button[data-seed]')?.dataset.seed ?? '')
  await p.evaluate((s: string) => (document.querySelector(`button[data-seed="${s}"]`) as HTMLButtonElement)?.click(), seed); await sleep(700)
  await p.evaluate(() => (document.querySelector('[data-seed-confirm] button') as HTMLButtonElement)?.click()); await sleep(900)
  ok((await hear()) === L('greg.seeds.react'), 'greg.seeds.react')
  await pick(ANSWERS.more); ok((await hear()) === L('greg.bed.1'), 'greg.bed.1 (the spirit planter)')
  await pick(ANSWERS.more); ok((await hear()) === L('greg.bed.2'), 'greg.bed.2')
  ok((await opts()).join() === ANSWERS.more, `bed.2 runs on under the spine (${(await opts()).join(' / ')})`)
  const cl: string[] = []
  for (let k = 0; k < CLOSE_SCRIPT.length; k++) { await pick(ANSWERS.more); cl.push(await hear()); if (k === 3) await p.screenshot({ path: `${out}/c-btw-lingston.png` }) }
  ok(cl.join('|') === CLOSE_SCRIPT.map(L).join('|'), `bed.3, close, btw.1-3 word for word (${cl.map(s => s.slice(0, 14)).join(' | ')})`)
  ok((await S('state'))?.told === true && (await S('target')) === 'table', `told: the marker on the planning table (${await S('target')})`)
  ok((await opts()).join() === FOLD_TEXT.go, `then "${FOLD_TEXT.go}"`)
  await pick(FOLD_TEXT.go)
  ok(await poll(async () => (await A('zone')) === 'plot', 40000), `home (zone ${await A('zone')})`)
  await sleep(4000)
  // the garden pieces, in turn
  const tb = await A('tableSpot') as { x: number; z: number } | null
  const tspot = await S('spot', 'table')
  ok(!!tb && !!tspot && Math.hypot(tspot.x - tb.x, tspot.z - tb.z) < 0.01, `marker spot = the planning table (${JSON.stringify(tspot)})`)
  await p.screenshot({ path: `${out}/d-marker-table.png` })
  await A('plotAt', tb!.x + 1.5, tb!.z + 1.5, 0)
  ok(await poll(async () => (await S('target')) === 'tablet', 15000), `at the table: the marker moves to the grimoire tablet (${await S('target')})`)
  ok(await A('placeAt', 'grimoire_pedestal', tb!.x + 7, tb!.z), 'the tablet placed (from the bag)')
  ok(await poll(async () => !!(await S('spot', 'tablet')), 5000), `marker spot = the tablet (${JSON.stringify(await S('spot', 'tablet'))})`)
  await sleep(1500); await p.screenshot({ path: `${out}/e-marker-tablet.png` })
  await A('plotAt', tb!.x + 7, tb!.z + 1.5, 0)
  ok(await poll(async () => (await S('target')) === 'planters', 15000), `at the tablet: the marker moves to the spirit planter (${await S('target')})`)
  ok(await A('placeAt', 'spirit_planter', tb!.x - 7, tb!.z), 'the spirit planter placed (from the bag)')
  await sleep(1500); await p.screenshot({ path: `${out}/f-marker-planters.png` })
  await A('plotAt', tb!.x - 7, tb!.z + 1.5, 0)
  ok(await poll(async () => (await S('state'))?.act === 7, 15000), `all three reached: spine act 7 (${JSON.stringify(await S('state'))?.slice(0, 80)})`)
  ok((await S('target')) === 'atc', `act 7 target = atc (toward Lingston) (${await S('target')})`)
  // the map lists the garden (M403: placesOpen garden = folded, on the strict order)
  await A('open', 'gate'); await sleep(2500)
  const mapText = await p.evaluate(() => document.body.innerText)
  ok((await store('open.tutorial.v1'))?.folded === true && /garden/i.test(mapText), 'the fold map lists the garden')
  await p.screenshot({ path: `${out}/g-map-garden.png` })
  await p.keyboard.press('Escape'); await sleep(600)
  // re-talk: never refolds or regifts
  const salve2 = await count('potion:health:D')
  g = await greg(); await closeTalk()
  ok(!FOLD_SCRIPT.map(L).includes(g) && (await count('potion:health:D')) === salve2, `a re-talk: no fold lines, no second gifts ("${g.slice(0, 40)}")`)
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
await br.close()
console.log(fails ? `M402 s6: ${fails} FAIL` : 'M402 s6: ALL PASS')
process.exit(fails ? 1 : 0)
