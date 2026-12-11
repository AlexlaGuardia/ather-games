// ── M535 s3 (review 12-10: "nothing on his figure or building says manatech"): HOLLIS'S SHOPFRONT, laid out. Pure (hollis-shop.test.ts);
// hollis-shop-view.tsx draws it. Inside the kit that is already there:
//   · the SIGN = the name board the business kit hangs on a trade (business/business-dress.tsx Board), on two posts behind his
//     register desk (world/nyx-foundations.ts), facing the street. Its words = the shop's name the game already uses
//     (business/doors.ts FRONT_SHOPS.manatech.name). No new copy.
//   · the COUNTER = a few code-built manatech parts on the desk top: a pressure gauge (brass rim, face, needle), a wound coil, a
//     pair of gears. Dead grey + brass, NO glow: canon world/mana-tech.md › The Effect: the light is hidden in the trim and only
//     breathes after sunset; nothing looks "techy", so a lit prop would be invented.
// Frame: the foundation's (e along the old wall, f out to the street). Without a foundation (?nyxpads=0) the sign stands at the
// door step, set back toward the building, and the counter parts are left out (there is no desk to stand them on).
import type { Foundation } from '../../world/nyx-foundations'
import { FRONT_SHOPS } from '../business/doors'

/** the sign's words: the shop's own name (FRONT_SHOPS), never new copy */
export const HOLLIS_SIGN_TEXT = FRONT_SHOPS.manatech.name
/** the board's width (m; its height is the Board's 0.3125 × w), its centre over the ground it stands on, and how far behind the desk */
export const SIGN_W = 2.6, SIGN_Y = 2.75, SIGN_BACK = 0.9
/** M535 s4 (walk 4 N3: "the counter is EMPTY, he stands off to the side"): HOLLIS STANDS BEHIND HIS COUNTER, under the sign, facing the
 *  street, on a low wooden STEP so pose A's casing (in his mittens, folk-figure folkCasingAt: its foot ~0.72 m up at the work lean)
 *  rests ON the counter top (DESK_H 1.05) instead of under it: STEP_H lifts it there. STAND_BEHIND = his feet behind the desk's back
 *  edge (m): the casing (~0.39..0.59 m ahead of him) lies over the desk top, his leaning torso clears the edge (~0.22 m ahead). */
export const STAND_BEHIND = 0.25, STEP_H = 0.34, STEP_W = 0.7, STEP_D = 0.55
/** M535 s6: how far over the board's top edge (m) his talk bubble's anchor sits: the nameplate's foot on the board's 0.08 m frame, the
 *  words clear below it (0.14 lifted the bubble's top-left corner onto the hotbar in the 1280 talk view) */
export const TALK_OVER_SIGN = 0.06
export type V3 = [number, number, number]
export interface HollisShopLayout {
  /** the board's centre, its turn (rotation.y: the board's face, local +z, looks down f to the street) */
  sign: { at: V3; rotY: number }
  /** the two posts: foot (on the pad) and height */
  posts: { at: V3; h: number }[]
  /** the counter parts on the desk top (y = the top), all turned like the sign; empty without a desk */
  parts: { kind: 'gauge' | 'coil' | 'gears'; at: V3 }[]
  /** M535 s4: where Hollis stands (on his step, behind the desk) and his turn (facing the street); null = at standOf (no desk) */
  stand: { at: V3; yaw: number } | null
  /** M535 s4: the step under him (its centre on the pad, its height), and the counter's top centre (checks: he is at it) */
  step: { at: V3; h: number } | null
  counter: V3 | null
  /** M535 s6: his talk bubble's anchor (the bottom of his nameplate): on the sign's own plane (0.65 m behind him, inside npc-face's
   *  TALK_CLAIM_R so the figure under it is still his), just ABOVE its top edge: the bubble + HOLLIS sit on top of the board, off its
   *  words, from any distance (the sign is ~0.3 m above his head: no room under it). Over his stand spot it rode ~0.5 m too high. */
  talk: V3 | null
}

type Frame = Pick<Foundation, 'ex' | 'ez' | 'fx' | 'fz'>
const rotOf = (F: Frame) => Math.atan2(F.fx, F.fz)   // R_y(a) takes local +z to (sin a, 0, cos a) = f

/** the shopfront round a foundation's register desk (solids[0]) */
export function hollisShopOn(f: Foundation): HollisShopLayout | null {
  const desk = f.solids[0]
  if (f.kind !== 'desk' || !desk) return null
  const at = (u: number, v: number, y: number): V3 => [desk.cx + f.ex * u + f.fx * v, y, desk.cz + f.ez * u + f.fz * v]
  const back = -(desk.hv + SIGN_BACK), rotY = rotOf(f), half = SIGN_W / 2 - 0.1
  return {
    sign: { at: at(0, back, f.top + SIGN_Y), rotY },
    posts: [-half, half].map(u => ({ at: at(u, back - 0.06, f.top), h: SIGN_Y + 0.38 })),
    parts: [
      { kind: 'gauge', at: at(-desk.hu * 0.62, 0.05, desk.y1) },
      { kind: 'coil', at: at(-desk.hu * 0.32, -0.05, desk.y1) },   // s4: out of the middle, where his casing rests
      { kind: 'gears', at: at(desk.hu * 0.55, 0.02, desk.y1) },
    ],
    stand: { at: at(0, -(desk.hv + STAND_BEHIND), f.top + STEP_H), yaw: rotY },
    step: { at: at(0, -(desk.hv + STAND_BEHIND), f.top), h: STEP_H },
    counter: at(0, 0, desk.y1),
    talk: at(0, back, f.top + SIGN_Y + SIGN_W * 0.3125 / 2 + TALK_OVER_SIGN),
  }
}

/** M535 s6: the board's four world corners (its face, the words' box: SIGN_W × 0.3125·SIGN_W), for the talk-view check that nothing
 *  of the talk UI (the '!', his nameplate, the bubble) sits over the words. Order: top-left, top-right, bottom-right, bottom-left. */
export function signCorners(sign: HollisShopLayout['sign']): V3[] {
  const hw = SIGN_W / 2, hh = (SIGN_W * 0.3125) / 2, c = Math.cos(sign.rotY), s = Math.sin(sign.rotY)   // local +x -> (cos, 0, -sin)
  return ([[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]] as const).map(([u, v]): V3 => [sign.at[0] + c * u, sign.at[1] + v, sign.at[2] - s * u])
}

/** M535 s7: the board as a '!' keep-clear (shared/quest-bang setBangClear): its centre, the reach that takes in his stand spot (the
 *  spine's 'hollis' spot, ~0.65 m in front of the board) and the door-side fallback, and its frame's top edge (FRAME m over the face). */
export const SIGN_FRAME = 0.08
export function signClearOf(sign: HollisShopLayout['sign']): { x: number; z: number; r: number; top: number } {
  return { x: sign.at[0], z: sign.at[2], r: SIGN_W / 2 + 1, top: sign.at[1] + (SIGN_W * 0.3125) / 2 + SIGN_FRAME }
}

/** no foundation: the sign alone, at the door step set back toward the building (`b` = the building's centre) */
export function hollisShopAtDoor(d: { at: { x: number; y: number; z: number }; b: { x: number; z: number } }): HollisShopLayout {
  const dx = d.at.x - d.b.x, dz = d.at.z - d.b.z, l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l
  const F = { ex: -fz, ez: fx, fx, fz }, rotY = rotOf(F), half = SIGN_W / 2 - 0.1
  const at = (u: number, v: number, y: number): V3 => [d.at.x + F.ex * u + F.fx * v, y, d.at.z + F.ez * u + F.fz * v]
  return { sign: { at: at(0, -1.2, d.at.y + SIGN_Y), rotY }, posts: [-half, half].map(u => ({ at: at(u, -1.26, d.at.y), h: SIGN_Y + 0.38 })), parts: [], stand: null, step: null, counter: null, talk: null }
}
