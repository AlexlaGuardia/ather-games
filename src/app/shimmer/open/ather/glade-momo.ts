// MOMO'S SPOT (BETA M155 s2): by Bonn's boots, wherever Bonn stands (her own spot, or where Place mode put her; ASK AT THE CALL). Canon:
// he is Bonn's mana'mal (never a spirit): he does not battle, is not caught, does not evolve, has no E and says nothing. Pure.
import { gladeKeepers, type Placed } from './glade-cluster'

/** her left first (Hazel stands to her right), a touch behind her boots (nearer, a phone's bars cover him while she talks); then the other ways round if that ground is bad. m */
const SPOTS: readonly { side: number; ahead: number }[] = [{ side: 0.48, ahead: -0.16 }, { side: -0.48, ahead: -0.16 }, { side: 0.3, ahead: 0.5 }, { side: -0.3, ahead: 0.5 }, { side: 0.35, ahead: -0.4 }, { side: -0.35, ahead: -0.4 }]
/** the most his ground may differ from hers (m) */
export const MOMO_STEP = 0.15
export interface MomoSpot { x: number; y: number; z: number; yaw: number }
export function momoSpot(ground: (x: number, z: number) => number, blocked: (x: number, z: number) => boolean = () => false, bonn: Pick<Placed, 'x' | 'z' | 'yaw'> | undefined = gladeKeepers().find(k => k.id === 'bonn')): MomoSpot | null {
  if (!bonn) return null
  const fx = Math.sin(bonn.yaw), fz = Math.cos(bonn.yaw), y0 = ground(bonn.x, bonn.z)
  const all = SPOTS.map(s => { const x = bonn.x + fx * s.ahead + fz * s.side, z = bonn.z + fz * s.ahead - fx * s.side; return { x, y: ground(x, z), z, yaw: bonn.yaw } })
  const level = all.filter(p => Math.abs(p.y - y0) <= MOMO_STEP)
  return level.find(p => !blocked(p.x, p.z)) ?? level[0] ?? { ...all[0], y: y0 }
}
/** he looks a keeper over from this near (m) */
export const MOMO_SEES = 7

/** M554 c (f-bonn-welcome 12-12b: by her boots on the keeper's side, the answer bar covered him while she talked): while her talk is
 *  open he trots round to sit a step BEHIND her and to one side, as the keeper sees her (further off = higher on the screen, above the
 *  bars), on the side away from Greg (`avoid`, so he never sits in front of Greg's legs). Same ground rules as his own spot; null = no
 *  good ground, stay put. `back`/`side` in m along the keeper->Bonn line and across it. */
export const MOMO_TALK: readonly { back: number; side: number }[] = [{ back: 1.0, side: 0.8 }, { back: 0.7, side: 0.95 }, { back: 1.3, side: 0.7 }]   // 12-12c prod f: 0.55 back still sat on the bar's line
/** his trot between his spot and the talk spot (m/s) */
export const MOMO_TROT = 1.6
export function momoTalkSpot(ground: (x: number, z: number) => number, blocked: (x: number, z: number) => boolean = () => false, bonn: Pick<Placed, 'x' | 'z'>, keeper: { x: number; z: number }, avoid?: { x: number; z: number } | null): MomoSpot | null {
  const kx = bonn.x - keeper.x, kz = bonn.z - keeper.z, kl = Math.hypot(kx, kz)
  if (kl < 0.3) return null
  const fx = kx / kl, fz = kz / kl, rx = fz, rz = -fx, y0 = ground(bonn.x, bonn.z)   // f = away from the keeper; r = across (keeper's right... either way)
  // the side away from Greg first (his side of the keeper->Bonn line), then the other
  const gs = avoid ? Math.sign((avoid.x - bonn.x) * rx + (avoid.z - bonn.z) * rz) || 1 : 1, sides = [-gs, gs]
  for (const sd of sides) for (const s of MOMO_TALK) {
    const x = bonn.x + fx * s.back + rx * s.side * sd, z = bonn.z + fz * s.back + rz * s.side * sd, y = ground(x, z)
    if (Math.abs(y - y0) <= MOMO_STEP && !blocked(x, z)) return { x, y, z, yaw: Math.atan2(keeper.x - x, keeper.z - z) }   // faces the keeper (the model faces +z)
  }
  return null
}
