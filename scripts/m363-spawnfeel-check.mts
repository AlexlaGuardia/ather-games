// ── BETA M363 spawn feel: ?spawnfeel=1 (+ knobs) raises Hollows in a V ahead of the keeper's TRAVEL, past `inner`, sporadic, climbing to
// `cap`, paying nothing. Non-owner, 1280x800, /shimmer/open/ather?hour=13&waymark=greg. Wilds = EliteDesk only:
//   tools/edesk-check.sh scripts/m363-spawnfeel-check.mts [--url https://ather.games]
// The walk is scripted in the page: an rAF loop moves the keeper (__ather.tp) round a 60 m circle at a set WALL speed, so the heading
// is known to the check. Every 250 ms the check reads the Hollows; a new id is judged where it stands against the keeper's spot and the
// CHECK's own heading (the circle's tangent), not the module's log. The rate is raised by URL so swiftshader's slow sim still samples
// enough (the shape does not depend on the rate).
// A walk 3 m/s: >= 30 spawns, >= 80% inside the 90 deg V ahead, 0 inside inner 20 m, distances spread (sd > 4 m, range > 15 m), readout drawn.
// B sprint 9 m/s: >= 30 spawns, still >= 80% ahead, mean distance pushed out by the lead.
// C cap 25, a small 8 m circle: the count climbs and holds at the cap (never past it); a sweep kill drops no grey matter.
// s2 (Alex 12-01 18:28: never rise where she can SEE it): A + B read the V's SHAPE, so they run seen=0 (the s1 rule; with s2 on, an open
// walk moves in-view spawns to the flanks by design). C runs with s2 on (the cap still fills). New:
// D walk 3 m/s FACING her travel, s2 on: every spawn judged at its OWN spawn frame by the check (the logged camera matrix projects
//   feet / head / a floater's head to the screen; on screen -> the check's own line trace vs the ground (__ather.ground) and the
//   structures (__ather.walls)); 0 visible; the count climbs to the cap 30 (300 s wall: swiftshader's sim is slow some sessions).
// E the same walk with seen=0: some spawns DO rise in view (proves D's judge can see one).
import puppeteer from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const sd = (v: number[]) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) }

async function open(q: string) {
  const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${q} ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star') })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && (window as any).__ather?.spawnFeel?.(), { timeout: 240000 })
  return { br, p }
}
type P = Awaited<ReturnType<typeof open>>['p']
const nudge = (p: P) => p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', code: 'F13' }))).catch(() => {})

/** move the keeper round a circle (radius R, wall speed v) from where she stands; the heading is the tangent */
const startWalk = (p: P, R: number, v: number, face = false) => p.evaluate((R: number, v: number, face: boolean) => {
  const A = (window as any).__ather, st = A.state(), cx = st.px - R, cz = st.pz, w = v / R
  let th = 0, last = performance.now()
  const W = (window as any).__m363 = { on: true, x: st.px, z: st.pz, head: 0 }
  const tick = () => { if (!W.on) return; const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now; th += w * dt
    W.x = cx + Math.cos(th) * R; W.z = cz + Math.sin(th) * R
    W.head = Math.atan2(-Math.sin(th), Math.cos(th))   // d/dth (cos, sin) = (-sin, cos): atan2(dx, dz)
    if (face) A.tp(W.x, W.z, W.head + Math.PI); else A.tp(W.x, W.z)   // the walker's yaw looks along (-sin, -cos): + PI faces travel
    requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}, R, v, face)
const stopWalk = (p: P) => p.evaluate(() => { const W = (window as any).__m363; if (W) W.on = false })
const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI }

/** sample new Hollows for `ms` wall (or until `want` seen): each one's distance + angle off the check's heading */
async function sample(p: P, ms: number, want: number) {
  const seen = new Set<number>(), out: { d: number; ang: number }[] = [], alive: number[] = []
  const first = await p.evaluate(() => (window as any).__ather.combat().hollows.map((h: { id: number }) => h.id)) as number[]
  first.forEach(id => seen.add(id))
  const t0 = Date.now()
  while (Date.now() - t0 < ms && out.length < want) {
    await nudge(p)
    const r = await p.evaluate(() => { const W = (window as any).__m363, st = (window as any).__ather.state()
      return { kx: st.px, kz: st.pz, head: W?.head ?? 0, hs: (window as any).__ather.combat().hollows.map((h: { id: number; x: number; z: number }) => [h.id, h.x, h.z]) } }) as { kx: number; kz: number; head: number; hs: [number, number, number][] }
    alive.push(r.hs.length)
    for (const [id, x, z] of r.hs) if (!seen.has(id)) { seen.add(id)
      out.push({ d: Math.hypot(x - r.kx, z - r.kz), ang: wrap(Math.atan2(x - r.kx, z - r.kz) - r.head) * 180 / Math.PI }) }
    await sleep(250)
  }
  return { out, alive }
}
async function judge(p: P, tag: string, out: { d: number; ang: number }[], inner: number, wedge: number) {
  const inW = out.filter(o => Math.abs(o.ang) <= wedge / 2 + 5).length / Math.max(1, out.length)   // 5 deg: the 250 ms poll (she turns ~1-3 deg)
  const ds = out.map(o => o.d)
  console.log(`${tag}: ${out.length} spawns; d ${Math.min(...ds).toFixed(1)}..${Math.max(...ds).toFixed(1)} mean ${(ds.reduce((a, b) => a + b, 0) / ds.length).toFixed(1)} sd ${sd(ds).toFixed(1)}; ang sample ${out.slice(0, 12).map(o => o.ang.toFixed(0)).join(',')}`)
  ok(out.length >= 30, `${tag}: >= 30 spawns sampled (${out.length})`)
  ok(inW >= 0.8, `${tag}: ${(inW * 100).toFixed(0)}% inside the ${wedge} deg V ahead of travel (>= 80%)`)
  // inner: read EXACT at the spawn frame from the layer's log (the poll lags up to 250 ms, and she walks toward them meanwhile)
  const log = await p.evaluate(() => (window as any).__ather.spawnFeel().log) as { d: number; still: boolean }[], mv = log.filter(l => !l.still)
  ok(mv.length >= 30 && mv.every(l => l.d >= inner), `${tag}: none inside inner ${inner} m (layer log: ${mv.length} moving spawns, min ${Math.min(...mv.map(l => l.d))}; poll min ${Math.min(...ds).toFixed(1)})`)
  return ds
}

{ // ── A: walk
  const { br, p } = await open('&spawnfeel=1&rate=600&god=1&seen=0')
  try {
    await sleep(3000); await startWalk(p, 60, 3); await sleep(1500)
    const { out } = await sample(p, 150000, 60)
    const ds = await judge(p, 'A walk 3 m/s', out, 20, 90)
    ok(sd(ds) > 4 && Math.max(...ds) - Math.min(...ds) > 15, `A: distances spread (sd ${sd(ds).toFixed(1)}): not one ring`)
    const ro = await p.evaluate(() => document.querySelector('[data-spawnfeel]')?.textContent ?? '')
    ok(/inner 20\s+outer 40\s+rate 600\/min\s+wedge 90/.test(ro) && /seen off/.test(ro) && /alive \d+\/200/.test(ro) && /last spawn [\d.]+ m at -?[\d.]+°/.test(ro), `A: readout drawn: ${JSON.stringify(ro)}`)
    const sf = await p.evaluate(() => { const s = (window as any).__ather.spawnFeel(); return { speed: Math.hypot(s.vx, s.vz), hp: s.hp } })
    ok(Math.abs(sf.speed - 3) < 1, `A: the layer reads her travel speed (${sf.speed.toFixed(2)} m/s)`)
    await stopWalk(p)
    ;(globalThis as any).meanWalk = ds.reduce((a, b) => a + b, 0) / ds.length
  } catch (e) { fails++; console.log(`FAIL A threw ${String(e).slice(0, 300)}`) } finally { await br.close() }
}
{ // ── B: sprint
  const { br, p } = await open('&spawnfeel=1&rate=600&god=1&seen=0')
  try {
    await sleep(3000); await startWalk(p, 60, 9); await sleep(1500)
    const { out } = await sample(p, 150000, 60)
    const ds = await judge(p, 'B sprint 9 m/s', out, 20, 90)
    const m = ds.reduce((a, b) => a + b, 0) / ds.length, mw = (globalThis as any).meanWalk ?? 0
    ok(m > mw + 5, `B: the band pushed ahead at sprint (mean ${m.toFixed(1)} m vs walk ${mw.toFixed(1)})`)
    await stopWalk(p)
  } catch (e) { fails++; console.log(`FAIL B threw ${String(e).slice(0, 300)}`) } finally { await br.close() }
}
{ // ── C: cap, staying about
  const { br, p } = await open('&spawnfeel=1&rate=600&cap=25&god=1')
  try {
    await sleep(3000); await startWalk(p, 8, 3)
    const alive: number[] = [], t0 = Date.now()
    while (Date.now() - t0 < 120000) { await nudge(p); alive.push(await p.evaluate(() => (window as any).__ather.combat().hollows.length)); if (alive.length > 12 && alive.slice(-8).every(a => a === 25)) break; await sleep(500) }
    console.log(`C alive: ${alive.filter((_, i) => i % 3 === 0).join(',')}`)
    ok(alive.some(a => a === 25) && Math.max(...alive) <= 25, `C: climbs to the cap 25 and never past it (max ${Math.max(...alive)})`)
    ok(alive.findIndex(a => a >= 10) > 0 && alive[0] < 10, `C: climbs (first ${alive[0]})`)
    await stopWalk(p)
    const killed = await p.evaluate(() => { const C = (window as any).__ather.combat(); let n = 0; for (const h of C.hollows) if (n < 4 && h.hp > 0) { h.hp = 0; n++ } return n })
    let maxDrops = 0; for (let f = 0; f < 8; f++) { await nudge(p); await sleep(400); maxDrops = Math.max(maxDrops, await p.evaluate(() => (window as any).__ather.combat().drops.length)) }
    ok(killed >= 1 && maxDrops === 0, `C: ${killed} killed, no grey matter dropped (noPay, max ${maxDrops})`)
  } catch (e) { fails++; console.log(`FAIL C threw ${String(e).slice(0, 300)}`) } finally { await br.close() }
}
/** each logged spawn judged at its spawn frame: on screen (NDC within 1, in front, before the far plane, not past the fog) AND a clear
 *  line from the logged eye (the ground marched every 0.5 m, the structures' boxes slab-tested). The check's own math, not the module's. */
const judgeSeen = (p: P) => p.evaluate(() => {
  const A = (window as any).__ather, log = A.spawnFeel().log as { x?: number; y?: number; z?: number; m?: number[]; c?: number[]; f?: number; how?: string }[]
  const onScreen = (m: number[], x: number, y: number, z: number) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w <= 0) return false
    const nx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, ny = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, nz = (m[2] * x + m[6] * y + m[10] * z + m[14]) / w
    return Math.abs(nx) <= 1 && Math.abs(ny) <= 1 && nz <= 1 }
  const boxHit = (b: any, a: number[], d: number[]) => { let t0 = 0, t1 = 1
    for (const [o, dd, lo, hi] of [[a[0], d[0], b.x0, b.x1], [a[1], d[1], b.y0, b.y1], [a[2], d[2], b.z0, b.z1]]) {
      if (Math.abs(dd) < 1e-9) { if (o < lo || o > hi) return false; continue }
      let ta = (lo - o) / dd, tb = (hi - o) / dd; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return false }
    return true }
  const clear = (c: number[], x: number, y: number, z: number) => {
    const L = Math.hypot(x - c[0], z - c[2]), n = Math.max(2, Math.ceil(L / 0.5))
    for (let i = 1; i < n; i++) { const t = i / n, d = t * L; if (d < 1 || L - d < 1) continue
      const g = A.ground(c[0] + (x - c[0]) * t, c[2] + (z - c[2]) * t); if (Number.isFinite(g) && g > c[1] + (y - c[1]) * t) return false }
    const walls = A.walls(Math.min(c[0], x), Math.min(c[2], z), Math.max(c[0], x), Math.max(c[2], z)), dv = [x - c[0], y - c[1], z - c[2]]
    return !walls.some((b: any) => boxHit(b, c, dv)) }
  let judged = 0, visible = 0, screened = 0; const how: Record<string, number> = {}, eg: string[] = []
  for (const l of log) { if (!l.m || !l.c || l.x === undefined) continue; judged++; how[l.how ?? '?'] = (how[l.how ?? '?'] ?? 0) + 1
    if (Math.hypot(l.x - l.c[0], l.z! - l.c[2]) > (l.f ?? Infinity)) continue
    const pts = [0.2, 1.6, 2.2 + 1.6].map(h => l.y! + h).filter(y => onScreen(l.m!, l.x!, y, l.z!))
    if (pts.length) screened++
    if (pts.some(y => clear(l.c!, l.x!, y, l.z!))) { visible++; if (eg.length < 3) eg.push(`${l.how} d ${Math.hypot(l.x - l.c[0], l.z! - l.c[2]).toFixed(0)}`) } }
  return { judged, visible, screened, how, eg }
})
for (const [tag, q] of [['D seen on', '&spawnfeel=1&rate=600&cap=30&god=1'], ['E seen=0', '&spawnfeel=1&rate=600&cap=30&god=1&seen=0']] as const) {
  const { br, p } = await open(q)
  try {
    await sleep(3000); await startWalk(p, 60, 3, true); await sleep(1500)
    const alive: number[] = [], t0 = Date.now()
    while (Date.now() - t0 < 300000) { await nudge(p); alive.push(await p.evaluate(() => (window as any).__ather.combat().hollows.length))
      const n = await p.evaluate(() => (window as any).__ather.spawnFeel().log.length); if (n >= 30 && alive[alive.length - 1] >= 30) break; await sleep(500) }
    const r = await judgeSeen(p), sf = await p.evaluate(() => { const s = (window as any).__ather.spawnFeel(); return { skipped: s.skipped, fell: s.fell, spawned: s.spawned } })
    console.log(`${tag}: judged ${r.judged}, on screen ${r.screened}, VISIBLE ${r.visible} ${JSON.stringify(r.eg)}; how ${JSON.stringify(r.how)}; fell ${JSON.stringify(sf.fell)} skipped ${sf.skipped}; alive ${alive.filter((_, i) => i % 6 === 0).join(',')}`)
    ok(r.judged >= 30, `${tag}: >= 30 spawns judged at their spawn frame (${r.judged})`)
    if (tag.startsWith('D')) {
      ok(r.visible === 0, `D: 0 of ${r.judged} spawns visible at their spawn frame (on screen ${r.screened}, all occluded)`)
      ok(Math.max(...alive) === 30 && alive[0] < 15, `D: the count still climbs to the cap 30 (${alive[0]} -> max ${Math.max(...alive)})`)
      const ro = await p.evaluate(() => document.querySelector('[data-spawnfeel]')?.textContent ?? '')
      ok(/seen hidden/.test(ro) && /flank \d+\s+far \d+\s+skipped \d+/.test(ro), `D: readout shows the rule + fallbacks: ${JSON.stringify(ro.split('\n')[1] ?? '')}`)
    } else ok(r.visible >= 5, `E: seen=0 puts ${r.visible} of ${r.judged} in plain view (the judge can see one)`)
    await stopWalk(p)
  } catch (e) { fails++; console.log(`FAIL ${tag} threw ${String(e).slice(0, 300)}`) } finally { await br.close() }
}
if (errs.length) console.log('page errors:', JSON.stringify(errs.slice(0, 6), null, 1))
console.log(fails ? `M363 spawnfeel: ${fails} FAIL` : 'M363 spawnfeel: ALL PASS')
process.exit(fails ? 1 : 0)
