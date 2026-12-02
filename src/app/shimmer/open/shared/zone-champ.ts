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
import { allChamps, addChamp, dropChamp, type Champion } from '../ather/champion'
import { decodeChamp, encodeChamp, nodeToWake, rowInto, CHAMP_SEEN_R, type ChampRow } from './fight-share'
import { zoneAt, type Owners } from './zone-owner'
import { infectedPlace } from '../ather/infect-id'
import { isRoofBoss, roofOfBoss } from './roof-boss'   // M360 s5

export const ZOUT_KIND = 'zone.outcome'
/** a runner's champion is drawn from its word this recent */
export const CHAMP_FRESH_MS = 1500
/** a runner gone (tab closed): its last word is taken over for this long (the book hands its zone on after ~3.5 s) */
export const CHAMP_TAKE_MS = 12_000
/** the world host remembers a node it cleared on a mate's word this long (the word's repeats come within 2.5 s) */
export const OUT_MEMO_MS = 60_000

/** M348 s5: the champions this page took over or ran that are DONE here (went home, fell, or taken already): node -> when. A word for
 *  one of them (the runner's repeated 'zone.hand', a gone runner's last snap) is not taken over again for CHAMP_TAKE_MS, so a champion
 *  that walked home is never raised a second time by its own echo. `ran` = the node of the (first) champion I ran last frame; `runs`
 *  (M348 s6) = all of them. */
export interface Tomb { gone: Map<string, number>; ran?: string; runs?: string[] }
export const newTomb = (): Tomb => ({ gone: new Map() })
/** what the world host writes for a mate's outcome: a settlement's infection (use-infection `down`) or the spread's ledger */
export const outcomeOf = (node: string): 'infection' | 'spread' => (infectedPlace(node) ? 'infection' : 'spread')

/** M348 s6: the most champions one runner's word carries (a member owns a handful of zones at most; ~60 bytes a row) */
export const CHAMPS_MAX = 6
/** what each runner last said of its champions (`row` = the first, `rows` = all of them: M348 s6, one per zone it owns) */
export interface HeardChamp { row: ChampRow; rows: ChampRow[]; at: number; hand: boolean }
export type Champs = Map<string, HeardChamp>
// M360 s5: the rooftop boss (roof-boss.ts) is the ROOF zone's, wherever its node stands
const zoneOfRow = (r: ChampRow) => isRoofBoss(r[0]) ? roofOfBoss(r[0]) : zoneAt(r[1], r[2]).id
export const champZone = (ch: { nx: number; nz: number; nodeId?: string }) => isRoofBoss(ch.nodeId) ? roofOfBoss(ch.nodeId!) : zoneAt(ch.nx, ch.nz).id
/** the rows of a word: one row (s4's `c`) or a list of them (s6's `cs`) */
export function champRows(v: unknown): ChampRow[] {
  const one = decodeChamp(v)
  if (one) return [one]
  return Array.isArray(v) ? v.slice(0, CHAMPS_MAX).map(decodeChamp).filter((r): r is ChampRow => !!r) : []
}

/** A runner's word: a snap without a champion lets go of what it said before (it fell, went home, or was handed on). A snap says ALL
 *  the runner's champions; a hand adds the ones it hands to what it handed before (two zones can go to the same new owner). */
export function hearChamp(champs: Champs, from: string, v: unknown, now: number, hand: boolean) {
  const rows = v === undefined ? [] : champRows(v)
  if (rows.length) {
    const was = champs.get(from), keep = hand && was?.hand ? was.rows.filter(r => !rows.some(q => q[0] === r[0])) : []
    const all = [...rows, ...keep]
    champs.set(from, { row: all[0], rows: all, at: now, hand })
  } else if (!hand) champs.delete(from)
}

/** the node whose champion I raise now: a grey node in a zone I OWN, that I or a mate stand at (a node of another's zone is theirs) */
export function wakeInMyZones<N extends { x: number; z: number }>(nodes: readonly N[], skip: (n: N) => boolean, owners: Owners, me: string,
  at: { x: number; z: number }, mates: readonly { x: number; z: number }[] | undefined, wakeR: number): N | undefined {
  return nodeToWake(nodes.filter(k => owners[zoneAt(k.x, k.z).id] === me), skip, at, mates, wakeR)
}

/** One frame of the champions under the book (M348 s6: SEVERAL at once, one per node). Each champion I run stays mine while its node's
 *  zone is mine; when the book gives the zone to another, I hand it (`hands`) and draw it from then on. A word whose node's zone is MINE
 *  (handed to me, or its runner gone) I take over, as it stood (`took` = the first). Every other runner's champion in sight I draw. */
export function stepChamps(c: Combat, T: Terrain, champs: Champs, owners: Owners, me: string, live: ReadonlySet<string>, feet: { x: number; z: number },
  now: number, skip: (node: string) => boolean, tomb?: Tomb): { hand?: { to: string; row: ChampRow }; hands: { to: string; row: ChampRow }[]; took?: string; events: CombatEvent[] } {
  const mine = () => allChamps(c).filter(ch => ch.by === undefined)
  const setRuns = (runs: string[]) => { if (tomb) { tomb.runs = runs; tomb.ran = runs[0] } }
  if (tomb) {   // s5: a champion I ran last frame and run no more (home, fallen) is done here
    for (const [k, t] of tomb.gone) if (now - t > CHAMP_TAKE_MS) tomb.gone.delete(k)
    const runs = mine().map(ch => ch.nodeId)
    for (const k of tomb.runs ?? (tomb.ran ? [tomb.ran] : [])) if (!runs.includes(k)) tomb.gone.set(k, now)
    setRuns(runs)
  }
  const hands: { to: string; row: ChampRow }[] = [], handed = new Set<Champion>()
  for (const ch of mine()) {
    const want = owners[champZone(ch)]
    if (!want || want === me) continue
    ch.by = want; ch.nX = ch.x; ch.nZ = ch.z; handed.add(ch)
    if (tomb) { setRuns((tomb.runs ?? []).filter(k => k !== ch.nodeId)); tomb.gone.delete(ch.nodeId) }   // handed on, not done: a hand back is a new word
    hands.push({ to: want, row: encodeChamp(ch) })
  }
  let took: string | undefined
  for (const [from, h] of champs) {
    if (from === me) continue
    if (now - h.at > CHAMP_TAKE_MS) { champs.delete(from); continue }
    const left = h.rows.filter(row => {
      if (skip(row[0])) return false
      if (owners[zoneOfRow(row)] !== me || (live.has(from) && !h.hand)) return true   // its runner is here and runs it still: wait for its hand
      if (tomb?.gone.has(row[0])) return false   // s5: an echo of a champion done here (home / taken): never re-raised
      if (mine().some(ch => ch.nodeId === row[0])) return true   // I run it already
      const [node, , , x, z] = row
      const prev = allChamps(c).find(ch => ch.nodeId === node), t = rowInto(c, T, row, undefined, [])
      t.by = undefined; t.x = x; t.z = z; t.y = T.heightAt(x, z); t.nX = t.nZ = undefined
      if (prev) put(c, prev, t); else addChamp(c, t)
      took ??= node
      if (tomb) setRuns([...(tomb.runs ?? []), node])
      return false
    })
    if (!left.length) champs.delete(from); else { h.rows = left; h.row = left[0] }
  }
  const events: CombatEvent[] = [], drawn = new Set<string>()
  for (const [from, h] of champs) {
    if (from === me || !live.has(from) || now - h.at > CHAMP_FRESH_MS) continue
    for (const r of h.rows) {
      if (drawn.has(r[0]) || Math.min(Math.hypot(r[3] - feet.x, r[4] - feet.z), Math.hypot(r[1] - feet.x, r[2] - feet.z)) > CHAMP_SEEN_R) continue
      const prev = allChamps(c).find(ch => ch.nodeId === r[0])
      if (prev && prev.by === undefined) continue   // mine
      drawn.add(r[0])
      const ch = rowInto(c, T, r, prev, events); ch.by = from
      if (!prev) addChamp(c, ch); else if (prev !== ch) put(c, prev, ch)
    }
  }
  for (const ch of allChamps(c)) if (ch.by !== undefined && !drawn.has(ch.nodeId) && !handed.has(ch)) dropChamp(c, ch)
  return { hand: hands[0], hands, took, events }
}
/** a champion's slot on the page takes another (the same node's) */
function put(c: Combat, was: Champion, now: Champion) {
  if (c.champ === was) { c.champ = now; return }
  const i = c.champs?.indexOf(was) ?? -1
  if (i >= 0) c.champs![i] = now; else addChamp(c, now)
}

/** The world host hears a mate's outcome: the node to clear in the ONE ledger, or null (a repeat, not from a live member, not a node). */
export function takeOutcome(done: Map<string, number>, from: string, v: unknown, live: ReadonlySet<string>, isNode: (id: string) => boolean, now: number): string | null {
  for (const [k, t] of done) if (now - t > OUT_MEMO_MS) done.delete(k)
  const n = (v as { n?: unknown } | null)?.n
  if (typeof n !== 'string' || n.length > 64 || !live.has(from) || done.has(n) || !isNode(n)) return null
  done.set(n, now)
  return n
}
