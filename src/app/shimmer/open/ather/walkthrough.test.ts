// Run: npx tsx src/app/shimmer/open/ather/walkthrough.test.ts
// BETA M351 s1: the guided walkthrough's lock-step (walkthrough.ts). Only the ONE allowed input completes a step; every other key /
// click is swallowed; Esc ends the block; the last step saves the block done (Tut.walk); the director's 'walk' beat sits between
// Greg's send and Bonn; the lines are lark batch 12-01d MAIN word for word (athernyx 8bb05b3, UNSIGNED; SKIP where canon is absent).
import { existsSync, readFileSync } from 'node:fs'
import { WALK_PACK, WALK_LINES, decide, stepAfter, walkDone, markWalkDone, type WalkInput } from './walkthrough'
import { freshTut, parseTut } from './glade-tutorial'
import { currentBeat, seedTutAt, SCRIPT } from './tutorial-script'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`FAIL ${m}`) } }
const key = (code: string): WalkInput => ({ kind: 'key', code })
const B = WALK_PACK
const idx = (id: string) => B.steps.findIndex(s => s.id === id)

ok(B.steps.map(s => s.id).join() === 'W1,W2,W3,W4,W5', 'the pack block = W1-W5 in order')
// W1: only I registers (and the page still gets it: I opens the pack itself)
for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyM', 'KeyE', 'KeyJ', 'KeyU', 'Space', 'KeyR', 'Digit1', 'Tab', 'KeyO'])
  ok(decide(B, 0, key(c)).to === 'block' && !decide(B, 0, key(c)).pass, `W1: ${c} is swallowed`)
ok(decide(B, 0, key('KeyI')).to === 'next' && decide(B, 0, key('KeyI')).pass, 'W1: I completes it and reaches the page')
ok(decide(B, 0, { kind: 'click', hit: null }).to === 'block', 'W1: a click on the world is swallowed')
ok(decide(B, 0, { kind: 'click', hit: 'journal-tab' }).to === 'block', 'W1: the Journal tab is not live yet')
// W2: advance by E / click on the talk box; I (close the pack) does nothing
ok(decide(B, 1, key('KeyE')).to === 'next' && !decide(B, 1, key('KeyE')).pass, 'W2: E advances (consumed)')
ok(decide(B, 1, { kind: 'click', hit: 'advance' }).to === 'next', 'W2: a click on the line advances')
ok(decide(B, 1, key('KeyI')).to === 'block' && decide(B, 1, key('KeyJ')).to === 'block', 'W2: I / J are swallowed (the pack stays open on the Bag)')
// W3: only the Journal tab (click, or J) registers; the click still lands on the tab
ok(decide(B, 2, { kind: 'click', hit: 'journal-tab' }).to === 'next' && decide(B, 2, { kind: 'click', hit: 'journal-tab' }).pass, 'W3: the Journal tab click completes it and reaches the tab')
ok(decide(B, 2, key('KeyJ')).to === 'next' && decide(B, 2, key('KeyJ')).pass, 'W3: J too')
ok(decide(B, 2, key('KeyE')).to === 'block' && decide(B, 2, { kind: 'click', hit: 'advance' }).to === 'block' && decide(B, 2, key('ArrowRight')).to === 'block', 'W3: E / the talk box / arrows are swallowed')
ok(B.steps[2].glow === 'journal-tab' && !B.steps[2].line, 'W3: the tab glows, no line (the glow is the instruction)')
// W4, W5
ok(decide(B, 3, key('KeyE')).to === 'next' && B.steps[3].glow === 'quest-line', 'W4: E advances; the quest line glows')
ok(decide(B, 4, { kind: 'click', hit: 'quest-line' }).to === 'next' && decide(B, 4, { kind: 'click', hit: 'quest-line' }).pass, 'W5: a click on the quest line completes it and lands')
ok(stepAfter(B, 4, decide(B, 4, key('KeyE'))) === null, 'W5 is the last: the block is over after it')
// Esc ends the block at any step, never passes on
for (let i = 0; i < B.steps.length; i++) { const v = decide(B, i, key('Escape')); ok(v.to === 'end' && !v.pass && stepAfter(B, i, v) === null, `Esc at ${B.steps[i].id} ends the block`) }
ok(stepAfter(B, 1, decide(B, 1, key('KeyW'))) === 1, 'a swallowed key leaves the step where it is')
// walk the whole block with the allowed inputs only
let i: number | null = 0
for (const inp of [key('KeyW'), key('KeyI'), key('KeyM'), key('KeyE'), { kind: 'click', hit: null } as WalkInput, { kind: 'click', hit: 'journal-tab' } as WalkInput, key('KeyE'), key('KeyD'), { kind: 'click', hit: 'quest-line' } as WalkInput]) {
  if (i === null) break
  i = stepAfter(B, i, decide(B, i, inp))
}
ok(i === null, 'the allowed inputs walk W1 -> W5 to the end; the others in between change nothing')

// the save
const t0 = { ...freshTut(), greg: { welcome: true, moglins: true, spirits: true, wilds: true } }
ok(!walkDone(t0, 'pack') && walkDone(markWalkDone(t0, 'pack'), 'pack'), 'markWalkDone saves the block')
const t1 = markWalkDone(t0, 'pack')
ok(markWalkDone(t1, 'pack') === t1, 'done twice = the same object (no re-save)')
ok(parseTut(JSON.parse(JSON.stringify(t1)))?.walk?.pack === 'done', 'the block survives the save round trip')
ok(parseTut(JSON.parse(JSON.stringify(t0)))?.walk === undefined, 'a save without it reads as still owed')
// the director: Greg's send -> 'walk' -> Bonn (a trail, its head carries the '!')
const C = { zone: 'glade' as const, cutscene: false, mapSeen: true, arrowDone: false }
ok(currentBeat(t0, C)?.id === 'walk', `Greg's send done: the walkthrough beat (${currentBeat(t0, C)?.id})`)
ok(currentBeat(t1, C)?.id === 'bonn' && currentBeat(t1, C)?.guide.kind === 'trail', 'walkthrough done: Bonn, by a trail')
ok(currentBeat({ ...t0, heard: ['bonn'] }, C)?.id !== 'walk' && currentBeat({ ...t0, gifts: ['pruner'] }, C)?.id !== 'walk', 'an old save already at Bonn never gets it')
ok(currentBeat({ ...t0, live: false }, C) === null, 'a legacy keeper: no director, no walkthrough')
ok(seedTutAt('bonn')?.walk?.pack === 'done' && seedTutAt('walk')?.walk === undefined, 'the debug jump: at walk it is owed, past it done')
ok(SCRIPT.findIndex(b => b.id === 'walk') === SCRIPT.findIndex(b => b.id === 'wilds-lines') + 1, 'the walk beat follows wilds-lines')

// lark batch 12-01d MAIN, word for word
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-01d.md'
if (existsSync(BATCH)) {
  const doc = readFileSync(BATCH, 'utf8')
  const sec = (w: string) => doc.split(/\n### /).find(x => x.startsWith(`${w} `)) ?? ''
  const morel = (w: string) => /- \*\*MAIN:\*\* MOREL: (.+)/.exec(sec(w))?.[1]?.trim()
  const card = (w: string) => /- \*\*MAIN:\*\* `([^`]+)`/.exec(sec(w))?.[1]
  ok(card('W1') === WALK_LINES.W1, `W1 card = canon [${card('W1')}]`)
  ok(morel('W2') === WALK_LINES.W2, `W2 = canon [${morel('W2')}]`)
  ok(morel('W4') === WALK_LINES.W4, `W4 = canon [${morel('W4')}]`)
  ok(morel('W5') === WALK_LINES.W5, `W5 = canon [${morel('W5')}]`)
  ok(/Nothing written/.test(sec('W3')), 'W3: canon writes no line (the glow only)')
  ok(B.steps.every(s => !s.line || s.speaker === 'Morel'), 'every W1-W5 line is Morel\'s')
} else console.log('SKIP canon lines: athernyx not on this machine')

console.log(`walkthrough: ${n - fails} pass, ${fails} fail`)
if (fails) process.exit(1)
