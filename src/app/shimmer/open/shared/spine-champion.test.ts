// THE TUTORIAL SPINE's ACT 5 (BETA M402 s5): act 4 (tour) -> 5 only after the tour + Otto's pad, the ask opens Brightstead on the
// map (strict M403 order), find -> climb -> defeat, the big one's fall -> act 6 (marker back on Greg, the welcome back once),
// the per-keeper tower seed is stable and builds, and the signed 12-03k act-5 lines word for word.
//   npx tsx src/app/shimmer/open/shared/spine-champion.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { advance, freshSpine, parseSpine, spineAt, spineQuest, spineTarget, type Spine } from './spine'
import { freshTut } from '../ather/glade-tutorial'
import { openMapPlace, placesOpen } from '../ather/map-unlock'
import { buildTower } from '../ather/tower'
import { champEnter, heardAsk, reachDoor, reachRoof, fellBigOne, heardBack, champTowerOn, brightsteadGo, champTowerSeed, onTowerRoof,
  doorSpot, topSpot, spineChampStart, spineChampNode, DOOR_REACH, type SChampCursor } from '../ather/spine-champion'
import { spineFoldStart } from '../ather/spine-fold'
import { ASK_SCENE, ASK_SCRIPT, BACK_SCRIPT, CHAMP_LINES, CHOICE_GO, CHOICE_WAIT, MAP_BRIGHTSTEAD, QUEST_BACK, QUEST_CLIMB, QUEST_DEFEAT,
  QUEST_FIND, ZONE_CLEARED, GROUND_CLEAR } from './spine-champion-lines'
import { ANSWERS } from '../ather/greg-talk'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// ── act 4 -> 5: only on the tour, only after the tour AND Otto's pad ───────────────────────────────────────────────────
const a4tour: Spine = { ...spineAt(4), glade: true, split: 'tour' }
ok(champEnter(a4tour, false, true) === a4tour, 'C5 tour not walked: stays act 4')
ok(champEnter(a4tour, true, false) === a4tour, "C5 Otto's pad not done: stays act 4")
const a5 = champEnter(a4tour, true, true)
ok(a5.act === 5 && !a5.asked, 'C5 tour + Otto -> act 5, ask owed')
ok(champEnter({ ...a4tour, split: 'main' }, true, true).act === 4, 'C5 main line never enters act 5 here')
ok(champEnter({ ...spineAt(4) }, true, true).act === 4, 'C5 not through the Glade: stays act 4')
ok(champEnter(spineAt(3), true, true).act === 3, 'C5 act 3 untouched')
ok(spineTarget(a5) === 'greg' && spineQuest(a5) === null, 'C5 act 5 before the ask: marker Greg, no quest line')
ok(!champTowerOn(a5) && !brightsteadGo(a5), 'C5 no tower and no Brightstead stop before the ask')

// ── the ask (either answer) -> the map opens Brightstead (story order) ─────────────────────────────────────────────────
ok(JSON.stringify(spineChampStart(a5)) === JSON.stringify({ seg: 'ask', i: 0 }), 'C5 E at Greg in act 5 = the ask')
const said: string[] = []; let cur: SChampCursor | null = { seg: 'ask', i: 0 }, asked = 0, backed = 0, scene: string | undefined
const acts = { go: (c: SChampCursor | null) => { cur = c }, asked: () => { asked++ }, back: () => { backed++ } }
for (let k = 0; k < ASK_SCRIPT.length; k++) {
  const node = spineChampNode(cur!, acts); said.push(node.line); if (node.scene) scene = node.scene
  if (k < ASK_SCRIPT.length - 1) { ok(node.options.length === 1 && node.options[0].label === ANSWERS.more, `C5 ask line ${k + 1}: More`); node.options[0].pick() }
  else { ok(node.options.map(o => o.label).join('|') === `${CHOICE_GO}|${CHOICE_WAIT}`, 'C5 ask ends on I\'ll go. / Not yet.'); node.options[0].pick() }
}
ok(said.join('|') === ASK_SCRIPT.map(id => CHAMP_LINES[id]).join('|'), 'C5 the ask in signed order')
ok(scene === ASK_SCENE, 'C5 the scene box shows once, with greg.b2.ask.5')
ok(asked === 1 && cur!.seg === 'go' && spineChampNode(cur!, acts).line === CHAMP_LINES['greg.b2.go'], "C5 I'll go. -> asked + greg.b2.go")
{ let c2: SChampCursor | null = { seg: 'ask', i: ASK_SCRIPT.length - 1 }, a2 = 0
  spineChampNode(c2, { go: c => { c2 = c }, asked: () => { a2++ }, back: () => {} }).options[1].pick()
  ok(a2 === 1 && c2!.seg === 'wait' && spineChampNode(c2!, acts).line === CHAMP_LINES['greg.b2.wait'], 'C5 Not yet. -> asked too + greg.b2.wait') }
const s5 = heardAsk(a5)
{ const x4 = spineAt(4); ok(s5.asked && heardAsk(s5) === s5 && heardAsk(x4) === x4, 'C5 heardAsk once, act 5 only') }
const t0 = { ...freshTut(), greg: { ...freshTut().greg, welcome: true }, mapOpen: {} }
ok(!placesOpen(t0).has('brightstead') && placesOpen(openMapPlace(t0, 'brightstead')).has('brightstead'), 'C5 the map opens Brightstead (M403)')
ok(!placesOpen(openMapPlace(t0, 'brightstead')).has('garden'), 'C5 Brightstead only: the garden still waits (story order)')
ok(JSON.stringify(spineChampStart(s5)) === JSON.stringify({ seg: 'bark', i: 0 }) && spineChampNode({ seg: 'bark', i: 0 }, acts).line === CHAMP_LINES['greg.t5.bark.open'], 'C5 re-talk while open = the bark')
ok(champTowerOn(s5) && brightsteadGo(s5), 'C5 after the ask: the tower stands, Brightstead is a stop')

// ── find -> climb -> defeat ──────────────────────────────────────────────────────────────────────────────────────────
ok(spineTarget(s5) === 'champion' && spineQuest(s5) === QUEST_FIND, 'C5 marker on the door, quest: find')
ok(reachDoor(s5, DOOR_REACH + 1) === s5, 'C5 too far from the door: not found')
ok(reachDoor(a5, 1) === a5, 'C5 the door before the ask: nothing')
const sf = reachDoor(s5, 2)
ok(sf.found && spineTarget(sf) === 'tower-top' && spineQuest(sf) === QUEST_CLIMB, 'C5 door reached: marker on the roof, quest: climb')
const sc = reachRoof(sf)
ok(sc.climbed && spineQuest(sc) === QUEST_DEFEAT && spineTarget(sc) === 'tower-top', 'C5 roof reached: quest: defeat')
ok(reachRoof(s5).found && reachRoof(s5).climbed, 'C5 a roof reached without the door still counts the tower found')
ok(advance(sc, 5) === sc, 'C5 act 5 cannot close before the big one falls')
ok(fellBigOne(a5) === a5, 'C5 a fall before the ask changes nothing')
{ const x4 = spineAt(4), x6 = spineAt(6); ok(fellBigOne(x4) === x4 && fellBigOne(x6) === x6, 'C5 a fall outside act 5 changes nothing') }
const s6 = fellBigOne(sc)
ok(s6.act === 6 && s6.felled && !s6.back, 'C5 the big one falls -> act 6')
ok(fellBigOne(s6) === s6, 'C5 fall is once')
ok(spineTarget(s6) === 'greg' && spineQuest(s6) === QUEST_BACK, 'C5 act 6: marker on Greg, quest: Go back to Greg at the Glade.')
ok(!brightsteadGo(s6) && champTowerOn(s6), 'C5 act 6: no Brightstead stop, the tower still stands')

// ── the welcome back, once, then the fold ────────────────────────────────────────────────────────────────────────────
ok(JSON.stringify(spineChampStart(s6)) === JSON.stringify({ seg: 'back', i: 0 }), 'C5 act 6 first E = greg.t5.back')
cur = { seg: 'back', i: 0 }; const back: string[] = []
for (let k = 0; k < BACK_SCRIPT.length; k++) { const node = spineChampNode(cur!, acts); back.push(node.line); node.options[0].pick() }
ok(back.join('|') === BACK_SCRIPT.map(id => CHAMP_LINES[id]).join('|') && backed === 1, 'C5 back.1-2 in order, then on (back())')
const s6b = heardBack(s6)
ok(s6b.back && spineChampStart(s6b) === null && spineQuest(s6b) === null, 'C5 back heard: act 6 talk is the fold now')
ok(spineFoldStart(s6b, { ...freshTut(), folded: false }) !== null, 'C5 after the back: the fold talk starts (spine-fold.ts)')
{ const x5 = spineAt(5); ok(heardBack(x5) === x5, 'C5 heardBack ignored in act 5') }
ok(spineChampStart(spineAt(7)) === null && spineChampStart(null) === null, 'C5 nothing in act 7 / no spine')

// ── save round trip ──────────────────────────────────────────────────────────────────────────────────────────────────
const rt = parseSpine(JSON.parse(JSON.stringify(sc)))!
ok(rt.asked && rt.found && rt.climbed && !rt.felled, 'C5 act-5 facts survive a reload')
const old = parseSpine({ v: 1, act: 5 })!
ok(!old.asked && !old.felled && !old.back, 'C5 an older save reads act 5 facts as false')
ok(!freshSpine().asked && spineAt(6).felled && !spineAt(6).back, 'C5 spineAt(6) = act 5 walked, the welcome back owed')

// ── the tower: per-keeper seed, stable, builds, roof + door spots ─────────────────────────────────────────────────────
const seeds = ['u_abc', 'u_abd', 'Ash', '', null].map(champTowerSeed)
ok(seeds.every(x => /^[a-z0-9-]{1,24}$/.test(x)), `C5 seeds are tower seeds (${seeds.join(',')})`)
ok(champTowerSeed('u_abc') === champTowerSeed('u_abc') && champTowerSeed(' u_abc ') === champTowerSeed('u_abc'), 'C5 seed stable for one keeper')
ok(new Set(seeds.slice(0, 3)).size === 3, 'C5 different keepers, different seeds')
ok(champTowerSeed('') === champTowerSeed(null), 'C5 no keeper = one anon seed')
const flat = () => 10
const A = buildTower(champTowerSeed('u_abc'), { x: 100, z: 200 }, flat), B = buildTower(champTowerSeed('u_abc'), { x: 100, z: 200 }, flat)
ok(A.parts.length === B.parts.length && A.layouts.join() === B.layouts.join() && A.floors === B.floors, 'C5 same keeper, same tower (seeded)')
const C = buildTower(champTowerSeed('u_abd'), { x: 100, z: 200 }, flat)
ok(A.layouts.join() !== C.layouts.join() || A.w !== C.w || A.d !== C.d, 'C5 another keeper, another tower')
const top = topSpot(A), door = doorSpot(A)
ok(onTowerRoof(A, top.x, A.roofY, top.z) && !onTowerRoof(A, top.x, A.roofY - A.floorH, top.z), 'C5 the roof spot is on the roof, a floor below is not')
ok(!onTowerRoof(A, door.x, A.y, door.z), 'C5 the door is not the roof')
ok(Math.hypot(door.x - A.door.x, door.z - A.door.z) < 0.01, 'C5 the door spot = the generator\'s door')

// ── canon: 12-03k act 5 word for word, MAIN ───────────────────────────────────────────────────────────────────────────
const CANON_K = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03k.md'
if (existsSync(CANON_K)) {
  const md = readFileSync(CANON_K, 'utf8'), act5 = md.slice(md.indexOf('## ACT 5'), md.indexOf('## ACT 6'))
  ok(/^\*\*SIGNED by Alex 2026-12-03/m.test(md) && /all else MAIN/.test(md), 'C5 12-03k SIGNED, MAIN')
  for (const [id, text] of Object.entries(CHAMP_LINES)) {
    const m = act5.match(new RegExp('`' + id.replace(/\./g, '\\.') + '`(?: \\[[^\\]]*\\])? GREG: (.+?) \\*\\('))
    ok(!!m && m[1] === text, `C5 ${id} word for word (${m?.[1]})`)
  }
  ok(act5.includes(`[SCENE: ${ASK_SCENE}]`), 'C5 the scene word for word')
  ok(act5.includes(`> ${CHOICE_GO} *(`) && act5.includes(`> ${CHOICE_WAIT} *(`), 'C5 the two answers word for word')
  ok(act5.includes(`PROMPT: ${MAP_BRIGHTSTEAD} *(`), 'C5 map.brightstead word for word')
  for (const q of [QUEST_FIND, QUEST_CLIMB, QUEST_DEFEAT, QUEST_BACK]) ok(act5.includes(`QUEST: ${q} *(`), `C5 quest "${q}" word for word`)
  ok(act5.includes(`UI: ${ZONE_CLEARED} *(`) && act5.includes(`UI: ${GROUND_CLEAR} *(`), 'C5 the zone-cleared toast word for word')
  ok(!Object.values(CHAMP_LINES).some(t => /champion|\bgate\b/i.test(t)), 'C5 no "champion", no "gate" on screen')
} else console.log('SKIP (C5 canon): athernyx canon not on this machine')

console.log(`spine-champion: ${n - fails}/${n} pass`)
if (fails) { console.log(`FAIL ${fails}`); process.exit(1) }
