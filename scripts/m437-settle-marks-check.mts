// ── BETA M437 (Alex 12-05): the World Builder marks every settlement of the v2 Wilds: a footprint ring, its name, its gate.
// OWNER, on the BOX (inside `coord.sh browser run`), 1280x800, 2D views only (the box never renders the Wilds in 3D; Fly draws the
// same overlay data through BuilderFly's OverlayLayer). READ-ONLY: GET save-builder only, nothing saved or published.
//   A. ?mode=builder&map=ather2&view=2d: the marks are ON from the start: __terrain.marks.list() = Brightstead + every settlement of
//      /open/ather2/network-s1.json (names match), each with a gate; the overview draws one named pin + one gate pin per mark; the
//      tile with Brightstead's gate (w0_-1) draws its ring lines + its gate (M438 s1: the ring = the painted city's, BRIGHTSTEAD_RING)
//   B. the 'Settlements' button (data-testid marks-toggle) hides them (no ring, no pin, overview layer gone), a second click brings
//      them back
//   C. the ather2 + wilds drafts byte-identical before/after; 0 page errors
//   --game (no owner, the EliteDesk): the GAME page (?wilds2=1) carries none of it (no toggle, no ring, no __terrain)
//   npx tsx scripts/m437-settle-marks-check.mts [--url https://ather.games] [--out docs/looks/m437-2026-12-05] [--game]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { BRIGHTSTEAD_RING } from '../src/app/shimmer/open/ather/settlement-gates'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m437-2026-12-05'), game = process.argv.includes('--game')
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
    const g = await p.evaluate(() => ({ toggle: !!document.querySelector('[data-testid="marks-toggle"]'), ring: document.querySelectorAll('[data-road="settle-ring"]').length, terrain: typeof (window as unknown as { __terrain?: unknown }).__terrain }))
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
  await p.goto(`${url}/shimmer/dev?mode=builder&map=ather2&view=2d`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "ather2" && !!window.__terrain?.marks', { timeout: 240000, polling: 500 })
  await p.select('select', 'w0_-1').catch(() => {})
  await p.waitForFunction('window.__terrain?.tile === "w0_-1" && window.__terrain?.ready === true', { timeout: 120000, polling: 300 }).catch(() => {})
  await p.waitForFunction('window.__overview && window.__overview.drawn() === window.__overview.tiles', { timeout: 180000, polling: 1000 }).catch(() => {})
  await sleep(1500)
  const s = await state(p)
  ok(s.btn, 'A. the Settlements button is in the View row')
  ok(s.on, 'A. marks ON from the start on the v2 Wilds')
  const names = s.list.map(m => m.name).sort()
  ok(JSON.stringify(names) === JSON.stringify(want), `A. ${s.list.length} marks = Brightstead + ${net.settlements.length} settlements (${names.join(', ')})`)
  ok(s.list.every(m => !!m.gate && m.r > 0), `A. every mark has a ring radius + a gate (${s.list.map(m => `${m.id}:${m.r}`).join(' ')})`)
  ok(s.ovSettle === want.length && s.ovGate === want.length, `A. overview: ${s.ovSettle} named pins + ${s.ovGate} gate pins (want ${want.length})`)
  // M438 s1: Brightstead = Alex's painted city: its ring is BRIGHTSTEAD_RING (centre in the next tile west); w0_-1 holds its gate + ring edge
  const Bm = s.list.find(m => m.id === 'brightstead')
  ok(!!Bm && Bm.x === BRIGHTSTEAD_RING.x && Bm.z === BRIGHTSTEAD_RING.z && Bm.r === BRIGHTSTEAD_RING.r, `A. Brightstead's mark = the painted city ring (${Bm && `${Bm.x},${Bm.z} r ${Bm.r}`})`)
  // M438 fix (Alex 12-06 "i dont think we need the big circle"): no ring over his paint; the gate (pin + small ring) stays
  ok(!s.tileRings.includes('brightstead') && s.tileRings.includes('brightstead:gate') && s.tileGates >= 1, `A. tile w0_-1: no Brightstead ring, its gate kept: rings ${s.tileRings.join(',')} · names ${s.tileNames.join(',')} · gates ${s.tileGates}`)
  await p.screenshot({ path: `${out}/a-marks-on.png` })
  await p.evaluate(() => { const w = document.querySelector<HTMLElement>('[data-testid="overview-wrap"]'); if (!w) return; Object.assign(w.style, { position: 'fixed', left: '0', top: '0', width: '1260px', zIndex: '9999', background: '#0b0f1a', padding: '10px' }) })
  await sleep(1200)
  const big = await p.$('[data-testid="overview-wrap"]'); if (big) await big.screenshot({ path: `${out}/b-overview-marks.png` })
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "ather2" && !!window.__terrain?.marks', { timeout: 240000, polling: 500 })
  await p.select('select', 'w0_-1').catch(() => {})
  await p.waitForFunction('window.__terrain?.tile === "w0_-1" && window.__terrain?.ready === true', { timeout: 120000, polling: 300 }).catch(() => {})
  await sleep(1500)
  // B
  await p.click('[data-testid="marks-toggle"]'); await sleep(800)
  const off = await state(p)
  ok(!off.on && off.ovSettle === 0 && off.ovGate === 0 && off.tileRings.length === 0 && off.tileNames.length === 0, `B. toggle off: on ${off.on}, overview ${off.ovSettle}/${off.ovGate}, tile rings ${off.tileRings.length}`)
  await p.screenshot({ path: `${out}/c-marks-off.png` })
  await p.click('[data-testid="marks-toggle"]'); await sleep(800)
  const back = await state(p)
  ok(back.on && back.ovSettle === want.length && back.tileRings.includes('brightstead:gate'), `B. toggle on again: ${back.ovSettle} pins, tile rings ${back.tileRings.join(',')}`)
  await p.close()
} catch (e) { ok(false, `run: ${String(e).slice(0, 300)}`) } finally {
  ok(await draft('ather2') === a0 && await draft('wilds') === w0, 'C. the ather2 + wilds drafts byte-identical (the check never saves)')
  ok(errs.length === 0, `C. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
}
