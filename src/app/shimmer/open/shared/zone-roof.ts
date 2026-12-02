// ── M360 s2: THE ROOFTOP HOLLOW ZONE (Alex 12-01: the tower rooftop Hollows get their OWN zone; first in = host, the M348 rule) ───
// A tower's roof is a zone of its own in the zone book (zone-owner.ts), beside the ground's 200 m cells:
//   - its id is numeric like a ground zone's (`ROOF_GI,k`), far off any real cell, so the claim word, the zone snap's home column and
//     every book/handover path carry it unchanged (zone-fight.ts ZRow, zone-owner.ts hearClaim)
//   - a member is IN it standing on the roof (inside the footprint, feet within ROOF_ON_BELOW of the roof surface); the owner KEEPS it
//     while still on the roof's last stair (ROOF_KEEP_BELOW) and hands it over the moment they are further down or off the footprint
//     (stepOwners' handover: the best-ranked member still on the roof, or nobody)
//   - its Hollows (homed to the roof id, ROOF_HOLLOWS of today's kinds) are the roof owner's to raise and run; nobody else spawns there
//     (roofFree takes the footprint out of every ground stray spot)
//   - the fight's ground (roofTerrain): over a roof cell a Hollow stands on the roof; it may not step within ROOF_EDGE of a parapet or
//     the stair hole, so a rooftop Hollow never leaves the roof and a ground Hollow never climbs onto it
// ★ PURE (no React, no three, no socket, no clock). Node test: zone-roof.test.ts.
import type { Terrain, Hollow, HollowKind } from '../ather/combat'
import { GROUND_GEO, type Member, type ZoneGeo } from './zone-owner'

export const ROOF_GI = -9000
export const roofId = (k: number) => `${ROOF_GI},${k}`
export const isRoofId = (id: string) => id.startsWith(`${ROOF_GI},`)
/** feet this close under the roof surface (or above it) = on the roof: claims it */
export const ROOF_ON_BELOW = 1.2
/** the owner keeps the roof until this far under its surface (the top steps of the last flight) */
export const ROOF_KEEP_BELOW = 4.5
/** a rooftop Hollow keeps this far from the parapet / the stair hole */
export const ROOF_EDGE = 1.2
/** the rooftop set: today's kinds, sized off the M361 baseline (24 on screen at 1280 on the UHD 630; the ground strays round the
 *  tower are 7-11 of them, so the roof adds 8) */
export const ROOF_KINDS: readonly HollowKind[] = ['shambler', 'shambler', 'floater', 'shambler', 'pooler', 'shambler', 'floater', 'shambler']
export const ROOF_HOLLOWS = ROOF_KINDS.length
/** after the first fill a kill is replaced one at a time, this often */
export const ROOF_REFILL_S = 8
/** a rooftop Hollow its runner no longer owns the roof for, and is this far from, goes (nobody holds an empty roof) */
export const ROOF_DROP_R = 150

export interface RoofZone {
  id: string
  x0: number; z0: number; x1: number; z1: number
  y: number
  cell: number; nx: number; nz: number
  /** roof[i + j*nx]: that cell has roof */
  roof: Uint8Array
  hole: { x0: number; z0: number; x1: number; z1: number }
}
/** the roof of a generated tower (tower.ts) */
export function roofOf(t: { x0: number; z0: number; w: number; d: number; nx: number; nz: number; roofY: number; slab: Uint8Array[] }, hole: RoofZone['hole'], k = 0): RoofZone {
  return { id: roofId(k), x0: t.x0, z0: t.z0, x1: t.x0 + t.w, z1: t.z0 + t.d, y: t.roofY, cell: t.w / t.nx, nx: t.nx, nz: t.nz, roof: t.slab[t.slab.length - 1], hole }
}

export const inSquare = (r: RoofZone, x: number, z: number, pad = 0) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad
/** is there roof over this spot (no pad) */
export function roofCell(r: RoofZone, x: number, z: number): boolean {
  if (!inSquare(r, x, z)) return false
  const i = Math.min(r.nx - 1, Math.floor((x - r.x0) / r.cell)), j = Math.min(r.nz - 1, Math.floor((z - r.z0) / r.cell))
  return !!r.roof[i + j * r.nx]
}
/** may a rooftop Hollow stand here: roof under all four corners of a ROOF_EDGE box, clear of the outer parapet and the hole */
export function roofWalk(r: RoofZone, x: number, z: number): boolean {
  const e = ROOF_EDGE
  if (!inSquare(r, x, z, -e)) return false
  const h = r.hole
  if (x > h.x0 - e && x < h.x1 + e && z > h.z0 - e && z < h.z1 + e) return false
  return roofCell(r, x - e, z - e) && roofCell(r, x + e, z - e) && roofCell(r, x - e, z + e) && roofCell(r, x + e, z + e)
}
/** the roof a member's feet are ON (null = none) */
export const roofUnder = (roofs: readonly RoofZone[], x: number, y: number | undefined, z: number): RoofZone | null =>
  y === undefined || !Number.isFinite(y) ? null : roofs.find(r => roofCell(r, x, z) && y >= r.y - ROOF_ON_BELOW && y < r.y + 8) ?? null

/** the zone book's geometry with the roofs in it (no roofs = the ground's, exactly) */
export function roofGeo(roofs: readonly RoofZone[]): ZoneGeo {
  if (!roofs.length) return GROUND_GEO
  return {
    zoneOf: (m: Member) => roofUnder(roofs, m.x, m.y, m.z)?.id ?? GROUND_GEO.zoneOf(m),
    outside: (m: Member, zone: string) => {
      if (!isRoofId(zone)) return GROUND_GEO.outside(m, zone)
      const r = roofs.find(q => q.id === zone)
      return r && m.y !== undefined && inSquare(r, m.x, m.z, 1) && m.y >= r.y - ROOF_KEEP_BELOW && m.y < r.y + 8 ? 0 : Infinity
    },
  }
}

/** the fight's ground with the roofs: on a roof cell, the roof; a Hollow may stand on the footprint only where roofWalk says */
export function roofTerrain(T: Terrain, roofs: readonly RoofZone[]): Terrain {
  if (!roofs.length) return T
  return {
    ...T,
    heightAt: (x, z) => { for (const r of roofs) if (roofCell(r, x, z)) return r.y; return T.heightAt(x, z) },
    walkable: (x, z) => { for (const r of roofs) if (inSquare(r, x, z, 0.5)) return roofWalk(r, x, z); return T.walkable(x, z) },
  }
}
/** a ground stray spot test with the footprints taken out (wraps the page's `infested`) */
export const roofFree = (roofs: readonly RoofZone[], base?: (x: number, z: number) => boolean) =>
  !roofs.length ? base : (x: number, z: number) => !roofs.some(r => inSquare(r, x, z, 2)) && (!base || base(x, z))

type RH = Hollow & { home?: string; by?: string }
/** the rooftop Hollows I run on this roof */
export const roofMine = (hs: readonly Hollow[], r: RoofZone) => (hs as RH[]).filter(h => h.home === r.id && h.by === undefined && h.hp > 0)
/** every rooftop Hollow on this page, whoever runs it (a set being handed to me is still its old runner's for a frame or two) */
export const roofAll = (hs: readonly Hollow[], r: RoofZone) => (hs as RH[]).filter(h => h.home === r.id && h.hp > 0)

export interface RoofFill { filled: Set<string>; at: Map<string, number> }
export const newRoofFill = (): RoofFill => ({ filled: new Set(), at: new Map() })
/** The roof owner's top-up: the whole set the first time this client holds the roof, then one per ROOF_REFILL_S. `spawn` makes a
 *  Hollow at a spot (combat.ts spawnHollow); each is homed to the roof. Returns how many rose. */
export function topUpRoof(f: RoofFill, r: RoofZone, hs: readonly Hollow[], now: number, rnd: () => number, spawn: (x: number, z: number, kind: HollowKind) => Hollow): number {
  // ★ counted over EVERY runner: the new holder's book flips before the old holder's set arrives by hand (prod 12-02: B raised a
  // second set of 8 beside the 8 handed to it)
  const have = roofAll(hs, r).length
  if (have >= ROOF_HOLLOWS) return 0
  const first = !f.filled.has(r.id)
  if (!first && now - (f.at.get(r.id) ?? -Infinity) < ROOF_REFILL_S) return 0
  const want = first ? ROOF_HOLLOWS - have : 1
  let made = 0
  for (let tries = 0; made < want && tries < want * 12; tries++) {
    const x = r.x0 + rnd() * (r.x1 - r.x0), z = r.z0 + rnd() * (r.z1 - r.z0)
    if (!roofWalk(r, x, z)) continue
    const h = spawn(x, z, ROOF_KINDS[(have + made) % ROOF_KINDS.length]) as RH
    h.home = r.id; h.wx = x; h.wz = z
    made++
  }
  f.filled.add(r.id); f.at.set(r.id, now)
  return made
}
/** the rooftop Hollows I run but no longer hold the roof for, far off: gone (an empty roof is nobody's) */
export function dropFarRoof(hs: Hollow[], r: RoofZone, holding: boolean, at: { x: number; z: number }): Hollow[] {
  if (holding) return hs
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2
  return Math.hypot(at.x - cx, at.z - cz) < ROOF_DROP_R ? hs : (hs as RH[]).filter(h => !(h.home === r.id && h.by === undefined))
}
/** run `fn` (populate) with the rooftop Hollows set aside: they never count toward the ground's strays, nor fall to its cull */
export function withoutRoof(c: { hollows: Hollow[] }, fn: () => void) {
  const all = c.hollows as RH[], roof = all.filter(h => h.home !== undefined && isRoofId(h.home))
  if (!roof.length) return fn()
  c.hollows = all.filter(h => !(h.home !== undefined && isRoofId(h.home)))
  try { fn() } finally { c.hollows = [...c.hollows, ...roof] }
}
