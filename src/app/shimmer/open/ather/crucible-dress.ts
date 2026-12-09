// ── BETA M493 s10: THE CRUCIBLE'S COVER + PROPS PASS (Alex 12-09: "COVER + PROPS PASS first") ─────────────────────────────────
// s9's honest shots showed a bare graybox: empty floors, empty streets. This dresses EVERY floor and every street with the M360
// tower kit's furniture (tower.ts PartKind: rubble, machine = vats, stall = counters, column) plus crates and fallen lintels, so a
// fight has something to stand behind and a space reads as a place. Canon (design-briefs/pyramid-zero.md "Ruined-city set pieces":
// broken columns, fallen lintels; REAL ruin, greying): no new lore, no names, graybox tints only (crucible-view.tsx).
//
// ★ SEEDED (own hash streams `<seed>:dress:<level>`: the s2/s3 ruins, cover and stairs are untouched), so every match is the same map.
// ★ What stays CLEAR (the test pins each): the team pads, the inner doors, the centre plaza, every stair's flights + foot + top, the
//   openings in the floors above, the Throne's aisle (pads -> stairs -> throne -> the stair behind it) and the Vault's walk to the
//   wooden door. Every cluster is an ISLAND: its footprint grown by DRESS.GAP never touches another standing part, so props never
//   join into a wall and no lane closes (the walk graph + climb routes are re-asserted over the dressed map).
// ★ Collision for free: the props are ordinary CruciblePart boxes, so the walker's solids (crucible-map solids()) and the walk grid
//   see them like any ruin; the render is the same ONE instanced draw call.
//
// PURE (no three, no react).
import type { CruciblePart, CruciblePartKind, CruciblePoint, CrucibleStair, CrucibleFloor } from './crucible-map'
import { TOWER_SLAB, towerRng } from './tower'

export const DRESS = {
  GAP: 3.2,          // an island's clear ring: two grown 0.8 m by the walk grid's clearance still leave a free 1 m cell between them
  CELL: [10, 13, 10, 6] as readonly number[],     // the placement grid per level (City, Dawn, Throne, Vault), metres
  P: [0.62, 0.62, 0.7, 0.8] as readonly number[], // chance a cell tries a cluster
  PAD_CLEAR: 10,     // no prop within this of a team pad's centre
  DOOR_CLEAR: 9,     // ... of an inner door's centre (both sides of the wall)
  CENTRE_CLEAR: 14,  // ... of the City's centre plaza / the Dawn's middle
  STAIR_CLEAR: 5,    // ... of a stair's footprint (flights + landing) on its own floor
  STAIR_END: 8,      // ... of a stair's foot, and of its top on the floor above
  EDGE_IN: 2,        // a prop stands this far inside its floor's surface (never over an opening or an edge)
  AISLE: 18,         // the Throne's aisle: |x| < this (local) stays clear, the throne's walk and the Vault stair behind it
  VAULT_WALK: 12,    // the Vault: |x| < this (local) stays clear, the stair's arrival to the wooden door
} as const

/** the kit pieces a cluster is built from (tints in crucible-view.tsx) */
export type DressKind = 'crate' | 'lintel' | 'column' | 'rubble' | 'vat' | 'vatrim' | 'stall' | 'awning'
export const DRESS_KINDS: readonly DressKind[] = ['crate', 'lintel', 'column', 'rubble', 'vat', 'vatrim', 'stall', 'awning']
/** the cluster sets (what a player reads: a crate pile, a fallen lintel, a broken column, a rubble heap, a machine vat, a stall) */
export type DressSet = 'crates' | 'lintel' | 'column' | 'rubble' | 'vat' | 'stall'
/** where a cluster stands: a City chamber (NW..SW), a City street arm (st-N..st-W) or the crossing, a Dawn quarter, the Throne
 *  (west / east of the aisle), the Vault */
export type DressZone = 'NW' | 'NE' | 'SE' | 'SW' | 'st-N' | 'st-E' | 'st-S' | 'st-W' | 'cross'
  | 'dawn-NW' | 'dawn-NE' | 'dawn-SE' | 'dawn-SW' | 'throne-W' | 'throne-E' | 'vault'
export interface DressCluster { set: DressSet; zone: DressZone; level: number; x: number; z: number; x0: number; x1: number; z0: number; z1: number; parts: number }

const WEIGHTS: Record<'chamber' | 'street' | 'dawn' | 'throne' | 'vault', [DressSet, number][]> = {
  chamber: [['crates', 3], ['lintel', 3], ['column', 2], ['rubble', 3], ['vat', 1], ['stall', 1]],
  street: [['stall', 4], ['crates', 3], ['vat', 2], ['lintel', 1], ['rubble', 1], ['column', 1]],
  dawn: [['lintel', 3], ['column', 3], ['rubble', 3], ['crates', 2], ['vat', 2]],
  throne: [['column', 3], ['rubble', 3], ['lintel', 2], ['crates', 1]],
  vault: [['crates', 2], ['column', 1], ['rubble', 1]],
}
type Box3 = { kind: DressKind; x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }

/** One cluster in its own frame (origin = its centre, y = the floor's walking surface). r() = the level's stream. */
export function clusterBoxes(set: DressSet, r: () => number, Y: number): Box3[] {
  const S = TOWER_SLAB / 2, out: Box3[] = []
  const b = (kind: DressKind, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) => out.push({ kind, x0, x1, z0, z1, y0, y1 })
  const rr = (a: number, c: number) => a + r() * (c - a)
  const q = (v: number) => v   // unrounded on purpose: rounded sizes made overlapping rubble chunks share a face plane (z-fight)
  if (set === 'crates') {
    const n = 2 + Math.floor(r() * 3), spots: [number, number][] = [[-1.2, -1.1], [1.0, -0.9], [-0.9, 1.2], [1.3, 1.1]]
    for (let i = 0; i < n; i++) {
      const s = rr(1.1, 1.6), [cx, cz] = spots[i], jx = rr(-0.25, 0.25), jz = rr(-0.25, 0.25)
      const x0 = q(cx + jx - s / 2), z0 = q(cz + jz - s / 2), h = q(s * rr(0.85, 1.05))
      b('crate', x0, q(x0 + s), z0, q(z0 + s), Y - S, Y + h)
      if (i === 0 && r() < 0.6) { const t = s * 0.8, o = rr(0.05, 0.15); b('crate', q(x0 + o), q(x0 + o + t), q(z0 + o), q(z0 + o + t), Y + h, Y + q(h + t * 0.9)) }
    }
  } else if (set === 'lintel') {
    // a fallen lintel: one long block on its side (waist-high: crouch cover), often broken in two
    const L = rr(5, 9), d = rr(0.9, 1.3), h = rr(1.0, 1.4)
    b('lintel', q(-L / 2), q(L / 2), q(-d / 2), q(d / 2), Y - S, Y + q(h))
    if (r() < 0.55) { const l2 = rr(1.8, 3), o = rr(0.9, 1.4); b('lintel', q(L / 2 + o), q(L / 2 + o + l2), q(-d / 2 + 0.3), q(d / 2 + 0.6), Y - S, Y + q(h * 0.8)) }
  } else if (set === 'column') {
    // a broken column on its base, a drum fallen beside it
    const w = rr(1.3, 1.7), bw = w + 0.8, H = rr(3, 8)
    b('column', q(-bw / 2), q(bw / 2), q(-bw / 2), q(bw / 2), Y - S, Y + 0.45)
    b('column', q(-w / 2), q(w / 2), q(-w / 2), q(w / 2), Y + 0.3, Y + q(H))
    if (r() < 0.7) { const dl = rr(2, 3), dd = w * 0.95; b('column', q(bw / 2 + 0.9), q(bw / 2 + 0.9 + dl), q(-dd / 2 + 0.2), q(dd / 2 + 0.2), Y - S, Y + q(dd * 0.9)) }
  } else if (set === 'rubble') {
    const n = 3 + Math.floor(r() * 4)
    for (let i = 0; i < n; i++) {
      const sx = rr(0.6, 1.8), sz = rr(0.6, 1.8), h = rr(0.4, 1.3), cx = rr(-1.8, 1.8), cz = rr(-1.8, 1.8)
      b('rubble', q(cx - sx / 2), q(cx + sx / 2), q(cz - sz / 2), q(cz + sz / 2), Y - S, Y + q(h))
    }
  } else if (set === 'vat') {
    // a machine vat (the tower kit's machine): body, a band round it (gold where the machine still holds: canon's rare gold), a pipe
    const w = rr(2.4, 3.2), H = rr(2.6, 3.6), two = r() < 0.4
    for (const ox of two ? [-w / 2 - 0.7, w / 2 + 0.7] : [0]) {
      b('vat', q(ox - w / 2), q(ox + w / 2), q(-w / 2), q(w / 2), Y - S, Y + q(H))
      const by = rr(0.45, 0.6) * H
      b('vatrim', q(ox - w / 2 - 0.15), q(ox + w / 2 + 0.15), q(-w / 2 - 0.15), q(w / 2 + 0.15), Y + q(by), Y + q(by + 0.35))
    }
    b('vat', q(-0.25), q(0.25), q(w / 2 - 0.1), q(w / 2 + 1.6), Y - S, Y + 0.5)
  } else {
    // a market stall: a counter, two posts behind it, an awning over both (head-high: you walk under its front edge)
    const L = rr(3, 4.5), d = 1.0
    b('stall', q(-L / 2), q(L / 2), q(-d / 2), q(d / 2), Y - S, Y + 1.05)
    for (const sx of [-1, 1]) b('stall', q(sx * (L / 2 - 0.15) - 0.1), q(sx * (L / 2 - 0.15) + 0.1), q(d / 2 + 0.55), q(d / 2 + 0.75), Y - S, Y + 2.72)
    b('awning', q(-L / 2 - 0.2), q(L / 2 + 0.2), q(-d / 2 - 0.6), q(d / 2 + 1.0), Y + 2.65, Y + 2.8)
    if (r() < 0.5) { const s = rr(0.9, 1.2); b('crate', q(L / 2 + 0.7), q(L / 2 + 0.7 + s), q(-0.2), q(-0.2 + s), Y - S, Y + q(s)) }
  }
  return out
}

export interface DressIn {
  seed: string
  at: { x: number; z: number }
  floors: CrucibleFloor[]
  stairs: CrucibleStair[]
  pads: CruciblePoint[]
  doors: CruciblePoint[]
  /** every part already standing (the walking surfaces included: a prop must stand on one) */
  parts: CruciblePart[]
  vaultEntrance: CruciblePoint
  streetHalf: number
}

const pick = <T,>(w: [T, number][], u: number): T => { const t = w.reduce((s, [, n]) => s + n, 0); let a = u * t; for (const [k, n] of w) { a -= n; if (a < 0) return k } return w[w.length - 1][0] }

/** The dressing: new parts (kind = a DressKind, chamber -1) + the clusters they make. Seeded; same input = same output. */
export function dressCrucible(d: DressIn): { parts: CruciblePart[]; clusters: DressCluster[] } {
  const { at } = d, out: CruciblePart[] = [], clusters: DressCluster[] = []
  for (let level = 0; level < d.floors.length; level++) {
    const f = d.floors[level], Y = f.y, rnd = towerRng(`${d.seed}:dress:${level}`)
    const ground = d.parts.filter(p => p.level === level && (p.kind === 'floor' || p.kind === 'deck'))
    // everything that stands on this floor (and the props placed so far): a cluster keeps GAP off all of it
    const standing: { x0: number; x1: number; z0: number; z1: number }[] = d.parts.filter(p => p.level === level && p.kind !== 'floor' && p.kind !== 'deck')
    const onSurface = (x: number, z: number) => ground.some(g => x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1)
    const circles: [number, number, number][] = []
    const rects: [number, number, number, number][] = []
    if (level === 0) {
      for (const p of d.pads) circles.push([p.x, p.z, DRESS.PAD_CLEAR])
      for (const p of d.doors) circles.push([p.x, p.z, DRESS.DOOR_CLEAR])
    }
    if (level <= 1) circles.push([at.x, at.z, DRESS.CENTRE_CLEAR])
    for (const s of d.stairs) {
      if (s.level === level) { rects.push([s.x0 - DRESS.STAIR_CLEAR, s.x1 + DRESS.STAIR_CLEAR, s.z0 - DRESS.STAIR_CLEAR, s.z1 + DRESS.STAIR_CLEAR]); circles.push([s.foot.x, s.foot.z, DRESS.STAIR_END]) }
      if (s.level + 1 === level) circles.push([s.top.x, s.top.z, DRESS.STAIR_END])
    }
    if (level === 2) rects.push([at.x - DRESS.AISLE, at.x + DRESS.AISLE, f.z0, f.z1])
    if (level === 3) { rects.push([at.x - DRESS.VAULT_WALK, at.x + DRESS.VAULT_WALK, f.z0, f.z1]); circles.push([d.vaultEntrance.x, d.vaultEntrance.z, DRESS.STAIR_END]) }
    const kept = (x0: number, x1: number, z0: number, z1: number) =>
      circles.some(([cx, cz, r]) => Math.hypot(Math.max(x0 - cx, 0, cx - x1), Math.max(z0 - cz, 0, cz - z1)) < r) ||
      rects.some(r => x0 < r[1] && x1 > r[0] && z0 < r[3] && z1 > r[2])
    const G = DRESS.CELL[level], nx = Math.floor((f.x1 - f.x0) / G), nz = Math.floor((f.z1 - f.z0) / G)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      // the cell's draws, always taken in the same order (a rejected cell does not shift the next one's)
      const u = rnd(), us = rnd(), jx = rnd(), jz = rnd(), turn = Math.floor(rnd() * 4), sub = towerRng(`${d.seed}:dress:${level}:${i}:${j}`)
      if (u > DRESS.P[level]) continue
      const cx = f.x0 + (i + 0.2 + 0.6 * jx) * G, cz = f.z0 + (j + 0.2 + 0.6 * jz) * G
      const lx = cx - at.x, lz = cz - at.z, S = d.streetHalf
      const zone: DressZone = level === 0
        ? (Math.abs(lx) < S && Math.abs(lz) < S ? 'cross' : Math.abs(lx) < S ? (lz < 0 ? 'st-N' : 'st-S') : Math.abs(lz) < S ? (lx > 0 ? 'st-E' : 'st-W')
          : lz < 0 ? (lx < 0 ? 'NW' : 'NE') : (lx < 0 ? 'SW' : 'SE'))
        : level === 1 ? (lz < 0 ? (lx < 0 ? 'dawn-NW' : 'dawn-NE') : (lx < 0 ? 'dawn-SW' : 'dawn-SE'))
        : level === 2 ? (lx < 0 ? 'throne-W' : 'throne-E') : 'vault'
      const table = level === 0 ? (zone.startsWith('st-') || zone === 'cross' ? WEIGHTS.street : WEIGHTS.chamber) : level === 1 ? WEIGHTS.dawn : level === 2 ? WEIGHTS.throne : WEIGHTS.vault
      const set = pick(table, us)
      const local = clusterBoxes(set, sub, Y)
      // turn the cluster a quarter k times ((x, z) -> (-z, x)), then set it at (cx, cz)
      const boxes = local.map(b => {
        let x0 = b.x0, x1 = b.x1, z0 = b.z0, z1 = b.z1
        for (let t = 0; t < turn; t++) { const nx0 = -z1, nx1 = -z0, nz0 = x0, nz1 = x1; x0 = nx0; x1 = nx1; z0 = nz0; z1 = nz1 }
        return { ...b, x0: cx + x0, x1: cx + x1, z0: cz + z0, z1: cz + z1 }
      })
      const bx0 = Math.min(...boxes.map(b => b.x0)), bx1 = Math.max(...boxes.map(b => b.x1)), bz0 = Math.min(...boxes.map(b => b.z0)), bz1 = Math.max(...boxes.map(b => b.z1))
      // on the surface (EDGE_IN inside it, sampled round the grown footprint: no overhang over an edge or an opening)
      const e = DRESS.EDGE_IN, xs = [bx0 - e, (bx0 + bx1) / 2, bx1 + e], zs = [bz0 - e, (bz0 + bz1) / 2, bz1 + e]
      if (!xs.every(x => zs.every(z => onSurface(x, z)))) continue
      if (kept(bx0, bx1, bz0, bz1)) continue
      const g = DRESS.GAP
      if (standing.some(p => bx0 - g < p.x1 && bx1 + g > p.x0 && bz0 - g < p.z1 && bz1 + g > p.z0)) continue
      for (const b of boxes) out.push({ kind: b.kind as CruciblePartKind, chamber: -1, level, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: b.y0, y1: b.y1 })
      standing.push({ x0: bx0, x1: bx1, z0: bz0, z1: bz1 })
      clusters.push({ set, zone, level, x: cx, z: cz, x0: bx0, x1: bx1, z0: bz0, z1: bz1, parts: boxes.length })
    }
  }
  return { parts: out, clusters }
}

/** &cdress=0 = the s9 bare graybox (the perf A/B and a before shot); anything else = dressed */
export const crucibleDressFromUrl = (search: string) => new URLSearchParams(search).get('cdress') !== '0'
