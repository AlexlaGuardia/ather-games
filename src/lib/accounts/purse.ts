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

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

import { PRIZE_FLOOR, PRIZE_SCORE_RATE, SCORE_CAP, TABLE_SEATS, STAKES, payout } from '../purse-rules'
export { PRIZE_FLOOR, PRIZE_SCORE_RATE, SCORE_CAP, TABLE_SEATS, STAKES, payout }

/** largest single keeper move the server will take in one call (a runaway / overflow guard, not an economy rule) */
export const MAX_MOVE = 10_000_000
/** the old browser Magi purse pours in at most this (a faucet of tens per hand; a once-only door, still bounded) */
export const MAGI_LOCAL_CAP = 100_000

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
export function migrate(user_id: string, source: string, amount: unknown): Result<{ marks: number; added: number; already: boolean }> {
  if (!legalSource(source)) return { ok: false, error: 'Unknown source.' }
  const n = whole(amount)
  if (n === null || n < 0 || n > (source === 'magi:local' ? MAGI_LOCAL_CAP : MAX_MOVE)) return { ok: false, error: 'Amount must be a whole number of Marks.' }
  return tx(d => {
    const r = d.prepare('INSERT OR IGNORE INTO purse_migrations (user_id, source, amount, at) VALUES (?, ?, ?, ?)').run(user_id, source, n, Date.now())
    if (Number(r.changes) !== 1) { ensure(d, user_id); return { ok: true as const, value: { marks: bal(d, user_id), added: 0, already: true } } }
    credit(d, user_id, n)
    return { ok: true as const, value: { marks: bal(d, user_id), added: n, already: false } }
  })
}

/** A keeper's move (the open world earns or spends): +n earns, -n spends if covered. */
export function move(user_id: string, delta: unknown): Result<{ marks: number }> {
  const n = whole(delta)
  if (n === null || Math.abs(n) > MAX_MOVE) return { ok: false, error: 'Delta must be a whole number of Marks.' }
  return tx(d => {
    if (n > 0) credit(d, user_id, n)
    else if (n < 0 && !debit(d, user_id, -n)) return { ok: false as const, error: 'Not enough Marks.' }
    ensure(d, user_id)
    return { ok: true as const, value: { marks: bal(d, user_id) } }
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
  return tx(d => {
    const have = d.prepare('SELECT 1 FROM purse_tables WHERE user_id = ? AND table_id = ?').get(user_id, table_id)
    if (have) return { ok: false as const, error: 'Already seated at that table.' }
    if (s > 0 && !debit(d, user_id, s)) return { ok: false as const, error: 'Not enough Marks for that buy-in.' }
    d.prepare('INSERT INTO purse_tables (user_id, table_id, stake, at) VALUES (?, ?, ?, ?)').run(user_id, table_id, s, Date.now())
    ensure(d, user_id)
    return { ok: true as const, value: { marks: bal(d, user_id), stake: s } }
  })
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
