// M150 s6 (Alex 11-29: "my guns ingame are still using the old models" -> "All 6 now", tune after): the six range guns draw their
// NEW-FAMILY model (gun-kit-v2.ts, M149/M150) in the game, on the build the game reads (gun-build.ts gameBuild: gun-build.json, else
// the bench defaults). Twins (M152, its own) and the Grinder (bench only) are not here. Gun STATS do not change: the model is a look.
//
//   · THE SIGHT is the one the keeper has FITTED (gun-fit.ts, kit guns only; the other three are on irons): a family sight (iron /
//     holo / prism / ring) is drawn as the family draws it; an older fitted piece the family has no version of (issue hood, open lens,
//     2x scope) sits on the family rail as it was built. Never two sights: the body is drawn sightless under a non-family piece.
//   · THE OPTIC (zoom; M149 s2: no scope ring, an owned 2x is drawn as the prism) stays today's: the fitted sight's optic, and on irons the gun's own irons (a long gun's 1.3x).
//   · THE OLD MODELS stay one cycle behind `?guns=old` (any page with the rig), so Alex can compare.
// PURE (no three, no React).
import { KIT_SIGHTS, type KitSightId, type Model, type Part } from './gun-kit'
import { V2_GUNS, type V2GunId, type V2SightId } from './gun-kit-v2'
import { builtModel, gameBuild, scalePart, type GunBuild } from './gun-build'
import type { OpticId } from './optics'

export const LIVE_FAMILY: readonly V2GunId[] = ['backbone', 'charred-rifle', 'lance', 'spitter', 'repeater', 'roar']
export const isLiveFamily = (id: string): id is V2GunId => (LIVE_FAMILY as readonly string[]).includes(id)

/** `?guns=old` on the page's URL: the rig draws the old models (one cycle, for the compare) */
let old: boolean | null = null
export function oldGuns(search?: string): boolean {
  if (search !== undefined) return new URLSearchParams(search).get('guns') === 'old'
  if (old === null) old = typeof location !== 'undefined' && new URLSearchParams(location.search).get('guns') === 'old'
  return old
}

/** the family sight a fitted kit sight is drawn as (null = the family has no version of it) */
const AS_FAMILY: Partial<Record<KitSightId, V2SightId>> = { irons: 'iron', holo: 'holo', prism: 'prism', ring: 'ring', scope2: 'prism' }
/** M149 s2 (Alex 12-04): the scope ring is gone, so an owned 2x scope is REDRAWN as the prism on whatever family gun wears it (its own
 *  2x optic in the glass: KIT_SIGHTS.scope2.optic); it is an old save's piece, so the gun's own sight list does not gate it */
const ANY_RAIL: ReadonlySet<KitSightId> = new Set<KitSightId>(['scope2'])
export const familySightOf = (id: V2GunId, fitted: KitSightId): V2SightId | null => {
  const v = AS_FAMILY[fitted]; return v && (ANY_RAIL.has(fitted) || V2_GUNS[id].sights.includes(v)) ? v : null
}

const familyModels = new WeakSet<Model>()
/** is this a live family model (the checks read it off the rig: __fpGun.model) */
export const isFamilyModel = (m: Model | null | undefined): boolean => !!m && familyModels.has(m)

const cache = new Map<string, Model>()
/**
 * The model the game draws a family gun with.
 * @param fitted the keeper's fitted sight (null / undefined = irons)
 * @param irons  the optic this gun's irons use today (opticOf(row).id: 'irons' or 'irons-long')
 */
export function liveModel(id: V2GunId, fitted: KitSightId | null | undefined, irons: OpticId, build: GunBuild = gameBuild(id)): Model {
  const f: KitSightId = fitted ?? 'irons', key = `${id}:${f}:${irons}:${Object.values(build).join(',')}`, had = cache.get(key)
  if (had) return had
  const fam = familySightOf(id, f)
  let m: Model
  if (fam) {
    const b = builtModel(id, fam, build)
    if (fam === 'iron') {
      // the irons' front post tip is the iron sight's last part (its dot), already seated and scaled
      const dot = b.parts[b.parts.length - 1]
      m = { ...b, optic: irons, post: [dot.o[1], dot.o[2]] }
    } else m = { ...b, optic: KIT_SIGHTS[f].optic }
  } else {
    // an older piece on the family rail: the body sightless, the piece seated where the family's sight sits, at the gun's scale
    const b = builtModel(id, null, build), s = KIT_SIGHTS[f], k = build.scale
    const seated = s.parts.map((p): Part => { const q = scalePart(p, k); return { ...q, o: [q.o[0], q.o[1] + b.top, q.o[2] + b.sightZ] } })
    m = { ...b, parts: [...b.parts, ...seated], eye: b.top + s.eye * k, optic: s.optic, adsK: s.v2?.adsK, lens: s.v2?.lens, cut: s.v2?.cut, post: undefined }
  }
  familyModels.add(m)
  if (cache.size > 100) cache.clear()
  cache.set(key, m); return m
}
