// BETA M364 s1: the gather nodes an aim ping can land on, as aim spheres (shared/party-ping.ts › aimPick). A crystal = one
// sphere where prospecting aims (prospecting-fx.tsx); a tree = its crown + a trunk sphere (forestry-fx.tsx aims at both).
// Every sphere lands the ping at the node's own x / z, so a mate's icon stands on the node. Pure (no three, no react).
import type { Crystal, Tree } from './wilds'
import type { AimBall } from '../shared/party-ping'
import { crownOf, TRUNK } from './forestry'

export function nodeAimBalls(crystals: Iterable<Crystal>, trees: Iterable<Tree>): AimBall[] {
  const out: AimBall[] = []
  for (const c of crystals) out.push({ kind: 'node', x: c.x, y: c.y + 0.55 * c.s, z: c.z, r: 0.85 * c.s })
  for (const t of trees) {
    const cr = crownOf(t)
    out.push({ kind: 'node', x: t.x, y: cr.cy, z: t.z, r: cr.r * 0.95 })
    out.push({ kind: 'node', x: t.x, y: t.y + 1.2, z: t.z, r: (TRUNK[t.kind] ?? 0.4) + 0.5 })
  }
  return out
}

/** the spirits drawn near (x, z) (spirit-follow.ts › liveSpirits): a body-high sphere each */
export function spiritAimBalls(spirits: Iterable<{ x: number; y: number; z: number; h: number }>, x: number, z: number, r: number): AimBall[] {
  const out: AimBall[] = []
  for (const s of spirits) if (Math.hypot(s.x - x, s.z - z) <= r) out.push({ kind: 'spirit', x: s.x, y: s.y + s.h / 2, z: s.z, r: Math.max(0.5, s.h * 0.6) })
  return out
}
