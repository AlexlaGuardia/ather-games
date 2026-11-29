// BETA M274 s1: THE MANA'MAL MODELS (pure data + the clip pick; manamal-model.tsx draws them). One row per built species.
// Numbers from the rig's metrics (docs/looks/m274-drifthorn-2026-11-29/drifthorn-metrics.json): the glb is 1 unit tall at the
// antler tips; walk plays 1:1 at 0.5 m/s, run at 2.4 m/s at h 0.60 m.
// ★ PURE. Run: npx tsx src/app/shimmer/open/shared/manamal-models.test.ts
import type { CompanionId } from './companion'
import type { DevLegendaryId } from './dev-legendaries'

export type ManamalClip = 'idle' | 'walk' | 'run' | 'sit' | 'lie'
export const MANAMAL_CLIPS: readonly ManamalClip[] = ['idle', 'walk', 'run', 'sit', 'lie']
export type ManamalModelSpec = { url: string; icon: string; /** world height, m (the glb is 1 unit tall) */ h: number
  /** m/s at which the walk / run clip plays 1:1 */ walkV: number; runV: number; emissive: string; emissiveI: number }

/** false = OWNER PREVIEW (only the owner's companion draws the model; everyone else keeps the glow) */
export const MANAMAL_PUBLIC = false

/** M274 (11-29): a canon-ruled Mana'mal BUILT before its roster row exists in companion.ts (the 11-29 roster ruling, Magii #19741/#19745,
 *  is wired by M273). The roster lane moves it into CompanionId and drops it here. Canon names. */
export type PendingManamalId = 'wakepup'
export const PENDING_MANAMAL_NAMES: Readonly<Record<PendingManamalId, string>> = { wakepup: 'Wakepup' }
export const isPendingManamal = (id: string): id is PendingManamalId => id in PENDING_MANAMAL_NAMES
/** a built Mana'mal: a companion, a dev Legendary (dev-legendaries.ts: owner-only, in no roster), or one pending its roster row */
export type ManamalModelId = CompanionId | DevLegendaryId | PendingManamalId
export const MANAMAL_MODELS: Partial<Record<ManamalModelId, ManamalModelSpec>> = {
  // a young fawn, small: 0.60 m to the antler tips (about a third of a keeper), 0.42 m nose to tail
  drifthorn: { url: '/open/manamals/drifthorn-rigged.glb', icon: '/open/manamals/drifthorn-icon.png', h: 0.6, walkV: 0.5, runV: 2.4, emissive: '#ffb45a', emissiveI: 0.1 },
  // a young cub, chunky: 0.62 m to the tall mushroom (head top ~0.50 m), 0.51 m nose to tail; walk 1:1 at 0.42 m/s, run 1.9 (rootback-metrics.json)
  rootback: { url: '/open/manamals/rootback-rigged.glb', icon: '/open/manamals/rootback-icon.png', h: 0.62, walkV: 0.42, runV: 1.9, emissive: '#ffb45a', emissiveI: 0.1 },
  // M280: the STILLWYRM, Alex's dev Legendary (owner-only: dev-legendaries.ts; in no roster). Big enough to carry its keeper: 1.6 m to the
  // crest with the neck raised, a 3.5 m spine; walk = its glide (1:1 at ~1.0 m/s), run = its swim (~2.2) (stillwyrm-metrics.json)
  // the Rinning @15 swimmer that TOWS a keeper (canon: sleek slate-blue, webbed forepaws, rudder tail, teal flank spots): otter-shaped,
  // 0.40 m to the ear tops, 1.16 m nose to tail tip (a keeper is 1.74 m: a long, low, strong swimmer, its own size slot). walk 1:1 at
  // 0.5 m/s, run (a bound) 2.0. The glb carries a SIXTH clip `swim` (outside MANAMAL_CLIPS) for the M273 tow (wakepup-metrics.json)
  wakepup: { url: '/open/manamals/wakepup-rigged.glb', icon: '/open/manamals/wakepup-icon.png', h: 0.4, walkV: 0.5, runV: 2.0, emissive: '#b4f2da', emissiveI: 0.06 },
  stillwyrm: { url: '/open/manamals/stillwyrm-rigged.glb', icon: '/open/manamals/stillwyrm-icon.png', h: 1.6, walkV: 1.0, runV: 2.2, emissive: '#bfe8e0', emissiveI: 0.08 },
}
export const manamalModel = (id: ManamalModelId): ManamalModelSpec | null => MANAMAL_MODELS[id] ?? null

/** what the companion plays: lying down when the skit naps it, still = idle, a walk under 1.4 m/s, else the run */
export function manamalClip(speed: number, nap: number): ManamalClip {
  if (nap > 0.5) return 'lie'
  if (speed < 0.15) return 'idle'
  return speed < 1.4 ? 'walk' : 'run'
}
