// ── BETA M360 s14 (world-M360towers 12-10): ALEX'S PAINT IS THE PLAN, on prod ────────────────────────────────────────────────────
// Alex 12-10: in his painted Brightstead the ROUND spots are normal buildings and the BIG SQUARE marks are TOWERS. ?tower=1 (v2) now
// reads the marks (city-marks.ts) instead of s13's maze round Greg. This lands on the plaza (one of the 7 squares) with ?tower=1 and
// reads window.__marks():
// ASSERTS:  S  7 squares, >= 55 rounds read off the published paint
//           T  >= 2 towers standing near the plaza, each centred (<= 2 m) on a square, one per square
//           N  s15: nothing on a tower's plaza (footprint + 12 m) and 0 gates on a square (s14: 0 buildings on a square = &sqfill=0)
//           R  buildings stand on the loaded round spots: >= 15 rounds with >= 1 building
//           F  flag off (no ?tower=1): no __marks probe (the default lot city as before)
//           C  0 page errors
// LOOKS (--out): a-above-plaza.jpg (lifted, looking down on the plaza square's tower + the rounds), b-street.jpg (eye height at the
// gate, facing the plaza tower), c-above-north.jpg (another square's tower among round-spot blocks).
// Wilds = EliteDesk only:  tools/edesk-check.sh scripts/m360-marks-check.mts [--url https://ather.games] [--out docs/looks/m360-towers-2026-12-10]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m360-towers-2026-12-10'); mkdirSync(out, { recursive: true })
const PLAZA = { x: -426, z: -7 }, GATE = { x: -481, z: -101 }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const errs: string[] = []
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
type Probe = { squares: { id: number; x: number; z: number; r: number }[]; rounds: { id: number; x: number; z: number; buildings: number }[]; towers: { seed: string; x0: number; z0: number; w: number; d: number }[]; buildings: number; onSquare: string[]; onPlaza?: string[] }

const glArgs = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
const glEnv = { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') }
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })

async function open(q: string) {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(`${q}: ${String(e).slice(0, 200)}`))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  const clk = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  return { ctx, p, clk }
}
const yawTo = (c: { x: number; z: number }, t: { x: number; z: number }) => Math.atan2(c.x - t.x, c.z - t.z)

try {
  // ── the flag on
  const { ctx, p, clk } = await open('&tower=1')
  await wildsAt(p, GATE.x, GATE.z, { pin: true, yaw: yawTo(GATE, PLAZA), settle: 8000 })
  // the city's doubled strays (s12) found the keeper standing pinned at the gate on the first run and dragged her home: keep her up
  // (m360-city-strays-check's `tough`) and assert she is still in the Wilds when it reads
  const tough = () => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
  await tough(); const toughT = setInterval(() => { void tough().catch(() => null) }, 2000)
  const read = () => p.evaluate(() => (window as any).__marks?.() ?? null) as Promise<Probe | null>
  await waitFor(clk, async () => { const r = await read(); return !!r && r.towers.length >= 2 && r.buildings > 0 }, { gameS: 40, capRealS: 300 }).catch(() => null)
  await sleep(4000)
  const m = await read()
  const zone = await p.evaluate(() => (window as any).__ather.zone())
  ok(zone === 'wilds', `Z: the keeper is still in the Wilds when the probe reads (${zone})`)
  if (!m) { ok(false, 'S: no __marks probe with ?tower=1 (the build is not live?)') } else {
    console.log(`  READING squares ${m.squares.length}: ${m.squares.map(s => `#${s.id}(${s.x.toFixed(0)},${s.z.toFixed(0)}) r${s.r.toFixed(0)}`).join(' ')}`)
    const built = m.rounds.filter(r => r.buildings > 0)
    console.log(`  READING rounds ${m.rounds.length}, ${built.length} with buildings; ${m.buildings} buildings; towers ${m.towers.map(t => `${t.seed}@${(t.x0 + t.w / 2).toFixed(0)},${(t.z0 + t.d / 2).toFixed(0)}`).join(' ')}`)
    ok(m.squares.length === 7 && m.rounds.length >= 55, `S: 7 squares, >= 55 rounds (${m.squares.length}, ${m.rounds.length})`)
    const onSq = m.towers.map(t => m.squares.find(s => Math.hypot(t.x0 + t.w / 2 - s.x, t.z0 + t.d / 2 - s.z) <= 2)?.id ?? -1)
    ok(m.towers.length >= 2 && onSq.every(i => i > 0) && new Set(onSq).size === onSq.length, `T: ${m.towers.length} towers standing, each centred on its own square (${onSq.join(',')})`)
    // s15 (Alex 12-10 "fill the square"): the squares now carry buildings round their towers; what must stay clear is each tower's
    // PLAZA (footprint + 12 m) and the gate stays off every square. (s14's N was '0 buildings on a square': still the &sqfill=0 rule.)
    const gates = m.onSquare.filter(s => s.startsWith('gate'))
    ok((m.onPlaza?.length ?? 0) === 0 && gates.length === 0, `N: nothing on a tower's plaza (${m.onPlaza?.length ?? 'n/a'}: ${(m.onPlaza ?? []).slice(0, 3).join(' | ')}), 0 gates on a square (${gates.length})`)
    ok(built.length >= 15, `R: ${built.length} round spots with buildings (>= 15)`)
  }
  // LOOKS: from above the plaza (camera south-east of it, lifted), at the gate (eye height), and over the (-203,-202) square
  const y0 = await p.evaluate(() => { const g = (window as any).__ather.state(); return g.py ?? g.y }) as number
  const shot = async (c: { x: number; z: number }, t: { x: number; z: number }, dy: number, pitch: number, name: string) => {
    const yaw = yawTo(c, t)
    await p.evaluate((x: number, z: number, yw: number, y: number) => { const g = (window as any).__ather; g.pin?.(false); g.tp(x, z, yw, y); g.pin?.(true) }, c.x, c.z, yaw, y0 + dy)
    await p.evaluate((yw: number, pt: number) => (window as any).__ather.look?.(yw, pt), yaw, pitch); await sleep(6000)
    await p.screenshot({ path: `${out}/${name}`, type: 'jpeg', quality: 82 }); console.log(`  LOOK ${out}/${name}`)
  }
  await shot(GATE, PLAZA, 1.6, -0.05, 'b-street.jpg')
  await shot({ x: PLAZA.x + 150, z: PLAZA.z + 190 }, { x: PLAZA.x - 20, z: PLAZA.z - 40 }, 170, -0.75, 'a-above-plaza.jpg')
  await shot({ x: -203 + 150, z: -202 + 170 }, { x: -203, z: -202 }, 160, -0.7, 'c-above-north.jpg')
  clearInterval(toughT); await ctx.close()
  // ── the flag off
  const off = await open('')
  await wildsAt(off.p, GATE.x, GATE.z, { pin: true, settle: 6000 })
  const has = await off.p.evaluate(() => typeof (window as any).__marks === 'function')
  ok(!has, `F: no ?tower=1 = no marks plan (probe ${has ? 'present' : 'absent'})`)
  await off.ctx.close()
  ok(errs.length === 0, `C: 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''})`)
} finally { await br.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS'); process.exit(fails.length ? 1 : 0)
