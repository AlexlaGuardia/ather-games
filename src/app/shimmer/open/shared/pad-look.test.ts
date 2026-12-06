// pad-look.ts + the M459 s2 settings (BETA M459 s2 controller look). Run: npx tsx src/app/shimmer/open/shared/pad-look.test.ts
// Proves: with every new lever at its default the turn per frame is TODAY's (the pre-M459 path, gamepad.ts deadzone(0.18)
// then v * |v| * 3.2 * dt, kept here as the oracle) for a whole stick sweep, at the hip and with the sights up; each lever
// moves only its own term; the turn ramp waits its delay, grows over its time, caps, and resets; settings hold 2 decimals.
import { readFileSync } from 'fs'
;(globalThis as unknown as { window: object }).window = {}   // settings.ts reads its store only in a browser
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

async function main() {
  const { padLook, lookDeadzone, rampMul, PAD_LOOK_RAD_S } = await import('./pad-look')
  const { newPadState, padStep } = await import('./pad')
  const { deadzone } = await import('@/lib/input/gamepad')
  const { merge } = await import('@/lib/input/bindings')
  const { SETTINGS_DEFAULTS, setSettings, getSettings } = await import('./settings')
  const D = SETTINGS_DEFAULTS
  const map = merge(null)
  type Fx = { t: string; dx?: number; dy?: number }

  ok(PAD_LOOK_RAD_S === 3.2, 'full stick is still 3.2 rad/s')
  ok(D.padDeadIn === 0.18 && D.padDeadOut === 1 && D.padCurve === 'classic' && D.padSens === 1 && D.padSensX === 1 && D.padSensY === 1 && D.adsPadSens === 1 && D.padRampYaw === 0, 'defaults = today (0.18 / 1 / classic / 1s / ramp off)')

  // TODAY (before M459): gamepad.ts poll deadzone(axes, 0.18), then padStep: rx * |rx| * 3.2 * dt
  const today = (ax: number, ay: number, dt: number): [number, number] | null => {
    const [rx, ry] = deadzone(ax, ay)
    if (!rx && !ry) return null
    const k = 3.2 * dt
    return [rx * Math.abs(rx) * k, ry * Math.abs(ry) * k]
  }
  // the sweep: every stick position on a grid past the corners (a square gate reads > 1 there), three frame lengths
  const sweep: [number, number][] = []
  for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) sweep.push([i / 10 + 0.013 * Math.sign(i), j / 10 - 0.007 * Math.sign(j)])
  sweep.push([0.1, 0.1], [0.17, 0], [0.181, 0], [1, 0], [-1, 0], [0, 1])
  const LT = map['world.place'].pad[0]
  let cmp = 0, bad = 0
  for (const dt of [1 / 60, 1 / 30, 0.05]) for (const aiming of [false, true]) for (const [ax, ay] of sweep) {
    const s = newPadState()
    // the real path: a sample from poll() carries rx / ry (deadzoned) AND the raw axes; the sights held = LT down
    const [rx, ry] = deadzone(ax, ay)
    const down = new Set(aiming ? [LT] : [])
    const fx = padStep(s, { down, pressed: new Set(down), lx: 0, ly: 0, rx, ry, rawRx: ax, rawRy: ay, kind: 'playstation' }, map, false, dt) as Fx[]
    const look = fx.find(f => f.t === 'look'), want = today(ax, ay, dt)
    cmp++
    if (want === null ? !!look : !(look && look.dx === want[0] && look.dy === want[1])) { bad++; if (bad < 4) fails.push(`defaults != today at (${ax},${ay}) dt ${dt} aim ${aiming}: ${JSON.stringify(look)} vs ${want}`) }
  }
  ok(bad === 0 && cmp > 2000, `defaults = today bit for bit over the sweep, hip + ADS (${cmp} samples, ${bad} off)`)
  // a hand-built sample (no raw axes: voxel3d, pad.test) still turns as before
  { const fx = padStep(newPadState(), { down: new Set(), pressed: new Set(), lx: 0, ly: 0, rx: 0.5, ry: -0.5, kind: 'generic' }, map, false, 0.1) as Fx[]
    const l = fx.find(f => f.t === 'look'); ok(!!l && l.dx === 0.5 * 0.5 * 3.2 * 0.1 && l.dy === -0.5 * 0.5 * 3.2 * 0.1, 'deadzoned-only sample = today') }

  const near = (a: number, b: number) => Math.abs(a - b) < 1e-12
  const L = (x: number, y: number, st: object, aiming = false, t = 0, dt = 0.1) => padLook(x, y, true, dt, aiming, { ...D, ...st }, { t })
  const base = L(0.6, 0.6, {})!, adsBase = L(0.6, 0.6, {}, true)!
  ok(base[0] === adsBase[0] && base[1] === adsBase[1], 'ADS default = the hip turn (the page still applies the zoom slow-down)')
  const hx = L(0.6, 0.6, { padSensX: 1.5 })!
  ok(near(hx[0], base[0] * 1.5) && hx[1] === base[1], 'H scales yaw only')
  const hy = L(0.6, 0.6, { padSensY: 0.5 })!
  ok(near(hy[1], base[1] * 0.5) && hy[0] === base[0], 'V scales pitch only')
  const ov = L(0.6, 0.6, { padSens: 1.37 })!
  ok(near(ov[0], base[0] * 1.37) && near(ov[1], base[1] * 1.37), 'overall scales both')
  const ah = L(0.6, 0.6, { adsPadSens: 2 })!, aa = L(0.6, 0.6, { adsPadSens: 2 }, true)!
  ok(ah[0] === base[0] && ah[1] === base[1], 'the ADS multiplier leaves the hip alone')
  ok(near(aa[0], base[0] * 2) && near(aa[1], base[1] * 2), 'the ADS multiplier scales the sights')
  // deadzones
  ok(L(0.1, 0, {}) === null && L(0.1, 0, { padDeadIn: 0.05 }) !== null, 'inner deadzone: a 0.1 push is dead at 0.18, live at 0.05')
  ok(L(1, 0, { padDeadIn: 0.05 })![0] === L(1, 0, {})![0], 'inner deadzone leaves the full push alone')
  ok(L(0.9, 0, {})![0] < L(1, 0, {})![0] && L(0.9, 0, { padDeadOut: 0.9 })![0] === L(1, 0, {})![0], 'outer deadzone: 0.9 reads full at outer 0.9')
  ok(L(0.1, 0, { padDeadOut: 0.9 }) === null, 'outer deadzone leaves the inner alone')
  const dzA = lookDeadzone(0.5, 0, 0.18, 0.8)[0]
  ok(near(dzA, (0.5 - 0.18) / (0.8 - 0.18)), 'travel rescales between inner and outer')
  ok(lookDeadzone(1.2, 0, 0.18, 1)[0] === deadzone(1.2, 0)[0], 'a square-gate corner past 1 reads as before')
  // curves
  const cl = L(0.5 / 0.82 + 0.18, 0, {})!, li = L(0.5 / 0.82 + 0.18, 0, { padCurve: 'linear' })!, stv = L(0.5 / 0.82 + 0.18, 0, { padCurve: 'steady' })!
  ok(li[0] > cl[0] && cl[0] > stv[0], `half push: linear > classic > steady (${li[0]} ${cl[0]} ${stv[0]})`)
  for (const c of ['classic', 'linear', 'steady'] as const) ok(near(L(1, 0, { padCurve: c })![0], 3.2 * 0.1), `full push = 3.2 rad/s on ${c}`)
  ok(near(L(-0.7, 0, { padCurve: 'steady' })![0], -L(0.7, 0, { padCurve: 'steady' })![0]), 'curves keep the sign')

  // the ramp: off by default, waits its delay, grows over its time, caps, yaw only, not in the sights, resets
  const R = { padRampYaw: 1, padRampDelay: 0.25, padRampTime: 0.5 }
  ok(rampMul(5, D) === 1, 'ramp off by default (5 s at full = no extra)')
  ok(rampMul(0.2, { ...D, ...R }) === 1 && rampMul(0.25, { ...D, ...R }) === 1, 'no extra before the delay')
  ok(near(rampMul(0.5, { ...D, ...R }), 1.5) && near(rampMul(0.75, { ...D, ...R }), 2) && rampMul(3, { ...D, ...R }) === 2, 'grows over its time, then caps at 1 + extra')
  ok(rampMul(0.3, { ...D, ...R, padRampTime: 0 }) === 2, 'ramp time 0 = the full extra at once after the delay')
  {
    const st = { ...D, ...R }, rs = { t: 0 }, dt = 0.05
    let last: [number, number] | null = null
    for (let i = 0; i < 20; i++) last = padLook(1, 0, true, dt, false, st, rs)   // 1.0 s at full
    ok(near(rs.t, 1) && near(last![0], 2 * 3.2 * dt), `held 1 s at full: yaw doubled (${last![0]})`)
    const fullDiag = padLook(1, 0.3, true, dt, false, st, rs)!
    ok(near(fullDiag[1], L(1, 0.3, {}, false, 0, dt)![1]), 'pitch never ramps')
    padLook(0.5, 0, true, dt, false, st, rs)
    ok(rs.t === 0, 'easing off the edge resets the ramp')
    for (let i = 0; i < 20; i++) padLook(1, 0, true, dt, true, st, rs)
    ok(rs.t === 0, 'no ramp with the sights up')
    for (let i = 0; i < 20; i++) padLook(0, 1, true, dt, false, st, rs)
    ok(rs.t === 0, 'a full push straight up / down does not ramp (yaw only)')
    // through padStep: the state lives in PadState and a menu resets it
    setSettings(R)
    const s = newPadState(), smp = { down: new Set<never>(), pressed: new Set<never>(), lx: 0, ly: 0, rx: 1, ry: 0, rawRx: 1, rawRy: 0, kind: 'playstation' as const }
    let fx: Fx[] = []
    for (let i = 0; i < 20; i++) fx = padStep(s, smp, map, false, dt) as Fx[]
    ok(near(fx.find(f => f.t === 'look')!.dx!, 2 * 3.2 * dt), 'padStep reads the ramp from Options and holds its clock')
    padStep(s, smp, map, true, dt)
    ok(s.ramp.t === 0, 'a menu resets the ramp')
    setSettings({ padRampYaw: 0 })
  }

  // the store: 2 decimals, clamps, junk = that lever's default, outer stays past inner
  setSettings({ padSens: 0.837, padSensX: 1.234, padDeadIn: 0.123, padRampDelay: 0.3333, padCurve: 'linear' })
  const g = getSettings()
  ok(g.padSens === 0.84 && g.padSensX === 1.23 && g.padDeadIn === 0.12 && g.padRampDelay === 0.33 && g.padCurve === 'linear', `held to 2 decimals: ${g.padSens} ${g.padSensX} ${g.padDeadIn} ${g.padRampDelay}`)
  setSettings({ padDeadIn: NaN, padDeadOut: NaN, padRampYaw: NaN, padCurve: 'wobbly' as never, padSensY: 99 })
  const j = getSettings()
  ok(j.padDeadIn === 0.18 && j.padDeadOut === 1 && j.padRampYaw === 0 && j.padCurve === 'classic' && j.padSensY === 4, `junk -> defaults, clamped: ${JSON.stringify({ i: j.padDeadIn, o: j.padDeadOut, r: j.padRampYaw, c: j.padCurve, y: j.padSensY })}`)
  setSettings({ padDeadIn: 0.5, padDeadOut: 0.5 })
  ok(getSettings().padDeadOut === 0.55, `outer sits 0.05 past inner (${getSettings().padDeadOut})`)
  setSettings({ padDeadIn: undefined as unknown as number, padDeadOut: undefined as unknown as number })
  ok(getSettings().padDeadIn === 0.18 && getSettings().padDeadOut === 1, 'an old save without the keys = today')

  // wiring: padStep calls padLook (no second look formula left), Options shows every lever
  const padSrc = readFileSync('src/app/shimmer/open/shared/pad.ts', 'utf8'), opt = readFileSync('src/app/shimmer/open/options.tsx', 'utf8')
  ok(padSrc.includes('padLook(') && !/pad\.rx \* Math\.abs\(pad\.rx\)/.test(padSrc), 'padStep turns through pad-look.ts only')
  for (const id of ['padSens', 'padSensX', 'padSensY', 'adsPadSens', 'padDeadIn', 'padDeadOut', 'padRampYaw', 'padRampDelay', 'padRampTime']) ok(opt.includes(`id="${id}"`), `Options has ${id}`)
  ok(opt.includes('<PadCurvePicker />'), 'Options has the curve picker')

  console.log(`pad-look.test: ${pass} pass, ${fails.length} fail`)
  for (const f of fails) console.log('  FAIL ' + f)
  if (fails.length) process.exit(1)
}
main()
