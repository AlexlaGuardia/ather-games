// THE TUTORIAL SPINE (BETA M402 s1): act order, no skipping, run-again holds act 1, the marker, the newborn rule, and the
// signed act-1 lines word for word (lark 12-03i).   npx tsx src/app/shimmer/open/shared/spine.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { ACTS, COURSE_PAR, MISS_PENALTY, advance, arriveYard, readNote, inspectShip, sceneFor, spineQuest, fmtPar, courseOpen, finishRun, fmtTime, freshSpine, heardIntro, isSpineNewborn, parseSpine, runAgain, scoredTime, spineTarget, type Act, type Spine } from './spine'
import { T1_INTRO, T1_START, T1_BARK, T2_DONE, T3_SLOW, T3_AGAIN, T4_MARKER, T4_BARK } from './station-course-lines'
import { courseAt, courseBoxes, layCourse, startRun, stepRun, runFinished, hitPlate, missedPlates, PLATE_COUNT } from '../continent/station-course'
import { freshTut, legacyTut } from '../ather/glade-tutorial'
import { YARD_MAIL, MAIL_RIFLE, MAIL_KEYS, MAIL_NOTE, COURSER_KEYS, T5_SCENE, T5_NARRATION, T5_QUEST, T6_PROMPT, T6_SCENE, T6_RIFLE, T6_KEYS, T6_NOTE,
  T7_NOTE, T7_SIGN, T7_DESC, T7_QUEST, T8_PROMPT, T8_SCENE, T8_NARRATION, T8_QUEST, T8_COURSER } from './spine-yard-lines'
import { emptyMail, deliver, takeAll } from './mailbox'
import { newInv, itemDef } from './inventory'
import { newLoadout, receiveGun } from './loadout'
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
let w: Spine = inspectShip(readNote(arriveYard(two)))   // s2: act 2 closes only on the ship inspected (section I)
for (const a of [2, 3, 4, 5, 6] as Act[]) w = advance(w, a)
ok(w.act === 7 && !w.done, 'acts 2-6 in order land on 7')
w = advance(w, 7)
ok(w.done && spineTarget(w) === null && advance(w, 7) === w, 'act 7 closes the spine')

// (I) act 2 (s2): yard -> mailbox -> note -> ship -> act 3 on Veyra; strict order inside the act; the box fills once
ok(advance(two, 2) === two, 'act 2 cannot close before the yard')
ok(readNote(two) === two && inspectShip(two) === two, 'no note read / ship inspect before the yard is reached')
const y1 = arriveYard(two)
ok(y1.arrived && spineTarget(y1) === 'mailbox' && spineQuest(y1) === T5_QUEST && arriveYard(y1) === y1, 'T5 arrive: marker on the mailbox, quest "Look around the yard.", once')
ok(spineQuest(two) === null && arriveYard(freshSpine()).arrived === false, 'before the yard: no quest line; act 1 cannot arrive')
ok(inspectShip(y1) === y1 && advance(y1, 2) === y1, 'no ship inspect before the note')
const y2 = readNote(y1)
ok(y2.noteRead && spineTarget(y2) === 'ship' && spineQuest(y2) === T7_QUEST && readNote(y2) === y2, 'T7 note read: marker on the ship, the quest says Kael is gone')
const y3 = inspectShip(y2)
ok(y3.inspected && inspectShip(y3) === y3, 'T8 inspect, once')
const three = advance(y3, 2)
ok(three.act === 3 && spineTarget(three) === 'veyra' && spineQuest(three) === T8_QUEST, 'act 2 closes on the ship: act 3, marker on Veyra, "Take the Courser back to Veyra. Tell her."')
ok(JSON.stringify(parseSpine(JSON.parse(JSON.stringify(y2)))) === JSON.stringify(y2), 'act 2 progress round-trips the save')
ok(parseSpine({ v: 1, act: 2 })?.arrived === false, 'an s1 save (no act 2 fields) loads with act 2 unstarted')
// the box: three, in T6's order, delivered once only, taken: rifle OWNED (loadout), keys in the bag, the note kept
ok(YARD_MAIL.map(d => d.key).join() === [MAIL_RIFLE, MAIL_KEYS, MAIL_NOTE].join() && YARD_MAIL.map(d => d.title).join('|') === [T6_RIFLE, T6_KEYS, T6_NOTE].join('|'), 'the mailbox holds rifle, keys, note (T6 order + names)')
let mb = emptyMail(); for (let k = 0; k < 3; k++) for (const d of YARD_MAIL) mb = deliver(mb, d, k)
ok(mb.box.length === 3 && mb.sent.length === 3, 'delivered three times over = three entries (once per key)')
const took = takeAll(mb, newInv())
let again2 = took.mail; for (const d of YARD_MAIL) again2 = deliver(again2, d, 9)
ok(again2.box.length === 0, 'taken, then re-delivered: the box stays empty (never doubles the rifle)')
ok(took.mail.kept.find(m => m.key === MAIL_NOTE)?.body === [...T7_NOTE, T7_SIGN].join('\n\n'), 'the note is kept with the signed text as its body')
ok(took.inv.slots.some(x => x?.id === COURSER_KEYS) && itemDef(COURSER_KEYS).name === T6_KEYS, 'the Courser keys land in the bag')
ok(itemDef('charred-rifle').kind === 'gun', 'the rifle is a gun (mailbox-store routes it to the loadout, never the bag)')
const lo = receiveGun(newLoadout(), 'charred-rifle')
ok(lo.guns.includes('charred-rifle') && lo.primary === 'charred-rifle' && lo.kael === true && receiveGun(lo, 'charred-rifle') === lo, "the rifle by post = Kael's arms, owned + worn as the primary, once")
ok(receiveGun(newLoadout(), 'nope') .guns.length === newLoadout().guns.length, 'an unknown gun id changes nothing')

// (J) scene boxes: the keeper's chosen name (athernyx 96224c1)
ok(sceneFor('She looks up, takes the Player in, and the pen stops.', 'Ash') === 'She looks up, takes Ash in, and the pen stops.', "scene: 'the Player' -> the chosen name")
ok(sceneFor('The Player waits.', 'Ash') === 'Ash waits.' && sceneFor('the Player', null) === 'the Player' && sceneFor('the Player', '  ') === 'the Player', 'no name yet = the script as written')
ok(sceneFor(T5_SCENE, 'Ash') === T5_SCENE, 'a scene without the Player is unchanged')
ok(fmtPar(COURSE_PAR) === '0:32' && fmtPar(65) === '1:05', 'par shown m:ss (signed label)')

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
  // act 2 (s2): T5-T8 word for word
  const field = (t: string, k: string) => [...t.matchAll(new RegExp(`^${k}: (.+)$`, 'gm'))].map(m => m[1])
  const t5 = sec('T5'), t6 = sec('T6'), t7 = sec('T7'), t8 = sec('T8')
  ok(JSON.stringify(scenes(t5)) === JSON.stringify([T5_SCENE]) && JSON.stringify(field(t5, 'NARRATION')) === JSON.stringify([T5_NARRATION]) && JSON.stringify(field(t5, 'QUEST')) === JSON.stringify([T5_QUEST]), 'T5 scene, narration, quest')
  ok(JSON.stringify(field(t6, 'PROMPT')) === JSON.stringify([T6_PROMPT]) && JSON.stringify(scenes(t6)) === JSON.stringify([T6_SCENE]) && JSON.stringify(field(t6, 'ITEM')) === JSON.stringify([T6_RIFLE, T6_KEYS, T6_NOTE]), 'T6 prompt, scene, the three items')
  const main = t7.slice(t7.indexOf('**MAIN'), t7.indexOf('> **Superseded'))
  const note = [...main.matchAll(/^> (.+)$/gm)].map(m => m[1])
  ok(JSON.stringify(note) === JSON.stringify([...T7_NOTE, T7_SIGN]), "T7 Kael's note, MAIN, word for word")
  ok(t7.includes(`*${T7_DESC}*`) && JSON.stringify(field(t7, 'QUEST')) === JSON.stringify([T7_QUEST]), 'T7 item description + quest')
  ok(JSON.stringify(field(t8, 'PROMPT')) === JSON.stringify([T8_PROMPT, T8_COURSER]) && JSON.stringify(scenes(t8)) === JSON.stringify([T8_SCENE]) && JSON.stringify(field(t8, 'NARRATION')) === JSON.stringify([T8_NARRATION]) && JSON.stringify(field(t8, 'QUEST')) === JSON.stringify([T8_QUEST]), 'T8 prompts, scene, narration, quest')
  ok(![...YARD_MAIL.map(d => d.title + (d.body ?? '')), T5_SCENE, T6_SCENE].some(t => /journal|invite|second paper/i.test(t)), 'no yard text mentions a second paper (G4)')
} else console.log('SKIP (H): athernyx canon not on this machine')

console.log(fails ? `${fails}/${n} FAILED` : `spine: ${n} passed`)
process.exit(fails ? 1 : 0)
