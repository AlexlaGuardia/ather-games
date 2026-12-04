// M321 the courser's voice, the pure half (shared/audio-engine.ts › CarVoiceModel): gears, rpm, squeal, impact, echo.
// M425: the wind layer is gone (asserted below) + the debounced terrain switch (SurfaceSwitch).
// Run: npx tsx src/app/shimmer/open/courser-audio.test.ts
import { CarVoiceModel, SurfaceSwitch, courserSurface, surfaceSoundId, COURSER_SURFACES, SURFACE_HOLD_S, SURFACE_COOLDOWN_S, gearFor, rpmFor, engineHzFor, carSoundFlag, CAR_GEARS, CAR_IDLE_RPM, CAR_SHIFT_RPM, type CarFrame, type CourserSurface } from './shared/audio-engine'
import { readFileSync } from 'fs'
import { join } from 'path'
import { DARTER } from './courser'
import { SOUNDS } from './shared/sfx'

let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const top = DARTER.top
const fr = (o: Partial<CarFrame>): CarFrame => ({ driving: true, speed: 0, top, throttle: 0, slip: 0, vx: 0, vz: 0, airborne: false, inTunnel: false, dt: 1 / 60, ...o })

// 1. silent on foot, idle when parked in the seat
{
  const m = new CarVoiceModel()
  const s = m.update(fr({ driving: false, speed: 20 }))
  ok(s.on === 0 && s.engineGain === 0 && s.squeal === 0, 'on foot: every layer at 0')
  const i = m.update(fr({}))
  ok(i.on === 1 && i.rpm === CAR_IDLE_RPM && i.engineGain > 0, `in the seat at rest: idle ${i.rpm} rpm, engine audible`)
}
// 2. a full-throttle run 0 -> top: every gear in order, rpm saw-tooths, pitch + level higher at speed than at idle
{
  const m = new CarVoiceModel(); let lastGear = 1, monotone = true, maxRpm = 0, drops = 0, prevRpm = 0
  const idle = m.update(fr({ throttle: 0 }))
  let fast = idle
  for (let v = 0; v <= top; v += top / 600) {
    const s = m.update(fr({ speed: v, throttle: 1, vz: -v }))
    if (s.gear < lastGear) monotone = false
    if (s.rpm < prevRpm - 500) drops++
    lastGear = s.gear; prevRpm = s.rpm; maxRpm = Math.max(maxRpm, s.rpm); fast = s
  }
  ok(monotone && lastGear === CAR_GEARS.length, `upshifts only, ends in gear ${lastGear}`)
  ok(drops === CAR_GEARS.length - 1 && m.shifts === CAR_GEARS.length - 1, `the fake gearbox: ${drops} rpm drops / ${m.shifts} shifts for ${CAR_GEARS.length} gears`)
  ok(maxRpm <= CAR_SHIFT_RPM * 1.05, `never past the shift point (${maxRpm.toFixed(0)} rpm)`)
  ok(fast.engineHz > idle.engineHz * 3 && fast.engineGain > idle.engineGain, `pitch ${idle.engineHz.toFixed(0)} -> ${fast.engineHz.toFixed(0)} Hz, level ${idle.engineGain.toFixed(3)} -> ${fast.engineGain.toFixed(3)}`)
  ok(!('wind' in fast) && !('windHz' in fast), 'M425: the model has no wind layer at top speed')
}
// 3. hysteresis: sitting on a shift point does not flutter
{
  const p = CAR_GEARS[1]
  ok(gearFor(p + 0.005, 2) === 3 && gearFor(p - 0.01, 3) === 3 && gearFor(p - 0.05, 3) === 2, 'a downshift waits until clearly below the shift point')
  ok(rpmFor(0, 1, 0) === CAR_IDLE_RPM && rpmFor(0, 1, 1) > CAR_IDLE_RPM + 1000, 'a blip at a standstill revs it')
  ok(Math.abs(engineHzFor(6000) - 200) < 1e-9, '4-cylinder firing: 6000 rpm = 200 Hz')
}
// 4. squeal: slip with speed sings, a slow skid or a jump does not
{
  const m = new CarVoiceModel()
  const drift = m.update(fr({ speed: 22, slip: 0.5 })), grip = m.update(fr({ speed: 22, slip: 0.05 }))
  const slow = m.update(fr({ speed: 3, slip: 0.6 })), air = m.update(fr({ speed: 22, slip: 0.5, airborne: true }))
  ok(drift.squeal > 0.08 && grip.squeal === 0, `drift squeals ${drift.squeal.toFixed(3)}, gripping 0`)
  ok(slow.squeal === 0 && air.squeal === 0, 'slow skid + airborne: silent tyres')
}
// 5. impact: a wall's one-frame stop thumps, braking + a drift do not, a teleport does not
{
  const m = new CarVoiceModel(), dt = 1 / 60
  let hits = 0
  m.update(fr({ speed: 25, vz: -25 }))
  for (let v = 25; v > 0; v -= 12 * dt) hits += m.update(fr({ speed: v, vz: -v })).impact > 0 ? 1 : 0   // a full brake to a stop
  ok(hits === 0, 'a full brake: no thump')
  const m1 = new CarVoiceModel(); m1.update(fr({ speed: 22, vz: -22 }))   // a fresh car already at speed (the brake run ended stopped)
  for (let i = 0; i < 120; i++) { const a = i * dt * 1.0, v = 22; hits += m1.update(fr({ speed: v, vx: Math.sin(a) * v, vz: -Math.cos(a) * v, slip: 0.5 })).impact > 0 ? 1 : 0 }
  ok(hits === 0, 'a 2 s drift arc (1 rad/s at 22 m/s): no thump')
  const m2 = new CarVoiceModel(); m2.update(fr({ speed: 20, vz: -20 }))
  const wall = m2.update(fr({ speed: 0.5, vz: -0.5 }))
  ok(wall.impact > 0.9, `head-on at 20 m/s: thump ${wall.impact.toFixed(2)}`)
  const again = m2.update(fr({ speed: 20, vz: -20 }))
  ok(again.impact === 0, 'cooldown: no double thump the next frame')
  const m3 = new CarVoiceModel(); m3.update(fr({ speed: 20, vz: -20 }))
  const glance = m3.update(fr({ speed: 20, vx: Math.sin(0.44) * 20, vz: -Math.cos(0.44) * 20 }))
  ok(glance.impact > 0 && glance.impact < wall.impact, `a 25 deg glance: a lighter thump ${glance.impact.toFixed(2)}`)
  const m4 = new CarVoiceModel(); m4.update(fr({ speed: 60, vz: -60 }))
  ok(m4.update(fr({ speed: 0 })).impact === 0, 'a reset onto the road (dv > 45): not a hit')
  const m5 = new CarVoiceModel(); m5.update(fr({ driving: false }));
  ok(m5.update(fr({ speed: 20, vz: -20 })).impact === 0, 'stepping in: the first driving frame never thumps')
}
// 6. echo + gate + registry
{
  const m = new CarVoiceModel()
  ok(m.update(fr({ inTunnel: true })).echo === 1 && m.update(fr({})).echo === 0, 'echo: on in a bore, off in the open')
  ok(carSoundFlag('?hour=13&carsound=1') && !carSoundFlag('?carsound=0') && !carSoundFlag(''), '?carsound=1 flag')
  for (const id of ['courser-engine', 'courser-tyre-squeal', 'courser-impact']) {
    const r = SOUNDS.find(s => s.id === id)
    ok(!!r && r.source === 'synth' && (r.status === 'proposed' || r.status === 'yay' || r.status === 'nay'), `${id}: a synth row for Alex's vote (${r?.status})`)
  }
}
// 7. M425: the wind is gone everywhere (registry, sfx recipe, the voice graph)
{
  ok(!SOUNDS.some(s => s.id === 'courser-wind'), 'M425: no courser-wind row in sounds.json')
  const src = (f: string) => readFileSync(join(process.cwd(), 'src/app/shimmer/open', f), 'utf-8')
  ok(!/'courser-wind'/.test(src('shared/sfx.ts')), 'M425: no courser-wind recipe in sfx.ts')
  const ca = src('courser-audio.ts')
  ok(!/courser-wind|wBp|windRateFor|\bq\.wind\b|rec\.wind|R\.wind/.test(ca), 'M425: courser-audio.ts builds no wind layer')
}
// 8. M425: the terrain switch: the drive code's surfaces, one debounced sound per change, never per frame
{
  ok(courserSurface('paved', 20, 0) === 'paved' && courserSurface('road', 20, 0) === 'dirt' && courserSurface('trail', 0.5, 0.9) === 'dirt' && courserSurface('pass', 300, 1) === 'dirt', 'on a road: paved, or packed dirt (road / trail / pass)')
  ok(courserSurface(null, 1, 0) === 'sand' && courserSurface(null, 20, 0.9) === 'rock' && courserSurface(null, 20, 0.2) === 'grass', 'off road: sand by the water, rock on the steep, grass the rest')
  const dt = 1 / 60
  const run = (sw: SurfaceSwitch, surface: CourserSurface | null, secs: number, o: { speed?: number; airborne?: boolean; driving?: boolean } = {}) => {
    const out: CourserSurface[] = []
    for (let t = 0; t < secs; t += dt) { const r = sw.update({ driving: o.driving ?? true, surface, speed: o.speed ?? 20, airborne: !!o.airborne, dt }); if (r) out.push(r) }
    return out
  }
  const a = new SurfaceSwitch()
  ok(run(a, 'paved', 2).length === 0, 'getting in on a road: no sound (the first ground is taken silently)')
  const g = run(a, 'grass', 2)
  ok(g.length === 1 && g[0] === 'grass', `road -> grass held 2 s: exactly ONE switch (${g.join(',')})`)
  ok(run(a, 'grass', 3).length === 0, 'staying on grass: nothing more (not every frame)')
  // chatter along the verge: alternate every 3 frames (shorter than the hold) -> no switch at all
  let chat = 0; for (let i = 0; i < 120; i++) chat += run(a, i % 2 ? 'dirt' : 'grass', 3 * dt).length
  ok(chat === 0, `verge chatter (flips every 50 ms for 6 s): ${chat} switches`)
  // a weave across a road faster than the cooldown: the second crossing is quiet
  const b = new SurfaceSwitch(); run(b, 'grass', 1)
  const w1 = run(b, 'dirt', SURFACE_HOLD_S + 0.05), w2 = run(b, 'grass', SURFACE_HOLD_S + 0.05)
  ok(w1.length === 1 && w2.length === 0 && b.cur === 'grass', `a quick weave inside ${SURFACE_COOLDOWN_S} s: one sound, the ground still tracked (${b.cur})`)
  run(b, 'grass', SURFACE_COOLDOWN_S)   // sit out the cooldown
  ok(run(b, 'sand', 1).length === 1, 'after the cooldown the next change sounds')
  const c = new SurfaceSwitch(); run(c, 'paved', 1)
  ok(run(c, 'grass', 1, { speed: 1 }).length === 0 && c.cur === 'grass', 'creeping (< 3 m/s): switches quietly')
  ok(run(c, 'dirt', 1, { airborne: true }).length === 0 && c.cur === 'grass', 'airborne: no ground, no switch')
  ok(run(c, 'dirt', 1, { driving: false }).length === 0 && c.cur === null, 'on foot: forgets the ground')
  ok(run(c, 'sand', 1).length === 0, 'back in the seat: first ground silent again')
  for (const s of COURSER_SURFACES) {
    const r = SOUNDS.find(x => x.id === surfaceSoundId(s))
    ok(!!r && r.area === 'courser' && (r.files?.length ?? 0) > 0 && ['proposed', 'yay', 'nay'].includes(r.status), `${surfaceSoundId(s)}: a row with takes for Alex's vote (${r?.status})`)
  }
}
if (fails) { console.log(`\n${fails} FAILED`); process.exit(1) }
console.log('\nall pass')
