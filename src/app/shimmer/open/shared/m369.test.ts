// BETA M369 (Alex 12-02 21:27Z on play-M369's handling report; 12-03 11:4x picked A): (1) option A, the play3d math: a drawn gun
// moves the walker x its hipMove, in the sights x its adsMove (the ARMED gun: a Handling rune moves the aimed number); (2) the RUN POSE state machine (sprint =
// low ready, aim / a fresh round cancels it); (3) the LANCE is a bolt action: a 1-round clip, every shot followed by its reload.
// Run: npx tsx src/app/shimmer/open/shared/m369.test.ts
import { readFileSync } from 'node:fs'
import { gunWalkMult, rowWalkMult, armedGun, reloadPayOf, gunMoveMult } from './gun-sigil'
import { RANGE_GUNS, M265_STATS, M369_BOLT, holdGun, stepGun, firedGun, type Round } from './gunplay'
import { ECON } from './vitals-economy'
import { newLoadout, type Loadout } from './loadout'
import { RUN_POSE, runAtFor, runPoseWant, stepRunPose } from './run-pose'
import { WALK_SPEED, RUN_SPEED } from './locomotion'
import { newCombat, fire } from '../ather/combat'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('✗', m) } }
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) < e
const L = (fit: Loadout['fit']): Loadout => ({ ...newLoadout(), guns: ['repeater', 'lance'], fit })
const row = (id: string) => RANGE_GUNS.find(g => g.id === id)!

// ── (1) A: the play3d math (Alex 12-03 11:4x, replaces B) ─────────────────────────────────────────────────────────────────
// drawn = x hipMove (x0.70-0.88: 12-30% slower), in the sights = x adsMove (x0.42-0.72: 28-58% slower), off the ARMED gun: a Handling rune moves the aimed number
for (const g of RANGE_GUNS) {
  ok(gunWalkMult(L(undefined), g.id, false) === g.hipMove && gunWalkMult(L(undefined), g.id, true) === g.adsMove, `${g.id}: no sigil, hip x${g.hipMove} / sights x${g.adsMove} (the row, as play3d)`)
  ok(g.hipMove >= 0.70 - 1e-9 && g.hipMove <= 0.88 + 1e-9, `${g.id}: hip ${(100 - g.hipMove * 100).toFixed(0)}% slower (12-30%)`)
  ok(g.adsMove >= 0.42 - 1e-9 && g.adsMove <= 0.72 + 1e-9 && g.adsMove < g.hipMove, `${g.id}: sights x${g.adsMove} (x0.42-0.72, ${(100 - g.adsMove * 100).toFixed(0)}% slower), under the hip`)
}
ok(gunWalkMult(L(undefined), 'repeater', false) === 0.88 && gunWalkMult(L(undefined), 'lance', true) === 0.42, 'the ends: Repeater hip x0.88, Lance sights x0.42')
ok(gunWalkMult(L({}), null, true) === 1 && gunWalkMult(L({}), 'no-such-gun', true) === 1, 'no gun / an engine weapon: x1')
for (const id of ['repeater', 'spitter', 'backbone', 'roar', 'lance', 'twins']) {
  const r = row(id), l = L({ [id]: { sigil: ['manalic'] } })
  ok(gunWalkMult(l, id, true) === r.adsMove && gunWalkMult(l, id, false) === r.hipMove, `${id}: a sigil with no Handling rune leaves both`)
}
ok(gunWalkMult(L({ 'charred-rifle': { sigil: ['enchant'] } }), 'charred-rifle', true) === row('charred-rifle').adsMove, 'Charred Rifle: never tuned, its row')
{ const r = row('repeater'), le = L({ repeater: { sigil: ['enchant'] } }), ls = L({ repeater: { sigil: ['stone'] } })
  const e = gunWalkMult(le, 'repeater', true), st = gunWalkMult(ls, 'repeater', true)
  ok(e / r.adsMove > 1.05 && e / r.adsMove < 1.15, `Enchant (Handling +): sights x${e.toFixed(4)} > row x${r.adsMove}`)
  ok(st / r.adsMove < 0.95 && st / r.adsMove > 0.85, `Stone (Handling -): sights x${st.toFixed(4)} < row x${r.adsMove}`)
  ok(near(e, (armedGun(r, le) as { adsMove: number }).adsMove), 'the sights number IS the armed gun\'s adsMove (tuneGun, the play3d table)')
  ok(gunWalkMult(le, 'repeater', false) === r.hipMove && gunWalkMult(ls, 'repeater', false) === r.hipMove, 'Handling is the aimed stat: the hip stays the row\'s hipMove')
  ok(gunMoveMult(le, 'repeater') === 1, 'Handling is not mobility: heldGunMove stays x1 for an Enchant cut') }
ok(rowWalkMult({ hipMove: 0.8, adsMove: 0.5 }, false) === 0.8 && rowWalkMult({ hipMove: 0.8, adsMove: 0.5 }, true) === 0.5, 'a rack gun row: hip / sights')
ok(rowWalkMult({}, true) === 1 && rowWalkMult({ adsMove: NaN }, true) === 1 && rowWalkMult({ adsMove: 0 }, true) === 1, 'a bad row number: x1')
// the walker factor (held-gun-move.ts pulls the page stores, birth-gate -> fonts, so its rule is read as source)
{ const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8'), hg = src('./held-gun-move.ts')
  ok(/rack \? STOWED_SPEED \* rowWalkMult\(rack, aiming\)/.test(hg), 'heldGunWalk: a rack gun = STOWED_SPEED x its row')
  ok(/st\.kind === 'weapon' \? STOWED_SPEED \* gunWalkMult\(getLoadout\(\), heldOf\(st, getInv\(\)\), aiming, getBirth\(\)\)/.test(hg), 'heldGunWalk: a drawn gun = the hands-free baseline x hip / sights')
  ok(/st\.kind === 'stowed' \? STOWED_SPEED : 1/.test(hg), 'heldGunWalk: hands free = STOWED_SPEED, an item x1 (as before)')
  const ather = src('../ather/page.tsx'), cont = src('../continent/page.tsx')
  ok(/lc\.speedMult = heldGunWalk\(stanceRef\.current, sightRef\.current\.ads\) \* frameStats/.test(ather) && /\n\s*\* heldGunMove\(stanceRef\.current\)/.test(ather), 'ather walker: heldGunWalk(stance, in the sights) x frame x mobility')
  ok(/lc\.speedMult = heldGunWalk\(continentStance\.current, rangeAds\(\), rangeGun\(\)\) \* frameStats/.test(cont) && /\n\s*\* heldGunMove\(continentStance\.current\)/.test(cont), 'continent walker: heldGunWalk(stance, range sights, the rack gun) x frame x mobility')
  ok(!/heldGunAds/.test(ather + cont + hg), 'option B is gone (no heldGunAds)')
  ok(/runAt: runAtFor\(speedLive\.current\)/.test(ather), 'ather: the held gun gets the sprint line (run pose)') }

// ── (2) the run pose ───────────────────────────────────────────────────────────────────────────────────────────────────
const runAt = runAtFor(1)
ok(near(runAt, WALK_SPEED + 0.3) && runAt < RUN_SPEED, 'the sprint line = the walker\'s sprint test (WALK_SPEED + 0.3), under the top speed')
ok(runAtFor(0.8) < runAt && runAtFor(0.8) < RUN_SPEED * 0.8, 'a slow gun (Weight) still reaches its own sprint line')
const I = (o: Partial<{ speed: number; aiming: boolean; firedAgoMs: number }>) => ({ speed: 0, runAt, aiming: false, firedAgoMs: Infinity, ...o })
ok(runPoseWant(I({ speed: RUN_SPEED })) === 'low', 'sprinting: low ready')
ok(runPoseWant(I({ speed: WALK_SPEED })) === 'up', 'walking: the normal hold')
ok(runPoseWant(I({ speed: 0 })) === 'up', 'standing: the normal hold')
ok(runPoseWant(I({ speed: RUN_SPEED, aiming: true })) === 'cancel', 'aiming while sprinting cancels it')
ok(runPoseWant(I({ speed: RUN_SPEED, firedAgoMs: 50 })) === 'cancel', 'a fresh round cancels it')
ok(runPoseWant(I({ speed: RUN_SPEED, firedAgoMs: RUN_POSE.FIRE_HOLD_MS + 1 })) === 'low', 'a round long gone does not')
{ let t = 0; const dt = 1 / 60
  for (let i = 0; i < 6; i++) t = stepRunPose(t, I({ speed: RUN_SPEED }), dt)
  ok(t > 0 && t < 1, `eases in (t ${t.toFixed(2)} after 0.1 s)`)
  for (let i = 0; i < 30; i++) t = stepRunPose(t, I({ speed: RUN_SPEED }), dt)
  ok(t === 1, 'full low ready after a held sprint')
  let a = t; for (let i = 0; i < 4; i++) a = stepRunPose(a, I({ speed: RUN_SPEED, aiming: true }), dt)
  let u = t; for (let i = 0; i < 3; i++) u = stepRunPose(u, I({ speed: WALK_SPEED }), dt)
  ok(a === 0, `aim snaps it up within 4 frames (0.07 s) (t ${a.toFixed(2)})`)
  ok(u > a && u < 1, `stopping eases it up, slower than an aim (t ${u.toFixed(2)})`)
  let f = 1; for (let i = 0; i < 4; i++) f = stepRunPose(f, I({ speed: RUN_SPEED, firedAgoMs: i * 16 }), dt)
  ok(f === 0, 'firing mid-sprint brings it up')
  ok(stepRunPose(0, I({ speed: 0 }), 1) === 0 && stepRunPose(1, I({ speed: RUN_SPEED }), 1) === 1, 'clamped 0..1') }
ok(RUN_POSE.PITCH < 0 && RUN_POSE.DY < 0, 'low ready = muzzle DOWN and the gun lower (pitch < 0 lowers -z in three.js)')
ok(RUN_POSE.CANCEL < RUN_POSE.OUT && RUN_POSE.OUT < RUN_POSE.IN, 'cancel fastest, then out, then in')
{ const fp = readFileSync(new URL('./fp-gun.tsx', import.meta.url), 'utf8')
  ok(/stepRunPose\(s\.run, \{ speed: i\.speed, runAt: i\.runAt, aiming: i\.aiming/.test(fp) && /\* \(1 - e\)/.test(fp), 'fp-gun steps it and fades it out by the sights') }

// ── (3) the Lance: a bolt action ──────────────────────────────────────────────────────────────────────────────────────
const lance = row('lance')
ok(lance.clip === 1 && M369_BOLT.lance.clip === 1, `Lance clip ${lance.clip} (was ${M265_STATS.lance.clip})`)
ok(M369_BOLT.lance.was === M265_STATS.lance.clip, 'the bench clip it had is kept as `was`')
ok(lance.reloadTime === M265_STATS.lance.reloadTime && lance.projSpeed === M265_STATS.lance.projSpeed, 'reload time / round speed untouched (Alex\'s bench)')
ok(near(firedGun(lance).damage, M265_STATS.lance.damage!), 'damage a round as fired = Alex\'s 98.1')
ok(near(reloadPayOf(lance), ECON.reloadMana / 6), 'a bolt cycle pays a sixth of a reload: the mana a round is what it was')
ok(['repeater', 'spitter', 'backbone', 'roar', 'charred-rifle', 'twins'].every(id => !M369_BOLT[id] && reloadPayOf(row(id)) === ECON.reloadMana), 'every other gun: its clip and the M78 dial')
{ const t = armedGun(lance, L({ lance: { sigil: ['enchant'] } })) as { reloadPay: number; clip: number }
  ok(t.clip === 1 && t.reloadPay < ECON.reloadMana / 6, 'a sigil tunes the bolt\'s own share (Enchant: cheaper still), clip stays 1') }
// the open world's trigger (ather combat.ts fire): one round, then the bolt (reload) before the next
{ const c = newCombat(3); c.gun = firedGun(lance); c.keeper.ammo = c.gun.clip; c.mana = { cur: 100 }
  const eye = { x: 0, y: 1.6, z: 0 }, aim = { x: 0, y: 0, z: -1 }
  ok(fire(c, eye, aim), 'fires once')
  ok(c.keeper.ammo === 0 && c.keeper.reloading > 0, 'the empty clip starts the bolt cycle at once')
  ok(near(c.mana.cur, 100 - ECON.reloadMana / 6), `the bolt pays its share (${(100 - c.mana.cur).toFixed(2)} mana)`)
  ok(!fire(c, eye, aim), 'a second pull mid-bolt does not fire') }
// the range's trigger (gunplay stepGun): held down, rounds are a reload apart
{ const g = { ...holdGun(firedGun(lance)), mana: { cur: 100 } }, out: Round[] = [], times: number[] = []
  const eye = { x: 0, y: 1.6, z: 0 }, aim = { x: 0, y: 0, z: -1 }, dt = 1 / 120
  for (let i = 0; i < 120 * 6; i++) if (stepGun(g, dt, true, eye, aim, () => 0.5, out).length) times.push(i * dt)
  const gaps = times.slice(1).map((t, i) => t - times[i])
  ok(times.length >= 2 && g.gun.clip === 1, `held 6 s: ${times.length} rounds`)
  ok(gaps.every(x => x >= lance.reloadTime - 0.02), `every round a bolt cycle apart (gaps ${gaps.map(x => x.toFixed(2)).join(', ')} >= ${lance.reloadTime})`) }

console.log(`m369: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
