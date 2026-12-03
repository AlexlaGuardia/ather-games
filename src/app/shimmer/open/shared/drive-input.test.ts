// M386: the courser's controls (shared/drive-input.ts). The pad's triggers are ANALOG pedals that reach tickCourser as
// they are; the keyboard is unchanged. Run: npx tsx src/app/shimmer/open/shared/drive-input.test.ts
import { readFileSync } from 'node:fs'
import type { PadButton } from '@/lib/input/actions'
import { merge } from '@/lib/input/bindings'
import { poll, type PadSample } from '@/lib/input/gamepad'
import { createCourser, tickCourser, bodySpeeds, DARTER, type Courser } from '../courser'
import { courserControls, padPedals, NO_PEDALS, type Pedals } from './drive-input'
import { newPadState, padStep } from './pad'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const flat = () => 0
const STEP = 1 / 120
const sample = (down: PadButton[], o: Partial<PadSample> = {}): PadSample =>
  ({ down: new Set(down), pressed: new Set(down), lx: 0, ly: 0, rx: 0, ry: 0, kind: 'xbox', ...o })
const keys = (...c: string[]) => new Set(c)
const hands = (o: { k?: Set<string>; move?: { x: number; y: number }; pedals?: Pedals; held?: Set<string> } = {}) =>
  courserControls({ keys: o.k ?? new Set(), move: o.move ?? { x: 0, y: 0 }, held: o.held ?? new Set(), pedals: o.pedals ?? NO_PEDALS })
const at = (speed: number): Courser => { const c = createCourser(0, 0, 0, flat); c.vz = -speed; return c }
const run = (c: Courser, secs: number, inp: { throttle: number; steer?: number; handbrake?: boolean }) => {
  for (let i = 0; i < Math.round(secs / STEP); i++) tickCourser(c, { throttle: inp.throttle, steer: inp.steer ?? 0, handbrake: inp.handbrake ?? false, dt: STEP }, flat, DARTER)
}
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) < e

// 1. RT 0.4 → throttle 0.4, unrounded, all the way into tickCourser
{
  const p = padPedals(sample(['RT'], { rt: 0.4 }))
  ok(near(p.gas, 0.4) && p.brake === 0 && p.on, `RT 0.4 → gas 0.4 (got ${p.gas})`)
  const h = hands({ pedals: p })
  ok(near(h.throttle, 0.4), `RT 0.4 → throttle 0.4 (got ${h.throttle})`)
  // partial gas is partial acceleration: from 10 m/s for 1 s, the 0.4 gain sits between nothing and the full-throttle gain
  const full = at(10), part = at(10), coast = at(10)
  run(full, 1, { throttle: 1 }); run(part, 1, { throttle: h.throttle }); run(coast, 1, { throttle: 0 })
  const gF = bodySpeeds(full).fwd - 10, gP = bodySpeeds(part).fwd - 10, gC = bodySpeeds(coast).fwd - 10
  ok(gP > 0 && gP > gC && gP < gF, `0.4 gas gains between coast and full (coast ${gC.toFixed(2)} part ${gP.toFixed(2)} full ${gF.toFixed(2)})`)
  ok(gP / gF > 0.3 && gP / gF < 0.5, `0.4 gas ≈ 0.4 of full's pull (ratio ${(gP / gF).toFixed(3)})`)
  ok(padPedals(sample([], { rt: 0.02 })).gas === 0, 'a resting trigger (0.02) is no gas')
  ok(padPedals(sample(['RT'])).gas === 1, 'a digital RT (no travel reported) is full gas')
  ok(padPedals(sample(['RT'], { rt: 0.7 }), true).gas === 0, 'a menu open: no gas')
  ok(padPedals(null) === NO_PEDALS, 'no pad: no pedals')
}

// 2. LT at speed BRAKES, at rest REVERSES (analog too)
{
  const lt = hands({ pedals: padPedals(sample(['LT'], { lt: 1 })) })
  ok(lt.throttle === -1, 'full LT → throttle -1')
  const braked = at(20), coast = at(20)
  run(braked, 0.5, { throttle: lt.throttle }); run(coast, 0.5, { throttle: 0 })
  const vb = bodySpeeds(braked).fwd
  ok(vb < bodySpeeds(coast).fwd - 3 && vb >= 0, `LT at 20 m/s brakes, never straight to reverse (${vb.toFixed(2)})`)
  const still = at(0)
  run(still, 1, { throttle: lt.throttle })
  ok(bodySpeeds(still).fwd < -1, `LT at rest reverses (${bodySpeeds(still).fwd.toFixed(2)})`)
  const half = hands({ pedals: padPedals(sample(['LT'], { lt: 0.5 })) })
  ok(near(half.throttle, -0.5), 'half LT → throttle -0.5')
  // brake through to a stop, then on into reverse, holding LT the whole way: passes through 0 (never jumps it)
  const c = at(6); let sawStop = false
  for (let i = 0; i < 240; i++) { run(c, STEP, { throttle: -1 }); if (Math.abs(bodySpeeds(c).fwd) < 0.6) sawStop = true }
  ok(sawStop && bodySpeeds(c).fwd < -0.5, 'held LT: brakes to a stop, then reverses')
}

// 3. the pad's stick only STEERS in the car: up is not gas (the triggers are); a phone's stick (no pad) still is
{
  const padOn = padPedals(sample([], { lx: 0.6, ly: -1 }))
  const h = hands({ move: { x: 0.6, y: 1 }, pedals: padOn })
  ok(h.throttle === 0 && near(h.steer, 0.6), `pad stick: steer 0.6, no gas (t ${h.throttle} s ${h.steer})`)
  const phone = hands({ move: { x: -0.3, y: 0.8 } })
  ok(near(phone.throttle, 0.8) && near(phone.steer, -0.3), 'a phone stick (no pad) still drives as before')
}

// 4. A = the e-brake: the pad layer sends A as Space (the jump binding), and Space is the handbrake
{
  const s = newPadState(), fx = padStep(s, sample(['A']), merge(null), false, 1 / 60)
  const k = keys(); for (const e of fx) if (e.t === 'keydown') k.add(e.code)
  ok(k.has('Space') && hands({ k }).handbrake, 'pad A → Space → handbrake')
  ok(!hands({ k: keys(), pedals: padPedals(sample(['RT'], { rt: 1 })) }).handbrake, 'RT alone is not the handbrake')
}

// 5. the keyboard is unchanged: W gas, S brake then reverse, A D steer, Space e-brake
{
  ok(hands({ k: keys('KeyW') }).throttle === 1 && hands({ k: keys('ArrowUp') }).throttle === 1, 'W / Up = 1')
  ok(hands({ k: keys('KeyS') }).throttle === -1 && hands({ k: keys('ArrowDown') }).throttle === -1, 'S / Down = -1')
  ok(hands({ k: keys('KeyW', 'KeyS') }).throttle === 0, 'W + S = 0')
  ok(hands({ k: keys('KeyD') }).steer === 1 && hands({ k: keys('KeyA') }).steer === -1, 'D = 1, A = -1')
  ok(hands({ k: keys('Space') }).handbrake && !hands({ k: keys('KeyW') }).handbrake, 'Space = handbrake')
  ok(hands({ held: keys('Space') }).handbrake, "a phone's drift button (held Space) = handbrake")
  ok(hands({ k: keys('KeyW'), pedals: padPedals(sample([], { rt: 0 })) }).throttle === 1, 'W with a resting pad plugged in = 1')
  ok(hands({ k: keys('KeyW'), pedals: padPedals(sample(['RT'], { rt: 1 })) }).throttle === 1, 'W + RT clamps at 1')
  // S at speed: brakes (stays >= 0 while rolling forward), then reverses from the stop
  const c = at(15); let minFwdWhileBraking = Infinity, firstNeg = -1
  for (let i = 0; i < 600; i++) {
    run(c, STEP, { throttle: hands({ k: keys('KeyS') }).throttle })
    const v = bodySpeeds(c).fwd
    if (firstNeg < 0 && v < 0) firstNeg = i; if (firstNeg < 0) minFwdWhileBraking = Math.min(minFwdWhileBraking, v)
  }
  ok(firstNeg > 0 && minFwdWhileBraking >= 0 && bodySpeeds(c).fwd < -2, `S at 15 m/s: brake to 0 then reverse (first reverse tick ${firstNeg})`)
}

// 6. a FEATHERED drift holds: tap the e-brake at speed with a direction, then 0.4 gas keeps the drift; lifting ends it
{
  const enter = (gas: number) => {
    const c = at(25)
    run(c, STEP, { throttle: 1, steer: 0.8, handbrake: true })
    run(c, 1.5, { throttle: gas, steer: 0.8 })
    return c
  }
  const fea = enter(hands({ pedals: padPedals(sample(['RT'], { rt: 0.4 })) }).throttle)
  ok(fea.drift && Math.hypot(fea.vx, fea.vz) > 12, `0.4 gas holds the drift 1.5 s (drift ${fea.drift}, speed ${Math.hypot(fea.vx, fea.vz).toFixed(1)})`)
  const lift = enter(0)
  ok(!lift.drift, 'lifting off the gas ends the drift')
}

// 7. poll() reads the triggers' TRAVEL off a standard pad (a fake navigator.getGamepads, the prod check's stub)
{
  const btn = (v: number) => ({ pressed: v > 0.1, touched: v > 0, value: v })
  const buttons = Array.from({ length: 17 }, () => btn(0)); buttons[7] = btn(0.4); buttons[6] = btn(0.25)
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [{ id: 'Xbox fake', mapping: 'standard', buttons, axes: [0, 0, 0, 0] }] }, configurable: true })
  const p = poll()
  ok(!!p && near(p.rt ?? -1, 0.4) && near(p.lt ?? -1, 0.25), `poll: rt 0.4 / lt 0.25 (got ${p?.rt} / ${p?.lt})`)
  ok(!!p && near(hands({ pedals: padPedals(p) }).throttle, 0.15), 'poll → pedals → throttle = rt - lt')
}

// 8. the wiring: the bridge writes the pedals, both driving pages build their input through courserControls
{
  const root = 'src/app/shimmer/open/'
  const bridge = readFileSync(root + 'shared/pad-bridge.tsx', 'utf8')
  ok(/padPedals\(pad,/.test(bridge) && /touch\.pedal\.gas = p\.gas/.test(bridge), 'pad-bridge writes touch.pedal from padPedals')
  for (const page of ['continent/page.tsx', 'drive/page.tsx']) {
    const src = readFileSync(root + page, 'utf8')
    ok(/courserControls\(\{ keys: k, move: touch\.move, held: touch\.held, pedals: touch\.pedal \}\)/.test(src), `${page} builds the courser input through courserControls`)
    ok(/<PadBridge [^>]*driving/.test(src), `${page} mounts the PadBridge with the driving legend`)
  }
}

if (fails.length) { console.error(`drive-input.test: ${fails.length} FAILED\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`drive-input.test: ${pass} passed`)
