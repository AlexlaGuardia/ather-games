// M501 skill-ladder.ts: every rung maps to a REAL gate (locked one level under, open at its level, proved by calling the
// gate itself), and every level gate the game has shows up as a rung. Run: npx tsx src/app/shimmer/open/shared/skill-ladder.test.ts
import { skillLadder, rungLit, ladderGroups, groupHeader, rulerTicks, rulerTop, tickKind, MILESTONE_RULE, RULER_RUNWAY, type Rung } from './skill-ladder'
import { SKILL_IDS, type SkillId } from '../../engine/skills'
import { TOOL_DEFS } from '../../engine/tools'
import { levelWhy, levelNeed, FOCUSES } from '../ather/focuses'
import { RINSTICKS } from '../ather/rinsticks'
import { rollRinn, RINN } from '../ather/rinning'
import { rollNyxRinn, NYX_RINN, type NyxWater } from '../continent/rinning-nyx'
import { ALC_POTIONS, levelLock } from '../ather/alchemy-set'
import { activeSwimmer, SWIMMERS } from './swimmer'
import type { Zone } from '../ather/forestry'
import { knowsKind, PROSPECT_LEARN, type LearnKind } from '../ather/prospect-learn'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const ZONES: Zone[] = ['meadows', 'thicket', 'springs', 'trails', 'arid', 'caverns']
const WATERS: NyxWater[] = ['river', 'coast', 'open']
const STEPS = 4000
/** every rinn the game's own roll can hand a keeper at this Rinning level (both sides, every zone / water, swept rng) */
function catchable(level: number): Set<string> {
  const s = new Set<string>()
  for (let i = 0; i < STEPS; i++) {
    const x = (i + 0.5) / STEPS, rng = () => x
    for (const z of ZONES) s.add(rollRinn(level, z, rng).id)
    for (const w of WATERS) s.add(rollNyxRinn(level, w, rng).id)
  }
  return s
}
const catchMemo = new Map<number, Set<string>>()
const canCatch = (id: string, level: number) => { if (!catchMemo.has(level)) catchMemo.set(level, catchable(level)); return catchMemo.get(level)!.has(id) }

/** the game's own gate for a rung, asked at a level */
function gateOpen(skill: SkillId, r: Rung, level: number): boolean {
  if (r.kind === 'tool') return TOOL_DEFS[r.id]?.skillId === skill && levelWhy(r.id, level) === null
  if (r.kind === 'catch') return skill === 'rinning' && canCatch(r.id, level)
  if (r.kind === 'potion') return skill === 'alchemy' && r.id in ALC_POTIONS && levelLock(r.id, level) === null
  if (r.kind === 'note') return skill === 'prospecting' && knowsKind(r.id.replace(/^learn:/, '') as LearnKind, level)   // M501 s4
  return skill === 'rinning' && activeSwimmer(r.id, [r.id], { owner: false }, level) !== null
}

const allMet = SWIMMERS.map(s => s.id)
for (const skill of SKILL_IDS) {
  const lad = skillLadder(skill, allMet)
  for (let i = 1; i < lad.length; i++) ok(lad[i - 1].level <= lad[i].level, `${skill}: rungs climb by level (${lad[i - 1].id} ${lad[i - 1].level} > ${lad[i].id} ${lad[i].level})`)
  for (const r of lad) {
    ok(r.name.length > 0 && r.name !== r.id, `${skill}/${r.id}: a real name, not the id`)
    ok(gateOpen(skill, r, r.level), `${skill}/${r.id}: the gate is open at ${r.level}`)
    if (r.level > 1) ok(!gateOpen(skill, r, r.level - 1), `${skill}/${r.id}: the gate is shut at ${r.level - 1}`)
    ok(rungLit(r, r.level) && !rungLit(r, r.level - 1), `${skill}/${r.id}: lit at its level, grey under it`)
  }
}

// completeness: every level gate in the game is a rung (a gate added later lands on the ladder or this fails)
const ids = (s: SkillId) => new Set(skillLadder(s, allMet).map(r => r.id))
for (const id of [...FOCUSES.forestry, ...FOCUSES.prospecting, ...RINSTICKS]) if (levelNeed(id) > 0)
  ok(ids(TOOL_DEFS[id].skillId as SkillId).has(id), `bench tool ${id} (${TOOL_DEFS[id].skillId} ${levelNeed(id)}) is on its ladder`)
for (const r of [...RINN, ...NYX_RINN]) ok(ids('rinning').has(r.id), `rinn ${r.id} is on the Rinning ladder`)
for (const [id, p] of Object.entries(ALC_POTIONS)) if (p.level) ok(ids('alchemy').has(id), `potion ${id} is on the Alchemy ladder`)
for (const s of SWIMMERS) if (s.level > 0) ok(ids('rinning').has(s.id), `swimmer ${s.id} is on the Rinning ladder`)

// swimmers show only once met; the known gaps stay empty (no invented rungs)
ok(!skillLadder('rinning', []).some(r => r.kind === 'swimmer'), 'no swimmer rung before the keeper has met one')
ok(skillLadder('farming').length === 0 && skillLadder('mana').length === 0, 'Farming + Mana gate nothing by level: empty ladders')
ok(skillLadder('forestry').length === 3 && skillLadder('prospecting').filter(r => r.kind === 'tool').length === 3, 'Forestry + Prospecting: three crafted tiers each')
// M501 s4 (MOVED: Prospecting's ladder now also carries the learn-the-trade field notes): one note per kind learned past level 1
{ const notes = skillLadder('prospecting').filter(r => r.kind === 'note'), want = Object.entries(PROSPECT_LEARN).filter(([, l]) => l > 1)
  ok(notes.length === want.length && want.every(([k, l]) => notes.some(r => r.id === `learn:${k}` && r.level === l)), `prospecting: a field note per learned kind (${notes.length}/${want.length})`)
  ok(notes.every(r => r.hidden), 'prospecting: field notes are hidden till learned')
  ok(!skillLadder('forestry').some(r => r.kind === 'note'), 'no field notes off Prospecting (template skill first)') }

// M501 s2: grouped by level. Every rung lands in exactly one group, at its own level; groups climb strictly; one group per
// distinct level; order inside a group = ladder order; the header names the level.
for (const skill of SKILL_IDS) {
  const lad = skillLadder(skill, allMet), gs = ladderGroups(lad)
  ok(gs.flatMap(g => g.rungs).map(r => `${r.kind}:${r.id}`).join() === lad.map(r => `${r.kind}:${r.id}`).join(), `${skill}: groups hold every rung once, in ladder order`)
  ok(gs.length === new Set(lad.map(r => r.level)).size, `${skill}: one group per distinct level (${gs.length})`)
  for (let i = 1; i < gs.length; i++) ok(gs[i - 1].level < gs[i].level, `${skill}: groups climb strictly (${gs[i - 1].level} then ${gs[i].level})`)
  for (const g of gs) { ok(g.rungs.length > 0, `${skill}: no empty group at ${g.level}`); for (const r of g.rungs) ok(r.level === g.level, `${skill}/${r.id}: in the Level ${g.level} group but needs ${r.level}`) }
}
{ const gs = ladderGroups(skillLadder('rinning', allMet)); ok(gs.length > 1 && gs.length < skillLadder('rinning', allMet).length, `rinning: grouping folds the long ladder (${gs.length} groups)`) }
ok(ladderGroups([]).length === 0, 'an empty ladder has no groups')
{ const mk = (level: number, id: string): Rung => ({ level, kind: 'catch', id, name: id.toUpperCase(), icon: '' })
  const gs = ladderGroups([mk(7, 'a'), mk(2, 'b'), mk(7, 'c'), mk(2, 'd')])
  ok(gs.map(g => `${g.level}:${g.rungs.map(r => r.id).join('')}`).join() === '2:bd,7:ac', `unsorted input groups + sorts (${gs.map(g => g.level)})`) }
ok(groupHeader(12) === 'Level 12', 'header names the level')

// M501 s3: the RULER. One tick per level 1..top, no gaps or repeats; top runs past 100 (and past the keeper's level / the
// highest unlock) by the runway; every rung hangs off its own level's tick; milestone kinds follow MILESTONE_RULE only.
for (const skill of SKILL_IDS) for (const lv of [1, 5, 37, 100, 143]) {
  const lad = skillLadder(skill, allMet), ts = rulerTicks(lv, lad), top = rulerTop(lv, lad)
  ok(ts.length === top && ts.every((t, i) => t.level === i + 1), `${skill}@${lv}: ticks are exactly 1..${top} (${ts.length})`)
  ok(top >= 100 + RULER_RUNWAY && top >= lv + RULER_RUNWAY, `${skill}@${lv}: the ruler climbs past 100 and past the keeper (${top})`)
  ok(ts.flatMap(t => t.rungs).map(r => `${r.kind}:${r.id}`).join() === lad.map(r => `${r.kind}:${r.id}`).join(), `${skill}@${lv}: every rung on the ruler once, in ladder order`)
  for (const t of ts) for (const r of t.rungs) ok(r.level === t.level, `${skill}/${r.id}: hangs off tick ${t.level} but needs ${r.level}`)
}
ok(rulerTop(1, []) === 100 + RULER_RUNWAY, 'an empty ladder still draws the ruler to 100 and on')
ok(rulerTop(250, []) === 250 + RULER_RUNWAY, 'a level past 100 extends the ruler')
{ const mk = (level: number): Rung => ({ level, kind: 'catch', id: `x${level}`, name: 'X', icon: '' })
  ok(rulerTop(3, [mk(130)]) === 130 + RULER_RUNWAY, 'an unlock past 100 extends the ruler') }
for (let l = 1; l <= 300; l++) {
  const want = l % MILESTONE_RULE.longest === 0 ? 'longest' : l % MILESTONE_RULE.long === 0 ? 'long' : 'short'
  ok(tickKind(l, false) === want, `tick ${l} is ${want}`)
  ok(tickKind(l, true) === (want === 'short' ? 'unlock' : want), `tick ${l} with an unlock reads notable`)
}
ok(['longest', 'long'].every(k => [10, 25, 50, 100].some(l => tickKind(l, false) === k)), 'both milestone sizes occur by 100')

if (fails.length) { console.log(`FAIL ${fails.length}\n  ` + fails.slice(0, 30).join('\n  ')); process.exit(1) }
console.log(`skill-ladder: ${pass} pass`)
