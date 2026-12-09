// Run: npx tsx src/app/shimmer/open/shared/lines-12-09a.test.ts   (BETA M432 s6: lark 12-09a, the newborn opening's second pass)
// SIGNED by Alex 2026-12-09, all MAIN (athernyx 2056657), with rulings (b) the X card only if the newborn's glove holds a cast,
// (e) "Later." = free to leave. Every MAIN cell is read from the canon file and matched against what the game shows.
import { existsSync, readFileSync } from 'node:fs'
import * as L from './station-open-lines'
import * as C from './station-course-lines'
import * as Q from './act1-quest-lines'
import { OPEN_LINE, OPEN_ORDER, cardOf, gloveCardOn, freshOpen, stepOpen, repeaterOut, walking, readS, GLOVE_S, MENU_MIN_S, type OpenState, type OpenInput } from '../continent/station-open'
import { freshSpine, finishRun, heardIntro, runAgain, runLater, spineQuest, courseOpen, COURSE_PAR, fmtPar } from './spine'
import { creationOptions } from '../../play3d/birth-pick'
import { RUNES } from '../../play3d/birth/runes.data'
import { castForMove } from '../../play3d/cast'
import { castsHere, castMoves, moveOfWord } from './casting'
import { gloveWith, getLoadout } from './loadout'

let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-09a.md'
if (!existsSync(F)) { console.log('(lark 12-09a not on this box: skipped)'); process.exit(0) }
const B = readFileSync(F, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-09[^\n]*all MAIN/.test(B), '12-09a: signed, all MAIN')
const row = (key: string) => {
  const l = B.split('\n').find(x => x.startsWith(`| \`${key}\``))
  if (!l) throw new Error(`no row ${key}`)
  return l.split('|').slice(1, -1).map(c => c.trim())
}
const ticks = (c: string) => [...c.matchAll(/`([^`]+)`/g)].map(m => m[1])
/** a spoken MAIN cell, 'VEYRA: line' / 'MOREL: line' (a trailing '(...)' note is not the line) */
const said = (key: string) => { const m = /^(VEYRA|MOREL): (.+?)(?: \([^)]*\))?$/.exec(row(key)[2]); if (!m) throw new Error(`no speaker in ${key}`); return { who: m[1].toLowerCase(), line: m[2] } }

// ── the spoken lines, word for word, each on its step, with its speaker
const SPOKEN: [string, string, string][] = [['station:open-2', 'open-2', L.OPEN_2], ['station:open-look-done', 'look-done', L.OPEN_LOOK_DONE],
  ['station:open-harbor', 'harbor', L.OPEN_HARBOR], ['station:open-glove', 'glove', L.OPEN_GLOVE], ['station:open-hand', 'hand', L.OPEN_HAND],
  ['station:open-menu', 'menu', L.OPEN_MENU], ['station:open-repeater', 'repeater', L.OPEN_REPEATER], ['station:open-exit-1', 'exit-1', L.OPEN_EXIT_1],
  ['station:open-exit-2', 'exit-2', L.OPEN_EXIT_2], ['station:open-exit-3', 'exit-3', L.OPEN_EXIT_3]]
for (const [key, step, line] of SPOKEN) {
  const s = said(key)
  ok(s.line === line, `${key}: MAIN "${s.line}" vs game "${line}"`)
  const o = OPEN_LINE[step as keyof typeof OPEN_LINE]
  ok(o?.line === s.line && o.who === s.who, `${key}: on step ${step}, said by ${s.who} (${JSON.stringify(o)})`)
}
ok(said('station:open-menu').who === 'morel', 'open-menu is MOREL')
ok(said('station:course-later').line === C.COURSE_LATER, `course-later "${C.COURSE_LATER}"`)
// the batch's order: ..., look-done, harbor, glove (+ card), hand, menu (+ card), (menu closes) repeater, exit-1, exit-2, exit-3
ok(OPEN_ORDER.join() === 'open-1,open-2,move,move-done,look,look-done,harbor,glove,hand,menu,repeater,exit-1,exit-2,exit-3,walk,done', `order ${OPEN_ORDER.join()}`)
// the briefing's par is the game's par, as the HUD writes it
ok(L.OPEN_EXIT_2.includes(fmtPar(COURSE_PAR)) && C.COURSE_LATER.includes(fmtPar(COURSE_PAR)), `par ${fmtPar(COURSE_PAR)} in exit-2 + course-later`)

// ── (b) the glove cards: keyboard (the BOUND key quoted) + pad (the RB + LB chord, by the pad's family)
ok(ticks(row('station:open-glove-card')[2])[0] === L.gloveCardKey('X'), `X card "${L.gloveCardKey('X')}"`)
ok(ticks(row('station:open-glove-card-pad')[2])[0] === L.gloveCardPad('xbox') && L.gloveCardPad(null) === L.gloveCardPad('xbox'), `pad X card "${L.gloveCardPad('xbox')}"`)
ok(L.gloveCardPad('playstation') === 'Press "R1" and "L1" together to cast', `PS names "${L.gloveCardPad('playstation')}"`)
// ruling (b): the card shows only for a glove that holds a cast; with none the glove line stays, as mood, on a timer
ok(cardOf('glove', true) === 'glove' && cardOf('glove', false) === null, 'the X card only with a cast on the glove')
ok(!gloveCardOn(null) && gloveCardOn('gate'), 'gloveCardOn: a blank glove = no card')
// every birth a newborn can pick has a default signature (the kit's first ultimate) that casts out here: the card ships
const runes = RUNES.filter(r => !r.lostState).map(r => r.id)   // the birth carousel's wheel excludes the lost states (runes.data runesOf)
ok(runes.length >= 15, `${runes.length} creatable births`)
for (const b of runes) {
  const u = creationOptions(b, 'ultimate')[0]
  const l = gloveWith(getLoadout(), u), sig = castMoves(l, b).signature
  ok(!!u && sig === u.id && castsHere(castForMove(sig!)) && gloveCardOn(sig), `${b}: default glove word ${u?.id} casts on X`)
}
ok(moveOfWord(null) === null && !gloveCardOn(castMoves(getLoadout(), null).signature), 'the blank starter glove (no kit) shows no card')

// the glove step: with the card it waits on X (after the line has been up MENU_MIN_S) or its own timeout; without, a timed line
const idle: OpenInput = { dt: 0.1, moved: 0, turn: 0, o: false, home: false }
const at = (step: OpenState['step'], glove: boolean, t = 0): OpenState => ({ ...freshOpen(glove), step, t, hold: 0 })
const run = (s: OpenState, n: number, i: Partial<OpenInput> = {}) => { for (let k = 0; k < n; k++) s = stepOpen(s, { ...idle, ...i }); return s }
ok(run(at('glove', true), Math.ceil(readS(L.OPEN_GLOVE) / 0.1) + 2).step === 'glove', 'with the card: the line alone does not move on (waits on X)')
ok(stepOpen(at('glove', true, MENU_MIN_S + 0.1), { ...idle, x: true }).step === 'hand', 'X pressed -> open-hand')
ok(stepOpen(at('glove', true, 0.1), { ...idle, x: true }).step === 'glove', 'an X before the line is up does not skip it')
ok(run(at('glove', true), Math.ceil(GLOVE_S / 0.1) * 4).step === 'glove', 'M521 (Alex 12-09): never pressed, the X card WAITS for X (was: timed out to open-hand)')
ok(run(at('glove', false), Math.ceil(readS(L.OPEN_GLOVE) / 0.1) + 2).step === 'hand', 'no card: the glove line times out to open-hand')
ok(stepOpen(at('hand', true, 1), { ...idle, x: true }).step === 'hand', 'X means nothing off the glove step')

// ── (c) the Repeater: in hand from open-repeater on, never before
ok(OPEN_ORDER.every(s => repeaterOut(at(s, true)) === (OPEN_ORDER.indexOf(s) >= OPEN_ORDER.indexOf('repeater'))), 'repeaterOut from open-repeater on')
ok(!walking(at('exit-2', true)) && walking(at('exit-3', true)), 'she turns for the door on exit-3')

// ── (e) "> Again." / "> Later." after a slow run; (f) the act-1 quest line
const ch = ticks(row('station:course-slow-choice')[2]).map(x => x.replace(/^> /, ''))
ok(ch.join('|') === `${C.T3_AGAIN}|${C.T3_LATER}`, `choice row ${ch.join(' / ')}`)
const qRun = row('act1:quest-run')[2].replace(/^QUEST: /, ''), qBack = row('act1:quest-back')[2].replace(/^QUEST: /, '')
ok(qRun === Q.ACT1_QUEST_COURSE && qBack === Q.ACT1_QUEST_COUNTER, `quest lines "${Q.ACT1_QUEST_COURSE}" / "${Q.ACT1_QUEST_COUNTER}"`)
const s0 = freshSpine()
ok(spineQuest(s0) === null, 'before the briefing: no quest line')
const s1 = heardIntro(s0)
ok(spineQuest(s1) === Q.ACT1_QUEST_COURSE, 'briefing heard: Run the course. (on by default now)')
const slow = finishRun(s1, COURSE_PAR + 10)
ok(spineQuest(slow) === Q.ACT1_QUEST_COUNTER && !courseOpen(slow), 'a slow run: Back to Veyra\'s counter., the course shut till she answers')
const later = runLater(slow)
ok(spineQuest(later) === Q.ACT1_QUEST_COURSE && courseOpen(later) && later.act === 1 && later.runs === 1, 'Later: free to leave, the course waits, Run the course. again')
ok(JSON.stringify(later) === JSON.stringify(runAgain(slow)), 'Later clears the verdict as Again does')
const pass1 = finishRun(s1, COURSE_PAR - 5)
ok(runLater(pass1) === pass1, 'Later does nothing to a pass')
ok(spineQuest(pass1) === Q.ACT1_QUEST_COUNTER, 'a pass: Back to Veyra\'s counter.')

// ── (g) the counter prompt
ok(row('station:counter-prompt')[2] === C.COUNTER_PROMPT, `counter prompt "${C.COUNTER_PROMPT}"`)

// ── the wiring, read from the source (the page / views are client components tsx cannot run)
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const page = src('../continent/page.tsx'), hall = src('../continent/station-hall.tsx'), mkt = src('../business/market-view.tsx'), cv = src('../continent/station-course-view.tsx'), ov = src('../continent/station-open-view.tsx')
ok(/options: lastLine && v\.end === 'again' \? \[go, later\] : \[go\]/.test(page) && /putSpine\(runLater\(s\)\)/.test(page) && /line: COURSE_LATER/.test(page), 'page: the slow verdict ends on Again / Later; Later = runLater + course-later')
ok(/objective=\{talk \? null : objective\}/.test(page), 'page: the quest line waits out a talk (it drew over > Later.)')
ok(!/act1q/.test(page) && /spineQuest\(spine\)/.test(page), 'page: the act-1 quest line is on for every keeper (no ?act1q)')
ok(/hudSay\(COUNTER_PROMPT, 'item'\)/.test(hall) && !/Veyra · E to talk/.test(hall), 'hall: the counter says E · Talk to Veyra')
ok(/enabledRef\.current && !skip\?\.\(\)/.test(mkt) && /skip=\{atVeyraCounter\}/.test(page), 'the Station door stays quiet at her counter')
ok(/\(armed \|\| handed\) && !gun\.current/.test(cv) && /handed && s\.runs === 0/.test(cv), 'course: the Repeater + its HUD line from the hand-over')
ok(/sfx\('course-buzzer'\)/.test(cv), 'course: the buzzer at the end of the count')
ok(/freshOpen\(gloveCardOn\(castMoves\(getLoadout\(\), null\)\.signature\)\)/.test(ov), 'opening: the X card gated on the glove')
ok(!/Happy to\. Settings|Then the clock\. I'll be|A harbor-master likes|Get the feel of your feet|\[station:quest-/.test(src('./station-open-lines.ts') + src('./act1-quest-lines.ts') + page), 'no superseded 05c line / placeholder key left')

console.log(`lines-12-09a: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
