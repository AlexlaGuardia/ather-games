// Run: npx tsx src/app/shimmer/open/ather/walkthrough.test.ts
// BETA M351 s1: the guided walkthrough's lock-step (walkthrough.ts). Only the ONE allowed input completes a step; every other key /
// click is swallowed, Esc too (Alex 12-01: keep the lock); the last step saves the block done (Tut.walk); the director's 'walk' beat sits between
// Greg's send and Bonn; the lines are lark batch 12-01d MAIN word for word (athernyx 8bb05b3, UNSIGNED; SKIP where canon is absent).
import { existsSync, readFileSync } from 'node:fs'
import { WALK_PACK, WALK_LINES, WALK_BLOCKS, WALK_IDS, decide, stepAfter, walkDone, markWalkDone, walkOwed, walkNext, walkCalm, walkGate, cardText, afterLine, fightLastAt, WALK_CALM_S, walkSettled, DIAL_SETTLE_S, type WalkInput, type WalkBlock, type WalkCtx } from './walkthrough'
import { MOREL_AMMO } from '../shared/morel-lines'
import { GLADE_LINES } from './glade-tutorial-lines'
import { freshTut, parseTut, type Tut } from './glade-tutorial'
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
// KEEP THE LOCK (Alex 12-01): Esc is swallowed at every step of every block, never passes on, never ends it
for (const b of Object.values(WALK_BLOCKS)) for (let i = 0; i < b.steps.length; i++) { const v = decide(b, i, key('Escape')); ok(v.to === 'block' && !v.pass && stepAfter(b, i, v) === i, `Esc at ${b.steps[i].id} is swallowed (the lock holds)`) }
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
  ok(card('W1') === cardText(WALK_LINES.W1, 'I'), `W1 card = canon with the default key [${card('W1')}]`)
  ok(morel('W2') === WALK_LINES.W2, `W2 = canon [${morel('W2')}]`)
  ok(morel('W4') === WALK_LINES.W4, `W4 = canon [${morel('W4')}]`)
  ok(morel('W5') === WALK_LINES.W5, `W5 = canon [${morel('W5')}]`)
  ok(/Nothing written/.test(sec('W3')), 'W3: canon writes no line (the glow only)')
  ok(B.steps.every(s => !s.line || s.speaker === 'Morel'), 'every W1-W5 line is Morel\'s')
} else console.log('SKIP canon lines: athernyx not on this machine')


// ── M351 s2: W6-W12 ─────────────────────────────────────────────────────────────────────────────────────────────────────
const ALL_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyI', 'KeyJ', 'KeyU', 'KeyM', 'KeyE', 'KeyR', 'KeyP', 'KeyQ', 'KeyF', 'Space', 'Enter', 'Digit1', 'Tab', 'KeyO', 'KeyH']
const ALL_HITS = [null, 'advance', 'journal-tab', 'quest-line', 'tool-dial', 'skill-row', 'hollow-legend'] as const
/** every key / click that registers at step i of block b: exactly `want` (Esc swallowed) */
function onlyThese(b: WalkBlock, i: number, wantKeys: string[], wantHits: (typeof ALL_HITS[number])[], tag: string) {
  const keys = ALL_KEYS.filter(c => decide(b, i, key(c)).to === 'next'), hits = ALL_HITS.filter(h => decide(b, i, { kind: 'click', hit: h }).to === 'next')
  ok(keys.join() === wantKeys.join(), `${tag}: only [${wantKeys}] keys register (got [${keys}])`)
  ok(hits.join() === wantHits.join(), `${tag}: only [${wantHits}] clicks register (got [${hits}])`)
  ok(decide(b, i, key('Escape')).to === 'block', `${tag}: Esc is swallowed`)
}
const D = WALK_BLOCKS.dial, SK = WALK_BLOCKS.skills, MP = WALK_BLOCKS.map, GN = WALK_BLOCKS.gun, RL = WALK_BLOCKS.reload
ok(WALK_IDS.join() === 'pack,dial,skills,map,gun,reload,skin' && WALK_IDS.every(id => WALK_BLOCKS[id].id === id), 'seven blocks, each under its own id')
ok([D, SK, MP, GN, RL].map(b => b.steps.map(s => s.id).join('+')).join() === 'W6,W7+W8,W9+W10,W11,W12', 'W6-W12 in order, one block each (W11 one step: Morel says his line after, in the HUD)')
// W6: the pruner's dial only (the click lands on it: it opens the tool panel)
onlyThese(D, 0, [], ['tool-dial'], 'W6')
ok(decide(D, 0, { kind: 'click', hit: 'tool-dial' }).pass && D.steps[0].glow === 'tool-dial' && D.steps[0].speaker === 'Bonn', 'W6: the dial click reaches the dial; it glows; Bonn speaks')
// W7 / W8
onlyThese(SK, 0, ['KeyU'], [], 'W7')
ok(decide(SK, 0, key('KeyU')).pass && cardText(SK.steps[0].card!, 'U') === 'Press "U" to open your skills', 'W7: U reaches the page (it opens Skills); the card says Press U')
onlyThese(SK, 1, ['KeyE', 'Space', 'Enter'], ['advance'], 'W8')
ok(!decide(SK, 1, key('KeyE')).pass && SK.steps[1].glow === 'skill-row' && SK.steps[1].speaker === 'Morel', 'W8: E advances (consumed); the risen row glows; Morel')
// W9 / W10
onlyThese(MP, 0, ['KeyM'], [], 'W9')
ok(decide(MP, 0, key('KeyM')).pass && cardText(MP.steps[0].card!, 'M') === 'Press "M" to open your map', 'W9: M reaches the page (it opens the map)')
onlyThese(MP, 1, ['KeyE', 'Space', 'Enter'], ['advance'], 'W10')
ok(MP.steps[1].glow === 'hollow-legend' && MP.steps[1].speaker === 'Chamomile', 'W10: the hollow ground lights; Chamomile')
ok(!decide(MP, 1, key('KeyE')).pass, 'W10: E only advances (consumed: never an interact behind the map)')
ok(decide(MP, 1, key('KeyM')).to === 'block', 'W10: M again (close the map) is swallowed')
// W11
onlyThese(GN, 0, ['KeyR'], [], 'W11')
ok(decide(GN, 0, key('KeyR')).pass, 'W11: R reaches the page (it draws)')
ok(GN.pausesFight === true && GN.sayAfter?.line === WALK_LINES.W11 && GN.sayAfter.speaker === 'Morel', 'W11 pauses the fight; Morel\'s line is said after R')
ok(afterLine(WALK_BLOCKS.skin, c => c === 'KeyF' ? 'G' : '?') === WALK_LINES.F.replace('{key}', 'G') && WALK_BLOCKS.skin.sayAfter?.speaker === 'Morel', 'F: Morel says his line after the card, naming the BOUND skin key')
ok(afterLine(GN, () => 'X') === WALK_LINES.W11 && afterLine(WALK_PACK, () => 'X') === null, 'afterLine: W11 has no {key}; a block with no sayAfter says nothing')
ok(GN.steps[0].cardKey === 'KeyR' && cardText(GN.steps[0].card!, 'R') === 'Press "R" to draw your gun' && cardText(GN.steps[0].card!, 'G') === 'Press "G" to draw your gun', 'W11 card names the BOUND draw key')
ok(!Object.values(WALK_BLOCKS).some(b => b.id !== 'gun' && b.pausesFight), 'only W11 pauses a fight')
ok(Object.values(WALK_BLOCKS).every(b => b.steps.every(s => !s.card || (s.card.includes('{key}') && !!s.cardKey && (s.keys.includes(s.cardKey) || !!s.passKeys?.includes(s.cardKey))))), 'every card is data: a {key} template naming the bound key of the input it asks for (completes it, or F: is held to full)')
{ const SK2 = WALK_BLOCKS.skin; ok(SK2.steps.length === 1 && SK2.steps[0].cardKey === 'KeyF' && cardText(SK2.steps[0].card!, 'F') === 'Hold "F" for your mana skin' && decide(SK2, 0, key('KeyF')).pass, 'F card: Hold {F}, F reaches the page')
  // Alex 12-02: the F card completes ONLY at FULL charge (use-skin-charge.ts SKIN_FULL_EVENT), never on the F press (a tap / short hold leaves it up)
  const fv = decide(SK2, 0, key('KeyF')); ok(fv.to === 'block' && fv.pass && stepAfter(SK2, 0, fv) === 0, 'F card: an F press reaches the page but does NOT close the card')
  const full = decide(SK2, 0, { kind: 'event', name: 'skin-full' }); ok(full.to === 'next' && full.pass && stepAfter(SK2, 0, full) === null, 'F card: the skin-full event closes it (block done)')
  ok(decide(SK2, 0, key('KeyW')).to === 'block' && !decide(SK2, 0, key('KeyW')).pass, 'F card: any other key is still swallowed')
  ok(decide(WALK_PACK, 0, { kind: 'event', name: 'skin-full' }).to === 'block' && decide(GN, 0, { kind: 'event', name: 'skin-full' }).to === 'block', 'skin-full completes nothing but the F card')
  ok(Object.values(WALK_BLOCKS).every(b => b.steps.every(s => s.id === 'F1' || !s.events?.length)), 'only F1 waits on a game event') }
// W12
onlyThese(RL, 0, ['KeyE'], [], 'W12')
ok(decide(RL, 0, key('KeyE')).pass && stepAfter(RL, 0, decide(RL, 0, key('KeyE'))) === null, 'W12: E reaches the page (the reload) and ends the block')
ok(RL.steps[0].line === MOREL_AMMO.empty, 'W12: reuses MOREL_AMMO.empty (lark reuse call)')
// each block saved done, round trip
const tAll = WALK_IDS.reduce((t, id) => markWalkDone(t, id), { ...freshTut(), greg: { welcome: true, moglins: true, spirits: true, wilds: true } })
ok(WALK_IDS.every(id => walkDone(tAll, id)), 'every block saves done')
const rt = parseTut(JSON.parse(JSON.stringify(tAll)))
ok(WALK_IDS.every(id => rt?.walk?.[id] === 'done'), 'every block survives the save round trip')
ok(parseTut(JSON.parse(JSON.stringify({ ...tAll, walk: { map: 'done', bogus: 'done' } })))?.walk?.pack === undefined, 'a save with only map done reads pack as owed (no bleed between ids)')
ok(markWalkDone(t0, 'dial').dial === 'done', 'W6 done = the M194 tool beat done too (the dial stops glowing)')

// the triggers (walkOwed)
const P: Tut = markWalkDone(t0, 'pack')   // a keeper who had W1-W5
const c0: WalkCtx = { beat: 'bonn', zone: 'glade', risen: false, hurt: false, handsFree: true, dry: false }
const W = (t: Tut, c: Partial<WalkCtx>) => walkOwed(t, { ...c0, ...c })
ok(W(t0, { beat: 'walk' }) === 'pack' && W(P, { beat: 'walk' }) === null, 'W1-W5: the director\'s walk beat, once')
ok(W(P, {}) === null, 'nothing owed between triggers')
ok(W({ ...P, gifts: ['pruner'] }, { beat: 'dial' }) === 'dial', 'W6: the director\'s dial beat (the pruner in its socket)')
ok(W({ ...P, dial: 'done' }, { beat: 'dial' }) === null, 'W6: the dial already opened = not owed')
ok(W(P, { beat: 'dial' }) === null, 'W6: a first tool that is not Bonn\'s pruner (the spike) keeps the plain M194 beat')
ok(W(P, { risen: true }) === 'skills' && W(markWalkDone(P, 'skills'), { risen: true }) === null, 'W7: a skill rose, once')
const inW: Tut = { ...P, m70: 'open' }
ok(W(inW, { zone: 'wilds', beat: 'bigone' }) === 'map' && W(P, { zone: 'wilds', beat: 'chamomile' }) === null && W(inW, { zone: 'glade' }) === null, 'W9: in the Wilds after Chamomile\'s ask (not before, not in the Glade)')
const mapped = markWalkDone(inW, 'map')
ok(W(mapped, { zone: 'wilds', beat: 'bigone', hurt: true }) === 'gun' && W(mapped, { zone: 'wilds', beat: 'thanks', hurt: true }) === 'gun', 'W11: the first damage taken, hands free (any beat: Alex 12-01)')
ok(W(mapped, { zone: 'wilds', beat: 'bigone', hurt: false }) === null && W(mapped, { zone: 'glade', hurt: true }) === null, 'W11: no hit, no card; not off the Wilds')
// the F card: on the NEXT hit after W11 is done, never on the same one (never stacked)
ok(W(mapped, { zone: 'wilds', hurt: true }) !== 'skin', 'F: not on the first hit (W11 has it)')
ok(W(markWalkDone(mapped, 'gun'), { zone: 'wilds', hurt: false }) === null, 'F: W11 done, no new hit: nothing')
ok(W(markWalkDone(mapped, 'gun'), { zone: 'wilds', hurt: true }) === 'skin', 'F: a later hit after W11 is done')
ok(W(mapped, { zone: 'wilds', hurt: true, handsFree: false }) === 'skin', 'F: a gun already out at the first hit = no W11 to wait on')
ok(walkNext(mapped, 'gun', { ...c0, zone: 'wilds', hurt: true }) === 'gun', 'W11 latched: a hit while it is up never swaps in the F card')
ok(W(markWalkDone(markWalkDone(mapped, 'gun'), 'skin'), { zone: 'wilds', hurt: true }) === null, 'F: once')
ok(W(mapped, { zone: 'wilds', beat: 'bigone', dry: true, handsFree: false }) === 'reload' && W(markWalkDone(mapped, 'reload'), { zone: 'wilds', dry: true }) === null, 'W12: the first dry clip in the fight, once')
ok(W({ ...mapped, m70: 'down' }, { zone: 'wilds', dry: true }) === null, 'W12: not once the fight is over')
ok(W(inW, { zone: 'wilds', beat: 'bigone', dry: true, hurt: true }) === 'reload', 'two due at once: the reload wins')
// old saves skip
const old: Tut = { ...t0, gifts: ['pruner'], m70: 'open' }   // past W1-W5 without it (walk.pack absent)
ok([W(old, { beat: 'dial' }), W(old, { risen: true }), W(old, { zone: 'wilds', beat: 'bigone', hurt: true }), W(old, { zone: 'wilds', dry: true })].every(x => x === null), 'an old save past W1-W5 never gets W6-W12')
ok(walkNext(mapped, 'gun', { ...c0, zone: 'wilds', beat: 'bigone', handsFree: false }) === 'gun', 'W11: R drew (hands no longer free): the block holds until saved done')
ok(walkNext(markWalkDone(mapped, 'gun'), 'gun', { ...c0, zone: 'wilds', beat: 'bigone' }) === null, 'a held block lets go once saved done')
ok(W({ ...P, fs: 'done' }, { risen: true }) === null && W({ ...P, live: false }, { risen: true }) === null, 'First Steps done / a legacy keeper: nothing')

// M351 s3 SAFETY: no lock in a fight
const F0 = { hurtAt: -9, hitAt: -9, engaged: 0, champ: false }
ok(walkCalm(null, 100) && walkCalm(F0, 100), 'no fight facts / a quiet field = calm')
ok(!walkCalm({ ...F0, engaged: 1 }, 100), 'a Hollow on you = a fight (no lock)')
ok(!walkCalm({ ...F0, champ: true }, 100), 'the big one up (its bars) = a fight, even before a hit')
ok(!walkCalm({ ...F0, hurtAt: 98 }, 100) && !walkCalm({ ...F0, hitAt: 97 }, 100), 'hurt / hit in the last few seconds = still a fight')
ok(walkCalm({ ...F0, hurtAt: 100 - WALK_CALM_S }, 100) && walkCalm({ ...F0, hitAt: 100 - WALK_CALM_S - 1 }, 100), `${WALK_CALM_S} s out of it = calm`)
ok(fightLastAt({ ...F0, engaged: 2, hurtAt: 50 }, 100) === 100 && fightLastAt({ ...F0, hurtAt: 50, hitAt: 60 }, 100) === 60, 'the last sign of a fight')
ok(WALK_CALM_S >= 3 && WALK_CALM_S <= 8, 'calm window a few seconds (not instant, not forever)')
const G = (owed: boolean, running: boolean, ready: boolean, calm: boolean) => walkGate({ owed, running, ready, calm })
ok(G(true, false, true, true) === 'start', 'owed, screen free, calm: the block starts')
ok(G(true, false, true, false) === 'hold', 'owed in a fight: the block waits (never starts)')
ok(G(true, false, false, true) === 'hold', 'owed under a talk / panel: waits')
ok(G(true, true, true, false) === 'drop' && G(true, true, false, false) === 'drop', 'a fight starts under a running block: the lock lets go')
ok(G(true, true, false, true) === 'hold', 'a running block keeps going when its own pack opens (ready false, calm)')
ok(G(false, false, true, true) === 'hold' && G(false, true, true, false) === 'hold', 'nothing owed: nothing to do')
// Alex 12-01: W11 fires IN the fight (it pauses it); every other block keeps the no-lock-in-a-fight rule
const GP = (running: boolean, ready: boolean, calm: boolean) => walkGate({ owed: true, running, ready, calm, pauses: true })
ok(GP(false, true, false) === 'start', 'W11 starts mid-fight (it pauses the fight)')
ok(GP(true, true, false) === 'hold', 'W11 is never let go for the fight it paused')
ok(GP(false, false, false) === 'hold', 'W11 still waits for a talk / panel')
// the F card on a later hit: in a fight, so it waits, then shows once the fight has been over WALK_CALM_S
{ const done = markWalkDone(mapped, 'gun'), owed = walkNext(done, null, { ...c0, zone: 'wilds', hurt: true }), held = walkNext(done, owed, { ...c0, zone: 'wilds', hurt: false })
  ok(owed === 'skin' && held === 'skin', 'F owed on the later hit stays owed through the fight (latched)')
  ok(G(true, false, true, walkCalm({ ...F0, hurtAt: 199 }, 201)) === 'hold', 'F two seconds after the hit: no lock')
  ok(G(true, false, true, walkCalm({ ...F0, hurtAt: 199 }, 199 + WALK_CALM_S)) === 'start', 'F after the fight: it shows') }

if (existsSync(BATCH)) {
  const doc = readFileSync(BATCH, 'utf8')
  const sec = (w: string) => doc.split(/\n### /).find(x => x.startsWith(`${w} `)) ?? ''
  const who = (w: string, sp: string) => new RegExp(`- \\*\\*MAIN[^*]*:\\*\\* ${sp}: (.+)`).exec(sec(w))?.[1]?.trim()
  const card = (w: string, k = 'MAIN') => new RegExp(`- \\*\\*${k}:\\*\\* \`([^\`]+)\``).exec(sec(w))?.[1]
  ok(who('W6', 'BONN') === WALK_LINES.W6, `W6 = canon [${who('W6', 'BONN')}]`)
  ok(card('W7') === cardText(WALK_LINES.W7, 'U') && card('W9') === cardText(WALK_LINES.W9, 'M'), `W7 / W9 cards = canon [${card('W7')} / ${card('W9')}]`)
  ok(who('W8', 'MOREL') === WALK_LINES.W8, `W8 = canon [${who('W8', 'MOREL')}]`)
  ok(who('W10', 'CHAMOMILE') === WALK_LINES.W10 && GLADE_LINES['spread.map.first']?.text === WALK_LINES.W10, `W10 = canon = the SIGNED spread.map.first [${who('W10', 'CHAMOMILE')}]`)
  ok(who('W11', 'MOREL') === WALK_LINES.W11, `W11 = canon [${who('W11', 'MOREL')}]`)
  ok(card('W11', 'Card MAIN') === WALK_LINES.W11card, `W11 card = canon (athernyx 8b1cc15: the bound draw key) [${card('W11', 'Card MAIN')}]`)
  ok(new RegExp('- \\*\\*MAIN:\\*\\* `([^`]+)`').exec(sec('Later'))?.[1] === cardText(WALK_LINES.Fcard, 'F'), `F card = canon [${new RegExp('- \\*\\*MAIN:\\*\\* `([^`]+)`').exec(sec('Later'))?.[1]}]`)
  ok(card('W12', 'Card MAIN') === cardText(WALK_LINES.W12card, 'E'), `W12 card = canon [${card('W12', 'Card MAIN')}]`)
  const fMorel = /- \*\*Morel MAIN:\*\* MOREL: (.+)/.exec(sec('Later'))?.[1]?.trim()
  ok(fMorel === WALK_LINES.F, `F Morel line = canon (lark bd0500a) [${fMorel}]`)
  ok(who('W12', 'MOREL') === WALK_LINES.W12, `W12 = canon (reused MOREL_AMMO.empty) [${who('W12', 'MOREL')}]`)
  ok(/TOOL_BEAT_LINES\.mouse/.test(sec('W6')), 'W6 folds M194 (canon says so)')
}
// M554 s7 (walk 8 N6): W6 does not stack on Bonn's send: the screen must have been free DIAL_SETTLE_S first (her talk closed,
// the quest line turned to Hazel's pad, read alone); W1-W5 and the rest start as soon as the screen is free, as before
{
  const D = WALK_BLOCKS.dial
  ok(!walkSettled(D, null) && !walkSettled(D, 0) && !walkSettled(D, DIAL_SETTLE_S - 0.1), 'W6: not the instant her talk closes')
  ok(walkSettled(D, DIAL_SETTLE_S), `W6: after ${DIAL_SETTLE_S} s free`)
  ok(DIAL_SETTLE_S >= 3 && DIAL_SETTLE_S <= 6, 'the settle is a beat, not a wait')
  ok(WALK_IDS.filter(id => id !== 'dial').every(id => walkSettled(WALK_BLOCKS[id], 0) && !walkSettled(WALK_BLOCKS[id], null)), 'every other block: free = start (unchanged)')
}
console.log(`walkthrough: ${n - fails} pass, ${fails} fail`)
if (fails) process.exit(1)
