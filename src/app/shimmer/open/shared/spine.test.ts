// THE TUTORIAL SPINE (BETA M402 s1): act order, no skipping, run-again holds act 1, the marker, the newborn rule, and the
// signed act-1 lines word for word (lark 12-03i).   npx tsx src/app/shimmer/open/shared/spine.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { ACT2_QUEST_DRIVE } from './act2-courser-lines'   // M522 (was M521's ACT2_QUEST_YARD)
import { canDrive, arriveStation, openGaleHaven, STATION_REACH, grantCourser, parkCourser, lateCourser, spineLoadStart } from './spine'
import { T9_RETURN, T10_GATE, T10_MAP, T10_BARK } from './spine-station-lines'
import { ACTS, COURSE_PAR, MISS_PENALTY, advance, arriveYard, readNote, inspectShip, sceneFor, spineQuest, fmtPar, courseOpen, finishRun, fmtTime, freshSpine, heardIntro, isSpineNewborn, parseSpine, runAgain, scoredTime, spineTarget, type Act, type Spine } from './spine'
import { T1_START, T1_BARK, T2_DONE, T3_SLOW, T3_AGAIN, T4_MARKER, T4_BARK } from './station-course-lines'
import { courseAt, courseBoxes, layCourse, startRun, stepRun, runFinished, hitPlate, missedPlates, PLATE_COUNT } from '../continent/station-course'
import { freshTut, legacyTut } from '../ather/glade-tutorial'
import { ACT4_QUEST_GREG } from './act4-hollis-lines'   // M549
import { line as gladeLineText } from '../ather/glade-tutorial-lines'   // M549
import { YARD_MAIL, MAIL_RIFLE, MAIL_KEYS, MAIL_NOTE, COURSER_KEYS, T5_SCENE, T5_NARRATION, T5_QUEST, T6_PROMPT, T6_SCENE, T6_RIFLE, T6_KEYS, T6_NOTE,
  T7_NOTE, T7_SIGN, T7_DESC, T7_QUEST, T8_PROMPT, T8_SCENE, T8_NARRATION, T8_QUEST, T8_COURSER } from './spine-yard-lines'
import { emptyMail, deliver, takeAll } from './mailbox'
import { newInv, itemDef } from './inventory'
import { newLoadout, receiveGun } from './loadout'
import { placesOpen } from '../ather/map-unlock'
import { spineAt, giveFoldGifts, heardFoldClose, reachPiece, PIECES } from './spine'
import { spineFoldStart, spineFoldNode, spineFoldPay, sfoldId, FOLD_GIFT, GIFT_AT, TABLE_AT, type SFoldCursor } from '../ather/spine-fold'
import { FOLD_LINES, FOLD_SCRIPT, CLOSE_SCRIPT, FOLD_SCENE, GIFT_SCENE, GARDEN_COST } from './spine-fold-lines'
import { FOLD_COST } from '../ather/garden-fold'
import { M70_POTIONS, M70_PACK } from '../ather/first-settlement'
import { ALC_SET_ITEMS } from '../ather/m70-alchemist'
import { give, countOf } from './inventory'
import { gateOpens, throughGate, chooseSplit, metHollis } from './spine'
import { spineGregStart, spineGregNode, type SGregCursor, type SGregActs } from '../ather/spine-greg'
import { ANSWERS } from '../ather/greg-talk'
import { T11, T11_SCENE, WHERE_BOUND, WHERE_ANSWER, T12, T12_SCENE, SPLIT_MAIN, SPLIT_ASK, T13, T13_SCENE, TAKECARE_BARK, T14, T14_SCENE, STAY, STAY_YES, STAY_NO, STAY_NO_LINE, HUB_OPEN, AGAIN_OPENER, STAY_NO_PARTED } from './spine-gate-lines'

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
for (const a of [2, 3, 4, 5, 6] as Act[]) w = advance(a === 3 ? openGaleHaven(arriveStation(w, true, 0)) : a === 5 ? { ...w, asked: true, felled: true } : a === 6 ? PIECES.reduce(reachPiece, heardFoldClose(giveFoldGifts(w))) : w, a)   // s3: act 3 closes on the drive + T10 (section I); s5: act 5 on the big one's fall (spine-champion.test); s6: act 6 on its three garden pieces (S6)
ok(w.act === 7 && !w.done, 'acts 2-6 in order land on 7')
w = advance(w, 7)
ok(w.done && spineTarget(w) === null && advance(w, 7) === w, 'act 7 closes the spine')

// (I) act 2 (s2): yard -> mailbox -> note -> ship -> act 3 on Veyra; strict order inside the act; the box fills once
ok(advance(two, 2) === two, 'act 2 cannot close before the yard')
ok(readNote(two) === two && inspectShip(two) === two, 'no note read / ship inspect before the yard is reached')
const y1 = arriveYard(two)
ok(y1.arrived && spineTarget(y1) === 'mailbox' && spineQuest(y1) === T5_QUEST && arriveYard(y1) === y1, 'T5 arrive: marker on the mailbox, quest "Look around the yard.", once')
ok(spineQuest(two) === ACT2_QUEST_DRIVE && arriveYard(freshSpine()).arrived === false, 'before the yard: the yard quest line (M521, was none); act 1 cannot arrive')
ok(inspectShip(y1) === y1 && advance(y1, 2) === y1, 'no ship inspect before the note')
const y2 = readNote(y1)
ok(y2.noteRead && spineTarget(y2) === 'ship' && spineQuest(y2) === T7_QUEST && readNote(y2) === y2, 'T7 note read: marker on the ship, the quest says Kael is gone')
const y3 = inspectShip(y2)
ok(y3.inspected && inspectShip(y3) === y3, 'T8 inspect, once')
const three = advance(y3, 2)
ok(three.act === 3 && spineTarget(three) === 'courser' && spineQuest(three) === T8_QUEST, 'act 2 closes on the ship: act 3, marker on the Courser (s3), "Take the Courser back to Veyra. Tell her."')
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
ok(fmtPar(32) === '0:32' && fmtPar(COURSE_PAR) === '0:45' && fmtPar(65) === '1:05', 'par shown m:ss (signed label)')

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

// (G) the course: gates in order, plates (M431 v2: the loop, no hurdle)
const c = courseAt(0, 0, 1, 0)
let r = startRun(0)
r = stepRun(c, r, c.gates[2].x, c.gates[2].z)
ok(r.next === 1, 'gate 2 before gate 1 does not count')
for (const g of c.gates.slice(1)) r = stepRun(c, r, g.x, g.z)
ok(runFinished(c, r), 'all gates in order = finished')
ok(missedPlates(r) === PLATE_COUNT && missedPlates(hitPlate(hitPlate(r, 1), 1)) === PLATE_COUNT - 1, 'plates count once')
// M431 v2: no hurdle (courseBoxes empty), each plate faces the spot it is shot from (the rest: continent/station-course.test.ts)
ok(courseBoxes(c, () => 0).length === 0, 'v2: no hurdle box')
for (const p of c.plates) { const f = c.gates.find(g => g.kind === 'spot' && g.n === p.spot)!; const nx = Math.sin(p.yaw), nz = Math.cos(p.yaw); ok((f.x - p.x) * nx + (f.z - p.z) * nz > 0, `plate ${p.id} faces its spot`) }
const away = layCourse(0, 0, 20, [[[0, 0], [100, 0]]])
ok(away.fx === -1 || Math.abs(away.fz) === 1, 'the lane avoids the road')

// (H) the signed lines, word for word (lark 12-03i: MAIN everywhere, T4 = ALT)
const CANON = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03i.md'
const CANON_10D = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10d.md'   // lark 12-10d D1/D2 re-signs + E
if (existsSync(CANON)) {
  const md = readFileSync(CANON, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-03/m.test(md) && /T4 = ALT/.test(md), 'batch SIGNED, T4 = ALT')
  const sec = (h: string) => { const i = md.indexOf(`### ${h}`); const j = md.indexOf('\n### ', i + 4); return md.slice(i, j < 0 ? undefined : j) }
  const veyra = (t: string) => [...t.matchAll(/^VEYRA: (.+)$/gm)].map(m => m[1])
  const scenes = (t: string) => [...t.matchAll(/^\[SCENE: (.+)\]$/gm)].map(m => m[1])
  const t1 = sec('T1'), t1v = veyra(t1)
  // M432: the four T1 course-intro rows are RETIRED by lark 12-05c (lines-12-05c.test.ts); course-start + course-bark stay
  ok(t1v.slice(-2).join('|') === [T1_START, T1_BARK].join('|') && t1v.length === 6, 'T1 kept lines (course-start, course-bark)')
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

// (I) act 3 (s3): the Courser home. Keys required to drive; drove before T9/T10; Gale Haven revealed ONCE; then act 4 at the gate
{
  let a = freshSpine()
  ok(canDrive(null, false), 'off the spine the wheel is always free (today\'s game)')
  ok(!canDrive(a, true), 'act 1: no driving even with keys (walked)')
  a = advance(heardIntro(a), 1); a = finishRun(heardIntro(freshSpine()), 10); a = advance(a, 1)
  ok(a.act === 2 && canDrive(a, true) && !canDrive(a, false), 'M522 act 2: the drive to the yard, the wheel with the keys (Veyra hands them at the pass)')
  ok(arriveStation(a, true, 1) === a && openGaleHaven(a) === a, 'act 2: no drove, no map')
  a = advance(inspectShip(readNote(arriveYard(a))), 2)
  ok(a.act === 3 && !a.drove && !a.galeHaven, 'act 3 opens with the Courser not home')
  ok(!canDrive(a, false) && canDrive(a, true), 'act 3: the keys are REQUIRED to drive')
  ok(spineTarget(a) === 'courser' && spineTarget(a, true) === 'station', 'act 3 marker: the car on foot, the Station at the wheel')
  ok(advance(a, 3) === a, 'act 3 cannot close before the drive')
  ok(openGaleHaven(a) === a, 'no map before the Courser is home')
  ok(arriveStation(a, false, 1) === a, 'walking back does not count (at the wheel only)')
  ok(arriveStation(a, true, STATION_REACH + 1) === a, 'too far from the desk: not home')
  const home = arriveStation(a, true, STATION_REACH - 1)
  ok(home.drove && home.act === 3 && spineTarget(home) === 'veyra', 'driven home: marker on Veyra (T9)')
  ok(arriveStation(home, true, 0) === home, 'arrival is once')
  ok(advance(home, 3) === home, 'act 3 still open until T10 is heard')
  const g = openGaleHaven(home)
  ok(g !== home && g.galeHaven, 'T10: Gale Haven revealed')
  ok(openGaleHaven(g) === g, 'the map reveal fires ONCE (same spine back = the page does nothing)')
  const four = advance(g, 3)
  ok(four.act === 4 && spineTarget(four) === 'hollis' && canDrive(four, false), 'act 4: marker on Hollis\'s shop first (M523 F4, Magii 41acff3), the wheel free')
  ok(spineTarget(metHollis(four)) === 'rune-gate', 'act 4: Hollis asked, then the marker on the Rune Hold gate')
  ok(openGaleHaven(four) === four && advance(four, 3) === four, 'act 4: act 3 beats are closed')
  const rt = parseSpine(JSON.parse(JSON.stringify(g)))
  ok(!!rt && rt.drove && rt.galeHaven, 'drove + galeHaven survive a save round trip')
  ok(parseSpine({ v: 1, act: 3 })!.drove === false, 'an s2 save reads drove = false')
}
// (J) T9 + T10 word for word (lark 12-03i MAIN)
if (existsSync(CANON)) {
  const md = readFileSync(CANON, 'utf8')
  const sec = (h: string) => { const i = md.indexOf(`### ${h}`); const j = md.indexOf('\n### ', i + 4); return md.slice(i, j < 0 ? undefined : j) }
  const veyra = (t: string) => [...t.matchAll(/^VEYRA: (.+)$/gm)].map(m => m[1])
  const scenes = (t: string) => [...t.matchAll(/^\[SCENE: (.+)\]$/gm)].map(m => m[1])
  const t9 = sec('T9 '), t10 = sec('T10 ').split('\n---')[0]
  // lark 12-10d D2 re-signs T9.3 (no em dash) and D1 re-signs T10 (T10.2 cut): 03i's other lines stand, the re-signed ones read 12-10d
  const d10 = existsSync(CANON_10D) ? readFileSync(CANON_10D, 'utf8') : ''
  const re = (row: string) => { const m = d10.match(new RegExp(`^\\| ${row} \\| [^|]+ \\| VEYRA: (.+?) \\|`, 'm')); return m ? m[1] : null }
  ok(JSON.stringify(veyra(t9).map((l, i) => (i === 2 ? (d10.match(/^\| VEYRA: And the ship\? — .+? \| VEYRA: (.+?) \|/m)?.[1] ?? l) : l))) === JSON.stringify(T9_RETURN.map(l => l.line)), 'T9 lines (T9.3 = 12-10d D2 MAIN)')
  // M523 s3: the scene lines are now lark 12-10a F2 (signed 12-10; act4-hollis-lines.test.ts diffs the words): 03i's own scene
  // sits on the same line, with its 'the Player' token rewritten as 'you'
  ok(scenes(t9).length === 1 && T9_RETURN.filter(l => l.scene).length === 1 && !!T9_RETURN[0].scene && /the Player/.test(scenes(t9)[0]), 'T9 scene: one, on her first line (12-10a F2 words)')
  ok(T9_RETURN[0].reply === 'No.' && t9.includes('> No.') && T9_RETURN.filter(l => l.reply).length === 1, 'T9 the Player\'s "No."')
  ok(JSON.stringify([re('T10.1'), re('T10.3'), veyra(t10)[3]]) === JSON.stringify([...T10_GATE.map(l => l.line), T10_BARK]) && T10_GATE.length === 2, 'T10 lines (12-10d D1 MAIN, T10.2 cut) + bark (03i)')
  ok(scenes(t10).length === 1 && T10_GATE.filter(l => l.scene).length === 1 && !!T10_GATE[1].scene && /the Player/.test(scenes(t10)[0]), 'T10 scene: one, on her third line (12-10a F2 words)')
  ok(t10.includes(`PROMPT: ${T10_MAP}`), 'T10 map prompt')
  ok(sceneFor(T9_RETURN[0].scene!, 'Ash') === 'She sees you coming and puts the pen down.', 'T9 scene: narration to the keeper, no name put in (M523 F2)')
}

// ── (S6) act 6: Greg folds the keeper's garden (BETA M402 s6) ───────────────────────────────────────────────────────────
{
  const six = spineAt(6)
  ok(six.act === 6 && six.inspected && six.galeHaven && six.verdict === null && !six.gifted && !six.told && six.piece === 0, 'S6 spineAt(6): act 6, acts 1-3 closed by their own flags')
  ok(spineAt(1).act === 1 && JSON.stringify(spineAt(1)) === JSON.stringify(freshSpine()), 'S6 spineAt(1) = a newborn')
  ok(advance(six, 6) === six && advance(six, 5) === six && advance(six, 7) === six, 'S6 act 6 cannot close before its pieces, nor another act')
  ok(spineTarget(six) === 'greg', 'S6 marker: Greg until his talk is told')
  ok(heardFoldClose(six) === six, 'S6 the close needs the gifts first')
  ok(reachPiece(six, 'table') === six, 'S6 no piece before the talk')
  const g1 = giveFoldGifts(six), g2 = giveFoldGifts(g1)
  ok(g1.gifted && g2 === g1, 'S6 gifts: once only (a second give is the same spine)')
  ok(giveFoldGifts(spineAt(5)).gifted === false, 'S6 gifts only in act 6')
  const told = heardFoldClose(g1)
  ok(told.told && heardFoldClose(told) === told, 'S6 told once')
  // the three pieces, pointed in order: table -> tablet -> planters
  const walk: string[] = []
  let w6 = told
  walk.push(String(spineTarget(w6)))
  ok(reachPiece(w6, 'tablet') === w6 && reachPiece(w6, 'planters') === w6, 'S6 out of order: the tablet or planters before the table do nothing')
  for (const k of PIECES) { w6 = reachPiece(w6, k); walk.push(String(spineTarget(w6))) }
  ok(walk.slice(0, 3).join() === 'table,tablet,planters', `S6 marker walks table -> tablet -> planters (${walk.join()})`)
  ok(reachPiece(w6, 'planters') === w6 && w6.piece === 3, 'S6 a piece reached twice counts once')
  const seven = advance(w6, 6)
  ok(seven.act === 7 && spineTarget(seven) === 'atc' && advance(told, 6) === told, 'S6 all three reached -> act 7 (marker toward Lingston); not before')
  const rt = parseSpine(JSON.parse(JSON.stringify({ ...told, piece: 9 })))
  ok(!!rt && rt.gifted && rt.told && rt.piece === 3, 'S6 parse keeps gifted/told, clamps piece')
  ok(parseSpine({ v: 1, act: 6 })?.piece === 0, 'S6 an older save reads piece 0, not gifted')

  // the talk: fold.1-3, gift.1-4, table.1, then the M282 chain; pay once on the way to .3, gifts once on the way to gift.1
  const t0 = { ...freshTut(), fs: 'done' as const, mapOpen: { brightstead: 'open' as const } }
  ok(spineFoldStart(null, t0) === null && spineFoldStart(spineAt(5), t0) === null, 'S6 no spine / not act 6: the live fold is untouched (null)')
  ok(JSON.stringify(spineFoldStart(six, { ...t0, folded: false })) === JSON.stringify({ seg: 'fold', i: 0 }), 'S6 starts on greg.t6.fold.1')
  let cur: SFoldCursor | null = { seg: 'fold', i: 0 }, pays = 0, gifts = 0, chained = 0, toldN = 0, homes = 0
  let sp: Spine = six
  const heard: string[] = [], scenesSeen: string[] = []
  const acts = { pay: () => { pays++ }, gifts: () => { if (!sp.gifted) { gifts++; sp = giveFoldGifts(sp) } return true }, told: () => { toldN++; sp = heardFoldClose(sp) }, go: (c: SFoldCursor | null) => { cur = c }, chain: () => { chained++; cur = null }, home: () => { homes++ } }
  for (let k = 0; k < 20 && cur; k++) { const c: SFoldCursor = cur; heard.push(sfoldId(c)); const nd = spineFoldNode(c, acts); if (nd.scene) scenesSeen.push(nd.scene); nd.options[0].pick() }
  ok(heard.join() === FOLD_SCRIPT.join(), `S6 the fold talk walks fold.1-3, gift.1-4, table.1 (${heard.join()})`)
  ok(pays === 1 && gifts === 1 && chained === 1, `S6 pay once, gifts once, then the M282 chain (${pays}/${gifts}/${chained})`)
  ok(scenesSeen.join('|') === [FOLD_SCENE, GIFT_SCENE].join('|'), 'S6 the fold scene on fold.1, the gift scene on gift.1')
  // a re-talk after the fold but before the gifts starts on fold.3 (the gifts come next), never pays again
  ok(JSON.stringify(spineFoldStart(six, { ...t0, folded: true })) === JSON.stringify({ seg: 'fold', i: GIFT_AT - 1 }), 'S6 re-talk mid-way: fold.3 then the gifts')
  ok(JSON.stringify(spineFoldStart(g1, { ...t0, folded: true })) === JSON.stringify({ seg: 'fold', i: TABLE_AT }), 'S6 re-talk with the grimoire owed: the table line')
  ok(spineFoldStart(g1, { ...t0, folded: true, gifts: ['grimoire'], bag: 'owed' }) === null, 'S6 mid M282 chain: tutStart carries it')
  ok(JSON.stringify(spineFoldStart(g1, { ...t0, folded: true, gifts: ['grimoire'], bag: 'done', bed: 'done' })) === JSON.stringify({ seg: 'close', i: 0 }), 'S6 the bed handed: the close')
  ok(spineFoldStart(told, { ...t0, folded: true }) === null, 'S6 told: his usual talk')
  // the close: bed.3, close (answered = told), btw.1-3 (Greg names Lingston), then home
  cur = { seg: 'close', i: 0 }; sp = g1; const closeHeard: string[] = []
  for (let k = 0; k < 20 && cur; k++) { const c: SFoldCursor = cur; closeHeard.push(sfoldId(c)); spineFoldNode(c, acts).options[0].pick() }
  ok(closeHeard.join() === CLOSE_SCRIPT.join() && toldN === 1 && sp.told && homes === 1, `S6 the close walks bed.3, close, btw.1-3, then home (${closeHeard.join()})`)
  ok(/Lingston/.test(FOLD_LINES['greg.t7.btw.2']) && !Object.values(FOLD_LINES).some(l => /ATC garden/i.test(l)), 'S6 Greg names Lingston, never "ATC garden"')
  // the fold: 100 from what is carried, never below 0, never twice; the map lists the garden
  const pf = spineFoldPay(t0, 250)!
  ok(pf.grey === 150 && pf.t.folded && pf.t.garden === 'owed' && spineFoldPay(pf.t, 999) === null, 'S6 fold spends 100, never twice')
  ok(spineFoldPay(t0, 40)!.grey === 0, 'S6 under 100: takes what is carried, never below 0')
  ok(GARDEN_COST === FOLD_COST, 'S6 {GARDEN_COST} = FOLD_COST')
  ok(!placesOpen(t0).has('garden') && placesOpen(pf.t).has('garden'), 'S6 the garden is listed on the map once folded (M403)')
  // the three gifts: existing ids, given once
  const gid = FOLD_GIFT.map(g => g.id)
  ok(gid.includes(M70_POTIONS.id) && FOLD_GIFT.find(g => g.id === M70_POTIONS.id)!.n === 3 && M70_PACK.every(p => gid.includes(p.id)) && ALC_SET_ITEMS.length > 0 && ALC_SET_ITEMS.every(a => gid.includes(a)), 'S6 gifts = draughts (Health Salve x3) + the bundle (M70_PACK) + the alchemy basics (ALC_SET_ITEMS)')
  ok(FOLD_GIFT.every(g => !!itemDef(g.id)?.name), 'S6 every gift id is a real item')
  let bag = newInv(), gs = spineAt(6)
  for (let k = 0; k < 3; k++) if (!gs.gifted) { for (const g of FOLD_GIFT) bag = give(bag, g.id, g.n).inv; gs = giveFoldGifts(gs) }
  ok(countOf(bag, M70_POTIONS.id) === 3 && countOf(bag, ALC_SET_ITEMS[0]) === 1, 'S6 three tries, one set of gifts in the bag')
}
const CANON_K = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03k.md'
if (existsSync(CANON_K)) {
  const md = readFileSync(CANON_K, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-03/m.test(md) && /all else MAIN/.test(md), 'S6 12-03k SIGNED, MAIN')
  for (const [id, text] of Object.entries(FOLD_LINES)) {
    const m = md.match(new RegExp('`' + id.replace(/\./g, '\\.') + '` GREG: (.+?) \\*\\('))   // the FIRST = MAIN (btw.2's ALT comes after)
    ok(!!m && m[1].replace('{GARDEN_COST}', String(GARDEN_COST)) === text, `S6 ${id} word for word`)
  }
  ok(md.includes(`[SCENE: ${FOLD_SCENE}]`) && md.includes(`[SCENE: ${GIFT_SCENE}] `), 'S6 the fold + gift scenes word for word')
  ok(/Lamps Out is CUT/.test(md), 'S6 ruling: Lamps Out cut (gifts at the fold)')
} else console.log('SKIP (S6): athernyx canon not on this machine')


// ── (S4) act 4: the Rune Hold gate, Greg surprised, THE SPLIT (BETA M402 s4) ─────────────────────────────────────────────
{
  // the gate needs act 4: never off the spine, never in acts 1-3
  ok(!gateOpens(null), 'S4 off the spine the Rune Hold gate is not a door')
  ok(([1, 2, 3] as Act[]).every(a => !gateOpens(spineAt(a))) && gateOpens(spineAt(4)) && gateOpens(spineAt(5)), 'S4 the gate opens from act 4, never before')
  ok(throughGate(spineAt(3)) === spineAt(3) || !throughGate(spineAt(3)).glade, 'S4 throughGate ignored before act 4')
  const a4 = spineAt(4)
  ok(!a4.glade && a4.split === null && !a4.hollis && spineTarget(a4) === 'hollis', 'S4 act 4 starts at Hollis (M523 F4: marker hollis, then the gate)')
  const h4 = metHollis(a4)
  ok(h4.hollis && spineTarget(h4) === 'rune-gate' && metHollis(h4) === h4, 'M523 F4 Hollis asked: the marker moves to the gate, once')
  ok(metHollis(spineAt(3)) === spineAt(3) || !metHollis(spineAt(3)).hollis, 'M523 F4 metHollis ignored outside act 4')
  ok(spineTarget(throughGate(a4)) === 'greg' && metHollis(throughGate(a4)) === throughGate(a4) || !metHollis(throughGate(a4)).hollis, 'M523 F4 through the gate without Hollis: never sent back for him')
  ok(parseSpine(JSON.parse(JSON.stringify(h4)))!.hollis === true && parseSpine({ v: 1, act: 4 })!.hollis === false, 'M523 F4 hollis survives a save round trip; an old act-4 save reads hollis = false (Hollis first)')
  ok(spineAt(5).hollis === true, 'M523 F4 a jump past act 4 has asked Hollis')
  ok(chooseSplit(a4, 'main') === a4, 'S4 no split before the keeper came through the gate')
  const g = throughGate(a4)
  ok(g.glade && spineTarget(g) === 'greg' && throughGate(g) === g, 'S4 through the gate: marker on Greg, once')
  ok(spineGregStart(a4) === null && spineGregStart(spineAt(6)) === null && spineGregStart(null) === null, 'S4 act-4 Greg talk only after the gate, only in act 4')
  // walk the intro: T11 (+ scene), where-bound > Gale Haven., T12 (+ arch scene), the split
  const walk = (s0: Spine, picks: string[]) => {
    let s = s0, c: SGregCursor | null = spineGregStart(s0), lines: string[] = [], scenes: string[] = [], hub: string | null = null, guard = 0
    const act: SGregActs = { go: x => { c = x }, split: w => { s = chooseSplit(s, w) }, hub: b => { hub = b; c = null }, hubLabels: { a: 'Moglins?', b: 'Spirits?' } }
    while (c && guard++ < 40) {
      const node = spineGregNode(c, act); lines.push(node.line); if (node.scene) scenes.push(node.scene)
      const want = picks.find(p => node.options.some(o => o.label === p))
      const o = want ? node.options.find(o => o.label === want)! : node.options[0]
      if (want) picks = picks.filter(p => p !== want)
      if (o.label === ANSWERS.bye) { o.pick(); break }
      o.pick()
    }
    return { s, lines, scenes, hub }
  }
  const main = walk(g, [WHERE_ANSWER, SPLIT_MAIN])
  ok(main.lines.join('|') === ['' /* lark 12-10d D3: T11's scene alone, a narrator box */, ...T11, WHERE_BOUND, ...T12, ...T13].join('|'), 'S4 main: T11, where bound, T12, T13 in order')
  ok(main.scenes.join('|') === [T11_SCENE, T12_SCENE].join('|'), 'S4 main: T11 + T12 scenes; lark 12-11c (a) no T13 scene on the not-done branch')
  // BETA M549 (Alex 12-11): 'Take care.' before the ask = Greg NOT done: parted, split still open, marker on Greg, 'Talk to Greg.'
  ok(main.s.split === null && main.s.parted && spineTarget(main.s) === 'greg', 'M549 Take care.: parted, the split stays open, marker on Greg (was split=main, greg-gate: a dead end)')
  const re = spineGregStart(main.s), reN = re && spineGregNode(re, { go: () => {}, split: () => {}, hub: () => {}, hubLabels: { a: '', b: '' } })
  ok(re?.seg === 'again' && reN!.line === AGAIN_OPENER && !reN!.scene && reN!.options.map(o => o.label).join('|') === [SPLIT_MAIN, SPLIT_ASK].join('|'), 'M549 a re-talk re-offers THE SPLIT (lark 12-11c (c) opener, Take care. / What is this place?)')
  ok(chooseSplit(main.s, 'main') === main.s, 'M549 a second goodbye changes nothing')
  const back = walk(main.s, [SPLIT_ASK, STAY_YES, 'Spirits?'])
  ok(back.lines.join('|') === [AGAIN_OPENER, ...T14, STAY, HUB_OPEN].join('|') && back.s.split === 'tour' && back.hub === 'spirits' && spineTarget(back.s) === 'tour' && spineQuest(back.s) === null, 'M549 re-talk > What is this place? > Lead on.: the same tour state as the normal path')
  ok(chooseSplit(back.s, 'main') === back.s, 'S4 the split is answered once (tour)')
  ok(walk(main.s, [SPLIT_MAIN]).s.parted && walk(main.s, [SPLIT_MAIN]).lines.join('|') === [AGAIN_OPENER, ...T13].join('|') && !walk(main.s, [SPLIT_MAIN]).scenes.length, 'M549 Take care. again: T13 again, still parted (never stranded)')
  const old = parseSpine({ ...g, split: 'main' })!
  ok(old.split === null && old.parted && spineTarget(old) === 'greg' && spineGregStart(old)?.seg === 'again', 'M549 an old save with split=main loads parted (un-stranded)')
  ok(!parseSpine(JSON.parse(JSON.stringify(g)))!.parted && parseSpine(JSON.parse(JSON.stringify(main.s)))!.parted, 'M549 parted survives the save')
  const tour = walk(g, [WHERE_ANSWER, SPLIT_ASK, STAY_YES, 'Spirits?'])
  ok(tour.lines.join('|') === ['', ...T11, WHERE_BOUND, ...T12, ...T14, STAY, HUB_OPEN].join('|'), 'S4 ask: T11, T12, T14, stay, the hub opener')
  ok(tour.scenes.includes(T14_SCENE) && tour.s.split === 'tour' && tour.hub === 'spirits', 'S4 Lead on: split=tour, the hub hands into the live Beat 1 (Spirits?)')
  ok(spineTarget(tour.s) === 'tour' && spineGregStart(tour.s) === null, 'S4 tour sub-state: the live Beat 1 + tour lead (no spine spot, no spine talk)')
  const no = walk(g, [WHERE_ANSWER, SPLIT_ASK, STAY_NO])
  ok(no.lines[no.lines.length - 1] === STAY_NO_PARTED && no.s.split === null && no.s.parted && spineTarget(no.s) === 'greg', 'M549 Another time.: parted too (was split=main: the same dead end); lark 12-11c (b) stay-no')
  // M536 (walk 4 N1) tracker never blank after the goodbye; M549: it points back at Greg (signed quest.b1.step.greg), not the arch
  ok(spineQuest(g) === null && spineQuest(main.s) === ACT4_QUEST_GREG && spineQuest(no.s) === ACT4_QUEST_GREG && spineQuest(tour.s) === null, 'M549 parted: quest line = Talk to Greg.; before the split / on the tour none')
  ok(ACT4_QUEST_GREG === gladeLineText('quest.b1.step.greg'), 'M549 Talk to Greg. = the signed quest.b1.step.greg word for word')
  ok(parseSpine(JSON.parse(JSON.stringify(tour.s)))!.split === 'tour' && parseSpine({ ...tour.s, split: 'x' })!.split === null && parseSpine(JSON.parse(JSON.stringify(g)))!.glade, 'S4 glade + split survive the save')
  ok(spineAt(5).glade && spineAt(5).split === 'tour', 'S4 spinejump past act 4 = through the gate, on the tour')
  // Greg never names Kael in act 4 (G6); Ather side: no em dashes, no semicolons
  const all = [T11_SCENE, ...T11, WHERE_BOUND, WHERE_ANSWER, ...T12, T12_SCENE, SPLIT_MAIN, SPLIT_ASK, ...T13, T13_SCENE, TAKECARE_BARK, ...T14, T14_SCENE, STAY, STAY_YES, STAY_NO, STAY_NO_LINE, HUB_OPEN, AGAIN_OPENER, STAY_NO_PARTED]
  ok(all.every(l => !/Kael|—|;/.test(l)), 'S4 no Kael, no em dash, no semicolon')
  if (existsSync(CANON)) {
    const md = readFileSync(CANON, 'utf8'), act4 = md.slice(md.indexOf('## ACT 4'), md.indexOf('## Counts'))
    const g4 = (l: string) => act4.includes(`GREG: ${l}\n`)
    // lark 12-11a replaced T12[1], T12_SCENE, TAKECARE_BARK, STAY_NO_LINE (signed 12-11; shared/lines-12-11a.test.ts diffs those four)
    ok(/T11 = MAIN/.test(md) && [...T11, WHERE_BOUND, T12[0], ...T13, ...T14, STAY].every(g4), 'S4 every Greg line word for word (12-03i ACT 4, T11 MAIN)')
    ok(act4.indexOf(`GREG: ${T11[0]}`) < act4.indexOf('**ALT'), 'S4 T11 = the MAIN pair (before the ALT)')
    ok([T11_SCENE, T13_SCENE, T14_SCENE].every(sc => act4.includes(`[SCENE: ${sc}]`)), 'S4 the 03i scenes word for word (T12\'s is 12-11a)')
    ok([WHERE_ANSWER, SPLIT_MAIN, SPLIT_ASK, STAY_YES, STAY_NO].every(o => act4.includes(`> ${o}\n`)), 'S4 the keeper\'s choices word for word')
  }
  if (existsSync(CANON_K)) ok(readFileSync(CANON_K, 'utf8').includes(`\`greg.t4.hub.open\` GREG: ${HUB_OPEN} *(new)*`), 'S4 greg.t4.hub.open word for word (12-03k)')
}

// (S3b) act 3: Kael's keys open the keeper's OWN courser (ruling athernyx 8b95b77): granted once from act 3, re-parked on get-out,
// kept in the save (parse round-trip), no courser before act 3, a junk save field reads as none
{
  const gate = { x: 100, z: -40, yaw: 0.5 }
  const f = freshSpine()
  ok(f.courser === null, 'S3b a newborn owns no courser')
  ok(grantCourser(f, gate) === f && grantCourser({ ...f, act: 2 }, gate).courser?.x === gate.x, 'S3b no courser in act 1; M522: granted from act 2 (at the Station)')
  const three: Spine = { ...f, act: 3, arrived: true, noteRead: true, inspected: true }
  const own = grantCourser(three, gate)
  ok(own !== three && JSON.stringify(own.courser) === JSON.stringify(gate), 'S3b act 3: the keys\' courser is granted, parked at the gate')
  ok(grantCourser(own, { x: 0, z: 0, yaw: 0 }) === own, 'S3b granted ONCE (a second grant changes nothing)')
  ok(parkCourser(own, { x: 100.2, z: -40.1, yaw: 0.51 }) === own, 'S3b a get-out where it already stands: same spine (no save write)')
  const moved = parkCourser(own, { x: 300, z: 20, yaw: 2 })
  ok(moved.courser?.x === 300 && moved.courser?.z === 20 && moved.courser?.yaw === 2, 'S3b got out elsewhere: parked there')
  ok(parkCourser(three, { x: 1, z: 1, yaw: 0 }) === three, 'S3b no courser of her own: nothing to park')
  const back = parseSpine(JSON.parse(JSON.stringify(moved)))
  ok(JSON.stringify(back?.courser) === JSON.stringify(moved.courser), 'S3b the save keeps the courser (reload: still hers, where she left it)')
  ok(parseSpine({ ...moved, courser: { x: 'a', z: 1, yaw: 0 } })?.courser === null && parseSpine({ ...moved, courser: undefined })?.courser === null, 'S3b a junk/missing courser field reads as none (old saves)')
  ok(canDrive(own, true) && !canDrive(own, false), 'S3b the keys still drive it (act 3)')
}

// (S3c) past act 3: a keeper with no courser (?spinejump past act 3 / a pre-s3b save) is granted it at the act-3 spot, once;
// a reload in acts 4+ seats her on foot by her own courser (none: the continent's own start)
{
  const gate = { x: 100, z: -40, yaw: 0.5 }
  for (const a of [4, 5, 6, 7] as const) {
    const j = spineAt(a), g = lateCourser(j, gate)
    ok(j.courser === null && JSON.stringify(g.courser) === JSON.stringify(gate), `S3c spinejump ${a}: no courser, then granted at the act-3 spot`)
    ok(lateCourser(g, { x: 0, z: 0, yaw: 0 }) === g, `S3c act ${a}: granted once (kept where she parked it)`)
    ok(spineLoadStart(j, false) === 'as-ever' && spineLoadStart(g, false) === 'by-courser' && spineLoadStart(g, true) === 'by-courser', `S3c act ${a} reload: by her courser when she owns one, else as ever`)
  }
  for (const a of [1, 2, 3] as const) { const j = spineAt(a); ok(lateCourser(j, gate) === j, `S3c act ${a}: no late grant (act 3 grants it itself)`) }
  const done = { ...spineAt(7), done: true }
  ok(lateCourser(done, gate) === done && spineLoadStart({ ...done, courser: gate }, false) === 'as-ever', 'S3c the spine finished: no grant, as ever')
}

console.log(fails ? `${fails}/${n} FAILED` : `spine: ${n} passed`)
process.exit(fails ? 1 : 0)
