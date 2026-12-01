// Run: npx tsx src/app/shimmer/open/ather/tutorial-script.test.ts
// M251 s2: the tutorial director. 24 beats in Part B's order, ONE guide each (Part B's kind + target); the current beat is read off the
// save, so a reload (parse a saved copy) resumes on the same beat; a skipped stretch reads done; legacy + pre-M251 gardens never run it.
// Also: the champion's 100 (Alex 11-28), the signed ather-nodes line (batch 11-28a § 2), and the journal hold.
import { markWalkDone } from './walkthrough'
import { readFileSync } from 'fs'
import { SCRIPT, BEAT_IDS, SKIP_IDS, cutsceneAt, currentBeat, directorOn, guideHere, seedTutAt, type Ctx } from './tutorial-script'
import { freshTut, legacyTut, parseTut, heardWelcome, heardMoglins, heardSpirits, gift, heardWilds, hearFriend, answerGate, endFirstSteps, skipStep, skipTried, socketLit, type Tut, type Gift as TutGift } from './glade-tutorial'
import { friendStart, friendNode, advanceFriend, giftAt, SKIP_SCRIPT } from './glade-friend-talk'
import { GLADE_LINES, line } from './glade-tutorial-lines'
import { acceptM70, m70Down } from './first-settlement'
import { tryFold } from './garden-fold'
import { handGrimoire } from './glade-greg-talk'
import { champChunk, setBigOneNode, CHAMP, FIRST_CHUNK } from './champion'
import { atherNodesTitle, atherNodesNote } from './ather-nodes-line'
import { holdJournal, postEntries, getJournal, guides, questMarks } from '../shared/journal'
import { setTutGuide, TUT_OFF } from '../shared/tut-guide'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const C = (o: Partial<Ctx> = {}): Ctx => ({ zone: 'glade', cutscene: false, mapSeen: false, arrowDone: false, ...o })
const at = (t: Tut, c = C()) => currentBeat(t, c)?.id ?? null

// ── the sheet: Part B's 24 beats numbered 1-24 in order (+ M72's two skip-path tool quests, 21.1 / 21.2), unique ids, ONE guide each ──
// M282 s2 (meaning moved): beat 3 (the grimoire arrow) left its place; the grimoire beat is now 23.1 (the talk) + 23.2 (the arrow)
const MAIN = SCRIPT.filter(b => Number.isInteger(b.n)), MAIN_IDS = MAIN.map(b => b.id), BY = (id: string) => SCRIPT.find(b => b.id === id)!
ok(MAIN.length === 23, `23 whole-numbered beats, Part B's 24 less beat 3 (got ${MAIN.length})`)
ok(MAIN.map(b => b.n).join() === [1, 2, ...Array.from({ length: 21 }, (_, k) => k + 4)].join(), 'numbered 1-24 in order, no 3')
ok(SCRIPT.every((b, i) => i === 0 || b.n > SCRIPT[i - 1].n), 'the whole script in number order')
ok(SKIP_IDS.join() === 'tool-bonn,tool-otto' && SCRIPT.filter(b => !Number.isInteger(b.n)).map(b => `${b.n}:${b.id}`).join() === '6.5:walk,21.1:tool-bonn,21.2:tool-otto,23.1:grimoire-talk,23.15:seeds-talk,23.17:bed-talk,23.2:grimoire', 'M72: the two tool quests sit between the thanks and home; M282: the grimoire beat (+ s3 the seed bag, s4 the spirit bed) between the fold and the garden')
ok(new Set(BEAT_IDS).size === SCRIPT.length, 'unique ids')
const PART_B: Record<number, string> = { 21.1: 'bang:bonn', 21.2: 'bang:otto', 23.1: 'none', 23.15: 'none', 23.17: 'none', 23.2: 'arrow', 1: 'bang:greg', 2: 'none', 4: 'none', 5: 'none', 6: 'none', 6.5: 'none', 7: 'trail:bonn', 8: 'dial', 9: 'none',
  10: 'bang:hazel', 11: 'bang:otto', 12: 'bang:sax', 13: 'bang:tess', 14: 'bang:yarrow', 15: 'bang:mallow', 16: 'bang:fennel',
  17: 'bang:greg', 18: 'bang:gate', 19: 'bang:settlement', 20: 'trail:bigone', 21: 'trail:settlement', 22: 'bang:greg', 23: 'none', 24: 'bang:garden' }
for (const b of SCRIPT) {
  const g = b.guide, tg = g.target as { at: string; stop?: string } | undefined
  const key = g.kind === 'bang' || g.kind === 'trail' ? `${g.kind}:${tg?.at === 'stop' ? tg.stop : tg?.at}` : g.kind
  ok(key === PART_B[b.n], `beat ${b.n} ${b.id}: guide ${key} = Part B ${PART_B[b.n]}`)
}
ok(SCRIPT.find(b => b.n === 5)?.camera === 'cutscene' && SCRIPT.find(b => b.n === 5)?.cutscene === 'greg-wilds-map', 'beat 5 = the map cutscene, by id')

ok(cutsceneAt({ b: 'wilds', i: 1 })?.id === 'map' && cutsceneAt({ b: 'wilds', i: 0 }) === null && cutsceneAt(null) === null, 'beat 5 starts at wilds.1, nowhere else')
// ── a newborn walks it in order (the reducers the page calls) ──
let t = freshTut()
const seen: string[] = []
const step = (c = C()) => { const id = at(t, c); if (id && seen[seen.length - 1] !== id) seen.push(id) }
step(); t = heardWelcome(t); step(); t = heardMoglins(t); step(); t = heardSpirits(t); step()
ok(at(t) === 'wilds-ask', 'M282: no grimoire after Spirits?: straight on to the Wilds')
step(C({ cutscene: true })); step(C({ mapSeen: true }))
t = heardWilds(t); step(C())
const A = C()
t = markWalkDone(t, 'pack'); step(A)   // M351 s1: the walkthrough's first block, then Bonn
t = gift(t, 'pruner').t; step(A); t = { ...t, dial: 'done' }; step(A); t = hearFriend(t, 'bonn'); step(A)
ok(at({ ...t, heard: [] }, A) === 'bonn-rest', 'pruner given + dial opened, Bonn not done talking: bonn-rest')
t = { ...t, met: ['hazel'] }; step(A); t = hearFriend(t, 'otto'); step(A); t = { ...t, met: ['hazel', 'sax'] }; step(A)
t = hearFriend(t, 'tess'); step(A); t = { ...t, met: ['hazel', 'sax', 'yarrow'] }; step(A); t = { ...t, met: ['hazel', 'sax', 'yarrow', 'mallow'] }; step(A)
t = hearFriend(t, 'fennel'); step(A); t = answerGate(t, true); step(A)
step(C({ arrowDone: true, zone: 'wilds' })); t = acceptM70(t, 'n1'); step(C({ arrowDone: true, zone: 'wilds' }))
t = m70Down(t, 'n1'); step(C({ arrowDone: true, zone: 'wilds' })); t = { ...t, m70: 'thanked' }; step(A)
t = endFirstSteps(t); step(A)
const f = tryFold(t, 100); ok(f.ok, 'the fold takes the champion\'s 100'); if (f.ok) t = f.t
step(A); ok(t.garden === 'owed', 'a live fold owes beat 24')
ok(at(t, A) === 'grimoire-talk', 'M282: the garden folded: the grimoire talk is next, before the walk in')
t = handGrimoire(t); step(A); ok(at(t, A) === 'seeds-talk', 'M282 s3: handed (the seed bag owed with it): seeds-talk until a seed is picked')
t = { ...t, bag: 'done' }; step(A); ok(at(t, A) === 'bed-talk', 'M282 s4: picked: the spirit bed talk until it is handed')
t = { ...t, bed: 'done' }; step(A); ok(at(t, A) === 'grimoire', 'bed handed: the arrow beat')
step(C({ arrowDone: true }))
t = { ...t, garden: 'done' }; step(C({ arrowDone: true, zone: 'plot' }))
const WALK = SCRIPT.filter(b => !SKIP_IDS.includes(b.id)).map(b => b.id)
ok(seen.join() === WALK.join(), `walked every beat in order, no tool quest (they had the tour's gifts): ${seen.join()}`)
ok(WALK.length === MAIN_IDS.length + 5, 'the walk = the whole-numbered beats + the guided walkthrough (M351 s1) + the grimoire two + the seed bag (M282 s3) + the spirit bed (s4)')
ok(!directorOn(t) && currentBeat(t, A) === null, 'in the garden: the script is over, every guide back on its own rule')

// ── one guide per beat, and across the gate it points the way (still ONE) ──
for (const b of SCRIPT) for (const zone of ['glade', 'wilds', 'plot'] as const) {
  const g = guideHere(b, C({ zone }))
  ok(['bang', 'trail', 'arrow', 'dial', 'none'].includes(g.kind), `beat ${b.id} in ${zone}: one guide kind`)
}
ok(guideHere(BY('chamomile'), C({ zone: 'glade' })).target?.at === 'gate', 'Chamomile from the Glade: the ! on the gate')
ok(guideHere(BY('home'), C({ zone: 'wilds' })).kind === 'trail' && guideHere(BY('home'), C({ zone: 'wilds' })).target?.at === 'stone', 'home from the Wilds: the trail to the stone')
ok(guideHere(SCRIPT[0], C({ zone: 'plot' })).kind === 'none', 'a Glade beat seen from elsewhere: nothing')
for (const b of SCRIPT) ok(guideHere(b, C(), true).kind === 'none', `beat ${b.id}: nothing while a talk / cutscene has the screen`)
ok(guideHere(BY('wilds-ask'), C()).kind === 'bang' && guideHere(BY('wilds-ask'), C()).target?.at === 'greg', 'Wilds? owed, talk closed: the ! leads back to Greg (nobody is lost)')
ok(guideHere(BY('bonn-rest'), C()).target?.at === 'stop', 'Bonn left half-way: the ! back on her')

// ── resume after reload: the beat is read off the saved copy, every beat ──
for (const id of BEAT_IDS) {
  const s = seedTutAt(id)!
  const c = C({ arrowDone: SCRIPT.find(b => b.id === id)!.n > 23.2, mapSeen: id === 'wilds-lines', cutscene: id === 'map', zone: id === 'chamomile' || id === 'bigone' || id === 'thanks' ? 'wilds' : 'glade' })
  const back = parseTut(JSON.parse(JSON.stringify(s)))
  ok(at(s, c) === id, `seedTutAt(${id}) starts on ${id} (got ${at(s, c)})`)
  ok(at(back!, c) === id, `reload resumes on ${id} (got ${at(back!, c)})`)
}
// ── the skip path: out through the gate first, the big one down: every Glade beat before it reads done ──
let sk = heardWelcome(freshTut())
sk = m70Down({ ...sk }, 'n9', 'n9')
ok(at(sk, C({ zone: 'wilds' })) === 'thanks', `skip path: big one down unasked -> thanks (got ${at(sk, C({ zone: 'wilds' }))})`)
ok(['gate-ask', 'gate', 'chamomile', 'bigone'].map(BY).every(b => b.done(sk, C({ zone: 'wilds' }))), 'skip path marks the gate ask, the gate, Chamomile and the big one done')
// walked the stops early: the marker passes over them (Hazel met before Bonn's dial -> the dial reads done)
ok(BY('dial').done({ ...seedTutAt('dial')!, met: ['hazel'] }, A), 'dial passed once Hazel is met')

// ── M72 (BETA M251 s2b): the skip path's two tool quests, gift-and-try (batch 11-28a § 3, SIGNED). A newborn walks straight to the
// gate and downs the big one: the intro beats read done, then Bonn's pruner and Otto's spike, ONE guide each (the '!' on the giver) ──
{
  const W = C({ zone: 'wilds' })
  let s2 = acceptM70(freshTut(), 'n7'); s2 = m70Down(s2, 'n7')
  ok(at(s2, W) === 'thanks' && skipStep(s2, 'bonn') === 'ask' && skipStep(s2, 'otto') === 'ask', `skipper: big one down -> thanks, both quests owed (${at(s2, W)})`)
  s2 = { ...s2, m70: 'thanked' }
  ok(at(s2) === 'tool-bonn', `skipper home: tool-bonn (got ${at(s2)})`)
  const gB = guideHere(currentBeat(s2, C()), C()), gBw = guideHere(currentBeat(s2, W), W)
  ok(gB.kind === 'bang' && (gB.target as { stop?: string })?.stop === 'bonn', 'tool-bonn in the Glade: the ! on Bonn')
  ok(gBw.kind === 'trail' && gBw.target?.at === 'stone', 'tool-bonn from the Wilds: the trail to the stone (still ONE)')
  ok(guideHere(currentBeat(s2, C()), C(), true).kind === 'none', 'tool-bonn while her talk has the screen: nothing')
  // Bonn: ask, ask, hand-over (gift), try it; the gift lights the forestry socket
  const talkThrough = (t0: Tut, f: 'bonn' | 'otto') => {
    let tt = t0, c = friendStart(tt, f), lines: string[] = []
    const act = { set: (x: Tut) => { tt = x }, go: (i: number | null) => { if (i !== null) c = { ...c, i } }, give: (g: TutGift) => { tt = gift(tt, g).t; return true } }
    for (let k = 0; k < 10; k++) { const nd = friendNode(tt, c, act); lines.push(nd.line); if (c.i >= c.script.length - 1) break; advanceFriend(tt, c, act) }
    return { t: tt, c, lines }
  }
  const b = talkThrough(s2, 'bonn')
  ok(b.c.skip === 'ask' && b.c.script.join() === SKIP_SCRIPT.bonn.join(), 'Bonn opens the skip talk (not her bark)')
  ok(b.lines.join('|') === SKIP_SCRIPT.bonn.map(line).join('|'), `Bonn says the signed skip lines in order (${b.lines.length})`)
  ok(b.t.gifts.includes('pruner') && socketLit(b.t, 'forestry') && !socketLit(b.t, 'prospecting'), 'the pruner handed: forestry lit, prospecting still empty')
  ok(friendNode(s2, { ...friendStart(s2, 'bonn'), i: 2 }, { set: () => {}, go: () => {}, give: () => true }).scene === line('bonn.b1.skip.gift.scene'), 'the hand-over carries the signed scene box')
  s2 = b.t
  ok(skipStep(s2, 'bonn') === 'try' && at(s2) === 'tool-bonn', 'pruner in hand, not tried: still tool-bonn (the try step)')
  const again = friendStart(s2, 'bonn')
  ok(again.skip === 'try' && again.script.join() === 'bonn.b1.skip.try' && giftAt(again) === -1, 'talk again before trying: her try line, nothing handed')
  ok(skipTried(s2, 'prospecting').f === null, 'a stone broken does not close Bonn\'s quest')
  const tb = skipTried(s2, 'forestry'); ok(tb.f === 'bonn', 'the first cut closes Bonn\'s quest'); s2 = tb.t
  ok(at(parseTut(JSON.parse(JSON.stringify(s2)))!) === 'tool-otto', 'reload: Bonn\'s quest stays done, on to tool-otto')
  const gO = guideHere(currentBeat(s2, C()), C()); ok(gO.kind === 'bang' && (gO.target as { stop?: string })?.stop === 'otto', 'tool-otto: the ! on Otto')
  const o = talkThrough(s2, 'otto')
  ok(o.lines.join('|') === SKIP_SCRIPT.otto.map(line).join('|') && o.t.gifts.includes('spike') && socketLit(o.t, 'prospecting'), 'Otto: the signed skip lines, the spike handed and lit')
  s2 = o.t
  ok(at(s2) === 'tool-otto' && friendStart(s2, 'otto').script.join() === 'otto.b1.skip.gift', 'spike in hand: still tool-otto; a talk = where to try it')
  s2 = skipTried(s2, 'prospecting').t
  ok(at(s2) === 'home' && s2.gifts.includes('pruner') && s2.gifts.includes('spike'), `both tried: home to Greg, both tools held (got ${at(s2)})`)
  ok(friendStart(s2, 'bonn').script.join() === 'bonn.b1.bark' && friendStart(s2, 'otto').script.join() === 'otto.b1.bark', 'quests done: their barks again')
  s2 = endFirstSteps(s2); ok(at(s2) === 'fold', 'then the fold as ever')
  // a partial skipper: had Bonn's tour talk, never Otto's -> only Otto's quest
  const part = { ...seedTutAt('tour-otto')!, b2: 'none' as const, m70: 'thanked' as const }
  ok(skipStep(part, 'bonn') === null && at(part) === 'tool-otto', `walked as far as Otto, then the gate: only Otto's quest (got ${at(part)})`)
  // the walk-through keeper and a newborn: never owed
  ok(SKIP_IDS.every(id => SCRIPT.find(b => b.id === id)!.done(seedTutAt('home')!, C())), 'tour keeper: both quests read done')
  ok(skipStep(freshTut(), 'bonn') === null && friendStart(freshTut(), 'bonn').script.join() === 'bonn.b1.bark', 'a newborn before the gate: no quest, Bonn barks')
  ok(skipStep(legacyTut(), 'otto') === null, 'legacy: never')
  // the lines are SIGNED, word for word: each id's bold Main in batch 11-28a § 3 (scene brackets off)
  const b28 = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-28a.md', 'utf8'), sec3 = b28.slice(b28.indexOf('## 3.'), b28.indexOf('## Counts'))
  const ids = [...SKIP_SCRIPT.bonn, ...SKIP_SCRIPT.otto, 'bonn.b1.skip.gift.scene', 'otto.b1.skip.gift.scene', 'bonn.b1.skip.done', 'otto.b1.skip.done', 'quest.b1.skip.bonn', 'quest.b1.skip.otto']
  for (const id of ids) {
    const row = sec3.split('\n').find(r => r.startsWith(`| \`${id}\``)), m = row?.split('|')[2].trim().match(/^\*\*(.+?)\*\*/)
    ok(!!m && m[1].replace(/^\[SCENE: (.*)\]$/, '$1') === GLADE_LINES[id]?.text, `signed ${id} word for word`)
  }
}

// ── never for a legacy keeper or a pre-M251 garden ──
ok(!directorOn(legacyTut()), 'legacy: off')
ok(!directorOn(parseTut({ v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: [], fs: 'done' })), 'pre-M251 folded garden: off')
ok(directorOn(freshTut()), 'newborn: on')

// ── the champion's 100: only the named big one ──
setBigOneNode(null); ok(champChunk('n1') === CHAMP.chunk, 'no big one named: 30 as ever')
setBigOneNode('n1'); ok(champChunk('n1') === 100 && FIRST_CHUNK === 100 && champChunk('n2') === CHAMP.chunk, 'the big one drops 100, any other 30')
setBigOneNode(null)

// ── the signed ather-nodes line (batch 11-28a § 2 MAIN, word for word) ──
const batch = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-28a.md', 'utf8')
ok(batch.includes(`**${atherNodesTitle('{biome}')}**`), 'title = canon MAIN')
const note = atherNodesNote('{biome}', 2).replace('2 stretches', '{n} stretch(es)')
ok(batch.includes(`**${note}**`), 'note = canon MAIN')
ok(atherNodesNote('woods', 1).endsWith('1 stretch of Hollow ground in the Wilds.') && atherNodesNote('woods', 3).includes('3 stretches'), 'plural')

// ── the journal hold: one source, no marks, the trail only when the director gives one ──
postEntries('first-steps', [{ id: 'first-steps', hand: 'keeper', title: 'First Steps', note: '', where: { zone: 'glade', x: 1, z: 1 } }])
postEntries('ather-nodes', [{ id: 'ather-node', hand: 'keeper', title: 'x', note: '', where: { zone: 'wilds', x: 5, z: 5 } }])
holdJournal({ source: 'first-steps', trail: null })
ok(getJournal().entries.map(e => e.id).join() === 'first-steps', 'held: only First Steps in the journal')
ok(guides('glade').markers.length === 0 && guides('glade').trails.length === 0, 'held, no trail beat: no marks, no trail (no compass glare)')
holdJournal({ source: 'first-steps', trail: { zone: 'wilds', x: 9, z: 9 } })
ok(guides('wilds').trails.length === 1 && guides('glade').trails.length === 0, 'a trail beat: one trail, in its zone')
// M350: the director's '!' spot is the compass's ONE mark (glaring, titled First Steps), in its zone only
holdJournal({ source: 'first-steps', trail: null, mark: { zone: 'glade', x: 4, z: 6 } })
{ const qm = questMarks('glade')
  ok(qm.length === 1 && qm[0].x === 4 && qm[0].z === 6 && qm[0].glare === true && qm[0].title === 'First Steps', `bang beat: one glaring compass mark on the '!' (${JSON.stringify(qm)})`)
  ok(questMarks('wilds').length === 0 && guides('glade').trails.length === 0, 'bang beat: no mark in another zone, no trail') }
holdJournal({ source: 'first-steps', trail: null, mark: null })
ok(questMarks('glade').length === 0, 'talk / dial / arrow beat (no spot): no compass mark')
// the real path: setTutGuide hands the '!' spot to the hold on bang + trail beats only
setTutGuide({ on: true, beat: 'wake', n: 1, kind: 'bang', spot: { zone: 'glade', x: 7, z: 8 } })
ok(questMarks('glade').length === 1 && questMarks('glade')[0].x === 7, 'setTutGuide bang -> compass mark at the spot')
setTutGuide({ on: true, beat: 'bigone', n: 20, kind: 'trail', spot: { zone: 'wilds', x: 30, z: 40 } })
ok(questMarks('wilds').length === 1 && guides('wilds').trails.length === 1, 'setTutGuide trail -> compass mark + trail')
setTutGuide({ on: true, beat: 'dial', n: 8, kind: 'dial', spot: null })
ok(questMarks('glade').length === 0 && questMarks('wilds').length === 0, 'setTutGuide dial -> no compass mark')
setTutGuide(TUT_OFF)
holdJournal(null)
ok(getJournal().entries.length === 2, 'released: every source back')

console.log(`tutorial-script: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
