// Run: npx tsx src/app/shimmer/open/continent/station-course-s5.test.ts   (BETA M432 s5: the start gate arms after the opening, 3-2-1, game time)
import { freshGate, stepGate, countShown, gameDt, stopsOf, courseAt, startRun, stepRun, COUNT_S, ENTER_M, GAME_DT_CAP, type StartGate, type GateInput } from './station-course'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const base: GateInput = { open: true, talking: false, inGate: true, moved: 0, dt: 0.1 }
const run = (g: StartGate, n: number, i: Partial<GateInput> = {}) => { let go = 0; for (let k = 0; k < n; k++) { const r = stepGate(g, { ...base, ...i }); g = r.g; if (r.go) go++ } return { g, go } }

// F1: standing in the gate while the opening still talks (the M510 run started at Veyra's exit line) never counts
let r = run(freshGate(), 500, { talking: true })
ok(r.go === 0 && r.g.count === null, 'no count while the opening talks, keeper in the gate')
r = run(freshGate(), 3, { talking: true, inGate: false, moved: 0.2 }); r = run(r.g, 30, { talking: true, moved: 0.2 })
ok(r.go === 0 && r.g.count === null, 'walking into the gate while the opening talks (the move card): no count')
r = run(freshGate(), 500, { open: false })
ok(r.go === 0 && r.g.count === null, 'no count while the course is closed')
// the opening ends with the keeper standing in the gate: nothing, until they walk
r = run(freshGate(), 500)
ok(r.go === 0 && r.g.count === null, 'standing still in the gate after the opening: no clock')
r = run(r.g, Math.ceil(ENTER_M / 0.2) + 1, { moved: 0.2 })
ok(r.g.count !== null, `walking ${ENTER_M} m inside the gate starts the count`)
// a teleport inside is not a walk
r = run(freshGate(), 50, { moved: 5 })
ok(r.g.count === null, 'a teleport inside the gate is not a walk')
// walking in from outside
r = run(freshGate(), 5, { inGate: false, moved: 0.1 })
ok(r.g.count === null, 'outside: no count')
r = run(r.g, 1, { inGate: true })
ok(r.g.count === COUNT_S && countShown(r.g) === 3, `walking into the gate: count ${COUNT_S}, shows 3 (${countShown(r.g)})`)
// 3-2-1 then go, at its end, in game seconds
let g = r.g; const shown: number[] = []; let go = -1
for (let k = 0; k < 40; k++) { const q = stepGate(g, { ...base, dt: 0.1 }); g = q.g; if (q.go) { go = k + 1; break } const n = countShown(g); if (n !== null && shown[shown.length - 1] !== n) shown.push(n) }
ok(shown.join() === '3,2,1', `the count shows 3,2,1 (${shown.join()})`)
ok(go === 30, `the clock starts after ${COUNT_S} game s (${go} frames)`)
ok(g.count === null, 'the gate is fresh after go')
// a count is dropped if the course closes or the opening speaks again (a spawned save)
r = run(freshGate(), 1, { inGate: false }); r = run(r.g, 1)
ok(r.g.count !== null, 'counting')
r = run(r.g, 1, { open: false })
ok(r.g.count === null && r.go === 0, 'the course closing drops the count')

// F15: GAME time
ok(gameDt(1 / 60) === 1 / 60, 'a normal frame counts whole')
ok(gameDt(0.5) === GAME_DT_CAP, `a 0.5 s frame (a 2 fps box) counts ${GAME_DT_CAP} s, as far as the walker moved`)
ok(gameDt(NaN) === 0 && gameDt(-1) === 0, 'a bad frame counts 0')
// a slow box walking the course: 30 s of game walk at 2 fps is 150 wall s; the par clock reads ~30, not 150
let t = 0; for (let k = 0; k < 300; k++) t += gameDt(0.5)
ok(Math.abs(t - 30) < 1e-6, `300 frames at 2 fps = ${t.toFixed(1)} game s (wall 150)`)

// F2: the stop counter
const c = courseAt(0, 0, 1, 0)
let run1 = startRun(0)
ok(stopsOf(c, null).done === 0 && stopsOf(c, null).of === 3, 'before the run: 0/3')
const sp = (n: number) => c.gates.find(q => q.n === n && q.kind === 'spot')!
run1 = stepRun(c, run1, sp(1).x, sp(1).z)
ok(stopsOf(c, run1).done === 1, `spot 1: 1/3 (${stopsOf(c, run1).done})`)
run1 = stepRun(c, run1, sp(2).x, sp(2).z); run1 = stepRun(c, run1, sp(3).x, sp(3).z)
ok(stopsOf(c, run1).done === 3, 'spot 3: 3/3')
run1 = stepRun(c, run1, c.gates[4].x, c.gates[4].z)
ok(stopsOf(c, run1).done === 3, 'the finish is not a stop')

console.log(`station-course s5: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
