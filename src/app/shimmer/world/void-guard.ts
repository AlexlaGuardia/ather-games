// BETA M104: THE PUBLISH GUARD for the void brush. A Wilds publish whose layer carries void edits (void-edits.ts) is refused when
// any region the keeper reaches ON FOOT from Moonwell with no voids at all is no longer reachable with the edited voids (the M41
// walk: wilds-voids.test.ts section 3, now void-edits.ts onFootRegions). The answer names the zone(s), so the owner knows where.
// PURE: the route reads tiles.json + the season's network and hands them in.
// ★ M446 s43: the v2 Wilds (builder map 'ather2', public/open/ather2) gets the same rule, walked from where a keeper arrives on v2
// (Greg's stone, waymarks.ts GREG_WAYMARK, the §A4 respawn spot) over the v2 index's own bounds (v2 runs past v1's WALK square).
// 'wilds' (v1) is unchanged: Moonwell's Glade coords, the WALK square, the same sentence.
import { makeVoids, FALL_W, type IndexLike } from '../open/ather/wilds-voids'
import { sealedRegions, sealedMessage, WALK, type VoidEdits, type WalkBox } from '../open/ather/void-edits'
import { GLADE } from '../open/ather/relief'
import type { Network } from '../open/ather/network'

export type GuardMap = 'wilds' | 'ather2'
/** the builder maps whose publish runs the void guard, and the tile root each one's guard reads */
export const GUARD_DIRS: Record<GuardMap, string> = { wilds: 'public/open/wilds', ather2: 'public/open/ather2' }
export const isGuardMap = (m: unknown): m is GuardMap => m === 'wilds' || m === 'ather2'
/** v2: Greg's stone in its tile's own coords (= GREG_WAYMARK, asserted in void-edits.test; a literal so the route does not pull
 *  waymarks.ts's import tree) */
export const V2_ARRIVE = { tile: 'first-wilds', x: -300, z: 300 } as const

/** the walk square over an index's tiles (each 1000 m, centred on (tx, ty) * 1000), a step past every edge */
export function indexWalk(index: IndexLike, step = WALK.step): WalkBox {
  const xs = index.tiles.map(t => t.tx), zs = index.tiles.map(t => t.ty)
  const ox = Math.min(...xs) * 1000 - 500 - step, oz = Math.min(...zs) * 1000 - 500 - step
  const size = Math.max(Math.max(...xs) * 1000 + 500 - ox, Math.max(...zs) * 1000 + 500 - oz) + step
  return { step, ox, oz, size }
}
/** where the guard's walk starts on a map, in world coords, and the sentence's name for it */
export function guardStart(index: IndexLike, map: GuardMap): { x: number; z: number; from: string; walk: WalkBox } {
  if (map === 'wilds') return { x: GLADE.gx, z: GLADE.gz, from: 'Moonwell', walk: WALK }
  const t = (index.tiles as (IndexLike['tiles'][number] & { name?: string })[]).find(q => q.name === V2_ARRIVE.tile) ?? { tx: 0, ty: 0 }
  return { x: t.tx * 1000 + V2_ARRIVE.x, z: t.ty * 1000 + V2_ARRIVE.z, from: "Greg's stone", walk: indexWalk(index) }
}

/** '' = publish may go ahead; else the refusal, naming each sealed zone */
export function voidGuard(index: IndexLike, net: Network | null, voids: VoidEdits | undefined, map: GuardMap = 'wilds'): string {
  if (!voids || !Object.keys(voids).length) return ''   // the generated voids alone seal nothing (wilds-voids.test 3)
  const V = makeVoids(index, net, [], voids), s = guardStart(index, map)
  return sealedMessage(sealedRegions(V, s.x, s.z, FALL_W, undefined, s.walk), s.from)
}
