// ★ THE BIRTH PICK (BETA M407, RULED Alex 2026-12-03 via Magii, athernyx 11541a1 + a371c10; CANON_GAPS › "Birth PICK of
// the starting tactical + starting vessels; Greg's bracelet retired"). The keeper trained at Veyra's Station and arrives
// ready: character creation picks the starting TACTICAL (held in the body, even when it is another rune of the birth
// element) and the word on the starting GLOVE (an ultimate), from the DEMO POOL.
//
// ★ THE DEMO POOL IS FROZEN (Alex 12-03 via hub: "for the demo move pool they can all be seen and picked from the creation
//   menu then later the new move we introduce are only in game"). It is a NAMED LIST, not LIVE_KEEPER_MOVES: a move added
//   to the registry later never appears at creation; it is a prize, found / won / earned in the game. A pool word that is
//   SHELVED (keeper-moves.ts › SHELVED_MOVES) is hidden here too, so the six ultimates M406 s2 re-letters show up the moment
//   they are un-shelved and on-lane, and not before.
// ★ LEGALITY: a tactical is offered on the birth rune's ELEMENT lane, an ultimate on its STATE lane (cast.ts › LANE_FOR_KIND;
//   every rune of the word on the lane, canon's off-lane rule). The lane is computed here off RUNES, not cast.ts, so gems.ts
//   (isBodyHeld) can read the pick without an import cycle.
// ★ OLD SAVES: no pick recorded = today's behaviour (the keeper's own one-rune tactical). A pick recorded for another birth
//   rune (a rebirth) is ignored.
import { KEEPER_MOVES, SHELF_STAND_IN, isShelved, type KeeperMove } from './keeper-moves'
import { RUNES } from './birth/runes.data'
import { keeperKey } from '@/lib/keeper-local'

/** The creation pool, frozen 2026-12-03 (M406 + M406 s2): 17 tacticals, 18 ultimates. ★ NEVER add a new move here: new moves are prizes. */
export const DEMO_POOL: ReadonlySet<string> = new Set([
  // tacticals (17): one single-rune word per birth rune
  'firewall', 'mend', 'ice-dart', 'enlighten', 'stonewall', 'shackle', 'tidal-arms', 'pressure-lance', 'gale-cutter',
  // M441 (Alex 12-05): Static Burst in, Forked Bolt to the shelf
  'quickform', 'waymark', 'static-burst', 'squall', 'keenshard', 'meltbore', 'hush', 'threshold',
  // ultimates (18): the 12 live after M406 + the six M406 s2 re-letters (hidden while shelved)
  'chain-lightning', 'gate', 'grey-arena', 'healing-stream', 'firestorm', 'pillar-tomb', 'overpressure', 'monolith',
  'shatterfield', 'stormbank', 'exhale', 'pyroclast',
  'healing-grove', 'cordon', 'vein-puppet', 'cyclone-cage', 'living-fortress', 'monsoon-veil',
])

export type PickKind = 'tactical' | 'ultimate'
function laneOf(birth: string | null, kind: PickKind): Set<string> {
  const b = RUNES.find(r => r.id === birth)
  if (!b) return new Set()
  return kind === 'tactical'
    ? new Set(RUNES.filter(r => r.element === b.element).map(r => r.id))
    : new Set(RUNES.filter(r => r.state === b.state).map(r => r.id))
}

/** Every word creation offers this birth rune for `kind`, the keeper's own one-rune word first. `pool`/`moves` are for tests. */
export function creationOptions(birth: string | null, kind: PickKind,
  pool: ReadonlySet<string> = DEMO_POOL, moves: readonly KeeperMove[] = KEEPER_MOVES): KeeperMove[] {
  const lane = laneOf(birth, kind)
  const out = moves.filter(m => m.tier === kind && pool.has(m.id) && !isShelved(m.id) && !m.birthExclusive
    && m.runes.length > 0 && m.runes.every(r => lane.has(r)))
  const own = (m: KeeperMove) => (m.runes.length === 1 && m.runes[0] === birth ? 0 : 1)
  return [...out].sort((a, b) => own(a) - own(b))
}
/** Is `move` a legal creation pick of `kind` for this birth? */
export const isCreationPick = (birth: string | null, kind: PickKind, move: string | null): boolean =>
  !!move && creationOptions(birth, kind).some(m => m.id === move)

// ── the store: the body-held tactical (the glove's word lives on the glove itself, open/shared/loadout.ts) ──────────
export const BIRTH_MOVE_KEY = 'ather:shimmer:birthMove'
export interface BirthPick { birth: string; tactical: string }

/** The tactical this keeper picked at creation, or null (old save, no birth, another birth's pick, not a pool word). */
export function loadBirthPick(birth: string | null): string | null {
  if (!birth || typeof localStorage === 'undefined') return null
  try {
    const p = JSON.parse(localStorage.getItem(keeperKey(BIRTH_MOVE_KEY)) ?? 'null') as BirthPick | null
    if (!p || p.birth !== birth || typeof p.tactical !== 'string') return null
    // ⚠ checked against the REGISTRY lane, not the live shelf: a pick made today stays held if its word is shelved later
    const m = KEEPER_MOVES.find(x => x.id === p.tactical)
    return m && m.tier === 'tactical' && m.runes.length > 0 && m.runes.every(r => laneOf(birth, 'tactical').has(r)) ? m.id : null
  } catch { return null }
}
/** M443: the tactical an OLD save (no pick recorded) holds when its own one-rune word went to the shelf: the word's stand-in
 *  (keeper-moves.ts SHELF_STAND_IN: a Lightning-born keeper's Forked Bolt -> Static Burst). null = its own word is live, or none. */
export function standInTactical(birth: string | null, moves: readonly KeeperMove[] = KEEPER_MOVES): string | null {
  if (!birth) return null
  const own = moves.filter(m => m.tier === 'tactical' && m.runes.length === 1 && m.runes[0] === birth)
  if (own.length === 0 || own.some(m => !isShelved(m.id))) return null
  for (const m of own) { const s = SHELF_STAND_IN[m.id]; if (s && moves.some(x => x.id === s && !isShelved(s))) return s }
  return null
}
/** Record the creation pick. Refuses a word creation does not offer this birth. */
export function saveBirthPick(birth: string | null, tactical: string): boolean {
  if (!birth || !isCreationPick(birth, 'tactical', tactical)) return false
  try { localStorage.setItem(keeperKey(BIRTH_MOVE_KEY), JSON.stringify({ birth, tactical } satisfies BirthPick)); return true } catch { return false }
}
