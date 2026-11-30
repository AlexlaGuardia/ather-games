// ── Garden clusters: the shared record ─────────────────────────────────────────────────────────
//
// Canon (athernyx game/shimmer-geography.md › GARDEN CLUSTERS, ruled 09-22/23, and its four guards).
// This file is the part of a cluster that has to live somewhere every member can read: who stands
// in which quarter, and the open offers. The GROUND is `shimmer/voxel/cluster*.ts`; each member's
// garden stays their own save (Alex, 09-23: offline first, a mate's quarter is read-only to you).
//
// ⛔ THE FOUR LANDLORD GUARDS, AS CODE AND NOT AS POLICY:
//   1. NOBODY CAN REMOVE ANYONE. There is no function here that deletes another keeper's row. The
//      only exit is `takeBackCorner(self)`. clusters.test.ts asserts the export list.
//   2. THE FOLDER GAINS NOTHING. `folded_by` is written once and read by nothing that decides.
//   3. NO TITLE. No leader/owner/founder/head anywhere in the data or the shape returned.
//   4. FILLING A SLOT TAKES EVERYONE'S YES. An offer fills only when every CURRENT member has
//      consented and the invitee accepts. Consent is re-checked at the moment of filling, so a
//      member who joined after the offer was made is asked too.
//
// ★ JOINING NEEDS NO RUNE, NO LEVEL, NO CRAFT, ONLY CONSENT (canon). Folding needs Enchant, and the
// rune lives in the keeper's own browser, so `foldCluster` takes the client's word for it today.
// That is the offline-first trade, written down: the server cannot see runes yet.
import { randomBytes } from 'node:crypto'
import { accountsDb, areFriends, getAccountByUsername } from './db'
import { cleanClusterName } from './cluster-name'
import { emptyLedger, parseLedger, unionLedger, ledgerSince, type ClusterLedger } from '@/app/shimmer/open/ather/cluster-ledger'

export type Quarter = 'ne' | 'nw' | 'sw' | 'se'
export const QUARTERS: readonly Quarter[] = ['ne', 'nw', 'sw', 'se']
export const isQuarter = (q: unknown): q is Quarter => typeof q === 'string' && (QUARTERS as readonly string[]).includes(q)

export interface ClusterMember { user_id: string; username: string | null; quarter: Quarter; seed: number; tier: number }
export interface ClusterOffer { quarter: Quarter; invitee_id: string; invitee: string | null; consented: string[] }
export interface ClusterView {
  cluster_id: string
  /** Who folded it — remembered like who raised the barn. Nothing reads it to decide anything. */
  folded_by: string
  /** BETA M188 s3: the name its keepers gave it (any member may), or null. Optional only for older literal views. */
  name?: string | null
  members: ClusterMember[]
  offers: ClusterOffer[]
}
export type Result<T = true> = { ok: true; value: T } | { ok: false; error: string }
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error })

function memberRow(user_id: string): { cluster_id: string; quarter: Quarter } | null {
  const r = accountsDb().prepare('SELECT cluster_id, quarter FROM cluster_members WHERE user_id = ?').get(user_id) as { cluster_id: string; quarter: Quarter } | undefined
  return r ?? null
}
const membersOf = (cluster_id: string): string[] =>
  (accountsDb().prepare('SELECT user_id FROM cluster_members WHERE cluster_id = ?').all(cluster_id) as { user_id: string }[]).map(r => r.user_id)

/** The cluster this keeper stands in, as every member sees it — or null. */
export function getCluster(user_id: string): ClusterView | null {
  const me = memberRow(user_id)
  if (!me) return null
  return viewOf(me.cluster_id)
}

function viewOf(cluster_id: string): ClusterView | null {
  const d = accountsDb()
  const c = d.prepare('SELECT cluster_id, folded_by, name FROM clusters WHERE cluster_id = ?').get(cluster_id) as { cluster_id: string; folded_by: string; name: string | null } | undefined
  if (!c) return null
  const members = d.prepare(`
    SELECT m.user_id, a.username, m.quarter, m.seed, m.tier FROM cluster_members m
    LEFT JOIN accounts a ON a.user_id = m.user_id WHERE m.cluster_id = ? ORDER BY m.joined_at
  `).all(cluster_id) as unknown as ClusterMember[]
  const offers = (d.prepare(`
    SELECT o.quarter, o.invitee_id, a.username AS invitee FROM cluster_offers o
    LEFT JOIN accounts a ON a.user_id = o.invitee_id WHERE o.cluster_id = ?
  `).all(cluster_id) as { quarter: Quarter; invitee_id: string; invitee: string | null }[]).map(o => ({
    ...o,
    consented: (d.prepare('SELECT member_id FROM cluster_consents WHERE cluster_id = ? AND quarter = ?')
      .all(cluster_id, o.quarter) as { member_id: string }[]).map(r => r.member_id),
  }))
  return { cluster_id: c.cluster_id, folded_by: c.folded_by, name: c.name ?? null, members, offers }
}

/** Offers waiting on THIS keeper's answer (they are the invitee). */
export function offersFor(user_id: string): { cluster_id: string; quarter: Quarter }[] {
  expireAsks()
  return accountsDb().prepare('SELECT cluster_id, quarter FROM cluster_offers WHERE invitee_id = ?').all(user_id) as { cluster_id: string; quarter: Quarter }[]
}

/**
 * Offers waiting on this keeper, with what they need to decide (phase 4, the Gardens menu): who is
 * already in (names only — the order they came, never who folded it: guard 3) and how many of
 * them have yet to say yes. ⚠ READ-ONLY to the invitee: they are not a member, so this shows them
 * the cluster's faces and nothing else — no offers, no seeds, no plots.
 */
export function invitesFor(user_id: string): { cluster_id: string; quarter: Quarter; keepers: string[]; waiting: number }[] {
  const d = accountsDb()
  return offersFor(user_id).map(o => {
    const keepers = (d.prepare(`
      SELECT a.username FROM cluster_members m LEFT JOIN accounts a ON a.user_id = m.user_id
      WHERE m.cluster_id = ? ORDER BY m.joined_at
    `).all(o.cluster_id) as { username: string | null }[]).map(r => r.username ?? 'a keeper')
    // M262: an unanswered ask has nobody in yet: the face to show is the friend who asked
    if (!keepers.length) {
      const by = d.prepare('SELECT a.username FROM cluster_offers o LEFT JOIN accounts a ON a.user_id = o.proposed_by WHERE o.cluster_id = ? AND o.quarter = ?').get(o.cluster_id, o.quarter) as { username: string | null } | undefined
      keepers.push(by?.username ?? 'a keeper')
    }
    const consented = new Set((d.prepare('SELECT member_id FROM cluster_consents WHERE cluster_id = ? AND quarter = ?')
      .all(o.cluster_id, o.quarter) as { member_id: string }[]).map(r => r.member_id))
    const waiting = membersOf(o.cluster_id).filter(m => !consented.has(m)).length
    return { ...o, keepers, waiting }
  })
}

/**
 * Fold a cluster: the keeper who reached Enchant, standing in `quarter` with their own plot.
 * A cluster of one is a fold held open — canon: "a cluster starts at two"; the ground shows it
 * only once a second keeper is in (`isCluster`), so this row alone changes nothing on screen.
 */
export function foldCluster(user_id: string, quarter: Quarter, hasEnchant: boolean, seed: number, tier: number): Result<ClusterView> {
  if (!hasEnchant) return fail('Folding a cluster takes Enchant')
  if (!isQuarter(quarter)) return fail('No such quarter')
  if (memberRow(user_id)) return fail('You already stand in a cluster')
  const d = accountsDb()
  const id = `c_${randomBytes(9).toString('hex')}`
  const now = Date.now()
  d.prepare('INSERT INTO clusters (cluster_id, folded_by, created_at) VALUES (?, ?, ?)').run(id, user_id, now)
  d.prepare('INSERT INTO cluster_members (cluster_id, quarter, user_id, seed, tier, joined_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, quarter, user_id, seed | 0, tier | 0, now)
  return { ok: true, value: viewOf(id)! }
}

/**
 * BETA M188 s3 (Alex 11-26: "the player needs at least one friend to create a cluster no cost.. only four can join"):
 * the Chordstone's cluster card makes a cluster WITH a friend. Every check on the friend runs first.
 * ★ BETA M262 (Alex 11-28, two windows: "formed the cluster as soon as the invite was sent"): ASKING MERGES NOTHING. This
 * writes a cluster record with NO members (the asker's yes is the offer's first consent) and offers the friend `nw`. The
 * asker is not in a cluster until the friend says yes: then `answerOffer` seats the asker in `ne` and the friend in `nw`
 * in one step. A no, or the asker's own `cancelAsk`, drops the record: nothing changed. Nothing is spent.
 */
export function startCluster(user_id: string, username: string, hasEnchant: boolean, seed: number, tier: number, name?: unknown): Result<ClusterView> {
  if (memberRow(user_id)) return fail('You already stand in a cluster')
  const target = getAccountByUsername(String(username ?? '').trim())
  if (!target) return fail('No player by that name')
  if (target.user_id === user_id) return fail('A cluster needs a friend')
  if (!areFriends(user_id, target.user_id)) return fail('Only a friend can be asked into a cluster')
  if (memberRow(target.user_id)) return fail('They already stand in a cluster')
  if (!hasEnchant) return fail('Folding a cluster takes Enchant')
  if (pendingAsks(user_id).length) return fail('You already asked a friend. Wait for their answer or cancel it')
  const clean = name === undefined || name === '' ? null : cleanClusterName(name)
  if (name !== undefined && name !== '' && !clean) return fail('That name will not do')
  void seed; void tier   // the asker's plot facts come with the yes (reportFold keeps them current after)
  const d = accountsDb()
  const id = `c_${randomBytes(9).toString('hex')}`
  const now = Date.now()
  d.prepare('INSERT INTO clusters (cluster_id, folded_by, created_at) VALUES (?, ?, ?)').run(id, user_id, now)
  if (clean) d.prepare('UPDATE clusters SET name = ? WHERE cluster_id = ?').run(clean, id)
  d.prepare('INSERT INTO cluster_offers (cluster_id, quarter, invitee_id, proposed_by, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, 'nw', target.user_id, user_id, now)
  d.prepare('INSERT OR IGNORE INTO cluster_consents (cluster_id, quarter, member_id) VALUES (?, ?, ?)').run(id, 'nw', user_id)
  return { ok: true, value: viewOf(id)! }
}

/** ★ BETA M262 s2: an unanswered Chordstone ask expires after this long (Jin's number, 10 min; a dial for Alex). Only an ask
 *  nobody stands in yet expires: an offer for an open quarter of a standing cluster is the members' business. */
export const ASK_TTL_MS = 10 * 60_000
/** M262 s2: drop every unanswered Chordstone ask older than ASK_TTL_MS (the record and its offer: nothing changed for anyone).
 *  Run before every read or write that sees asks, so an expired ask is never shown, answered or counted. */
export function expireAsks(now = Date.now()): number {
  const old = accountsDb().prepare(`
    SELECT DISTINCT o.cluster_id FROM cluster_offers o
    WHERE o.created_at < ? AND NOT EXISTS (SELECT 1 FROM cluster_members m WHERE m.cluster_id = o.cluster_id)
  `).all(now - ASK_TTL_MS) as { cluster_id: string }[]
  for (const o of old) dropEmpty(o.cluster_id)
  return old.length
}

/** M262: the asks THIS keeper made from the Chordstone that nobody has answered yet (a cluster with no members). */
export function pendingAsks(user_id: string): { cluster_id: string; quarter: Quarter; invitee: string | null }[] {
  expireAsks()
  return accountsDb().prepare(`
    SELECT o.cluster_id, o.quarter, a.username AS invitee FROM cluster_offers o
    LEFT JOIN accounts a ON a.user_id = o.invitee_id
    WHERE o.proposed_by = ? AND NOT EXISTS (SELECT 1 FROM cluster_members m WHERE m.cluster_id = o.cluster_id)
  `).all(user_id) as { cluster_id: string; quarter: Quarter; invitee: string | null }[]
}

/** M262: the asker takes back their own unanswered ask. Only their own, and only while nobody is in: nothing else changes. */
export function cancelAsk(user_id: string): Result {
  const asks = pendingAsks(user_id)
  if (!asks.length) return fail('No ask to cancel')
  for (const a of asks) dropEmpty(a.cluster_id)
  return { ok: true, value: true }
}

/** A cluster record nobody stands in is nothing: it and its offers go (M262: an unanswered ask, declined or cancelled). */
function dropEmpty(cluster_id: string): void {
  if (membersOf(cluster_id).length) return
  const d = accountsDb()
  d.prepare('DELETE FROM cluster_offers WHERE cluster_id = ?').run(cluster_id)
  d.prepare('DELETE FROM cluster_consents WHERE cluster_id = ?').run(cluster_id)
  d.prepare('DELETE FROM clusters WHERE cluster_id = ?').run(cluster_id)
  d.prepare('DELETE FROM cluster_ledgers WHERE cluster_id = ?').run(cluster_id)
}

/** BETA M188 s3: any CURRENT member names (or renames) their cluster. No title (guard 3): nobody's word outranks. */
export function nameCluster(user_id: string, name: unknown): Result<ClusterView> {
  const me = memberRow(user_id)
  if (!me) return fail('You do not stand in a cluster')
  const clean = cleanClusterName(name)
  if (!clean) return fail('That name will not do')
  accountsDb().prepare('UPDATE clusters SET name = ? WHERE cluster_id = ?').run(clean, me.cluster_id)
  return { ok: true, value: viewOf(me.cluster_id)! }
}

/** Offer an open quarter to a friend. Any member may offer; the offerer's own yes is counted. */
export function offerQuarter(user_id: string, username: string, quarter: Quarter): Result<ClusterView> {
  const me = memberRow(user_id)
  if (!me) return fail('You do not stand in a cluster')
  if (!isQuarter(quarter)) return fail('No such quarter')
  const target = getAccountByUsername(username)
  if (!target) return fail('No player by that name')
  if (target.user_id === user_id) return fail('You are already in')
  if (!areFriends(user_id, target.user_id)) return fail('Only a friend can be offered a corner')
  if (memberRow(target.user_id)) return fail('They already stand in a cluster')
  const d = accountsDb()
  if (d.prepare('SELECT 1 FROM cluster_members WHERE cluster_id = ? AND quarter = ?').get(me.cluster_id, quarter)) return fail('That quarter is somebody\'s')
  if (d.prepare('SELECT 1 FROM cluster_offers WHERE cluster_id = ? AND quarter = ?').get(me.cluster_id, quarter)) return fail('That quarter is already offered')
  d.prepare('INSERT INTO cluster_offers (cluster_id, quarter, invitee_id, proposed_by, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(me.cluster_id, quarter, target.user_id, user_id, Date.now())
  d.prepare('INSERT OR IGNORE INTO cluster_consents (cluster_id, quarter, member_id) VALUES (?, ?, ?)').run(me.cluster_id, quarter, user_id)
  return { ok: true, value: viewOf(me.cluster_id)! }
}

/** A current member says yes to an offer. */
export function consentOffer(user_id: string, quarter: Quarter): Result<ClusterView> {
  const me = memberRow(user_id)
  if (!me) return fail('You do not stand in a cluster')
  const d = accountsDb()
  if (!d.prepare('SELECT 1 FROM cluster_offers WHERE cluster_id = ? AND quarter = ?').get(me.cluster_id, quarter)) return fail('No such offer')
  d.prepare('INSERT OR IGNORE INTO cluster_consents (cluster_id, quarter, member_id) VALUES (?, ?, ?)').run(me.cluster_id, quarter, user_id)
  return { ok: true, value: viewOf(me.cluster_id)! }
}

/** Withdraw an offer — any current member can, because any one of them could have said no. */
export function withdrawOffer(user_id: string, quarter: Quarter): Result<ClusterView> {
  const me = memberRow(user_id)
  if (!me) return fail('You do not stand in a cluster')
  dropOffer(me.cluster_id, quarter)
  return { ok: true, value: viewOf(me.cluster_id)! }
}

function dropOffer(cluster_id: string, quarter: string): void {
  const d = accountsDb()
  d.prepare('DELETE FROM cluster_offers WHERE cluster_id = ? AND quarter = ?').run(cluster_id, quarter)
  d.prepare('DELETE FROM cluster_consents WHERE cluster_id = ? AND quarter = ?').run(cluster_id, quarter)
}

/**
 * The invitee answers. `yes` fills the quarter only if EVERY current member has consented —
 * checked now, against who is in now. Otherwise the offer stands and the answer says who is left.
 */
export function answerOffer(user_id: string, cluster_id: string, quarter: Quarter, yes: boolean, seed: number, tier: number): Result<ClusterView | null> {
  expireAsks()   // M262 s2: a yes to an expired ask finds nothing
  const d = accountsDb()
  const o = d.prepare('SELECT invitee_id FROM cluster_offers WHERE cluster_id = ? AND quarter = ?').get(cluster_id, quarter) as { invitee_id: string } | undefined
  if (!o || o.invitee_id !== user_id) return fail('No such offer for you')
  if (!yes) { dropOffer(cluster_id, quarter); dropEmpty(cluster_id); return { ok: true, value: null } }
  if (memberRow(user_id)) return fail('You already stand in a cluster')
  // M262: an ask from the Chordstone (nobody in yet): the yes seats the asker in `ne` and the friend in the asked quarter, together
  if (!membersOf(cluster_id).length) {
    const by = (d.prepare('SELECT proposed_by FROM cluster_offers WHERE cluster_id = ? AND quarter = ?').get(cluster_id, quarter) as { proposed_by: string }).proposed_by
    if (memberRow(by)) { dropEmpty(cluster_id); return fail('They stand in another cluster now') }
    const now = Date.now()
    d.prepare('INSERT INTO cluster_members (cluster_id, quarter, user_id, seed, tier, joined_at) VALUES (?, ?, ?, ?, ?, ?)').run(cluster_id, 'ne', by, 0, 0, now)
    d.prepare('INSERT INTO cluster_members (cluster_id, quarter, user_id, seed, tier, joined_at) VALUES (?, ?, ?, ?, ?, ?)').run(cluster_id, quarter, user_id, seed | 0, tier | 0, now + 1)
    dropOffer(cluster_id, quarter)
    return { ok: true, value: viewOf(cluster_id) }
  }
  const consented = new Set((d.prepare('SELECT member_id FROM cluster_consents WHERE cluster_id = ? AND quarter = ?')
    .all(cluster_id, quarter) as { member_id: string }[]).map(r => r.member_id))
  const waiting = membersOf(cluster_id).filter(m => !consented.has(m))
  if (waiting.length) return fail(`Waiting on ${waiting.length} more yes`)
  d.prepare('INSERT INTO cluster_members (cluster_id, quarter, user_id, seed, tier, joined_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(cluster_id, quarter, user_id, seed | 0, tier | 0, Date.now())
  dropOffer(cluster_id, quarter)
  return { ok: true, value: viewOf(cluster_id) }
}

/** A member reports their own plot's seed and tier — the only facts the ground needs of them. */
export function reportFold(user_id: string, seed: number, tier: number): boolean {
  const res = accountsDb().prepare('UPDATE cluster_members SET seed = ?, tier = ? WHERE user_id = ?').run(seed | 0, tier | 0, user_id)
  return Number(res.changes) > 0
}

/**
 * ★ THE ONLY EXIT, AND IT IS YOURS: take back your own corner (canon amendment (5)). The Green
 * shrinks by it, the seam holds for the rest, nobody else's row is touched. Whether the reopened
 * slot is offered again is the remaining members' business. The world never unfolds a cluster —
 * but a cluster with nobody left in it is nothing, so the empty record goes.
 */
export function takeBackCorner(user_id: string): Result {
  const me = memberRow(user_id)
  if (!me) return fail('You do not stand in a cluster')
  const d = accountsDb()
  d.prepare('DELETE FROM cluster_members WHERE user_id = ?').run(user_id)
  // The picture of your garden leaves with you: nobody who stays can look at it any more.
  d.prepare('DELETE FROM cluster_plots WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM cluster_gardens WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM cluster_seen WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM cluster_consents WHERE cluster_id = ? AND member_id = ?').run(me.cluster_id, user_id)
  d.prepare('DELETE FROM cluster_offers WHERE cluster_id = ? AND proposed_by = ?').run(me.cluster_id, user_id)
  if (membersOf(me.cluster_id).length === 0) {
    d.prepare('DELETE FROM cluster_offers WHERE cluster_id = ?').run(me.cluster_id)
    d.prepare('DELETE FROM cluster_consents WHERE cluster_id = ?').run(me.cluster_id)
    d.prepare('DELETE FROM clusters WHERE cluster_id = ?').run(me.cluster_id)
    d.prepare('DELETE FROM cluster_ledgers WHERE cluster_id = ?').run(me.cluster_id)
  }
  return { ok: true, value: true }
}

// ── Plot snapshots (phase 3): what a mate's quarter shows you ──────────────────────────────────
// Offline first (Alex, 09-23): each keeper's browser is the only place their garden is written.
// A snapshot is the last picture of it their own client uploaded, and it exists for exactly one
// reader — the other members of the cluster they stand in. So:
//   · only a CURRENT member can put one (a keeper outside a cluster uploads nothing, anywhere);
//   · only their CURRENT cluster-mates get it back — a keeper who took back their corner, or was
//     never in, reads nothing, and the owner's own row is not returned to them as a "mate";
//   · it goes with the corner (`takeBackCorner`) and with the account (`deleteAccount`).
// The store is opaque text here; what a snapshot IS, and checking it, is `shimmer/voxel/plot-snapshot.ts`.

/** Which quarter this keeper stands in, or null. The client needs it to frame the cluster. */
export function myQuarter(user_id: string): Quarter | null {
  return memberRow(user_id)?.quarter ?? null
}

/** Store the keeper's own snapshot. Refused outside a cluster. */
export function putPlotSnapshot(user_id: string, data: string): Result {
  if (!memberRow(user_id)) return fail('You do not stand in a cluster')
  accountsDb().prepare(
    'INSERT INTO cluster_plots (user_id, data, updated_at) VALUES (?, ?, ?) ' +
    'ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  ).run(user_id, data, Date.now())
  return { ok: true, value: true }
}

/** The open world (2026-11-15): YOUR Ather garden as your mates see it (the squares you hold). Members only. */
export function putGarden(user_id: string, data: string): Result {
  if (!memberRow(user_id)) return fail('You do not stand in a cluster')
  accountsDb().prepare(
    'INSERT INTO cluster_gardens (user_id, data, updated_at) VALUES (?, ?, ?) ' +
    'ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  ).run(user_id, data, Date.now())
  return { ok: true, value: true }
}
/** Every OTHER member's Ather garden, by quarter, with their name. Empty outside a cluster. */
export function mateGardens(user_id: string): Partial<Record<Quarter, { name: string | null; data: string; updated_at: number }>> {
  const me = memberRow(user_id)
  if (!me) return {}
  const rows = accountsDb().prepare(`
    SELECT m.quarter, a.username AS name, g.data, g.updated_at FROM cluster_members m
    JOIN cluster_gardens g ON g.user_id = m.user_id LEFT JOIN accounts a ON a.user_id = m.user_id
    WHERE m.cluster_id = ? AND m.user_id != ?
  `).all(me.cluster_id, user_id) as { quarter: Quarter; name: string | null; data: string; updated_at: number }[]
  const out: Partial<Record<Quarter, { name: string | null; data: string; updated_at: number }>> = {}
  for (const r of rows) out[r.quarter] = { name: r.name, data: r.data, updated_at: r.updated_at }
  return out
}

/** Every OTHER member's snapshot, by quarter. Empty outside a cluster. */
export function matePlotSnapshots(user_id: string): Partial<Record<Quarter, { data: string; updated_at: number }>> {
  const me = memberRow(user_id)
  if (!me) return {}
  const rows = accountsDb().prepare(`
    SELECT m.quarter, p.data, p.updated_at FROM cluster_members m
    JOIN cluster_plots p ON p.user_id = m.user_id
    WHERE m.cluster_id = ? AND m.user_id != ?
  `).all(me.cluster_id, user_id) as { quarter: Quarter; data: string; updated_at: number }[]
  const out: Partial<Record<Quarter, { data: string; updated_at: number }>> = {}
  for (const r of rows) out[r.quarter] = { data: r.data, updated_at: r.updated_at }
  return out
}

// ── Awake or away (2026-09-24): a mate's gate station goes dormant while they are not in the world ──
// Alex: *"the gate station… should go dormant if the player is offline."* Each keeper's game pings
// `here` while it is open and visible; the reply says which of their MATES pinged recently. It is a
// lamp's business only — the ground is a function of the slots and nothing else (clusters.ts header,
// *folded once, holds*), so nothing that reads this may add, grey or remove a single block.

/** A mate counts as awake this long after their last ping (the client pings every minute). */
export const AWAKE_MS = 3 * 60_000

/** I am in the world now. Returns each OTHER member's quarter → awake, or null outside a cluster. */
export function markHere(user_id: string, now = Date.now()): Partial<Record<Quarter, boolean>> | null {
  const me = memberRow(user_id)
  if (!me) return null
  const d = accountsDb()
  d.prepare('INSERT INTO cluster_seen (user_id, seen_at) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET seen_at = excluded.seen_at')
    .run(user_id, now)
  const rows = d.prepare(`
    SELECT m.quarter, s.seen_at FROM cluster_members m
    LEFT JOIN cluster_seen s ON s.user_id = m.user_id
    WHERE m.cluster_id = ? AND m.user_id != ?
  `).all(me.cluster_id, user_id) as { quarter: Quarter; seen_at: number | null }[]
  const out: Partial<Record<Quarter, boolean>> = {}
  for (const r of rows) out[r.quarter] = r.seen_at !== null && now - r.seen_at <= AWAKE_MS
  return out
}

// ── BETA M161: the cluster's one Wilds ledger (open/ather/cluster-ledger.ts carries the shape and the union) ──────────────────
// Members only, and only YOUR cluster's: the session says who you are, nothing in the body names a cluster. What you send is
// folded in (union of cleared zones, the higher clue count; s2: the later retake per zone, lost zones, the settlement infection),
// and the cluster's whole record comes back. s2: `by` (kept in the row, never sent) = when each member first sent since she
// joined: that first send merges the infection by the JOIN rule (better state per place), every later one as in the cluster.
// s2b (prod 11-28): `seen` (also kept in the row, never sent) = the newest join stamp her last reply showed her (a send carrying her
// infection; the reply is the whole record, which she adopts).
// A send she made before she had seen ANOTHER member's join is merged by the JOIN rule too: her save still holds what she had
// before that join (B joins first, A's join lands, B's next send still says s90-3 lost), so her old loss cannot read as a new one.
/** BETA M306: the owner's Reset Wilds (M180) of a keeper who stands in a cluster resets the cluster's ONE Wilds record too (it IS
 *  her Wilds while she is in), and stamps `reset` (kept in the row, never sent) so a send holding the old Wilds (a mate's save, her
 *  own still-open page) cannot put it back: clusterLedger cuts every send by it (cluster-ledger.ts ledgerSince). The join stamps
 *  (`by`, `seen`) are kept, so no one's next send reads as a join. Returns the cluster id, or null = she stands in none. */
export function resetClusterWilds(user_id: string, now = Date.now()): string | null {
  const me = memberRow(user_id)
  if (!me) return null
  const d = accountsDb()
  const row = d.prepare('SELECT data FROM cluster_ledgers WHERE cluster_id = ?').get(me.cluster_id) as { data: string } | undefined
  let by: unknown = {}, seen: unknown = {}
  if (row) { try { const raw = JSON.parse(row.data) as { by?: unknown; seen?: unknown }; by = raw.by ?? {}; seen = raw.seen ?? {} } catch { /* a bad row: start clean */ } }
  d.prepare(
    'INSERT INTO cluster_ledgers (cluster_id, data, updated_at) VALUES (?, ?, ?) ' +
    'ON CONFLICT(cluster_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  ).run(me.cluster_id, JSON.stringify({ ...emptyLedger(), by, seen, reset: now }), now)
  return me.cluster_id
}

export function clusterLedger(user_id: string, mine: ClusterLedger | null, now = Date.now()): Result<ClusterLedger> {
  const me = memberRow(user_id)
  if (!me) return fail('You do not stand in a cluster')
  const d = accountsDb()
  const row = d.prepare('SELECT data FROM cluster_ledgers WHERE cluster_id = ?').get(me.cluster_id) as { data: string } | undefined
  let had: ClusterLedger = emptyLedger(), by: Record<string, number> = {}, seen: Record<string, number> = {}, reset: number | null = null
  if (row) {
    try {
      const raw = JSON.parse(row.data) as { by?: unknown }
      had = parseLedger(raw) ?? had
      if (raw.by && typeof raw.by === 'object') for (const [k, t] of Object.entries(raw.by)) if (typeof t === 'number' && Number.isFinite(t)) by[k] = t
      const rs = (raw as { seen?: unknown }).seen
      if (rs && typeof rs === 'object') for (const [k, t] of Object.entries(rs)) if (typeof t === 'number' && Number.isFinite(t)) seen[k] = t
      const rr = (raw as { reset?: unknown }).reset; if (typeof rr === 'number' && Number.isFinite(rr)) reset = rr   // M306
    } catch { /* a bad row reads as empty; the next send rewrites it */ }
  }
  const joined = (d.prepare('SELECT joined_at FROM cluster_members WHERE user_id = ?').get(user_id) as { joined_at: number } | undefined)?.joined_at ?? 0
  // her join stamp is spent only by a send that carries her infection (a send before her season loaded carries none)
  const first = !(by[user_id] !== undefined && by[user_id] >= joined)
  const behind = Object.entries(by).some(([k, t]) => k !== user_id && t > (seen[user_id] ?? -Infinity))   // s2b: another's join she has not seen
  const join = first || behind
  const stamp = !!mine?.infect && first   // only her FIRST send spends her join (a catch-up never re-stamps, or every send would be a join)
  const next = mine ? unionLedger(had, reset === null ? mine : ledgerSince(mine, reset), join) : had   // M306: nothing from before a Reset Wilds
  const ms = membersOf(me.cluster_id), keep = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).filter(([k]) => ms.includes(k)))
  if (stamp) by = keep({ ...by, [user_id]: Math.max(now, joined) })
  const top = Math.max(0, ...Object.values(by)), look = !!mine?.infect && seen[user_id] !== top   // the stamps' own clock, never `now`
  if (look) seen = keep({ ...seen, [user_id]: top })
  if (!row || JSON.stringify(next) !== JSON.stringify(had) || stamp || look) {
    d.prepare(
      'INSERT INTO cluster_ledgers (cluster_id, data, updated_at) VALUES (?, ?, ?) ' +
      'ON CONFLICT(cluster_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
    ).run(me.cluster_id, JSON.stringify({ ...next, by, seen, ...(reset === null ? {} : { reset }) }), now)
  }
  return { ok: true, value: next }
}
