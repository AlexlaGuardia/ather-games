// BETA M294 s1 (sprites, 2026-11-29): THE SHIMMER TOOL in the owner gallery (/shimmer/dev?mode=spirits). OWNER, desktop (the gallery
// is desktop-first). Proves: the Shimmer toggle + body/glow pickers change the LIVE model (stage pixels move); Save writes the slot into
// open/shared/shimmers.json (read from disk when --file is given: this box = prod's cwd) and the route's GET; a reload shows the saved
// colours; Done moves "N / M done"; a Mana'mal tints too; a non-owner's GET and POST are refused (403); 0 page errors.
// It saves ONLY to a slot that had no saved shimmer, and removes it again at the end (Alex's own values are never touched).
// Every other non-GET request is stubbed (ather.games is Alex's live save).
//   OWNER_KEY=... npx tsx scripts/m294-shimmer-tool-check.mts [--url https://ather.games] [--file src/app/shimmer/open/shared/shimmers.json] [--shots dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import sharp from 'sharp'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), FILE = flag('--file', ''), KEY = process.env.OWNER_KEY
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const API = `${url}/shimmer/save-shimmers`

// non-owner first: no cookie -> refused
{
  const g = await fetch(API, { redirect: 'manual' }), p = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'base:vulnyx', shimmer: {} }), redirect: 'manual' })
  ok(g.status === 403 && p.status === 403, `non-owner refused: GET ${g.status}, POST ${p.status}`)
  const bad = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'ather_owner=wrong' }, body: '{"id":"base:vulnyx","shimmer":{}}', redirect: 'manual' })
  ok(bad.status === 403, `a wrong owner cookie refused: ${bad.status}`)
}

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let testSlot = ''
let p: Page | null = null
try {
p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1440, height: 1000 })
const P = p
P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
await P.evaluateOnNewDocument('window.__name = (f) => f')
await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
await sleep(1500)
await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
  window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-shimmers')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
  navigator.sendBeacon = () => true })

const getAll = () => P.evaluate(async () => (await (await fetch('/shimmer/save-shimmers', { cache: 'no-store' })).json()).shimmers as Record<string, Record<string, unknown>>)
const panel = () => P.evaluate(() => {
  const e = document.querySelector('[data-shimmer-panel]') as HTMLElement | null, d = e?.dataset ?? {}
  const v = (s: string) => (document.querySelector(s) as HTMLInputElement | null)?.value ?? ''
  const t = (window as unknown as { __shimmerTint?: { patched: number; on: boolean } }).__shimmerTint
  return { slot: d.shimmerPanel ?? '', on: d.shimmerOn, saved: d.shimmerSaved, done: d.shimmerDone, body: v('[data-shimmer-body]'), glow: v('[data-shimmer-glow]'),
    count: (document.querySelector('[data-shimmer-count]') as HTMLElement | null)?.dataset.shimmerCount ?? '', state: document.querySelector('[data-shimmer-state]')?.textContent ?? '',
    patched: t?.patched ?? 0, tintOn: !!t?.on, title: document.querySelector('[data-gallery-title]')?.textContent ?? '' }
})
const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
  const el = document.querySelector(sel) as HTMLInputElement | null; if (!el) return false
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); return true
}, sel, v)
const tap = (sel: string) => P.click(sel).catch(e => ok(false, `tap ${sel}: ${e}`))
/** the stage's pixels (a screenshot of the canvas box), raw rgb */
async function stage(name: string): Promise<Buffer> {
  await sleep(1500)
  const el = await P.$('[data-gallery-state]'); if (!el) return Buffer.alloc(0)
  const buf = await el.screenshot({ type: 'png' }) as Buffer
  if (shots) await sharp(buf).toFile(`${shots}/${name}.png`)
  return sharp(buf).removeAlpha().raw().toBuffer()
}
/** % of the stage's pixels that changed clearly (the model is a small part of the stage, so a mean colour hides it) */
const dist = (a: Buffer, b: Buffer) => { if (!a.length || a.length !== b.length) return 0; let n = 0
  for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) n++
  return 100 * n / (a.length / 3) }
const waitPatched = async () => { const t0 = Date.now(); while (Date.now() - t0 < 90000) { const s = await panel(); if (s.patched > 0 && s.slot) return s; await sleep(1500) } return panel() }

// pick a spirit slot with no saved shimmer (Alex's values are never overwritten)
await P.goto(`${url}/shimmer/dev?mode=spirits&spirit=1`, { waitUntil: 'load', timeout: 240000 })
const before = await getAll()
ok(typeof before === 'object', `GET as owner: ${Object.keys(before).length} saved`)
let n = 1, s = await waitPatched()
while (before[s.slot] && n < 10) { n++; await P.goto(`${url}/shimmer/dev?mode=spirits&spirit=${n}`, { waitUntil: 'load', timeout: 240000 }); s = await waitPatched() }
testSlot = before[s.slot] ? '' : s.slot
ok(!!testSlot, `test slot ${s.slot} (#${n}, ${s.title}) has no saved shimmer`)
ok(s.patched > 0 && s.on === '0' && !s.tintOn, `panel up, ${s.patched} materials hooked, shimmer off`)
const countN = (c: string) => Number(c.split('/')[0]), countM = (c: string) => Number(c.split('/')[1])
ok(countM(s.count) > 20, `count shows ${s.count}`)
const normal = await stage('a-normal')

await tap('[data-shimmer-toggle="shimmer"]')
await setInput('[data-shimmer-body]', '#ff2050'); await setInput('[data-shimmer-amt]', '1')
const red = await stage('b-shimmer-red'), s1 = await panel()
ok(s1.on === '1' && s1.tintOn && s1.body === '#ff2050', `toggle on: ${JSON.stringify(s1)}`)
ok(dist(normal, red) > 0.8, `the model changes LIVE: ${dist(normal, red).toFixed(2)}% of the stage moved`)
await setInput('[data-shimmer-body]', '#20ff60')
const green = await stage('c-shimmer-green')
ok(dist(red, green) > 0.8, `a new body colour moves it again: ${dist(red, green).toFixed(2)}%`)
await setInput('[data-shimmer-glow]', '#ff00ff'); await setInput('[data-shimmer-glowi]', '4')
const glow = await stage('d-shimmer-glow')
ok(dist(green, glow) > 0.3, `the glow picker moves it: ${dist(green, glow).toFixed(2)}%`)
await tap('[data-shimmer-toggle="normal"]')
const back = await stage('e-normal-again')
// her idle moves her, so pixel-for-pixel says little here: count her own warm (gold) pixels instead
const warm = (x: Buffer) => { let n = 0; for (let i = 0; i < x.length; i += 3) if (x[i] - x[i + 2] > 70 && x[i + 1] - x[i + 2] > 40) n++; return n }
ok(Math.abs(warm(back) - warm(normal)) < 0.25 * warm(normal) && warm(glow) < 0.5 * warm(normal), `Normal = her own colours again: warm px normal ${warm(normal)}, shimmer ${warm(glow)}, back ${warm(back)}`)
await tap('[data-shimmer-toggle="shimmer"]')

// save
await tap('[data-shimmer-save]')
let sv = await panel(); { const t0 = Date.now(); while (sv.saved !== '1' && Date.now() - t0 < 20000) { await sleep(500); sv = await panel() } }
ok(sv.saved === '1', `Save: ${sv.state}`)
const after = await getAll()
const e = after[testSlot] as { body?: string; glow?: string; glowI?: number; amt?: number; done?: boolean } | undefined
ok(!!e && e.body === '#20ff60' && e.glow === '#ff00ff' && e.glowI === 4 && e.amt === 1, `the route has it: ${JSON.stringify(e)}`)
if (FILE) { const disk = JSON.parse(readFileSync(FILE, 'utf-8')); ok(JSON.stringify(disk[testSlot]) === JSON.stringify(e), `the repo JSON has it (${FILE})`) }

// done -> count
const c0 = countN(sv.count)
await tap('[data-shimmer-donebox]')
let sd = await panel(); { const t0 = Date.now(); while (countN(sd.count) === c0 && Date.now() - t0 < 20000) { await sleep(500); sd = await panel() } }
ok(sd.done === '1' && countN(sd.count) === c0 + 1, `Done ticks the count: ${sv.count} -> ${sd.count}`)

// reload keeps it
await P.reload({ waitUntil: 'load', timeout: 240000 })
let r = await waitPatched(); { const t0 = Date.now(); while (r.body !== '#20ff60' && Date.now() - t0 < 30000) { await sleep(1000); r = await panel() } }
ok(r.slot === testSlot && r.body === '#20ff60' && r.glow === '#ff00ff' && r.saved === '1' && r.done === '1', `reload: ${r.slot} body ${r.body} glow ${r.glow} saved ${r.saved} done ${r.done} (${r.count})`)
const rn = await stage('f-reload-normal')
await tap('[data-shimmer-toggle="shimmer"]')
const rs = await stage('g-reload-shimmer')
ok(dist(rn, rs) > 0.8 && dist(rs, glow) < dist(rs, rn), `reload + Shimmer shows the saved colours (${dist(rn, rs).toFixed(2)}% from normal, ${dist(rs, glow).toFixed(2)}% from the saved look)`)

// a Mana'mal tints too (live only, not saved)
const mid = await P.evaluate(() => (document.querySelector('[data-manamal-row]') as HTMLElement | null)?.dataset.manamalRow ?? '')
await tap(`[data-manamal-row="${mid}"]`)
let m = await panel(); { const t0 = Date.now(); while (!m.slot.startsWith('manamal:') && Date.now() - t0 < 60000) { await sleep(1000); m = await panel() } }
await sleep(4000)
await tap('[data-shimmer-toggle="normal"]'); const mn = await stage('h-manamal-normal')
await tap('[data-shimmer-toggle="shimmer"]'); await setInput('[data-shimmer-body]', '#2040ff'); await setInput('[data-shimmer-amt]', '1')
const ms = await stage('i-manamal-shimmer'); m = await panel()
ok(m.slot === `manamal:${mid}` && m.patched > 0 && dist(mn, ms) > 0.5, `Mana'mal ${mid}: ${m.patched} hooked, live tint ${dist(mn, ms).toFixed(2)}% moved`)
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally {
  // remove the test entry (it was empty before)
  if (testSlot && p) {
    const out = await p.evaluate(async (id: string) => (await fetch('/shimmer/save-shimmers', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, remove: true }) })).status, testSlot).catch(e => String(e))
    console.log(`cleanup: removed ${testSlot} -> ${out}`)
    if (FILE) ok(!(testSlot in JSON.parse(readFileSync(FILE, 'utf-8'))), 'cleanup: the repo JSON no longer has the test slot')
  }
  await br.close()
}
console.log(fails ? `FAILS: ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
