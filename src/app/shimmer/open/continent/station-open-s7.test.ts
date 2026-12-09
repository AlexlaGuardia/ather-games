// Run: npx tsx src/app/shimmer/open/continent/station-open-s7.test.ts   (BETA M432 s7, hub 12-09 review of the s6 shots)
// (a) the course's Repeater is DRAWN from Veyra's hand-over: fpRigView takes the course gun, FpGun gets it, the free mitts hide.
// (b) leaving the slow verdict without an answer (Esc / off foot) = "> Later.": runLater + her course-later line.
import { readFileSync } from 'node:fs'
import { fpRigView } from './fp-rig'
import { STOWED, type Stance } from '../shared/stance'
import { leaveSpineTalk, freshSpine, finishRun, heardIntro, courseOpen, spineQuest, COURSE_PAR, type Spine } from '../shared/spine'
import { ACT1_QUEST_COURSE } from '../shared/act1-quest-lines'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// (a) the course gun in hand
const W: Stance = { kind: 'weapon', which: 0 }, I: Stance = { kind: 'item', slot: 0 }
const c = fpRigView(STOWED, null, true, false, 'repeater')
ok(c.gunId === 'repeater', 'a course Repeater in hand: FpGun draws it')
ok(c.hidden && !c.holding, 'the free mitts hide (FpGun draws its own)')
const ci = fpRigView(I, 'acorn', true, false, 'repeater')
ok(ci.gunId === 'repeater' && !ci.holding, 'over a hotbar item: the course gun wins, no item presented')
ok(fpRigView(W, 'charred-rifle', true, false, 'repeater').gunId === 'repeater', 'over a drawn gun: the course gun is what fires on the course')
ok(fpRigView(STOWED, null, false, false, 'repeater').gunId === null, 'at the wheel: no gun')
ok(fpRigView(STOWED, null, true, true, 'repeater').gunId === null, 'a rack gun in hand: the range owns the view')
ok(fpRigView(STOWED, null, true, false).gunId === null && !fpRigView(STOWED, null, true, false).hidden, 'no course gun: as before (hands show, nothing held)')
// the page passes it (a wiring read: the bug was the page never asking)
const page = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')
const rig = page.slice(page.indexOf('function stepFpRig'), page.indexOf('const FERRY_FARE'))
ok(/courseHand\(\)/.test(rig) && /rangeHolds\(\), ch\?\.id \?\? null\)/.test(rig), 'stepFpRig reads courseHand() into fpRigView')
const view = readFileSync(new URL('./station-course-view.tsx', import.meta.url), 'utf8')
ok(/courseHandNow = \{ id: G\.gun\.id/.test(view) && /courseHandNow = null/.test(view), 'the course publishes the gun in hand and clears it on unmount')

// (b) walking off the slow verdict
const slow = (): Spine => finishRun(heardIntro(freshSpine()), COURSE_PAR + 20)
const s0 = slow()
ok(s0.verdict === 'slow' && !courseOpen(s0), 'setup: a slow run waits at the desk')
const n = leaveSpineTalk(s0, 'again')
ok(!!n && n.verdict === null && n.act === 1 && courseOpen(n) && n.runs === 1, 'Esc out of the slow verdict = Later: verdict heard, the course open, act 1')
ok(!!n && spineQuest(n) === ACT1_QUEST_COURSE, `the tracker resets to '${ACT1_QUEST_COURSE}'`)
ok(leaveSpineTalk(s0, 'intro') === null && leaveSpineTalk(s0, 'close') === null && leaveSpineTalk(s0, undefined) === null, 'other talks: leaving changes nothing')
ok(leaveSpineTalk(null, 'again') === null, 'no spine: nothing')
ok(leaveSpineTalk(finishRun(heardIntro(freshSpine()), COURSE_PAR - 5), 'again') === null, 'a passed run is not a slow verdict')
// the page wires it on both exits and says the signed line
const leave = page.slice(page.indexOf('const leftTalk = useCallback'), page.indexOf('const gunHud = useGunHud()'))
ok(/leaveSpineTalk\(spineNow0\(\), t\?\.spine\?\.end\)/.test(leave) && /hudSay\(`\$\{VEYRA_NAME\}: \$\{COURSE_LATER\}`/.test(leave), 'leftTalk = leaveSpineTalk + the course-later caption')
ok((leave.match(/leftTalk\(\); setTalk\(null\)/g) ?? []).length === 2, 'Esc and off-foot both run leftTalk')

console.log(`station-open-s7: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
