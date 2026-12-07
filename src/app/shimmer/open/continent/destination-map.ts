// ── M108: THE DESTINATION MAP (build name "space maps"), the gate Franky opens. Pure data, no React. ──────────────────
// Canon: athernyx game/ather-rework-2026-11.md § 7⅞ + CANON_GAPS › "Repairing Kael's ship" ([RULED-AFK] b44556e, a2a7784).
// Alex 11-23: "the ship is just a gate to space maps": NO flight system. Boarding Kael's ship (FRANKY, at his tie-down in his
// shipyard above Rune Hold, business/shipyard-plots.ts › DOCKED_SHIPS) opens a list of destinations; selecting one shows that
// world with its landing zones; picking a zone takes the keeper there through the existing travel path (?at= + the load
// screen). Players read "destination map"; "space maps" is the build's name.
//
// The list (§ 7⅞ "At first it holds three", strings word for word, invent none):
//   the Starforge  ·  Athernyx  ·  Hask (moon of Orrun): unidentified signal
// What exists on this side today:
//   Athernyx  = the waking continent; its landing zones are the PITSTOPS the keeper holds (pitstops.ts: Rune Hold always,
//               plus every city visited), the same doors the Hallway lists. A city not visited is not a landing zone yet.
//   the Starforge = no map on this side (the Crucible lives only in the play3d station stack, owner-only): "not yet".
//   Hask      = the wreck is unbuilt: "not yet".
// Zone names come from the game's own data (continent.json place names); an unbuilt world shows ONE unnamed "not yet"
// point, so no landing-zone name is invented here.
import { pitstopsUnlocked, type PlaceLike } from './pitstops'

export type DestId = 'starforge' | 'athernyx' | 'hask'
export interface Destination { id: DestId; label: string }
/** the list, in canon's order, labels word for word (§ 7⅞) */
export const DESTINATIONS: readonly Destination[] = [
  { id: 'starforge', label: 'the Starforge' },
  { id: 'athernyx', label: 'Athernyx' },
  { id: 'hask', label: 'Hask (moon of Orrun): unidentified signal' },
]

/** a landing zone on a world's picture: u, v in 0..1 across the picture disc. `href` null = "not yet" (does nothing). */
export interface LandingZone { id: string; name: string | null; u: number; v: number; href: string | null }

/** the URL that sets the keeper down at pitstop `id` (continent/page.tsx › ?at=, the Hallway's door). Keeps the page's
 *  other flags (an owner testing ?ship=gate keeps it after the trip). */
export function zoneHref(id: string, search = ''): string {
  const q = new URLSearchParams(search); q.set('at', id)
  return `/shimmer/open/continent?${q.toString()}`
}

/** the landing zones of destination `d`. Athernyx: the unlocked pitstops placed by their continent coords on the disc. */
export function landingZones(d: DestId, places: readonly PlaceLike[], visited?: Set<string>, search = ''): LandingZone[] {
  if (d !== 'athernyx') return [{ id: `${d}:not-yet`, name: null, u: 0.5, v: 0.5, href: null }]
  const all = places.filter(p => !!p.name)
  if (!all.length) return []
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const p of all) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z) }
  const span = Math.max(x1 - x0, z1 - z0, 1), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
  // inside the disc: the continent's square bounds fit a 0.62-wide box round the middle (a circle of r 0.44 holds it)
  const at = (x: number, z: number) => ({ u: 0.5 + ((x - cx) / span) * 0.62, v: 0.5 + ((z - cz) / span) * 0.62 })
  return pitstopsUnlocked(places, visited).map(p => ({ id: p.id, name: p.name, ...at(p.x, p.z), href: zoneHref(p.id, search) }))
}

// ── THE REPAIR GATE ───────────────────────────────────────────────────────────────────────────────────────────────────
// Canon: the destination map opens once Franky's repair stage 1 (the cell housing, Kael's ledger) is done. M108 s2: the page
// passes `repaired` = shared/ship-repair-store.ts › getRepairStage1() (the housing paid for at Hollis AND fitted at the yard).
// Before that, E at Franky says she is not ready (or fits the housing when the keeper carries it): ship-repair.ts › shipBoard.

/** the owner-only build flag: ?ship=gate, AND the viewer is the owner (the gate ?spirits=3d uses, /api/owner).
 *  ?ship=open = the same flag PLUS the owner's test override: the map opens whatever the repair record says. */
export const SHIP_GATE_PARAM = 'ship', SHIP_GATE_VALUE = 'gate', SHIP_GATE_OVERRIDE_VALUE = 'open'
const shipParam = (search: string) => new URLSearchParams(search).get(SHIP_GATE_PARAM)
export const shipGateFlag = (search: string) => { const v = shipParam(search); return v === SHIP_GATE_VALUE || v === SHIP_GATE_OVERRIDE_VALUE }
export const shipGateOverride = (search: string) => shipParam(search) === SHIP_GATE_OVERRIDE_VALUE

/** Does boarding Franky open the destination map (and the M498 ship menu on it)? M498 s2 (Alex 12-07: Kael gifts Franky to
 *  the keeper, "the keepers ship once they fix it"): ANY keeper whose repair is done (`repaired` = M108 s3: the cells' FIRST
 *  CHARGE) opens it, owner or not, flag or not. Before that only the owner's build flag reaches it, and only with the override
 *  (?ship=open), exactly as before. */
export function shipGateOpen(o: { flag: boolean; owner: boolean; repaired: boolean; override?: boolean }): boolean {
  if (o.repaired) return true
  return o.flag && o.owner && o.override === true
}
/** M498 s2: is Franky an E target at all (board / fit / charge / "not ready")? The owner's build flag, or ANY keeper whose
 *  repair is done (their ship now). M498 s3 (Alex RULED 12-07 ~10:0x, "open the repair chain to everyone"): or ANY keeper ON
 *  the repair (`onRepair` = M73's ship-repair flag set, or the housing already made), so the fit + the charge are reachable on
 *  the normal path. A keeper who has not reached the repair sees her exactly as before (no E). */
export const shipReach = (o: { flag: boolean; owner: boolean; repaired: boolean; onRepair?: boolean }): boolean =>
  o.repaired || o.onRepair === true || (o.flag && o.owner)
/** M498 s3: Hollis's manatech door + Kael's ledger (repair stage 1) stand for EVERY keeper now (was owner + ?ship=gate). Inside
 *  it M73's ship-repair flag still gates the order (ship-repair.ts › repairStep 'off' = Hollis's ambient bark, no ledger line). */
export const REPAIR_CHAIN_PUBLIC = true
export const repairChainOn = (o: { flag: boolean; owner: boolean }): boolean => REPAIR_CHAIN_PUBLIC || (o.flag && o.owner)
