// ── BETA M360 s15 (world-M360fill 12-10, Alex "FILL THE SQUARE"): the towers stand IN their city, on prod ────────────────────────
// s14 left each tower alone on its square mark (a ~50 m bare ring, ~100 m to the nearest building). s15 fills the ring with the lot
// city's graybox buildings (city-marks.ts fillSquares): a plaza at the tower's foot, a street grid out to the square's edge.
// Opens ?tower=1 (filled) and ?tower=1&sqfill=0 (s14's bare squares) in ONE session, at the plaza square's tower, reads __marks():
// ASSERTS:  Q  the plaza square has >= 40 buildings standing on it (sqfill=0: 0, the BEFORE)
//           P  0 buildings on any tower's plaza (footprint + 12 m), 0 gates on a square
//           B  the bare ring is gone: a building within 28 m of the plaza tower on all four sides (counted from the probe's list)
//           C  0 page errors
// LOOKS (--out): a-street.jpg (eye height on the south avenue, facing the tower), b-above.jpg (raised oblique over the square),
//                plus the same two frames with &sqfill=0 (a0-/b0-) for the before/after.
// PERF: frame med/p90 + draw calls at the street spot, filled vs sqfill=0 (swiftshader, same session).
// Wilds = EliteDesk only:  tools/edesk-check.sh scripts/m360-s15-fill-check.mts [--url https://ather.games] [--out docs/looks/m360-s15-2026-12-10]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m360-s15-2026-12-10'); mkdirSync(out, { recursive: true })
const PLAZA = { x: -426, z: -7 }, GATE = { x: -481, z: -101 }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const errs: string[] = []
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
type Sq = { id: number; x: number; z: number; r: number; buildings?: number }; type Tw = { seed: string; x0: number; z0: number; w: number; d: number }
type Probe = { filled?: boolean; onPlaza?: string[]; ring?: { x: number; z: number; gaps: string[] }[]; squares: Sq[]; towers: Tw[]; buildings: number; onSquare: string[] }

const glArgs = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
const glEnv = { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') }
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const yawTo = (c: { x: number; z: number }, t: { x: number; z: number }) => Math.atan2(c.x - t.x, c.z - t.z)
const frames = (p: Page, ms: number) => p.evaluate((ms: number) => new Promise<{ med: number; p90: number; calls: number }>(res => {
  const t: number[] = []; let last = performance.now(); const t0 = last
  const f = () => { const n = performance.now(); t.push(n - last); last = n; if (n - t0 < ms) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res({ med: Math.round(t[t.length >> 1]), p90: Math.round(t[Math.floor(t.length * 0.9)]), calls: (window as any).__ather?.calls?.() ?? -1 }) } }
  requestAnimationFrame(f)
}), ms)

async function run(q: string, tag: string) {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  await wildsAt(p, GATE.x, GATE.z, { pin: true, yaw: yawTo(GATE, PLAZA), settle: 8000 })
  const tough = () => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
  await tough(); const toughT = setInterval(() => { void tough().catch(() => null) }, 2000)
  const read = () => p.evaluate(() => (window as any).__marks?.() ?? null) as Promise<Probe | null>
  // the plaza square's tower must be standing (and its land loaded, so the lots round it are not yards)
  await waitFor(clk, async () => { const r = await read(); return !!r && r.towers.some(t => Math.hypot(t.x0 + t.w / 2 - PLAZA.x, t.z0 + t.d / 2 - PLAZA.z) < 40) && r.buildings > 0 }, { gameS: 40, capRealS: 300 }).catch(() => null)
  const y0 = await p.evaluate(() => { const g = (window as any).__ather.state(); return g.py ?? g.y }) as number
  const shot = async (c: { x: number; z: number }, t: { x: number; z: number }, dy: number, pitch: number, name: string) => {
    const yaw = yawTo(c, t)
    await p.evaluate((x: number, z: number, yw: number, y: number) => { const g = (window as any).__ather; g.pin?.(false); g.tp(x, z, yw, y); g.pin?.(true) }, c.x, c.z, yaw, y0 + dy)
    await p.evaluate((yw: number, pt: number) => (window as any).__ather.look?.(yw, pt), yaw, pitch); await sleep(7000)
    await p.screenshot({ path: `${out}/${name}`, type: 'jpeg', quality: 84 }); console.log(`  LOOK ${out}/${name}`)
  }
  let m = await read()
  const tw = m?.towers.find(t => Math.hypot(t.x0 + t.w / 2 - PLAZA.x, t.z0 + t.d / 2 - PLAZA.z) < 40)
  if (!m || !tw) { clearInterval(toughT); await ctx.close(); return { m, tw: null, f: null } }
  const T = { x: tw.x0 + tw.w / 2, z: tw.z0 + tw.d / 2 }
  // street: on the south avenue (the street column through the tower's centre cell), 40 m past the plaza, facing the tower
  const S = { x: T.x, z: tw.z0 + tw.d + 12 + 40 }
  await shot(S, T, 1.7, 0.18, `${tag}-street.jpg`)
  const f = await frames(p, 8000)
  await shot({ x: T.x + 110, z: T.z + 120 }, T, 70, -0.42, `${tag}-above.jpg`)
  // s15b: the act 5 tower's square (sq5, prod 12-10 bare on its N face): its north face from the street 60 m north, a little raised
  const t5 = m.towers.find(t => Math.hypot(t.x0 + t.w / 2 + 512, t.z0 + t.d / 2 + 445) < 20)
  if (t5 && tag === 'a') { const C5 = { x: t5.x0 + t5.w / 2, z: t5.z0 + t5.d / 2 }; await shot({ x: C5.x + 20, z: t5.z0 - 60 }, C5, 14, -0.08, `${tag}-sq5-north.jpg`) }
  m = await read() ?? m
  clearInterval(toughT); await ctx.close()
  return { m, tw, f }
}

try {
  const A = await run('&tower=1', 'a')
  const B = await run('&tower=1&sqfill=0', 'a0')
  const sqOf = (m: Probe | null, tw: Tw | null) => m && tw ? m.squares.find(s => Math.hypot(tw.x0 + tw.w / 2 - s.x, tw.z0 + tw.d / 2 - s.z) <= 2) : undefined
  const sA = sqOf(A.m, A.tw), sB = sqOf(B.m, B.tw)
  console.log(`  READING filled: ${A.m?.buildings} buildings, per square ${A.m?.squares.map(s => `#${s.id}:${s.buildings ?? '?'}`).join(' ')}; plaza tower ${A.tw?.seed} ${A.tw?.w}x${A.tw?.d}`)
  console.log(`  READING sqfill=0: ${B.m?.buildings} buildings, per square ${B.m?.squares.map(s => `#${s.id}:${s.buildings ?? '?'}`).join(' ')}`)
  ok(!!A.m?.filled && !!sA, `Q0: the filled probe reads (filled ${A.m?.filled}, plaza square ${sA?.id})`)
  ok((sA?.buildings ?? 0) >= 40, `Q: the plaza square has ${sA?.buildings ?? 0} buildings (>= 40); sqfill=0 had ${sB?.buildings ?? '?'}`)
  ok((sB?.buildings ?? -1) === 0, `Q-before: sqfill=0 = s14's bare square (${sB?.buildings ?? '?'} buildings)`)
  const gates = (A.m?.onSquare ?? []).filter(s => s.startsWith('gate'))
  ok((A.m?.onPlaza?.length ?? -1) === 0 && gates.length === 0, `P: 0 buildings on a plaza (${A.m?.onPlaza?.length}: ${(A.m?.onPlaza ?? []).slice(0, 3).join(' | ')}), 0 gates on a square (${gates.length})`)
  const rg = A.tw && A.m?.ring?.find(q => Math.hypot(q.x - (A.tw!.x0 + A.tw!.w / 2), q.z - (A.tw!.z0 + A.tw!.d / 2)) < 2)
  ok(!!rg && rg.gaps.length === 0, `B: a building within 28 m of every face of the plaza tower (bare: ${rg ? rg.gaps.join(',') || 'none' : 'no reading'}); all towers bare faces: ${(A.m?.ring ?? []).map(q => q.gaps.join('') || '-').join(' ')}`)
  // s15b: EVERY tower, not just the plaza's (prod 12-10 read '- - - - n - -': sq5 = the act 5 tower's square, its old 52 m clear
  // circle yarded the north face; clearsOffPlazas drops it). No exemptions: a bare face names its tower and side.
  const bare = (A.m?.ring ?? []).filter(q => q.gaps.length).map(q => `(${Math.round(q.x)},${Math.round(q.z)}):${q.gaps.join('')}`)
  ok((A.m?.ring?.length ?? 0) >= 7 && bare.length === 0, `B-all: every tower (${A.m?.ring?.length ?? 0}) has a building within 28 m of every face (bare: ${bare.join(' ') || 'none'})`)
  console.log(`  PERF (swiftshader, same session, street spot): filled ${A.f?.med}/${A.f?.p90} ms, ${A.f?.calls} calls | sqfill=0 ${B.f?.med}/${B.f?.p90} ms, ${B.f?.calls} calls`)
  ok(errs.length === 0, `C: 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''})`)
} finally { await br.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS'); process.exit(fails.length ? 1 : 0)
