// Run: npx tsx src/app/shimmer/open/continent/station-open.test.ts   (BETA M432 the game opening's stepper)
import { freshOpen, stepOpen, OPEN_LINE, readS, MOVE_M, LOOK_RAD, MENU_S, STEP_CAP_M, SETTLE_S, introHeard, walking, walkPathST, alongPath, besideSpawn, type OpenState, type OpenInput } from './station-open'
import { courseAt } from './station-course'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const idle: OpenInput = { dt: 0.1, moved: 0, turn: 0, o: false, home: false }
const run = (s: OpenState, n: number, i: Partial<OpenInput> = {}) => { for (let k = 0; k < n; k++) s = stepOpen(s, { ...idle, ...i }); return s }
const adv = (x: OpenState) => { const st = x.step; for (let k = 0; k < 2000 && x.step === st; k++) x = stepOpen(x, idle); return x }
let s = freshOpen()
ok(s.step === 'open-1', 'starts on open-1')
s = run(s, Math.ceil(SETTLE_S / 0.1) + 1)   // M432 s5: the arrival settles first
s = run(s, Math.ceil(readS(OPEN_LINE['open-1']!.line) / 0.1) + 1)
ok(s.step === 'open-2', `open-1 times out to open-2 (${s.step})`)
s = run(s, 100)
ok(s.step === 'move', 'open-2 -> the move card')
s = run(s, 200)
ok(s.step === 'move', 'the move card waits for walking (standing still never clears it)')
s = run(s, 50, { moved: STEP_CAP_M + 1 })
ok(s.step === 'move', 'a teleport is not a walk')
s = run(s, Math.ceil(MOVE_M / 0.1) + 1, { moved: 0.1 })
ok(s.step === 'move-done', `walking ${MOVE_M} m clears it (${s.step})`)
s = run(s, 100)
ok(s.step === 'look', 'move-done -> the look card')
s = run(s, 200)
ok(s.step === 'look', 'the look card waits for turning')
s = run(s, 10, { turn: 0.05 }); s = run(s, 10, { turn: -0.05 })
ok(s.step === 'look' && s.turned > 0.9, 'turning either way adds up')
s = run(s, Math.ceil((LOOK_RAD - s.turned) / 0.05) + 1, { turn: 0.05 })
ok(s.step === 'look-done', `turning ${LOOK_RAD} rad clears it (${s.step})`)
s = adv(s); ok(s.step === 'harbor', 'look-done -> harbor (s6, 12-09a)')
s = adv(s); ok(s.step === 'glove', 'harbor -> glove')
s = adv(s); ok(s.step === 'hand', 'glove -> hand')
s = adv(s); ok(s.step === 'menu' && OPEN_LINE.menu?.who === 'morel', 'hand -> MOREL + the O card')
ok(stepOpen(s, { ...idle, o: true }).step === 'menu', 'O at once (before the line is up) does not skip it')
s = run(s, 10)
const sO = stepOpen(s, { ...idle, o: true })
ok(sO.step === 'repeater', 'O clears the O card: on to open-repeater (s6)')
s = run(s, Math.ceil(MENU_S / 0.1) + 2)
ok(s.step === 'repeater', 'never pressed: the O card clears on its own (to open-repeater)')
s = adv(s); ok(s.step === 'exit-1', 'repeater -> exit-1')
ok(!introHeard(s), 'intro not heard before she turns')
s = adv(s); ok(s.step === 'exit-2' && !walking(s) && !introHeard(s), 'exit-2 (the clock, par): she has not turned yet (s6)')
s = adv(s); ok(s.step === 'exit-3' && walking(s) && introHeard(s), 'exit-3: she turns, the intro is heard (s6)')
s = adv(s); ok(s.step === 'walk', 'exit-3 -> the walk')
s = run(s, 600); ok(s.step === 'walk', 'the walk waits for home')
s = stepOpen(s, { ...idle, home: true }); ok(s.step === 'done', 'home -> done')
ok(stepOpen(s, idle) === s, 'done stays done')

// the walk: beside the keeper -> the side door -> round the counter's end -> behind it
const pts = walkPathST(10, 0, 6, [0, 2.8])
ok(pts[0][0] > 5 && pts[1][0] < 5 && pts[pts.length - 1][0] === 0 && pts[pts.length - 1][1] === 2.8, `path in through the left wall to her spot ${JSON.stringify(pts)}`)
ok(pts.slice(1, -1).every(([x]) => x > 3), 'the walk passes the counter\'s end, never through it')
const a0 = alongPath([[0, 0], [10, 0], [10, 10]], 5), a1 = alongPath([[0, 0], [10, 0], [10, 10]], 15), a2 = alongPath([[0, 0], [10, 0], [10, 10]], 30)
ok(a0.x === 5 && a0.z === 0 && !a0.end, 'along: first leg'); ok(a1.x === 10 && a1.z === 5 && !a1.end, 'along: second leg'); ok(a2.x === 10 && a2.z === 10 && a2.end, 'along: the end')
const sp = { x: 0, z: 0, yaw: 0 }, b = besideSpawn(sp)   // yaw 0 = facing -z; right = +x
ok(b.x > 0 && b.z < 0, `she stands ahead and to the right (${JSON.stringify(b)})`)
// M521 s3: she stays where the OLD spawn (4 m behind the gate, on the lane) put her: 1.1 m ahead + 1.3 m right of THAT spot
{ const c = courseAt(0, 0, 0, -1), s0 = { x: 0, z: 4, yaw: 0 }   // lane runs -z; the old spawn u=-4 -> (0, +4); yaw 0 = facing -z
  const v = besideSpawn(c.spawn), old = { x: s0.x + 1.3, z: s0.z - 1.1 }
  ok(Math.hypot(v.x - old.x, v.z - old.z) < 1e-9, `Veyra's spot is unmoved by the spawn move (${JSON.stringify(v)} vs ${JSON.stringify(old)})`)
  ok(Math.hypot(c.spawn.x - s0.x, c.spawn.z - s0.z) > 3 && Math.hypot(c.spawn.x, c.spawn.z) > 6.9, `the keeper stands further back (${JSON.stringify(c.spawn)})`) }
ok(Math.abs(Math.atan2(-b.x, -b.z) - b.yaw) < 1e-9, 'she faces the keeper')
console.log(`station-open: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
