// BETA M493 s9: THE CRUCIBLE IS ITS OWN ZONE. While the Crucible is up (?crucible=1, crucible-map.ts) the page is the Crucible,
// not the Ather Wilds it happens to float over: no Wilds minimap, no Ather place toasts, no biome / infection line, no Wilds
// fog / sky / scenery, and the map is drawn far enough to be seen from above and from outside the pyramid.
// ★ PURE (no React, no three): the page reads these rules; crucible-zone.test.ts pins them.
import type { SayKind } from '../shared/hud-say'

export type HudZone = 'plot' | 'glade' | 'wilds' | 'crucible'

/** the zone the HUD and the scene speak for: the Wilds with the Crucible up IS the Crucible */
export const hudZoneOf = (kind: 'plot' | 'glade' | 'wilds', crucibleUp: boolean): HudZone =>
  kind === 'wilds' && crucibleUp ? 'crucible' : kind

/** may a message line go up here? In the Crucible no place toast ('zone' kind: 'The Wilds', 'Burrfolk camp', a settlement,
 *  'Infected ground') and no line that names an Ather place; everything else (a hit, a pickup, chat, Morel) stays */
export const sayAllowed = (z: HudZone, kind: SayKind): boolean => z !== 'crucible' || kind !== 'zone'

/** the Ather's own place logic (settlements, the fair, the Burrfolk camp, their barks) runs only outside the Crucible */
export const placeNamesOn = (z: HudZone): boolean => z === 'wilds'

/** which minimap the HUD draws: the Ather map everywhere but the Glade; in the Crucible its OWN map (s11, crucible-minimap.ts),
 *  never the Ather's */
export type MinimapKind = 'ather' | 'crucible' | 'none'
export const minimapOf = (z: HudZone): MinimapKind => z === 'crucible' ? 'crucible' : z === 'glade' ? 'none' : 'ather'

/** the Wilds' scenery (terrain tiles, trees, grass, settlements, cloud sea, towers) is drawn only in the Wilds proper */
export const drawsWilds = (z: HudZone): boolean => z === 'wilds'

/** the Ather sky dome + its day/night fog run everywhere but the Crucible (which has its own, CRUCIBLE_AIR) */
export const atherSkyOn = (z: HudZone): boolean => z !== 'crucible'

/** the floors by canon name (pyramid-zero.md: City -> Dawn -> Throne -> the Vault); plain labels, @lark may reword */
export const FLOOR_LABEL = ['City', 'Dawn', 'Throne', 'the Vault'] as const
export const CRUCIBLE_PLACE = 'Pyramid Zero'

interface FloorLike { level: number; y: number; x0: number; x1: number; z0: number; z1: number }
/** the status line in the Crucible: the floor the keeper stands on (by the floors' rects + her feet), never a biome or the
 *  ground's infection. Off every floor (outside the pyramid) = the place name alone. */
/** s12: `clock(level)` = that floor's airlock clock words (crucible-airlock.ts liveClockLine), appended when there are any */
export function crucibleWhere(floors: readonly FloorLike[], x: number, y: number, z: number, clock?: (level: number) => string): string {
  let best: FloorLike | null = null
  for (const f of floors) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 && y >= f.y - 1.5 && (!best || f.y > best.y)) best = f
  if (!best) return CRUCIBLE_PLACE
  const t = clock?.(best.level)
  return `${CRUCIBLE_PLACE} · ${FLOOR_LABEL[best.level] ?? CRUCIBLE_PLACE}${t ? ` · ${t}` : ''}`
}

/** the Crucible's own air (graybox; canon leaves fog tuning to the build, pyramid-zero.md 'Boundary'): a dark neutral backdrop,
 *  no Ather sky, fog that starts past the whole City so the map reads from above and from outside. `far` stays under the
 *  camera's far plane so nothing is clipped before it fades. */
export const CRUCIBLE_AIR = { bg: '#25262b', fogNear: 440, fogFar: 880 } as const
/** how far the Crucible must be seen: from a corner of the City (the widest floor, `half` m from the centre) across to the far
 *  corner, plus the height of the shot. The fog must start past that, the camera far plane past the fog. */
export const crucibleSightM = (half: number) => Math.hypot(2 * half, 2 * half) * 0.75
export const crucibleAirOk = (half: number, cameraFar: number, air: { fogNear: number; fogFar: number } = CRUCIBLE_AIR) =>
  air.fogNear >= crucibleSightM(half) && air.fogFar > air.fogNear && air.fogFar <= cameraFar
