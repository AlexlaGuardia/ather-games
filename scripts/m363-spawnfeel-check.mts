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
  await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && (window as any).__ather?.spawnFeel?.(), { timeout: 240000 })
  return { br, p }
}
type P = Awaited<ReturnType<typeof open>>['p']
const nudge = (p: P) => p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', code: 'F13' }))).catch(() => {})

/** move the keeper round a circle (radius R, wall speed v) from where she stands; the heading is the tangent */
const startWalk = (p: P, R: number, v: number) => p.evaluate((R: number, v: number) => {
  const A = (window as any).__ather, st = A.state(), cx = st.px - R, cz = st.pz, w = v / R
  let th = 0, last = performance.now()
  const W = (window as any).__m363 = { on: true, x: st.px, z: st.pz, head: 0 }
  const tick = () => { if (!W.on) return; const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now; th += w * dt
    W.x = cx + Math.cos(th) * R; W.z = cz + Math.sin(th) * R
    W.head = Math.atan2(-Math.sin(th), Math.cos(th))   // d/dth (cos, sin) = (-sin, cos): atan2(dx, dz)
    A.tp(W.x, W.z); requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}, R, v)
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
  const { br, p } = await open('&spawnfeel=1&rate=600&god=1')
  try {
    await sleep(3000); await startWalk(p, 60, 3); await sleep(1500)
    const { out } = await sample(p, 150000, 60)
    const ds = await judge(p, 'A walk 3 m/s', out, 20, 90)
    ok(sd(ds) > 4 && Math.max(...ds) - Math.min(...ds) > 15, `A: distances spread (sd ${sd(ds).toFixed(1)}): not one ring`)
    const ro = await p.evaluate(() => document.querySelector('[data-spawnfeel]')?.textContent ?? '')
    ok(/inner 20\s+outer 40\s+rate 600\/min\s+wedge 90/.test(ro) && /alive \d+\/200/.test(ro) && /last spawn [\d.]+ m at -?[\d.]+°/.test(ro), `A: readout drawn: ${JSON.stringify(ro)}`)
    const sf = await p.evaluate(() => { const s = (window as any).__ather.spawnFeel(); return { speed: Math.hypot(s.vx, s.vz), hp: s.hp } })
    ok(Math.abs(sf.speed - 3) < 1, `A: the layer reads her travel speed (${sf.speed.toFixed(2)} m/s)`)
    await stopWalk(p)
    ;(globalThis as any).meanWalk = ds.reduce((a, b) => a + b, 0) / ds.length
  } catch (e) { fails++; console.log(`FAIL A threw ${String(e).slice(0, 300)}`) } finally { await br.close() }
}
{ // ── B: sprint
  const { br, p } = await open('&spawnfeel=1&rate=600&god=1')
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
if (errs.length) console.log('page errors:', JSON.stringify(errs.slice(0, 6), null, 1))
console.log(fails ? `M363 spawnfeel: ${fails} FAIL` : 'M363 spawnfeel: ALL PASS')
process.exit(fails ? 1 : 0)
