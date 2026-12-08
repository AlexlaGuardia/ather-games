// Run: npx tsx src/app/shimmer/open/ather/otto-stone.test.ts
// M504 (Alex RULED 12-08): the skip path's Otto quest ('There's a stone beside us', the try step) needs a node a Prospecting-1
// newborn can name: the game seeds a level-1 STONE beside Otto, nearer than every node placed there, and the try step's '!' +
// the journal's compass point at it. The ask step still points at Otto.
import { gladeNodes, withOttoStone, ottoStoneAt, OTTO_STONE_ID, OTTO_STONE_R } from './glade-nodes'
import { currentBeat, seedTutAt, type Ctx } from './tutorial-script'
import { toolQuestEntries, type FirstStepsWorld } from './first-steps'
import { gift as tutGift, skipStep, type Tut } from './glade-tutorial'
import { learnLevel, nodeNameAt } from './prospect-learn'
import { CRYSTAL_NAME } from './prospecting'
import type { Prop } from '../../world/builder-props'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// the live Glade (12-08 prod layer): Otto + the five nodes Alex placed beside him
const OTTO = { x: -316, z: 112, yaw: 0.8353565593244945 }
const PLACED: Prop[] = [
  { id: 'nmwxpjtae', k: 'node:seep_s', x: -310.5, z: 100, q: 0, s: 1 }, { id: 'nmwxpkrb7', k: 'node:violet', x: -316.5, z: 104.5, q: 0, s: 1 },
  { id: 'nmwxpkyh4', k: 'node:storm', x: -322.5, z: 104, q: 0, s: 1 }, { id: 'nmwxpl16y', k: 'node:earth', x: -322, z: 109, q: 0, s: 1 },
  { id: 'nmwxpl4hj', k: 'node:water', x: -328, z: 108, q: 0, s: 1 },
]
const flat = () => 2, d = (a: { x: number; z: number }) => Math.hypot(a.x - OTTO.x, a.z - OTTO.z)
const base = gladeNodes(PLACED, flat), W = withOttoStone(base, OTTO, flat)
const stone = W.crystals.find(c => c.id === OTTO_STONE_ID)
ok(!base.crystals.some(c => c.kind === 'stone'), 'the layer alone has no stone (the builder palette has none)')
ok(!!stone && stone.kind === 'stone' && stone.y === 2 && W.crystals.length === base.crystals.length + 1, `one stone added, on the ground (${JSON.stringify(stone)})`)
ok(!!stone && Math.abs(d(stone) - OTTO_STONE_R) < 1e-9, `${OTTO_STONE_R} m from Otto`)
const byDist = [...W.crystals].sort((a, b) => d(a) - d(b))
ok(byDist[0].id === OTTO_STONE_ID && d(byDist[1]) - d(byDist[0]) > 2, `the stone is the nearest node to Otto by > 2 m (${byDist.map(c => `${c.kind}@${d(c).toFixed(1)}`).join(' ')})`)
ok(learnLevel('stone') === 1 && nodeNameAt('stone', 1) === CRYSTAL_NAME.stone && nodeNameAt('stone', 1) !== '???', 'a Prospecting-1 newborn can name it')
ok(base.crystals.every(c => nodeNameAt(c.kind, 1) === '???' || c.kind === 'seep_s'), 'the placed nodes beside him are ??? to a newborn (but the far seep): why the stone is needed')
ok(W.crystalsNear(stone!.x, stone!.z, 1).some(c => c.id === OTTO_STONE_ID) && !base.crystalsNear(stone!.x, stone!.z, 1).length, 'the aim search finds it')
ok(withOttoStone(base, null, flat) === base && withOttoStone(base, OTTO, () => NaN) === base, 'no Otto / off the land: nothing added')
ok(withOttoStone(W, OTTO, flat).crystals.filter(c => c.id === OTTO_STONE_ID).length === 1, 'never twice')
const moved = ottoStoneAt({ ...OTTO, x: OTTO.x + 10 }), turned = ottoStoneAt({ ...OTTO, yaw: OTTO.yaw + Math.PI })
ok(Math.abs(moved.x - stone!.x - 10) < 1e-9 && Math.abs(turned.x - OTTO.x + (stone!.x - OTTO.x)) < 1e-9, 'it follows Otto (moved / turned in Place mode)')

// ── the director + the journal ──────────────────────────────────────────────────────────────────────────────────────────────
const C: Ctx = { zone: 'glade', cutscene: false, mapSeen: false, arrowDone: false }
const ask = seedTutAt('tool-otto')!, tried: Tut = tutGift(ask, 'spike').t
ok(skipStep(ask, 'otto') === 'ask' && skipStep(tried, 'otto') === 'try', `steps ask -> try (${skipStep(ask, 'otto')}, ${skipStep(tried, 'otto')})`)
const bA = currentBeat(ask, C), bT = currentBeat(tried, C)
ok(bA?.id === 'tool-otto' && bA.guide.kind === 'bang' && JSON.stringify(bA.guide.target) === '{"at":"stop","stop":"otto"}', `ask: the '!' on Otto (${JSON.stringify(bA?.guide)})`)
ok(bT?.id === 'tool-otto' && bT.n === bA?.n && bT.guide.kind === 'bang' && JSON.stringify(bT.guide.target) === '{"at":"ottostone"}', `try: the '!' on his stone, same beat (${JSON.stringify(bT?.guide)})`)
const bonnTry = tutGift(seedTutAt('tool-bonn')!, 'pruner').t, bB = currentBeat(bonnTry, C)
ok(bB?.id === 'tool-bonn' && JSON.stringify(bB.guide.target) === '{"at":"stop","stop":"bonn"}', 'Bonn\'s try step is unchanged (her tree stands beside her)')
const P = { x: 0, z: 0 }, w: FirstStepsWorld = { greg: P, gate: P, stone: P, bigone: null, ottoStone: { x: stone!.x, z: stone!.z },
  stops: { bonn: P, hazel: P, otto: OTTO, sax: P, tess: P, yarrow: P, mallow: P, fennel: P } }
const eA = toolQuestEntries(ask, w).find(e => e.id === 'tool-otto'), eT = toolQuestEntries(tried, w).find(e => e.id === 'tool-otto')
ok(eA?.where?.x === OTTO.x && eA.where.z === OTTO.z, 'journal ask: the compass on Otto')
ok(eT?.where?.x === stone!.x && eT.where.z === stone!.z && eT.where.zone === 'glade', `journal try: the compass on the stone (${JSON.stringify(eT?.where)})`)
ok(toolQuestEntries(tried, { ...w, ottoStone: null }).find(e => e.id === 'tool-otto')?.where?.x === OTTO.x, 'no stone drawn: back to Otto')

console.log(`otto-stone: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
