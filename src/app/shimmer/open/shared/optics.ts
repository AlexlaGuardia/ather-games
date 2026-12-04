// THE SIGHTS (Alex 11-18: "aiming down sight with a clean red-dot 1x scope on shottys and smgs, a 2x on long barrels and a 3x on
// the snipers as default"). PURE: no three, no react. Every gun carries ONE optic, defaulted by its Slate; a gun may name its own
// (RangeGun.optic, read through opticOf) so a later swap is a data change, not a rework. Customising is NOT built: when it comes it
// belongs at the Enchant Temple's twin counter beside the weapon rune work (Jin's recommendation to Alex, 11-18).
//
// ⚠ What a sight IS in the world (a set crystal? mana light?) is Magii's (dbr 11-18). This file is the mechanic only: zoom, the
// look slow-down that goes with it, and whether the view goes through a scope ring. The red dot is drawn plain until ruled.
//
// ★ Zoom is a FOCAL-LENGTH ratio, not a field-of-view ratio. A 2x makes things look twice as big, which is tan(fov/2) halved,
// NOT fov halved (at a 70° base, fov/2 = 35° but true 2x = 38.6°; the error grows with the base). adsFov does the trig.

export type OpticId = 'irons' | 'irons-long' | 'reddot' | 'scope2' | 'scope3' | 'prism3'   // prism3: M149 (the Lance / Backbone's bought 3x)
export interface Optic {
  id: OpticId
  /** the magnification a player reads on it */
  mag: number
  /** the zoom actually applied in the sights. A 1x red dot still PUNCHES IN a touch: aiming with no zoom at all reads as broken */
  zoom: number
  /** WAS: true = full ADS looked through a scope ring. M149 s2: false on every optic (no ring, ever); kept so a stale read stays false */
  scoped: boolean
  /** M149: the zoom is shown INSIDE the sight's own lens (fp-gun draws it); the keeper's view only punches in this much (viewFov) */
  view?: number
  name: string
}
export const OPTICS: Record<OpticId, Optic> = {
  // M178 (Alex 11-25): the IRONS every gun wears by default (shared/irons.ts). No scope ring, ever: you look along the gun. With the
  // ring gone the 2x / 3x a long gun used to punch in would blow the gun itself up across the screen (the gun is drawn by the same
  // camera), so a long gun's irons punch in a modest 1.3x and the short guns keep the red dot's 1.1x.
  irons: { id: 'irons', mag: 1, zoom: 1.1, scoped: false, name: 'Iron sights' },
  'irons-long': { id: 'irons-long', mag: 1, zoom: 1.3, scoped: false, name: 'Iron sights' },
  reddot: { id: 'reddot', mag: 1, zoom: 1.1, scoped: false, name: 'Red dot (1x)' },
  // M149 s2 (Alex 12-04 "wire them"): THE SCOPE RING IS GONE. A 2x / 3x a keeper already owns is drawn as the prism (live-guns.ts):
  // its zoom lives inside the sight's own glass, the view only punches in `view`. Power unchanged: zoom, the look slow-down
  // (adsLookScale reads the full zoom, as the prism's does) and the spread are what they were.
  scope2: { id: 'scope2', mag: 2, zoom: 2, scoped: false, view: 1.1, name: 'Prism (2x)' },
  scope3: { id: 'scope3', mag: 3, zoom: 3, scoped: false, view: 1.1, name: 'Prism (3x)' },
  prism3: { id: 'prism3', mag: 3, zoom: 3, scoped: false, view: 1.1, name: 'Prism (3x)' },
}
/** WAS Alex's 11-18 defaults (M178 replaced them with irons), by Slate: breachers (shotguns), shortbarrels (SMGs) and sidearms get the red dot; longbarrels a 2x; reachers
 *  (the snipers) a 3x. The sidearm is Jin's call (Alex named shotguns + SMGs). An unknown Slate falls back to the red dot. */
export const OPTIC_OF_SLATE_M149: Record<string, OpticId> = { BREACHER: 'reddot', SHORTBARREL: 'reddot', SIDEARM: 'reddot', LONGBARREL: 'scope2', REACHER: 'scope3' }
/** M178: what every gun ACTUALLY wears by default: irons (a long gun's punch in a little further). The table above is the 11-18
 *  default it replaced, kept for M178 s2, where those sights become things you buy. An unknown Slate falls back to the short irons. */
export const OPTIC_OF_SLATE: Record<string, OpticId> = { BREACHER: 'irons', SHORTBARREL: 'irons', SIDEARM: 'irons', LONGBARREL: 'irons-long', REACHER: 'irons-long' }
export const isIrons = (id: OpticId | null | undefined) => id === 'irons' || id === 'irons-long'

/** a gun's sight: its own `optic` field (RangeGun.optic, the per-gun sight; s2's bought sight lands there or in the fitting), else irons */
export const opticOf = (g: { slot: string; optic?: OpticId }): Optic => OPTICS[g.optic ?? OPTIC_OF_SLATE[g.slot] ?? 'irons']

const RAD = Math.PI / 180
/** The vertical field of view in the sights, from the keeper's own (degrees). t = 0..1 eases between the two in TANGENT space,
 *  so the glide feels even at every zoom. */
export function adsFov(baseFov: number, o: Optic, t = 1): number {
  const k = Math.max(0, Math.min(1, t)), z = 1 + (o.zoom - 1) * k
  return (2 * Math.atan(Math.tan((baseFov * RAD) / 2) / z)) / RAD
}
/** M149: the CAMERA's field of view in the sights: the optic's own zoom, except a prism, whose zoom lives in its lens. Slice 2 points
 *  the walker's camera here; for every optic worn today it is adsFov exactly. */
export const viewFov = (baseFov: number, o: Optic, t = 1) => adsFov(baseFov, o.view ? { ...o, zoom: o.view } : o, t)
/** M149: the lens's own vertical field of view for a true `mag` picture: a glass `h` tall at `dist`, its scene `mag` times as big as
 *  the naked view shows it there */
export const lensFov = (h: number, dist: number, mag: number) => (2 * Math.atan(h / 2 / dist / mag)) / RAD
/** How much to slow the look in the sights so a zoomed view does not whip: the ratio of the two half-angle tangents (the
 *  "same feel at every zoom" rule, which is 1/zoom exactly). */
export const adsLookScale = (baseFov: number, o: Optic, t = 1) => Math.tan((adsFov(baseFov, o, t) * RAD) / 2) / Math.tan((baseFov * RAD) / 2)
/** WAS the scope ring's cue (near full ADS the model gave way). M149 s2: no optic is `scoped`, so this is false for every gun. */
export const SCOPE_IN = 0.85
export const throughScope = (o: Optic, t: number) => o.scoped && t >= SCOPE_IN
