// Run: npx tsx src/app/shimmer/open/ather/glade-teach-pads.test.ts   (BETA M404 s1)
// pad <-> teacher map (fc3d9c3), pads stand beside their teacher on the live layer, the retired shed-scale quest is gated,
// Your First Catch steps (12-03l), and every shipped line read word for word from the SIGNED canon files.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { hearPad, padVisited, padUsed } from './glade-teach-pads'
import { champEnter } from './spine-champion'
import { spineAt } from '../shared/spine'
import { TEACH_PADS, PAD_LINES, catchTalk, padOfTeacher, teachPadSpots, nearestPad, usePad, padSays, freshPads, parsePads, padBeside, yarrowHandsStick, shedScaleQuestOn, firstCatchEntry, CATCH_STEP, STICK_SCRIPT, CATCH_CLOSE, PAD_SIDE, PAD_REACH } from './glade-teach-pads'
import { ROOMS } from './rooms'
import { fresh, migrate, doStep, hasStick, currentStep } from './rinquest'
import { parseGladeLayer } from './glade-layer'
import { setGladePeople } from './glade-people'
import { gladePeople } from './glade-cluster'
import { fennelScript, fennelStart, questAt } from './glade-fennel-talk'
import { freshTut } from './glade-tutorial'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// 1. the map: six pads, the ruled teachers, the pad names of 12-03a
const want: Record<string, [string, string[]]> = { woodwork: ['Woodwork Pad', ['hazel']], stone: ['Stone Pad', ['sax']], rinn: ['Rinn Pad', ['yarrow']], hearth: ['Hearth Pad', ['fennel']], herb: ['Herb Pad', ['tess', 'mallow']], smith: ['Smith Pad', ['otto']] }
ok(TEACH_PADS.length === 6, 'six pads')
for (const p of TEACH_PADS) {
  ok(ROOMS[p.room].name === want[p.pad][0], `${p.pad} opens the ${want[p.pad][0]} (${ROOMS[p.room].name})`)
  ok(JSON.stringify(p.teachers) === JSON.stringify(want[p.pad][1]), `${p.pad} taught by ${want[p.pad][1]}`)
  ok(p.teachers.includes(p.at as never), `${p.pad} stands beside one of its teachers`)
}
for (const t of ['hazel', 'sax', 'yarrow', 'fennel', 'tess', 'mallow', 'otto'] as const) ok(padOfTeacher(t), `${t} teaches a pad`)
ok(padOfTeacher('yarrow')!.pad === 'rinn' && padOfTeacher('otto')!.pad === 'smith' && padOfTeacher('mallow')!.pad === 'herb', 'Yarrow Rinn, Otto Smith, Mallow Herb')

// 2. placement on the LIVE layer: each pad beside its teacher, clear of every other person, pads apart
const root = join(__dirname, '../../../../..')
const live = parseGladeLayer(JSON.parse(readFileSync(join(root, 'src/app/shimmer/world/glade-edits.json'), 'utf8')))
setGladePeople(live.props)
const people = gladePeople()
const spots = teachPadSpots(people)
ok(spots.length === 6, `six pad spots (${spots.length})`)
for (const s of spots) {
  const p = TEACH_PADS.find(x => x.pad === s.pad)!, t = people.find(q => q.who === p.at)!
  const d = Math.hypot(s.x - t.x, s.z - t.z)
  ok(d > PAD_SIDE - 0.1 && d < PAD_SIDE + 1, `${s.pad} pad ${d.toFixed(2)} m from ${p.at}`)
  for (const q of people) if (q !== t) ok(Math.hypot(q.x - s.x, q.z - s.z) > 1.6, `${s.pad} pad clear of ${q.who} (${Math.hypot(q.x - s.x, q.z - s.z).toFixed(2)})`)
  for (const o of spots) if (o !== s) ok(Math.hypot(o.x - s.x, o.z - s.z) > 2.4, `${s.pad} pad clear of the ${o.pad} pad`)
  ok(nearestPad(spots, t.x, t.z, PAD_REACH + PAD_SIDE + 1)?.pad === s.pad || p.pad === 'herb', `standing at ${p.at}, the nearest pad is theirs`)
}
// the side rule: the pad goes to the emptier side
{ const a = padBeside({ x: 0, z: 0, yaw: 0 }, [{ x: 3, z: 0 }]); ok(a.x < 0, `pad goes left when someone stands on the right (${a.x})`) }
{ const a = padBeside({ x: 0, z: 0, yaw: 0 }, [{ x: -3, z: 0 }]); ok(a.x > 0, 'pad goes right when someone stands on the left') }

// 3. the lesson: teach until used, done on the first use only
let s = freshPads()
ok(padSays(s, 'woodwork').text === PAD_LINES['hazel.b1.teach'].text, 'woodwork says Hazel teach first')
const u1 = usePad(s, 'woodwork'); ok(u1.fresh, 'first use is fresh'); s = u1.s
ok(padSays(s, 'woodwork').text === PAD_LINES['hazel.b1.done'].text, 'then Hazel done')
ok(!usePad(s, 'woodwork').fresh, 'a repeat use is not fresh')
ok(JSON.stringify(parsePads({ v: 1, used: ['herb', 'bogus', 'herb'] }).used) === '["herb"]', 'parse drops unknown + dupes')
ok(parsePads(null).used.length === 0 && parsePads({ v: 2 }).used.length === 0, 'bad save = fresh')

// 4. the shed-scale quest is retired under the flag; live (no flag) still runs it
ok(shedScaleQuestOn(false) && !shedScaleQuestOn(true), 'shed-scale quest only off the flag')
{ const t = { ...freshTut(), greg: { welcome: true, moglins: true, spirits: true, wilds: true } }
  const live = fennelStart(t, false, 0), spine = { ...live, spine: true }
  ok(fennelScript(live).includes('fennel.b1.gift.1') && questAt(live) >= 0, 'live Fennel still walks gift .1-.3 and starts the old quest')
  ok(!fennelScript(spine).some(x => /fennel\.b1\.(gift\.[123]|done\.1)$/.test(x)) && questAt(spine) < 0, 'spine Fennel: gift .1-.3 / done .1 retired, starts nothing')
  ok(fennelScript(spine).includes('fennel.b1.gift.4'), 'spine Fennel still hands the bait jar (gift .4)') }

// 5. Your First Catch: Yarrow's stick -> catch -> Fennel
{ const q0 = fresh(); ok(!hasStick(q0), 'a newborn has no stick')
  const h = yarrowHandsStick(q0); ok(h.handed && hasStick(h.q), 'Yarrow hands the worn rinstick')
  ok(h.q.step === CATCH_STEP && currentStep(h.q)?.id === 'catch', 'the quest stands at the catch step')
  ok(!yarrowHandsStick(h.q).handed, 'never handed twice')
  ok(!yarrowHandsStick(migrate(null)).handed, 'a pre-M22 keeper keeps theirs (nothing handed)')
  ok(firstCatchEntry(h.q)?.title === 'Your First Catch' && !firstCatchEntry(h.q)!.struck, 'journal: Your First Catch, open')
  ok(doStep(h.q, { kind: 'talk', who: 'fennel', hasCatch: false }).q === h.q, 'Fennel without a catch: nothing')
  const d = doStep(h.q, { kind: 'talk', who: 'fennel', hasCatch: true }).q
  ok(d.state === 'done' && hasStick(d), 'Fennel takes the catch: quest done, stick kept')
  ok(firstCatchEntry(d)?.struck && firstCatchEntry(d)?.note === PAD_LINES['rinstick.log.done'].text, 'journal: done line, struck') }
{ let page = 0, took = 0, closed = false
  const acts = { goto: (p: number) => { page = p }, close: () => { closed = true }, take: () => { took++ } }, labels = { more: 'And then?', bye: 'Bye' }
  const seen: string[] = []
  for (let i = 0; i < 6 && !closed; i++) { const n = catchTalk(page, true, acts, labels); seen.push(n.line); if (i === 0) ok(n.scene === PAD_LINES['fennel.rinstick.close.scene'].text, 'catch talk opens on the scene'); ok(took === 0 || closed, 'never takes mid-talk'); n.options[0].pick() }
  ok(JSON.stringify(seen) === JSON.stringify([CATCH_CLOSE.lines[0], CATCH_CLOSE.lines[1], CATCH_CLOSE.thanks, CATCH_CLOSE.leave].map(id => PAD_LINES[id].text)), `catch talk walks Step C in order (${seen.length})`)
  ok(took === 1 && closed, 'the last goodbye takes the catch once and closes')
  const none = catchTalk(0, false, acts, labels); ok(none.line === PAD_LINES['fennel.rinstick.b3'].text, 'no catch = B3') }
ok(STICK_SCRIPT.every(id => PAD_LINES[id]), 'stick script ids all shipped')
ok([CATCH_CLOSE.scene, ...CATCH_CLOSE.lines, CATCH_CLOSE.thanks, CATCH_CLOSE.leave, CATCH_CLOSE.none].every(id => PAD_LINES[id]), 'catch close ids all shipped')

// 6. canon: verbatim from the SIGNED files
const K = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03k.md', 'utf8'), L = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03l.md', 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-03/m.test(K) && /^\*\*SIGNED by Alex 2026-12-03/m.test(L), 'both batches signed')
for (const [id, l] of Object.entries(PAD_LINES)) {
  const row = [...K.split('\n'), ...L.split('\n')].find(r => r.includes('`' + id + '`') && !r.startsWith('|'))
  if (row && /(TOAST|[A-Z]{3,}):|\[SCENE/.test(row)) ok(row.includes(l.text), `${id} verbatim from its id's row: ${JSON.stringify(l.text)}`)
  else ok((K + L).includes(l.text), `${id} verbatim in the signed batch: ${JSON.stringify(l.text)}`)
  ok(!/—|;/.test(l.text), `${id}: no em dash / semicolon`)
}
ok(L.includes('FENNEL: "Oh, look at you. First catch, and it\'s a good one."') && L.includes('FENNEL: "Pot\'s on. It\'s always on."'), 'Step C kept lines are in the file as shipped')
ok(!Object.values(PAD_LINES).some(l => /scale|gives itself|Moonwell at dusk/i.test(l.text)), 'no retired shed-scale words ship')

// M404 s5 (Alex 12-04, ruling A): Otto's teach line HEARD = the Smith pad visited for act 4 -> 5; binding stays tier 3
{ const f = freshPads(), h = hearPad(f, 'smith')
  ok(!padVisited(f, 'smith'), 's5 fresh: smith not visited')
  ok(padVisited(h, 'smith') && !padUsed(h, 'smith'), 's5 heard: smith visited, NOT used (no bind)')
  ok(hearPad(h, 'smith') === h, 's5 hear twice: same save')
  ok(padVisited(usePad(f, 'smith').s, 'smith'), 's5 a pre-s5 used pad still counts')
  ok(!padVisited(h, 'stone'), 's5 hearing Otto visits only the Smith pad')
  ok(JSON.stringify(parsePads(JSON.parse(JSON.stringify(h))).heard) === '["smith"]', 's5 heard survives the save')
  ok(parsePads({ v: 1, used: [], heard: ['smith', 'nope', 'smith'] }).heard?.join() === 'smith', 's5 parse drops junk + dupes')
  ok(parsePads(JSON.parse(JSON.stringify(f))).heard === undefined, 's5 no heard key on a fresh save')
  const a4 = { ...spineAt(4), glade: true, split: 'tour' as const }
  ok(champEnter(a4, true, padVisited(h, 'smith')).act === 5, 's5 tour walked + Otto heard (no bind) -> act 5')
  ok(champEnter(a4, true, padVisited(f, 'smith')).act === 4, 's5 tour walked, Otto unheard -> stays act 4') }

console.log(`glade-teach-pads: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
