// BETA M520 s3 (Alex 12-10 eve): THE CRUCIBLE LINE + PARTIES SURVIVE A RESTART.
//
// The line (crucible-queue.ts) and the chord parties (crucible-invite.ts) live in the Next process's memory; every prod deploy or
// pm2 restart used to empty them, so a chord mid-launch lost its party and its place (seen 12-10: two deploys inside one check run).
// Now /api/crucible/queue writes one snapshot row to accounts.db after every op, and a fresh process reads it back on its first call.
//
// THE RESTART RULE (resumeCru): time stops while the server is down. Every clock in the snapshot (since, seen, at) is moved forward by
// the gap, so a unit that was fresh at the save is fresh on load, a 300 s search keeps the seconds it had, and an unanswered invite
// keeps its 30 s. A snapshot older than RESUME_MS is a dead line (nobody polled through a long outage) and is not brought back; and
// what was already stale at the save is dropped by the ordinary tick at the save's own clock before the shift.
// One row (id = 1), JSON; the codec is pure (packCru / unpackCru / resumeCru) and the test drives it: crucible-store.test.ts.

import type { DatabaseSync } from 'node:sqlite'
import { accountsDb } from './db'
import { newCruQueue, CRU_QUEUE, type CruQueue, type QUnit, type Matched } from '@/app/shimmer/open/ather/crucible-queue'
import { newCruParties, tickParties, type CruParties, type CruParty } from '@/app/shimmer/open/ather/crucible-invite'

export const CRU_STORE = {
  /** a snapshot older than this at load is a dead line: a restart takes seconds, a deploy about a minute; past 2 min every poller
   *  has long given up (their own pages count 10 s of silence as gone) */
  RESUME_MS: 120_000,
  VERSION: 1,
} as const

export interface CruState { q: CruQueue; ps: CruParties }
interface Snap { v: number; at: number; waiting: QUnit[]; matched: [string, Matched][]; parties: [string, CruParty][] }

export function packCru(s: CruState, now: number): string {
  const snap: Snap = { v: CRU_STORE.VERSION, at: now, waiting: s.q.waiting, matched: [...s.q.matched], parties: [...s.ps] }
  return JSON.stringify(snap)
}

/** the snapshot as it was at its save (no tick, no shift); null on a bad / foreign row */
export function unpackCru(raw: string | null | undefined): (CruState & { at: number }) | null {
  if (!raw) return null
  let o: Snap
  try { o = JSON.parse(raw) as Snap } catch { return null }
  if (!o || o.v !== CRU_STORE.VERSION || typeof o.at !== 'number' || !Array.isArray(o.waiting) || !Array.isArray(o.matched) || !Array.isArray(o.parties)) return null
  const q = newCruQueue(), ps = newCruParties()
  q.waiting = o.waiting.filter(u => u && typeof u.key === 'string' && typeof u.since === 'number' && typeof u.seen === 'number')
  for (const [k, m] of o.matched) if (typeof k === 'string' && m && typeof m.code === 'string') q.matched.set(k, m)
  for (const [k, p] of o.parties) if (typeof k === 'string' && p && typeof p.host === 'string' && Array.isArray(p.mates)) ps.set(k, p)
  return { q, ps, at: o.at }
}

/** the restart rule (see the head): drop what was stale at the save, then move every clock forward by the downtime */
export function resumeCru(raw: string | null | undefined, now: number): CruState {
  const s = unpackCru(raw)
  if (!s || now - s.at > CRU_STORE.RESUME_MS || now < s.at) return { q: newCruQueue(), ps: newCruParties() }
  tickParties(s.ps, s.at)
  // only tickCru's stale sweep (never its matching: a match is made by a live op, with a real code)
  s.q.waiting = s.q.waiting.filter(u => s.at - u.seen <= CRU_QUEUE.STALE_MS)
  for (const [k, m] of s.q.matched) if (s.at - m.at > CRU_QUEUE.MATCHED_KEEP_MS) s.q.matched.delete(k)
  const gap = now - s.at
  for (const u of s.q.waiting) { u.since += gap; u.seen += gap }
  for (const m of s.q.matched.values()) m.at += gap
  for (const p of s.ps.values()) { p.at += gap; p.seen += gap; for (const m of p.mates) m.seen += gap }
  return { q: s.q, ps: s.ps }
}

function ready(d: DatabaseSync) {
  d.exec('CREATE TABLE IF NOT EXISTS crucible_line (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL, saved_at INTEGER NOT NULL)')
}

export function loadCruRaw(): string | null {
  const d = accountsDb(); ready(d)
  const r = d.prepare('SELECT data FROM crucible_line WHERE id = 1').get() as { data: string } | undefined
  return r?.data ?? null
}

export function saveCru(s: CruState, now: number): void {
  const d = accountsDb(); ready(d)
  d.prepare('INSERT INTO crucible_line (id, data, saved_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, saved_at = excluded.saved_at').run(packCru(s, now), now)
}

const g = globalThis as unknown as { __cruQueue?: CruQueue; __cruParties?: CruParties }

/** the live line + parties: this process's, or (its first call after a start) the db's snapshot, resumed */
export function cruState(now: number): CruState {
  if (!g.__cruQueue || !g.__cruParties) {
    let s: CruState
    try { s = resumeCru(loadCruRaw(), now) } catch { s = { q: newCruQueue(), ps: newCruParties() } }
    g.__cruQueue = s.q; g.__cruParties = s.ps
  }
  return { q: g.__cruQueue, ps: g.__cruParties }
}

/** what a process restart does to memory (the test's seam) */
export function _forgetCruMemory() { delete g.__cruQueue; delete g.__cruParties }
