// ── HOST BUBBLES s4: ONE CHAMPION PER ZONE (BETA M348 s4; ?bubbles=1, off by default) ─────────────────────────────────────────
// s3 left the champion on the old one-host path: ONE c.champ per party, raised and run by the world host's sim. Now the owner of the
// zone a grey node stands in raises and runs THAT node's champion (`ch.by` unset = me; set = whose word I draw it by). Two mates at
// two grey nodes in two zones each run one, at once. Each runner sends its champion on its 'zone.snap' (`c`); a page draws its own,
// else the one of the zone it stands in, else the nearest within CHAMP_SEEN_R (one drawn champion a page; the others run elsewhere).
//   handover: the book moves the node's zone -> the runner hands the champion as its live row on 'zone.hand' (`c`) and draws it from
//     then on; the new owner takes it with its bar, health and phase. A runner who just vanishes is replaced from its last word.
//   the outcome: the runner's kill tells the keepers THERE ('champ.down', as M156) and, when the runner is not the WORLD host, sends
//     'zone.outcome' {n, k} to the world host, who clears the node in the ONE ledger (and re-sends it) exactly once, however often
//     the word is repeated (it is repeated, for a dropped relay).
// The world STATE stays the world host's (party-host.ts). ★ PURE (no React, no three, no socket, no clock). Node test: zone-champ.test.ts.
import type { Combat, CombatEvent, Terrain } from '../ather/combat'
import type { Champion } from '../ather/champion'
import { applyChamp, decodeChamp, encodeChamp, nodeToWake, CHAMP_SEEN_R, type ChampRow } from './fight-share'
import { zoneAt, type Owners } from './zone-owner'

export const ZOUT_KIND = 'zone.outcome'
/** a runner's champion is drawn from its word this recent */
export const CHAMP_FRESH_MS = 1500
/** a runner gone (tab closed): its last word is taken over for this long (the book hands its zone on after ~3.5 s) */
export const CHAMP_TAKE_MS = 12_000
/** the world host remembers a node it cleared on a mate's word this long (the word's repeats come within 2.5 s) */
export const OUT_MEMO_MS = 60_000

/** what each runner last said of its champion */
export interface HeardChamp { row: ChampRow; at: number; hand: boolean }
export type Champs = Map<string, HeardChamp>
const zoneOfRow = (r: ChampRow) => zoneAt(r[1], r[2]).id
export const champZone = (ch: { nx: number; nz: number }) => zoneAt(ch.nx, ch.nz).id

/** A runner's word: a snap without a champion lets go of what it said before (it fell, went home, or was handed on). */
export function hearChamp(champs: Champs, from: string, v: unknown, now: number, hand: boolean) {
  const row = v === undefined ? null : decodeChamp(v)
  if (row) champs.set(from, { row, at: now, hand })
  else if (!hand) champs.delete(from)
}

/** the node whose champion I raise now: a grey node in a zone I OWN, that I or a mate stand at (a node of another's zone is theirs) */
export function wakeInMyZones<N extends { x: number; z: number }>(nodes: readonly N[], skip: (n: N) => boolean, owners: Owners, me: string,
  at: { x: number; z: number }, mates: readonly { x: number; z: number }[] | undefined, wakeR: number): N | undefined {
  return nodeToWake(nodes.filter(k => owners[zoneAt(k.x, k.z).id] === me), skip, at, mates, wakeR)
}

/** One frame of the champions under the book. The champion I run stays mine while its node's zone is mine; when the book gives the zone
 *  to another, I hand it (send `hand`) and draw it from then on. With none of my own: a word whose node's zone is now MINE (handed to me,
 *  or its runner gone) I take over, as it stood (`took`); else I draw the champion of the zone I stand in, else the nearest in sight. */
export function stepChamps(c: Combat, T: Terrain, champs: Champs, owners: Owners, me: string, live: ReadonlySet<string>, feet: { x: number; z: number },
  now: number, skip: (node: string) => boolean): { hand?: { to: string; row: ChampRow }; took?: string; events: CombatEvent[] } {
  const ch = c.champ
  if (ch && ch.by === undefined) {
    const want = owners[champZone(ch)]
    if (want && want !== me) { ch.by = want; ch.nX = ch.x; ch.nZ = ch.z; return { hand: { to: want, row: encodeChamp(ch) }, events: [] } }
    return { events: [] }
  }
  for (const [from, h] of champs) {
    if (from === me) continue
    if (now - h.at > CHAMP_TAKE_MS || skip(h.row[0])) { champs.delete(from); continue }
    if (owners[zoneOfRow(h.row)] !== me || (live.has(from) && !h.hand)) continue   // its runner is here and runs it still: wait for its hand
    const [node, nx, nz, x, z] = h.row
    c.champ = undefined; applyChamp(c, T, h.row, { x: nx, z: nz })
    const t = c.champ as Champion | undefined
    champs.delete(from)
    if (!t) continue
    t.by = undefined; t.x = x; t.z = z; t.y = T.heightAt(x, z); t.nX = t.nZ = undefined
    return { took: node, events: [] }
  }
  const here = zoneAt(feet.x, feet.z).id
  let best: { from: string; row: ChampRow } | null = null, bd = Infinity
  for (const [from, h] of champs) {
    if (from === me || !live.has(from) || now - h.at > CHAMP_FRESH_MS) continue
    const r = h.row, d = Math.min(Math.hypot(r[3] - feet.x, r[4] - feet.z), Math.hypot(r[1] - feet.x, r[2] - feet.z))
    const score = zoneOfRow(r) === here ? -1 : d
    if (d <= CHAMP_SEEN_R && score < bd) { bd = score; best = { from, row: r } }
  }
  if (!best) { if (ch) c.champ = undefined; return { events: [] } }
  if (ch && ch.nodeId !== best.row[0]) c.champ = undefined
  const events = applyChamp(c, T, best.row, feet)
  if (c.champ) c.champ.by = best.from
  return { events }
}

/** The world host hears a mate's outcome: the node to clear in the ONE ledger, or null (a repeat, not from a live member, not a node). */
export function takeOutcome(done: Map<string, number>, from: string, v: unknown, live: ReadonlySet<string>, isNode: (id: string) => boolean, now: number): string | null {
  for (const [k, t] of done) if (now - t > OUT_MEMO_MS) done.delete(k)
  const n = (v as { n?: unknown } | null)?.n
  if (typeof n !== 'string' || n.length > 64 || !live.has(from) || done.has(n) || !isNode(n)) return null
  done.set(n, now)
  return n
}
