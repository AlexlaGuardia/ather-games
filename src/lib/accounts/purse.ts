// ── THE ONE MARKS PURSE (BETA M368 s3, Alex 12-02: "one shared Marks purse for cards + keeper"; canon: one coin across every game).
// One row per ACCOUNT on the server; the server is the authority. The Magi table reads, spends and earns through
// /api/purse, and the keeper's ledger (open world, trade-ui.tsx › useLedger) mirrors it: the ledger's own `marks` is a
// copy of this balance, never a second home for it.
//
// Rules this module owns (purse.test.ts holds each one, mutation-checked):
//   · the balance NEVER goes below zero: every debit is one conditional UPDATE (`WHERE marks >= ?`), so a short purse
//     changes nothing and the caller is told no.
//   · a migration (a local balance poured in once: the old browser Magi purse, a keeper's pre-purse ledger) is keyed by
//     its SOURCE in purse_migrations (PRIMARY KEY user_id+source): the second pour of the same source is refused.
//   · a Magi buy-in is checked here (stake <= balance) and debited in the same transaction that opens the table row.
//   · a table settles ONCE (settled flag flipped in the same transaction as the credit), so a winner is paid once.
// Run: npx tsx src/lib/accounts/purse.test.ts
import type { DatabaseSync } from 'node:sqlite'
import { accountsDb } from './db'
import { TAVERN_TABLE_PREFIX, tavernOfTable, tavernSeat } from '../magi-taverns'

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

import { PRIZE_FLOOR, PRIZE_SCORE_RATE, SCORE_CAP, TABLE_SEATS, STAKES, payout } from '../purse-rules'
export { PRIZE_FLOOR, PRIZE_SCORE_RATE, SCORE_CAP, TABLE_SEATS, STAKES, payout }

/** largest |delta| a keeper move may NAME (a malformed-body guard; what is CREDITED is bounded far lower, below) */
export const MAX_MOVE = 10_000_000
/** the old browser Magi purse pours in at most this (a faucet of tens per hand; a once-only door, still bounded) */
export const MAGI_LOCAL_CAP = 100_000

// ── M372 PURSE HARDENING. The open-world ledger is client-authoritative, so /api/purse op:'move' used to credit whatever the
// client named (<= MAX_MOVE): one fetch minted Marks that are staked against OTHER players at Magi tables. Credits are now
// bounded by what the game can really pay (measured 12-02 from the game code, numbers in board/rows/M372.md):
//   · largest legit single credit = the tycoon's away catch-up at its cap: 8 h (MAX_CATCHUP_MIN) x 1,092 Marks/min (best
//     5-building set, all tier 2: 3 mines + smithy + manalic shop) = 524,160. Next: a tier-2 manalic shop sold back 108,000;
//     trade contracts / Corkhouse / clash prizes are tens of thousands at most. Magi winnings settle via settle(), not here.
//   · realistic max earn in an hour = one away catch-up (524k) + steady tycoon 65,520/h + contracts/sales: ~0.7M.
// Over-cap credits are CLAMPED (the reply says `clamped`, the mirror snaps to the server number) and written to
// purse_anomalies. Debits stay uncapped (balance-checked). The OWNER (ather_owner cookie, checked in the route) bypasses.
/** largest credit one move may land (the away catch-up 524,160 + headroom for the mirror summing changes into one move) */
export const MOVE_CREDIT_CAP = 750_000
/** rolling hour: the NET of an account's moves (credits minus debits) may not pass this (~2x the realistic hour) */
export const HOUR_CREDIT_BUDGET = 1_500_000
export const HOUR_MS = 3_600_000
/** the one-time keeper ledger pour lands at most this; a pour above POUR_LOG_AT is logged (never refused) */
export const POUR_CAP = 3_000_000
export const POUR_LOG_AT = 500_000

let _ready: DatabaseSync | null = null
function db(): DatabaseSync {
  const d = accountsDb()
  if (_ready === d) return d
  d.exec(`
    CREATE TABLE IF NOT EXISTS purses (
      user_id TEXT PRIMARY KEY,
      marks INTEGER NOT NULL DEFAULT 0 CHECK (marks >= 0),
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS purse_migrations (
      user_id TEXT NOT NULL,
      source TEXT NOT NULL,
      amount INTEGER NOT NULL,
      at INTEGER NOT NULL,
      PRIMARY KEY (user_id, source)
    );
    CREATE TABLE IF NOT EXISTS purse_tables (
      user_id TEXT NOT NULL,
      table_id TEXT NOT NULL,
      stake INTEGER NOT NULL,
      settled INTEGER NOT NULL DEFAULT 0,
      paid INTEGER NOT NULL DEFAULT 0,
      at INTEGER NOT NULL,
      PRIMARY KEY (user_id, table_id)
    );
    CREATE TABLE IF NOT EXISTS purse_moves (
      user_id TEXT NOT NULL,
      at INTEGER NOT NULL,
      n INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS purse_moves_user_at ON purse_moves (user_id, at);
    CREATE TABLE IF NOT EXISTS purse_anomalies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      credited INTEGER NOT NULL,
      source TEXT NOT NULL,
      at INTEGER NOT NULL
    );`)
  _ready = d
  return d
}

function tx<T>(fn: (d: DatabaseSync) => T): T {
  const d = db()
  d.exec('BEGIN IMMEDIATE')
  try { const v = fn(d); d.exec('COMMIT'); return v } catch (e) { d.exec('ROLLBACK'); throw e }
}

const whole = (n: unknown): number | null => {
  const v = Number(n)
  return Number.isFinite(v) && Number.isInteger(v) ? v : null
}

function ensure(d: DatabaseSync, user_id: string) {
  d.prepare('INSERT OR IGNORE INTO purses (user_id, marks, updated_at) VALUES (?, 0, ?)').run(user_id, Date.now())
}
function bal(d: DatabaseSync, user_id: string): number {
  const r = d.prepare('SELECT marks FROM purses WHERE user_id = ?').get(user_id) as { marks: number } | undefined
  return r ? Number(r.marks) : 0
}
function credit(d: DatabaseSync, user_id: string, n: number) {
  ensure(d, user_id)
  d.prepare('UPDATE purses SET marks = marks + ?, updated_at = ? WHERE user_id = ?').run(n, Date.now(), user_id)
}
/** the one debit: conditional on the balance covering it. false = nothing changed. */
function debit(d: DatabaseSync, user_id: string, n: number): boolean {
  ensure(d, user_id)
  const r = d.prepare('UPDATE purses SET marks = marks - ?, updated_at = ? WHERE user_id = ? AND marks >= ?').run(n, Date.now(), user_id, n)
  return Number(r.changes) === 1
}

export interface PurseView { marks: number; migrated: string[] }

export function getPurse(user_id: string): PurseView {
  const d = db()
  const migrated = (d.prepare('SELECT source FROM purse_migrations WHERE user_id = ? ORDER BY at').all(user_id) as unknown as { source: string }[]).map(r => r.source)
  return { marks: bal(d, user_id), migrated }
}

/** a legal migration source: `magi:local` (the old browser Magi purse) or `keeper:<scoped ledger key>` */
export function legalSource(s: unknown): s is string {
  return typeof s === 'string' && /^(magi:local|keeper:[A-Za-z0-9:._-]{1,160})$/.test(s)
}

/** Pour a local balance in, ONCE per source. A repeat answers the purse unchanged with `already: true`. */
export function migrate(user_id: string, source: string, amount: unknown): Result<{ marks: number; added: number; already: boolean; clamped: boolean }> {
  if (!legalSource(source)) return { ok: false, error: 'Unknown source.' }
  const asked = whole(amount)
  if (asked === null || asked < 0 || asked > MAX_MOVE) return { ok: false, error: 'Amount must be a whole number of Marks.' }
  // M372: a pour is once-only already; it is also CLAMPED to its cap (not refused: the keeper keeps the capped part), and a
  // big one is logged to purse_anomalies so a minted ledger shows up.
  const cap = source === 'magi:local' ? MAGI_LOCAL_CAP : POUR_CAP
  const n = Math.min(asked, cap)
  return tx(d => {
    const r = d.prepare('INSERT OR IGNORE INTO purse_migrations (user_id, source, amount, at) VALUES (?, ?, ?, ?)').run(user_id, source, n, Date.now())
    if (Number(r.changes) !== 1) { ensure(d, user_id); return { ok: true as const, value: { marks: bal(d, user_id), added: 0, already: true, clamped: false } } }
    credit(d, user_id, n)
    if (n < asked || asked > POUR_LOG_AT) anomaly(d, user_id, asked, n, `pour:${source}`, Date.now())
    return { ok: true as const, value: { marks: bal(d, user_id), added: n, already: false, clamped: n < asked } }
  })
}

function anomaly(d: DatabaseSync, user_id: string, amount: number, credited: number, source: string, at: number) {
  d.prepare('INSERT INTO purse_anomalies (user_id, amount, credited, source, at) VALUES (?, ?, ?, ?, ?)').run(user_id, amount, credited, source, at)
}

export interface Anomaly { user_id: string; amount: number; credited: number; source: string; at: number }
/** the logged over-cap credits / big pours, newest first (owner tooling + tests) */
export function anomalies(user_id?: string, limit = 50): Anomaly[] {
  const d = db()
  const rows = user_id
    ? d.prepare('SELECT user_id, amount, credited, source, at FROM purse_anomalies WHERE user_id = ? ORDER BY id DESC LIMIT ?').all(user_id, limit)
    : d.prepare('SELECT user_id, amount, credited, source, at FROM purse_anomalies ORDER BY id DESC LIMIT ?').all(limit)
  return (rows as unknown as Anomaly[]).map(r => ({ ...r, amount: Number(r.amount), credited: Number(r.credited), at: Number(r.at) }))
}

/** the net of this account's moves in the last hour (credits minus debits) */
function hourNet(d: DatabaseSync, user_id: string, now: number): number {
  d.prepare('DELETE FROM purse_moves WHERE user_id = ? AND at <= ?').run(user_id, now - HOUR_MS)
  const r = d.prepare('SELECT COALESCE(SUM(n), 0) AS s FROM purse_moves WHERE user_id = ? AND at > ?').get(user_id, now - HOUR_MS) as { s: number }
  return Number(r.s)
}

export interface MoveOpts { owner?: boolean; now?: number }

/** A keeper's move (the open world earns or spends): +n earns (clamped to MOVE_CREDIT_CAP and the hour's budget, unless
 *  the owner), -n spends if covered. `credited` = what actually landed; `clamped` = less than asked (logged). */
export function move(user_id: string, delta: unknown, opts: MoveOpts = {}): Result<{ marks: number; credited: number; clamped: boolean }> {
  const n = whole(delta)
  if (n === null || Math.abs(n) > MAX_MOVE) return { ok: false, error: 'Delta must be a whole number of Marks.' }
  const now = opts.now ?? Date.now()
  return tx(d => {
    let credited = 0
    if (n > 0) {
      credited = n
      if (!opts.owner) {
        const room = Math.max(0, HOUR_CREDIT_BUDGET - hourNet(d, user_id, now))
        credited = Math.min(n, MOVE_CREDIT_CAP, room)
        if (credited < n) anomaly(d, user_id, n, credited, n > MOVE_CREDIT_CAP ? 'move:cap' : 'move:hour', now)
      }
      if (credited > 0) credit(d, user_id, credited)
    } else if (n < 0 && !debit(d, user_id, -n)) return { ok: false as const, error: 'Not enough Marks.' }
    if (!opts.owner && n !== 0) d.prepare('INSERT INTO purse_moves (user_id, at, n) VALUES (?, ?, ?)').run(user_id, now, n > 0 ? credited : n)
    ensure(d, user_id)
    return { ok: true as const, value: { marks: bal(d, user_id), credited, clamped: credited < Math.max(0, n) } }
  })
}

/** Spend at the Magi table (a collection unlock). Refused, unchanged, when short. */
export function spend(user_id: string, amount: unknown): Result<{ marks: number }> {
  const n = whole(amount)
  if (n === null || n < 1 || n > MAX_MOVE) return { ok: false, error: 'Amount must be a whole number of Marks.' }
  return move(user_id, -n)
}

const legalTable = (t: unknown): t is string => typeof t === 'string' && /^[A-Za-z0-9:._-]{4,80}$/.test(t)

/** Sit down: the buy-in is checked against the balance and debited with the table row, in one transaction. */
export function buyIn(user_id: string, table_id: unknown, stake: unknown): Result<{ marks: number; stake: number }> {
  if (!legalTable(table_id)) return { ok: false, error: 'Bad table.' }
  const s = whole(stake)
  if (s === null || !(STAKES as readonly number[]).includes(s)) return { ok: false, error: 'That buy-in is not offered.' }
  // M392: a tavern table (tav-<tavern>-...) seats only once that tavern is found (lib/magi-taverns.ts, the one rule)
  if (table_id.startsWith(TAVERN_TABLE_PREFIX)) {
    const t = tavernOfTable(table_id)
    if (!t) return { ok: false, error: 'No such tavern.' }
    const seat = tavernSeat(t.id, gamesFinished(user_id), s, 'x')
    if (!seat.ok) return { ok: false, error: seat.error }
  }
  return tx(d => {
    const have = d.prepare('SELECT 1 FROM purse_tables WHERE user_id = ? AND table_id = ?').get(user_id, table_id)
    if (have) return { ok: false as const, error: 'Already seated at that table.' }
    if (s > 0 && !debit(d, user_id, s)) return { ok: false as const, error: 'Not enough Marks for that buy-in.' }
    d.prepare('INSERT INTO purse_tables (user_id, table_id, stake, at) VALUES (?, ?, ?, ?)').run(user_id, table_id, s, Date.now())
    ensure(d, user_id)
    return { ok: true as const, value: { marks: bal(d, user_id), stake: s } }
  })
}

/** M392: games finished at any Magi table = the account's SETTLED table rows (the tavern unlock's progress signal). */
export function gamesFinished(user_id: string): number {
  const r = db().prepare('SELECT COUNT(*) AS n FROM purse_tables WHERE user_id = ? AND settled = 1').get(user_id) as { n: number } | undefined
  return Number(r?.n ?? 0)
}

/** The table ends: paid ONCE. A second settle answers the purse with `paid: 0, already: true`. */
export function settle(user_id: string, table_id: unknown, won: unknown, score: unknown): Result<{ marks: number; paid: number; already: boolean }> {
  if (!legalTable(table_id)) return { ok: false, error: 'Bad table.' }
  return tx(d => {
    const t = d.prepare('SELECT stake, settled FROM purse_tables WHERE user_id = ? AND table_id = ?').get(user_id, table_id) as { stake: number; settled: number } | undefined
    if (!t) return { ok: false as const, error: 'Not seated at that table.' }
    if (Number(t.settled)) { ensure(d, user_id); return { ok: true as const, value: { marks: bal(d, user_id), paid: 0, already: true } } }
    const pay = payout(Number(t.stake), won === true, Number(score))
    const r = d.prepare('UPDATE purse_tables SET settled = 1, paid = ? WHERE user_id = ? AND table_id = ? AND settled = 0').run(pay, user_id, table_id)
    if (Number(r.changes) !== 1) { ensure(d, user_id); return { ok: true as const, value: { marks: bal(d, user_id), paid: 0, already: true } } }
    credit(d, user_id, pay)
    return { ok: true as const, value: { marks: bal(d, user_id), paid: pay, already: false } }
  })
}

// ── M373 EXCHANGE CLAIMS. A player-to-player sale's Marks are SERVER-KNOWN (lib/accounts/exchange.ts matched the fill and put
// the seller's Marks in the claim box), so taking them is credited here by the exchange, inside the SAME transaction that empties
// the claim row: once per claim, never through the client move (which M372 caps at MOVE_CREDIT_CAP, and which a big legit sale
// would trip). Not capped, not counted against the hour budget, not an anomaly: the exchange is the authority for these Marks.
/** make sure the purse tables exist before a caller opens its own transaction on accountsDb() */
export function purseReady(): void { db() }
/** credit `n` Marks inside the CALLER's open transaction (exchange claim). Answers the new balance. */
export function creditInTx(d: DatabaseSync, user_id: string, n: number): number {
  if (!Number.isInteger(n) || n < 1) throw new Error('creditInTx: a whole number of Marks above 0')
  credit(d, user_id, n)
  return bal(d, user_id)
}
// ── M374 BUY ORDERS. A buy order's Marks are held by the SERVER: debited here, in the transaction that posts the order (refused when
// the purse is short), and handed back by creditInTx in the transaction that cancels it. The client never moves them, so a big
// buy's refund cannot be clamped by the client move's cap. Like a claim: not capped, no purse_moves row, not an anomaly.
/** debit `n` Marks inside the CALLER's open transaction (a buy order posted). Answers the new balance, or null = short (nothing changed). */
export function debitInTx(d: DatabaseSync, user_id: string, n: number): number | null {
  if (!Number.isInteger(n) || n < 1) throw new Error('debitInTx: a whole number of Marks above 0')
  return debit(d, user_id, n) ? bal(d, user_id) : null
}
// ── M375 THE POUR GATE. A keeper's local ledger pours into the purse ONCE, on a later load (source keeper:ledger, lib/purse-mirror.ts).
// Until it has, the exchange's server-side Marks (a buy's debit, a Marks claim's credit) would land beside a ledger that still pours
// its whole local balance afterwards, so the exchange refuses those two until the pour is recorded.
export const LEDGER_POUR_SOURCE = 'keeper:ledger'
/** has this account's keeper ledger poured (read inside the caller's transaction)? */
export function ledgerPouredInTx(d: DatabaseSync, user_id: string): boolean {
  return !!d.prepare('SELECT 1 FROM purse_migrations WHERE user_id = ? AND source = ?').get(user_id, LEDGER_POUR_SOURCE)
}
/** the purse balance read inside the caller's transaction */
export function balanceInTx(d: DatabaseSync, user_id: string): number { return bal(d, user_id) }
