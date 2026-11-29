// node test: npx tsx src/app/shimmer/open/ather/manamal-helper.test.ts (BETA M273 s1)
import { HELPER, advanceHelperClock, helperClock, helperNow, notePrune, _resetHelper, awayFrom, bonusOn, boosted, dropMult, forestryHelperOf, inWindow, newHelper, noteAction, tickHelper, type Drop, type Helper } from './manamal-helper'
import { prunePlan, MAST_CHANCE } from './forestry'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const K = { x: 0, z: 0 }
const fixed = () => 0.25

// 1. the streak: 5 in 60 s calls her; 4 do not; 5 spread over more than 60 s do not; no Mana'mal = nobody comes
{
  let h = newHelper()
  for (let i = 0; i < 4; i++) h = noteAction(h, 1000 + i * 1000, K, 'drifthorn', fixed)
  ok(h.phase === 'away', '4 prunes: she has not come')
  h = noteAction(h, 5000, K, 'drifthorn', fixed)
  ok(h.phase === 'arriving' && h.who === 'drifthorn', '5th prune inside 60 s: she is called')
  const d = Math.hypot(h.x, h.z)
  ok(Math.abs(d - HELPER.ARRIVE_M) < 1e-6, `she sets off ${d.toFixed(1)} m out (walks in, no pop-in)`)
  let s = newHelper()
  for (let i = 0; i < 5; i++) s = noteAction(s, i * 16_000, K, 'drifthorn', fixed)   // 0..64 s
  ok(s.phase === 'away' && inWindow(s.acts, 64_000).length === 4, '5 prunes over 64 s: no call (the window slides)')
  let n = newHelper()
  for (let i = 0; i < 8; i++) n = noteAction(n, i * 500, K, null, fixed)
  ok(n.phase === 'away' && n.who === null, 'no Forestry Mana\'mal earned: nobody comes')
}

// 2. which one: the true one first
ok(forestryHelperOf(['drifthorn', 'rootback']) === 'rootback' && forestryHelperOf(['drifthorn']) === 'drifthorn' && forestryHelperOf(['glowmite']) === null, 'Rootback over Drifthorn; a Prospecting one never comes for pruning')

// 3. the bonus: within 15 m only, x1.1, and not while she walks off
{
  const at = (x: number, phase: Helper['phase']): Helper => ({ ...newHelper(), phase, who: 'drifthorn', x })
  ok(bonusOn(at(14.9, 'working'), K) && !bonusOn(at(15.1, 'working'), K), 'bonus within 15 m, not past')
  ok(!bonusOn(at(3, 'leaving'), K) && !bonusOn(at(3, 'away'), K), 'no bonus while she leaves / is gone')
  ok(Math.abs(dropMult(at(3, 'working'), K) - 1.1) < 1e-9 && dropMult(at(30, 'working'), K) === 1, 'the multiplier is 1.1 near, 1 far')
  ok(boosted(0.95, 1.1) === 1, 'a boosted chance caps at 1')
  // the roll: a value just above MAST_CHANCE wins mast with the bonus, not without
  const seq = (v: number[]) => { let i = 0; return () => v[Math.min(i++, v.length - 1)] }
  const r = MAST_CHANCE * 1.05
  const plain = prunePlan('goldwood', seq([0, 0.99, r, 0.99, 0.99, 0.99])), helped = prunePlan('goldwood', seq([0, 0.99, r, 0.99, 0.99, 0.99]), 1.1)
  ok(!plain.some(d => d.id === 'mast') && helped.some(d => d.id === 'mast'), 'prunePlan: the x1.1 turns a near-miss mast roll into a drop')
}

// 4. a visit, frame by frame: she walks in, takes drops 5 at a time to the keeper's feet, stays 20 s after the last prune, leaves
{
  const drops: Drop[] = Array.from({ length: 7 }, (_, i) => ({ id: `tree:t${i}:0:0`, x: 4 + (i % 3), z: 3 + Math.floor(i / 3), at: 0 }))
  let lying = [...drops]
  const claimed = new Set<string>(), paid: string[][] = []
  const hands = { claim: (id: string) => { if (claimed.has(id)) return false; claimed.add(id); return true },
    pay: (ids: string[]) => { paid.push([...ids]); lying = lying.filter(d => !ids.includes(d.id)) }, release: () => {} }
  let h = newHelper(), t = 1000
  for (let i = 0; i < 5; i++) h = noteAction(h, t + i * 100, K, 'rootback', fixed)
  const last = t + 400
  let minD = Infinity, firstD = Math.hypot(h.x, h.z), arrivedAt = 0, goneAt = 0, maxHeld = 0, maxStep = 0
  for (let f = 0; f < 60 * 70 && !goneAt; f++) {
    const was = { x: h.x, z: h.z }
    t += 1000 / 60
    h = tickHelper(h, t, 1 / 60, K, lying, hands, K)
    if (h.phase !== 'away') maxStep = Math.max(maxStep, Math.hypot(h.x - was.x, h.z - was.z))   // (gone = reset, not a step)
    maxHeld = Math.max(maxHeld, h.held.length)
    minD = Math.min(minD, Math.hypot(h.x, h.z))
    if (!arrivedAt && h.phase === 'working') arrivedAt = t
    if (h.phase === 'away') goneAt = t
  }
  ok(firstD > 19 && arrivedAt > 0, `she walked in from ${firstD.toFixed(0)} m (arrived after ${((arrivedAt - last) / 1000).toFixed(1)} s)`)
  ok(maxStep * 60 <= 4.2 + 1e-6, `never faster than the keeper's walk (${(maxStep * 60).toFixed(2)} m/s)`)
  ok(paid.length === 2 && paid[0].length === 5 && paid[1].length === 2, `carried 5 then 2 (trips ${paid.map(p => p.length).join('+')})`)
  ok(maxHeld <= HELPER.CARRY_N, `never more than 5 in her arms (${maxHeld})`)
  ok(lying.length === 0, 'every drop went into the bag')
  const stay = (goneAt - last) / 1000
  ok(goneAt > 0 && stay >= 20 && stay < 32, `gone ${stay.toFixed(1)} s after the last prune (20 s stay + the walk off)`)
  ok(h.phase === 'away', 'she is away at the end')
}

// 5. a prune while she is out keeps her: the 20 s start over; walking off, she turns back
{
  let h: Helper = { ...newHelper(), phase: 'leaving', who: 'drifthorn', x: 10, z: 0, last: 0, out: awayFrom({ x: 10, z: 0 }, K) }
  h = noteAction(h, 25_000, K, 'drifthorn', fixed)
  ok(h.phase === 'arriving' && h.last === 25_000 && h.out === null, 'a prune as she leaves turns her back')
  let w: Helper = { ...newHelper(), phase: 'working', who: 'drifthorn', x: 2, z: 0, last: 0 }
  w = tickHelper(w, 19_000, 1 / 60, K, [], { claim: () => true, pay: () => {}, release: () => {} })
  ok(w.phase === 'working', 'inside 20 s with nothing to carry she waits')
  w = tickHelper(w, 20_100, 1 / 60, K, [], { claim: () => true, pay: () => {}, release: () => {} })
  ok(w.phase === 'leaving', 'past 20 s she leaves')
}

// 6. a keeper who travels: her drops are let go, she is gone
{
  const released: string[] = []
  let h: Helper = { ...newHelper(), phase: 'working', who: 'drifthorn', x: 2, z: 0, last: 0, held: ['tree:a:0:0'] }
  h = tickHelper(h, 1000, 1 / 60, { x: 200, z: 0 }, [{ id: 'tree:a:0:0', x: 2, z: 0, at: 0 }], { claim: () => true, pay: () => {}, release: ids => released.push(...ids) }, K)
  ok(h.phase === 'away' && released.join() === 'tree:a:0:0', 'travelled: her drop is let go and she is gone')
}

// 7. a drop someone else holds (the keeper's own pull) is not hers to take
{
  let h: Helper = { ...newHelper(), phase: 'working', who: 'drifthorn', x: 1, z: 0, last: 1000 }
  const d: Drop = { id: 'tree:b:0:0', x: 1.2, z: 0, at: 0 }
  h = tickHelper(h, 2000, 1 / 60, K, [d], { claim: () => false, pay: () => {}, release: () => {} })
  ok(h.held.length === 0, 'a refused claim: nothing in her arms')
}

// 8. her clock is the frame clock: a 2 s frame counts 0.25 s, so 5 prunes 12 slow frames apart still fall inside her 60 s
{
  _resetHelper(); const c0 = helperClock()
  advanceHelperClock(2); ok(helperClock() - c0 === 250, 'a long frame adds at most 0.25 s to her clock')
  for (let i = 0; i < 5; i++) { for (let f = 0; f < 12; f++) advanceHelperClock(2); notePrune(K, 'drifthorn') }
  ok(helperNow().phase === 'arriving', '5 prunes 15 s of her clock apart (2 min of wall at 0.5 fps): she comes')
  _resetHelper()
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
