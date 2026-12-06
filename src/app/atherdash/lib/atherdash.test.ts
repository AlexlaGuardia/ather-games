// ATHERDASH sim sanity — run with: npx tsx src/app/atherdash/lib/atherdash.test.ts
import {
  makeWorld,
  start,
  swap,
  jump,
  tick,
  persp,
  screenY,
  screenX,
  laneNearX,
  speedAt,
  loadHiScore, // referenced to ensure exports resolve
  HORIZON_Y,
  NEAR_Y,
  VANISH_X,
  LANES,
  SWAP_T,
  SPEED,
  SPEED_MAX,
  SPEED_RAMP_DIST,
  JUMP_DUR,
  DASH_COUNT,
  GATE_GAP_Z,
  GATE_HIT_Z,
  LEAD_DIST,
  ELEMENTS,
  WALL_EDGE,
  PIT_LIP,
  hueSat,
  hueGap,
  swipeDir,
  RAMP2_DIST,
  RAMP2_LEN,
  SPEED_MAX2,
  GATE_GAP_MIN,
  LANE_WEIGHT,
  gateGapAt,
  laneWeights,
} from './atherdash'
import * as sim from './atherdash'
import { botStats, courseHash, courseLog, type SimApi } from './bot'

let pass = 0
let fail = 0
function ok(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`  ✓ ${name}`) }
  else { fail++; console.error(`  ✗ ${name}`) }
}
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps
const stepN = (w: ReturnType<typeof makeWorld>, n: number, dt = 1 / 60) => { for (let i = 0; i < n; i++) tick(w, dt) }

// 1. boot state
{
  const w = makeWorld(1)
  ok('starts ready', w.state === 'ready')
  ok('on a valid start lane', w.lane >= 0 && w.lane < LANES && w.x === w.lane)
  ok('no gates yet', w.gates.length === 0)
  ok('score 0', w.score === 0)
  ok('dashes seeded full + in [0,1)', w.dashes.length === DASH_COUNT && w.dashes.every((z) => z >= 0 && z < 1))
  ok('4 canon elements', ELEMENTS.length === LANES && ELEMENTS.every((e) => e.base && e.name))
}

// 2. projection endpoints + monotonicity + easing (unchanged crux)
{
  ok('z=1 → horizon', near(persp(1), 0) && near(screenY(1), HORIZON_Y))
  ok('z=0 → camera/near', near(persp(0), 1) && near(screenY(0), NEAR_Y))
  ok('p clamps', persp(-5) === 1 && persp(5) === 0)
  let mono = true, prev = screenY(1)
  for (let z = 1; z >= 0; z -= 0.05) { if (screenY(z) < prev - 1e-9) mono = false; prev = screenY(z) }
  ok('screenY monotonic far→near', mono)
  ok('perspective eased (near rushes)', (screenY(0) - screenY(0.1)) > (screenY(0.9) - screenY(1.0)))
  ok('lanes meet vanish at horizon', Array.from({ length: LANES }, (_, i) => i).every((i) => near(screenX(i, 1), VANISH_X)))
  ok('lanes spread at near', screenX(0, 0) < screenX(LANES - 1, 0))
  ok('laneNearX even spacing', near(laneNearX(1) - laneNearX(0), laneNearX(2) - laneNearX(1)))
}

// 3. input gating: nothing moves until start; swap clamps
{
  const w = makeWorld(2)
  const lane0 = w.lane
  swap(w, +1); ok('swap ignored while ready', w.lane === lane0)
  start(w); ok('start → playing', w.state === 'playing')
  swap(w, +1); ok('swap works while playing', w.lane === lane0 + 1)
  swap(w, +1); swap(w, +1); swap(w, +1); ok('clamps at right edge', w.lane === LANES - 1)
  for (let i = 0; i < 6; i++) swap(w, -1); ok('clamps at left edge', w.lane === 0)
}

// 4. lane-swap lerp reaches target in ~SWAP_T
{
  const w = makeWorld(3); start(w)
  swap(w, +1)
  const target = w.lane
  const dt = 1 / 120; let t = 0
  for (let i = 0; i < 200 && w.x !== target; i++) { tick(w, dt); t += dt }
  ok('x reaches target lane', w.x === target)
  ok('full swap took ~SWAP_T', Math.abs(t - SWAP_T) <= dt * 1.5)
}

// 5. ground dashes recycle, never escape [0,1) (even on the ready screen)
{
  const w = makeWorld(4)
  let okRange = true
  for (let i = 0; i < 400; i++) { tick(w, 1 / 60); if (!w.dashes.every((z) => z >= 0 && z < 1)) okRange = false }
  ok('dashes stay in [0,1) (ready screen alive)', okRange && w.dashes.length === DASH_COUNT)
}

// 6. gates spawn on the track cadence, not before the lead-in
{
  const w = makeWorld(5); start(w)
  // before travelling LEAD_DIST, no gate
  const framesToLead = Math.floor((LEAD_DIST / SPEED) * 60) - 2
  stepN(w, framesToLead)
  ok('no gate before the lead-in', w.gates.length === 0)
  stepN(w, 6)
  ok('first gate spawned after lead-in', w.gates.length >= 1)
  ok('gate opens a valid lane', w.gates.every((g) => g.lane >= 0 && g.lane < LANES))
  // cadence holds: auto-match each gate (and silence pits) so the run survives;
  // several gates should thread over a window — i.e. they keep coming.
  w.nextPitAt = Infinity; w.pits = []
  let threaded = 0
  for (let i = 0; i < 600 && w.state === 'playing'; i++) {
    const next = w.gates.filter((g) => !g.resolved).sort((a, b) => a.z - b.z)[0]
    if (next) { w.lane = next.lane; w.x = next.lane }
    threaded += tick(w, 1 / 60).pass
  }
  ok('gates keep coming on cadence (several threaded)', threaded >= 3 && w.state === 'playing')
}

// 7. matching lane PASSES (score up), wrong lane CRASHES (game over)
{
  // pass case
  const w = makeWorld(6); start(w)
  while (w.gates.length === 0) tick(w, 1 / 60)
  const g = w.gates[0]
  w.x = g.lane; w.lane = g.lane // sit in the right lane
  let passed = false
  for (let i = 0; i < 600 && !g.resolved; i++) { if (tick(w, 1 / 60).pass) passed = true }
  ok('in matching lane → gate passed', g.passed && passed && w.score >= 1)
  ok('still playing after a pass', w.state === 'playing')

  // crash case
  const w2 = makeWorld(7); start(w2)
  while (w2.gates.length === 0) tick(w2, 1 / 60)
  const g2 = w2.gates[0]
  const wrong = (g2.lane + 1) % LANES
  w2.x = wrong; w2.lane = wrong
  let crashed = false
  for (let i = 0; i < 600 && w2.state === 'playing'; i++) { if (tick(w2, 1 / 60).crash) crashed = true }
  ok('wrong lane → crash', crashed && g2.resolved && !g2.passed)
  ok('crash → game over', w2.state === 'over')
  ok('no score from a crashed gate', w2.score === 0)
}

// ── M463 s2: crash names the open door; hazards never share the Mana door's hue ──
{
  const w = makeWorld(7); start(w)
  while (w.gates.length === 0) tick(w, 1 / 60)
  const g = w.gates[0]
  const wrong = (g.lane + 2) % LANES
  w.x = wrong; w.lane = wrong
  let lane = -2
  for (let i = 0; i < 600 && w.state === 'playing'; i++) { const e = tick(w, 1 / 60); if (e.crash) lane = e.crashLane }
  ok('crash reports the open door lane', lane === g.lane)
  const w2 = makeWorld(7); start(w2)
  let quiet = true
  for (let i = 0; i < 30; i++) if (tick(w2, 1 / 60).crashLane !== -1) quiet = false
  ok('no crash → crashLane -1', quiet)

  const mana = ELEMENTS.find((e) => e.id === 'mana')!
  ok('wall edge is neutral (no hue)', hueSat(WALL_EDGE).sat < 0.15)
  for (const c of [mana.base, mana.light]) {
    ok(`pit lip hue sits far from Mana ${c}`, hueGap(PIT_LIP, c) >= 60)
  }
  ok('hueGap sanity: same colour = 0', hueGap('#9b5ad2', '#9b5ad2') === 0)
  ok('hueSat sanity: grey has no saturation', hueSat('#808080').sat === 0)
}

// 8. a gate resolves exactly once; swap blocked after game over
{
  const w = makeWorld(8); start(w)
  while (w.gates.length === 0) tick(w, 1 / 60)
  const g = w.gates[0]
  w.x = (g.lane + 2) % LANES; w.lane = w.x // wrong → will crash
  for (let i = 0; i < 600 && w.state === 'playing'; i++) tick(w, 1 / 60)
  const laneAtDeath = w.lane
  swap(w, +1)
  ok('no swap after game over', w.lane === laneAtDeath)
  ok('gate resolved exactly once (over)', w.state === 'over')
}

// 9. determinism from seed
{
  const a = makeWorld(99); start(a)
  const b = makeWorld(99); start(b)
  stepN(a, 300); stepN(b, 300)
  ok('same seed → same gate count', a.gates.length === b.gates.length)
  ok('same seed → same gate lanes', a.gates.every((g, i) => g.lane === b.gates[i].lane))
  ok('GATE_HIT_Z sits in front of camera', GATE_HIT_Z > 0 && GATE_HIT_Z < 0.2)
}

// 10. speed ramp: opens at base, climbs to max, monotonic, never overshoots
{
  ok('speed starts at base (dist 0)', near(speedAt(0), SPEED))
  ok('base is slower than max', SPEED < SPEED_MAX)
  ok('speed maxes at the ramp distance', near(speedAt(SPEED_RAMP_DIST), SPEED_MAX))
  ok('speed holds at max from the first ramp to the second (minute 2 unchanged)', near(speedAt(SPEED_RAMP_DIST * 1.2), SPEED_MAX) && near(speedAt(RAMP2_DIST), SPEED_MAX))
  ok('speed climbs monotonically', speedAt(5) > speedAt(0) && speedAt(40) > speedAt(5) && speedAt(SPEED_RAMP_DIST) > speedAt(40))
}

// 11. the jump axis: hop clears a pitfall, no hop falls, no double-hop
{
  // isolate pits: silence gate spawning so only pitfalls can resolve
  const w = makeWorld(11); start(w); w.nextGateAt = Infinity
  let cleared = false, fell = false
  for (let i = 0; i < 3000 && w.state === 'playing'; i++) {
    if (w.air <= 0 && w.pits.some((p) => !p.resolved && p.z <= 0.18)) jump(w)
    const ev = tick(w, 1 / 60)
    if (ev.jumpClear) cleared = true
    if (ev.fell) fell = true
    if (cleared) break
  }
  ok('a hop clears a pitfall', cleared && !fell && w.state === 'playing')

  // never hop → fall in
  const w2 = makeWorld(12); start(w2); w2.nextGateAt = Infinity
  let fell2 = false
  for (let i = 0; i < 3000 && w2.state === 'playing'; i++) { if (tick(w2, 1 / 60).fell) fell2 = true }
  ok('no hop → fall into the gap (game over)', fell2 && w2.state === 'over')

  // no double-hop: airborne jump is ignored, and you must land before hopping again
  const w3 = makeWorld(13); start(w3); w3.nextGateAt = Infinity; w3.nextPitAt = Infinity
  jump(w3)
  ok('jump sets a full hop', near(w3.air, JUMP_DUR))
  tick(w3, 0.1)
  const mid = w3.air
  jump(w3)
  ok('no double-hop while airborne', near(w3.air, mid))
  for (let i = 0; i < 120 && w3.air > 0; i++) tick(w3, 1 / 60)
  ok('lands back to grounded', w3.air === 0)
  jump(w3)
  ok('can hop again once grounded', near(w3.air, JUMP_DUR))
}

// phone swipe → action (M478)
ok('swipe left', swipeDir(-40, 5) === 'left')
ok('swipe right', swipeDir(40, -8) === 'right')
ok('swipe up = hop', swipeDir(3, -40) === 'up')
ok('swipe down = nothing', swipeDir(0, 40) === null)
ok('short drag = nothing (a tap is not a move)', swipeDir(10, 4) === null)
ok('45-degree drag = nothing', swipeDir(30, -30) === null)

// 12. M463 s3: the second ramp past minute 2 (dist 90 ≈ 2:00) — later runs get harder, the first two minutes do not move
{
  const api = sim as unknown as SimApi
  // the course prefix (gate spawn dist + lane, pit spawn dist, dist < 90) hashed from the s2 sim (bc2257d8) on 3 seeds
  const S2_PREFIX: [number, string][] = [[1, '89g22p-cd77ee65'], [20261206, '89g22p-9faabe9a'], [340, '89g22p-28114b15']]
  for (const [seed, h] of S2_PREFIX) ok(`seed ${seed}: course before dist ${RAMP2_DIST} is the s2 course (${h})`, courseHash(api, seed, RAMP2_DIST) === h)
  ok('before the second ramp: s2 gap, s2 lane weights', [0, 45, 89.99, RAMP2_DIST].every((d) => gateGapAt(d) === GATE_GAP_Z && laneWeights(d).every((v, i) => v === LANE_WEIGHT[i])))
  ok('second ramp ends at SPEED_MAX2 / GATE_GAP_MIN and holds', near(speedAt(RAMP2_DIST + RAMP2_LEN), SPEED_MAX2) && near(speedAt(1e4), SPEED_MAX2) && near(gateGapAt(1e4), GATE_GAP_MIN))
  let mono = true
  for (let d = 0; d < 400; d += 0.5) if (speedAt(d + 0.5) < speedAt(d) - 1e-12 || gateGapAt(d + 0.5) > gateGapAt(d) + 1e-12) mono = false
  ok('speed never drops, gate gap never widens', mono)
  ok('far doors get likelier on the second ramp', laneWeights(1e4)[3] > LANE_WEIGHT[3] * 1.5 && laneWeights(1e4)[0] <= LANE_WEIGHT[0])
  // reaction windows, both sides: tighter than s2 by a real margin, never below a human floor
  const hitGap = (d: number) => gateGapAt(d) / speedAt(d) // s between two gates reaching you
  const sight = (d: number) => (1 - GATE_HIT_Z) / speedAt(d) // s from a gate appearing to it reaching you
  ok(`gate-to-gate window shrinks >= 20% (${hitGap(RAMP2_DIST).toFixed(3)} -> ${hitGap(1e4).toFixed(3)} s)`, hitGap(1e4) <= hitGap(RAMP2_DIST) * 0.8)
  ok(`gate-to-gate window never under 0.75 s (${hitGap(1e4).toFixed(3)})`, hitGap(1e4) >= 0.75)
  ok(`sight window never under 0.85 s (${sight(1e4).toFixed(3)})`, sight(1e4) >= 0.85)
  // pits on the second ramp: centred in a gate gap, every 3rd..5th gate
  const c = courseLog(api, 7, 260)
  const gd = c.gates.map(([d]) => d), late = c.pits.filter((p) => p > RAMP2_DIST)
  let centred = late.length > 10, spacing = true
  for (const p of late) {
    const i = gd.findIndex((d) => d > p); if (i < 1) { centred = false; continue }
    if (Math.abs(p - (gd[i - 1] + gd[i]) / 2) > 1e-9) centred = false
  }
  for (let k = 1; k < late.length; k++) { const n = gd.filter((d) => d > late[k - 1] && d < late[k]).length; if (n < 3 || n > 5) spacing = false }
  ok(`second-ramp pits sit mid-gap (${late.length} pits)`, centred)
  ok('second-ramp pits every 3rd..5th gate', spacing)
  // the human-ish bot (median reaction 0.4 s) on 100 seeds; s2 measured the same way: past120 0.91, past240 0.69
  const b = botStats(api, 100)
  ok(`bot: survival to 2:00 unchanged (${b.past120} vs s2 0.91)`, b.past120 === 0.91)
  ok(`bot: survival past 4:00 drops measurably (${b.past240} vs s2 0.69)`, b.past240 <= 0.69 * 0.6)
  ok(`bot: not a wall either (${b.past180} past 3:00)`, b.past180 >= 0.5)
}

console.log(`\n${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
