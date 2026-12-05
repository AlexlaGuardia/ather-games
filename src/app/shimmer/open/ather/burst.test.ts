// BETA M148: the Backbone's burst rhythm in the Ather (combat.ts stepTrigger) and on the range (gunplay stepGun).
// Run: npx tsx src/app/shimmer/open/ather/burst.test.ts
import { newCombat, stepCombat, stepTrigger, dropBurst, fire, reload, type Combat, type Terrain } from './combat'
import { RANGE_GUNS, firedGun, HEAD_MULT, headOf, BACKBONE_DAMAGE, M195_BACKBONE_RHYTHM, RHYTHM_DIALS, burstCycle, withRhythm, holdGun, stepGun, type RangeGun, type Round } from '../shared/gunplay'
import { weaponDef } from '../../engine/weapons'
import { dialedGun, setRhythm, setGunTune, selectGunTune, resetGunTune, defaultsFor, settleAt, SETTLE_S, GUN_DEFAULTS } from '../shared/fp-gun'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const FLAT: Terrain = { heightAt: () => -50, walkable: () => true }
const bb = RANGE_GUNS.find(g => g.id === 'backbone')!, eye = { x: 0, y: 0, z: 0 }, aim = { x: 0, y: 0, z: -1 }
const mk = (gun: RangeGun = bb): Combat => { const c = newCombat(3); c.gun = gun; c.keeper.ammo = gun.clip; c.mana = { cur: 1000 }; return c }
/** the frame loop as the layer drives it; returns when each round left */
const drive = (c: Combat, secs: number, dt: number, down: (t: number) => boolean) => {
  const at: number[] = []
  for (let i = 0; i < Math.round(secs / dt); i++) { const t = i * dt, n = stepTrigger(c, eye, aim, false, down(t), dt); for (let k = 0; k < n; k++) at.push(t); stepCombat(c, FLAT, eye, dt) }
  return at
}
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) <= e

// the numbers. M265 (meaning MOVED, Alex 11-28 bench: 4 rounds a burst, clip 28): the row keeps M148's gap 0.09 / delay 0.45, its cycle
// is now 3 x 0.09 + 0.45 = 0.72 s; every count below is the 4-round burst's (was 3 / 0.63 s / clip 30)
const N = 4
ok(bb.burst === N && bb.burstGap === 0.09 && bb.fireCd === 0.45 && near(burstCycle(bb), 0.72), 'M265: 4 a burst, gap 0.09, delay 0.45, cycle 0.72')
const CYC = burstCycle(bb), DPS = N * bb.damage / CYC
const rep = { ...RANGE_GUNS.find(g => g.id === 'repeater')!, fireCd: weaponDef('repeater')!.fireCd }   // M148's ceiling: the Repeater as it was (0.16 s); M151 slowed the held one
/** held damage a second, and over clip + reload (perfect taps on the Repeater) */
const rates = (g: RangeGun, d: number) => { const last = Math.ceil(g.clip / g.burst) - 1, cyc = g.burst > 1 ? burstCycle(g) : g.fireCd; return { hold: g.burst * d / cyc, sus: g.clip * d / (last * cyc + (g.burst - 1) * g.burstGap + g.reloadTime) } }
// M245 s2 (meaning MOVED: Alex 11-27 RETIRED M148's 'the Backbone never out-damages the old Repeater' ceiling): the Backbone's damage a
// second IS its table value: 3 rounds of BACKBONE_DAMAGE (24 body, x HEAD_MULT head) a baked M195 cycle (0.07 x 2 + 0.6 = 0.74 s)
// held, and that clip of 30 over its bursts + the 1.6 s reload sustained. The row carries it on the row's 0.63 s cycle.
// M265: 4 rounds a baked cycle of 3 x 0.07 + 0.6 = 0.81 s, the clip of 28 over 7 bursts + the 1.6 s reload
const BAKED = (N - 1) * M195_BACKBONE_RHYTHM.BURST_GAP + M195_BACKBONE_RHYTHM.BURST_DELAY
for (const k of ['damage', 'crit'] as const) {
  const hand = withRhythm(bb, M195_BACKBONE_RHYTHM.BURST_GAP, M195_BACKBONE_RHYTHM.BURST_DELAY)   // the Backbone in hand (baked rhythm)
  const b = rates(hand, hand[k]), row = rates(bb, bb[k]), r = rates(rep, rep[k]), body = k === 'crit' ? headOf('backbone', 22.1) : 22.1   // M150 s6 re-pin (Alex's stats 11-29): 22.1 body as fired (was 24), head x 1.5 to one decimal
  const hold = N * body / BAKED, sus = 28 * body / (6 * BAKED + (N - 1) * M195_BACKBONE_RHYTHM.BURST_GAP + 1.6)
  console.log(`${k}: Backbone ${b.hold.toFixed(1)} held / ${b.sus.toFixed(1)} with reloads (table ${hold.toFixed(1)} / ${sus.toFixed(1)}); old Repeater ${r.hold.toFixed(1)} / ${r.sus.toFixed(1)}`)
  ok(BACKBONE_DAMAGE === 24 && near(hand[k], body, 1e-6) && near(b.hold, hold, 1e-6) && near(row.hold, hold, 1e-6), `${k}: the Backbone held = its table, ${N} x ${body} a ${BAKED.toFixed(2)} s cycle (hand ${b.hold.toFixed(2)}, row ${row.hold.toFixed(2)} vs ${hold.toFixed(2)})`)
  ok(near(b.sus, sus, 1e-6), `${k}: the Backbone sustained (clip + reload) = its table (${b.sus.toFixed(2)} vs ${sus.toFixed(2)})`) }
{ const hand = withRhythm(bb, M195_BACKBONE_RHYTHM.BURST_GAP, M195_BACKBONE_RHYTHM.BURST_DELAY)   // M150 s6: headOf rounds to one decimal (22.1 x 1.5)
  ok(Math.abs(hand.crit - hand.damage * HEAD_MULT.backbone) <= 0.05 + 1e-9, 'the head shot scales with it (M245: x HEAD_MULT, was 19/12)') }
ok(bb.clip === 28 && bb.reloadTime === 1.6, 'M265: clip 28 (was 30), reload as it was')

// hold 2.6 s = 4 whole bursts (the 5th starts at 2.88 s) = 16 rounds at every frame rate, steady (M265: was 3 s = 5 x 3)
for (const fps of [20, 30, 60, 144]) {
  const at = drive(mk(), 2.6, 1 / fps, () => true)
  ok(at.length === 4 * N, `${fps} fps: hold 2.6 s fires ${at.length}, not ${4 * N}`)
  const starts = at.filter((_, i) => i % N === 0), worst = Math.max(...starts.map((t, i) => Math.abs(t - i * CYC)))
  ok(worst <= 1 / fps + 1e-6, `${fps} fps: burst starts drift (${worst.toFixed(4)} s)`)
  if (fps >= 60) ok(at.every((t, i) => i % N === 0 || Math.abs(t - at[i - 1] - 0.09) <= 1 / fps + 1e-6), `${fps} fps: rounds 0.09 apart`)
}
// 20 s held: never drifts above the perfect rhythm, across reloads
{ const at = drive(mk(), 5.5, 1 / 60, () => true); ok(at.length === bb.clip, `one clip = ${at.length} rounds, then the reload`) }   // M265: 7 bursts end 4.59 s, the reload runs past 5.5
{ const c = mk(), at = drive(c, 12, 1 / 60, () => true), C = bb.clip; const r = at[C] - at[C - 1]; ok(at.length > C && r >= bb.reloadTime && r < bb.reloadTime + 0.1 && c.mana!.cur < 1000, `holds through the reload (${r?.toFixed(2)} s) and it is paid`); ok(at.slice(C).length % N === 0 || c.keeper.burstLeft! > 0, 'whole bursts after it') }
// a tap = one burst, released or not
ok(drive(mk(), 1.5, 1 / 60, t => t === 0).length === N, 'a tap is one burst')
// release mid-burst finishes it, and no more
ok(drive(mk(), 3, 1 / 60, t => t < CYC + 0.03).length === 2 * N, 'released in the 2nd burst: it finishes, no 3rd')   // M265: the 2nd burst starts at 0.72 s (was 0.63, released at 0.7)
// never above a perfect tapper, and a spammer never above the hold
const held = drive(mk(), 5, 1 / 60, () => true).length
for (const period of [2, 3, 5, 9, 38]) { const n = drive(mk(), 5, 1 / 60, t => Math.round(t * 60) % period === 0).length; ok(n <= held, `tapping every ${period} frames (${n}) beats holding (${held})`) }
{ // the perfect tapper: presses the frame it is ready
  const c = mk(); let n = 0; for (let i = 0; i < 300; i++) { n += stepTrigger(c, eye, aim, false, !c.keeper.burstLeft && c.keeper.sinceShot >= c.gun.fireCd - 1e-6, 1 / 60); stepCombat(c, FLAT, eye, 1 / 60) }
  ok(n === held, `holding (${held}) = a perfect tapper (${n})`) }
// a part clip: the burst ends with the clip
{ const c = mk(); c.keeper.ammo = 2; const at = drive(c, 0.5, 1 / 60, () => true); ok(at.length === 2 && c.keeper.reloading > 0 && !c.keeper.burstLeft, 'two rounds left = two rounds, then the reload') }
// dry: holding asks once, a fresh pull asks again
{ const c = mk(); c.keeper.ammo = 3; c.mana = { cur: 0 }; let dry = 0
  const run = (down: (i: number) => boolean) => { for (let i = 0; i < 90; i++) { stepTrigger(c, eye, aim, false, down(i), 1 / 60); dry += c.events.filter(e => e.kind === 'reload-dry').length; stepCombat(c, FLAT, eye, 1 / 60) } }
  run(() => true); ok(dry === 1, `held on an empty gun without mana asks once (${dry})`); run(i => i >= 10); ok(dry === 2, `a fresh pull asks again (${dry})`) }
// R mid-burst and a dropped burst stop it
{ const c = mk(); drive(c, 0.05, 1 / 60, () => true); reload(c); const at = drive(c, 0.4, 1 / 60, () => false); ok(at.length === 0, 'reloading cancels the burst') }
{ const c = mk(); drive(c, 0.05, 1 / 60, () => true); dropBurst(c); ok(drive(c, 1, 1 / 60, () => false).length === 0, 'put away mid-burst: the rest never leaves') }

// the range holds the same count
{ const g = holdGun(bb), out: Round[] = []; let n = 0; for (let i = 0; i < 156; i++) n += stepGun(g, 1 / 60, true, eye, aim, Math.random, out).length; ok(n === 4 * N, `the range: hold 2.6 s fires ${n}`) }

// every other gun: rows untouched, and fire() still one round per call
// M245 (Alex 11-27): the damage / crit re-numbered (was repeater 10/16, spitter 7/11, roar 7/9, lance 22/34, charred 22/55); rhythms untouched
// M265 (meaning MOVED, Alex 11-28 bench): the Repeater / Lance / Charred Rifle now fire on a baked fire interval (0.35 / 1.5 / 0.7 s), so
// they are checked AS FIRED [interval, body, head, burst, gap]; the Spitter / Roar keep their rows (undialled = the row)
const ROWS = { repeater: [0.35, 18 * 0.35 / 0.22, 27 * 0.35 / 0.22, 1, 0], spitter: [0.11, 16, 24, 1, 0], roar: [0.8, 12, 15, 1, 0], lance: [1.31, 98.1, 209.9, 1, 0], 'charred-rifle': [0.7, 68.5, 133.7, 1, 0] } as Record<string, number[]>
// M197 (meaning moved): a single gun now HAS a rhythm, its fire interval; undialled it is the gun as fired, and `gap` never touches it
for (const [id, r] of Object.entries(ROWS)) { const g = RANGE_GUNS.find(x => x.id === id)!, f = firedGun(g); ok([f.fireCd, f.damage, f.crit, f.burst, f.burstGap].every((v, i) => near(v, r[i], 1e-6)), `${id} changed`); ok(near(dialedGun(g).fireCd, f.fireCd) && dialedGun(g).damage === f.damage && withRhythm(g, 0.1) === g && withRhythm(g, 0.1, g.fireCd) === g && (id === 'spitter' || id === 'roar' ? f === g : true), `${id}: undialled = the gun as fired`) }
{ const c = mk(RANGE_GUNS.find(g => g.id === 'lance')!); ok(fire(c, eye, aim) && !fire(c, eye, aim) && c.keeper.ammo === c.gun.clip - 1, 'Lance: one round a call') }

// M195 (Alex 11-26, the Gun Tuner paste, word for word): every keeper's Backbone holds and fires on these numbers
{ const PASTE = '{"gun":"backbone","S":1.2,"HIP_X":0.145,"HIP_Y":-0.175,"HIP_Z":-0.355,"ADS_DIST":0.34,"ADS_IN":0.15,"ADS_OUT":0.11,"BOB":0.014,"BOB_ADS":0.17,"KICK_Z":0.05,"KICK_PITCH":0.075,"KICK_DECAY":2,"HAND":0.85,"R_DX":0.002,"R_DY":0.044,"R_DZ":0.08,"R_PITCH":-1.12,"R_ROLL":0.8,"L_DX":-0.012,"L_DY":-0.032,"L_DZ":-0.032,"L_PITCH":1.34,"L_ROLL":-2.17,"BURST_GAP":0.07,"BURST_DELAY":0.6}'
  const want = JSON.parse(PASTE), d = defaultsFor('backbone'), live = dialedGun(bb)
  const got = JSON.stringify({ gun: 'backbone', ...Object.fromEntries(Object.keys(GUN_DEFAULTS).map(k => [k, d[k as keyof typeof d]])), BURST_GAP: live.burstGap, BURST_DELAY: live.fireCd })
  ok(got === PASTE, `M195: the Backbone everyone gets = Alex's paste (${got})`)
  ok(want.BURST_GAP === live.burstGap && want.BURST_DELAY === live.fireCd && near(N * live.damage / burstCycle(live), DPS, 1e-6), "M195: Alex's rhythm, the Backbone's damage a second kept")
  ok(JSON.stringify(defaultsFor('lance')) !== JSON.stringify(d) && defaultsFor('lance').KICK_Z === 0.096, "M265: the Lance has its own hold (Alex's bench, KICK_Z 0.096; was the M190 11-22 hold)") }
// M197: a single gun's fire interval feeds the live gun (dialedGun), damage a second held, clamped, kept by a hand slider, reset
{ const sp = RANGE_GUNS.find(g => g.id === 'spitter')!, dps = sp.damage / sp.fireCd
  selectGunTune('spitter'); setRhythm('spitter', { FIRE_INTERVAL: 0.2 }); const w = dialedGun(sp)
  ok(w.fireCd === 0.2 && near(w.damage / w.fireCd, dps, 1e-9), `M197: Spitter dialled to 0.2 s fires at it, ${w.damage.toFixed(2)} a round, damage a second held`)
  { const n = drive(mk(w), 1, 1 / 60, () => true).length, r = drive(mk(sp), 1, 1 / 60, () => true).length; ok(n >= 5 && n <= 6 && r >= 9, `M197: held 1 s at 0.2 s = ${n} rounds (the row: ${r})`) }
  setGunTune({ HIP_X: defaultsFor('spitter').HIP_X }); ok(dialedGun(sp).fireCd === 0.2, 'M197: a hand slider keeps the fire interval')
  ok(withRhythm(sp, undefined, 0).fireCd === RHYTHM_DIALS.fire.min && withRhythm(sp, undefined, NaN) === sp, 'M197: a silly interval is clamped, a broken one is the row')
  resetGunTune(); ok(dialedGun(sp) === sp, 'M197: reset = the row') }
selectGunTune('backbone'); resetGunTune()

// the dials
ok(withRhythm(bb, 0.09, 0.45) === bb, 'on its own rhythm = the row itself')
for (const [g, d] of [[0.04, 0.3], [0.16, 0.9], [0.1, 0.6]]) { const w = withRhythm(bb, g, d); ok(near(N * w.damage / burstCycle(w), DPS, 1e-6), `dial ${g} / ${d}: damage a second holds`) }
{ const w = withRhythm(bb, 0, 0); ok(w.burstGap === RHYTHM_DIALS.gap.min && w.fireCd === RHYTHM_DIALS.delay.min, 'a silly dial is clamped'); ok(withRhythm(bb, NaN, NaN) === bb, 'a broken dial is the row') }
// M195 (meaning moved): undialled, the Backbone is on its BAKED rhythm (0.07 / 0.6), not the row's
selectGunTune('backbone'); setRhythm('backbone', { BURST_DELAY: 0.5 }); ok(dialedGun(bb).fireCd === 0.5 && dialedGun(bb).burstGap === 0.07, 'one dial moved, the other its baked rhythm')
setGunTune({ HIP_X: defaultsFor('backbone').HIP_X }); ok(dialedGun(bb).fireCd === 0.5, 'a hand slider keeps the rhythm'); resetGunTune(); ok(dialedGun(bb).fireCd === 0.6 && dialedGun(bb).burstGap === 0.07, 'reset = the baked rhythm')

// the settle cue: nothing until the last of the delay, home exactly when ready
ok(settleAt(0.2, 0.45) === 0 && settleAt(0.45 - SETTLE_S / 2, 0.45) > 0.4 && near(settleAt(0.45, 0.45), 1) && settleAt(RHYTHM_DIALS.gap.max, RHYTHM_DIALS.delay.min) < 1e-6, 'the settle sits just before ready, never inside a burst')

console.log(`burst: ${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('  x ' + f); if (fails.length) process.exit(1)
