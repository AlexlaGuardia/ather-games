// VORANYX sim sanity — run with: npx tsx src/app/voranyx/lib/voranyx.test.ts
import * as P from './progress'
import { SKINS as SKINS_ } from './serpent'
import {
  makeWorld,
  player,
  steer,
  zoomFor,
  cursorHeading,
  keysHeading,
  CURSOR_DEAD,
  SEG_SPACING,
  SWALLOW_SPEED,
  BOOST_DRAIN,
  BOOST_REGEN,
  BOOST_MIN_START,
  MOTE_CHARGE,
  SEED_MASS,
  segCount,
  FALL_TIME,
  setBoost,
  tick,
  score,
  BASE_MASS,
  START_MASS,
  BOOST_MAX,
  SPEED,
  ARENA_R0,
  type World,
  advanceWave,
  bodyRadius as _bodyRadius,
  easeTurn,
  TURN_ACCEL,
  TURN_RATE,
  length,
  metabRate,
  METAB_GRACE,
  afkHeading,
  AFK_LOOP,
  AFK_PERIOD,
  AFK_EDGE,
  zoomTarget,
  easeZoom,
  ZOOM_MIN,
  ZOOM_MAX,
  viewZoom,
} from './voranyx'

let pass = 0
let fail = 0
function ok(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`  ✓ ${name}`) }
  else { fail++; console.error(`  ✗ ${name}`) }
}

// 1. boot
{
  const w = makeWorld(1, 8)
  const p = player(w)!
  ok('player exists', !!p)
  ok('player starts blank (no element)', p.element === null)
  ok('player starts at START_MASS', p.mass === START_MASS)
  ok('8 AI spawned', w.wyrms.filter((x) => !x.isPlayer).length === 8)
  ok('food stocked', w.food.length > 50)
}

// 2. head moves along heading
{
  const w = makeWorld(1, 0)
  const p = player(w)!
  p.x = 0; p.y = 0; p.angle = 0; steer(w, 0)
  tick(w, 0.1)
  ok('moves +x on heading 0', p.x > 0 && Math.abs(p.y) < 1)
}

// 3. eating dross grows mass
{
  const w = makeWorld(1, 0)
  const p = player(w)!
  p.x = 0; p.y = 0; p.angle = 0; steer(w, 0)
  w.food = [{ x: 2, y: 0, kind: 'dross' }]
  const m0 = p.mass
  const ev = tick(w, 0.016)
  ok('ate the dross', ev.ate >= 1) // (food restocks after, so don't assert empty)
  ok('mass grew', p.mass > m0)
}

// 4. first seed paints you; later seeds don't repaint
{
  const w = makeWorld(1, 0)
  const p = player(w)!
  p.x = 0; p.y = 0; p.angle = 0; steer(w, 0); p.element = null
  w.food = [{ x: 1, y: 0, kind: 'seed', element: 'storm' }]
  const ev = tick(w, 0.016)
  ok('first seed sets element', p.element === 'storm' && ev.seed)
  w.food = [{ x: p.x + 1, y: p.y, kind: 'seed', element: 'water' }]
  tick(w, 0.016)
  ok('second seed does NOT repaint', p.element === 'storm')
}

// 5. metabolism: starve → shrink → revert to blank
{
  const w = makeWorld(1, 0)
  const p = player(w)!
  p.x = 0; p.y = 0; w.food = []; p.mass = 60
  for (let i = 0; i < 40; i++) { w.food = []; tick(w, 0.1) }
  ok('starving shrinks mass', p.mass < 60)
  // drive all the way down
  p.mass = BASE_MASS + 0.004; p.element = 'storm'
  w.food = []; tick(w, 0.05)
  ok('reverts to blank at base mass', p.mass <= BASE_MASS + 0.02 && p.element === null)
}

// 6. boost drains charge and is faster; no charge = no boost
{
  const w = makeWorld(1, 0)
  const p = player(w)!
  p.x = 0; p.y = 0; p.angle = 0; steer(w, 0); p.mass = 40; p.boost = BOOST_MAX
  w.food = []
  setBoost(w, true)
  const x0 = p.x
  tick(w, 0.1)
  const boosted = p.x - x0
  ok('boost drains charge', p.boost < BOOST_MAX)
  ok('boost is faster than cruise', boosted > SPEED * 0.1 + 1)
  // out of charge → cruise speed
  p.boost = 0; p.x = 0; p.angle = 0; steer(w, 0); setBoost(w, true)
  const x1 = p.x
  tick(w, 0.1)
  ok('no charge → no boost', p.x - x1 < SPEED * 0.1 + 1)
}

// 7. head into a body kills the hitter and drops bubbles
{
  const w = makeWorld(1, 1)
  const p = player(w)!
  const ai = w.wyrms.find((x) => !x.isPlayer)!
  ai.mass = 50; ai.angle = 0; ai.target = 0; ai.x = 200; ai.y = 0
  ai.trail = []
  for (let x = 0; x <= 200; x += 6) ai.trail.push(x, 0) // a straight body along y=0
  p.x = 100; p.y = 0; p.angle = 0; steer(w, 0); p.mass = 16
  w.food = [] // isolate the burst (a fall always drops at least a mote; restock adds ≤6)
  const ev = tick(w, 0.001)
  ok('player head into AI body = death', p.alive === false && ev.died)
  ok('death scattered bubbles', w.food.length > 6)
}

// 8. the void edge is lethal
{
  const w = makeWorld(1, 0)
  const p = player(w)!
  p.x = ARENA_R0 + 60; p.y = 0; p.angle = 0; steer(w, 0)
  const ev = tick(w, 0.01)
  ok('crossing the void ring kills', p.alive === false && ev.died)
}

// 9. determinism + score
{
  const a = makeWorld(2024, 4)
  const b = makeWorld(2024, 4)
  const aAi = a.wyrms.find((x) => !x.isPlayer)!
  const bAi = b.wyrms.find((x) => !x.isPlayer)!
  ok('same seed → same first AI spawn', aAi.x === bAi.x && aAi.y === bAi.y)
  ok('score reads player mass', score(a) === Math.round(player(a)!.mass))
}

// 10. desktop input helpers (the deck rollout left desktop with no steer at all — 2026-09-16)
{
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9
  ok('keys: nothing held → null (heading kept, never snaps to 0)', keysHeading(new Set()) === null)
  ok('keys: opposite keys cancel → null', keysHeading(new Set(['a', 'd'])) === null)
  ok('keys: d → 0 rad, s → +π/2 (y down), w → -π/2', near(keysHeading(new Set(['d']))!, 0) && near(keysHeading(new Set(['s']))!, Math.PI / 2) && near(keysHeading(new Set(['w']))!, -Math.PI / 2))
  ok('keys: arrows alias WASD', near(keysHeading(new Set(['arrowleft']))!, Math.PI))
  ok('keys: diagonal w+d → -π/4', near(keysHeading(new Set(['w', 'd']))!, -Math.PI / 4))
  const head = { x: 200, y: 300 }
  ok('cursor: on the head → null (deadzone)', cursorHeading(head, { x: 200 + CURSOR_DEAD - 1, y: 300 }) === null)
  ok('cursor: right of head → 0, below → +π/2', near(cursorHeading(head, { x: 400, y: 300 })!, 0) && near(cursorHeading(head, { x: 200, y: 500 })!, Math.PI / 2))
  ok('cursor: measured from the HEAD, not the centre', near(cursorHeading({ x: 100, y: 100 }, { x: 100, y: 0 })!, -Math.PI / 2))
  ok('zoom: same curve as the renderer — 0.9 unborn, floors 0.5, caps 0.95', zoomFor(undefined) === 0.9 && zoomFor(1000) === 0.5 && zoomFor(0) === 0.95 && near(zoomFor(50), 0.74))
}

// 11. trail samples sit exactly SEG_SPACING apart, boosting or not (the lumps + boost jank of 09-16)
{
  const w = makeWorld(7, 0)
  const p = player(w)!
  p.x = 0; p.y = 0; p.angle = 0.7; steer(w, 0.7); p.boost = 100; p.boosting = true; p.stasisT = 60
  for (let i = 0; i < 60; i++) tick(w, 0.0173) // an odd dt so the overshoot is never zero
  let worst = 0
  for (let i = 2; i + 3 < p.trail.length; i += 2) {
    const d = Math.hypot(p.trail[i + 2] - p.trail[i], p.trail[i + 3] - p.trail[i + 1])
    worst = Math.max(worst, Math.abs(d - SEG_SPACING))
  }
  ok('boosted straight run: every sample gap == SEG_SPACING (worst drift ' + worst.toFixed(4) + ')', worst < 1e-6 && p.trail.length > 20)
  const headGap = Math.hypot(p.trail[2] - p.trail[0], p.trail[3] - p.trail[1])
  ok('head → first sample is under one spacing (the live head leads the samples)', headGap >= 0 && headGap < SEG_SPACING)
}

// 12. the swallow: eating scores at once, the body grows when the bulge reaches the tail
{
  const w = makeWorld(3, 0)
  const p = player(w)!
  p.x = 0; p.y = 0; p.angle = 0; steer(w, 0); p.stasisT = 600 // no metabolism noise
  w.food = [{ x: 4, y: 0, kind: 'seed', element: 'storm' }]
  const g0 = p.grown, len0 = segCount(p.grown)
  tick(w, 0.016)
  ok('seed: mass lands at once', p.mass === START_MASS + SEED_MASS)
  ok('seed: the body has NOT grown yet — a bulge is queued at the head', p.grown === g0 && p.swallows.length === 2 && p.swallows[0] < 10)
  ok('length reads grown, not mass', segCount(p.grown) === len0)
  const bodyLen = segCount(p.grown) * SEG_SPACING
  const need = Math.ceil(bodyLen / SWALLOW_SPEED / 0.016) + 2
  for (let i = 0; i < need; i++) tick(w, 0.016)
  ok('the bulge reaches the tail and grown catches mass', p.grown === p.mass && p.swallows.length === 0)
  ok('the body is longer now', segCount(p.grown) > len0)
  // shrinking is immediate: grown never sits above mass
  p.stasisT = 0; p.mass = 60; p.grown = 60
  tick(w, 1)
  ok('starving: grown tracks mass down at once', p.grown === p.mass && p.mass < 60)
}

// 13. boost economy: a tank lasts BOOST_MAX/BOOST_DRAIN, cruising trickles it back
{
  const w = makeWorld(1, 0)
  const p = player(w)!
  w.food = []; p.mass = 40; p.grown = 40; p.boost = BOOST_MAX; p.stasisT = 600
  setBoost(w, true)
  let t = 0
  while (p.boost > 0 && t < 30) { tick(w, 0.05); t += 0.05 }
  ok('a full tank lasts ~' + (BOOST_MAX / BOOST_DRAIN).toFixed(1) + 's (measured ' + t.toFixed(2) + ')', Math.abs(t - BOOST_MAX / BOOST_DRAIN) < 0.11)
  ok('that is at least 4s of boost (the ring is 6400 across)', t >= 4)
  setBoost(w, false)
  tick(w, 1)
  ok('cruising regains charge', p.boost > 0 && Math.abs(p.boost - BOOST_REGEN) < 1e-6)
  ok('a mote refills more than a quarter tank', MOTE_CHARGE >= BOOST_MAX / 4)
}

// 14. the fallen linger FALL_TIME for the dissolve, then go
{
  const w = makeWorld(1, 1)
  const p = player(w)!
  const ai = w.wyrms.find((x) => !x.isPlayer)!
  p.x = 0; p.y = 0; w.food = []; p.stasisT = 600
  ai.x = ARENA_R0 + 60; ai.y = 0 // a rival over the void edge
  tick(w, 0.01)
  ok('a rival death leaves one fallen body with its trail', w.fallen.length === 1 && w.fallen[0].trail.length >= 2 && ai.alive === false && p.alive)
  for (let i = 0; i < 12; i++) tick(w, 0.1)
  ok('the fallen body is culled after FALL_TIME (' + FALL_TIME + 's)', w.fallen.length === 0)
}

// 15. an empty tank does not flicker: holding boost at 0 charge stays at cruise (the regen trickle
// must not re-arm the surge every other frame), and a surge that started runs down to empty
{
  const w = makeWorld(1, 0)
  const p = player(w)!
  w.food = []; p.mass = 40; p.grown = 40; p.stasisT = 600; p.x = 0; p.y = 0; p.angle = 0; steer(w, 0)
  p.boost = 0; setBoost(w, true)
  let surged = 0
  for (let i = 0; i < 90; i++) { tick(w, 0.016); if (p.surging) surged++ }
  ok('held boost on an empty tank: never surges while the trickle is under BOOST_MIN_START', surged === 0 && p.boost > 0 && p.boost < BOOST_MIN_START)
  p.boost = BOOST_MIN_START
  tick(w, 0.016)
  ok('at BOOST_MIN_START the surge starts', p.surging)
  tick(w, 0.016)
  ok('…and keeps going below the start threshold (hysteresis)', p.surging && p.boost < BOOST_MIN_START)
}

// M427: the slither wave must not snap when the body grows. The render's wavelength is 9 body radii; a swallow
// landing at the tail grows the radius a hair, and the old phase k*dist (dist in the thousands) jumped by radians.
{
  const w = makeWorld(11, 0)
  const p = player(w)!
  p.x = 0; p.y = 0; p.angle = 0; p.dist = 6000; steer(w, 0); w.food = []
  for (let i = 1; i < 120; i++) w.food.push({ x: i * 9, y: 0, kind: 'dross' }) // a line of dross straight ahead
  const lam = (g: number) => Math.max(48, 9 * _bodyRadius(g))
  const wrap = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))
  let minG = p.grown
  let ph = (p.dist * 2 * Math.PI) / lam(p.grown), last = p.dist, maxNew = 0, maxOld = 0, grew = 0
  let oldPrev = (p.dist * 2 * Math.PI) / lam(p.grown)
  for (let f = 0; f < 600; f++) {
    const g0 = p.grown
    tick(w, 1 / 60)
    if (p.grown > g0) grew++
    minG = Math.min(minG, p.grown)
    const nph = advanceWave(ph, p.dist - last, lam(p.grown)); maxNew = Math.max(maxNew, wrap(nph - ph)); ph = nph; last = p.dist
    const old = (p.dist * 2 * Math.PI) / lam(p.grown); maxOld = Math.max(maxOld, wrap(old - oldPrev)); oldPrev = old
  }
  ok(`growth happened while eating (${grew} growth steps)`, grew >= 5)
  const bound = (2 * Math.PI * (96 / 60)) / lam(minG) + 1e-6 // one frame's travel at cruise, in the shortest wavelength seen
  ok(`the carried wave phase only advances by the distance moved (max ${maxNew.toFixed(3)} <= ${bound.toFixed(3)} rad/frame)`, maxNew <= bound)
  ok(`the old k*dist phase did snap on growth (max ${maxOld.toFixed(2)} rad/frame)`, maxOld > 1)
}

// M427 s2: the turn eases in and out (was bang-bang: full rate, then a dead stop)
{
  const wrapD = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  const run = (from: number, to: number, vel0: number, secs: number, dt = 1 / 60) => {
    let a = from, v = vel0, maxDv = 0, maxOver = 0, signFlips = 0, lastSign = Math.sign(vel0), settled = -1
    const rates: { d: number; v: number }[] = []
    for (let i = 0; i < secs / dt; i++) {
      const r = easeTurn(a, v, to, dt)
      const d = wrapD(to - r.angle)
      if (Math.abs(r.vel) > 0.05 && Math.sign(r.vel) !== lastSign) { if (lastSign !== 0) signFlips++; lastSign = Math.sign(r.vel) }
      // overshoot = the heading crossed to the far side of the target
      if (Math.sign(d) !== Math.sign(wrapD(to - from)) && Math.abs(d) > 1e-9) maxOver = Math.max(maxOver, Math.abs(d))
      maxDv = Math.max(maxDv, Math.abs(r.vel - v))
      rates.push({ d: Math.abs(d), v: Math.abs(r.vel) })
      a = r.angle; v = r.vel
      if (settled < 0 && Math.abs(d) < 0.05) settled = (i + 1) * dt // within 3 deg
    }
    return { maxDv, maxOver, signFlips, settled, rates }
  }
  const dt = 1 / 60
  const q = run(0, Math.PI / 2, 0, 2)
  ok(`a 90 deg turn from rest eases in: turn rate never jumps more than TURN_ACCEL*dt a frame (max ${q.maxDv.toFixed(3)})`, q.maxDv <= TURN_ACCEL * dt + 1e-9)
  ok(`a 90 deg turn lands within 3 deg in ${q.settled.toFixed(2)} s (bang-bang took 0.46 s; < 0.75 s)`, q.settled > 0 && q.settled < 0.75)
  ok(`a 90 deg turn does not overshoot (${q.maxOver.toFixed(4)} rad)`, q.maxOver < 0.01)
  const close = q.rates.filter((r) => r.d < 0.1 && r.d > 0.01)
  ok(`it eases OUT: in the last 0.1 rad the turn rate is under 0.6 of top (${Math.max(...close.map((r) => r.v)).toFixed(2)} rad/s)`, close.length > 0 && close.every((r) => r.v < 0.6 * TURN_RATE))
  ok('it still reaches the top turn rate mid-turn', Math.max(...q.rates.map((r) => r.v)) > 0.95 * TURN_RATE)
  // WASD: heading 0 held, then a diagonal key (a 45 deg step) — the turn blends in from the current rate
  const k = run(0, Math.PI / 4, 0, 1.5)
  ok(`a WASD 45 deg step blends (max dv ${k.maxDv.toFixed(3)} per frame, no overshoot ${k.maxOver.toFixed(4)})`, k.maxDv <= TURN_ACCEL * dt + 1e-9 && k.maxOver < 0.01)
  // mid-turn the target flips back (A then D): the rate decelerates through zero instead of snapping
  const r1 = run(0, Math.PI / 2, 0, 0.3)
  let a = 0, v = 0
  for (let i = 0; i < 0.3 / dt; i++) { const r = easeTurn(a, v, Math.PI / 2, dt); a = r.angle; v = r.vel }
  let maxDv = 0
  for (let i = 0; i < 60; i++) { const r = easeTurn(a, v, -Math.PI / 2, dt); maxDv = Math.max(maxDv, Math.abs(r.vel - v)); a = r.angle; v = r.vel }
  ok(`a reversed key mid-turn decelerates, never snaps (max dv ${maxDv.toFixed(3)})`, maxDv <= TURN_ACCEL * dt + 1e-9 && r1.maxDv <= TURN_ACCEL * dt + 1e-9)
  // a 180 deg U-turn while already turning left keeps turning left (no flip-flop at +-pi)
  const u = run(0, Math.PI, 1.0, 2)
  ok(`a U-turn already turning keeps its direction (${u.signFlips} sign flips)`, u.signFlips === 0)
  ok(`a U-turn settles (${u.settled.toFixed(2)} s)`, u.settled > 0 && u.settled < 1.3)
  // the sim uses it: the player worm turns gradually after a steer
  const w = makeWorld(2, 0)
  const p = player(w)!
  p.angle = 0; p.angVel = 0; steer(w, Math.PI / 2)
  tick(w, dt)
  ok(`tick eases the player's turn (first frame ${p.angle.toFixed(4)} rad <= ${(TURN_ACCEL * dt * dt).toFixed(4)})`, p.angle > 0 && p.angle <= TURN_ACCEL * dt * dt + 1e-9)
}

// 20. M427 s4: the SCORE is the peak length, not the length at death
{
  const w = makeWorld(31, 0)
  const p = player(w)!
  p.x = 0; p.y = 0; w.food = []
  p.mass = p.grown = 80
  tick(w, 0.016)
  p.mass = p.grown = 30; w.food = []
  tick(w, 0.016)
  ok('score = peak after a shrink (80, not 30)', score(w) === 80 && length(w) === 30)
  p.x = w.radius + 40; p.y = 0
  tick(w, 0.016)
  ok('after death the score still reads the peak', w.state === 'over' && score(w) === 80)
}

// 21. M427 s4: the burn is gated by hunger: fed < hungry < surging (Alex: "swimming against the current")
{
  const m = 120
  const fed = metabRate(m, 0, false), hungry = metabRate(m, METAB_GRACE + 1, false), surge = metabRate(m, 0, true)
  ok('a fed worm burns well under a hungry one', fed > 0 && fed <= hungry * 0.3)
  ok('a surge burns more than idling', surge > hungry)
  // in the sim: a worm fed one dross a second holds; the same worm idling (no food) bleeds
  const run = (feed: boolean) => {
    const w = makeWorld(5, 0); const p = player(w)!
    p.x = 0; p.y = 0; p.angle = 0; steer(w, 0); p.mass = p.grown = 100
    for (let i = 0; i < 60 * 60; i++) {
      w.food = []
      if (feed && i % 60 === 0) w.food.push({ x: p.x + Math.cos(p.angle) * 4, y: p.y + Math.sin(p.angle) * 4, kind: 'dross' })
      if (Math.hypot(p.x, p.y) > 1500) { p.x = 0; p.y = 0 }
      tick(w, 1 / 60)
    }
    return p.mass
  }
  const held = run(true), idled = run(false)
  ok(`fed 1 dross/s for 60 s holds its size (100 -> ${held.toFixed(1)})`, held >= 100)
  ok(`idling 60 s bleeds (100 -> ${idled.toFixed(1)})`, idled < 80)
  // boosting bleeds faster than cruising
  const burn = (boost: boolean) => {
    const w = makeWorld(6, 0); const p = player(w)!
    p.x = 0; p.y = 0; p.mass = p.grown = 100; p.hunger = 0
    setBoost(w, boost)
    for (let i = 0; i < 60; i++) { w.food = []; p.hunger = 0; p.boost = BOOST_MAX; tick(w, 1 / 60) }
    return 100 - p.mass
  }
  ok('a fed surge burns more than fed cruising', burn(true) > burn(false) * 3)
}

// 22. M427 s4 AFK: a serpentine loop that turns slowly (stays local) and heads home near the void
{
  const w = makeWorld(9, 0); const p = player(w)!
  p.x = 0; p.y = 0; p.angle = 0; p.target = 0
  let maxD = 0, t = 0
  for (let i = 0; i < 60 * 60; i++) { w.food = []; steer(w, afkHeading(t, 0, p.x, p.y, w.radius)); tick(w, 1 / 60); t += 1 / 60; maxD = Math.max(maxD, Math.hypot(p.x, p.y)) }
  ok(`AFK loop stays local over 60 s (max ${maxD.toFixed(0)} u from start, < 900)`, maxD < 900 && w.state === 'playing')
  const h0 = afkHeading(0, 0, 0, 0, 3000), h1 = afkHeading(AFK_PERIOD, 0, 0, 0, 3000)
  ok('AFK heading: one wiggle later the loop has turned AFK_LOOP x period', Math.abs((h1 - h0) - AFK_LOOP * AFK_PERIOD) < 1e-9)
  ok('AFK heading wiggles inside a period', Math.abs(afkHeading(AFK_PERIOD / 4, 0, 0, 0, 3000) - AFK_LOOP * AFK_PERIOD / 4) > 0.5)
  const hx = 3000 - AFK_EDGE + 10
  ok('AFK near the void heads for the centre', Math.abs(Math.cos(afkHeading(1, 0, hx, 0, 3000)) + 1) < 1e-9)
}

// 23. M427 s4 zoom: clamped, eased (in-between frames), client-only (view = growth zoom x user)
{
  let t = 1
  for (let i = 0; i < 40; i++) t = zoomTarget(t, -100)
  ok('zoom in clamps at ZOOM_MAX', t === ZOOM_MAX)
  for (let i = 0; i < 40; i++) t = zoomTarget(t, 100)
  ok('zoom out clamps at ZOOM_MIN', t === ZOOM_MIN)
  ok('one notch moves the target', zoomTarget(1, 100) < 1 && zoomTarget(1, -100) > 1)
  let z = 1, mids = 0, mono = true, prev = 1
  for (let i = 0; i < 60; i++) { z = easeZoom(z, 1.5, 1 / 60); if (z > 1.02 && z < 1.48) mids++; if (z < prev) mono = false; prev = z }
  ok(`zoom eases (${mids} in-between frames, monotonic, lands)`, mids >= 6 && mono && Math.abs(z - 1.5) < 0.01)
  ok('a single frame never jumps the whole gap', easeZoom(1, 1.5, 1 / 60) < 1.15)
  ok('view zoom = growth zoom x user zoom', Math.abs(viewZoom(60, 1.3) - zoomFor(60) * 1.3) < 1e-12)
}

// ── M427 s5: skin unlocks by peak length + the daily streak ──────────────────────────────────────────────────
{
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, m } }
  const s = mem()
  ok('fresh: only the default is open', P.unlockedSkins(P.loadTop(s)).join() === 'default')
  ok('tiers are 1000 / 2000 / 3000, one skin each', P.SKIN_TIERS.map((t) => t.need).join() === '0,1000,2000,3000' && new Set(P.SKIN_TIERS.map((t) => t.id)).size === 4)
  ok('every tier names a real skin', P.SKIN_TIERS.every((t) => t.id in SKINS_))
  let r = P.recordPeak(s, 999)
  ok('peak 999 opens nothing', r.opened.length === 0 && r.top === 999)
  r = P.recordPeak(s, 1000)
  ok('peak 1000 opens tier 1 exactly', r.opened.join() === 'banded' && P.isUnlocked('banded', P.loadTop(s)) && !P.isUnlocked('speckled', P.loadTop(s)))
  r = P.recordPeak(s, 400)
  ok('a lower peak never re-locks or re-announces', r.top === 1000 && r.opened.length === 0)
  r = P.recordPeak(s, 3200)
  ok('one run past 3000 opens both remaining tiers', r.opened.join() === 'speckled,ringed')
  const old = mem(); old.setItem('voranyx.best', '2100')
  ok('an old save\'s best counts toward unlocks', P.unlockedSkins(P.loadTop(old)).join() === 'default,banded,speckled')
  const k = mem()
  ok('a locked skin cannot be picked', !P.saveSkin(k, 'banded') && P.loadSkin(k) === 'default')
  P.recordPeak(k, 1500)
  ok('an unlocked skin is picked and persists', P.saveSkin(k, 'banded') && P.loadSkin(k) === 'banded')
  k.setItem('voranyx.skin', 'ringed')
  ok('a stored pick that is still locked falls back to default', P.loadSkin(k) === 'default')
  // streak: local calendar days
  ok('dayGap counts calendar days (across a month end)', P.dayGap('2026-11-30', '2026-12-01') === 1 && P.dayGap('2026-12-03', '2026-12-05') === 2)
  ok('dayGap is DST-safe (US spring-forward)', P.dayGap('2026-03-07', '2026-03-08') === 1 && P.dayGap('2026-03-08', '2026-03-09') === 1)
  const st = mem()
  ok('no runs: streak 0', P.loadStreak(st, '2026-12-05') === 0)
  ok('first run: streak 1', P.recordRunDay(st, '2026-12-05') === 1)
  ok('a second run the same day keeps 1', P.recordRunDay(st, '2026-12-05') === 1)
  ok('a run the next day: 2', P.recordRunDay(st, '2026-12-06') === 2 && P.loadStreak(st, '2026-12-06') === 2)
  ok('the streak still shows the morning after (not yet played)', P.loadStreak(st, '2026-12-07') === 2)
  ok('a missed day reads 0 before playing', P.loadStreak(st, '2026-12-08') === 0)
  ok('and the next run restarts at 1', P.recordRunDay(st, '2026-12-08') === 1)
  const y = mem(); y.setItem('voranyx.streak', JSON.stringify({ last: '2026-12-04', n: 1 }))
  ok('seeded yesterday-run -> 2', P.recordRunDay(y, '2026-12-05') === 2)
  const y2 = mem(); y2.setItem('voranyx.streak', JSON.stringify({ last: '2026-12-03', n: 4 }))
  ok('seeded 2-days-ago -> 1', P.recordRunDay(y2, '2026-12-05') === 1)
  const bad = mem(); bad.setItem('voranyx.streak', '{oops')
  ok('a garbled streak reads 0 and restarts at 1', P.loadStreak(bad, '2026-12-05') === 0 && P.recordRunDay(bad, '2026-12-05') === 1)
  ok('localDay is the LOCAL date', P.localDay(new Date(2026, 0, 2, 23, 30)) === '2026-01-02')
}

console.log(`\nVORANYX sim: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
