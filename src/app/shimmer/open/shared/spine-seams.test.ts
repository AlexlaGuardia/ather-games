// BETA M402 s8: THE SPINE SEAMS (one keeper walking acts 1-7 end to end, scripts/m402-spine-walk-check.mts). Guards the s8 fixes:
//   1. First Steps (the old opening quest) never posts beside the spine's marker, except on Greg's tour (first-steps.ts)
//   2. the Rune Hold gate's E prompt is the continent's E-prompt row while in reach, not an 8 s caption (spine-gate.tsx + page)
//   3. act 7's start lines are said HELD (hud-say.ts hudSayHeld): said at mount, they wait for the keeper (hud-say-hold.test.ts)
// Run: npx tsx src/app/shimmer/open/shared/spine-seams.test.ts   (reads page SOURCE for 2-3: the pages cannot be imported under node)
import { readFileSync } from 'fs'
import { firstStepsUnderSpine } from '../ather/first-steps'
import { spineAt, spineLoadStart, spineSkipsStartCard, spineLeadsGuide } from './spine'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')

// 1. First Steps under the spine
ok(firstStepsUnderSpine(null), 'off the spine: First Steps as ever')
for (const n of [1, 2, 3, 4, 5, 6, 7] as const) ok(!firstStepsUnderSpine(spineAt(n)), `act ${n} (as it starts; 5-7 carry split 'tour'): no First Steps beside the spine`)
ok(!firstStepsUnderSpine({ ...spineAt(4), split: 'main' as const }), "act 4 'Take care.' (main): none")
ok(firstStepsUnderSpine({ ...spineAt(4), split: 'tour' as const }), "act 4 'Lead on.' (the tour): the live tour's First Steps")
ok(firstStepsUnderSpine({ ...spineAt(7), done: true }), 'the spine finished: as ever')
const ather = src('../ather/page.tsx')
ok(/postEntries\('first-steps', firstStepsUnderSpine\(getSpine\(\)\) \?/.test(ather), 'the Ather page posts First Steps through firstStepsUnderSpine')

// 1b. Greg's old diamond never stands beside the spine (12-04 hub: it stayed on Greg after act 5's ask)
const ufs = src('../ather/use-first-steps.ts')
ok(/const gregStep = \(\) => \{ if \(tutGuide\(\)\.on\) return false; if \(!firstStepsUnderSpine\(getSpine\(\)\)\) return false;/.test(ufs), "Greg's diamond yields to the spine (use-first-steps gregStep)")

// 2. the gate prompt
const gate = src('../continent/spine-gate.tsx'), cont = src('../continent/page.tsx')
ok(!/hudSay\(/.test(gate), 'spine-gate.tsx says nothing on the message line (no fading caption)')
ok(/onReach=\{setGateReach\}/.test(cont) && /gateReach && spine && spine\.act >= 4[^\n]*padPrompt\(GATE_E/.test(cont), 'the continent shows GATE_E in its prompt row while in reach')

// 3. act 7's lines held
ok(/hudSayHeld\(MAP_LINGSTON, 'info', 6\); hudSayHeld\(ATC_QUEST, 'caption'\)/.test(ather), "act 7's start lines are said held")

// 4. s8c: a RELOAD on the continent (no ?at=) seats a spine keeper the way her act wants
ok(spineLoadStart(null, false) === 'as-ever' && spineLoadStart(null, true) === 'as-ever', "off the spine: the continent's own start")
ok(spineLoadStart(spineAt(1), false) === 'on-foot' && spineLoadStart(spineAt(2), true) === 'on-foot', 'acts 1-2 (walked, Kael\'s car): on foot, whatever was noted')
ok(spineLoadStart({ ...spineAt(2), courser: { x: 1, z: 2, yaw: 0 } }, false) === 'by-courser' && spineLoadStart({ ...spineAt(2), courser: { x: 1, z: 2, yaw: 0 } }, true) === 'by-courser', 'M522 s3: act 2 with her courser (the drive): by the courser where she parked it, wheel or not')
ok(spineLoadStart({ ...spineAt(1), courser: { x: 1, z: 2, yaw: 0 } }, false) === 'on-foot', 'act 1 stays on foot whatever the save says')
ok(spineLoadStart(spineAt(3), false) === 'by-courser', 'act 3 before the drive, on foot when the page went: by the Courser (T8\'s prompt waits)')
ok(spineLoadStart(spineAt(3), true) === 'as-ever', 'act 3 at the wheel when the page went: stays at the wheel')
ok(spineLoadStart({ ...spineAt(3), drove: true }, false) === 'as-ever', 'act 3 after the drive: as ever')
for (const n of [4, 5, 6, 7] as const) ok(spineLoadStart(spineAt(n), false) === 'as-ever', `act ${n} with no courser: as ever`)
for (const n of [4, 5, 6, 7] as const) ok(spineLoadStart({ ...spineAt(n), courser: { x: 1, z: 2, yaw: 0 } }, false) === 'by-courser', `act ${n} (s3c): on foot by her own courser`)
ok(/courserLate\(R\)[^\n]*\n\s*const how = spineLoadStart/.test(cont), 's3c: the reload seat grants a late courser BEFORE it decides')
ok(spineLoadStart({ ...spineAt(2), done: true }, false) === 'as-ever', 'the spine finished: as ever')
// M422: every load runs the seat (an ?at= arrival only places its courser: `arrived`, after the mount strips ?at=)
ok(/const loadSeat = useRef\(typeof window !== 'undefined'\)/.test(cont) && /const arrived = useRef\(typeof window !== 'undefined' && new URLSearchParams\(window\.location\.search\)\.has\('at'\)\)/.test(cont) && /if \(arrived\.current\) \{[\s\S]{0,300}has\('at'\)\) return false[\s\S]{0,80}return true/.test(cont) && /const how = spineLoadStart\(spineNow0\(\), courserWheelWas\(\)\)/.test(cont) && /how === 'by-courser'\) \{ const k = ownCourserSpot\(R/.test(cont) && /how === 'as-ever'\) return[\s\S]{0,400}mode\.current = 'foot'/.test(cont), 'the continent reads spineLoadStart at a load with no ?at= and stands her on foot')
ok(/if \(loadSeat\.current && spineNow0\(\)\) \{ if \(spineSeatAtLoad\(\)\) loadSeat\.current = false \}[^\n]*\n\s*else courserTick\(/.test(cont), 'decided on the first HUD tick (the store reads the save by then), before courserTick notes the wheel')
const cour = src('../continent/spine-courser.ts')
ok(/setSpineRunning\(!e\.onFoot\); noteWheel\(!e\.onFoot\)/.test(cour), 'act 3 notes the wheel for the tab (courserTick)')
// 5. s8c: the road-start card never on the spine (it hid the whole HUD after a reload)
ok(!spineSkipsStartCard(null) && spineSkipsStartCard(spineAt(1)) && spineSkipsStartCard(spineAt(4)), 'the start card: off the spine as ever, never on it')
ok(/has\('at'\) \|\| spineSkipsStartCard\(spineNow0\(\)\)\) setStarted\(true\)/.test(cont), 'the continent skips the start card on the spine')

// 6. s8d: the spine leads the guide where it has no spot (act 5 after the ask: the old 'gate-ask' '!' yielded nowhere)
ok(!spineLeadsGuide(null), 'off the spine: the old director as ever')
ok(spineLeadsGuide({ ...spineAt(5), asked: true }), "act 5 after the ask: the spine leads (no 'gate-ask' '!' on Greg)")
for (const n of [1, 2, 3, 6, 7] as const) ok(spineLeadsGuide(spineAt(n)), `act ${n}: the spine leads`)
ok(spineLeadsGuide({ ...spineAt(4), split: null }) && spineLeadsGuide({ ...spineAt(4), split: 'main' as const }), 'act 4 before the split / main: the spine leads')
ok(!spineLeadsGuide({ ...spineAt(4), split: 'tour' as const }), "act 4 'Lead on.' (the tour): the live director leads")
ok(!spineLeadsGuide({ ...spineAt(7), done: true }), 'the spine finished: the old director as ever')
const atherSrc = src('../ather/page.tsx')
ok(/if \(spineFlagOn\(\) && spineLeadsGuide\(getSpine\(\)\)\) \{ if \(tutGuide\(\)\.on\) setTutGuide\(TUT_OFF\); return \}/.test(atherSrc), 'the Ather director yields to spineLeadsGuide (flag on)')

console.log(fails.length ? `FAIL ${fails.length}\n  ${fails.join('\n  ')}` : `ALL PASS ${pass}`)
process.exit(fails.length ? 1 : 0)
