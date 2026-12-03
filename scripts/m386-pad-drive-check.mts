// BETA M386: THE COURSER ON A CONTROLLER (Alex 12-03). A fake Xbox pad (navigator.getGamepads stubbed, standard
// mapping) drives the continent's courser at 1280x800 with a fresh keeper (no owner key). Read-only: it writes nothing.
// Same VIRTUAL FRAME CLOCK as drive-check.mts (every frame advances the game exactly 1/30 s), so the runs compare.
//   npx tsx scripts/m386-pad-drive-check.mts [--url https://ather.games] [--out dir]   (EliteDesk: tools/edesk-check.sh scripts/m386-pad-drive-check.mts)
// Asserts, on flat dry land:
//   1. RT 0.4 is PARTIAL acceleration: its speed curve sits between rest and the full-RT run at every sample, and its
//      first-second gain is 0.25..0.6 of full's (the trigger's travel reaches the throttle, not rounded to 0 / 1)
//   2. LT at 20 m/s brakes (never straight into reverse); LT from rest reverses
//   3. a FEATHERED drift holds: e-brake (A) tapped at 25 m/s with the stick over, then RT 0.4: still drifting 1.2 s on;
//      the same with the gas lifted ends the drift
//   4. the pad legend names the pedals while driving · 0 page errors
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m386-pad-drive-check')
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
  await kp.evaluateOnNewDocument(() => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    // the fake Xbox pad: listed from the start; set(i, value) moves a button's TRAVEL (a trigger's 0..1), axes() the sticks
    const btn = (v: number) => ({ pressed: v > 0.1, touched: v > 0, value: v })
    const buttons = Array.from({ length: 17 }, () => btn(0))
    const pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons }
    ;(window as any).__fake = { set: (i: number, v: number) => { buttons[i] = btn(v); pad.timestamp++ }, axes: (a: number[]) => { pad.axes = a; pad.timestamp++ } }
    Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => [pad, null, null, null] })
  })
  await kp.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(3000)
  await kp.keyboard.press('F9')   // the start card goes on any key (F9 means nothing in the game); the pad bridge mounts after it
  await kp.waitForFunction(() => !!(window as any).__pad, { timeout: 60000 })
  // the virtual frame clock + an in-page runner: plan(t) → the pad's triggers / stick / A this frame; samples the car each frame
  await kp.evaluate(() => {
    const W = window as any, realRaf = window.requestAnimationFrame.bind(window)
    const vt = { now: performance.now(), ms: 1000 / 30 }
    let queue: { id: number; f: FrameRequestCallback }[] = [], pending = 0, ids = 1
    Object.defineProperty(performance, 'now', { value: () => vt.now, configurable: true })
    window.requestAnimationFrame = (f: FrameRequestCallback) => {
      const id = ids++; queue.push({ id, f })
      if (!pending) pending = realRaf(() => { pending = 0; vt.now += vt.ms; const run = queue; queue = []; for (const r of run) { try { r.f(vt.now) } catch (e) { setTimeout(() => { throw e }) } } })
      return id
    }
    window.cancelAnimationFrame = (id: number) => { queue = queue.filter(r => r.id !== id) }
    W.__vt = vt
    W.__pr = (secs: number, plan: string) => new Promise(res => {
      const D = W.__drive, F = W.__fake, f = new Function('t', 'return ' + plan) as (t: number) => { rt?: number; lt?: number; lx?: number; a?: boolean }
      const set = (t: number) => { const p = f(t); F.set(7, p.rt ?? 0); F.set(6, p.lt ?? 0); F.set(0, p.a ? 1 : 0); F.axes([p.lx ?? 0, 0, 0, 0]) }
      D.input(null); set(0)
      const t0 = vt.now, samples: any[] = []
      const tick = () => {
        const s = D.state(), t = (vt.now - t0) / 1000
        samples.push({ t, fwd: s.fwd, sp: Math.hypot(s.vx, s.vz), drift: !!s.drift, pedal: null })
        set(t)
        if (t < secs) requestAnimationFrame(tick); else { set(1e9); F.set(7, 0); F.set(6, 0); F.set(0, 0); F.axes([0, 0, 0, 0]); res(samples) }
      }
      requestAnimationFrame(tick)
    })
  })
  type S = { t: number; fwd: number; sp: number; drift: boolean }
  // the bridge samples the pad on a REAL 16 ms timer; give it a beat after each set so a pedal is in before the run
  const run = async (secs: number, plan: string) => kp.evaluate((s: number, p: string) => (window as any).__pr(s, p), secs, plan) as Promise<S[]>
  const tp = async (x: number, z: number, yaw: number, speed: number) => { await kp.evaluate((a: number[]) => (window as any).__drive.tp(...a), [x, z, yaw, speed]); await sleep(100) }
  const at = (s: S[], t: number) => { const j = s.findIndex(q => q.t >= t); return j >= 0 ? s[j] : s[s.length - 1] }

  // flat dry land (drive-check.mts's search)
  const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { places: { id: string; x: number; z: number }[] }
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
  ok(!!flat, `flat dry land: (${flat?.x}, ${flat?.z}), ${flat?.span.toFixed(2)} m of rise`)
  if (!flat) throw new Error('no flat land')

  // 1. partial RT = partial acceleration
  await tp(flat.x, flat.z, 0, 0); const full = await run(4, '({ rt: 1 })')
  await tp(flat.x, flat.z, 0, 0); const part = await run(4, '({ rt: 0.4 })')
  await tp(flat.x, flat.z, 0, 0); const rest = await run(1, '({})')
  const curve = (s: S[]) => [0.5, 1, 2, 3, 4].map(t => +at(s, t).fwd.toFixed(2))
  nums.full = JSON.stringify(curve(full)); nums.part = JSON.stringify(curve(part))
  console.log(`  speed m/s at 0.5/1/2/3/4 s: full RT ${nums.full} · RT 0.4 ${nums.part}`)
  const between = [0.5, 1, 2, 3, 4].every(t => at(part, t).fwd > 0.2 && at(part, t).fwd < at(full, t).fwd - 0.2)
  ok(between, 'RT 0.4: the speed curve sits between rest and full RT at every sample')
  const ratio = at(part, 1).fwd / at(full, 1).fwd; nums.ratio1s = +ratio.toFixed(3)
  ok(ratio > 0.25 && ratio < 0.6, `RT 0.4: first-second gain ${ratio.toFixed(3)} of full's (want 0.25..0.6)`)
  ok(Math.abs(at(rest, 1).fwd) < 0.2, `no trigger: the car stays put (${at(rest, 1).fwd.toFixed(2)})`)
  const legend = await kp.evaluate(() => document.querySelector('[data-pad-hint]')?.textContent ?? '')
  ok(/gas/.test(legend) && /brake/.test(legend) && /drift/.test(legend), `the pad legend names the pedals while driving ("${legend}")`)

  // 2. LT brakes at speed, reverses from rest
  await tp(flat.x, flat.z, 0, 20); const br1 = await run(1.2, '({ lt: 1 })')
  const minB = Math.min(...br1.map(q => q.fwd)); nums.lt_after1s = +at(br1, 1).fwd.toFixed(2)
  ok(at(br1, 1).fwd < 14 && minB > -0.6, `LT at 20 m/s brakes (${at(br1, 1).fwd.toFixed(2)} m/s after 1 s, lowest ${minB.toFixed(2)})`)
  await tp(flat.x, flat.z, 0, 0); const rev = await run(2, '({ lt: 1 })'); nums.lt_rest2s = +at(rev, 2).fwd.toFixed(2)
  ok(at(rev, 2).fwd < -1, `LT from rest reverses (${at(rev, 2).fwd.toFixed(2)} m/s after 2 s)`)

  // 3. the feathered drift: A tapped at 25 m/s with the stick hard over, then RT 0.4 (held), vs the gas lifted
  const drift = async (gas: number) => {
    await tp(flat.x, flat.z - 20, 0, 25)
    return run(1.6, `(t < 0.25 ? { rt: 1, lx: -0.85, a: t > 0.05 && t < 0.2 } : { rt: ${gas}, lx: -0.85 })`)
  }
  const fea = await drift(0.4), lift = await drift(0)
  const enteredF = fea.some(q => q.drift), heldF = at(fea, 1.5).drift, spF = at(fea, 1.5).sp
  nums.feather_drift_15 = String(heldF); nums.feather_speed_15 = +spF.toFixed(1)
  ok(enteredF, 'A + stick at 25 m/s starts a drift')
  ok(heldF && spF > 12, `RT 0.4 holds the drift (still drifting at 1.5 s, ${spF.toFixed(1)} m/s)`)
  ok(lift.some(q => q.drift) && !at(lift, 1.5).drift, 'lifting off the gas ends it (same entry, RT 0)')
  await kp.screenshot({ path: `${out}/m386-end.png` })
  await ctx.close()
} catch (e) { ok(false, `run: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
console.log('NUMBERS ' + JSON.stringify(nums))
writeFileSync(`${out}/numbers.json`, JSON.stringify(nums, null, 1))
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
