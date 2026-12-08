// ★ M501 SKILL LADDER (Alex 12-07: "We already have the skills tab but now we can make them interactive and give them
// purpose"). Click a skill in the pack's Skills tab and its own panel opens: the level bar, then every unlock by level.
//
// ONE SOURCE OF TRUTH: every rung below is READ OFF the table the game's own gate reads. Nothing here is a second copy of a
// level number, a name or a line; a new tool tier, rinn, potion or swimmer level shows up here the day its gate does.
//   · tool    the benches' lists (focuses.ts › FOCUSES, rinsticks.ts › RINSTICKS) at focuses.ts › levelNeed (TIER_LEVEL for pruners + spikes, RIN_LEVEL for rinsticks), names = engine TOOL_DEFS
//   · catch   ather/rinning.ts › RINN (rollRinn) + continent/rinning-nyx.ts › NYX_RINN (rollNyxRinn), canon names
//   · potion  alchemy-set.ts › ALC_POTIONS[*].level (levelLock), the potion's own name
//   · swimmer swimmer.ts › SWIMMERS[*].level (activeSwimmer), the companion's name; only the swimmers the keeper has met
// Farming and Mana gate nothing by level in code today: their ladders are EMPTY on purpose (a design gap, not a bug).
// skill-ladder.test.ts proves each rung against its gate (locked one level under, open at it). ★ PURE.

import { TOOL_DEFS } from '../../engine/tools'
import type { SkillId } from '../../engine/skills'
import { levelNeed, FOCUSES } from '../ather/focuses'
import { RINSTICKS } from '../ather/rinsticks'
import { RINN } from '../ather/rinning'
import { NYX_RINN } from '../continent/rinning-nyx'
import { ALC_POTIONS } from '../ather/alchemy-set'
import { SWIMMERS } from './swimmer'
import { COMPANIONS } from './companion'
import { itemDef } from './inventory'
import { FIELD_NOTES, learnName, LEARN_TEXT, UNKNOWN_NAME } from '../ather/prospect-learn'

export type RungKind = 'tool' | 'catch' | 'potion' | 'swimmer' | 'note'
export interface Rung {
  /** the skill level the game's gate opens it at */
  level: number
  kind: RungKind
  /** the id the gate is keyed by (tool id, rinn id, potion id, swimmer id) */
  id: string
  name: string
  /** an icon path when the item has one, else '' (the panel draws the kind's glyph) */
  icon: string
  /** M501 s4: a learn-the-trade field note reads '???' until its level (the kind is not known yet) */
  hidden?: boolean
}

/** Plain functional labels for each rung's kind (UI words, owed to @lark). */
export const RUNG_KIND_LABEL: Record<RungKind, string> = { tool: 'Tool', catch: 'Catch', potion: 'Potion', swimmer: 'Swimmer', note: LEARN_TEXT.noteLabel }

/** the tools a bench actually offers (the carpenter's FOCUSES, the Rinnshop's RINSTICKS) that a level gates */
function toolRungs(skill: SkillId): Rung[] {
  const bench: readonly string[] = skill === 'forestry' || skill === 'prospecting' ? FOCUSES[skill] : skill === 'rinning' ? RINSTICKS : []
  return bench.filter(id => TOOL_DEFS[id]?.skillId === skill && levelNeed(id) > 0)
    .map(id => ({ level: levelNeed(id), kind: 'tool' as const, id, name: TOOL_DEFS[id].name, icon: '' }))
}

function catchRungs(): Rung[] {
  const seen = new Set<string>(), out: Rung[] = []
  for (const r of [...RINN, ...NYX_RINN]) {
    if (seen.has(r.id)) continue   // an id both sides share (Clickclaw) is one catch, one rung
    seen.add(r.id)
    out.push({ level: r.level, kind: 'catch', id: r.id, name: r.name, icon: itemDef(r.id).icon })
  }
  return out
}

function potionRungs(): Rung[] {
  return Object.entries(ALC_POTIONS).filter(([, p]) => (p.level ?? 0) > 0)
    .map(([id, p]) => ({ level: p.level!, kind: 'potion' as const, id, name: p.name, icon: `/open/icons/potion-${id}.svg` }))
}

/** ★ M501 s4 LEARN THE TRADE: Prospecting's field notes, one per kind learned past level 1 (ather/prospect-learn.ts › PROSPECT_LEARN) */
function noteRungs(): Rung[] {
  return FIELD_NOTES.map(f => ({ level: f.level, kind: 'note' as const, id: `learn:${f.kind}`, name: learnName(f.kind), icon: '', hidden: true }))
}
/** the name a card shows: a hidden note reads '???' until the keeper's level opens it */
export const rungName = (r: Rung, level: number) => (r.hidden && !rungLit(r, level) ? UNKNOWN_NAME : r.name)

function swimmerRungs(met: readonly string[]): Rung[] {
  return SWIMMERS.filter(s => s.level > 0 && met.includes(s.id)).map(s => ({
    level: s.level, kind: 'swimmer' as const, id: s.id, name: COMPANIONS.find(c => c.id === s.id)?.name ?? s.id, icon: '',
  }))
}

/** Every unlock a skill's level opens, lowest level first (ties keep source order). `met` = the companion ids the keeper
 *  has met (a swimmer rung shows only once she has it). */
export function skillLadder(skill: SkillId, met: readonly string[] = []): Rung[] {
  const rungs: Rung[] =
    skill === 'rinning' ? [...catchRungs(), ...toolRungs(skill), ...swimmerRungs(met)]
    : skill === 'alchemy' ? potionRungs()
    : skill === 'prospecting' ? [...toolRungs(skill), ...noteRungs()]
    : toolRungs(skill)
  return rungs.map((r, i) => [r, i] as const).sort((a, b) => a[0].level - b[0].level || a[1] - b[1]).map(x => x[0])
}

/** lit = the keeper's level has opened it */
export const rungLit = (r: Rung, level: number) => level >= r.level

/** ★ M501 s2 (Alex 12-07: Rinning's 32-rung ladder reads as a wall): the ladder GROUPED by level, one group per distinct
 *  rung level, lowest first, each group's rungs in ladder order. Every ladder renders through this (consistency). */
export interface RungGroup { level: number; rungs: Rung[] }
export function ladderGroups(rungs: readonly Rung[]): RungGroup[] {
  const by = new Map<number, Rung[]>()
  for (const r of rungs) { const g = by.get(r.level); if (g) g.push(r); else by.set(r.level, [r]) }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([level, rs]) => ({ level, rungs: rs }))
}

/** Plain functional group header (UI words, owed to @lark). */
export const groupHeader = (level: number) => `Level ${level}`

// ★ M501 s3 (Alex 12-07 16:5x: "a vertical timeline of the skill from level 1-100.. then the hundred just keeps climbing
// ..but the main milestone levels extending out a bit more than the normal ones like a ruler"). The ladder is a RULER: one
// tick per level from 1, past 100 (the scale goes on: engine MAX_LEVEL is 9999), milestone levels drawn as the long marks.
// Each unlock hangs off its own level's tick.
//
// ⚠ PLACEHOLDER: WHICH levels are milestones (and what each gives, per skill) is Alex's call, not ruled yet. This ONE
// constant is the whole rule the ruler draws: swap it (or make it per-skill) when he decides. It grants NOTHING.
export const MILESTONE_RULE = { long: 10, longest: 25 } as const
/** how far the ruler runs past 100 / the keeper's level / the highest unlock: the scale visibly keeps climbing */
export const RULER_RUNWAY = 10

/** longest = the major milestone marks, long = the minor ones, unlock = a level that opens something (notable), short = the rest */
export type TickKind = 'longest' | 'long' | 'unlock' | 'short'
export function tickKind(level: number, hasUnlock: boolean): TickKind {
  if (level % MILESTONE_RULE.longest === 0) return 'longest'
  if (level % MILESTONE_RULE.long === 0) return 'long'
  return hasUnlock ? 'unlock' : 'short'
}

/** the ruler's last level: 100, or the keeper's level / the highest unlock if past it, plus the runway */
export function rulerTop(level: number, rungs: readonly Rung[]): number {
  return Math.max(100, level, ...rungs.map(r => r.level)) + RULER_RUNWAY
}

export interface RulerTick { level: number; kind: TickKind; rungs: Rung[] }
/** every level 1..rulerTop, lowest first, each with its kind and the unlocks that open at it (ladder order) */
export function rulerTicks(level: number, rungs: readonly Rung[]): RulerTick[] {
  const at = new Map(ladderGroups(rungs).map(g => [g.level, g.rungs]))
  const top = rulerTop(level, rungs), out: RulerTick[] = []
  for (let l = 1; l <= top; l++) { const rs = at.get(l) ?? []; out.push({ level: l, kind: tickKind(l, rs.length > 0), rungs: rs }) }
  return out
}
