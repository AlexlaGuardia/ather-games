// Run: npx tsx src/app/shimmer/open/ather/tutorial-script.test.ts
// M251 s2: the tutorial director. 24 beats in Part B's order, ONE guide each (Part B's kind + target); the current beat is read off the
// save, so a reload (parse a saved copy) resumes on the same beat; a skipped stretch reads done; legacy + pre-M251 gardens never run it.
// Also: the champion's 100 (Alex 11-28), the signed ather-nodes line (batch 11-28a § 2), and the journal hold.
import { readFileSync } from 'fs'
import { SCRIPT, BEAT_IDS, cutsceneAt, currentBeat, directorOn, guideHere, seedTutAt, type Ctx } from './tutorial-script'
import { freshTut, legacyTut, parseTut, heardWelcome, heardMoglins, heardSpirits, gift, heardWilds, hearFriend, answerGate, endFirstSteps, type Tut } from './glade-tutorial'
import { acceptM70, m70Down } from './first-settlement'
import { tryFold } from './garden-fold'
import { champChunk, setBigOneNode, CHAMP, FIRST_CHUNK } from './champion'
import { atherNodesTitle, atherNodesNote } from './ather-nodes-line'
import { holdJournal, postEntries, getJournal, guides } from '../shared/journal'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const C = (o: Partial<Ctx> = {}): Ctx => ({ zone: 'glade', cutscene: false, mapSeen: false, arrowDone: false, ...o })
const at = (t: Tut, c = C()) => currentBeat(t, c)?.id ?? null

// ── the sheet: 24 beats, numbered in order, unique ids, ONE guide each, Part B's kinds ──
ok(SCRIPT.length === 24, `24 beats (got ${SCRIPT.length})`)
ok(SCRIPT.every((b, i) => b.n === i + 1), 'numbered 1-24 in order')
ok(new Set(BEAT_IDS).size === 24, 'unique ids')
const PART_B: Record<number, string> = { 1: 'bang:greg', 2: 'none', 3: 'arrow', 4: 'none', 5: 'none', 6: 'none', 7: 'bang:bonn', 8: 'dial', 9: 'none',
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
step(); t = heardWelcome(t); step(); t = heardMoglins(t); step(); t = heardSpirits(t); t = gift(t, 'grimoire').t; step()
step(C({ arrowDone: true }))
step(C({ arrowDone: true, cutscene: true })); step(C({ arrowDone: true, mapSeen: true }))
t = heardWilds(t); step(C({ arrowDone: true }))
const A = C({ arrowDone: true })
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
t = { ...t, garden: 'done' }; step(C({ arrowDone: true, zone: 'plot' }))
ok(seen.join() === BEAT_IDS.join(), `walked all 24 in order: ${seen.join()}`)
ok(!directorOn(t) && currentBeat(t, A) === null, 'in the garden: the script is over, every guide back on its own rule')

// ── one guide per beat, and across the gate it points the way (still ONE) ──
for (const b of SCRIPT) for (const zone of ['glade', 'wilds', 'plot'] as const) {
  const g = guideHere(b, C({ zone }))
  ok(['bang', 'trail', 'arrow', 'dial', 'none'].includes(g.kind), `beat ${b.id} in ${zone}: one guide kind`)
}
ok(guideHere(SCRIPT[18], C({ zone: 'glade' })).target?.at === 'gate', 'Chamomile from the Glade: the ! on the gate')
ok(guideHere(SCRIPT[21], C({ zone: 'wilds' })).kind === 'trail' && guideHere(SCRIPT[21], C({ zone: 'wilds' })).target?.at === 'stone', 'home from the Wilds: the trail to the stone')
ok(guideHere(SCRIPT[0], C({ zone: 'plot' })).kind === 'none', 'a Glade beat seen from elsewhere: nothing')
for (const b of SCRIPT) ok(guideHere(b, C(), true).kind === 'none', `beat ${b.id}: nothing while a talk / cutscene has the screen`)
ok(guideHere(SCRIPT[3], C()).kind === 'bang' && guideHere(SCRIPT[3], C()).target?.at === 'greg', 'Wilds? owed, talk closed: the ! leads back to Greg (nobody is lost)')
ok(guideHere(SCRIPT[8], C()).target?.at === 'stop', 'Bonn left half-way: the ! back on her')

// ── resume after reload: the beat is read off the saved copy, every beat ──
for (const id of BEAT_IDS) {
  const s = seedTutAt(id)!
  const c = C({ arrowDone: SCRIPT.find(b => b.id === id)!.n > 3, mapSeen: id === 'wilds-lines', cutscene: id === 'map', zone: id === 'chamomile' || id === 'bigone' || id === 'thanks' ? 'wilds' : 'glade' })
  const back = parseTut(JSON.parse(JSON.stringify(s)))
  ok(at(s, c) === id, `seedTutAt(${id}) starts on ${id} (got ${at(s, c)})`)
  ok(at(back!, c) === id, `reload resumes on ${id} (got ${at(back!, c)})`)
}
// ── the skip path: out through the gate first, the big one down: every Glade beat before it reads done ──
let sk = heardWelcome(freshTut())
sk = m70Down({ ...sk }, 'n9', 'n9')
ok(at(sk, C({ zone: 'wilds' })) === 'thanks', `skip path: big one down unasked -> thanks (got ${at(sk, C({ zone: 'wilds' }))})`)
ok(SCRIPT.slice(16, 20).every(b => b.done(sk, C({ zone: 'wilds' }))), 'skip path marks the gate ask, the gate, Chamomile and the big one done')
// walked the stops early: the marker passes over them (Hazel met before Bonn's dial -> the dial reads done)
ok(SCRIPT[7].done({ ...seedTutAt('dial')!, met: ['hazel'] }, A), 'dial passed once Hazel is met')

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
holdJournal(null)
ok(getJournal().entries.length === 2, 'released: every source back')

console.log(`tutorial-script: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
