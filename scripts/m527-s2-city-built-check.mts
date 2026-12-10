// ── BETA M527 s2 (world-M527s2 12-10): THE CITY TOAST AT THE CITY'S BUILT EDGE, and the GROUND TOAST ONCE PER CROSSING, on prod ──
// s1 said 'Brightstead' at its ring (~800 m out from the plaza streets on some sides: an open field). s2's bound = the city's
// painted ground (Alex's streets, round spots, square marks: the live published layer, read here the same way) + CITY_BUILT_PAD.
//   Q  a point inside the ring but 100+ m from any paint (the field s1 named): the HUD does not name the city, no city line
//   E  walking in from there toward the plaza: no city line until within ~PAD (+ slack) of the first paint, then 'Brightstead' ONCE
//   S  pacing +-6 m across that built edge (tp steps): no city / zone line
//   L  set 90 m back out: the zone line again, no 'Brightstead'
//   G  the cleared / infected ground border (found by bisection on the HUD chip): ten crossings say at most ONE ground line (s1: one per step)
// LOOKS (into --out): a-enter.jpg (the toast up, the streets close), b-field.jpg (the quiet field inside the ring), c-ground.jpg
// Wilds = EliteDesk only:  tools/edesk-check.sh scripts/m527-s2-city-built-check.mts [--url https://ather.games] [--out docs/looks/m527-s2-2026-12-10]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { installGameClock, walkUntilNoProgress, waitGameSeconds, type Clock } from './lib/game-time.mts'
import { BRIGHTSTEAD_CITY as B } from '../src/app/shimmer/open/ather/districts'
import { CITY_BUILT_PAD, cityBuiltField, builtDist } from '../src/app/shimmer/open/ather/city-place'
import { cleanGroundPaint } from '../src/app/shimmer/open/ather/ground-paint'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m527-s2-2026-12-10'); mkdirSync(out, { recursive: true })
const R = B.ring, PLAZA = { x: -425, z: -7 }, NAME = 'Brightstead', SLACK = 10
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
// the live published paint (what the page reads), and the city's built field from it
const layer = await (await fetch(`${url}/shimmer/open/wilds-edits?map=ather2`, { cache: 'no-store' })).json()
const F = cityBuiltField(cleanGroundPaint(layer), R)
console.log(`  READING live paint: ${F.painted} painted 4 m cells in the Brightstead ring`)
// a ray from the plaza whose built edge sits well inside the ring: s1's field
const rays: { a: number; ux: number; uz: number; edge: number; ring: number }[] = []
for (let q = 0; q < 24; q++) {
  const a = q * Math.PI / 12, ux = Math.cos(a), uz = Math.sin(a)
  let ring = 0; for (let s = 0; s < 1400; s += 2) if (Math.hypot(PLAZA.x + ux * s - R.x, PLAZA.z + uz * s - R.z) <= R.r) ring = s
  let edge = -1; for (let s = ring; s > 0; s -= 2) if (builtDist(F, PLAZA.x + ux * s, PLAZA.z + uz * s) <= CITY_BUILT_PAD) { edge = s; break }
  if (edge > 0 && ring - edge >= 180) rays.push({ a, ux, uz, edge, ring })
}
rays.sort((p, q) => (q.ring - q.edge) - (p.ring - p.edge))
console.log(`  READING ${rays.length} rays with 180+ m of open ring past the built edge`)
const glArgs = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
const glEnv = { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') }
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const errs: string[] = []
try {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)) }, TUT)
  // the message line, every line as it is drawn (m432-opening-check's recorder)
  await p.evaluateOnNewDocument(() => {
    const w = window as any; w.__say = []
    const rec = (n: Node) => { const els = n instanceof Element ? [...(n.matches('[data-say]') ? [n] : []), ...n.querySelectorAll('[data-say]')] : []; for (const e of els) w.__say.push({ at: performance.now(), kind: e.getAttribute('data-say'), text: e.textContent ?? '' }) }
    const go = () => new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(rec) }).observe(document.documentElement, { childList: true, subtree: true })
    if (document.documentElement) go(); else document.addEventListener('DOMContentLoaded', go)
  })
  const clk: Clock = await installGameClock(p)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  const tough = () => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
  await tough().catch(() => null); const toughT = setInterval(() => { void tough().catch(() => null) }, 2000)
  const pos = () => p.evaluate(() => { const g = (window as any).__ather.state(); return { x: g.px ?? g.x, z: g.pz ?? g.z } }) as Promise<{ x: number; z: number }>
  const dC = async () => { const q = await pos(); return Math.hypot(q.x - R.x, q.z - R.z) }
  const says = async (since: number) => ((await p.evaluate(() => (window as any).__say)) as { at: number; kind: string; text: string }[]).slice(since)
  const nSay = async () => (await p.evaluate(() => (window as any).__say.length)) as number
  const where = () => p.evaluate(() => document.querySelector('[data-hud="status"] span')?.textContent ?? null) as Promise<string | null>   // the HUD's where chip (status[0])
  const zone = () => p.evaluate(() => (window as any).__ather.zone()) as Promise<string>
  const tp = (x: number, z: number) => p.evaluate((x: number, z: number) => (window as any).__ather.tp?.(x, z), x, z)
  const walkTo = async (to: { x: number; z: number }, done: () => Promise<boolean>) => {
    const q = await pos(), yaw = Math.atan2(-(to.x - q.x), -(to.z - q.z))
    await p.keyboard.press('ShiftLeft'); await sleep(200)
    await p.evaluate((x: number, z: number, y: number) => { const g = (window as any).__ather; g.tp?.(x, z, y) }, q.x, q.z, yaw); await sleep(600)
    await p.evaluate((y: number) => (window as any).__ather.look?.(y, -0.05), yaw); await sleep(400)
    await p.keyboard.down('KeyW')
    const r = await walkUntilNoProgress(clk, { dist: async () => { const s = await pos(); return Math.hypot(s.x - to.x, s.z - to.z) }, done, stallGameS: 12, capRealS: 420 })
    await p.keyboard.up('KeyW'); return r
  }
  // Q: a start in the open ring 110 m past the built edge
  let ray: (typeof rays)[number] | null = null, st = { x: 0, z: 0 }
  for (const r of rays.slice(0, 6)) {
    const s = r.edge + 110, x = PLAZA.x + r.ux * s, z = PLAZA.z + r.uz * s
    try { await wildsAt(p, x, z, { settle: 6000, timeout: 150000 }); if ((await zone()) === 'wilds') { ray = r; st = { x, z }; break } }
    catch (e) { console.log(`  (start on ray ${r.a.toFixed(2)} refused: ${String(e).slice(0, 120)})`) }
  }
  if (!ray) { ok(false, 'no Wilds ground in the open ring to start from'); throw new Error('no start') }
  await waitGameSeconds(clk, 2, { capRealS: 60 })
  const q0 = await pos(), w0 = await where()
  console.log(`  READING start (${q0.x.toFixed(0)}, ${q0.z.toFixed(0)}): ${(R.r - Math.hypot(q0.x - R.x, q0.z - R.z)).toFixed(0)} m inside the ring, ${builtDist(F, q0.x, q0.z)} m from paint; where '${w0}'`)
  ok(Math.hypot(q0.x - R.x, q0.z - R.z) < R.r - 50, 'the start is well inside the ring (s1 would name the city here)')
  ok(!!w0 && !w0.includes(NAME), `Q: in the open ring the HUD names the zone, not the city ('${w0}')`)
  let ls = await says(0)
  ok(!ls.some(l => l.text === NAME), 'Q: no city line set down in the open ring')
  await p.screenshot({ path: `${out}/b-field.jpg`, type: 'jpeg', quality: 82 }); console.log(`  LOOK ${out}/b-field.jpg`)
  // E: walk in toward the plaza; note where the city line comes
  let n0 = await nSay(), at: { x: number; z: number } | null = null
  const target = { x: PLAZA.x + ray.ux * (ray.edge - 40), z: PLAZA.z + ray.uz * (ray.edge - 40) }
  const wi = await walkTo(target, async () => {
    if (!at && (await says(n0)).some(l => l.kind === 'zone' && l.text === NAME)) at = await pos()
    return !!at && builtDist(F, at.x, at.z) >= 0 && Math.hypot((await pos()).x - at.x, (await pos()).z - at.z) > 15
  })
  await waitGameSeconds(clk, 1.5, { capRealS: 40 })
  await p.screenshot({ path: `${out}/a-enter.jpg`, type: 'jpeg', quality: 82 }); console.log(`  LOOK ${out}/a-enter.jpg`)
  ls = await says(n0); console.log(`  READING walk in: ${wi.why}; lines ${JSON.stringify(ls.map(l => `${l.kind}:${l.text}`))}`)
  const atD = at ? builtDist(F, (at as { x: number; z: number }).x, (at as { x: number; z: number }).z) : -1
  console.log(`  READING the city line came at ${at ? `(${(at as any).x.toFixed(0)}, ${(at as any).z.toFixed(0)}), ${atD} m from the first paint` : 'NOWHERE'}`)
  ok(!!at, `E: walking in said '${NAME}'`)
  ok(!!at && atD <= CITY_BUILT_PAD + SLACK, `E: not before ~${CITY_BUILT_PAD} m (+${SLACK}) of the first painted street (${atD} m)`)
  ok(ls.filter(l => l.kind === 'zone' && l.text === NAME).length === 1, 'E: said once')
  const wIn = await where(); ok(!!wIn && wIn.startsWith(NAME), `inside, the HUD's where reads the city ('${wIn}')`)
  // S: pace the built edge on the ray
  n0 = await nSay()
  for (let k = 0; k < 8; k++) {
    const s = ray.edge + (k % 2 ? 6 : -6); await tp(PLAZA.x + ray.ux * s, PLAZA.z + ray.uz * s); await waitGameSeconds(clk, 1.2, { capRealS: 30 })
  }
  ls = await says(n0); console.log(`  READING pacing the built edge: ${JSON.stringify(ls.map(l => `${l.kind}:${l.text}`))}`)
  ok(!ls.some(l => l.kind === 'zone' && (l.text === NAME || /Meadows|·/.test(l.text))), 'S: 8 steps across the built edge said no city / zone line')
  // L: set down 90 m back out
  n0 = await nSay()
  await tp(PLAZA.x + ray.ux * (ray.edge + 90), PLAZA.z + ray.uz * (ray.edge + 90)); await waitGameSeconds(clk, 2, { capRealS: 40 })
  ls = await says(n0); const wOut = await where(); console.log(`  READING out: ${JSON.stringify(ls.map(l => `${l.kind}:${l.text}`))}; where '${wOut}'`)
  ok(ls.some(l => l.kind === 'zone' && !!wOut && l.text === wOut && !l.text.includes(NAME)), `L: past the margin said the zone line again ('${wOut}')`)
  ok(!ls.some(l => l.text === NAME), 'L: no city line on the way out')
  // G: the ground border. Scan the HUD chip's ground along two lines (this ray out past the ring; s1's ring crossing toward the
  // plaza, where s1 saw it flip), then bisect the first change.
  const a0 = Math.atan2(PLAZA.z - R.z, PLAZA.x - R.x)
  const lines = [
    { o: PLAZA, ux: ray.ux, uz: ray.uz, s0: ray.edge + 90, s1: ray.ring + 120, ds: 60 },
    { o: { x: R.x, z: R.z }, ux: Math.cos(a0), uz: Math.sin(a0), s0: R.r - 90, s1: R.r + 90, ds: 30 },
  ]
  type Ln = (typeof lines)[number]
  const ptOn = (L: Ln, s: number) => ({ x: L.o.x + L.ux * s, z: L.o.z + L.uz * s })
  const groundAt = async (L: Ln, s: number) => { const q = ptOn(L, s); await tp(q.x, q.z); await waitGameSeconds(clk, 1.2, { capRealS: 30 }); const w = (await where()) ?? ''; return w.includes('infected') ? 'I' : w.includes('cleared') ? 'C' : '-' }
  let found: { L: Ln; lo: number; hi: number; glo: string } | null = null
  for (const L of lines) {
    let prevS = -1, prevG = ''
    for (let s = L.s0; s <= L.s1 && !found; s += L.ds) { const g = await groundAt(L, s); if (prevG && g !== '-' && g !== prevG) found = { L, lo: prevS, hi: s, glo: prevG }; if (g !== '-') { prevS = s; prevG = g } }
    if (found) break
  }
  if (!found) ok(false, 'G: no cleared/infected border found on either scan line')
  else {
    const { L, glo } = found; let { lo, hi } = found
    for (let k = 0; k < 5 && hi - lo > 4; k++) { const m = (lo + hi) / 2, g = await groundAt(L, m); if (g === glo) lo = m; else hi = m }
    const bm = (lo + hi) / 2, bp = ptOn(L, bm); console.log(`  READING ground border at (${bp.x.toFixed(0)}, ${bp.z.toFixed(0)}) (${glo} on the near side)`)
    n0 = await nSay()
    for (let k = 0; k < 10; k++) { const q = ptOn(L, bm + (k % 2 ? 5 : -5)); await tp(q.x, q.z); await waitGameSeconds(clk, 1.2, { capRealS: 30 }) }
    await p.screenshot({ path: `${out}/c-ground.jpg`, type: 'jpeg', quality: 82 }); console.log(`  LOOK ${out}/c-ground.jpg`)
    ls = await says(n0); const gl = ls.filter(l => /^(Cleared|Infected) ground$/.test(l.text))
    console.log(`  READING 10 crossings of the ground border: ${JSON.stringify(ls.map(l => `${l.kind}:${l.text}`))}`)
    ok(gl.length <= 1, `G: ten crossings of the cleared/infected border said ${gl.length} ground lines (<= 1)`)
  }
  clearInterval(toughT); await ctx.close()
} catch (e) { if (!fails.length) ok(false, `crashed: ${String(e).slice(0, 300)}`) }
finally { await br.close() }
if (errs.length) console.log(`  page errors: ${errs.slice(0, 5).join(' | ')}`)
console.log(fails.length ? `M527 S2 CHECK FAIL (${fails.length})` : 'M527 S2 CHECK ALL PASS'); process.exit(fails.length ? 1 : 0)
