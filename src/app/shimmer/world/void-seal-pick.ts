// M446 s43: FOR THE TESTS + builder-void-check: a set of paint strokes that SEALS one zone region off on foot, over a given void
// layer (the owner's real draft included). Each open stretch of a region's border (both sides walkable, weight < FALL_W) gets a
// stroke; the region with the fewest strokes whose paint the guard refuses wins. A neck alone no longer does it on v2: the owner's
// erase cells open borders the generated crossings never listed (12-11: region 6 'caverns' had a 320 m open seam at x 4304).
// PURE. Not used by the game or the route.
import { makeVoids, FALL_W, type IndexLike } from '../open/ather/wilds-voids'
import { paintVoids, onFootRegions, type VoidEdits } from '../open/ather/void-edits'
import type { Network } from '../open/ather/network'
import { voidGuard, guardStart, type GuardMap } from './void-guard'

export interface SealPick { region: number; zone: string; strokes: [number, number][]; r: number; voids: VoidEdits; why: string }

/** apply strokes (paint, radius r) over `base` the way the editor's brush merges them */
export function paintStrokes(base: VoidEdits | undefined, strokes: [number, number][], r: number): VoidEdits {
  let v: VoidEdits = { ...(base ?? {}) }
  for (const [x, z] of strokes) v = { ...v, ...paintVoids(v, x, z, r, 1) }
  return v
}

export function pickSeal(index: IndexLike, net: Network | null, base: VoidEdits | undefined, map: GuardMap, maxStrokes = 40, r = 24): SealPick | null {
  const V = makeVoids(index, net, [], base ?? {}), s = guardStart(index, map), { step, ox, oz, size } = s.walk
  const wall = (x: number, z: number) => V.weight(x, z) >= FALL_W
  const home = V.regionAt(s.x, s.z), reach = onFootRegions(V, s.x, s.z, wall, s.walk)
  const gaps = new Map<number, [number, number][]>()
  for (let z = oz; z < oz + size; z += step) for (let x = ox; x < ox + size; x += step) {
    const g = V.regionAt(x, z); if (g < 0 || g === home || !reach.has(g) || wall(x, z)) continue
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step], [step, step], [-step, -step], [step, -step], [-step, step]]) {
      const q = V.regionAt(x + dx, z + dz); if (q < 0 || q === g || wall(x + dx, z + dz)) continue
      const l = gaps.get(g) ?? []; l.push([x, z]); gaps.set(g, l); break
    }
  }
  const spacing = r * 2 / 3
  const plans = [...gaps].map(([g, pts]) => {
    const strokes: [number, number][] = []
    for (const p of pts) if (!strokes.some(t => Math.hypot(t[0] - p[0], t[1] - p[1]) < spacing)) strokes.push(p)
    return { g, strokes }
  }).filter(p => p.strokes.length <= maxStrokes).sort((a, b) => a.strokes.length - b.strokes.length || a.g - b.g)
  for (const p of plans) {
    const voids = paintStrokes(base, p.strokes, r), why = voidGuard(index, net, voids, map)
    if (why) return { region: p.g, zone: V.regions[p.g].zone, strokes: p.strokes, r, voids, why }
  }
  return null
}
