// ── BETA M153 s1b: TUTORIAL NODES IN THE GLADE (docs/m153-place-mode.md; placed in the World Builder, world/builder-props.ts) ──
// A placed `node:` piece becomes the same Tree / Crystal the Wilds are made of, so everything past this file is the Wilds' own code
// (aim, channel, mana, drops, XP, loot, look). Two things differ: `waitMs` (the piece's own cooldown instead of the dial's) and the id.
// ★ THE ID is `glade:<piece id>:<kind>`: the piece keeps its id through a move and a republish, so a keeper's timer holds; a piece that
//   becomes another kind is another node. A NODE PIECE'S ID IS NEVER USED AGAIN (newNodeId is the time it was placed).
// ★ THE WAIT RUNS FROM THE FIRST TOUCH, as in the Wilds (channel.ts): one cycle, one roll, one yield, so at most one yield per wait
//   however it is let go of. What is done is kept, and saved, until that cycle ends, so a newcomer out of mana halfway has the whole
//   wait (a day) to finish it; past that the node is whole again and can be worked afresh at once.
// Only the Glade's scene reads these: they are never in WildsWorld, so the fold map, spirits, infection and spread cannot see them.
import { TRUNK, type TreeKind, TREE_KINDS } from './forestry'
import { CRYSTAL_KINDS, CRYSTAL_NAME, isStone, isMetal, type CrystalKind } from './prospecting'
import { TREE_NAME } from './forestry'
import { KEEPER_NODE } from './keeper-nodes'
import { NODE_PREFIX, NODE_WAIT_H, nodeWaitH, type Prop } from '../../world/builder-props'
import type { Crystal, Tree } from './wilds'

export const NODE_TREES = TREE_KINDS
/** the hidden crystal is the Trails' egg hunt, not a body of its own: not placeable */
export const NODE_CRYSTALS = CRYSTAL_KINDS.filter((k): k is Exclude<CrystalKind, 'egg'> => k !== 'egg' && !isStone(k) && !isMetal(k))   // M223: a metal seam stands only where the owner paints a zone; M355 (Alex 12-01): a mana seep is placeable (the Glade's raw node became one, as the Wilds' did)
export const nodeName = (kind: string) => TREE_NAME[kind as TreeKind] ?? CRYSTAL_NAME[kind as CrystalKind] ?? kind
export const nodeKindOf = (k: string): TreeKind | Exclude<CrystalKind, 'egg'> | null => {
  if (!k.startsWith(NODE_PREFIX)) return null
  const n = k.slice(NODE_PREFIX.length)
  return (NODE_TREES as string[]).includes(n) ? n as TreeKind : (NODE_CRYSTALS as string[]).includes(n) ? n as Exclude<CrystalKind, 'egg'> : null
}
export const isTreeKind = (k: string): k is TreeKind => (NODE_TREES as string[]).includes(k)
/** true size: the middle of what the Wilds grow (wilds.ts: tall 5..10, r 1.6..2.8, x the kind's own; crystals 0.8..1.3) */
const BIG: Record<TreeKind, number> = { goldwood: 1, shimmeroak: 1.2, starwillow: 0.95, dawnwood: 1.55, tensacia: 1.4 }
export const nodeTree = (kind: TreeKind) => ({ tall: 7.5 * BIG[kind], r: 2.2 * BIG[kind] })
export const NODE_CRYSTAL_S = 1.05

export interface GladeNodes { trees: Tree[]; crystals: Crystal[]; treesNear(x: number, z: number, r: number): Tree[]; crystalsNear(x: number, z: number, r: number): Crystal[] }
/** M135 s1: a node placed in the WILDS (scenery.ts › WILDS_NODES) takes this prefix instead: not a keeper node, so it is the Wilds'
 *  own tree (its timer in the garden's pruned save, its yield on the Wilds' ground, worked there), with the piece's wait. */
export const WILDS_NODE = 'wnode:'
export function gladeNodes(props: readonly Prop[], ground: (x: number, z: number) => number, prefix: string = KEEPER_NODE): GladeNodes {
  const trees: Tree[] = [], crystals: Crystal[] = []
  for (const p of props) {
    const kind = nodeKindOf(p.k), y = kind ? ground(p.x, p.z) : NaN
    if (!kind || !Number.isFinite(y)) continue
    const at = { id: `${prefix}${p.id}:${kind}`, x: p.x, y, z: p.z, waitMs: nodeWaitH(p) * 3_600_000 }
    if (isTreeKind(kind)) trees.push({ ...at, kind, ...nodeTree(kind) })
    else crystals.push({ ...at, kind, s: NODE_CRYSTAL_S, rot: -p.q * Math.PI / 2 })
  }
  const near = <T extends { x: number; z: number }>(a: T[]) => (x: number, z: number, r: number) => a.filter(t => Math.abs(t.x - x) < r && Math.abs(t.z - z) < r)
  return { trees, crystals, treesNear: near(trees), crystalsNear: near(crystals) }
}
/** ── M504 (Alex RULED 12-08): OTTO'S STONE. The skip path's Otto quest ('There's a stone beside us', the try step) needs a node a
 *  Prospecting-1 newborn can name and break on one mana bar; the crystals Alex placed beside Otto are all '???' to them (L8-15). So
 *  the GAME seeds one level-1 STONE beside Otto, nearer than any placed node. It is not a builder piece (the layer's palette has no
 *  stone, glade-nodes NODE_CRYSTALS), so it never enters the published layer: it follows Otto wherever Place mode stands him,
 *  OTTO_STONE_R m off his feet at OTTO_STONE_TURN from his facing (today: between Otto and Alex's crystals, behind him).
 *  A keeper node like the placed ones (KEEPER_NODE id, the default wait), so mining, timer, yield, XP and loot are the Glade's own. */
export const OTTO_STONE_ID = `${KEEPER_NODE}otto-stone:stone`
export const OTTO_STONE_R = 3.5, OTTO_STONE_TURN = 2.83
export const ottoStoneAt = (o: { x: number; z: number; yaw: number }) => { const a = o.yaw + OTTO_STONE_TURN; return { x: o.x + Math.sin(a) * OTTO_STONE_R, z: o.z + Math.cos(a) * OTTO_STONE_R } }
/** the Glade's nodes plus Otto's stone (none when Otto is not known or his spot is off the land) */
export function withOttoStone(n: GladeNodes, otto: { x: number; z: number; yaw: number } | null, ground: (x: number, z: number) => number): GladeNodes {
  if (!otto) return n
  const at = ottoStoneAt(otto), y = ground(at.x, at.z)
  if (!Number.isFinite(y)) return n
  const crystals = [...n.crystals.filter(c => c.id !== OTTO_STONE_ID), { id: OTTO_STONE_ID, x: at.x, y, z: at.z, waitMs: NODE_WAIT_H * 3_600_000, kind: 'stone' as const, s: NODE_CRYSTAL_S, rot: otto.yaw }]
  const near = (a: Crystal[]) => (x: number, z: number, r: number) => a.filter(t => Math.abs(t.x - x) < r && Math.abs(t.z - z) < r)
  return { ...n, crystals, crystalsNear: near(crystals) }
}
/** the walker's box of a tree node (a crystal does not block, as in the Wilds) */
export const nodeTrunk = (kind: TreeKind) => ({ w: TRUNK[kind] * 2, d: TRUNK[kind] * 2, h: 3.2 })
