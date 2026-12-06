// GRAVITAR sim tests — npx tsx src/app/gravitar/lib/gravitar.test.ts
import {
  makeWorld, tick, gravityAt, predict, shieldCost, ARENA_R, FUEL_MAX, TARGET_CORES, SHIP_R,
  START_GRACE, SHIELD_RECHARGE, HIT_IFRAMES,
  LAYOUTS, RAMP_EVERY, RAMP_MAX, RAMP_PLAN, WELL_FADE, START_IDLE_SAFE, START_CLEAR, CORE_MIN_R, coastClear,
  mapPrint, type World, type WorldOpts,
} from './gravitar'
import { dailySeed } from '@/lib/arcade/daily'

let pass = 0, fail = 0
const ok = (n: string, c: boolean) => { c ? (pass++, console.log(`  ✓ ${n}`)) : (fail++, console.log(`  ✗ ${n}`)) }
const NO = { rotate: 0, thrust: false }
const FIX = { seeded: false, ramp: false } // the fixed pre-s3 trio, flat: geometry tests + the s2 gate run on it
const hyp = (x: number, y: number) => Math.sqrt(x * x + y * y)

// 1. setup
{
  const w = makeWorld(1, 0, FIX)
  ok('three gravity wells', w.bodies.length === 3)
  ok('cores stocked to target', w.cores.length === TARGET_CORES)
  ok('ship starts alive, fuelled', w.ship.alive && w.ship.fuel === FUEL_MAX && !w.over)
}

// 2. gravity pulls the ship toward a body
{
  const w = makeWorld(1, 0, FIX)
  const s = w.ship
  s.x = 0; s.y = -200; s.vx = 0; s.vy = 0 // above the central body at origin
  tick(w, 1 / 60, NO)
  ok('gravity accelerates toward the world (downward, +y)', s.vy > 0)
  // (no "zero sideways drift" check — the two companion worlds pull laterally too; that's the point)
}

// 3. thrust accelerates along the heading + burns fuel
{
  const w = makeWorld(2, 0, FIX)
  const s = w.ship
  s.x = 0; s.y = -400; s.vx = 0; s.vy = 0; s.angle = -Math.PI / 2 // pointing "up", away from centre
  const f0 = s.fuel
  tick(w, 1 / 60, { rotate: 0, thrust: true })
  ok('thrust pushes along heading (up, -y beats gravity for one tick)', s.vy < 0)
  ok('thrust drains fuel', s.fuel < f0)
}

// 4. no thrust without fuel
{
  const w = makeWorld(2, 0, FIX)
  const s = w.ship
  s.x = 0; s.y = -400; s.vx = 0; s.vy = 0; s.angle = -Math.PI / 2; s.fuel = 0
  tick(w, 1 / 60, { rotate: 0, thrust: true })
  ok('empty tank: only gravity acts (falls toward centre, +y)', s.vy > 0)
}

// 5. collecting a core scores + refuels + restocks
{
  const w = makeWorld(3, 0, FIX)
  const s = w.ship
  s.fuel = 20
  const c = w.cores[0]
  s.x = c.x; s.y = c.y; s.vx = 0; s.vy = 0
  const ev = tick(w, 1 / 60, NO)
  ok('core collected', ev.collected === 1 && w.score === 1)
  ok('core refuelled the spark', s.fuel > 20)
  ok('system restocked to target', w.cores.length === TARGET_CORES)
}

// 6. crashing into a world ends the run (M465: once the start grace is over and the shield is spent)
{
  const w = makeWorld(4, 0, FIX)
  w.t = START_GRACE + 1; w.shield = false
  const b = w.bodies[0]
  w.ship.x = b.x; w.ship.y = b.y // dead centre of the world
  const ev = tick(w, 1 / 60, NO)
  ok('crash kills', w.over && !w.ship.alive && ev.crashed)
}

// 7. the void-wall turns you back (a soft reflective bound, not death)
{
  const w = makeWorld(5, 0, FIX)
  w.ship.x = ARENA_R + 50; w.ship.y = 0; w.ship.vx = 60; w.ship.vy = 0 // outside, fleeing further out
  tick(w, 1 / 60, NO)
  ok('the void wall does not kill', !w.over && w.ship.alive)
  ok('it reflects the spark back inside the arena', hyp(w.ship.x, w.ship.y) <= ARENA_R && w.ship.vx < 0)
}

// 8. determinism — same seed, same system
{
  const a = makeWorld(2024), b = makeWorld(2024)
  ok('same seed → same first core', a.cores[0].x === b.cores[0].x && a.cores[0].y === b.cores[0].y)
}

// 9. gravityAt is stronger nearer a body
{
  const w = makeWorld(6, 0, FIX)
  const near = gravityAt(w, 0, -90) // just outside the central r=64 body
  const far = gravityAt(w, 0, -400)
  ok('gravity falls off with distance', hyp(near.ax, near.ay) > hyp(far.ax, far.ay))
}

// 10. a tangential pass curves but doesn't instantly crash or escape (orbits are possible)
{
  const w = makeWorld(7, 0, FIX)
  const s = w.ship
  s.x = 0; s.y = -160; s.vx = 130; s.vy = 0 // sideways past the central world
  let minD = Infinity, maxD = 0
  for (let i = 0; i < 180 && !w.over; i++) { tick(w, 1 / 60, NO); const d = hyp(s.x, s.y); minD = Math.min(minD, d); maxD = Math.max(maxD, d) }
  ok('a tangential pass stays bound for ~3s (a real slingshot arc)', !w.over && minD > w.bodies[0].r + SHIP_R && maxD < ARENA_R)
}

// 11. headless pilots across several systems — a competent controller scores + survives
//     (a GREEDY bot only; a human anticipates gravity far better. This just proves the game is
//     navigable, not instant-death — the real feel-tuning is a hands-on job, by design.)
function pilot(seed: number) {
  const w = makeWorld(seed)
  const s = w.ship
  const dt = 1 / 60
  let steps = 0
  while (!w.over && steps < 60 * 60) {
    let nb = w.bodies[0], nbd = Infinity
    for (const b of w.bodies) { const d = hyp(b.x - s.x, b.y - s.y); if (d < nbd) { nbd = d; nb = b } }
    const speed = hyp(s.vx, s.vy)
    const intoBody = s.vx * (nb.x - s.x) + s.vy * (nb.y - s.y) > 0 // closing on the world
    let want: number, maxDa: number
    if (nbd < nb.r + 95 && intoBody) {            // flee the well we're falling into
      want = Math.atan2(s.y - nb.y, s.x - nb.x); maxDa = 1.4
    } else if (speed > 165) {                      // too fast — brake against velocity
      want = Math.atan2(-s.vy, -s.vx); maxDa = 0.9
    } else {                                       // seek the nearest core
      let bi = 0, bd = Infinity
      for (let i = 0; i < w.cores.length; i++) { const d = hyp(w.cores[i].x - s.x, w.cores[i].y - s.y); if (d < bd) { bd = d; bi = i } }
      const c = w.cores[bi]
      want = Math.atan2(c.y - s.y, c.x - s.x); maxDa = 0.45
    }
    let da = want - s.angle
    while (da > Math.PI) da -= Math.PI * 2
    while (da < -Math.PI) da += Math.PI * 2
    const rotate = Math.abs(da) < 0.06 ? 0 : da > 0 ? 1 : -1
    const thrust = s.fuel > 0 && Math.abs(da) < maxDa
    tick(w, dt, { rotate, thrust })
    steps++
  }
  return { score: w.score, secs: steps / 60 }
}
{
  const runs = [11, 3, 7, 21, 42, 99].map(pilot)
  const total = runs.reduce((a, r) => a + r.score, 0)
  const longest = Math.max(...runs.map((r) => r.secs))
  console.log(`     (pilots: scores ${runs.map((r) => r.score).join(',')} · longest ${longest.toFixed(1)}s)`)
  ok('greedy bots score across systems (navigable, not instakill)', total >= 5)
  ok('a run sustains for a real stretch (no death-spiral)', longest >= 20)
}

// 12. M465 start grace: a world-touch in the first START_GRACE s bounces you off and keeps the shield
{
  const w = makeWorld(8, 0, FIX)
  const b = w.bodies[0]
  w.ship.x = b.x; w.ship.y = b.y - (b.r + SHIP_R - 2); w.ship.vx = 0; w.ship.vy = 40 // grazing, falling in
  const ev = tick(w, 1 / 60, NO)
  ok('grace: the first touch bounces, run lives', !w.over && w.ship.alive && ev.shielded && !ev.crashed)
  ok('grace: the shield is not spent', w.shield)
  ok('grace: pushed outside the surface, moving outward', hyp(w.ship.x - b.x, w.ship.y - b.y) >= b.r + SHIP_R && w.ship.vy < 0)
}

// 13. M465 shield: after the grace one touch spends the shield, the next touch (after the i-frames) ends the run
{
  const w = makeWorld(9, 0, FIX)
  w.t = START_GRACE + 1
  const b = w.bodies[1]
  const graze = () => { w.ship.x = b.x + (b.r + SHIP_R - 2); w.ship.y = b.y; w.ship.vx = -40; w.ship.vy = 0 }
  graze(); let ev = tick(w, 1 / 60, NO)
  ok('shield takes the first hit (no crash)', !w.over && ev.shielded && !w.shield)
  graze(); ev = tick(w, 1 / 60, NO)
  ok('inside the i-frames a second touch is still a bounce', !w.over && ev.shielded)
  for (let i = 0; i < 60 * HIT_IFRAMES + 2; i++) { w.ship.x = 0; w.ship.y = -400; w.ship.vx = 0; w.ship.vy = 0; tick(w, 1 / 60, NO) }
  graze(); ev = tick(w, 1 / 60, NO)
  ok('shield spent + i-frames over: the next touch crashes', w.over && ev.crashed)
}

// 14. M465 recharge: SHIELD_RECHARGE cores relight a spent shield; the next relight costs more
{
  const w = makeWorld(10, 0, FIX)
  w.t = START_GRACE + 1; w.shield = false
  // one core at a time at a fixed open spot (random restocks can sit close together and be taken in one pass)
  const grab = () => { w.cores = [{ x: 0, y: -400 }]; w.ship.x = 0; w.ship.y = -400; w.ship.vx = 0; w.ship.vy = 0; return tick(w, 1 / 60, NO) }
  for (let i = 0; i < SHIELD_RECHARGE - 1; i++) grab()
  ok(`${SHIELD_RECHARGE - 1} cores: still down`, !w.shield)
  const ev = grab()
  ok(`${SHIELD_RECHARGE} cores: the shield relights`, w.shield && ev.recharged)
  ok('the next relight asks for more cores', shieldCost(w) === SHIELD_RECHARGE * 2)
  w.shield = false
  for (let i = 0; i < SHIELD_RECHARGE; i++) grab()
  ok('...so the old count no longer relights it', !w.shield)
}

// 15. shield:false is the pre-M465 one-touch game (the sim baseline): a touch at t=0 ends it
{
  const w = makeWorld(8, 0, { ...FIX, shield: false })
  const b = w.bodies[0]
  w.ship.x = b.x; w.ship.y = b.y - (b.r + SHIP_R - 2)
  tick(w, 1 / 60, NO)
  ok('shield:false = one touch ends the run, even in the first second', w.over)
}

// 16. M465 sim gate: the naive point-and-burn newcomer lives clearly longer, the greedy bot does not balloon
//     (same bots as scripts/m465-gravitar-sim.mts; 40 seeds; before 9 s / 15 early deaths, greedy median 11)
{
  const dt = 1 / 60
  const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
  const naive = (w: World) => { const sh = w.ship, c = w.cores[0]; const want = Math.atan2(c.y - sh.y, c.x - sh.x); const da = Math.atan2(Math.sin(want - sh.angle), Math.cos(want - sh.angle)); return { rotate: Math.abs(da) < 0.1 ? 0 : Math.sign(da), thrust: Math.abs(da) < 0.4 } }
  const greedy = (w: World) => {
    const s = w.ship; let best = w.cores[0], bd = 1e9
    for (const c of w.cores) { const d = Math.hypot(c.x - s.x, c.y - s.y); if (d < bd) { bd = d; best = c } }
    let tx = best.x - s.x, ty = best.y - s.y
    for (const b of w.bodies) { const dx = s.x - b.x, dy = s.y - b.y, d = Math.hypot(dx, dy); if (d < b.r + 90) { tx = dx; ty = dy } }
    const dn = Math.hypot(tx, ty) || 1; const dvx = tx / dn * 150 - s.vx, dvy = ty / dn * 150 - s.vy
    const want = Math.atan2(dvy, dvx); const da = Math.atan2(Math.sin(want - s.angle), Math.cos(want - s.angle))
    return { rotate: Math.abs(da) < 0.08 ? 0 : Math.sign(da), thrust: Math.abs(da) < 0.5 && Math.hypot(dvx, dvy) > 30 }
  }
  const run = (bot: (w: World) => { rotate: number; thrust: boolean }, mul: number, shield: boolean) => {
    const secs: number[] = [], scores: number[] = []
    for (let s = 1; s <= 40; s++) { const w = makeWorld(s * mul, 0, { ...FIX, shield }); let t = 0; while (!w.over && t < 300) { tick(w, dt, bot(w)); t += dt } secs.push(t); scores.push(w.score) }
    return { med: med(secs), early: secs.filter((x) => x <= 4.5).length, score: med(scores) }
  }
  const nb = run(naive, 999, false), na = run(naive, 999, true)
  const gb = run(greedy, 31337, false), ga = run(greedy, 31337, true)
  console.log(`     (naive median ${nb.med.toFixed(1)}s -> ${na.med.toFixed(1)}s, early ${nb.early} -> ${na.early}; greedy median cores ${gb.score} -> ${ga.score})`)
  ok('newcomer median survival at least doubles', na.med >= 2 * nb.med)
  ok('newcomer 3-4 s deaths drop to a handful (<= 4/40)', na.early <= 4)
  // one shield with no recharge at all lands the greedy bot at ~1.4x (15 of 11); recharges may add a little on top, not double it
  ok('greedy bot median score does not balloon (<= 1.6x before)', ga.score <= 1.6 * gb.score)
  ok('greedy bot still gains from the shield (it is real)', ga.score > gb.score)
}

// 17. M465 predictor: the coast path follows gravity and flags the world it would hit
{
  const w = makeWorld(11, 0, FIX)
  const s = w.ship
  s.x = 0; s.y = -110; s.vx = 0; s.vy = 0
  const p = predict(w, 2)
  ok('predict: a dead-stop above the central world falls into it (hit 0)', p.hit === 0 && p.pts.length > 3)
  ok('predict: the path moves toward it (+y)', p.pts[p.pts.length - 1].y > -110)
  ok('predict does not move the ship', s.x === 0 && s.y === -110 && s.vy === 0)
  const w2 = makeWorld(11, 0, FIX)
  w2.ship.x = 0; w2.ship.y = -160; w2.ship.vx = 130; w2.ship.vy = 0 // the bound pass from test 10
  const p2 = predict(w2, 2)
  ok('predict: a bound tangential pass is clear for 2 s (no hit, ~60 points)', p2.hit === -1 && p2.pts.length >= 55)
}

// 18. M465 s3 seeded layouts: every run draws its own system, the same seed always the same one
{
  const key = (w: World) => w.bodies.map((b) => `${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.r)}`).join(';')
  const keys = new Set<string>(), used = new Set<number>()
  for (let s = 1; s <= 200; s++) { const w = makeWorld(s * 7919); keys.add(key(w)); used.add(w.layout) }
  ok('200 seeds give >= 190 different well layouts', keys.size >= 190)
  ok('every layout generator is used', used.size === LAYOUTS.length)
  ok('same seed -> same layout', key(makeWorld(4242)) === key(makeWorld(4242)))
  ok('seeded:false keeps the fixed trio (layout -1)', makeWorld(4242, 0, FIX).layout === -1 && makeWorld(4242, 0, FIX).bodies.length === 3)
}

// 19. M465 s3 safe starts: across 300 seeds the spark starts clear, coasts START_IDLE_SAFE s untouched with
//     no shield and no grace, every world sits inside the arena and every opening core is clear of the worlds
{
  let bad = 0, badIdle = 0, badCore = 0, badArena = 0
  for (let s = 1; s <= 300; s++) {
    const w = makeWorld(s * 104729, 0, { shield: false })
    const sh = w.ship
    if (w.bodies.some((b) => hyp(b.x - sh.x, b.y - sh.y) < b.r + START_CLEAR)) bad++
    if (w.bodies.some((b) => hyp(b.x, b.y) + b.r > ARENA_R - 60)) badArena++
    if (w.cores.some((c) => hyp(c.x, c.y) > ARENA_R || w.bodies.some((b) => hyp(b.x - c.x, b.y - c.y) < b.r + 72))) badCore++
    let t = 0
    while (!w.over && t < START_IDLE_SAFE) { tick(w, 1 / 60, NO); t += 1 / 60 }
    if (w.over) badIdle++
  }
  ok('no start inside (or near) a world\'s kill radius', bad === 0)
  ok(`an idle, unshielded spark survives ${START_IDLE_SAFE} s on all 300 seeds`, badIdle === 0)
  ok('every world inside the arena', badArena === 0)
  ok('every opening core inside the arena and clear of the worlds (reachable)', badCore === 0)
  ok('coastClear: a dead stop above a world is not clear', !coastClear([{ x: 0, y: 0, r: 50, mass: 300 }], { x: 0, y: -120, vx: 0, vy: 0 }, 3))
}

// 20. M465 s3 challenge steps: one every RAMP_EVERY cores, a well drifts in clear of the spark, capped at RAMP_MAX
{
  const grab = (w: World) => { w.cores = [{ x: w.ship.x, y: w.ship.y }]; return tick(w, 1 / 60, NO) }
  const w = makeWorld(31, 0, FIX); w.ramp = true
  const n0 = w.bodies.length
  w.score = RAMP_EVERY - 2; grab(w)
  ok('no step before RAMP_EVERY cores', w.step === 0 && w.bodies.length === n0)
  const ev = grab(w)
  const nb = w.bodies[w.bodies.length - 1]
  ok('step 1 at RAMP_EVERY cores: a new well', ev.stepped && w.step === 1 && w.bodies.length === n0 + 1 && RAMP_PLAN[0] === 'well')
  ok('the new well starts faded (grow < 1) and well clear of the spark', (nb.grow ?? 1) < 0.1 && hyp(nb.x - w.ship.x, nb.y - w.ship.y) >= nb.r + 200)
  ok('no opening core inside the new well', w.cores.every((c) => hyp(c.x - nb.x, c.y - nb.y) >= nb.r + 72))
  const g0 = hyp(w.ship.x - nb.x, w.ship.y - nb.y)
  for (let i = 0; i < 60 * WELL_FADE + 5; i++) { w.ship.x = 0; w.ship.y = -ARENA_R + 30; w.ship.vx = 0; w.ship.vy = 0; w.iframes = 9; tick(w, 1 / 60, NO) }
  ok('it drifts in to full strength over WELL_FADE s', nb.grow === 1 && g0 > 0)
  w.score = 999; grab(w)
  ok('steps cap at RAMP_MAX', w.step === RAMP_MAX && RAMP_PLAN.length === RAMP_MAX)
  ok('the far-cores step pushed the core ring out', RAMP_PLAN.includes('far') ? w.coreMinR > CORE_MIN_R : true)
  ok('fresh cores obey the farther ring', w.cores.every((c) => hyp(c.x, c.y) >= w.coreMinR - 1e-6))
  const f = makeWorld(31, 0, FIX); f.score = 50; grab(f)
  ok('ramp:false never steps (the flat sim baseline)', f.step === 0 && f.bodies.length === 3)
}

// 21. M465 s3 sim gate (scripts/m465-gravitar-sim.mts): s2 = the fixed trio, flat; s3 = seeded + ramp
{
  const dt = 1 / 60
  const naive = (w: World) => { const sh = w.ship, c = w.cores[0]; const want = Math.atan2(c.y - sh.y, c.x - sh.x); const da = Math.atan2(Math.sin(want - sh.angle), Math.cos(want - sh.angle)); return { rotate: Math.abs(da) < 0.1 ? 0 : Math.sign(da), thrust: Math.abs(da) < 0.4 } }
  const greedy = (w: World) => {
    const s = w.ship; let best = w.cores[0], bd = 1e9
    for (const c of w.cores) { const d = Math.hypot(c.x - s.x, c.y - s.y); if (d < bd) { bd = d; best = c } }
    let tx = best.x - s.x, ty = best.y - s.y
    for (const b of w.bodies) { const dx = s.x - b.x, dy = s.y - b.y, d = Math.hypot(dx, dy); if (d < b.r + 90) { tx = dx; ty = dy } }
    const dn = Math.hypot(tx, ty) || 1; const dvx = tx / dn * 150 - s.vx, dvy = ty / dn * 150 - s.vy
    const want = Math.atan2(dvy, dvx); const da = Math.atan2(Math.sin(want - s.angle), Math.cos(want - s.angle))
    return { rotate: Math.abs(da) < 0.08 ? 0 : Math.sign(da), thrust: Math.abs(da) < 0.5 && Math.hypot(dvx, dvy) > 30 }
  }
  const run = (bot: ((w: World) => { rotate: number; thrust: boolean }) | null, mul: number, opts: WorldOpts) => {
    const secs: number[] = [], scores: number[] = []
    for (let s = 1; s <= 40; s++) { const w = makeWorld(s * mul, 0, opts); let t = 0; while (!w.over && t < 300) { tick(w, dt, bot ? bot(w) : NO); t += dt } secs.push(Math.round(t * 10) / 10); scores.push(w.score) }
    return { secs, scores, best: Math.max(...scores) }
  }
  const idle2 = run(null, 7, FIX), idle3 = run(null, 7, {})
  const nv = run(naive, 999, {})
  const g2 = run(greedy, 31337, FIX), g3 = run(greedy, 31337, {})
  const reach = (r: { scores: number[] }, m: number) => r.scores.filter((x) => x >= m).length
  // attrition across the late marks (20 -> 30 cores): how many of the runs alive at 20 are gone by 30
  const late = (r: { scores: number[] }) => 1 - reach(r, 30) / Math.max(1, reach(r, 20))
  console.log(`     (idle deaths s2 ${new Set(idle2.secs).size} distinct -> s3 ${new Set(idle3.secs).size}; newcomer early ${nv.secs.filter((x) => x <= 4).length}/40; greedy best ${g2.best} -> ${g3.best}, 20->30 attrition ${late(g2).toFixed(2)} -> ${late(g3).toFixed(2)})`)
  ok('s2: an idle spark dies at the same second on every seed (the audit finding)', new Set(idle2.secs).size === 1)
  ok('s3: idle deaths spread over >= 20 different times', new Set(idle3.secs).size >= 20)
  ok('s3: newcomer 3-4 s deaths stay <= 2/40', nv.secs.filter((x) => x <= 4).length <= 2)
  ok('s3: greedy best run no longer balloons (<= s2 best)', g3.best <= g2.best)
  ok('s3: the late field bites harder (20->30-core attrition >= 1.5x s2)', late(g3) >= 1.5 * late(g2))
  ok('s3: the opening is no harder for the greedy bot (reaches 10 cores >= s2 - 2)', reach(g3, 10) >= reach(g2, 10) - 2)
}

// 22. M465 s4 Daily: one UTC day = one system for everyone (seed = dailySeed), another day = another system
{
  const day = (iso: string) => dailySeed(new Date(iso))
  ok('daily: two loads on one UTC day build the same field', mapPrint(makeWorld(day('2026-12-06T01:00:00Z'))) === mapPrint(makeWorld(day('2026-12-06T23:30:00Z'))))
  ok('daily: the field also ignores the stored best', mapPrint(makeWorld(day('2026-12-06T05:00:00Z'), 0)) === mapPrint(makeWorld(day('2026-12-06T05:00:00Z'), 99)))
  const prints: string[] = [], layouts = new Set<number>()
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.UTC(2026, 11, 1 + i, 12))
    const w = makeWorld(dailySeed(d)); prints.push(mapPrint(w)); layouts.add(w.layout)
  }
  ok('daily: 30 days build 30 different fields', new Set(prints).size === 30)
  ok('daily: the days use >= 3 of the seeded layouts', layouts.size >= 3)
  ok('daily: the next day is a different field', mapPrint(makeWorld(day('2026-12-06T12:00:00Z'))) !== mapPrint(makeWorld(day('2026-12-07T12:00:00Z'))))
  ok('daily: the fingerprint sees the wells (a moved well changes it)', (() => { const w = makeWorld(day('2026-12-06T12:00:00Z')); const a = mapPrint(w); w.bodies[0].x += 5; return mapPrint(w) !== a })())
}

console.log(`\nGRAVITAR sim: ${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
