// ── BETA M445 s3: DISTRICTS IN THE WORLD BUILDER (Alex 12-05: district lines "lane proposes, I adjust") ─────────────────────────
// The proposal is BAKED in districts.ts (BRIGHTSTEAD_CITY: each district = the Voronoi cells of its SEEDS inside the ring, plus a
// champion spot). Alex's hand edits are an OWNER LAYER, the optional `districts` list of the ather2 World Builder layer
// (world/builder.ts: draft -> Publish -> world/ather2-edits.json), applied ON TOP of the bake by (city, key): moving a seed moves the
// district's lines, moving the champion moves its node site. A re-proposal keeps them (an edit whose city/key is gone is ignored; a
// seeds list whose length no longer matches the bake is ignored, so a stale edit can never reshape a district it was not made for).
// Ids stay the bake's (d:<city>:<key>), so a moved line never changes a save: only WHICH ground a district owns.
// ★ PURE (no fetch, no React, no storage): district-edits.test.ts drives it; builder.ts (server-imported) cleans with it.
import type { City, District, Pt } from './districts'

/** one district's hand edit (absent fields keep the bake's value) */
export interface DistrictEdit { city: string; key: string; seeds?: [number, number][]; champ?: Pt }
export type DistrictEdits = DistrictEdit[]
/** junk cap (8 districts a city today; room for every region's city) */
export const DISTRICT_EDITS_MAX = 96
const SEEDS_MAX = 12
const ID = /^[A-Za-z0-9 _'-]{1,40}$/
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6
const pt = (v: unknown): Pt | null => { const o = v as { x?: unknown; z?: unknown } | null; return o && num(o.x) && num(o.z) ? { x: Math.round(o.x), z: Math.round(o.z) } : null }

/** junk-proof: reads `j.districts`; anything malformed is dropped; one edit per (city, key), the last wins */
export function cleanDistrictEdits(j: unknown): DistrictEdits {
  const raw = (j as { districts?: unknown } | null)?.districts
  if (!Array.isArray(raw)) return []
  const by = new Map<string, DistrictEdit>()
  for (const r of raw.slice(0, DISTRICT_EDITS_MAX * 2)) {
    const o = r as { city?: unknown; key?: unknown; seeds?: unknown; champ?: unknown } | null
    if (!o || typeof o.city !== 'string' || typeof o.key !== 'string' || !ID.test(o.city) || !ID.test(o.key)) continue
    const e: DistrictEdit = { city: o.city, key: o.key }
    if (Array.isArray(o.seeds) && o.seeds.length && o.seeds.length <= SEEDS_MAX && o.seeds.every(s => Array.isArray(s) && s.length === 2 && num(s[0]) && num(s[1])))
      e.seeds = (o.seeds as [number, number][]).map(([x, z]) => [Math.round(x), Math.round(z)])
    const c = pt(o.champ); if (c) e.champ = c
    if (!e.seeds && !e.champ) continue
    by.set(`${e.city}|${e.key}`, e)
  }
  return [...by.values()].slice(0, DISTRICT_EDITS_MAX)
}
/** order-independent canonical string (builder.ts sameLayer) */
export function districtEditsCanon(e: DistrictEdits | undefined): string {
  return JSON.stringify([...(e ?? [])].sort((a, b) => (`${a.city}|${a.key}` < `${b.city}|${b.key}` ? -1 : 1)).map(d => [d.city, d.key, d.seeds ?? null, d.champ ? [d.champ.x, d.champ.z] : null]))
}

/** a point pulled back inside the ring (1 m in, so the edge never flickers between ring and wilds) */
export function inRingPt(c: City, x: number, z: number): Pt {
  const dx = x - c.ring.x, dz = z - c.ring.z, d = Math.hypot(dx, dz), r = c.ring.r - 1
  return d <= r ? { x: Math.round(x), z: Math.round(z) } : { x: Math.round(c.ring.x + (dx / d) * r), z: Math.round(c.ring.z + (dz / d) * r) }
}

/** the cities as the game plays them: the bake with the layer's edits on top. Unedited cities come back as the SAME objects. */
export function applyDistrictEdits(cities: readonly City[], edits: DistrictEdits | null | undefined): City[] {
  if (!edits?.length) return [...cities]
  return cities.map(c => {
    const mine = edits.filter(e => e.city === c.id); if (!mine.length) return c
    let hit = false
    const districts = c.districts.map((d): District => {
      const e = mine.find(q => q.key === d.key); if (!e) return d
      const seeds = e.seeds && e.seeds.length === d.seeds.length ? e.seeds.map(([x, z]) => { const p = inRingPt(c, x, z); return [p.x, p.z] as const }) : d.seeds
      const champ = e.champ ? inRingPt(c, e.champ.x, e.champ.z) : d.champ
      if (seeds === d.seeds && champ === d.champ) return d
      hit = true; return { ...d, seeds, champ }
    })
    return hit ? { ...c, districts } : c
  })
}

const patch = (edits: DistrictEdits, city: string, key: string, f: (e: DistrictEdit) => DistrictEdit): DistrictEdits => {
  const i = edits.findIndex(e => e.city === city && e.key === key)
  const e = f(i >= 0 ? edits[i] : { city, key })
  return i >= 0 ? edits.map((q, k) => (k === i ? e : q)) : [...edits, e]
}
/** the editor's handle: move seed `i` of district (city, key) to (x, z) (pulled inside the ring). `base` = the BAKED cities. */
export function moveSeed(edits: DistrictEdits, base: readonly City[], city: string, key: string, i: number, x: number, z: number): DistrictEdits {
  const c = base.find(q => q.id === city), now = applyDistrictEdits(base, edits).find(q => q.id === city), d = now?.districts.find(q => q.key === key)
  if (!c || !d || i < 0 || i >= d.seeds.length) return edits
  const p = inRingPt(c, x, z)
  return patch(edits, city, key, e => ({ ...e, seeds: d.seeds.map((s, k) => (k === i ? [p.x, p.z] : [s[0], s[1]])) as [number, number][] }))
}
/** the editor's handle: move district (city, key)'s champion spot to (x, z) (pulled inside the ring) */
export function moveChamp(edits: DistrictEdits, base: readonly City[], city: string, key: string, x: number, z: number): DistrictEdits {
  const c = base.find(q => q.id === city); if (!c?.districts.some(d => d.key === key)) return edits
  const p = inRingPt(c, x, z)
  return patch(edits, city, key, e => ({ ...e, champ: p }))
}
/** back to the proposal: drop this district's edit */
export const resetDistrict = (edits: DistrictEdits, city: string, key: string): DistrictEdits => edits.filter(e => !(e.city === city && e.key === key))

/** the district LINES, for a map: short segments where the owning district changes on a `step` m grid inside the ring (both
 *  neighbours in the ring). Cheap and exact enough to draw; the ring itself is drawn by the caller as a circle. */
export function districtEdges(c: City, step = 20): [number, number, number, number][] {
  const own = (x: number, z: number): number => {
    if (Math.hypot(x - c.ring.x, z - c.ring.z) > c.ring.r) return -1
    let best = -1, bd = Infinity
    c.districts.forEach((d, k) => { for (const [sx, sz] of d.seeds) { const e = (sx - x) ** 2 + (sz - z) ** 2; if (e < bd) { bd = e; best = k } } })
    return best
  }
  const out: [number, number, number, number][] = [], h = step / 2
  const x0 = c.ring.x - c.ring.r, z0 = c.ring.z - c.ring.r, n = Math.ceil((2 * c.ring.r) / step)
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = x0 + i * step + h, z = z0 + j * step + h, a = own(x, z); if (a < 0) continue
    const r = own(x + step, z), d = own(x, z + step)
    if (r >= 0 && r !== a) out.push([x + h, z - h, x + h, z + h])
    if (d >= 0 && d !== a) out.push([x - h, z + h, x + h, z + h])
  }
  return out
}
