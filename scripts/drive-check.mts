// -- THE NYX COURSER, MEASURED (play lane, play-nyx-drive, 11-30: Alex "we can improve the driving on nyx side") --
// A FRESH keeper (no owner key) at 1280x800 on the continent drives scripted runs on flat land and on a bridge, and the
// numbers a player feels come back: 0-60, brake 60-0, turn radius at crawl and at 15 m/s, the drawn car's smoothness,
// what a parapet does to a glancing car, the camera's trail. Read-only: it writes nothing (no publish, no save).
// ★ A VIRTUAL FRAME CLOCK: after load, performance.now + requestAnimationFrame are wrapped so every frame advances the
// game by EXACTLY the frame time we pick (1/60, 1/20, 1/144, an uneven 25 fps), however slow swiftshader really draws.
// That is what makes "does it handle the same at 20 and 60 fps" a measurement and not a guess.
//   npx tsx scripts/drive-check.mts [--url https://ather.games] [--out dir]     (EliteDesk: tools/edesk-check.sh scripts/drive-check.mts)
// Asserts: 0-60 in 4.8..6.5 s · 60-0 brake <= 36 m · radius at 5 m/s <= 8 m, at 15 m/s <= 22 m · 20 vs 60 fps: 0-60 within
// 0.05 s and the 6 s distance within 1 % · the DRAWN car moves evenly at 144 Hz and an uneven 25 fps (per-frame speed
// spread < 10 %) · a 25 deg glance into a bridge parapet at 20 m/s still has >= 10 m/s 1 s after contact · 0 page errors.
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/drive-check'), q = flag('--q', ''), leg = flag('--leg', '')   // --leg parapet: only the parapet leg
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 1500000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const nums: Record<string, number | string> = {}
try {
  const ctx = await br.createBrowserContext(), kp = await ctx.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  kp.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await kp.goto(`${url}/shimmer/open/continent?hour=13${q ? '&' + q : ''}`, { waitUntil: 'load', timeout: 240000 })
  await kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(3000)
  const hasShown = await kp.evaluate(() => typeof (window as any).__drive.shown === 'function')
  nums.build = hasShown ? 'drive-feel (shown() = the drawn car)' : 'pre-fix (the drawn car IS the physics state)'
  console.log(`  build: ${nums.build}`)
  // the virtual frame clock + the in-page runner (one rAF chain samples every frame, so no round-trip timing noise)
  await kp.evaluate(() => {
    const W = window as any, realRaf = window.requestAnimationFrame.bind(window), realCancel = window.cancelAnimationFrame.bind(window)
    const vt = { now: performance.now(), ms: 1000 / 60, pat: null as number[] | null, i: 0 }
    let queue: { id: number; f: FrameRequestCallback }[] = [], pending = 0, ids = 1
    Object.defineProperty(performance, 'now', { value: () => vt.now, configurable: true })
    window.requestAnimationFrame = (f: FrameRequestCallback) => {
      const id = ids++; queue.push({ id, f })
      if (!pending) pending = realRaf(() => {
        pending = 0; vt.now += vt.pat ? vt.pat[vt.i++ % vt.pat.length] : vt.ms
        const run = queue; queue = []
        for (const r of run) { try { r.f(vt.now) } catch (e) { setTimeout(() => { throw e }) } }
      })
      return id
    }
    window.cancelAnimationFrame = (id: number) => { queue = queue.filter(r => r.id !== id); if (!queue.length && pending) { realCancel(pending); pending = 0 } }
    W.__vt = vt
    // run a plan: { secs, ctl(state) -> input }, sampling the car each frame AFTER the game's own frame (queued later)
    W.__dc = (secs: number, ctl: string) => new Promise(res => {
      const D = W.__drive, f = new Function('s', 'return ' + ctl) as (s: any) => any
      const t0 = vt.now, samples: any[] = []
      D.input(f(D.state()))   // the plan's input is in BEFORE its first frame, so every frame rate starts at t0 (else a run starts one frame late: 50 ms at 20 fps)
      const tick = () => {
        const s = D.state(), sh = D.shown ? D.shown() : { x: s.x, y: s.y, z: s.z, yaw: s.yaw }, ca = D.camAt ? D.camAt() : null
        const ru = D.rush ? D.rush() : null
        samples.push({ t: (vt.now - t0) / 1000, x: s.x, z: s.z, y: s.y, yaw: s.yaw, fwd: s.fwd, vx: s.vx, vz: s.vz, sx: sh.x, sz: sh.z, ca, rb: ru?.burning ?? null, rm: ru?.meter ?? null, drift: s.drift, road: s.road })
        D.input(f(s))
        if ((vt.now - t0) / 1000 < secs) requestAnimationFrame(tick); else { D.input(null); res(samples) }
      }
      requestAnimationFrame(tick)
    })
  })
  type S = { t: number; x: number; z: number; y: number; yaw: number; fwd: number; vx: number; vz: number; sx: number; sz: number; ca: { x: number; y: number; z: number } | null; rb: boolean | null; rm: number | null; drift: boolean; road: number }
  const run = async (secs: number, ctl: string, frameMs: number | number[] = 1000 / 30) => {   // 30 fps unless the leg is ABOUT frame rate (swiftshader frames are slow) {
    await kp.evaluate((m: number | number[]) => { const v = (window as any).__vt; if (Array.isArray(m)) { v.pat = m; v.i = 0 } else { v.pat = null; v.ms = m } }, frameMs)
    return kp.evaluate((s: number, c: string) => (window as any).__dc(s, c), secs, ctl) as Promise<S[]>
  }
  const tp = async (x: number, z: number, yaw: number, speed: number) => { await kp.evaluate((a: number[]) => (window as any).__drive.tp(...a), [x, z, yaw, speed]); await run(0.2, `({ throttle: ${speed > 0 ? 0.25 : 0}, steer: 0, handbrake: false })`) }

  const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { places: { id: string; x: number; z: number }[]; network: { bridges: { pts: number[][]; width: number }[] } }
  if (leg !== 'parapet' && leg !== 'rush' && leg !== 'props') {
  // ── flat dry land: a 60 x 220 m patch (the zone-courser-check search, wider) ──
  const p0 = meta.places[0]
  // the flattest 60 x 180 m patch over a coarse sweep around every place (dry: every probe above 1.5 m)
  const flat = await kp.evaluate((places: { x: number; z: number }[]) => {
    const G = (window as any).__drive.ground
    let best: { x: number; z: number; span: number } | null = null
    for (const p of places) for (let r = 150; r <= 1200; r += 150) for (let a = 0; a < 12; a++) {
      const x = Math.round(p.x + r * Math.cos(a * Math.PI / 6)), z = Math.round(p.z + r * Math.sin(a * Math.PI / 6))
      const hs: number[] = []; for (let dx = -30; dx <= 30; dx += 15) for (let dz = -170; dz <= 10; dz += 15) hs.push(G(x + dx, z + dz))
      if (!hs.every(h => Number.isFinite(h) && h > 1.5)) continue
      const span = Math.max(...hs) - Math.min(...hs)
      if (!best || span < best.span) best = { x, z, span }
      if (span < 1) return best
    }
    return best && best.span < 4 ? best : null
  }, meta.places.slice(0, 40).map(q => ({ x: q.x, z: q.z }))) as { x: number; z: number; span: number } | null
  ok(!!flat, `flat dry land near ${p0.id}: (${flat?.x}, ${flat?.z}), ${flat?.span.toFixed(2)} m of rise over 60 x 180 m`)
  if (!flat) throw new Error('no flat land')

  // ── A/B: 0-60 at 60 fps and 20 fps (heading -z, down the patch) ──
  const accel = async (ms: number) => {
    await tp(flat.x, flat.z, 0, 0)
    const s = await run(6.05, '({ throttle: 1, steer: 0, handbrake: false })', ms)
    // interpolated between frames, so a 50 ms frame does not round the answer up by half a frame
    const i60 = s.findIndex(q => q.fwd >= 26.82)
    const t60 = i60 > 0 ? s[i60 - 1].t + (s[i60].t - s[i60 - 1].t) * (26.82 - s[i60 - 1].fwd) / (s[i60].fwd - s[i60 - 1].fwd) : NaN
    const j = s.findIndex(q => q.t >= 6), u = j > 0 ? (6 - s[j - 1].t) / (s[j].t - s[j - 1].t) : 1
    const x6 = j > 0 ? s[j - 1].x + (s[j].x - s[j - 1].x) * u : s[s.length - 1].x, z6 = j > 0 ? s[j - 1].z + (s[j].z - s[j - 1].z) * u : s[s.length - 1].z
    return { t60, d6: Math.hypot(x6 - flat.x, z6 - flat.z), v6: s[j]?.fwd ?? NaN, frames: s.length }
  }
  const a60 = await accel(1000 / 60), a20 = await accel(1000 / 20)
  Object.assign(nums, { t60_60fps: +a60.t60.toFixed(2), t60_20fps: +a20.t60.toFixed(2), d6_60fps: +a60.d6.toFixed(1), d6_20fps: +a20.d6.toFixed(1) })
  ok(a60.t60 >= 4.8 && a60.t60 <= 6.5, `0-60 mph: ${a60.t60.toFixed(2)} s at 60 fps (spec 5.5; want 4.8..6.5), ${a60.frames} frames`)
  ok(Math.abs(a60.t60 - a20.t60) <= 0.05, `frame rate: 0-60 at 20 fps ${a20.t60.toFixed(2)} s vs 60 fps ${a60.t60.toFixed(2)} s (want within 0.05)`)
  ok(Math.abs(a60.d6 - a20.d6) / a60.d6 <= 0.01, `frame rate: 6 s of throttle covers ${a20.d6.toFixed(1)} m at 20 fps vs ${a60.d6.toFixed(1)} m at 60 (want within 1 %)`)

  // ── brake 60-0 ──
  await tp(flat.x, flat.z, 0, 26.82)
  const bs = await run(3, '({ throttle: s.fwd > 0.05 ? -1 : 0, steer: 0, handbrake: false })')
  const stopI = bs.findIndex(q => q.fwd <= 0.05)
  const v0 = bs[0].fwd, bd = stopI >= 0 ? Math.hypot(bs[stopI].x - bs[0].x, bs[stopI].z - bs[0].z) : NaN
  nums.brake_m = +bd.toFixed(1); nums.brake_s = stopI >= 0 ? +bs[stopI].t.toFixed(2) : 'never'
  ok(bd <= 36, `brake from ${(v0 / 0.44704).toFixed(0)} mph: ${bd.toFixed(1)} m in ${nums.brake_s} s (spec 100 ft = 30.5 m; want <= 36)`)

  // ── turn radius: full lock, speed held ──
  const radius = async (v: number) => {
    await tp(flat.x - 20, flat.z - 100, 0, v)
    const s = await run(6, `({ throttle: s.fwd < ${v} ? 1 : 0, steer: 1, handbrake: false })`)
    const tail = s.filter(q => q.t > 2.5)
    const cx = (Math.max(...tail.map(q => q.x)) + Math.min(...tail.map(q => q.x))) / 2, cz = (Math.max(...tail.map(q => q.z)) + Math.min(...tail.map(q => q.z))) / 2
    return tail.reduce((a, q) => a + Math.hypot(q.x - cx, q.z - cz), 0) / tail.length
  }
  const r5 = await radius(5), r15 = await radius(15)
  nums.radius5 = +r5.toFixed(1); nums.radius15 = +r15.toFixed(1)
  ok(r5 <= 8, `full lock at 5 m/s: radius ${r5.toFixed(1)} m (want <= 8)`)
  ok(r15 <= 22, `full lock at 15 m/s: radius ${r15.toFixed(1)} m (want <= 22)`)

  // ── the DRAWN car's smoothness: steady 20 m/s, per-frame drawn speed spread ──
  const smooth = async (frames: number | number[], label: string) => {
    await tp(flat.x + 20, flat.z, 0, 20)
    const s = await run(0.8, '({ throttle: s.fwd < 20 ? 0.6 : 0.35, steer: 0, handbrake: false })', frames)
    const sp: number[] = []
    for (let i = 2; i < s.length; i++) { const dt = s[i].t - s[i - 1].t; if (dt > 0) sp.push(Math.hypot(s[i].sx - s[i - 1].sx, s[i].sz - s[i - 1].sz) / dt) }
    const m = sp.reduce((a, b) => a + b, 0) / sp.length, sd = Math.sqrt(sp.reduce((a, b) => a + (b - m) ** 2, 0) / sp.length)
    console.log(`  ${label}: drawn speed ${m.toFixed(1)} m/s +- ${sd.toFixed(2)} over ${sp.length} frames`)
    return sd / m
  }
  const cv144 = await smooth(1000 / 144, '144 Hz'), cv25 = await smooth([33, 47, 38, 42, 36, 44], 'uneven 25 fps')
  nums.jitter144 = +(cv144 * 100).toFixed(1) + '%'; nums.jitter25 = +(cv25 * 100).toFixed(1) + '%'
  ok(cv144 < 0.1, `smooth at 144 Hz: drawn speed spread ${(cv144 * 100).toFixed(1)} % (want < 10 %)`)
  ok(cv25 < 0.1, `smooth at an uneven 25 fps: drawn speed spread ${(cv25 * 100).toFixed(1)} % (want < 10 %)`)

  // ── the camera's trail at 25 m/s (how far behind the car it sits) ──
  {
    await tp(flat.x + 20, flat.z, 0, 25)
    const s = await run(2.5, '({ throttle: s.fwd < 25 ? 0.8 : 0.45, steer: 0, handbrake: false })')
    const last = s[s.length - 1]
    if (last.ca) { const d = Math.hypot(last.ca.x - last.sx, last.ca.z - last.sz); nums.camTrail25 = +d.toFixed(1); console.log(`  camera trail at 25 m/s: ${d.toFixed(1)} m behind (chaseShape back at that speed ~7.6)`) }
    else console.log('  camera trail: no camAt() on this build (pre-fix): not measured')
  }

  // ── M320 the camera's distance with speed: ?drive=nfs pulls IN at speed (90 % vmax nearer than 30 %); classic pulls back.
  //    With the flag it also shoots 30 / 60 / 100 mph and a 60 mph turn for Alex's feel call (--out dir). ──
  {
    const top = await kp.evaluate(() => (window as any).__drive.tune().top as number)
    const chase = await kp.evaluate(() => { const d = (window as any).__drive.dials?.(); return (d?.chase ?? 'classic') as string })
    const hold = async (v: number, steer = 0, secs = 2.5) => {
      await tp(flat.x + 20, flat.z, 0, v)
      const s = await run(secs, `({ throttle: s.fwd < ${v} ? 1 : 0, steer: ${steer}, handbrake: false })`)
      const l = s[s.length - 1]
      return l.ca ? { d: Math.hypot(l.ca.x - l.sx, l.ca.z - l.sz), h: l.ca.y - l.y, v: l.fwd } : null
    }
    const lo = await hold(0.3 * top), hi = await hold(0.9 * top)
    if (lo && hi) {
      nums.camD30 = +lo.d.toFixed(2); nums.camD90 = +hi.d.toFixed(2); nums.camH30 = +lo.h.toFixed(2); nums.camH90 = +hi.h.toFixed(2)
      console.log(`  camera (${chase}, top ${top.toFixed(1)} m/s): ${lo.d.toFixed(2)} m behind / ${lo.h.toFixed(2)} m up at 30 % (${lo.v.toFixed(1)} m/s) -> ${hi.d.toFixed(2)} m / ${hi.h.toFixed(2)} m at 90 % (${hi.v.toFixed(1)} m/s)`)
      if (chase === 'nfs') ok(hi.d < lo.d, `nfs: the camera pulls IN with speed (${hi.d.toFixed(2)} m at 90 % < ${lo.d.toFixed(2)} m at 30 %)`)
      else ok(hi.d >= lo.d - 0.05, `classic (default) camera unchanged: no pull-in with speed (${hi.d.toFixed(2)} m at 90 % vs ${lo.d.toFixed(2)} m at 30 %)`)
    } else ok(false, 'camera distance: no camAt() on this build')
    // the shots: off the start card (any key), down the longest straight paved road (the flat patch can hold trees and
    // houses; a road never does), 1.5 s at each speed (the pose, heading and FOV have settled by then)
    const road = (() => { let best: { L: number; ax: number; az: number; yaw: number } | null = null
      for (const r of (meta as any).roads as { kind: string; pts: number[][] }[]) { if (r.kind !== 'paved' && r.kind !== 'road') continue
        const p = r.pts; for (let i = 0; i < p.length; i++) for (let j = i + 12; j < p.length; j++) {
          const ax = p[i][0], az = p[i][1], bx = p[j][0], bz = p[j][1], L = Math.hypot(bx - ax, bz - az); if (L < 150) continue
          const dev = Math.max(...p.slice(i, j + 1).map(q => Math.abs(((q[0] - ax) * (bz - az) - (q[1] - az) * (bx - ax)) / L)))
          if (dev < 1.5 && (!best || L > best.L)) best = { L, ax, az, yaw: Math.atan2(-(bx - ax) / L, -(bz - az) / L) }
          break } }
      return best })()
    if (chase === 'nfs') { await kp.keyboard.press('Shift'); await sleep(300) }
    if (chase === 'nfs') for (const [mph, steer] of [[30, 0], [60, 0], [100, 0], [60, 0.5]] as const) {
      if (road) { await tp(road.ax, road.az, road.yaw, mph / 2.23694); await run(1.5, `({ throttle: s.fwd < ${mph / 2.23694} ? 1 : 0, steer: ${steer}, handbrake: false })`) }
      else await hold(mph / 2.23694, steer, steer ? 1.2 : 2.5)
      const blur = await kp.evaluate(() => document.querySelector('[data-speed-blur]')?.getAttribute('data-speed-blur') ?? '0')
      await kp.screenshot({ path: `${out}/nfs-${mph}mph${steer ? '-turn' : ''}.png` })
      console.log(`  shot nfs-${mph}mph${steer ? '-turn' : ''}.png (radial blur ${blur} px)`)
    }
  }

  }
  // ── M326 RUSH (?rush=1; --leg rush runs only this). Without the flag: no meter, dials.rush 0, nothing else changes. ──
  {
    const dl = await kp.evaluate(() => (window as any).__drive.dials?.() ?? {}) as Record<string, number>
    const meterEl = async () => kp.evaluate(() => { const e = document.querySelector('[data-rush-meter]'); return e ? { m: Number(e.getAttribute('data-rush-meter')), on: Number(e.getAttribute('data-rush-on')) } : null })
    if (!dl.rush) {
      ok(!(await meterEl()), `rush off (no ?rush=1): no Rush meter on the HUD, dials.rush ${dl.rush ?? 'absent'}`)
    } else {
      const top = await kp.evaluate(() => (window as any).__drive.tune().top as number)
      const mph = (v: number) => (v * 2.23694).toFixed(1)
      nums.rushDials = JSON.stringify({ rushTime: dl.rushTime, rushTopMul: dl.rushTopMul, rushThrust: dl.rushThrust, rushDriftFill: dl.rushDriftFill, rushAirFill: dl.rushAirFill, rushFov: dl.rushFov, offTopFrac: dl.offTopFrac })
      await kp.keyboard.press('Enter'); await sleep(300)   // off the start card (Shift is the Rush key now)
      // the longest straight paved / road stretch (the M320 shot road), and flat dry land well off any road
      const road = (() => { let best: { L: number; ax: number; az: number; yaw: number } | null = null
        for (const r of (meta as any).roads as { kind: string; pts: number[][] }[]) { if (r.kind !== 'paved' && r.kind !== 'road') continue
          const p = r.pts; for (let i = 0; i < p.length; i++) for (let j = i + 12; j < p.length; j++) {
            const ax = p[i][0], az = p[i][1], bx = p[j][0], bz = p[j][1], L = Math.hypot(bx - ax, bz - az); if (L < 150) continue
            const dev = Math.max(...p.slice(i, j + 1).map(q => Math.abs(((q[0] - ax) * (bz - az) - (q[1] - az) * (bx - ax)) / L)))
            if (dev < 1.5 && (!best || L > best.L)) best = { L, ax, az, yaw: Math.atan2(-(bx - ax) / L, -(bz - az) / L) }
            break } }
        return best })()
      ok(!!road, `a straight road for the burst: ${road?.L.toFixed(0)} m`)
      const off = await kp.evaluate((places: { x: number; z: number }[]) => {
        const D = (window as any).__drive, G = D.ground
        let best: { x: number; z: number; span: number } | null = null
        for (const p of places) for (let r = 150; r <= 1200; r += 150) for (let a = 0; a < 12; a++) {
          const x = Math.round(p.x + r * Math.cos(a * Math.PI / 6)), z = Math.round(p.z + r * Math.sin(a * Math.PI / 6))
          const hs: number[] = []; for (let dx = -30; dx <= 30; dx += 15) for (let dz = -170; dz <= 10; dz += 15) hs.push(G(x + dx, z + dz))
          if (!hs.every(h => Number.isFinite(h) && h > 1.5)) continue
          D.tp(x, z, 0, 0); const rd = D.state().road as number; D.tp(x, z - 90, 0, 0); const rd2 = D.state().road as number
          if (rd < 15 || rd2 < 15) continue
          const span = Math.max(...hs) - Math.min(...hs)
          if (!best || span < best.span) best = { x, z, span }
          if (span < 1) return best
        }
        return best && best.span < 4 ? best : null
      }, meta.places.slice(0, 40).map(q => ({ x: q.x, z: q.z }))) as { x: number; z: number; span: number } | null
      ok(!!off, `flat dry land off road: (${off?.x}, ${off?.z}), ${off?.span.toFixed(2)} m rise`)
      // R1 drifting fills the meter: an empty meter, 25 m/s on the flat, a handbrake TAP while steering, then hold the drift
      if (off) {
        await tp(off.x, off.z, 0, 25)
        await kp.evaluate(() => { (window as any).__drive.rushFill(0); (window as any).__k = 0 })
        const s = await run(3, '((globalThis.__k = (globalThis.__k || 0) + 1), { throttle: 1, steer: -0.8, handbrake: globalThis.__k > 2 && globalThis.__k < 5 })')
        const dT = s.filter(q => q.drift).length * (s[1].t - s[0].t), m = s[s.length - 1].rm ?? 0
        nums.rushDriftT = +dT.toFixed(2); nums.rushDriftMeter = +m.toFixed(3)
        ok(dT > 1 && m > 0.25, `drifting fills Rush: ${dT.toFixed(2)} s of drift -> meter ${m.toFixed(2)} (from 0)`)
      }
      // R2 the release: a full meter at stock top on the straight; Shift (scripted) burns it for rushTime, the speed goes
      // above stock vmax, then comes back down
      if (road) {
        await tp(road.ax, road.az, road.yaw, top)
        await run(0.3, '({ throttle: 1, steer: 0, handbrake: false })')
        await kp.evaluate(() => (window as any).__drive.rushFill(1))
        // the HUD redraws every 0.12 s of GAME time and the virtual clock only moves inside run(): step frames (capped) until
        // the HUD shows the meter STATE, then assert both read full (M334: it was read before any frame, so it showed the
        // drift leg's 0.835)
        let full = await meterEl(), st = -1
        for (let i = 0; i < 12; i++) {
          st = await kp.evaluate(() => (window as any).__drive.rush().meter as number)
          if (full && Math.abs(full.m - st) < 0.005) break
          await run(0.13, '({ throttle: 1, steer: 0, handbrake: false })'); await sleep(50); full = await meterEl()
        }
        ok(st > 0.99 && !!full && Math.abs(full.m - st) < 0.005, `HUD meter reads full (HUD ${full?.m}, state ${st.toFixed(3)})`)
        // those frames drove the car on down the straight: back to its start at stock top, full again (the burst's geometry
        // as before the HUD wait; the HUD keeps reading full, the meter never left 1)
        await tp(road.ax, road.az, road.yaw, top)
        await run(0.3, '({ throttle: 1, steer: 0, handbrake: false })')
        await kp.evaluate(() => (window as any).__drive.rushFill(1))
        await kp.screenshot({ path: `${out}/rush-full.png` })
        // ONE continuous run in GAME time (M326 play-M326rush 12-02): Shift held for the first 36 frames (1.2 s), then let go.
        // The old leg split it in two runs with a meterEl + screenshot between them, but the game's own rAF loop keeps
        // stepping the virtual clock while the page is idle, so every frame of that gap burned meter UNSAMPLED (a ~3 fps
        // edesk screenshot = ~6 frames: the burn read 2.80 s for a 3.00 s burst)
        await kp.evaluate(() => { (window as any).__k = 0 })
        const s = await run(7.2, '((globalThis.__k = (globalThis.__k || 0) + 1), { throttle: 1, steer: 0, handbrake: false, rush: globalThis.__k <= 36 })')
        const dtF = s[1].t - s[0].t, burnT = s.filter(q => q.rb).length * dtF
        const iPk = s.reduce((b, q, i) => (q.fwd > s[b].fwd ? i : b), 0), peak = s[iPk].fwd
        const lastBurn = s.map(q => q.rb).lastIndexOf(true), endT = lastBurn >= 0 ? s[lastBurn].t : 0
        const after = s.find(q => q.t >= endT + 3) ?? s[s.length - 1]
        nums.rushStart = +s[0].fwd.toFixed(2); nums.rushPeakMph = +mph(peak); nums.rushBurnT = +burnT.toFixed(2); nums.rushAfter3sMph = +mph(after.fwd)
        console.log(`  rush: start ${mph(s[0].fwd)} mph, peak ${mph(peak)} mph at ${s[iPk].t.toFixed(2)} s, burned ${burnT.toFixed(2)} s, 3 s after ${mph(after.fwd)} mph`)
        ok(peak > top * 1.06, `Rush lifts speed above stock vmax: peak ${mph(peak)} mph > ${mph(top)} x 1.06`)
        ok(Math.abs(burnT - dl.rushTime) < 0.2, `the burst lasts the set time: ${burnT.toFixed(2)} s (rushTime ${dl.rushTime})`)
        ok(after.fwd < peak - 2, `then returns: ${mph(after.fwd)} mph 3 s after < peak ${mph(peak)}`)
        // empties: the meter the frame the burn ends (not 4 s later, when a hop or a slide off the straight may have
        // charged it again, which is Rush working as designed)
        const endS = lastBurn >= 0 ? s[lastBurn + 1] : undefined
        const tail = s.slice(lastBurn + 1)
        nums.rushMeterAtEnd = endS?.rm ?? 'never'; nums.rushMeterRunEnd = +(s[s.length - 1].rm ?? -1).toFixed(3)
        console.log(`  rush: meter ${endS?.rm} the frame the burn ends; ${(s[s.length - 1].rm ?? 0).toFixed(3)} at run end (${tail.filter(q => q.drift).length} drift frames, max ${Math.max(...tail.map(q => q.y)).toFixed(1)} m y after)`)
        ok(!!endS && endS.rb === false && endS.rm === 0, `the burst empties the meter: ${endS?.rm} the frame it ends (at ${endS?.t.toFixed(2)} s)`)
        // the HUD punch: a second burst from full, read mid-burn (its timing is not measured, so a slow screenshot is fine)
        await tp(road.ax, road.az, road.yaw, top)
        await kp.evaluate(() => (window as any).__drive.rushFill(1))
        await run(1.2, '({ throttle: 1, steer: 0, handbrake: false, rush: true })')
        const mid = await meterEl()
        await kp.screenshot({ path: `${out}/rush-burn.png` })
        await run(0.1, '({ throttle: 0, steer: 0, handbrake: false, rush: false })')
        ok(!!mid && mid.on > 0.5, `HUD punch while burning (${mid?.on}; drives FOV + streaks)`)
      }
      // R3 off road costs top speed: 4 s full throttle from stock top on the straight vs on the flat off road
      if (road && off) {
        await kp.evaluate(() => (window as any).__drive.rushFill(0))
        await tp(road.ax, road.az, road.yaw, top); const on = (await run(3, '({ throttle: 1, steer: 0, handbrake: false })')).at(-1)!
        await tp(off.x, off.z, 0, top); const of = (await run(3, '({ throttle: 1, steer: 0, handbrake: false })')).at(-1)!
        await kp.screenshot({ path: `${out}/rush-offroad.png` })
        nums.onRoad3sMph = +mph(on.fwd); nums.offRoad3sMph = +mph(of.fwd)
        ok(of.road > 10 && of.fwd < on.fwd - 3, `off road top < on road: ${mph(of.fwd)} mph off (${of.road.toFixed(0)} m from a road) vs ${mph(on.fwd)} mph on, 3 s from ${mph(top)}`)
      }
    }
  }
  // ── M334 COURSER vs ROADSIDE PROPS (?carprops=1; --leg props runs only this): a tree head on stops the car, a glancing
  // one slides it past, a roadside post breaks away (falls, the car keeps >= 80 %). Without the flag: the probe is off and
  // nothing is ever knocked. ──
  if (leg === '' || leg === 'props') {
    const pr0 = await kp.evaluate(() => (window as any).__drive.props?.() ?? null) as { on: boolean; solidHits: number; knocked: number; down: number } | null
    if (!pr0?.on) {
      ok(!pr0 || (!pr0.on && pr0.knocked === 0), `carprops off (no ?carprops=1): props probe ${pr0 ? 'off' : 'absent'}, nothing knocked`)
      nums.carprops = 'off'
    } else {
      nums.carprops = 'on'
      type P = { x: number; z: number; y: number; r: number; kind: string; id: number; down: boolean }
      const near = (x: number, z: number, r: number) => kp.evaluate((a: number[]) => (window as any).__drive.propsNear(a[0], a[1], a[2]), [x, z, r]) as Promise<P[]>
      const props = async () => kp.evaluate(() => (window as any).__drive.props()) as Promise<{ solidHits: number; knocked: number; down: number }>
      const G = async (x: number, z: number) => kp.evaluate((a: number[]) => (window as any).__drive.ground(a[0], a[1]), [x, z]) as Promise<number>
      // paved / road stretches from the map, sampled every few points: the posts and trees round them
      const spots: [number, number][] = []
      for (const r of (meta as any).roads as { kind: string; pts: number[][] }[]) if (r.kind === 'paved' || r.kind === 'road') for (let i = 4; i < r.pts.length; i += 25) spots.push([r.pts[i][0], r.pts[i][1]])
      // the trees stream in round the car: stand it at a spot and let a few frames scatter the blocks
      const visit = async (x: number, z: number) => { await kp.evaluate((a: number[]) => (window as any).__drive.tp(a[0], a[1], 0, 0), [x, z]); await run(0.6, '({ throttle: 0, steer: 0, handbrake: true })') }
      const clearOf = (all: P[], ax: number, az: number, bx: number, bz: number, skip: number, pad: number) => all.every(p => {
        if (p.id === skip && p.kind !== 'post') return true
        const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez, t = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.z - az) * ez) / l2))
        return Math.hypot(p.x - ax - ex * t, p.z - az - ez * t) > pad + p.r })
      // P1 a post: two posts 25 m apart on one edge; start 30 % of the way from the first, aimed at the second, at 22 m/s
      let postDone = false
      for (const [sx, sz] of spots.slice(0, 60)) {
        if (postDone) break
        await visit(sx, sz)
        const all = await near(sx, sz, 70), posts = all.filter(p => p.kind === 'post' && !p.down)
        for (const A of posts) { if (postDone) break
          for (const B of posts) {
            const L = Math.hypot(B.x - A.x, B.z - A.z); if (L < 24.5 || L > 25.5) continue
            const ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, S = { x: A.x + ux * 7.5, z: A.z + uz * 7.5 }
            if (!clearOf(all.filter(p => p.id !== B.id || p.kind !== 'post'), S.x, S.z, B.x + ux * 6, B.z + uz * 6, -1, 1.6)) continue
            if (Math.abs((await G(S.x, S.z)) - (await G(B.x, B.z))) > 1.2) continue
            const before = await props(), yaw = Math.atan2(-ux, -uz)
            await kp.evaluate((a: number[]) => (window as any).__drive.tp(a[0], a[1], a[2], 22), [S.x, S.z, yaw])
            // a road in a bore: its posts stand on the hill above it (drawn on the summit), out of the car's reach. Skip.
            const cy = await kp.evaluate(() => (window as any).__drive.state().y as number)
            if (Math.abs(cy - (B.y + 0.3)) > 1.5) continue
            const s = await run(1.6, '({ throttle: 1, steer: 0, handbrake: false })')
            const along = (q: S) => (q.x - B.x) * ux + (q.z - B.z) * uz
            const ci = s.findIndex(q => along(q) > -(1.2 + 1.0 + 0.1))   // the nose disc reaches the post
            if (ci < 1) continue
            const v0 = s[ci - 1].fwd, win = s.filter(q => q.t >= s[ci].t && q.t <= s[ci].t + 1), vMin = Math.min(...win.map(q => Math.hypot(q.vx, q.vz)))
            await kp.screenshot({ path: `${out}/props-post.png` })
            const after = await props(), bNow = (await near(B.x, B.z, 0.5)).find(p => p.kind === 'post' && p.id === B.id)
            nums.propsPostV0 = +v0.toFixed(2); nums.propsPostKeep = +(vMin / v0).toFixed(3)
            const lat = Math.min(...s.map(q => Math.abs((q.x - B.x) * uz - (q.z - B.z) * ux))), yAt = s[ci].y
            console.log(`  post ${B.id} at (${B.x.toFixed(1)}, ${B.z.toFixed(1)}) y ${B.y.toFixed(2)}: car passes ${lat.toFixed(2)} m off it, car y ${yAt.toFixed(2)}`)
            console.log(`  post: ${v0.toFixed(1)} m/s at the post, lowest ${vMin.toFixed(1)} m/s in the 1 s after (${(vMin / v0 * 100).toFixed(1)} %), knocked +${after.knocked - before.knocked}`)
            ok(after.knocked > before.knocked && !!bNow?.down, `a roadside post breaks away: knocked (+${after.knocked - before.knocked}), post ${B.id} lies down (${bNow?.down})`)
            ok(vMin >= 0.8 * v0, `the car keeps >= 80 % through it: ${(vMin / v0 * 100).toFixed(1)} %`)
            ok(after.solidHits === before.solidHits, `a post is not a solid hit (no thump): solid hits ${before.solidHits} -> ${after.solidHits}`)
            postDone = true; break
          }
        }
      }
      ok(postDone, 'found a clear pair of roadside posts to drive through')
      // T1/T2 a tree: a clear 16 m run-up on level ground, head on at 15 m/s (a stop) and glancing (a slide past it)
      let treeDone = false
      for (const [sx, sz] of spots.slice(0, 80)) {
        if (treeDone) break
        await visit(sx, sz)
        const all = await near(sx, sz, 60)
        for (const T of all.filter(p => p.kind === 'tree')) { if (treeDone) break
          for (let a = 0; a < 8 && !treeDone; a++) {
            const ux = Math.cos(a * Math.PI / 4), uz = Math.sin(a * Math.PI / 4), lat = 0.8 * (1 + T.r), px = -uz, pz = ux
            const S = { x: T.x - ux * 16, z: T.z - uz * 16 }, S2 = { x: S.x + px * lat, z: S.z + pz * lat }
            const others = all.filter(p => !(p.kind === 'tree' && p.id === T.id))
            if (!clearOf(others, S.x, S.z, T.x + ux * 12, T.z + uz * 12, -1, 2.6) || !clearOf(others, S2.x, S2.z, T.x + ux * 12 + px * lat, T.z + uz * 12 + pz * lat, -1, 2.6)) continue
            const hs = await Promise.all([S, S2, { x: T.x, z: T.z }, { x: T.x + ux * 12, z: T.z + uz * 12 }].map(q => G(q.x, q.z)))
            if (!hs.every(h => Number.isFinite(h) && h > 1.5) || Math.max(...hs) - Math.min(...hs) > 1.5) continue
            const yaw = Math.atan2(-ux, -uz)
            const along = (q: S) => (q.x - T.x) * ux + (q.z - T.z) * uz, dist = (q: S) => Math.hypot(q.x - T.x, q.z - T.z)
            // head on
            const h0 = await props()
            await kp.evaluate((a: number[]) => (window as any).__drive.tp(a[0], a[1], a[2], 15), [S.x, S.z, yaw])
            const s1 = await run(2, '({ throttle: 0.4, steer: 0, handbrake: false })')
            await kp.screenshot({ path: `${out}/props-tree-headon.png` })
            const h1 = await props(), ci = s1.findIndex(q => along(q) > -(1.2 + 1.0 + T.r + 0.1))
            const end = s1[s1.length - 1], maxAlong = Math.max(...s1.map(along)), v0 = ci > 0 ? s1[ci - 1].fwd : NaN
            const vAfter = ci >= 0 ? Math.max(...s1.filter(q => q.t >= s1[ci].t + 0.3).map(q => Math.max(0, q.fwd))) : NaN
            nums.propsTreeHeadV0 = +v0.toFixed(2); nums.propsTreeHeadAfter = +vAfter.toFixed(2)
            console.log(`  tree head on (r ${T.r.toFixed(2)}): ${v0.toFixed(1)} m/s at contact, at most ${vAfter.toFixed(1)} m/s forward 0.3 s on, nearest the trunk ${maxAlong.toFixed(2)} m along, end ${Math.hypot(end.vx, end.vz).toFixed(1)} m/s`)
            ok(h1.solidHits > h0.solidHits, `tree head on: a solid hit (${h0.solidHits} -> ${h1.solidHits})`)
            ok(maxAlong < -(T.r + 0.5) && vAfter < 0.3 * v0, `tree head on: a stop, not through (centre stays ${(-maxAlong).toFixed(2)} m short; forward ${vAfter.toFixed(1)} of ${v0.toFixed(1)} m/s)`)
            // glancing
            await kp.evaluate((a: number[]) => (window as any).__drive.tp(a[0], a[1], a[2], 15), [S2.x, S2.z, yaw])
            const s2 = await run(2.4, '({ throttle: 0.4, steer: 0, handbrake: false })')
            await kp.screenshot({ path: `${out}/props-tree-glance.png` })
            const h2 = await props(), gi = s2.findIndex(q => dist(q) < 1.2 + 1.0 + T.r + 0.2)
            const gv0 = gi > 0 ? Math.hypot(s2[gi - 1].vx, s2[gi - 1].vz) : NaN, g1 = gi >= 0 ? s2.find(q => q.t >= s2[gi].t + 1) : undefined
            const gv1 = g1 ? Math.hypot(g1.vx, g1.vz) : NaN, gEnd = along(s2[s2.length - 1]), gMin = Math.min(...s2.map(dist))
            nums.propsTreeGlanceV0 = +gv0.toFixed(2); nums.propsTreeGlanceV1 = +gv1.toFixed(2)
            console.log(`  tree glancing (${lat.toFixed(2)} m off its line): ${gv0.toFixed(1)} m/s at contact, ${gv1.toFixed(1)} m/s 1 s on, ends ${gEnd.toFixed(1)} m past it, nearest ${gMin.toFixed(2)} m`)
            ok(h2.solidHits > h1.solidHits, `tree glancing: a solid hit (${h1.solidHits} -> ${h2.solidHits})`)
            ok(gv1 >= 0.5 * gv0 && gv1 < gv0 && gEnd > 2 && gMin > T.r + 0.5, `tree glancing: a slide past it (${gv1.toFixed(1)} of ${gv0.toFixed(1)} m/s 1 s on, ${gEnd.toFixed(1)} m past, never inside: nearest ${gMin.toFixed(2)} m)`)
            treeDone = true
          }
        }
      }
      ok(treeDone, 'found a clear tree with a level run-up')
    }
  }
  // ── a parapet: the 127 m bridge, a 25 deg glance at 20 m/s ──
  if (leg !== 'rush' && leg !== 'props') {
    // a span over open water (bridgeRail only holds where the land beside the deck has fallen away: region.ts), 12 m of
    // deck ahead of the start, glancing 25 deg toward the side the land is lowest
    const spans = await kp.evaluate((bs: { pts: number[][]; width: number }[]) => {
      const G = (window as any).__drive.ground, out: { bi: number; k: number; side: number }[] = []
      bs.forEach((b, bi) => { for (let k = 2; k < b.pts.length - 6; k++) {
        const A = b.pts[k], B = b.pts[k + 4], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz) || 1, nx = dz / L, nz = -dx / L
        for (const side of [1, -1]) { let dry = false; for (let t = 0; t <= 1; t += 0.25) for (const o of [b.width / 2, b.width / 2 + 3]) { const x = A[0] + dx * t + nx * side * o, z = A[1] + dz * t + nz * side * o; if (G(x, z) > A[2] - 1.2) dry = true }
          if (!dry) { out.push({ bi, k, side }); return } }
      } })
      return out
    }, meta.network.bridges.map(q => ({ pts: q.pts, width: q.width })))
    console.log(`  spans over water: ${spans.length} of ${meta.network.bridges.length} bridges`)
    const sp0 = spans[0] ?? { bi: 0, k: 1, side: 1 }
    const b = { ...meta.network.bridges[sp0.bi], L: 0 }; b.L = b.pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - b.pts[i][0], p[1] - b.pts[i][1]), 0)
    const k = sp0.k, A = b.pts[k], B = b.pts[k + 4], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz)
    // the side normal (dz, -dx)/L is the deck's LEFT; turning left is yaw UP (courser.ts: positive steer = right = yaw down)
    const yawB = Math.atan2(-dx / L, -dz / L), yaw = yawB + sp0.side * 25 * Math.PI / 180, rail = b.width / 2 - 0.9
    const offOf = (q: { x: number; z: number }) => {   // distance to the deck's centre line (the whole polyline: decks curve)
      let m = Infinity
      for (let i = 0; i < b.pts.length - 1; i++) { const P = b.pts[i], Q = b.pts[i + 1], ex = Q[0] - P[0], ez = Q[1] - P[1], l2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((q.x - P[0]) * ex + (q.z - P[1]) * ez) / l2)); m = Math.min(m, Math.hypot(q.x - P[0] - ex * t, q.z - P[1] - ez * t)) }
      return m
    }
    await tp(A[0], A[1], yaw, 20)
    const s = await run(2.2, '({ throttle: 1, steer: 0, handbrake: false })')
    const hi = s.findIndex(q => offOf(q) >= rail - 0.05)
    const after = hi >= 0 ? s.find(q => q.t >= s[hi].t + 1) : undefined
    const v1 = after ? Math.hypot(after.vx, after.vz) : NaN
    // over the slide (contact to 1 s after): a slide along a short span carries the car off the deck's END, which is not the rail failing
    const maxOff = Math.max(...s.filter(q => hi < 0 || q.t <= s[hi].t + 1).map(offOf))
    nums.parapet_v1 = +v1.toFixed(1)
    console.log(`  bridge (${b.L.toFixed(0)} m, rail at ${rail.toFixed(1)} m off its line): contact at ${hi >= 0 ? s[hi].t.toFixed(2) : 'never'} s, furthest off ${maxOff.toFixed(2)} m`)
    ok(hi >= 0 && maxOff < rail + 0.6, `parapet holds the car on the deck for the 1 s slide (furthest ${maxOff.toFixed(2)} m off, rail ${rail.toFixed(1)})`)
    ok(v1 >= 10, `parapet glance: ${v1.toFixed(1)} m/s 1 s after contact from 20 m/s (want >= 10: a slide, not a stop)`)
  }
  await kp.screenshot({ path: `${out}/drive-end.png` })
  await ctx.close()
} catch (e) { ok(false, `run: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
console.log('NUMBERS ' + JSON.stringify(nums))
writeFileSync(`${out}/numbers.json`, JSON.stringify(nums, null, 1))
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
