// ── SETTLEMENT GATES (BETA M399 s2, Alex 12-03) ─────────────────────────────────────────────────────────────────────────────
// "Greg's portal no longer goes to his first waypoint: it links to the GATE OF BRIGHTSTEAD. EVERY settlement gets a GATE that
// OPENS ONCE CLEARED (the settlement's travel point)."
//   · Brightstead's gate: the fold map's old "Gregory's waymark" stop now sets the keeper down there. It is always open (Greg sends
//     the keeper there). M399 s5 (Alex 12-06): it stands in the CITY CENTRE, on the plaza (BRIGHTSTEAD_GATE_AT), for the spine too.
//   · M438 s1 (Alex 12-05: "this is Brightstead"): Brightstead MOVED INTO HIS PAINTED CITY (World Builder Paths paint, ather2
//     v0002 gpaint). Its middle = the plaza (the big square where the painted city's two diagonal avenues cross), its footprint =
//     the smallest ring round every painted lot, and its gate (until M399 s5) = where Greg's road (which his paint traces) leaves
//     that ring, on the way to the network's old crossroads (450, -950: the road hub the network bake still calls 'brightstead').
//   · Each season settlement of the v2 Wilds (network-s1.json, ids s1-N) has a gate on the first road out of it. It is SHUT until
//     the settlement is CLEARED. Shut = no travel, the map shows it greyed. Open = a stop on the fold map.
//   · s3 (Alex 12-05, Magii d722cca): CLEARED = the settlement's HOLLOWS are cleared (it replaced s2's "infection saved": most
//     places are never infected, and infections are owner-only). The settlement's Hollows = the Wilds ZONE its middle stands in
//     (the fused node: one champion + its Hollows; the zone id the spread ledger keeps). That zone going clean in the keeper's
//     spread ledger (its champion down: spread.ts clearAt) adds the settlement id to the keeper's own CLEARED list
//     (settlement-gates-save.ts, per keeper, every keeper). The list only grows: a gate once opened stays open.
// Where a gate stands is build (Jin's), not canon: the road in, GATE_R out from the middle. No words in here (labels: panels.tsx).
// ★ PURE.
import type { Network, Settlement } from './network'

/** M438 s1: Brightstead's middle on the v2 Wilds = the PLAZA of Alex's painted city (its biggest central square, where the two
 *  diagonal avenues cross). The region label stands here; the act 5 tower on the next big square (BRIGHTSTEAD_TOWER_AT). */
export const BRIGHTSTEAD_AT = { x: -425, z: -7 }
/** M438 s1: the painted city's FOOTPRINT: the smallest ring round all its painted lots (measured off ather2 v0002 gpaint; the
 *  builder's Brightstead mark, settlement-gates.test re-measures it). Not centred on the plaza: the city runs further north-west. */
export const BRIGHTSTEAD_RING = { x: -655, z: -150, r: 1100 }
/** the network's old 'brightstead' road hub (the five baked roads meet there; Alex's paint runs from it into the city) */
export const BRIGHTSTEAD_CROSS = { x: 450, z: -950 }
export const BRIGHTSTEAD_GATE_ID = 'brightstead'
/** M399 s5 (Alex 12-06: Brightstead's gate goes to the CITY CENTRE): GATE_R out from the plaza middle toward the tower's square, on
 *  the plaza's painted square (painted 75 m round the middle). Not ON the middle: a Wilds node (first-wilds:0,2) stands 26 m from it
 *  (= nodes.ts WAKE_R), so a keeper set down there would wake its champion; this spot is 64 m from it (settlement-gates.test). */
export const BRIGHTSTEAD_GATE_AT = { x: -434, z: -54 }
/** M438 s1: the act 5 tower stands centred on the painted city's BIGGEST square (north of the plaza, on the north-west diagonal).
 *  Not on the plaza: a Wilds node sits 26 m from the plaza (= nodes.ts WAKE_R), so a keeper on the roof would wake that node's
 *  champion and the roof's own boss could never rise (solo: one champion at a time). This square is 99 m from any node. */
export const BRIGHTSTEAD_TOWER_AT = { x: -512, z: -445 }
/** the tower's footprint (m, the page's CHAMP_SIZE) and its corner */
export const CHAMP_TOWER_SIZE = 52
export const champTowerSite = (): { x: number; z: number } => ({ x: BRIGHTSTEAD_TOWER_AT.x - CHAMP_TOWER_SIZE / 2, z: BRIGHTSTEAD_TOWER_AT.z - CHAMP_TOWER_SIZE / 2 })
/** BETA M396 s5 (Alex 12-08: "tower in Brightstead?" YES): ONE graybox tower on the plaza / gate side, built by the M360 generator
 *  from a fixed seed (52 x 44 m, 7 floors), for every keeper behind ?btower=1 (not the act 5 champion's tower: no survivors, no roof zone). Its corner
 *  is the nearest spot to the gate where the whole footprint (+3 m) is off Alex's painted paths: the plaza and its avenues are painted
 *  solid for ~100 m round the gate, so it stands in the unpainted wedge north-east of the gate, between the avenues (102 m off the
 *  gate). No road, node, district champion or settlement under it (settlement-gates.test re-measures all of it). Build, not canon. */
export const BRIGHTSTEAD_PLAZA_TOWER = { seed: 'bs-plaza', x0: -366, z0: -174, w: 52, d: 44 } as const
/** the plaza tower's middle and the ring the ?city=1 lots keep clear of it (half its diagonal + 8 m) */
export const plazaTowerClear = (): { x: number; z: number; r: number } => {
  const t = BRIGHTSTEAD_PLAZA_TOWER
  return { x: t.x0 + t.w / 2, z: t.z0 + t.d / 2, r: Math.hypot(t.w, t.d) / 2 + 8 }
}
/** ?btower=1 stands the plaza tower. Off by default: prod edesk read it at +0.63 / +0.66 ms at the gate landing (25k tris, 1 call;
 *  receiving the shadow only near it changed nothing), over the brief's +0.5 ms bar for default-on (M396 s5) */
export const plazaTowerFromUrl = (search: string): boolean => new URLSearchParams(search).get('btower') === '1'
/** how far out from a settlement's middle its gate stands along its road (m): a settlement's pads ~25 m */
export const GATE_R = 48
/** the keeper is set down this far outside the gate, on the road, facing it */
export const GATE_OUT = 6

export interface Gate { id: string; x: number; z: number; /** the way OUT of the place (unit vector, gate -> road) */ ox: number; oz: number; open: boolean; city?: true }

type Pt = readonly number[]
/** Along `pts` (starting at the place's middle) the first point GATE_R or more from the middle, and the way out there. */
function along(pts: readonly Pt[], cx: number, cz: number, r: number): { x: number; z: number; ox: number; oz: number } | null {
  for (let k = 1; k < pts.length; k++) {
    const [x, z] = pts[k]
    const d = Math.hypot(x - cx, z - cz)
    if (d < r) continue
    const [px, pz] = pts[k - 1], dp = Math.hypot(px - cx, pz - cz)
    const t = d === dp ? 1 : Math.min(1, Math.max(0, (r - dp) / (d - dp)))   // exactly r out, between the two points
    const gx = px + (x - px) * t, gz = pz + (z - pz) * t, ol = Math.hypot(gx - cx, gz - cz) || 1
    return { x: gx, z: gz, ox: (gx - cx) / ol, oz: (gz - cz) / ol }
  }
  return null
}

/** The road out of place `id` (its points from the place outward), first in the network's own order; `prefer` = that end first. */
function roadOut(net: Network, id: string, prefer?: string): Pt[] | null {
  const ps = net.paths.filter(p => p.a === id || p.b === id)
  const p = (prefer && ps.find(q => q.a === prefer || q.b === prefer)) || ps[0]
  if (!p) return null
  const pts = p.pts as unknown as Pt[]
  return p.a === id ? pts : [...pts].reverse()
}

/** cleared = the id is in the keeper's cleared list. No list = nothing cleared. */
export const isCleared = (id: string, cleared: readonly string[] | null): boolean => !!cleared && cleared.includes(id)

/** The keeper's cleared list after the spread ledger `clean`: every gated settlement whose zone (`zoneAt` its middle) is clean is
 *  added; nothing is ever taken out. Returns `prev` itself when nothing was added (no save, no re-render). */
export function withCleared(net: Network, prev: readonly string[], zoneAt: (x: number, z: number) => string | null | undefined, clean: readonly string[]): readonly string[] {
  const c = new Set(clean), add: string[] = []
  for (const s of net.settlements) if (hasGate(s) && !prev.includes(s.id)) { const z = zoneAt(s.x, s.z); if (z && c.has(z)) add.push(s.id) }
  return add.length ? [...prev, ...add].sort() : prev
}

/** Brightstead's gate. M438 s1 had it on Greg's road where the road leaves the city's ring (305, -686); M399 s5 (Alex 12-06, "use the
 *  gate at the center of the city for the spine") moved it to the CITY CENTRE: on the plaza, at BRIGHTSTEAD_GATE_AT. Its "way out"
 *  points to the plaza middle: travel sets the keeper down on the plaza, facing the gate (and the tower's square beyond it). Always
 *  open. null = the network does not reach Brightstead (no Greg-to-'brightstead' road: the old Wilds). */
export function brightsteadGate(net: Network): Gate | null {
  if (!net.paths.some(q => (q.a === 'greg' && q.b === 'brightstead') || (q.a === 'brightstead' && q.b === 'greg'))) return null
  const { x, z } = BRIGHTSTEAD_GATE_AT, l = Math.hypot(BRIGHTSTEAD_AT.x - x, BRIGHTSTEAD_AT.z - z) || 1
  return { id: BRIGHTSTEAD_GATE_ID, x, z, ox: (BRIGHTSTEAD_AT.x - x) / l, oz: (BRIGHTSTEAD_AT.z - z) / l, open: true, city: true }
}

/** a season settlement's gate (generated ids only: never Greg's stone, the Glade, a camp) */
export const hasGate = (s: Settlement): boolean => /^s\d+-\d+$/.test(s.id)
export function settlementGate(net: Network, s: Settlement, cleared: readonly string[] | null): Gate | null {
  const pts = roadOut(net, s.id); if (!pts) return null
  const a = along(pts, s.x, s.z, GATE_R)
  return a && { id: s.id, ...a, open: isCleared(s.id, cleared) }
}

/** Every gate on the map: Brightstead's first, then each settlement's in the network's order. */
export function allGates(net: Network, cleared: readonly string[] | null): Gate[] {
  const out: Gate[] = []
  const b = brightsteadGate(net); if (b) out.push(b)
  for (const s of net.settlements) if (hasGate(s)) { const g = settlementGate(net, s, cleared); if (g) out.push(g) }
  return out
}

/** Where travel to an OPEN gate sets the keeper down: GATE_OUT outside it on the road, facing it (the page's yaw convention:
 *  yaw = the bearing from the thing faced to the keeper, as waymarks.ts besideStone). A shut gate = null (refused). */
export function gateArrival(g: Gate): { x: number; z: number; yaw: number } | null {
  if (!g.open) return null
  const x = g.x + g.ox * GATE_OUT, z = g.z + g.oz * GATE_OUT
  return { x, z, yaw: Math.atan2(x - g.x, z - g.z) }
}
