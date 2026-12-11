// ── TALKERS STAND OUTSIDE THEIR DOORS (BETA M26, Alex 11-18) ─────────────────────────────────────────────────────────
// "while we are still working things out to keep it simple on nyx side all buildings can be menus like we established but
// if there's an npc the player speaks with we put them right outside the building for now". So every door that TALKS
// (door-talk.ts: a runesmith's counter, the Enchant Temple's Idony, the Co.'s clerk) gets the Alkin rig
// (shared/folk-model.tsx) standing a step out from its door, facing the street; the talk bubble and the camera aim at
// that body's head. Pure: placement only (door-folk.test.ts); door-folk-scene.tsx draws it.
import { doorsCached, type Door } from '../business/doors'
import { FOLK_HEIGHT, FOLK_EYE_Y, type FolkAction, type FolkLook } from '../shared/folk-model'
import type { Region } from '../region'
import { HOLLIS_NAME } from '../shared/hollis-lines'   // M535 s2
import { foundationCached, nyxPadsOn } from '../../world/nyx-foundations'   // M535 s4
import { nyxClearOn } from '../../world/nyx-clear'
import { hollisShopOn } from './hollis-shop'

/** The doors that open a conversation, not a panel (the same three continent/page.tsx openDoor routes to talk). */
// M73 s3: Veyra, the harbor-master, stands at the Travelers Station (she talks there while the opening chain has lines for her)
// M535 s2 (Alex 12-10): Hollis gets a body at the manatech shop (he talked from an empty spot before: the act-4 camera aimed at standOf)
export const isTalkDoor = (key: string) => key.startsWith('smith:') || key === 'front:enchant-temple' || key === 'front:trade-co' || key === 'front:station' || key === HOLLIS_DOOR
/** M535 s2: Hollis's door (the repair chain's shop; continent/page.tsx hides it while the chain is off, and so does his body) */
export const HOLLIS_DOOR = 'front:manatech'
/** Where the talker stands (m): BESIDE the door, not in it. The keeper walks up to the door to press E, so a talker in
 *  the doorway put the keeper (and the talk camera) inside their body (the first devwin shot, 11-18). OUT = a little in
 *  front of the wall, SIDE = to the door's left (from the street), clear of the doorway and the frame's lantern. */
export const STAND_OUT = 0.8, STAND_SIDE = 1.5
/** The spot the talker turns toward: where a keeper stands to talk (a step out from the door). */
export const KEEPER_OUT = 1.6

export interface Talker { key: string; look: string; name: string; x: number; y: number; z: number; yaw: number }

/** Where a door's talker stands: beside the door, turned to the keeper standing in front of it. */
export function standOf(d: Pick<Door, 'key' | 'b' | 'at' | 'name'>): Talker {
  const dx = d.at.x - d.b.x, dz = d.at.z - d.b.z, l = Math.hypot(dx, dz) || 1
  const ux = dx / l, uz = dz / l, lx = -uz, lz = ux   // u: out of the building; l: along the wall
  const look = d.key === 'front:enchant-temple' ? 'idony' : d.key === 'front:trade-co' ? 'co-clerk' : d.key === 'front:station' ? 'veyra' : d.key === HOLLIS_DOOR ? 'hollis' : `runesmith-${d.key.slice('smith:'.length)}`
  const name = d.key === 'front:enchant-temple' ? 'Idony' : d.key === 'front:trade-co' ? 'Clerk' : d.key === 'front:station' ? 'Veyra' : d.key === HOLLIS_DOOR ? HOLLIS_NAME : d.name
  const x = d.at.x + ux * STAND_OUT + lx * STAND_SIDE, z = d.at.z + uz * STAND_OUT + lz * STAND_SIDE
  const kx = d.at.x + ux * KEEPER_OUT, kz = d.at.z + uz * KEEPER_OUT
  return { key: d.key, look, name, x, y: d.at.y, z, yaw: Math.atan2(kx - x, kz - z) }
}
/** M535 s4 (walk 4 N3: his counter stood EMPTY, he stood off to its side): a door's talker as the game places it. Hollis, on a
 *  foundation pad with its desk, stands BEHIND his counter under the sign (hollis-shop.ts stand: on his step, facing the street), so
 *  the talk camera (faceOf) turns from the step to him and the shop; everyone else (and Hollis with no desk) = standOf. */
export function talkerOf(R: Pick<Region, 'heightAt'>, d: Parameters<typeof foundationCached>[0] & Pick<Door, 'key' | 'b' | 'at' | 'name'>, pads = nyxClearOn() && nyxPadsOn()): Talker {
  const t = standOf(d)
  if (d.key !== HOLLIS_DOOR || !pads) return t
  const f = foundationCached(d, R.heightAt), s = f && hollisShopOn(f)
  return s?.stand ? { ...t, x: s.stand.at[0], y: s.stand.at[1], z: s.stand.at[2], yaw: s.stand.yaw } : t
}
/** The talk bubble's anchor: over the talker's head. */
export const headOf = (t: Talker) => ({ x: t.x, y: t.y + FOLK_HEIGHT + 0.45, z: t.z })
/** M535 s6: Hollis's bubble anchor: over his sign (hollis-shop.ts talk), not over his head where the bubble + nameplate covered its
 *  words; with no desk (or anyone else) = headOf. 0.65 m behind him (inside npc-face TALK_CLAIM_R), so the figure under it is still his. */
export function talkAnchorOf(R: Pick<Region, 'heightAt'>, d: Parameters<typeof foundationCached>[0] & Pick<Door, 'key' | 'b' | 'at' | 'name'>, t: Talker, pads = nyxClearOn() && nyxPadsOn()): { x: number; y: number; z: number } {
  if (d.key !== HOLLIS_DOOR || !pads) return headOf(t)
  const f = foundationCached(d, R.heightAt), a = f && hollisShopOn(f)?.talk
  return a ? { x: a[0], y: a[1], z: a[2] } : headOf(t)
}
/** Where the talk camera looks: the talker's face (the bubble sits above it; aiming at the bubble put the face at the frame's foot). */
export const faceOf = (t: Talker) => ({ x: t.x, y: t.y + FOLK_EYE_Y, z: t.z })

/** Every talker on the continent (cached per region). */
const cache = new WeakMap<Region, Talker[]>()
export function talkersOf(R: Region): Talker[] {
  let t = cache.get(R)
  if (!t) { t = R.meta.places.flatMap(p => doorsCached(R, p.id).filter(d => isTalkDoor(d.key)).map(d => talkerOf(R, d))); cache.set(R, t) }
  return t
}
/** M336 s2: with a published Travelers Station piece, Veyra stands at it (its standOf: world/prop-roles.ts stationDoor), not at the
 *  Station building's door; null = everyone where they were. */
export const talkersWith = (all: readonly Talker[], station: Talker | null): Talker[] => (station ? [...all.filter(t => t.key !== station.key), station] : [...all])
/** M535 s2: what a talker does: a look with a casing (Hollis) works it at his post and looks up from it in a talk; the rest idle / talk */
export const folkActionOf = (look: FolkLook, talking: boolean): FolkAction => (look.casing ? (talking ? 'lookup' : 'work') : talking ? 'talk' : 'idle')
