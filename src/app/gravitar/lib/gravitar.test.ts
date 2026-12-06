// GRAVITAR sim tests — npx tsx src/app/gravitar/lib/gravitar.test.ts
import {
  makeWorld, tick, gravityAt, predict, shieldCost, ARENA_R, FUEL_MAX, TARGET_CORES, SHIP_R,
  START_GRACE, SHIELD_RECHARGE, HIT_IFRAMES,
  type World,
} from './gravitar'

let pass = 0, fail = 0
const ok = (n: string, c: boolean) => { c ? (pass++, console.log(`  ✓ ${n}`)) : (fail++, console.log(`  ✗ ${n}`)) }
const NO = { rotate: 0, thrust: false }
const hyp = (x: number, y: number) => Math.sqrt(x * x + y * y)

// 1. setup
{
  const w = makeWorld(1)
  ok('three gravity wells', w.bodies.length === 3)
  ok('cores stocked to target', w.cores.length === TARGET_CORES)
  ok('ship starts alive, fuelled', w.ship.alive && w.ship.fuel === FUEL_MAX && !w.over)
}

// 2. gravity pulls the ship toward a body
{
  const w = makeWorld(1)
  const s = w.ship
  s.x = 0; s.y = -200; s.vx = 0; s.vy = 0 // above the central body at origin
  tick(w, 1 / 60, NO)
  ok('gravity accelerates toward the world (downward, +y)', s.vy > 0)
  // (no "zero sideways drift" check — the two companion worlds pull laterally too; that's the point)
}

// 3. thrust accelerates along the heading + burns fuel
{
  const w = makeWorld(2)
  const s = w.ship
  s.x = 0; s.y = -400; s.vx = 0; s.vy = 0; s.angle = -Math.PI / 2 // pointing "up", away from centre
  const f0 = s.fuel
  tick(w, 1 / 60, { rotate: 0, thrust: true })
  ok('thrust pushes along heading (up, -y beats gravity for one tick)', s.vy < 0)
  ok('thrust drains fuel', s.fuel < f0)
}

// 4. no thrust without fuel
{
  const w = makeWorld(2)
  const s = w.ship
  s.x = 0; s.y = -400; s.vx = 0; s.vy = 0; s.angle = -Math.PI / 2; s.fuel = 0
  tick(w, 1 / 60, { rotate: 0, thrust: true })
  ok('empty tank: only gravity acts (falls toward centre, +y)', s.vy > 0)
}

// 5. collecting a core scores + refuels + restocks
{
  const w = makeWorld(3)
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
  const w = makeWorld(4)
  w.t = START_GRACE + 1; w.shield = false
  const b = w.bodies[0]
  w.ship.x = b.x; w.ship.y = b.y // dead centre of the world
  const ev = tick(w, 1 / 60, NO)
  ok('crash kills', w.over && !w.ship.alive && ev.crashed)
}

// 7. the void-wall turns you back (a soft reflective bound, not death)
{
  const w = makeWorld(5)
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
  const w = makeWorld(6)
  const near = gravityAt(w, 0, -90) // just outside the central r=64 body
  const far = gravityAt(w, 0, -400)
  ok('gravity falls off with distance', hyp(near.ax, near.ay) > hyp(far.ax, far.ay))
}

// 10. a tangential pass curves but doesn't instantly crash or escape (orbits are possible)
{
  const w = makeWorld(7)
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
  const w = makeWorld(8)
  const b = w.bodies[0]
  w.ship.x = b.x; w.ship.y = b.y - (b.r + SHIP_R - 2); w.ship.vx = 0; w.ship.vy = 40 // grazing, falling in
  const ev = tick(w, 1 / 60, NO)
  ok('grace: the first touch bounces, run lives', !w.over && w.ship.alive && ev.shielded && !ev.crashed)
  ok('grace: the shield is not spent', w.shield)
  ok('grace: pushed outside the surface, moving outward', hyp(w.ship.x - b.x, w.ship.y - b.y) >= b.r + SHIP_R && w.ship.vy < 0)
}

// 13. M465 shield: after the grace one touch spends the shield, the next touch (after the i-frames) ends the run
{
  const w = makeWorld(9)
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
  const w = makeWorld(10)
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
  const w = makeWorld(8, 0, { shield: false })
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
    for (let s = 1; s <= 40; s++) { const w = makeWorld(s * mul, 0, { shield }); let t = 0; while (!w.over && t < 300) { tick(w, dt, bot(w)); t += dt } secs.push(t); scores.push(w.score) }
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
  const w = makeWorld(11)
  const s = w.ship
  s.x = 0; s.y = -110; s.vx = 0; s.vy = 0
  const p = predict(w, 2)
  ok('predict: a dead-stop above the central world falls into it (hit 0)', p.hit === 0 && p.pts.length > 3)
  ok('predict: the path moves toward it (+y)', p.pts[p.pts.length - 1].y > -110)
  ok('predict does not move the ship', s.x === 0 && s.y === -110 && s.vy === 0)
  const w2 = makeWorld(11)
  w2.ship.x = 0; w2.ship.y = -160; w2.ship.vx = 130; w2.ship.vy = 0 // the bound pass from test 10
  const p2 = predict(w2, 2)
  ok('predict: a bound tangential pass is clear for 2 s (no hit, ~60 points)', p2.hit === -1 && p2.pts.length >= 55)
}

console.log(`\nGRAVITAR sim: ${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
