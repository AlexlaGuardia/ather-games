// BETA M521 (M510 walk 2 fixes): npx tsx src/app/shimmer/open/continent/m521-walk2.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { COURSE_GATE_CARD, GATE_CARD_DELAY_S, gateCardOn } from '../shared/course-gate-lines'
import { gemGlow, gemTalk, setGemTalk } from '../shared/morel'
import { T5_SCENE, T5_NARRATION } from '../shared/spine-yard-lines'
import { freshOpen, stepOpen, repeaterOut, openingHoldsDoor, morelSpeaks, HOLD_S, MENU_MIN_S, type OpenState } from './station-open'
import { questDistLabel, HERE_M } from '../shared/quest-distance'
import { spineQuest, spineAt } from '../shared/spine'
import { ACT2_QUEST_YARD } from '../shared/act2-quest-lines'
import { ACT2_QUEST_DRIVE } from '../shared/act2-courser-lines'
import { T5_QUEST } from '../shared/spine-yard-lines'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')

// (1) the Station's door holds while the opening is on / due
ok(openingHoldsDoor({ station: true, due: true }), '(1) E at the Station door during the opening: held')
ok(!openingHoldsDoor({ station: true, due: false }), '(1) after the opening: the door opens her talk')
ok(!openingHoldsDoor({ station: false, due: true }), '(1) another door is not the opening\'s')
const page = src('./page.tsx')
ok(/openingHoldsDoor\(\{ station: key === 'front:station' \|\| key === STATION_DOOR, due: openingDueRef\.current \}\)\) return/.test(page), '(1) openDoor asks the rule first')
ok(/<MarketView [^\n]*!openingDue\}/.test(page) && /<StationHall [^\n]*!openingDue\}/.test(page), '(1) no door / counter prompt during the opening')

// (2) act 2 before the yard has a quest line
const a2 = spineAt(2)
ok(a2.act === 2 && !a2.arrived && spineQuest(a2) === ACT2_QUEST_DRIVE, `(2) act 2, not at the yard: "${spineQuest(a2)}" (M522: 12-09c's 'Drive to the yard.' replaced 09b's line)`)
ok(spineQuest({ ...a2, arrived: true }) === T5_QUEST, '(2) at the yard: T5 takes over')
// lark 12-09b, SIGNED (hub 12-09): every wired line word for word against the canon file
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-09b.md'
if (existsSync(F)) {
  const B = readFileSync(F, 'utf8'), row = (key: string) => B.split('\n').find(l => l.startsWith(`| \`${key}\``))?.split('|').map(c => c.trim()) ?? []
  ok(row('act2:quest-go')[3] === `QUEST: ${ACT2_QUEST_YARD}`, `(2) act2:quest-go MAIN word for word ("${row('act2:quest-go')[3]}")`)
  ok(row('station:course-gate-card')[3] === COURSE_GATE_CARD, `(a) course-gate-card MAIN word for word ("${row('station:course-gate-card')[3]}")`)
  ok(row('yard:arrive')[3] === `[NARRATOR BOX] ${T5_SCENE} ${T5_NARRATION}`, '(c) the yard box = signed T5 scene + narration, in order')
} else console.log('(lark 12-09b not on this box: canon rows skipped)')
const yardSrc = src('./spine-yard.tsx')
ok(/const t5Box = \(\) => `\$\{sceneFor\(T5_SCENE, spineKeeperName\(\)\)\} \$\{T5_NARRATION\}`/.test(yardSrc) && /hudSay\(t5Box\(\), 'caption', 10\)/.test(yardSrc) && !/T5_QUEST/.test(yardSrc), '(c) ONE box at the yard, the quest on the tracker only')   // M523 s4: M521 s2 moved the box text into t5Box()
// (a) the gate card
ok(!gateCardOn({ armedS: GATE_CARD_DELAY_S - 0.1, counting: false, running: false }), '(a) not in the first ~4 s (a keeper already walking in never sees it)')
ok(gateCardOn({ armedS: GATE_CARD_DELAY_S, counting: false, running: false }), '(a) armed, standing: the card')
ok(!gateCardOn({ armedS: 30, counting: true, running: false }) && !gateCardOn({ armedS: 30, counting: false, running: true }), '(a) the 3-2-1 / the run clears it')
// (d) Morel: the gem lit while his line is up; the X card waits
ok(morelSpeaks('menu', false) && !morelSpeaks('menu', true) && !morelSpeaks('harbor', false), '(d) the gem lights for Morel\'s line only, not while held')
ok(gemGlow(0) === 0, '(d) gem dark at rest'); setGemTalk(true); ok(gemGlow(0) === 1 && gemTalk(), '(d) Morel speaking: the gem full'); setGemTalk(false)
{ let g: OpenState = { ...freshOpen(true), step: 'glove', t: 0, hold: 0 }
  for (let i = 0; i < 400; i++) g = stepOpen(g, { dt: 0.1, moved: 0, turn: 0, o: false, x: false, home: false })
  ok(g.step === 'glove', `(X) 40 s with no X: the X card still waits (${g.step})`)
  g = stepOpen(g, { dt: 0.1, moved: 0, turn: 0, o: false, x: true, home: false }); ok(g.step === 'hand', '(X) X: on to open-hand') }

// (4) N5: the Repeater is handed over with her line, not under the Options menu
const menuStep: OpenState = { ...freshOpen(false), step: 'menu', t: MENU_MIN_S + 0.1, hold: 0 }
let s = stepOpen(menuStep, { dt: 0.016, moved: 0, turn: 0, o: true, home: false, menu: false })
ok(s.step === 'repeater' && s.hold === HOLD_S && !repeaterOut(s), '(4) O steps to open-repeater under the hold: no gun yet')
s = stepOpen(s, { dt: 0.1, moved: 0, turn: 0, o: false, home: false, menu: true })
ok(!repeaterOut(s), '(4) the menu still up: no gun, no fire hint under it')
for (let i = 0; i < 40; i++) s = stepOpen(s, { dt: 0.05, moved: 0, turn: 0, o: false, home: false, menu: false })
ok(s.step === 'repeater' || repeaterOut(s), '(4) the menu shut, the beat out')
ok(repeaterOut(s), '(4) ...her line is up: the Repeater is in hand')
ok(repeaterOut({ ...s, step: 'exit-1', hold: 1 }), '(4) past open-repeater it stays in hand under any hold')
// (4) N4: Esc on Kael's note closes the note and spends the Esc; a talk's Esc is spent too
const yard = src('./spine-yard.tsx')
ok(/if \(e\.code !== 'Escape' \|\| e\.repeat \|\| escForOptions\(e\)\) return; spendEsc\(e\); close\(\)/.test(yard), '(4) Esc on the note: close it, spend the Esc')
ok(/spendEsc\(e\); leftTalk\(\); setTalk\(null\)/.test(page) && /useOptionsKeys\([^\n]*\|\| !!talk\)/.test(page), '(4) a talk is busy for the menu, and its Esc is spent')
ok(/spent: spentEsc\.has\(e\)/.test(src('../options.tsx')), '(4) the menu\'s wait asks whether the Esc was spent')

// (6) the quest line's distance
ok(questDistLabel(0.022) === '22 m', `(6) 22 m from the counter reads metres, not 'here' (${questDistLabel(0.022)})`)
ok(questDistLabel((HERE_M - 1) / 1000) === 'here', '(6) within reach: here')
ok(questDistLabel(HERE_M / 1000) !== 'here', '(6) the reach is a hard edge')
ok(questDistLabel(1.4) === '1.4 km', '(6) 1.4 km reads km')
ok(questDistLabel(0.999) === '999 m', '(6) under a km reads metres')
ok(questDistLabel(null) === null, '(6) no spot: no distance (it read here)')
ok(/return \{ text, km: null, turn: 0 \}/.test(page), '(6) the spine line with no spot passes null')
ok(/\[R, stationTalker, hallTalker\]\)   \/\/ M523 F1/.test(page) && /setSpineSpotOver/.test(page), "(6) Veyra's spot survives the opening's unmount (M523 F1: the walking figure rides an overlay spot)")   // M523 s4: was the [.., opening] dep (pre-M523 F1)

// (7) Kael's note body is padded clear of its title plaque
ok(/dataPanel="kael-note" bodyClass="px-5 pt-7/.test(yard), '(7) the note body clears the plaque (pt-7)')

console.log(fails ? `m521-walk2.test: ${fails} FAIL` : 'm521-walk2.test: PASS'); process.exit(fails ? 1 : 0)
