// ── BETA M437 s2 (Alex 12-05, painting city layouts in CREATIVE mode = the World Builder, Paint tool, Paths): the settlement marks
// show while he paints, and a HERE tag under the brush says which footprint it stands in ("is Plantainbank a zone in Brightstead").
// OWNER, on the BOX (inside `coord.sh browser run`), 1280x800, 2D view (the box never renders the Wilds in 3D). READ-ONLY: GET
// save-builder only; the check selects the Paint tool but never presses on the map (only pointer MOVES), nothing saved or published.
//   A. ?mode=creative&map=ather2&view=2d, Paint tool + Paths: 12 marks (Brightstead + 11), overview pins, ring + name on w0_-1
//   B. hover Brightstead's middle: tag 'in Brightstead'; hover just outside its ring: 'outside · nearest Brightstead N m'
//   C. the Settlements button AND the M key hide the marks + the tag; again brings them back
//   D. drafts byte-identical before/after; 0 page errors. --game: the game page has no marks / tag / __terrain
//   npx tsx scripts/m437s2-creative-marks-check.mts [--url https://ather.games] [--out docs/looks/m437-s2-2026-12-05] [--game]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m437-s2-2026-12-05'), game = process.argv.includes('--game')
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
if (game) {
  try {
    const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
    await p.goto(`${url}/shimmer/open/ather?wilds2=1`, { waitUntil: 'load', timeout: 240000 })
    await sleep(20000)
    const g = await p.evaluate(() => ({ toggle: !!document.querySelector('[data-testid="marks-toggle"]'), ring: document.querySelectorAll('[data-road="settle-ring"]').length + document.querySelectorAll('[data-testid="settle-here"]').length, terrain: typeof (window as unknown as { __terrain?: unknown }).__terrain }))
    ok(!g.toggle && g.ring === 0 && g.terrain === 'undefined', `game page: no marks (toggle ${g.toggle}, rings ${g.ring}, __terrain ${g.terrain})`)
  } catch (e) { ok(false, `game run: ${String(e).slice(0, 300)}`) }
  await br.close(); console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
}
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/nyx-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const draft = (m: string) => op.evaluate(async (m: string) => { const r = await fetch(`/shimmer/save-builder?map=${m}`, { cache: 'no-store' }); return r.ok ? JSON.stringify((await r.json()).draft) : `status ${r.status}` }, m) as Promise<string>
const a0 = await draft('ather2'), w0 = await draft('wilds')
const net = await op.evaluate(async () => (await fetch('/open/ather2/network-s1.json', { cache: 'no-store' })).json()) as { settlements: { id: string; name: string }[] }
const want = ['Brightstead', ...net.settlements.map(s => s.name)].sort()
type Mark = { id: string; name: string; x: number; z: number; r: number; gate: { x: number; z: number } | null }
const state = (p: import('puppeteer-core').Page) => p.evaluate(() => {
  const t = (window as unknown as { __terrain: { marks: { on: boolean; list: () => unknown[] } } }).__terrain
  const q = (s: string) => document.querySelector(`[data-testid="${s}"]`)
  const ov = q('ov-overview'), tile = q('ov-tile')
  return { on: t.marks.on, list: t.marks.list(), btn: !!q('marks-toggle'),
    ovSettle: ov ? [...ov.querySelectorAll('[data-poi="settlement"]')].length : 0, ovGate: ov ? ov.querySelectorAll('[data-poi="gate"]').length : 0,
    tileRings: tile ? [...new Set([...tile.querySelectorAll('[data-road="settle-ring"]')].map(e => e.getAttribute('data-path')))] : [],
    tileNames: tile ? [...tile.querySelectorAll('[data-poi="settlement"]')].map(e => e.getAttribute('data-name')) : [],
    tileGates: tile ? tile.querySelectorAll('[data-poi="gate"]').length : 0 }
}) as Promise<{ on: boolean; list: Mark[]; btn: boolean; ovSettle: number; ovGate: number; tileRings: string[]; tileNames: string[]; tileGates: number }>
try {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/dev?mode=creative&map=ather2&view=2d`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "ather2" && !!window.__terrain?.marks', { timeout: 240000, polling: 500 })
  await p.select('select', 'w0_-1').catch(() => {})
  await p.waitForFunction('window.__terrain?.tile === "w0_-1" && window.__terrain?.ready === true', { timeout: 120000, polling: 300 }).catch(() => {})
  await p.waitForFunction('window.__overview && window.__overview.drawn() === window.__overview.tiles', { timeout: 180000, polling: 1000 }).catch(() => {})
  // the Paint tool, Paths (what Alex is on); selecting a tool saves nothing
  await p.click('[data-testid="brush-paint"]'); await sleep(400)
  await p.click('[data-testid="paint-mode-path"]').catch(() => {}); await sleep(600)
  const s = await state(p)
  ok(!!(await p.$('[data-testid="paint-panel"]')), 'A. the Paint tool is open (paint panel)')
  ok(s.btn && s.on, `A. Settlements button there + marks ON (${s.on})`)
  const names = s.list.map(m => m.name).sort()
  ok(JSON.stringify(names) === JSON.stringify(want), `A. ${s.list.length} marks = Brightstead + ${net.settlements.length} (${names.join(', ')})`)
  ok(s.ovSettle === want.length && s.ovGate === want.length, `A. overview: ${s.ovSettle} named pins + ${s.ovGate} gate pins`)
  ok(s.tileRings.includes('brightstead') && s.tileNames.includes('Brightstead'), `A. tile w0_-1 (paint view): rings ${s.tileRings.join(',')} · names ${s.tileNames.join(',')}`)
  // B: pointer moves only (never a press: a press paints)
  const B = s.list.find(m => m.id === 'brightstead')!
  const px = (x: number, z: number) => p.evaluate((x: number, z: number) => {
    const sv = document.querySelector('[data-testid="ov-tile"]')!, [x0, z0, w, h] = sv.getAttribute('viewBox')!.split(' ').map(Number)
    const r = document.querySelector('[data-testid="terrain-canvas"]')!.getBoundingClientRect()
    return { x: r.left + ((x - x0) / w) * r.width, y: r.top + ((z - z0) / h) * r.height }
  }, x, z)
  const tag = () => p.evaluate(() => ({ tag: document.querySelector('[data-testid="settle-here"]')?.textContent ?? null, panel: document.querySelector('[data-testid="settle-here-panel"]')?.textContent ?? null }))
  // M438 s1: the ring is the painted city's (2.2 km): its middle is off this tile, so the brush goes 60 m inside / 40 m outside its gate
  const G = B.gate!, gl = Math.hypot(G.x - B.x, G.z - B.z), ux = (G.x - B.x) / gl, uz = (G.z - B.z) / gl
  let q = await px(G.x - ux * 60, G.z - uz * 60); await p.mouse.move(q.x, q.y); await sleep(500)
  const t1 = await tag()
  ok(t1.tag === 'in Brightstead' && t1.panel === 'in Brightstead', `B. brush 60 m inside Brightstead's gate: tag "${t1.tag}", panel "${t1.panel}"`)
  await p.screenshot({ path: `${out}/a-paint-in-brightstead.png` })
  q = await px(G.x + ux * 40, G.z + uz * 40); await p.mouse.move(q.x, q.y); await sleep(500)
  const t2 = await tag()
  ok(!!t2.tag && /^outside · nearest Brightstead \d+ m$/.test(t2.tag), `B. 40 m outside the ring: "${t2.tag}"`)
  await p.screenshot({ path: `${out}/b-paint-outside.png` })
  // C: the button
  await p.click('[data-testid="marks-toggle"]'); await sleep(800)
  await p.mouse.move(q.x + 2, q.y); await sleep(400)
  const off = await state(p), t3 = await tag()
  ok(!off.on && off.ovSettle === 0 && off.tileRings.length === 0 && off.tileNames.length === 0 && t3.tag === null, `C. button off: on ${off.on}, overview ${off.ovSettle}, rings ${off.tileRings.length}, tag ${t3.tag}`)
  await p.screenshot({ path: `${out}/c-marks-off.png` })
  await p.click('[data-testid="marks-toggle"]'); await sleep(800)
  const back = await state(p)
  ok(back.on && back.ovSettle === want.length && back.tileRings.includes('brightstead'), `C. button on again: ${back.ovSettle} pins`)
  // the M key (fullscreen Fly has no panel)
  await p.keyboard.press('KeyM'); await sleep(800)
  const k1 = await state(p)
  await p.keyboard.press('KeyM'); await sleep(800)
  const k2 = await state(p)
  ok(!k1.on && k1.ovSettle === 0 && k2.on && k2.ovSettle === want.length, `C. M key: off (${k1.on}/${k1.ovSettle}) then on (${k2.on}/${k2.ovSettle})`)
  const big = await p.$('[data-testid="overview-wrap"]'); if (big) await big.screenshot({ path: `${out}/d-overview-marks.png` })
  await p.close()
} catch (e) { ok(false, `run: ${String(e).slice(0, 300)}`) } finally {
  ok(await draft('ather2') === a0 && await draft('wilds') === w0, 'D. the ather2 + wilds drafts byte-identical (the check never saves)')
  ok(errs.length === 0, `D. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
}
