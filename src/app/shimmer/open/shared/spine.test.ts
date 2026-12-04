// THE TUTORIAL SPINE (BETA M402 s1): act order, no skipping, run-again holds act 1, the marker, the newborn rule, and the
// signed act-1 lines word for word (lark 12-03i).   npx tsx src/app/shimmer/open/shared/spine.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { ACTS, COURSE_PAR, MISS_PENALTY, advance, courseOpen, finishRun, fmtTime, freshSpine, heardIntro, isSpineNewborn, parseSpine, runAgain, scoredTime, spineTarget, type Act, type Spine } from './spine'
import { T1_INTRO, T1_START, T1_BARK, T2_DONE, T3_SLOW, T3_AGAIN, T4_MARKER, T4_BARK } from './station-course-lines'
import { courseAt, courseBoxes, layCourse, startRun, stepRun, runFinished, hitPlate, missedPlates, PLATE_COUNT } from '../continent/station-course'
import { freshTut, legacyTut } from '../ather/glade-tutorial'
import { placesOpen } from '../ather/map-unlock'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// (A) seven named acts, in the plan's order
ok(ACTS.join() === 'course,yard,courser,gate,champion,fold,atc', 'acts 1-7 named in plan order')

// (B) act 1: no run before T1; a slow run stays in act 1 and owes the run-again; a pass then advances to act 2
let s = freshSpine()
ok(s.act === 1 && spineTarget(s) === 'veyra', 'newborn: act 1, marker on Veyra (T1)')
ok(!courseOpen(s) && finishRun(s, 10) === s, 'no run before the intro')
s = heardIntro(s)
ok(courseOpen(s) && spineTarget(s) === 'course-start' && spineTarget(s, true) === 'course', 'intro heard: marker on the start, then the course')
const slow = finishRun(s, COURSE_PAR + 0.1)
ok(slow.verdict === 'slow' && slow.act === 1 && slow.runs === 1, 'over par = slow verdict, still act 1')
ok(advance(slow, 1) === slow, 'a slow run cannot close act 1')
ok(spineTarget(slow) === 'veyra' && !courseOpen(slow), 'slow: back to Veyra, the course waits for her')
const again = runAgain(slow)
ok(again.act === 1 && again.verdict === null && courseOpen(again) && spineTarget(again) === 'course-start', 'run again: act 1, course open')
const pass = finishRun(again, COURSE_PAR)
ok(pass.verdict === 'pass' && pass.best === COURSE_PAR && pass.runs === 2, 'at par = pass, best kept')
ok(runAgain(pass) === pass, 'a pass is not a run-again')
const two = advance(pass, 1)
ok(two.act === 2 && spineTarget(two) === 'yard', 'pass heard: act 2, marker on the yard')

// (C) strict order: no skipping, ever
ok(advance(two, 1) === two, 'act 1 cannot close twice')
for (const a of [3, 4, 5, 6, 7] as Act[]) ok(advance(two, a) === two, `act 2 cannot skip to close act ${a}`)
ok(advance(freshSpine(), 2) .act === 1, 'a newborn cannot close act 2')
let w: Spine = two
for (const a of [2, 3, 4, 5, 6] as Act[]) w = advance(w, a)
ok(w.act === 7 && !w.done, 'acts 2-6 in order land on 7')
w = advance(w, 7)
ok(w.done && spineTarget(w) === null && advance(w, 7) === w, 'act 7 closes the spine')

// (D) save round-trip + junk
ok(JSON.stringify(parseSpine(JSON.parse(JSON.stringify(pass)))) === JSON.stringify(pass), 'save round-trips')
ok(parseSpine(null) === null && parseSpine({ v: 1, act: 9 }) === null && parseSpine({ v: 2, act: 1 }) === null, 'junk refused')

// (E) scoring
ok(scoredTime(20, 2) === 20 + 2 * MISS_PENALTY && scoredTime(20.04, 0) === 20, 'scored = raw + penalty per plate left')
ok(fmtTime(34.25) === '0:34.3' && fmtTime(65) === '1:05.0' && fmtTime(9) === '0:09.0', 'time format m:ss.s')

// (F) flag off = old flow: the newborn rule moves nobody who has started, and the map keeps today's order for a save without mapOpen
ok(isSpineNewborn(null, false) && isSpineNewborn(freshTut(), false), 'no save / fresh save = newborn')
ok(!isSpineNewborn(null, true) && !isSpineNewborn(legacyTut(), false), 'played before / legacy = not moved')
ok(!isSpineNewborn({ ...freshTut(), greg: { ...freshTut().greg, welcome: true } }, false), 'met Greg = not moved')
const oldNew = freshTut()
ok(oldNew.mapOpen === undefined && placesOpen({ ...oldNew, greg: { ...oldNew.greg, wilds: true } }).has('brightstead'), 'flag off: a fresh keeper keeps the old map rule (no mapOpen)')
ok(!placesOpen({ ...oldNew, mapOpen: {}, greg: { ...oldNew.greg, wilds: true } }).has('brightstead'), 'spine newborn (mapOpen {}) = strict order')

// (G) the course: gates in order, plates, hurdle box across the lane
const c = courseAt(0, 0, 1, 0)
let r = startRun(0)
r = stepRun(c, r, c.gates[2].x, c.gates[2].z)
ok(r.next === 1, 'gate 2 before gate 1 does not count')
for (const g of c.gates.slice(1)) r = stepRun(c, r, g.x, g.z)
ok(runFinished(c, r), 'all gates in order = finished')
ok(missedPlates(r) === PLATE_COUNT && missedPlates(hitPlate(hitPlate(r, 1), 1)) === PLATE_COUNT - 1, 'plates count once')
const b = courseBoxes(c, () => 0)[0]
ok(b.x1 - b.x0 < 1 && b.z1 - b.z0 > 4, 'hurdle runs across an x lane')
const bz = courseBoxes(courseAt(0, 0, 0, 1), () => 0)[0]
ok(bz.z1 - bz.z0 < 1 && bz.x1 - bz.x0 > 4, 'hurdle runs across a z lane')
for (const p of c.plates) { const f = c.gates.find(g => g.kind === 'fire')!; const nx = Math.sin(p.yaw), nz = Math.cos(p.yaw); ok((f.x - p.x) * nx + (f.z - p.z) * nz > 0, `plate ${p.id} faces the firing line`) }
const away = layCourse(0, 0, 20, [[[0, 0], [100, 0]]])
ok(away.fx === -1 || Math.abs(away.fz) === 1, 'the lane avoids the road')

// (H) the signed lines, word for word (lark 12-03i: MAIN everywhere, T4 = ALT)
const CANON = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03i.md'
if (existsSync(CANON)) {
  const md = readFileSync(CANON, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-03/m.test(md) && /T4 = ALT/.test(md), 'batch SIGNED, T4 = ALT')
  const sec = (h: string) => { const i = md.indexOf(`### ${h}`); const j = md.indexOf('\n### ', i + 4); return md.slice(i, j < 0 ? undefined : j) }
  const veyra = (t: string) => [...t.matchAll(/^VEYRA: (.+)$/gm)].map(m => m[1])
  const scenes = (t: string) => [...t.matchAll(/^\[SCENE: (.+)\]$/gm)].map(m => m[1])
  const t1 = sec('T1'), t1v = veyra(t1)
  ok(JSON.stringify(t1v) === JSON.stringify([...T1_INTRO.map(l => l.line), T1_START, T1_BARK]), 'T1 lines')
  ok(JSON.stringify(scenes(t1)) === JSON.stringify(T1_INTRO.filter(l => l.scene).map(l => l.scene)), 'T1 scenes')
  const t2 = sec('T2')
  ok(JSON.stringify(veyra(t2)) === JSON.stringify(T2_DONE('{time}').map(l => l.line)) && JSON.stringify(scenes(t2)) === JSON.stringify(T2_DONE('x').filter(l => l.scene).map(l => l.scene)), 'T2 lines + scene')
  const t3 = sec('T3')
  ok(JSON.stringify(veyra(t3)) === JSON.stringify(T3_SLOW('{time}').map(l => l.line)) && t3.includes(`> ${T3_AGAIN}`), 'T3 lines + the Again choice')
  const t4 = sec('T4'), alt = t4.slice(t4.indexOf('**ALT'))
  ok(JSON.stringify(veyra(alt.slice(0, alt.indexOf('[trigger')))) === JSON.stringify(T4_MARKER.map(l => l.line)), 'T4 = the ALT block')
  ok(!T4_MARKER.some(l => l.line.startsWith('Now go')), 'T4 MAIN not shipped')
  ok(veyra(alt.slice(alt.indexOf('[trigger'))).join() === T4_BARK, 'T4 marker bark')
} else console.log('SKIP (H): athernyx canon not on this machine')

console.log(fails ? `${fails}/${n} FAILED` : `spine: ${n} passed`)
process.exit(fails ? 1 : 0)
