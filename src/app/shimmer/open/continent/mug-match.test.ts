// M345 s4: the Lantern Well's own match wiring on the shared Magi engine. npx tsx src/app/shimmer/open/continent/mug-match.test.ts
import { readFileSync } from 'node:fs'
import { dealMugMatch, isMyTurn, myDraw, myDiscard, myCall, canICall, rigMadeHand, rigHookAllowed, npcStep, promptOf, MUG_PROMPT, MUG_RULES } from './mug-match'
import { NPC_NAMES, canCallMagii, drawFromDiscard, callMagii } from '../../../magii/lib/engine'
import { makeRng } from '../../../magii/lib/rng'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

const m = dealMugMatch(500, 'mug-test-1'), s0 = m.state
ok(m.buyIn === 500 && dealMugMatch(9e9, 'x').buyIn === 50000 && dealMugMatch(1, 'x').buyIn === 50, 'the buy-in the panel chose rides into the match, clamped')
ok(s0.phase === 'playing' && s0.currentPlayer === 0 && s0.turnPhase === 'draw' && isMyTurn(s0), 'deals straight into play, your turn to draw (no picker, no double-down step)')
ok(s0.players.length === 4 && s0.players.every(p => p.hand.length === 8) && s0.deck.length === 96 - 32, 'four hands of eight off the 96-card house deck')
ok(s0.players[0].isHuman && s0.players.slice(1).map(p => p.name).join() === NPC_NAMES.join() && s0.players.slice(1).every(p => !p.isHuman), 'the three regulars hold the other chairs')
ok(JSON.stringify(dealMugMatch(50, 'same').state.players) === JSON.stringify(dealMugMatch(50000, 'same').state.players), 'the buy-in does not touch the deal (same seed, same hands)')
ok(promptOf(s0) === MUG_PROMPT.draw, `prompt on your draw: ${promptOf(s0)}`)
ok(myDiscard(s0, 0) === s0 && npcStep(s0) === s0, 'no discard before the draw; the regulars wait on your turn')
const s1 = myDraw(s0)
ok(s1.players[0].hand.length === 9 && s1.turnPhase === 'discard' && promptOf(s1) === MUG_PROMPT.discard && myDraw(s1) === s1, 'draw: nine cards, the prompt says discard, no second draw')
const s2 = myDiscard(s1, 3)
ok(s2.players[0].hand.length === 8 && s2.players[0].discardPile.length === 1 && s2.currentPlayer === 1 && promptOf(s2) === MUG_PROMPT.watch, 'discard: back to eight, the turn passes to the regulars, prompt = watch')
ok(canCallMagii(s1.players[0]) || myCall(s1) === s1, 'a call on an unmade hand is refused (no state change)')
ok(myCall(s0) === s0, 'no call before the draw')
// the regulars play a lap and hand the turn back
let s = s2, steps = 0; const rnd = makeRng('lap')
while (!isMyTurn(s) && s.phase === 'playing' && steps < 20) { s = npcStep(s, rnd); steps++ }
ok(s.phase === 'game-over' || (isMyTurn(s) && s.turnPhase === 'draw' && s.turn === 2 && steps === 6), `the three regulars draw + discard and hand it back (${steps} steps, turn ${s.turn})`)
ok(s.phase === 'game-over' || s.players.every(p => p.hand.length === 8), 'every hand is back to eight')
ok(Math.random !== rnd, 'npcStep puts Math.random back')
// play a whole match out by always drawing + throwing the first card: it ends with a winner and the engine's result line
let g = dealMugMatch(50, 'full').state, n = 0; const r2 = makeRng('full')
while (g.phase === 'playing' && n < 2000) { g = isMyTurn(g) ? (g.turnPhase === 'draw' ? myDraw(g) : myDiscard(g, 0)) : npcStep(g, r2); n++ }
ok(g.phase === 'game-over' && g.winner !== null && /wins? with/.test(promptOf(g)), `a match plays to the end (${n} steps): ${promptOf(g)}`)
// the signed prompt lines are the canon file's words
const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03e.md', 'utf8')
ok(canon.includes(MUG_PROMPT.watch), 'watch prompt is the signed lark 12-03e hint.5 word for word')
// s5: the desktop table words + the five rules slides are lark 12-10b (SIGNED), MAIN column, word for word, in order
const b = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-10b.md', 'utf8')
ok(/^\*\*SIGNED by Alex/.test(b), '12-10b is signed')
const row = (id: string) => (b.split('\n').find(l => l.startsWith(`| \`${id}\` |`)) ?? '').split('|').map(c => c.trim())
ok(row('hint.3.desktop')[4] === MUG_PROMPT.draw, `draw prompt = 12-10b hint.3.desktop MAIN (${MUG_PROMPT.draw})`)
ok(row('table.discard')[4] === MUG_PROMPT.discard, `discard prompt = 12-10b table.discard MAIN (${MUG_PROMPT.discard})`)
ok(row('table.call')[4] === MUG_PROMPT.call, `call button = 12-10b table.call MAIN (${MUG_PROMPT.call})`)
ok(MUG_RULES.map(r => r.id).join() === 'rules.1,rules.2,rules.3,rules.4,rules.5', 'five rules slides, rules.1-5 in order')
for (const r of MUG_RULES) { const c = row(r.id); ok(c[3] === r.title && c[4] === r.body, `${r.id} title + MAIN body word for word (${r.title})`) }
ok(![MUG_PROMPT.draw, MUG_PROMPT.discard, ...MUG_RULES.map(r => r.body)].some(t => /\bTap\b/i.test(t)), 'no Tap on the desktop table')
// s6: the check hook that rigs a made hand on your discard step, so the Call Magi button can be proved
const ids = (st: typeof s1) => [...st.players.flatMap(p => [...p.hand, ...p.discardPile]), ...st.deck].map(c => c.id).sort().join()
ok(rigMadeHand(s0) === s0 && rigMadeHand(s2) === s2, 'rig: unchanged before your draw and off your turn')
for (const seed of ['mug-test-1', 'full', 'rig-a', 'rig-b', 'rig-c']) {
  const d = myDraw(dealMugMatch(50, seed).state), r = rigMadeHand(d)
  ok(r !== d && canICall(r) && r.players[0].hand.length === 9 && r.deck.length === d.deck.length && ids(r) === ids(d), `rig (${seed}): a made hand of nine, the Call is open, the table still holds the same cards`)
  ok(JSON.stringify(r.players.slice(1)) === JSON.stringify(d.players.slice(1)), `rig (${seed}): the regulars' hands are untouched`)
  const c = myCall(r)
  ok(c.phase === 'game-over' && c.winner === 0 && promptOf(c) === `You win with ${c.scores[0]} points!`, `rig (${seed}): Call Magi on it wins the table, lark 12-06a player form: ${promptOf(c)}`)
}
// s7: the result line is lark 12-06a section 5 (:258 deck-out winner, Magi log grammar), MAIN column word for word, both forms
const g6 = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-06a.md', 'utf8')
const r258 = g6.split('\n').find(l => l.startsWith('| :258 deck-out winner |')) ?? ''
const forms = [...(r258.split('|')[4] ?? '').matchAll(/`([^`]+)`/g)].map(x => x[1])
ok(forms[0] === 'You win with 120 points!' && forms[1] === 'Dorik wins with 120 points!', `12-06a :258 MAIN read: ${JSON.stringify(forms)}`)
const endAs = (who: number) => { const d = myDraw(dealMugMatch(50, 'rig-a').state), r = rigMadeHand(d); r.players = r.players.map((p, i) => i === 0 ? { ...p, name: who === 0 ? 'You' : 'Dorik' } : p); r.scores = [120, 0, 0, 0]; return myCall(r) }
const youWin = endAs(0), npcWin = endAs(1)
ok(promptOf(youWin).replace(/\d+/, '120') === forms[0], `player wins: "${promptOf(youWin)}" = 12-06a player form`)
ok(promptOf(npcWin).replace(/\d+/, '120') === forms[1], `a regular wins: "${promptOf(npcWin)}" = 12-06a other form (template unchanged)`)
// s7: rigMade is the owner's (or a dev server's), never a prod visitor's
ok(!rigHookAllowed(false, 'production') && rigHookAllowed(true, 'production') && rigHookAllowed(false, 'development'), 'rig hook: owner or dev only, not a prod visitor')
// s7 (hub, Magii #25079): the rest of lark 12-06a section 5 (Magi log grammar), MAIN column word for word. 12-06a is UNSIGNED: these
// correct the grammar of lines already built; Alex still owes the signature.
const main5 = (start: string) => [...((g6.split('\n').find(l => l.startsWith(start)) ?? '').split('|')[4] ?? '').matchAll(/`([^`]+)`/g)].map(x => x[1])
const named = (names: string[]) => { const st = structuredClone(dealMugMatch(50, 'grammar').state); st.players.forEach((p, i) => { p.name = names[i]; p.discardPile = [st.deck.pop()!] }); return st }
const lastLog = (st: { log: string[] }) => st.log[st.log.length - 1]
const take = (names: string[], who: number, from: number) => { const st = named(names); st.currentPlayer = who; st.turnPhase = 'draw'; return lastLog(drawFromDiscard(st, who, from)) }
ok(take(['You', 'Dorik', 'Renna', 'Bo'], 0, 1) === main5('| :175 take, player takes |')[0], `:175 player takes: ${take(['You', 'Dorik', 'Renna', 'Bo'], 0, 1)}`)
ok(take(['You', 'Dorik', 'Renna', 'Bo'], 1, 0) === main5('| :175 take, **player is the target** |')[0], `:175 player is the target: ${take(['You', 'Dorik', 'Renna', 'Bo'], 1, 0)}`)
ok(take(['You', 'Dorik', 'Renna', 'Bo'], 1, 2) === main5('| :175 take, other from other |')[0], `:175 other from other: ${take(['You', 'Dorik', 'Renna', 'Bo'], 1, 2)}`)
const falseCall = (names: string[], who: number) => { const st = named(names); st.players[who].hand = st.deck.splice(0, 9); const c = callMagii(st, who); return c.log.find(l => /Magi too soon|incomplete/.test(l)) ?? '' }
const fc = main5('| :206 false call |')
const fcYou = falseCall(['You', 'Dorik', 'Renna', 'Bo'], 0), fcNpc = falseCall(['You', 'Dorik', 'Renna', 'Bo'], 1)
ok(fc.length === 2 && fcYou === fc[0] && fcNpc === fc[1], `:206 false call: "${fcYou}" / "${fcNpc}" = ${JSON.stringify(fc)}`)
const cl = main5('| :254 call |')
const callAs = (name: string) => { const d = myDraw(dealMugMatch(50, 'rig-a').state), r = rigMadeHand(d); r.players[0].name = name; return myCall(r).log.find(l => /round!$/.test(l)) ?? '' }
ok(cl.length === 2 && callAs('You') === cl[0] && callAs('Dorik') === cl[1], `:254 call: "${callAs('You')}" / "${callAs('Dorik')}" = ${JSON.stringify(cl)}`)
if (fails) { console.log(`${fails} FAIL`); process.exit(1) } else console.log('ALL PASS')
