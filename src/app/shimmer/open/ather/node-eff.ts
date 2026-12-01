// BETA M352 (Alex 12-01): a mana node does not SAY its cost; its nametag (the node's line in the E prompt, the only place the
// node is named) is RED / YELLOW / WHITE by how far the keeper's mana goes against what the node still takes. Pure.
//   cost = what is LEFT of the node at the keeper's focus rung, with the node's skill cut (gather-dials.ts › skillDial, M353)
//   RED     cost > the mana in the bar now: the bar runs dry before the node is done (regen during the work ignored)
//   YELLOW  cost > YELLOW_SHARE of the mana in the bar now: it takes most of what you have
//   WHITE   comfortable
// Measured against CURRENT mana, not the pool's max: a newborn at a full bar sees the node's real weight, and a drained
// veteran sees red on a node they could do after a rest. Thresholds are a feel call (Alex look, M352).
import { manaLeft, type Work } from './channel'
import type { GatherDial } from './gather-dials'

export type NodeEff = 'red' | 'yellow' | 'white'
export const YELLOW_SHARE = 0.5
/** the HUD colour of each band (white = the prompt plate's own text colour, game-hud.tsx) */
export const NODE_EFF_COLOR: Record<NodeEff, string> = { red: '#ff7a6b', yellow: '#ffd76a', white: '#f4efe2' }

/** the band for a node that still takes `cost` mana when the keeper has `cur` */
export function nodeEff(cost: number, cur: number): NodeEff {
  const c = Number.isFinite(cost) ? Math.max(0, cost) : Infinity, m = Number.isFinite(cur) ? Math.max(0, cur) : 0
  if (c > m) return 'red'
  if (c > m * YELLOW_SHARE) return 'yellow'
  return 'white'
}
/** the band for a node's (skill-cut) dial, the keeper's focus rung and the node's work so far */
export const nodeEffOf = (d: GatherDial, rung: number, w: Work | undefined, cur: number): NodeEff => nodeEff(manaLeft(d, rung, w), cur)
