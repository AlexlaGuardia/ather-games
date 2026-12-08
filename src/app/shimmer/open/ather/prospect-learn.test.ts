// M501 s4 LEARN THE TRADE (prospect-learn.ts): the RULED level map (Alex 12-08), '???' below it, the dear unknown dial, the
// empty unknown yield, find-only kinds (dewls / pure / ather) held back till learned, the learned-between walk, the teacher slot,
// and the ruler's '???' card. Run: npx tsx src/app/shimmer/open/ather/prospect-learn.test.ts
import { PROSPECT_LEARN, knowsKind, nodeNameAt, learnDial, learnYield, learnedBetween, teacherLinesBetween, FIELD_NOTES, UNKNOWN_NAME, UNKNOWN_DRAIN, TEACHER_MILESTONES, TEACHER_LINE, LEARN_TEXT, learnName, type LearnKind } from './prospect-learn'
import { CRYSTAL_KINDS, CRYSTAL_NAME } from './prospecting'
import { DEWL } from './dewl'
import { skillLadder, rungName } from '../shared/skill-ladder'
import { readFileSync } from 'node:fs'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// the RULED map, word for word (board/rows/M501.md 12-08)
const RULED: Record<LearnKind, number> = { stone: 1, seep_s: 1, raw: 2, dewl: 3, seep_m: 4, seep_l: 6, water: 8, earth: 9, violet: 12, storm: 15, pure: 18, ather: 30, venium: 35, eurleen: 40, egg: 45 }
for (const [k, l] of Object.entries(RULED)) ok(PROSPECT_LEARN[k as LearnKind] === l, `${k} learned at ${l} (got ${PROSPECT_LEARN[k as LearnKind]})`)
ok(Object.keys(PROSPECT_LEARN).length === Object.keys(RULED).length, 'no extra kinds in the map')
for (const k of CRYSTAL_KINDS) ok(k in PROSPECT_LEARN, `every minable kind has a level: ${k}`)
ok(Object.values(PROSPECT_LEARN).every(l => l < 50), '50-100 left open for future ores')
{ const row = readFileSync('board/rows/M501.md', 'utf8')
  ok(/stone\+seep_s 1, raw 2, dewls 3, seep_m 4, seep_l 6, Aqual 8, Dinloid 9, Fuli 12, Rhyloid 15, pure 18, ather 30, venium 35, eurleen 40, hidden 45/.test(row), 'the board row carries the same ruled map')
  ok(CRYSTAL_NAME.water === 'Aqual' && CRYSTAL_NAME.earth === 'Dinloid' && CRYSTAL_NAME.violet === 'Fuli' && CRYSTAL_NAME.storm === 'Rhyloid' && CRYSTAL_NAME.egg === 'Hidden Crystal', 'map kinds = the game names') }

// '???' below, the name at the level, for every node kind
for (const k of CRYSTAL_KINDS) {
  const l = PROSPECT_LEARN[k]
  ok(nodeNameAt(k, l) === CRYSTAL_NAME[k] && knowsKind(k, l), `${k}: named at ${l}`)
  if (l > 1) ok(nodeNameAt(k, l - 1) === UNKNOWN_NAME && !knowsKind(k, l - 1), `${k}: '???' at ${l - 1}`)
}
ok(UNKNOWN_NAME === '???', "unknown reads '???'")

// the dial: unknown = UNKNOWN_DRAIN x every cost; known untouched
{ const d = { need: 2 as const, drain: 3, mana: 12, low: [90, 900] as const, respawnMs: 1 }
  const u = learnDial(d, 'seep_m', 1), k = learnDial(d, 'seep_m', 4)
  ok(UNKNOWN_DRAIN > 1, 'unknown drains more')
  ok(u.mana === 12 * UNKNOWN_DRAIN && u.low[0] === 90 * UNKNOWN_DRAIN && u.low[1] === 900 * UNKNOWN_DRAIN && u.drain === 3, `unknown dial x${UNKNOWN_DRAIN} (${u.mana})`)
  ok(k === d, 'a known node keeps its own dial') }

// the yield
{ const drops = [{ id: 'raw_mana_shard', n: 3 }, { id: DEWL, n: 1 }, { id: 'pure_mana_core', n: 1 }, { id: 'ather_crystal', n: 1 }]
  ok(learnYield('seep_m', drops, 3).length === 0, 'unknown node (seep_m @3): NOTHING')
  ok(learnYield('seep_s', drops, 1).map(d => d.id).join() === 'raw_mana_shard', 'level 1: no dewls, no pure, no ather')
  ok(learnYield('seep_s', drops, 2).every(d => d.id !== DEWL), 'level 2: still no dewls')
  ok(learnYield('seep_s', drops, 3).map(d => d.id).join() === `raw_mana_shard,${DEWL}`, 'level 3: dewls found')
  ok(learnYield('seep_l', drops, 17).every(d => d.id !== 'pure_mana_core') && learnYield('seep_l', drops, 18).some(d => d.id === 'pure_mana_core'), 'pure at 18')
  ok(learnYield('seep_l', drops, 29).every(d => d.id !== 'ather_crystal') && learnYield('seep_l', drops, 30).length === 4, 'ather at 30, everything at 30')
  ok(learnYield('egg', drops, 44).length === 0 && learnYield('egg', drops, 45).length === 4, 'hidden crystal at 45') }

// learnedBetween: (from, to]
ok(learnedBetween(1, 3).join() === 'raw,dewl', `1->3 teaches raw + dewls (${learnedBetween(1, 3)})`)
ok(learnedBetween(2, 3).join() === 'dewl', '2->3 teaches dewls only')
ok(learnedBetween(3, 3).length === 0 && learnedBetween(4, 5).length === 0, 'no level crossed / nothing at 5: nothing')
ok(learnedBetween(0, 100).length === Object.keys(PROSPECT_LEARN).length, 'every kind on the way to 100')
ok(learnedBetween(7, 9).join() === 'water,earth', '7->9 in level order')
ok(LEARN_TEXT.learned(learnedBetween(2, 3).map(learnName)).includes('Dewls'), 'the toast names what was learned')

// teacher lines: milestones ruled, every one written (M501 s5: Otto's signed lines, word-for-word diff in signed-lines-m501.test), said once crossed
ok(TEACHER_MILESTONES.join() === '25,50,75,100', 'teacher milestones 25/50/75/100')
ok(TEACHER_MILESTONES.every(m => !!TEACHER_LINE[m]) && teacherLinesBetween(0, 100).length === 4, 'teacher lines: all four milestones written')
ok(teacherLinesBetween(24, 25).join() === TEACHER_LINE[25] && teacherLinesBetween(25, 49).length === 0 && teacherLinesBetween(49, 76).length === 2, 'the real lines play on crossing their milestones only')
ok(teacherLinesBetween(24, 26, { 25: 'X' }).join() === 'X' && teacherLinesBetween(25, 49, { 25: 'X' }).length === 0, 'a written line plays on crossing its milestone only')

// the ruler: one field note per kind past level 1, hidden as '???' till its level
ok(FIELD_NOTES.length === Object.values(PROSPECT_LEARN).filter(l => l > 1).length, 'a field note per kind past level 1')
{ const n = skillLadder('prospecting').find(r => r.id === 'learn:dewl')!
  ok(!!n && n.level === 3 && n.kind === 'note', 'dewls note on tick 3')
  ok(rungName(n, 2) === UNKNOWN_NAME && rungName(n, 3) === 'Dewls', "the dewls note reads '???' at 2, 'Dewls' at 3") }

console.log(`prospect-learn: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
