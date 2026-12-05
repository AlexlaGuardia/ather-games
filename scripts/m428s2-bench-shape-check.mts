// BETA M428 s2 (Alex 12-05: "Firewall is a LINE"): the Move Workbench's wall SHAPE. OWNER, desktop 1280x800, this box (prod's cwd).
// Proves: on Firewall (Targeting = Location) the top section shows Shape (Disc / Line; Line is Firewall's own, marked ·) with Length +
// Width sliders; the preview lays the look along a line across the caster's facing at the target spot (window.__moveBench.plan.line:
// ends at x = -len/2 and +len/2, z = 6); Length moves the ends; Disc drops the line (one burst at the spot); a projectile pick hides
// Shape. --save: Firewall saved Shape Line, Length L, Width W (Alex's look kept), read back from the route and --file.
// Before s2: no [data-wall-shape], no plan.line: 2 / 3 / 4 fail.
//   OWNER_KEY=... npx tsx scripts/m428s2-bench-shape-check.mts [--url https://ather.games] [--shots dir] [--save --len 9 --width 1.8 --file src/app/shimmer/open/shared/move-fx.json]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', ''), FILE = flag('--file', ''), KEY = process.env.OWNER_KEY
const SAVE = process.argv.includes('--save'), LEN = Number(flag('--len', '9')), WID = Number(flag('--width', '1.8')), MOVE = 'keeper:firewall'
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
type Line = { ang: number; len: number; w: number; spots: number; ends: { x: number; z: number }[] }
type Plan = { targeting: string; emits: number; line?: Line | null }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const P: Page = await (await br.createBrowserContext()).newPage(); await P.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  P.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await P.evaluateOnNewDocument('window.__name = (f) => f')
  await P.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  await P.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-moves')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true })
  const waitFor = async (f: () => Promise<boolean>, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
  const shot = (n: string) => shots ? P.screenshot({ path: `${shots}/${n}.jpg`, type: 'jpeg', quality: 82 }) : Promise.resolve()
  const plan = () => P.evaluate(() => ((window as unknown as { __moveBench?: { plan?: unknown } }).__moveBench?.plan ?? null)) as Promise<Plan | null>
  const setInput = (sel: string, v: string) => P.evaluate((sel: string, v: string) => {
    const el = document.querySelector(sel) as HTMLInputElement | null; if (!el) return false
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); return true
  }, sel, v)
  const tap = (sel: string) => P.evaluate((sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; e?.click(); return !!e }, sel)
  await P.goto(`${url}/shimmer/dev/move-bench`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
  await dismissStartCard(P).catch(() => {})
  ok(await waitFor(async () => !!(await plan()) && await P.evaluate(() => document.querySelectorAll('[data-move]').length > 0), 120000), '1. the workbench opened and plays')
  ok(await tap(`[data-move="${MOVE}"]`), `1. picked ${MOVE}`); await sleep(1500)
  await tap('[data-targeting="location"]'); await sleep(1200)
  const ui = await P.evaluate(() => { const s = document.querySelector('[data-move-setup] [data-wall-shape]')
    return { on: !!s, shape: s?.getAttribute('data-wall-shape'), picks: [...(s?.querySelectorAll('[data-shape-pick]') ?? [])].map(b => b.textContent),
      len: !!s?.querySelector('[data-knob="lineLen"]'), wid: !!s?.querySelector('[data-knob="lineWidth"]'), text: (s?.textContent ?? '').replace(/\s+/g, ' ') } })
  console.log('   ui', JSON.stringify(ui))
  ok(ui.on && ui.picks.length === 2 && ui.picks[0]?.startsWith('Disc') && ui.picks[1]?.startsWith('Line'), `2. Shape: ${ui.picks.join(' | ')}`)
  ok(ui.shape === 'line' && ui.len && ui.wid && /Length/.test(ui.text) && /Width/.test(ui.text), `2. Firewall is a Line by its own data, with Length + Width (${ui.text})`)
  const L0 = (await plan())?.line
  console.log('   line', JSON.stringify(L0))
  const across = (l?: Line | null) => !!l && l.ends.every(q => Math.abs(q.z - 6) < 0.01) && Math.abs(Math.abs(l.ends[0].x - l.ends[1].x) - l.len) < 0.01
  ok(across(L0) && L0!.spots >= 3, `3. preview: the look laid along a line across the caster's facing at the target spot (${L0?.spots} spots, ${L0?.len} m)`)
  await shot('bench-a-line')
  await setInput('[data-knob="lineLen"]', '16'); await setInput('[data-knob="lineWidth"]', '3'); await sleep(1200)
  const L1 = (await plan())?.line
  ok(across(L1) && L1!.len === 16 && L1!.w === 3, `3. Length 16 / Width 3 move the ends (${JSON.stringify(L1?.ends)}, w ${L1?.w})`)
  await shot('bench-b-line-16x3')
  await tap('[data-shape-pick="disc"]'); await sleep(1200)
  const D = await plan()
  ok(!D?.line && !(await P.evaluate(() => !!document.querySelector('[data-knob="lineLen"]'))), `4. Disc: no line, no Length / Width (${JSON.stringify(D?.line)})`)
  await shot('bench-c-disc')
  await tap('[data-targeting="projectile"]'); await sleep(600)
  ok(!(await P.evaluate(() => !!document.querySelector('[data-wall-shape]'))), '4. Projectile: no Shape')
  await tap('[data-act="revert"]'); await sleep(800)
  if (SAVE) {
    const orig = await P.evaluate(async (m: string) => (await (await fetch('/shimmer/save-moves', { cache: 'no-store' })).json()).moves?.[m] ?? null, MOVE) as Record<string, unknown> | null
    await tap(`[data-move="${MOVE}"]`); await sleep(800)
    await tap('[data-targeting="location"]'); await sleep(300); await tap('[data-shape-pick="line"]'); await sleep(300)
    // a slider set to the value it already shows fires no change (React), so step off it first: the saved entry carries both numbers
    await setInput('[data-knob="lineLen"]', String(LEN + 1)); await setInput('[data-knob="lineWidth"]', String(WID + 0.5)); await sleep(300)
    await setInput('[data-knob="lineLen"]', String(LEN)); await setInput('[data-knob="lineWidth"]', String(WID)); await sleep(500)
    await tap('[data-act="save"]')
    ok(await waitFor(() => P.evaluate(() => (document.querySelector('[data-msg]')?.textContent ?? '').startsWith('saved keeper:firewall')), 20000), `5. saved ${MOVE}`)
    const now = await P.evaluate(async (m: string) => (await (await fetch('/shimmer/save-moves', { cache: 'no-store' })).json()).moves?.[m] ?? null, MOVE) as Record<string, unknown> | null
    ok(now?.wallShape === 'line' && now?.lineLen === LEN && now?.lineWidth === WID && now?.targeting === 'location', `5. route: Firewall ${now?.wallShape} ${now?.lineLen} x ${now?.lineWidth}, ${now?.targeting} ${now?.areaSecs} s`)
    ok(!!orig && JSON.stringify(now?.fx) === JSON.stringify(orig.fx) && now?.areaSecs === orig.areaSecs, `5. Alex's look + duration kept (${now?.base}, ${now?.areaSecs} s)`)
    if (FILE) { const d = JSON.parse(readFileSync(FILE, 'utf8'))[MOVE]; ok(d?.wallShape === 'line' && d?.lineLen === LEN && d?.lineWidth === WID, `5. ${FILE}: ${d?.wallShape} ${d?.lineLen} x ${d?.lineWidth}`) }
    await sleep(1200); await shot('bench-d-saved')
  }
  ok(errs.length === 0, `6. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
