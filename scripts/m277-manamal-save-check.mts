// BETA M277 s2 (assets, 2026-11-29): THE MANA'MAL SIZE DIAL SAVES SERVER-SIDE (open/shared/manamal-sizes.json), like the M294 shimmers.
// OWNER, desktop. Phase 1 (default): change a size, Save, reload with this browser's storage CLEARED -> kept (the server's); a
// different value in this browser is OFFERED, not dropped; the route 403s without the owner cookie; the entry is REMOVED at the end
// (an id Alex already saved is never touched: the check picks an unsaved one, and restores a prior value if it must).
// Phase 2 (--game): the GAME reads it: the companion on the companions preview draws at the saved height (needs the entry committed + built).
//   OWNER_KEY=... npx tsx scripts/m277-manamal-save-check.mts [--url https://ather.games] [--id embermole] [--game]
import puppeteer, { type Page } from 'puppeteer-core'
import { MANAMAL_MODELS } from '../src/app/shimmer/open/shared/manamal-models'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), KEY = process.env.OWNER_KEY, GAME = process.argv.includes('--game')
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let cleanup: (() => Promise<void>) | null = null
try {
const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1440, height: 900 })
p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await sleep(1500); errs.length = 0
const api = (method: string, body?: unknown) => p.evaluate(async (m: string, b: unknown) => {
  const r = await fetch('/shimmer/save-manamal-sizes', { method: m, cache: 'no-store', headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined })
  return { status: r.status, json: await r.json().catch(() => ({})) as { sizes?: Record<string, number>; error?: string } }
}, method, body)
const tbl = MANAMAL_MODELS as Record<string, { h: number }>
const before = (await api('GET')).json.sizes ?? {}
ok(typeof before === 'object', `owner GET reads the file (${Object.keys(before).length} saved)`)
const ID = flag('--id', Object.keys(tbl).find(k => before[k] == null) ?? Object.keys(tbl)[0]), H = tbl[ID].h, MSLOT = `manamal:${ID}`

if (GAME) {
  const want = before[ID] ?? H
  await p.goto(`${url}/shimmer/open/preview/companions?id=${ID}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction((id: string) => ((window as any).__manamalModel?.mounted?.[id] ?? 0) > 0, { timeout: 120000, polling: 1000 }, ID).catch(() => {})
  const h = await p.evaluate((id: string) => (window as any).__manamalModel?.h?.[id] ?? -1, ID)
  ok(Math.abs(h - want) < 0.0005, `game: ${ID} draws at ${h} m (${before[ID] != null ? 'Alex\'s saved' : 'the table\'s'} ${want})`)
} else {
  cleanup = async () => { await api('POST', before[ID] != null ? { id: ID, h: before[ID] } : { id: ID, remove: true }) }
  // non-owner: no cookie -> 403 (a fresh context has none)
  const anon = await (await br.createBrowserContext()).newPage()
  await anon.goto(`${url}/`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  const r403 = await anon.evaluate(async () => { const r = await fetch('/shimmer/save-manamal-sizes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'drifthorn', h: 0.1 }) }); return r.status })
  const g403 = await anon.evaluate(async () => (await fetch('/shimmer/save-manamal-sizes')).status)
  ok(r403 === 403 && g403 === 403, `non-owner: POST ${r403}, GET ${g403}`)
  await anon.close()
  ok((await api('POST', { id: ID, h: 99 })).status === 400 && (await api('POST', { id: 'nope', h: 0.5 })).status === 400, 'owner: a bad height / an unknown Mana\'mal is refused (400)')

  await p.goto(`${url}/shimmer/dev?mode=spirits&spirit=55`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForSelector(`[data-manamal-row="${ID}"]`, { timeout: 120000 })
  await p.click(`[data-manamal-row="${ID}"]`); await sleep(1500)
  const st = () => p.evaluate(() => { const e = document.querySelector('[data-gallery-size]') as HTMLElement | null, sv = document.querySelector('[data-gallery-size-save]') as HTMLElement | null
    return { slot: e?.dataset.gallerySize ?? '', scale: Number(e?.dataset.galleryScale ?? 0), saved: sv?.dataset.gallerySizeSaved ?? '', stray: !!document.querySelector('[data-gallery-size-stray]'), state: document.querySelector('[data-gallery-size-state]')?.textContent ?? '' } })
  const setSlider = (v: number) => p.evaluate((v: number) => { const el = document.querySelector('[data-gallery-size-slider]') as HTMLInputElement; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })) }, v)
  const s0 = await st(); ok(s0.slot === MSLOT, `${ID} is on the dial (slot ${s0.slot}, x${s0.scale})`)
  await setSlider(1.5); await sleep(300)
  ok((await st()).saved === 'false', 'a changed size reads Save (unsaved)')
  await p.click('[data-gallery-size-save]'); await sleep(1500)
  const s1 = await st(), srv = (await api('GET')).json.sizes ?? {}
  ok(Math.abs((srv[ID] ?? 0) - Math.round(H * 1.5 * 1000) / 1000) < 0.0006 && s1.saved === 'true', `Save: the file has ${ID} = ${srv[ID]} (h ${H} x1.5), button reads Saved (${s1.state})`)
  // reload with this browser's storage cleared: the server's value comes back
  await p.evaluate(() => { try { localStorage.removeItem('open:gallery-size.v1') } catch { /* */ } })
  await p.reload({ waitUntil: 'load', timeout: 240000 }); await p.waitForSelector(`[data-manamal-row="${ID}"]`, { timeout: 120000 }); await p.click(`[data-manamal-row="${ID}"]`); await sleep(2000)
  const s2 = await st(); ok(s2.slot === MSLOT && Math.abs(s2.scale - 1.5) < 0.006 && s2.saved === 'true', `reload (storage cleared): the saved x${s2.scale} is back, read Saved`)
  // a different value left in this browser is OFFERED
  await p.evaluate((slot: string) => { try { localStorage.setItem('open:gallery-size.v1', JSON.stringify({ [slot]: 1.2 })) } catch { /* */ } }, MSLOT)
  await p.reload({ waitUntil: 'load', timeout: 240000 }); await p.waitForSelector(`[data-manamal-row="${ID}"]`, { timeout: 120000 }); await p.click(`[data-manamal-row="${ID}"]`); await sleep(2000)
  const s3 = await st(); ok(s3.stray && Math.abs(s3.scale - 1.5) < 0.006, `this browser's other value (x1.2) is offered, the server's x${s3.scale} stands`)
  await p.click('[data-gallery-size-stray]'); await sleep(400)
  const s4 = await st(); ok(Math.abs(s4.scale - 1.2) < 0.006 && s4.saved === 'false' && !s4.stray, `taking it: x${s4.scale}, unsaved until Save`)
  // reset + Save clears the entry (the table's h stands)
  await p.click('[data-gallery-size-reset]'); await sleep(300); await p.click('[data-gallery-size-save]'); await sleep(1500)
  const after = (await api('GET')).json.sizes ?? {}
  ok(after[ID] == null, `Reset + Save clears ${ID} from the file`)
  await cleanup(); cleanup = null
  const fin = (await api('GET')).json.sizes ?? {}
  ok(JSON.stringify(fin) === JSON.stringify(before), 'the file is back as it was (the test entry removed)')
}
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs[0] : ''}`)
} finally { try { await cleanup?.() } catch { /* */ } await br.close() }
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
