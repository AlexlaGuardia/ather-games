// ── SETTLEMENT GATES (BETA M399 s2, Alex 12-03) ─────────────────────────────────────────────────────────────────────────────
// "Greg's portal no longer goes to his first waypoint: it links to the GATE OF BRIGHTSTEAD. EVERY settlement gets a GATE that
// OPENS ONCE CLEARED (the settlement's travel point)."
//   · Brightstead's gate is where Greg's road comes in: the fold map's old "Gregory's waymark" stop now sets the keeper down there.
//     It is always open (Greg sends the keeper there).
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

/** Brightstead's middle on the v2 Wilds (page.tsx BRIGHTSTEAD_V2, the network's `brightstead` path end) */
export const BRIGHTSTEAD_AT = { x: 450, z: -950 }
export const BRIGHTSTEAD_GATE_ID = 'brightstead'
/** how far out from the middle a gate stands along its road (m): Brightstead's champion rings reach 140 m, a settlement's pads ~25 m */
export const BRIGHTSTEAD_GATE_R = 170, GATE_R = 48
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

/** Brightstead's gate: on Greg's road, BRIGHTSTEAD_GATE_R out. Always open. null = the network has no Greg road to it. */
export function brightsteadGate(net: Network): Gate | null {
  const pts = roadOut(net, 'brightstead', 'greg'); if (!pts) return null
  const a = along(pts, BRIGHTSTEAD_AT.x, BRIGHTSTEAD_AT.z, BRIGHTSTEAD_GATE_R)
  return a && { id: BRIGHTSTEAD_GATE_ID, ...a, open: true, city: true }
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
