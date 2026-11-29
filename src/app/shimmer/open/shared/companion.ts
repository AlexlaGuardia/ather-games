// THE OPEN WORLD'S MANA'MAL COMPANION (Alex 11-16: "Yes the manamal follower would be nice to have").
// Canon: game/shimmer-skilling.md › Progression + Two-Tier Companions (RULED 07-05 / 07-09): every skill grants a
// companion at TWO gates. At level 15 the LESSER companion (the old beast roster) unlocks with a weaker form of the
// skill's perk; at level 100 the TRUE Mana'mal unlocks with the strong form. Both tiers carry the SAME perk name.
//
//   skill        @15 lesser     @100 true Mana'mal   perk
//   Farming      Dustwhisker    Tuskroot             Tuberfind
//   Forestry     Drifthorn      Rootback             Grovekin
//   Prospecting  Glowmite       Embermole            Gemsense     (canon: "bonus ore + gem-drop chance"; Gemdigger OFF the roster 11-29)
//   Rinning      Wakepup        Deepsail             Truesight    (Prismstrike retired from the slot 11-29: stays wild)
//   Alchemy      Sporeling      Sporehound           Sporebloom
//
// ★ BETA M273 s2 (Magii RULED 11-29 #19813, athernyx 3d0ede6 · shimmer-skilling.md › AMENDED 2026-11-29): every EARNED skill
//   Mana'mal is a PASSIVE: its perk works on its own skill while owned, nothing walks with you or appears on cue. Per skill the
//   strongest tier owned counts (no stacking). Magnitudes are BUILD (Jin's): MANAMAL_PASSIVE below, kept small (convenience over
//   power, Alex 09-24). The keeper picks ONE as their FAV (the Character tab): it idles on the centre Green (manamal-fav.ts);
//   the store keeps it in `active`, the field it always had, so an old pick carries over as the fav.
// The old Shimmer's happiness/hunger care loop is NOT carried over: the open world has no feeding yet, so the perk
// runs at full strength. Whether care returns here is a design call for later, not a canon one.
//
// ★ PURE but for the guarded localStorage load/save and a tiny subscribe store (as forestry.ts). Joins are noticed by
//   watching the open world's skill set (forestry.ts › subscribeForestry fires on every XP grant), so no skill's own
//   code has to remember to announce a companion.

import type { SkillId } from '../../engine/skills'
import { PERK_INFO, type BeastPerk } from '../../beasts/beast'
import { openLevel, subscribeForestry } from '../ather/forestry'
import { gardenKey } from '@/lib/keeper-local'
import { ownerSlot } from './owner-store'

export type CompanionId =
  | 'dustwhisker' | 'drifthorn' | 'glowmite' | 'wakepup' | 'sporeling'
  | 'tuskroot' | 'rootback' | 'embermole' | 'deepsail' | 'sporehound'

export interface CompanionDef {
  id: CompanionId
  name: string
  /** canon's look, quoted or near-quoted from world/manamals.md, shown in the Character tab */
  kind: string
  skill: SkillId
  tier: 'lesser' | 'true'
  /** the skill level that unlocks it (canon: 15 / 100) */
  level: 15 | 100
  perk: BeastPerk
}

const C = (id: CompanionId, name: string, kind: string, skill: SkillId, tier: 'lesser' | 'true', perk: BeastPerk): CompanionDef =>
  ({ id, name, kind, skill, tier, level: tier === 'lesser' ? 15 : 100, perk })

export const COMPANIONS: CompanionDef[] = [
  C('dustwhisker', 'Dustwhisker', 'a rabbit, ears twitching toward mana', 'farming', 'lesser', 'tuberfind'),
  C('tuskroot', 'Tuskroot', 'a boar, tusks aglow with earthy amber', 'farming', 'true', 'tuberfind'),
  C('drifthorn', 'Drifthorn', 'a deer, antler tips glowing faintly', 'forestry', 'lesser', 'grovekin'),
  C('rootback', 'Rootback', 'a bear, moss on its back', 'forestry', 'true', 'grovekin'),
  C('glowmite', 'Glowmite', 'a firefly, its light patterned like language', 'prospecting', 'lesser', 'gemsense'),
  C('embermole', 'Embermole', 'a mole whose fur radiates warmth', 'prospecting', 'true', 'gemsense'),
  C('wakepup', 'Wakepup', 'a sleek slate-blue paddler, webbed forepaws, rudder tail; it tows a bobbing keeper', 'rinning', 'lesser', 'truesight'),
  C('deepsail', 'Deepsail', 'broad and flat-backed, wide sail-like flippers; a keeper rides it through water', 'rinning', 'true', 'truesight'),
  C('sporeling', 'Sporeling', 'tiny and mushroom-bodied', 'alchemy', 'lesser', 'sporebloom'),
  C('sporehound', 'Sporehound', 'a hyena, a scavenger', 'alchemy', 'true', 'sporebloom'),
]
export const companionDef = (id: CompanionId) => COMPANIONS.find(c => c.id === id)!
export const perkLabel = (c: CompanionDef) => PERK_INFO[c.perk].label

/** BETA M273 s2: THE PASSIVES TABLE (Jin's numbers): the chance, per action of the skill, that its owned Mana'mal's perk fires.
 *  lesser = the @15 Mana'mal, true = the @100 one. What a fire does lives at each call site (named in `does`). */
export const MANAMAL_PASSIVE: Readonly<Record<'farming' | 'forestry' | 'prospecting' | 'rinning' | 'alchemy', { lesser: number; true: number; does: string }>> = {
  forestry:    { lesser: 0.05, true: 0.10, does: 'one more log from a prune (Grovekin)' },
  prospecting: { lesser: 0.05, true: 0.10, does: 'one more of what broke (Gemsense); the true one now and then a gem too' },
  farming:     { lesser: 0.05, true: 0.10, does: 'one more crop from a harvest (Tuberfind)' },
  rinning:     { lesser: 0.05, true: 0.10, does: 'a second of the same rinn (Truesight)' },
  alchemy:     { lesser: 0.05, true: 0.10, does: 'a finished potion comes out doubled (Sporebloom)' },
}
/** The perk's chance on its own skill (MANAMAL_PASSIVE). */
export const perkChance = (c: CompanionDef) => (MANAMAL_PASSIVE as Partial<Record<SkillId, { lesser: number; true: number }>>)[c.skill]?.[c.tier] ?? 0
/** Embermole's strong Gemsense also turns up a GEM now and then (canon: "bonus ore + gem-drop chance"). */
export const GEM_DROP_CHANCE = 0.06
export const GEM_ITEM = 'pure_mana_core'

/** What the companion line says about its perk, for the Character tab. */
export function perkLine(c: CompanionDef): string {
  const pct = Math.round(perkChance(c) * 100)
  const skill = c.skill[0].toUpperCase() + c.skill.slice(1)
  return `${perkLabel(c)} · ${pct}% chance of a bonus ${c.skill === 'alchemy' ? 'potion' : 'find'} when ${VERB[c.skill]}${c.id === 'embermole' ? `, and now and then a gem` : ''} (${skill})`
}
const VERB: Record<SkillId, string> = { farming: 'you harvest', forestry: 'you prune', prospecting: 'you prospect', rinning: 'you land a rinn', alchemy: 'you brew', mana: 'you channel' }

// ── state: which one walks with you, and which ones you have met ───────────────────────────────────────────────
const KEY = 'open.companion.v1'
interface Saved { active: CompanionId | null; met: CompanionId[]; sentHome: boolean; v?: number; /** M273 s4: the SWIMMER pick (shared/swimmer.ts ids; validated where read) */ swimmer?: string | null }
/** v2 (11-29 roster): v1 saves held gemdigger / prismstrike (now off the roster) and an embermole that was the Rinning lesser. */
const ROSTER_V = 2
const REMAP_V1: Record<string, CompanionId | null> = { gemdigger: 'embermole', prismstrike: 'deepsail', embermole: null }
let st: Saved = { active: null, met: [], sentHome: false }
let rev = 0
let joined: CompanionId[] = []   // met since the page last asked (for its toast)
const subs = new Set<() => void>()
const bump = () => { rev++; subs.forEach(f => f()) }
// ★ LAZY + OWNER-AWARE (11-22, same defect as forestry.ts: an eager read at module evaluation read the anonymous garden).
const fresh = (): Saved => ({ active: null, met: [], sentHome: false })
const slot = ownerSlot(() => gardenKey(KEY), () => { st = fresh(); joined = []; bump() })
/** Read a saved blob into the current roster: a removed id never crashes, it is mapped (v1 saves) or dropped. Pure (tested).
 *  v1 (no v): gemdigger -> embermole, prismstrike -> deepsail (each was the @100 true tier of the same skill, so the earn still
 *  holds), the old Rinning-lesser embermole dropped (checkJoins re-grants whatever the levels earn). v2: unknown ids dropped. */
export function migrateSaved(s: { met: unknown[]; active?: unknown; sentHome?: boolean; v?: number; swimmer?: unknown }): Saved {
  const ids = new Set<string>(COMPANIONS.map(c => c.id))
  const mig = (x: unknown): CompanionId | null => { const k = String(x); if (s.v !== ROSTER_V && k in REMAP_V1) return REMAP_V1[k]; return ids.has(k) ? k as CompanionId : null }
  return { met: [...new Set(s.met.map(mig).filter((x): x is CompanionId => !!x))], active: s.active ? mig(s.active) : null, sentHome: !!s.sentHome, v: ROSTER_V, swimmer: typeof s.swimmer === 'string' ? s.swimmer : null }
}
function load(): void {
  if (!slot.due()) return
  let s: Partial<Saved> | null = null
  try { s = JSON.parse(localStorage.getItem(gardenKey(KEY)) ?? 'null') } catch { /* fresh */ }
  if (s && typeof s === 'object' && Array.isArray(s.met)) {
    st = migrateSaved(s as { met: unknown[] })
  } else st = fresh()
}
const save = () => { load(); if (slot.writable()) try { localStorage.setItem(gardenKey(KEY), JSON.stringify({ ...st, v: ROSTER_V })) } catch { /* private window */ } }
export const subscribeCompanion = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const companionRev = () => rev

/** Which companions this level set has unlocked (pure: the tests hand it levels). */
export function unlockedBy(levelOf: (s: SkillId) => number): CompanionDef[] {
  return COMPANIONS.filter(c => levelOf(c.skill) >= c.level)
}

/** Meet any newly unlocked companion. The first one you ever meet starts walking with you; a TRUE Mana'mal steps in
 *  for its own skill's lesser companion if that is the one out. Returns who joined. */
export function checkJoins(levelOf: (s: SkillId) => number = openLevel): CompanionId[] {
  load()
  const fresh = unlockedBy(levelOf).filter(c => !st.met.includes(c.id))
  if (!fresh.length) return []
  for (const c of fresh) {
    st.met.push(c.id)
    const out = st.active ? companionDef(st.active) : null
    if (!st.sentHome && (!out || (c.tier === 'true' && out.skill === c.skill && out.tier === 'lesser'))) st.active = c.id
  }
  joined.push(...fresh.map(c => c.id))
  save(); bump()
  return fresh.map(c => c.id)
}
/** Who joined since the last call (the page turns it into a toast), cleared on read. */
export function takeJoined(): CompanionDef[] { const j = joined.map(companionDef); joined = []; return j }

export const metCompanions = () => { load(); return st.met.map(companionDef) }
export const activeCompanion = (): CompanionDef | null => { load(); return st.active ? companionDef(st.active) : null }
/** Walk with this one, or `null` to send the companion home. */
export function setCompanion(id: CompanionId | null) {
  load()
  if (id && !st.met.includes(id)) return
  st.active = id; st.sentHome = id === null
  save(); bump()
}

/** BETA M273 s2: the Mana'mal whose passive works on this skill: the strongest tier the keeper owns (null = none earned). */
export function passiveOf(skill: SkillId): CompanionDef | null {
  load()
  const own = COMPANIONS.filter(c => c.skill === skill && st.met.includes(c.id))
  return own.find(c => c.tier === 'true') ?? own[0] ?? null
}
/** Every passive the keeper has, one per skill (the readout: window.__manamal.passives()). */
export const passives = () => COMPANIONS.filter(c => passiveOf(c.skill)?.id === c.id).map(c => ({ skill: c.skill, id: c.id, perk: perkLabel(c), chance: perkChance(c) }))
/** every roll since load, per skill: { n rolled, hits } (checks read it; nothing in play does) */
const rolls: Partial<Record<SkillId, { n: number; hits: number; who: CompanionId }>> = {}

/** The perk roll for a skill action (M273 s2: a PASSIVE): true when an owned Mana'mal of this skill fires its perk. */
export function perkFires(skill: SkillId, rand: () => number = Math.random): boolean {
  const c = passiveOf(skill)
  if (!c) return false
  const hit = rand() < perkChance(c), r = rolls[skill] ?? (rolls[skill] = { n: 0, hits: 0, who: c.id })
  r.n++; if (hit) r.hits++; r.who = c.id
  return hit
}

/** perkFires, named: the perk's label when it fires (for the toast), else null. Grovekin (prune), Truesight (a landed rinn),
 *  Tuberfind (a harvest) and Sporebloom (a finished potion) are rolled at the call site this way: forestry.ts cannot import
 *  this file (it imports forestry). */
export function perkBonus(skill: SkillId, rand: () => number = Math.random): string | null {
  return perkFires(skill, rand) ? perkLabel(passiveOf(skill)!) : null
}

// ── the FAV (M273 s2): the one the keeper picked; it idles on the centre Green ──
export const favCompanion = activeCompanion
export const setFav = setCompanion

// ── THE SWIMMER (M273 s4): its own pick under the fav (shared/swimmer.ts says which ones can be, and when it works) ──
export const swimmerPick = (): string | null => { load(); return st.swimmer ?? null }
/** pick the swimmer by id, or `null` for none (the caller offers only owned water-able ones: swimmer.ts › swimmerOptions) */
export function setSwimmer(id: string | null) { load(); st.swimmer = id; save(); bump() }

if (typeof window !== 'undefined') {
  // M273 s2 readout (checks): the table, what this keeper owns, the rolls, the fav
  ;(window as unknown as { __manamal?: unknown }).__manamal = { table: MANAMAL_PASSIVE, passives, rolls: () => JSON.parse(JSON.stringify(rolls)), fav: () => activeCompanion()?.id ?? null, swimmer: () => swimmerPick(), met: () => metCompanions().map(c => c.id),
    /** n rolls of the one passive roll every call site uses (perkFires): the hit count (counted into rolls() too) */ roll: (skill: SkillId, n = 1) => { let h = 0; for (let i = 0; i < n; i++) if (perkFires(skill)) h++; return h } }
  // no read here (see load()): the first checkJoins comes from forestry's bump once the owner is known and skills load
  subscribeForestry(() => { checkJoins() })
}

/** Test hook. */
export function _resetCompanion() { load(); st = { active: null, met: [], sentHome: false }; joined = []; bump() }
