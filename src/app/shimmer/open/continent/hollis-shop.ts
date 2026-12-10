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
export const SIGN_W = 2.6, SIGN_Y = 2.55, SIGN_BACK = 0.45
export type V3 = [number, number, number]
export interface HollisShopLayout {
  /** the board's centre, its turn (rotation.y: the board's face, local +z, looks down f to the street) */
  sign: { at: V3; rotY: number }
  /** the two posts: foot (on the pad) and height */
  posts: { at: V3; h: number }[]
  /** the counter parts on the desk top (y = the top), all turned like the sign; empty without a desk */
  parts: { kind: 'gauge' | 'coil' | 'gears'; at: V3 }[]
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
      { kind: 'gauge', at: at(-desk.hu * 0.55, 0.05, desk.y1) },
      { kind: 'coil', at: at(-desk.hu * 0.05, -0.05, desk.y1) },
      { kind: 'gears', at: at(desk.hu * 0.5, 0.02, desk.y1) },
    ],
  }
}

/** no foundation: the sign alone, at the door step set back toward the building (`b` = the building's centre) */
export function hollisShopAtDoor(d: { at: { x: number; y: number; z: number }; b: { x: number; z: number } }): HollisShopLayout {
  const dx = d.at.x - d.b.x, dz = d.at.z - d.b.z, l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l
  const F = { ex: -fz, ez: fx, fx, fz }, rotY = rotOf(F), half = SIGN_W / 2 - 0.1
  const at = (u: number, v: number, y: number): V3 => [d.at.x + F.ex * u + F.fx * v, y, d.at.z + F.ez * u + F.fz * v]
  return { sign: { at: at(0, -1.2, d.at.y + SIGN_Y), rotY }, posts: [-half, half].map(u => ({ at: at(u, -1.26, d.at.y), h: SIGN_Y + 0.38 })), parts: [] }
}
