// M229 s2: idle life at a post (step within r, glance, shift, always home; a talk freezes it). Run: npx tsx src/app/shimmer/open/shared/npc-idle.test.ts
import { idleInit, idleStep, idleMode, IDLE_NEAR, IDLE_WALK, IDLE_OPEN, IDLE_COUNTER, IDLE_SEATED, type IdleSpec, type IdleState, type IdleMode } from './npc-idle'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const DT = 1 / 30
const run = (s: IdleState, spec: IdleSpec, secs: number, mode: IdleMode = 'free', dt = DT) => {
  let maxR = 0, maxMove = 0, steps = 0, turned = 0, wasMoving = false, maxYawStep = 0
  for (let t = 0; t < secs; t += dt) {
    const n = idleStep(s, dt, spec, mode)
    maxR = Math.max(maxR, Math.hypot(n.x, n.z)); maxMove = Math.max(maxMove, Math.hypot(n.x - s.x, n.z - s.z))
    maxYawStep = Math.max(maxYawStep, Math.abs(n.yaw - s.yaw) + Math.abs(n.glance - s.glance))
    if (n.moving && !wasMoving) steps++
    wasMoving = n.moving
    if (Math.abs(n.yaw) > 0.17 || Math.abs(n.glance) > 0.17) turned++
    s = n
  }
  return { s, maxR, maxMove, steps, turned, maxYawStep }
}

// 1. free at an open post for a minute: it steps more than once, turns/glances, never leaves r, never jumps
{
  const r = run(idleInit(1.7), IDLE_OPEN, 60)
  ok(r.steps >= 3, `steps at least 3 times a minute (${r.steps})`)
  ok(r.turned > 0, 'turns or glances')
  ok(r.maxR <= IDLE_OPEN.r + 1e-6, `stays within r (${r.maxR.toFixed(3)} <= ${IDLE_OPEN.r})`)
  ok(r.maxMove <= IDLE_WALK * DT + 1e-6, `never jumps: at most a walking pace per frame (${r.maxMove.toFixed(4)})`)
  ok(r.maxYawStep < 0.25, `turns ease, never snap (${r.maxYawStep.toFixed(3)} rad a frame)`)
}
// 2. any 20 s window has life in it (the done-check samples ~20 s): for many seeds, something moved or turned
{
  let dull = 0
  for (let k = 0; k < 40; k++) { const r = run(idleInit(k * 1.3 + 0.2), IDLE_OPEN, 20); if (r.steps === 0 && r.turned === 0) dull++ }
  ok(dull === 0, `every seed shows life within 20 s (${dull} of 40 stood still)`)
}
// 3. seeded: two figures side by side do not move as one
{
  let a = idleInit(0), b = idleInit(1.7), same = 0, n = 0
  for (let t = 0; t < 30; t += DT) { a = idleStep(a, DT, IDLE_OPEN, 'free'); b = idleStep(b, DT, IDLE_OPEN, 'free'); n++; if (Math.abs(a.x - b.x) < 1e-3 && Math.abs(a.z - b.z) < 1e-3 && Math.abs(a.glance - b.glance) < 1e-3) same++ }
  ok(same < n * 0.5, `two seeds differ most of the time (${same}/${n} frames identical)`)
  const c = run(idleInit(0), IDLE_OPEN, 30).s, d = run(idleInit(0), IDLE_OPEN, 30).s
  ok(c.x === d.x && c.z === d.z && c.yaw === d.yaw, 'the same seed plays the same life (deterministic)')
}
// 4. behind a counter: side steps only (z stays 0); seated: never steps but still glances
{
  const r = run(idleInit(3.3), IDLE_COUNTER, 60)
  let zmax = 0, s = idleInit(3.3); for (let t = 0; t < 60; t += DT) { s = idleStep(s, DT, IDLE_COUNTER, 'free'); zmax = Math.max(zmax, Math.abs(s.z)) }
  ok(zmax < 1e-6, `a counter post never steps forward or back (|z| max ${zmax})`)
  ok(r.steps >= 2 && r.maxR <= IDLE_COUNTER.r + 1e-6, `a counter post side-steps within r (${r.steps} steps, ${r.maxR.toFixed(2)} m)`)
  const q = run(idleInit(2.2), IDLE_SEATED, 60)
  ok(q.maxR === 0 && q.steps === 0, 'seated never steps')
  ok(q.turned > 0, 'seated still glances / turns')
}
// 5. open posts never step back into what they stand against (z >= -0.2 r)
{
  let zmin = 0
  for (let k = 0; k < 20; k++) { let s = idleInit(k); for (let t = 0; t < 40; t += DT) { s = idleStep(s, DT, IDLE_OPEN, 'free'); zmin = Math.min(zmin, s.z) } }
  ok(zmin >= -0.2 * IDLE_OPEN.r - 1e-6, `never more than 0.2 r behind the post (${zmin.toFixed(3)})`)
}
// 6. the keeper comes near: home to the post, every turn out, standing (and it gets there at walking pace)
{
  let s = idleInit(5); for (let k = 0; k < 2000 && Math.hypot(s.x, s.z) < 0.5; k++) s = idleStep(s, DT, IDLE_OPEN, 'free')
  ok(Math.hypot(s.x, s.z) >= 0.5, 'set-up: wandered 0.5 m+ off the post')
  const h = run(s, IDLE_OPEN, IDLE_OPEN.r / IDLE_WALK + 1.5, 'home').s
  ok(h.x === 0 && h.z === 0 && !h.moving, `home: back on the post, standing (${h.x.toFixed(3)}, ${h.z.toFixed(3)})`)
  ok(Math.abs(h.yaw) < 0.02 && Math.abs(h.glance) < 0.02 && Math.abs(h.lean) < 0.01, `home: facing the post's way, no glance, no lean (yaw ${h.yaw.toFixed(3)} glance ${h.glance.toFixed(3)})`)
}
// 7. the talk is ours: it stands STILL where it is (no step), the idle turn and glance clear within a second
{
  let s = idleInit(9); for (let k = 0; k < 3000 && !(s.moving && Math.hypot(s.x, s.z) > 0.2); k++) s = idleStep(s, DT, IDLE_OPEN, 'free')
  ok(s.moving, 'set-up: caught mid-step')
  const at = { x: s.x, z: s.z }, r = run(s, IDLE_OPEN, 1, 'talk')
  ok(r.s.x === at.x && r.s.z === at.z && !r.s.moving, 'in a talk it stops dead and stands (no step home, no step on)')
  ok(Math.abs(r.s.yaw) < 0.02 && Math.abs(r.s.glance) < 0.02, `in a talk the idle turn + glance clear in 1 s (yaw ${r.s.yaw.toFixed(3)} glance ${r.s.glance.toFixed(3)})`)
  const z = run(r.s, IDLE_OPEN, 10, 'talk').s
  ok(z.x === at.x && z.z === at.z && z.yaw === 0 && z.glance === 0, 'a long talk: still standing, still')
}
// 8. the mode: a talk beats near beats free
{
  ok(idleMode(true, 1, 1) === 'talk', 'talk wins')
  ok(idleMode(false, IDLE_NEAR - 0.1, 10) === 'home' && idleMode(false, 10, IDLE_NEAR - 0.1) === 'home', 'near the figure or its post: home')
  ok(idleMode(false, IDLE_NEAR + 0.1, IDLE_NEAR + 0.1) === 'free', 'far: free')
}
// 9. a long frame never snaps (dt capped like s1)
{
  const s = idleStep(idleInit(4), 5, IDLE_OPEN, 'home'), t = idleStep({ ...idleInit(4), x: 0.8, tx: 0.8 }, 5, IDLE_OPEN, 'home')
  ok(Math.hypot(s.x, s.z) <= IDLE_WALK * 0.1 + 1e-9 && Math.abs(0.8 - t.x) <= IDLE_WALK * 0.1 + 1e-9, 'a 5 s frame moves at most 0.1 s of walking')
}

console.log(`${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  ✗ ' + f)
process.exit(fails.length ? 1 : 0)
