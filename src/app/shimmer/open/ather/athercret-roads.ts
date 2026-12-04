// BETA M395 s2 (Alex 12-04 LOCKED, East band first): THE PATH NETWORK v2, behind ?athercret=1 (default off = today byte for byte).
// docs/plans/m395-whole-map-plan.md §2c tier 1. Canon (Magii 9a8f344): the roads are THE PATH NETWORK, built by the Moglin cities
// (athercret); one way = a path; old unpaved ways = trails.
//  1. LINKS: every place (each settlement, Greg's stone, Lingston) gets at least two main links. The new ones are baked by
//     scripts/bake-athercret-links.mts (same A* + height profile as the season network) into athercret-links-s2.json and
//     merged into the season network only with the flag.
//  2. ROADS: where a main path runs over PAVED cells (athercret-s1.json) it becomes a 20 m athercret AVENUE: a grey ribbon with a
//     raised kerb each side, on a flatter grade (the sculpt lays the ground level across its whole width). In the nature pockets
//     (settlements, the Glade, Lingston: never paved) it stays a trail-width path. Outside the East band nothing is paved yet,
//     so every other path is today's path.
// ★ PURE apart from `loadAthercretNetwork` (fetch).
import type { Network, Path } from './network'
import { pavedAt, loadAthercret, type AthercretGrid } from './athercret'

/** the baked new links (plan §2c: Tansybrake-Greg, Elderdelve-Bryonydell; Betonydelve-Rushwarth has NO way over the ground (A* to a
 *  2.4 km window: water/cliffs between), so Betonydelve stays a dead end (DEAD_ENDS); the 4th dash,
 *  Lingston-Brambledelve, already runs: Lingston sits on Brambledelve's three roads since M383, which leaves Brambledelve itself ONE
 *  link (to Lingston), so it gets Brambledelve-Plantainbank, the nearest place its own new way reaches) */
export const LINKS_V2: readonly (readonly [string, string])[] = [['s1-0', 'greg'], ['s1-5', 's1-10'], ['s1-3', 's1-9']]
/** ★ the ONE place below two links, and why (expires when the ground changes: the test re-routes nothing, so re-run the bake's
 *  probe if the tiles move): Betonydelve sits at the end of a peninsula. A* finds no way to Rushwarth, Plantainbrake, Fernbrake or
 *  Sloemead (2.4 km window), and its only route to Cressdelve runs 219 of 231 points on top of the path already there (a second
 *  link drawn on the first). One way over the ground = one link; a bridge/ferry is a canon + map call (Alex/Magii). */
export const DEAD_ENDS: readonly string[] = ['s1-1']
export const LINKS_URL = '/open/wilds/athercret-links-s2.json'
/** a road's half width and its kerb: width, rise above the road surface. ★ Alex 12-04: 8 m is too small for a city: main roads
 *  in paved cells are WIDE AVENUES, 20 m (ROAD_HW 10; tune here) */
export const ROAD_HW = 10, KERB_W = 0.6, KERB_H = 0.18
/** the sculpt's half width for a road: the road + its kerbs, laid level */
export const ROAD_SCULPT_HW = ROAD_HW + KERB_W
/** paving is read along a path every ROAD_STEP metres; a paved run shorter than ROAD_MIN_PTS samples stays a path */
export const ROAD_STEP = 8, ROAD_MIN_PTS = 3
/** a road's grade is smoothed over +-ROAD_SMOOTH samples (+-48 m), its two ends pinned to the paths it meets */
export const ROAD_SMOOTH = 6
/** road surface + kerb colours (athercret grey: athercret.ts ATHERCRET_RGB family; the kerb a lighter cut stone) */
export const ROAD_COLOUR = '#6f6f6a', ROAD_EDGE_COLOUR = '#5e5e59', KERB_COLOUR = '#a5a49c'
/** a place counts as ON a path that passes within this of it (Lingston's square sits on three) */
export const PLACE_ON_PATH_M = 40

/** the baked links file -> its paths (null = missing / bad) */
export function parseLinks(j: unknown): Path[] | null {
  const p = (j as { paths?: unknown } | null)?.paths
  if (!Array.isArray(p)) return null
  return p.filter((q): q is Path => !!q && typeof q.a === 'string' && typeof q.b === 'string' && Array.isArray(q.pts) && q.pts.length >= 2)
}
/** the season network with the new links (paths already there by the same two ends are not doubled) */
export function withLinks(n: Network, links: readonly Path[]): Network {
  const have = new Set(n.paths.flatMap(p => [`${p.a}|${p.b}`, `${p.b}|${p.a}`]))
  const add = links.filter(p => !have.has(`${p.a}|${p.b}`))
  return add.length ? { ...n, paths: [...n.paths, ...add] } : n
}

/** a path resampled every `step` metres (heights interpolated; the ends kept exactly) */
export function resample(pts: Path['pts'], step = ROAD_STEP): [number, number, number][] {
  const out: [number, number, number][] = []
  for (let k = 1; k < pts.length; k++) {
    const [ax, az, ay = 0] = pts[k - 1], [bx, bz, by = 0] = pts[k], m = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step))
    for (let s = 0; s < m; s++) out.push([ax + ((bx - ax) * s) / m, az + ((bz - az) * s) / m, ay + ((by - ay) * s) / m])
  }
  const [lx, lz, ly = 0] = pts[pts.length - 1]; out.push([lx, lz, ly])
  return out
}
/** a road's heights eased along it (moving mean over +-ROAD_SMOOTH samples), its two ends pinned to where it meets the paths */
export function easeGrade(pts: [number, number, number][], w = ROAD_SMOOTH): [number, number, number][] {
  if (pts.length < 3) return pts
  return pts.map((q, i) => {
    if (i === 0 || i === pts.length - 1) return q
    const r = Math.min(w, i, pts.length - 1 - i)   // narrows to the pinned ends, so the grade meets them smoothly
    let s = 0; for (let k = i - r; k <= i + r; k++) s += pts[k][2]
    return [q[0], q[1], Math.round((s / (2 * r + 1)) * 100) / 100]
  })
}

/** Each path split where it crosses paving: `roads` = the paved runs (20 m, `hw` = ROAD_SCULPT_HW, eased grade), `trails` = the rest
 *  (a path that never meets paving is returned AS IT IS, the same object). The pieces share their boundary point. */
export function splitRoads(paths: readonly Path[], paved: (x: number, z: number) => boolean): { trails: Path[]; roads: Path[] } {
  const trails: Path[] = [], roads: Path[] = []
  for (const p of paths) {
    const R = resample(p.pts), on = R.map(([x, z]) => paved(x, z))
    // runs of paved samples long enough to be a road
    const runs: [number, number][] = []
    for (let i = 0; i < R.length;) {
      if (!on[i]) { i++; continue }
      let j = i; while (j + 1 < R.length && on[j + 1]) j++
      if (j - i + 1 >= ROAD_MIN_PTS) runs.push([i, j])
      i = j + 1
    }
    if (!runs.length) { trails.push(p); continue }
    let at = 0
    for (const [i, j] of runs) {
      if (i > at) trails.push({ a: p.a, b: p.b, pts: R.slice(at, i + 1) })
      roads.push({ a: p.a, b: p.b, pts: easeGrade(R.slice(i, j + 1)), hw: ROAD_SCULPT_HW })
      at = j
    }
    if (at < R.length - 1) trails.push({ a: p.a, b: p.b, pts: R.slice(at) })
  }
  return { trails, roads }
}

/** what the page builds with the flag: `net` = the season network + the new links (every system that reads the network: tents,
 *  voids, lost grounds, settlement spots); `field` = trails + roads (the sculpt and the tree clearing read it: a road clears and
 *  levels its whole width); `trails` + `roads` = what is drawn */
export interface AthercretNetwork { net: Network; field: Network; trails: Network; roads: Path[] }
export function athercretNetwork(n: Network, links: readonly Path[], g: AthercretGrid | null): AthercretNetwork {
  const net = withLinks(n, links)
  const { trails, roads } = g ? splitRoads(net.paths, (x, z) => pavedAt(g, x, z)) : { trails: net.paths, roads: [] as Path[] }
  return { net, field: { ...net, paths: [...trails, ...roads] }, trails: { ...net, paths: trails }, roads }
}
/** browser: the paving + the baked links, then athercretNetwork. Any failure = the network unchanged (no roads). */
export async function loadAthercretNetwork(n: Network): Promise<AthercretNetwork> {
  const [g, links] = await Promise.all([loadAthercret(true), fetch(LINKS_URL).then(r => (r.ok ? r.json() : null)).then(parseLinks).catch(() => null)])
  return athercretNetwork(n, links ?? [], g)
}

// ── THE PLACE GRAPH (the s2 graph test): which places each path joins, a place lying ON a path splitting it ────────────────────
export interface Place { id: string; x: number; z: number }
/** the links between places: a path joins its two ends, and a place it passes within PLACE_ON_PATH_M of (not an end) splits it
 *  (Lingston's square sits on Brambledelve's three roads) */
export function placeGraph(paths: readonly Path[], places: readonly Place[]): Map<string, Set<string>> {
  const G = new Map(places.map(p => [p.id, new Set<string>()]))
  const link = (a: string, b: string) => { if (a === b || !G.has(a) || !G.has(b)) return; G.get(a)!.add(b); G.get(b)!.add(a) }
  for (const p of paths) {
    // the places along the path, in order: its ends + every other place it passes
    const along: { id: string; k: number }[] = [{ id: p.a, k: -1 }]
    for (const pl of places) {
      if (pl.id === p.a || pl.id === p.b) continue
      let best = Infinity, bk = 0
      p.pts.forEach(([x, z], k) => { const d = Math.hypot(x - pl.x, z - pl.z); if (d < best) { best = d; bk = k } })
      if (best <= PLACE_ON_PATH_M) along.push({ id: pl.id, k: bk })
    }
    along.push({ id: p.b, k: p.pts.length })
    along.sort((u, v) => u.k - v.k)
    for (let i = 1; i < along.length; i++) link(along[i - 1].id, along[i].id)
  }
  return G
}
/** every place reachable from the first */
export function graphConnected(G: Map<string, Set<string>>): boolean {
  const ids = [...G.keys()]; if (!ids.length) return true
  const seen = new Set([ids[0]]), q = [ids[0]]
  while (q.length) for (const n of G.get(q.pop()!)!) if (!seen.has(n)) { seen.add(n); q.push(n) }
  return seen.size === ids.length
}

// ── THE KERBS: a raised strip each side of a road line, in the line's coords, draped on `y` (the ground) ──────────────────────
/** non-indexed triangles (xyz): per side the inner face (road surface up to the kerb top), the top, the outer face back down */
export function kerbTriangles(L: readonly [number, number][], y: (x: number, z: number) => number, hw = ROAD_HW, kw = KERB_W, kh = KERB_H, lift = 0.12): number[] {
  const out: number[] = []
  if (L.length < 2) return out
  const nrm = L.map((_, k) => {
    const [px, pz] = L[Math.max(0, k - 1)], [nx, nz] = L[Math.min(L.length - 1, k + 1)]
    const tx = nx - px, tz = nz - pz, l = Math.hypot(tx, tz) || 1
    return [-tz / l, tx / l] as const
  })
  for (const s of [1, -1]) {
    // per point: inner foot, inner top, outer top, outer foot
    const ring = L.map(([x, z], k) => {
      const [nx, nz] = nrm[k], ix = x + nx * hw * s, iz = z + nz * hw * s, ox = x + nx * (hw + kw) * s, oz = z + nz * (hw + kw) * s
      const yi = y(ix, iz) + lift, yo = y(ox, oz) + lift
      return [[ix, yi, iz], [ix, yi + kh, iz], [ox, yo + kh, oz], [ox, yo - 0.05, oz]] as const
    })
    for (let k = 1; k < ring.length; k++) for (let f = 0; f < 3; f++) {
      const a = ring[k - 1][f], b = ring[k - 1][f + 1], c = ring[k][f], d = ring[k][f + 1]
      out.push(...a, ...c, ...b, ...b, ...c, ...d)
    }
  }
  return out
}
