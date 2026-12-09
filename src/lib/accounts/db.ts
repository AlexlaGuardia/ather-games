// ── ather.games accounts store ────────────────────────────────────────────────
//
// The first real datastore in this app. Accounts + friends are genuinely relational
// (lookup by google sub, by username, uniqueness, bidirectional edges), which is where the
// house file-JSON style gets awkward — so this is sqlite.
//
// ⚠ DEVIATION FROM ACCOUNTS_SPEC: the spec called for `better-sqlite3`. This box runs Node
// 24, which ships `node:sqlite` (DatabaseSync) in core — same synchronous single-file API,
// zero npm dependency, no node-gyp native build to keep alive across Node upgrades. Node
// still prints one ExperimentalWarning for the module at load; that is the whole cost.
//
// Single PM2 process owns this file, so the in-process synchronous model is exactly right
// and there is no cross-process locking to think about. The WS server never opens it (the
// Next↔WS bridge is a signed JWT, by design) — keep it that way.

import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

export interface Account {
  user_id: string
  google_sub: string
  email: string | null
  username: string | null
  character_id: string | null
  avatar: string | null
  created_at: number
}

export const USERNAME_RE = /^[a-zA-Z0-9_]{3,16}$/

// Names that must never belong to a person: 'player'/'wanderer' are the anonymous defaults
// rendered elsewhere in the app, the rest would let someone impersonate the house.
const RESERVED = new Set(['player', 'wanderer', 'admin', 'administrator', 'mod', 'moderator', 'system', 'ather', 'athergames', 'root', 'null', 'undefined'])

const DATA_DIR = join(process.cwd(), 'data')
// M488: dev servers (tools/devshared.sh, devwin.sh --own) set ACCOUNTS_DB_PATH to data/accounts-dev.db so a dev
// sign-in can never write the live accounts.db. Prod pm2 sets nothing, so prod keeps data/accounts.db.
const DB_PATH = process.env.ACCOUNTS_DB_PATH || join(DATA_DIR, 'accounts.db')

let _db: DatabaseSync | null = null

function db(): DatabaseSync {
  if (_db) return _db
  mkdirSync(DATA_DIR, { recursive: true })
  mkdirSync(dirname(DB_PATH), { recursive: true })
  const d = new DatabaseSync(DB_PATH)
  d.exec(SCHEMA)
  migrateSaves(d)
  migrateClusters(d)
  _db = d
  return d
}

/** M12 (docs/M12-cloud-save.md §1): additive columns on `saves` for the open world's rev/CAS + write lease.
 *  Idempotent (PRAGMA first), runs on every open, never touches existing rows' data. */
function migrateSaves(d: DatabaseSync): void {
  const have = new Set((d.prepare('PRAGMA table_info(saves)').all() as Array<{ name: string }>).map(c => c.name))
  if (!have.has('rev')) d.exec('ALTER TABLE saves ADD COLUMN rev INTEGER NOT NULL DEFAULT 0')
  if (!have.has('lease_device')) d.exec('ALTER TABLE saves ADD COLUMN lease_device TEXT')
  if (!have.has('lease_at')) d.exec('ALTER TABLE saves ADD COLUMN lease_at INTEGER')
}

/** BETA M188 s3 (canon 62a71de: a cluster may carry a name its keepers give it): additive `name` on `clusters`.
 *  Idempotent, never touches existing rows. NULL = not named yet. */
function migrateClusters(d: DatabaseSync): void {
  const have = new Set((d.prepare('PRAGMA table_info(clusters)').all() as Array<{ name: string }>).map(c => c.name))
  if (!have.has('name')) d.exec('ALTER TABLE clusters ADD COLUMN name TEXT')
}

const SCHEMA = `
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS accounts (
      user_id      TEXT PRIMARY KEY,
      google_sub   TEXT UNIQUE NOT NULL,
      email        TEXT,
      username     TEXT COLLATE NOCASE UNIQUE,
      character_id TEXT,
      avatar       TEXT,
      created_at   INTEGER NOT NULL
    );

    -- One row per friendship edge (requester -> target). Reads treat 'accepted' as
    -- bidirectional; 'pending' keeps its direction so the UI can split incoming/outgoing.
    CREATE TABLE IF NOT EXISTS friends (
      a_id       TEXT NOT NULL,
      b_id       TEXT NOT NULL,
      status     TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (a_id, b_id)
    );
    CREATE INDEX IF NOT EXISTS idx_friends_b ON friends(b_id);

    -- Cloud saves: one blob per (account, game). The client is authoritative while playing
    -- (localStorage) — this is the copy that survives the browser, keyed to the account so a
    -- keeper's garden follows them across devices. Stage 2 of per-keeper Home Plots (07-31).
    CREATE TABLE IF NOT EXISTS saves (
      user_id    TEXT NOT NULL,
      game       TEXT NOT NULL,
      data       TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, game)
    );

    -- ── Garden clusters (canon: game/shimmer-geography.md › GARDEN CLUSTERS; clusters.ts) ──────
    -- A cluster is ONE fold with four quarters. folded_by is a RECORD (who raised the barn), never
    -- a role: nothing reads it to grant anything. There is deliberately no column for a leader,
    -- owner or title, and no statement anywhere that removes a member other than themselves.
    CREATE TABLE IF NOT EXISTS clusters (
      cluster_id TEXT PRIMARY KEY,
      folded_by  TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    -- One quarter per member; UNIQUE(user_id) = a keeper stands in at most one cluster.
    -- seed/tier are the member's OWN plot, reported by their own client (offline-first).
    CREATE TABLE IF NOT EXISTS cluster_members (
      cluster_id TEXT NOT NULL,
      quarter    TEXT NOT NULL CHECK (quarter IN ('ne','nw','sw','se')),
      user_id    TEXT NOT NULL UNIQUE,
      seed       INTEGER NOT NULL DEFAULT 0,
      tier       INTEGER NOT NULL DEFAULT 0,
      joined_at  INTEGER NOT NULL,
      PRIMARY KEY (cluster_id, quarter)
    );
    -- When a member was last IN THE WORLD (their game pings while it is open and visible), so a
    -- mate's client can show that keeper's gate station dormant while they are away. A time, never
    -- a place: it says nothing about where they were. ⛔ Nothing here may change GROUND — canon's
    -- "folded once, holds" (clusters.ts): away dims a lamp, it never greys or removes a thing.
    CREATE TABLE IF NOT EXISTS cluster_seen (
      user_id TEXT PRIMARY KEY,
      seen_at INTEGER NOT NULL
    );
    -- An open quarter offered to one friend. Filled only when EVERY current member has consented
    -- (canon: you cannot give away someone else's corner) and the invitee accepts.
    CREATE TABLE IF NOT EXISTS cluster_offers (
      cluster_id  TEXT NOT NULL,
      quarter     TEXT NOT NULL CHECK (quarter IN ('ne','nw','sw','se')),
      invitee_id  TEXT NOT NULL,
      proposed_by TEXT NOT NULL,
      created_at  INTEGER NOT NULL,
      PRIMARY KEY (cluster_id, quarter)
    );
    CREATE TABLE IF NOT EXISTS cluster_consents (
      cluster_id TEXT NOT NULL,
      quarter    TEXT NOT NULL,
      member_id  TEXT NOT NULL,
      PRIMARY KEY (cluster_id, quarter, member_id)
    );
    -- A member's plot, as the last picture their own client uploaded (cluster phase 3). One-way:
    -- the keeper's browser is the only place the garden is written; this is what their mates see,
    -- read-only. Only a CURRENT member can write one, only their cluster-mates can read it, and it
    -- goes with the corner (takeBackCorner) and with the account.
    CREATE TABLE IF NOT EXISTS cluster_plots (
      user_id    TEXT PRIMARY KEY,
      data       TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    -- The open world's version (2026-11-15): a member's Ather plot as the squares they hold (ather/garden-snapshot.ts).
    -- Same rules as cluster_plots: only a current member writes, only their mates read, it leaves with the corner.
    CREATE TABLE IF NOT EXISTS cluster_gardens (
      user_id    TEXT PRIMARY KEY,
      data       TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    -- BETA M161 (canon 4bdec6b, one clear = one step for all): the cluster's ONE Wilds ledger (open/ather/cluster-ledger.ts):
    -- cleared zones + the clue count, grow-only (union). Every member's client sends its own and writes the reply into its own
    -- save, so leaving keeps it all. Goes with the cluster record when nobody stands in it any more.
    CREATE TABLE IF NOT EXISTS cluster_ledgers (
      cluster_id TEXT PRIMARY KEY,
      data       TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    -- BETA M188 s4: brewings posted to the Chordstone (brewings.ts). A host schedules one (a time, public or private,
    -- the potion, which of its steps keepers may sign up for); a seat is one keeper on one open step = their RSVP, live
    -- until \`at\`. door_* = what the host's own client posts in the last minutes (its chord code + plot id) so an RSVP
    -- holder's map door can take them to the host's garden. Read only by the brewing's seat holders.
    CREATE TABLE IF NOT EXISTS brewings (
      brewing_id TEXT PRIMARY KEY,
      host_id    TEXT NOT NULL,
      potion     TEXT NOT NULL,
      at         INTEGER NOT NULL,
      public     INTEGER NOT NULL DEFAULT 1,
      seats      TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      door_code  TEXT,
      door_look  TEXT
    );
    CREATE TABLE IF NOT EXISTS brewing_seats (
      brewing_id TEXT NOT NULL,
      step       INTEGER NOT NULL,
      user_id    TEXT NOT NULL,
      taken_at   INTEGER NOT NULL,
      PRIMARY KEY (brewing_id, step),
      UNIQUE (brewing_id, user_id)
    );
    -- BETA M228 s1: the Grand Exchange's ONE shared order book at Lingston (exchange.ts; rules: ather/exchange-rules.ts).
    -- Goods only. An open order holds its goods / Marks in the keeper's own save until cancelled; s1 does not match orders.
    CREATE TABLE IF NOT EXISTS exchange_orders (
      order_id   TEXT PRIMARY KEY,
      user_id    TEXT NOT NULL,
      side       TEXT NOT NULL,
      item       TEXT NOT NULL,
      n          INTEGER NOT NULL,
      price      INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    -- BETA M228b: the Exchange FILLS. Every fill (the 7-day stats + guide price read it; the clerks' farm cap counts it), the
    -- CLAIM BOX (what a fill paid a keeper, waiting at the counter; Marks under item '$marks'), and the clerks' dial / switch.
    CREATE TABLE IF NOT EXISTS exchange_fills (
      fill_id    INTEGER PRIMARY KEY AUTOINCREMENT,
      item       TEXT NOT NULL,
      n          INTEGER NOT NULL,
      price      INTEGER NOT NULL,
      buyer      TEXT NOT NULL,
      seller     TEXT NOT NULL,
      at         INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS exchange_fills_item_at ON exchange_fills(item, at);
    CREATE TABLE IF NOT EXISTS exchange_claims (
      user_id    TEXT NOT NULL,
      item       TEXT NOT NULL,
      n          INTEGER NOT NULL,
      PRIMARY KEY (user_id, item)
    );
    CREATE TABLE IF NOT EXISTS exchange_config (
      key        TEXT PRIMARY KEY,
      value      TEXT NOT NULL
    );
    -- BETA M233 s1: the Thistledown Fair's SMASH board (fair-smash.ts; rules: ather/fair-smash-rules.ts). One row per keeper
    -- per season (their best hit), and the day's tries per keeper.
    CREATE TABLE IF NOT EXISTS fair_smash (
      season     INTEGER NOT NULL,
      user_id    TEXT NOT NULL,
      best       INTEGER NOT NULL,
      spirit     TEXT NOT NULL,
      at         INTEGER NOT NULL,
      PRIMARY KEY (season, user_id)
    );
    CREATE TABLE IF NOT EXISTS fair_smash_tries (
      user_id    TEXT NOT NULL,
      day        TEXT NOT NULL,
      n          INTEGER NOT NULL,
      PRIMARY KEY (user_id, day)
    );
    -- BETA M233 s2: the Fair's DASH board (fair-dash.ts; rules: ather/fair-dash-rules.ts). One row per keeper per season: their
    -- best time AND the spirit + stats that ran it (the GHOST pool other keepers race against), and the day's races per keeper.
    CREATE TABLE IF NOT EXISTS fair_dash (
      season     INTEGER NOT NULL,
      user_id    TEXT NOT NULL,
      ms         INTEGER NOT NULL,
      spirit     TEXT NOT NULL,
      species    TEXT NOT NULL,
      element    TEXT NOT NULL,
      stats      TEXT NOT NULL,
      at         INTEGER NOT NULL,
      PRIMARY KEY (season, user_id)
    );
    CREATE TABLE IF NOT EXISTS fair_dash_tries (
      user_id    TEXT NOT NULL,
      day        TEXT NOT NULL,
      n          INTEGER NOT NULL,
      PRIMARY KEY (user_id, day)
    );
    -- BETA M233 s3: the Fair's CLASH tents (fair-clash.ts; rules: ather/fair-clash-rules.ts). No board: one row per keeper per
    -- tent per season she has WON (its whole line-up), so the tent's Marks prize pays once a season.
    CREATE TABLE IF NOT EXISTS fair_clash (
      season     INTEGER NOT NULL,
      user_id    TEXT NOT NULL,
      tent       INTEGER NOT NULL,
      level      TEXT NOT NULL,
      spirit     TEXT NOT NULL,
      at         INTEGER NOT NULL,
      PRIMARY KEY (season, user_id, tent)
    );
`

/** Our own stable id — deliberately NOT the google sub, so a provider can change later. */
export function newUserId(): string {
  return `u_${randomBytes(9).toString('hex')}`
}

/** First login creates the account; every later login just refreshes the google-side fields. */
export function upsertGoogleAccount(google_sub: string, email: string | null, avatar: string | null): Account {
  const d = db()
  const existing = d.prepare('SELECT * FROM accounts WHERE google_sub = ?').get(google_sub) as Account | undefined
  if (existing) {
    d.prepare('UPDATE accounts SET email = ?, avatar = ? WHERE user_id = ?').run(email, avatar, existing.user_id)
    return { ...existing, email, avatar }
  }
  const account: Account = {
    user_id: newUserId(),
    google_sub,
    email,
    username: null,
    character_id: null,
    avatar,
    created_at: Date.now(),
  }
  d.prepare(
    'INSERT INTO accounts (user_id, google_sub, email, username, character_id, avatar, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(account.user_id, account.google_sub, account.email, account.username, account.character_id, account.avatar, account.created_at)
  return account
}

export function getAccount(user_id: string): Account | null {
  return (db().prepare('SELECT * FROM accounts WHERE user_id = ?').get(user_id) as Account | undefined) ?? null
}

export function getAccountByUsername(username: string): Account | null {
  // COLLATE NOCASE on the column makes this case-insensitive, which is what the uniqueness
  // guarantee means — 'Alex' and 'alex' are the same person, not two.
  return (db().prepare('SELECT * FROM accounts WHERE username = ?').get(username) as Account | undefined) ?? null
}

export type NameCheck = { available: true } | { available: false; reason: string }

/** Shape + reserved + taken, in that order, so the caller can show one honest message. */
export function checkUsername(username: string, forUserId?: string): NameCheck {
  if (!USERNAME_RE.test(username)) return { available: false, reason: 'Letters, numbers, and underscores. 3-16 characters.' }
  if (RESERVED.has(username.toLowerCase())) return { available: false, reason: 'That name is reserved' }
  const held = getAccountByUsername(username)
  if (held && held.user_id !== forUserId) return { available: false, reason: 'Username taken' }
  return { available: true }
}

export type ClaimResult = { ok: true; account: Account } | { ok: false; error: string }

/**
 * Claim (or change) a username. Design call 3 is CLAIM-ONCE, CHANGEABLE RARELY — v1 allows a
 * change and does not rate-limit it; the leaderboard renders the current name either way, so
 * a later cooldown is additive. The UNIQUE index is the real guard: two people racing the
 * same free name means one INSERT wins and the other lands here as 'Username taken'.
 */
export function claimUsername(user_id: string, username: string, character_id?: string | null): ClaimResult {
  const check = checkUsername(username, user_id)
  if (!check.available) return { ok: false, error: check.reason }
  try {
    db().prepare('UPDATE accounts SET username = ?, character_id = COALESCE(?, character_id) WHERE user_id = ?')
      .run(username, character_id ?? null, user_id)
  } catch {
    return { ok: false, error: 'Username taken' }
  }
  const account = getAccount(user_id)
  return account ? { ok: true, account } : { ok: false, error: 'Account not found' }
}

// ── friends ───────────────────────────────────────────────────────────────────
//
// One row per friendship, stored in the direction it was requested (a_id asked b_id).
// 'accepted' is read as bidirectional; 'pending' keeps its direction so the UI can tell
// "you asked them" from "they asked you". That is the whole model — deliberately no
// blocking, no follows, no one-way edges.

export interface FriendRow {
  user_id: string
  username: string
  character_id: string | null
  status: string
  incoming: boolean
}

/** Everyone you are connected to or have a pending request with, in one list. */
export function listFriends(user_id: string): FriendRow[] {
  const rows = db().prepare(`
    SELECT a.user_id, a.username, a.character_id, f.status,
           -- "incoming" means they asked YOU and you have not answered. It is only
           -- meaningful while pending: once accepted the relationship is undirected, and
           -- reporting a direction there invites a caller to render one side as a request.
           CASE WHEN f.b_id = ? AND f.status = 'pending' THEN 1 ELSE 0 END AS incoming
    FROM friends f
    JOIN accounts a ON a.user_id = CASE WHEN f.a_id = ? THEN f.b_id ELSE f.a_id END
    WHERE (f.a_id = ? OR f.b_id = ?) AND a.username IS NOT NULL
    ORDER BY f.status, a.username COLLATE NOCASE
  `).all(user_id, user_id, user_id, user_id) as Array<Omit<FriendRow, 'incoming'> & { incoming: number }>
  return rows.map(r => ({ ...r, incoming: r.incoming === 1 }))
}

export type FriendResult = { ok: true; friend: FriendRow; accepted?: boolean } | { ok: false; error: string }

/**
 * Send a request by username.
 *
 * The one non-obvious rule: if THEY already asked YOU, this accepts instead of opening a
 * second edge pointing the other way. Two people adding each other at the same time is a
 * normal thing to do, and it should mean "you are friends", not "you each have a pending
 * request from someone you already asked".
 */
export function addFriend(user_id: string, username: string): FriendResult {
  const target = getAccountByUsername(username)
  if (!target || !target.username) return { ok: false, error: 'No player by that name' }
  if (target.user_id === user_id) return { ok: false, error: 'You cannot add yourself' }

  const d = db()
  const existing = d.prepare(
    'SELECT a_id, b_id, status FROM friends WHERE (a_id = ? AND b_id = ?) OR (a_id = ? AND b_id = ?)',
  ).get(user_id, target.user_id, target.user_id, user_id) as { a_id: string; b_id: string; status: string } | undefined

  const row = (status: string, incoming: boolean): FriendRow => ({
    user_id: target.user_id, username: target.username!, character_id: target.character_id, status, incoming,
  })

  if (existing) {
    if (existing.status === 'accepted') return { ok: false, error: 'Already friends' }
    // They asked first — meeting in the middle accepts.
    if (existing.a_id === target.user_id) {
      d.prepare('UPDATE friends SET status = ? WHERE a_id = ? AND b_id = ?').run('accepted', target.user_id, user_id)
      return { ok: true, friend: row('accepted', false), accepted: true }
    }
    return { ok: false, error: 'Request already sent' }
  }

  d.prepare('INSERT INTO friends (a_id, b_id, status, created_at) VALUES (?, ?, ?, ?)')
    .run(user_id, target.user_id, 'pending', Date.now())
  return { ok: true, friend: row('pending', false) }
}

/** Accept a request that was sent TO you. Accepting one you sent is not a thing. */
export function acceptFriend(user_id: string, otherId: string): boolean {
  const res = db().prepare(
    "UPDATE friends SET status = 'accepted' WHERE a_id = ? AND b_id = ? AND status = 'pending'",
  ).run(otherId, user_id)
  return Number(res.changes) > 0
}

/** Remove, decline, or cancel — all the same operation on an undirected relationship. */
export function removeFriend(user_id: string, otherId: string): boolean {
  const res = db().prepare(
    'DELETE FROM friends WHERE (a_id = ? AND b_id = ?) OR (a_id = ? AND b_id = ?)',
  ).run(user_id, otherId, otherId, user_id)
  return Number(res.changes) > 0
}

/** Are these two actually friends? The gate every invite and garden visit has to pass. */
export function areFriends(a: string, b: string): boolean {
  const row = db().prepare(
    "SELECT 1 FROM friends WHERE status = 'accepted' AND ((a_id = ? AND b_id = ?) OR (a_id = ? AND b_id = ?))",
  ).get(a, b, b, a)
  return !!row
}

/**
 * Right to erasure, and it is a real delete — the account row and every friend edge that
 * mentions it, gone. Nothing here is soft-deleted or tombstoned, because a privacy page
 * that says "we delete it" and a DB that keeps a shadow copy is a lie with extra steps.
 *
 * NOT covered (and the privacy page says so): the garden save, which lives in the player's
 * own browser and was never ours to delete, and any arcade score rows, which are keyed by a
 * derived id in a public daily board — those age out with the board.
 */
export interface SaveRow { data: string; updated_at: number }

export function getSave(user_id: string, game: string): SaveRow | null {
  const row = db().prepare('SELECT data, updated_at FROM saves WHERE user_id = ? AND game = ?').get(user_id, game) as SaveRow | undefined
  return row ?? null
}

export function putSave(user_id: string, game: string, data: string): void {
  db().prepare(
    'INSERT INTO saves (user_id, game, data, updated_at) VALUES (?, ?, ?, ?) ' +
    'ON CONFLICT(user_id, game) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  ).run(user_id, game, data, Date.now())
}

// ── the open world's save (game = 'open'): revision + compare-and-swap + write lease ─────────────────────────
export const OPEN_GAME = 'open'
export const OPEN_LEASE_MS = 10 * 60 * 1000

export interface OpenSaveRow { data: string; rev: number; lease_device: string | null; lease_at: number | null }

export function getOpenSave(user_id: string): OpenSaveRow | null {
  const row = db().prepare('SELECT data, rev, lease_device, lease_at FROM saves WHERE user_id = ? AND game = ?')
    .get(user_id, OPEN_GAME) as OpenSaveRow | undefined
  return row ?? null
}

/** Compare and swap. Returns the new rev, or null = stale (someone wrote first). One UPDATE, so atomic.
 *  INSERT only when there is no row and base_rev = 0. A successful write also refreshes the writer's lease. */
export function casOpenSave(user_id: string, base_rev: number, data: string, device: string | null = null): number | null {
  const d = db()
  const now = Date.now()
  const res = d.prepare(
    'UPDATE saves SET data = ?, rev = rev + 1, updated_at = ?, lease_device = COALESCE(?, lease_device), lease_at = CASE WHEN ? IS NULL THEN lease_at ELSE ? END ' +
    'WHERE user_id = ? AND game = ? AND rev = ?',
  ).run(data, now, device, device, now, user_id, OPEN_GAME, base_rev)
  if (Number(res.changes) > 0) return base_rev + 1
  if (base_rev !== 0) return null
  try {
    d.prepare('INSERT INTO saves (user_id, game, data, updated_at, rev, lease_device, lease_at) VALUES (?, ?, ?, ?, 1, ?, ?)')
      .run(user_id, OPEN_GAME, data, now, device, device ? now : null)
    return 1
  } catch { return null }   // row appeared between the UPDATE and the INSERT: stale
}

/** Take the write lease for `device`. False when no row exists yet (the first push claims it). */
export function takeOpenLease(user_id: string, device: string): boolean {
  const res = db().prepare('UPDATE saves SET lease_device = ?, lease_at = ? WHERE user_id = ? AND game = ?')
    .run(device, Date.now(), user_id, OPEN_GAME)
  return Number(res.changes) > 0
}

/** Does another device hold a LIVE (unexpired) lease? */
export function leaseHeldByOther(row: Pick<OpenSaveRow, 'lease_device' | 'lease_at'>, device: string, now = Date.now()): boolean {
  return !!row.lease_device && row.lease_device !== device && row.lease_at !== null && now - row.lease_at < OPEN_LEASE_MS
}

/** BETA M496: the tables OTHER modules create lazily on this same handle (Magi: magi-collection / magi-decks / magi-store;
 *  the Marks purse: purse.ts), every row keyed to ONE account by `user_id`. They may not exist yet on a given DB, so each is
 *  deleted only when sqlite_master has it. A new per-player table belongs here (accounts.test.ts › erasure sweeps every
 *  table for the deleted id and fails on any row left). */
export const LAZY_PLAYER_TABLES = [
  'magi_cards', 'magi_packets', 'magi_decks', 'magi_deck_current', 'magi_deck_list', 'magi_store_buys', 'magi_sleeves', 'magi_profile', 'magi_daily',
  'purses', 'purse_tables', 'purse_moves', 'purse_migrations', 'purse_anomalies',
] as const
/** what a deleted account's side of a two-party record becomes (exchange_fills buyer/seller, clusters.folded_by).
 *  A user_id is `u_<hex>` and the clerks are `co:*`, so this never collides with a live party. */
export const ERASED_PARTY = 'gone'

export function deleteAccount(user_id: string): boolean {
  const d = db()
  // One transaction: an erasure lands whole or not at all (M496: it used to be ~20 separate statements).
  d.exec('BEGIN IMMEDIATE')
  try {
    const ok = eraseAccount(d, user_id)
    d.exec('COMMIT')
    return ok
  } catch (e) { d.exec('ROLLBACK'); throw e }
}

function eraseAccount(d: DatabaseSync, user_id: string): boolean {
  const have = new Set((d.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map(r => r.name))
  for (const t of LAZY_PLAYER_TABLES) if (have.has(t)) d.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user_id)
  // Two-party records keep the OTHER keeper's side (their fill stays in the 7-day stats and their own history); only this
  // account's side is anonymised. A clerk fill (co:*) keeps the clerk.
  d.prepare('UPDATE exchange_fills SET buyer = ? WHERE buyer = ?').run(ERASED_PARTY, user_id)
  d.prepare('UPDATE exchange_fills SET seller = ? WHERE seller = ?').run(ERASED_PARTY, user_id)
  d.prepare('DELETE FROM friends WHERE a_id = ? OR b_id = ?').run(user_id, user_id)
  // Erasure takes the keeper's corner back exactly as they could themselves (clusters.ts):
  // their quarter goes, every offer TO them goes, their consents go. The rest stand.
  const mine = d.prepare('SELECT cluster_id FROM cluster_members WHERE user_id = ?').get(user_id) as { cluster_id: string } | undefined
  d.prepare('DELETE FROM cluster_members WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM cluster_offers WHERE invitee_id = ? OR proposed_by = ?').run(user_id, user_id)
  // M496: a cluster with nobody left in it is nothing (takeBackCorner's rule): its record, ledger, offers and consents go.
  if (mine && !d.prepare('SELECT 1 FROM cluster_members WHERE cluster_id = ?').get(mine.cluster_id)) {
    for (const t of ['cluster_offers', 'cluster_consents', 'clusters', 'cluster_ledgers']) d.prepare(`DELETE FROM ${t} WHERE cluster_id = ?`).run(mine.cluster_id)
  }
  // A cluster the others still stand in keeps standing; `folded_by` is a record nothing decides on, so it is anonymised.
  d.prepare('UPDATE clusters SET folded_by = ? WHERE folded_by = ?').run(ERASED_PARTY, user_id)
  d.prepare('DELETE FROM cluster_consents WHERE member_id = ?').run(user_id)
  d.prepare('DELETE FROM cluster_plots WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM cluster_gardens WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM cluster_seen WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM brewing_seats WHERE user_id = ? OR brewing_id IN (SELECT brewing_id FROM brewings WHERE host_id = ?)').run(user_id, user_id)
  d.prepare('DELETE FROM brewings WHERE host_id = ?').run(user_id)
  d.prepare('DELETE FROM exchange_orders WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM exchange_claims WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM fair_smash WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM fair_smash_tries WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM fair_dash WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM fair_dash_tries WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM fair_clash WHERE user_id = ?').run(user_id)
  d.prepare('DELETE FROM saves WHERE user_id = ?').run(user_id)
  const res = d.prepare('DELETE FROM accounts WHERE user_id = ?').run(user_id)
  return Number(res.changes) > 0
}

/** The shared handle, for the stores that live beside accounts (clusters.ts). Same file, one schema. */
export function accountsDb(): DatabaseSync { return db() }

/** Test/maintenance seam — lets an oracle point the module at a scratch file.
 *  Runs the SAME schema as db() — it used to carry its own trimmed copy, which silently
 *  lacked the `saves` table the day that table was added. One schema, two doors. */
export function _openAt(path: string): DatabaseSync {
  const d = new DatabaseSync(path)
  _db = d
  d.exec(SCHEMA)
  migrateSaves(d)
  migrateClusters(d)
  return d
}
