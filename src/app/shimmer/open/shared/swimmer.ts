// BETA M273 s4: THE SWIMMER. Canon (Magii RULED 11-29 #19813, athernyx 3d0ede6 · CANON_GAPS › Mana'mals work as PASSIVES, item 4):
// keepers cannot swim, they BOB in water; the swimmer is its OWN selection under the fav (the Character tab), listing only the
// water-able Mana'mals the keeper owns: Wakepup (Rinning @15, TOWS the keeper on a rope), Deepsail (Rinning @100, the keeper RIDES
// its flat back), the Stillwyrm (its keeper's alone, the dev Legendary: it scoops its keeper up). The picked one appears while the
// keeper is in water and tows / carries her (faster than the bob); on land it is gone.
// The numbers (pace, how high she is held, where the swimmer sits) are BUILD (Jin's), kept modest: convenience, not power.
// ★ PURE. Run: npx tsx src/app/shimmer/open/shared/swimmer.test.ts
import type { CompanionId } from './companion'
import type { DevLegendaryId } from './dev-legendaries'

export type SwimmerId = Extract<CompanionId, 'wakepup' | 'deepsail'> | DevLegendaryId
export type SwimHow = 'tow' | 'ride' | 'carry'
export interface SwimmerDef {
  id: SwimmerId
  how: SwimHow
  /** the swim pace while it has her, x the bob's (locomotion SWIM_SPEED) */
  mult: number
  /** where her FEET are held from the water's top, m (tow: low in the water, chest at the top; ride / carry: up on its back) */
  hold: number
  /** tow: how far ahead of her it swims, m (the rope's length) */
  ahead: number
  /** ride / carry: its origin under her feet, m (its back is at her feet) */
  under: number
  /** Rinning level it needs (canon 15 / 100); the dev Legendary needs none, only its keeper */
  level: number
}
export const SWIMMERS: readonly SwimmerDef[] = [
  // the Wakepup: 0.40 m, 1.16 m long; swims ahead on the rope, she lies in the water behind it, chest at the top
  { id: 'wakepup', how: 'tow', mult: 1.6, hold: -1.0, ahead: 1.9, under: 0, level: 15 },
  // the Deepsail: its flat deck at 0.68 m of its 1.0 m height; it floats low (origin 0.6 m under the top), she sits on the deck
  { id: 'deepsail', how: 'ride', mult: 2.0, hold: 0.08, ahead: 0, under: 0.68, level: 100 },
  // the Stillwyrm: 1.6 m to the crest with the neck raised; she sits on its back behind the neck
  { id: 'stillwyrm', how: 'carry', mult: 2.2, hold: 0.1, ahead: 0, under: 0.55, level: 0 },
]
export const isSwimmerId = (x: unknown): x is SwimmerId => SWIMMERS.some(s => s.id === x)
export const swimmerDef = (id: SwimmerId): SwimmerDef => SWIMMERS.find(s => s.id === id)!

/** what the Swimmer list shows: only the water-able Mana'mals this keeper OWNS (met companions; the Stillwyrm for its keeper) */
export function swimmerOptions(met: readonly string[], who: { owner: boolean }): SwimmerDef[] {
  return SWIMMERS.filter(s => (s.id === 'stillwyrm' ? who.owner : met.includes(s.id)))
}

/** the swimmer that works now: the pick, if the keeper still owns it and her Rinning brings it (else none: she bobs) */
export function activeSwimmer(pick: string | null, met: readonly string[], who: { owner: boolean }, rinning: number): SwimmerDef | null {
  if (!isSwimmerId(pick)) return null
  const d = swimmerOptions(met, who).find(s => s.id === pick)
  return d && rinning >= d.level ? d : null
}

/** where the swimmer is drawn, from the keeper in water: feet (x, y, z), heading (the yaw she moves / looks along: forward is
 *  (-sin, -cos)), and the water's top. Tow = ahead of her at the top; ride / carry = under her, its back at her feet. */
export function swimmerPose(d: SwimmerDef, k: { x: number; y: number; z: number; heading: number; top: number }): { x: number; y: number; z: number; yaw: number } {
  if (d.how === 'tow') return { x: k.x - Math.sin(k.heading) * d.ahead, y: k.top - 0.18, z: k.z - Math.cos(k.heading) * d.ahead, yaw: k.heading }
  return { x: k.x, y: k.y - d.under, z: k.z, yaw: k.heading }
}

/** the heading the swimmer takes: along her motion when she moves (> 0.3 m/s), else where she looks */
export const swimHeading = (vx: number, vz: number, yaw: number) => (Math.hypot(vx, vz) > 0.3 ? Math.atan2(-vx, -vz) : yaw)
