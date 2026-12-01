// ── BETA M262 s2: ONE MULTIPLAYER ROOM PER CLUSTER (Alex 11-28 15:2x: "after a merge both keepers land TOGETHER on the asker's
// Green in ONE multiplayer room, so they see each other right away") ────────────────────────────────────────────────────────
// Until now a keeper on her own plot joined `open:plot:<her socket id>` in her chord's party instance (plot-visit.ts), so two
// cluster mates standing on their own ground were in two rooms and never saw each other. Now a member of a LINKED cluster
// standing on her own ground joins the cluster's room: the party code made from the cluster id (shimmer-server
// party_instance_id: a party instance strangers never matchmake into) in the zone CLUSTER_ZONE. Visiting a plot (M61) is
// unchanged (the chord's party, `open:plot:<host>`).
// ★ THE FRAME. Every member sees the cluster turned round herself (cluster.ts: her own quarter is ne, the Green to her
// south-west, the one gate at its centre (-D, D) in every frame). So positions cross the wire in the CLUSTER'S frame (the
// server's quarters as they are) and each keeper turns them into hers: a quarter-turn round the Green's centre per step.
// Pure: no React, no storage. cluster-room.test.ts.
import { GATE } from './plot'
import type { Quarter } from './cluster'
import { plotZone, type VisitRoom } from './plot-visit'

export const CLUSTER_ZONE = 'open:cluster'
const ORDER: Quarter[] = ['ne', 'nw', 'sw', 'se']   // cluster.ts ORDER: each a quarter-turn from the last

/** The cluster's party code (lib/party sanitizePartyCode + the server both keep [A-Z0-9], at most 12): 'CL' + its id's hex. */
export function clusterParty(clusterId: string | null | undefined): string | null {
  const hex = String(clusterId ?? '').replace(/^c_/, '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return hex.length >= 6 ? ('CL' + hex).slice(0, 12) : null
}
/** The room id as the server names it (main.py party_instance_id): the same string on every member's side. */
export const roomId = (party: string, zone: string) => `party_${party}__${zone}`

export interface Pose { x: number; z: number; yaw: number }
/** One step S of ORDER (ne -> nw -> sw -> se) round the Green's centre: (x, z) -> (z, -x), yaw + pi/2. */
function turn(p: Pose, steps: number): Pose {
  let dx = p.x - GATE.x, dz = p.z - GATE.z, yaw = p.yaw
  const k = ((steps % 4) + 4) % 4
  for (let i = 0; i < k; i++) { const t = dx; dx = dz; dz = -t; yaw += Math.PI / 2 }
  if (yaw > Math.PI) yaw -= 2 * Math.PI * Math.ceil((yaw - Math.PI) / (2 * Math.PI))
  return { x: GATE.x + dx, z: GATE.z + dz, yaw }
}
/** My view -> the cluster's frame (what I send). `mine` = my server quarter. */
export const toCluster = (p: Pose, mine: Quarter): Pose => turn(p, ORDER.indexOf(mine))
/** The cluster's frame -> my view (what I draw of a mate). */
export const fromCluster = (p: Pose, mine: Quarter): Pose => turn(p, -ORDER.indexOf(mine))

/** Where the keeper lands when a merge sends her home: the ASKER's spot on the Green (5 m before the gate on the side facing
 *  the asker's plot, M208), the asker herself on it and everyone else a step to its side, so nobody lands on anybody. `askerAt`
 *  = where the asker's plot stands in MY view (relQuarter), `spot` = green-landing quarterLanding of it. */
export const MERGE_SIDE_STEP = 2.2
export function mergeLanding(spot: Pose, iAmAsker: boolean): Pose {
  if (iAmAsker) return { ...spot }
  // a step to the spot's right (perpendicular to the way it faces the gate), still facing the gate
  const fx = -Math.sin(spot.yaw), fz = -Math.cos(spot.yaw)
  return { x: spot.x - fz * MERGE_SIDE_STEP, z: spot.z + fx * MERGE_SIDE_STEP, yaw: spot.yaw }
}

// ── ★ BETA M217 s2: WHICH ROOM A KEEPER ON A PLOT IS IN. THE ONE PLACE THE CHOICE LIVES (hub 12-01, Alex may overrule) ─────────
// Since M262 s2 a linked-cluster member on her own ground is in her cluster's room, so `open:plot:<her>` had no host and every
// chord mate's visit to her was refused. Now a visit to a cluster member JOINS her cluster's room, as a visitor (her plot's
// snapshot, read-only, visitor rules as ever), and lands beside her. Cluster mates never visit each other: they share the Green.
//   party null = the chord's own instance (lib/party); hosting = this keeper answers plot-snapshot asks (plot-visit-net.ts)
//   quarter = the frame poses cross the wire in (toCluster / fromCluster): mine at home, the HOST's on a visit (a visitor sees
//   the host's plot exactly as she does).
export interface RoomChoice { zone: string; party: string | null; quarter: Quarter | null; hosting: boolean }
export function plotRoom(o: { onPlot: boolean; self: string; chord: string | null; mine: VisitRoom | null; visit: { host: string; room?: VisitRoom | null } | null }): RoomChoice | null {
  if (!o.onPlot) return null
  if (o.visit) {
    if (o.visit.room) return { zone: CLUSTER_ZONE, party: o.visit.room.party, quarter: o.visit.room.quarter, hosting: false }
    return o.chord ? { zone: plotZone(o.visit.host), party: null, quarter: null, hosting: false } : null
  }
  if (o.mine) return { zone: CLUSTER_ZONE, party: o.mine.party, quarter: o.mine.quarter, hosting: true }
  return o.chord ? { zone: plotZone(o.self), party: null, quarter: null, hosting: true } : null
}
/** A visit link to my own cluster mate is no visit: we already share the Green (the visit is not started). */
export const sameCluster = (host: VisitRoom | null, myParty: string | null) => !!host && !!myParty && host.party === myParty
/** Where a visitor to a cluster member lands: a step beside HER (M262 s2's MERGE_SIDE_STEP), facing as she faces. `host` = her
 *  pose in the visitor's view (= her own view). */
export const besideHost = (host: Pose): Pose => mergeLanding(host, false)
