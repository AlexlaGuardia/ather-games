// BETA M274 s1: THE MANA'MAL MODELS (pure data + the clip pick; manamal-model.tsx draws them). One row per built species.
// Numbers from the rig's metrics (docs/looks/m274-drifthorn-2026-11-29/drifthorn-metrics.json): the glb is 1 unit tall at the
// antler tips; walk plays 1:1 at 0.5 m/s, run at 2.4 m/s at h 0.60 m.
// ★ PURE. Run: npx tsx src/app/shimmer/open/shared/manamal-models.test.ts
import type { CompanionId } from './companion'

export type ManamalClip = 'idle' | 'walk' | 'run' | 'sit' | 'lie'
export const MANAMAL_CLIPS: readonly ManamalClip[] = ['idle', 'walk', 'run', 'sit', 'lie']
export type ManamalModelSpec = { url: string; icon: string; /** world height, m (the glb is 1 unit tall) */ h: number
  /** m/s at which the walk / run clip plays 1:1 */ walkV: number; runV: number; emissive: string; emissiveI: number }

/** false = OWNER PREVIEW (only the owner's companion draws the model; everyone else keeps the glow) */
export const MANAMAL_PUBLIC = false

export const MANAMAL_MODELS: Partial<Record<CompanionId, ManamalModelSpec>> = {
  // a young fawn, small: 0.60 m to the antler tips (about a third of a keeper), 0.42 m nose to tail
  drifthorn: { url: '/open/manamals/drifthorn-rigged.glb', icon: '/open/manamals/drifthorn-icon.png', h: 0.6, walkV: 0.5, runV: 2.4, emissive: '#ffb45a', emissiveI: 0.1 },
  // a young cub, chunky: 0.62 m to the tall mushroom (head top ~0.50 m), 0.51 m nose to tail; walk 1:1 at 0.42 m/s, run 1.9 (rootback-metrics.json)
  rootback: { url: '/open/manamals/rootback-rigged.glb', icon: '/open/manamals/rootback-icon.png', h: 0.62, walkV: 0.42, runV: 1.9, emissive: '#ffb45a', emissiveI: 0.1 },
}
export const manamalModel = (id: CompanionId): ManamalModelSpec | null => MANAMAL_MODELS[id] ?? null

/** what the companion plays: lying down when the skit naps it, still = idle, a walk under 1.4 m/s, else the run */
export function manamalClip(speed: number, nap: number): ManamalClip {
  if (nap > 0.5) return 'lie'
  if (speed < 0.15) return 'idle'
  return speed < 1.4 ? 'walk' : 'run'
}
