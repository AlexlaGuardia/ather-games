// ── THE MAGI STORE, Marks half (BETA M491 s1). Server side of lib store.ts: every buy is ONE transaction against the one
// Marks purse (debitInTx: short purse = refused, nothing changed), beside the M389 collection (magi_cards).
//   · buySingle(user, day, slot): the day must be TODAY's store day (a stale screen is refused, never sold a different card);
//     each slot sells once per account per day (magi_store_buys PK); the card lands in magi_cards with its finish.
//   · buySleeve(user, id): once per sleeve (magi_sleeves PK); the classic back is owned by everyone and never sold.
//   · equipSleeve(user, id): only a sleeve you own (or classic); stored on magi_profile.
// Run: npx tsx src/lib/accounts/magi-store.test.ts
import { accountsDb } from './db'
import { purseReady, debitInTx, balanceInTx, getPurse } from './purse'
import { getCollection, type CollectionView } from './magi-collection'
import { poolCard } from '../../app/magii/lib/packets'
import { DEFAULT_SLEEVE, SLEEVES, dailySingles, dayKey, isSleeve, sleeveOf, type Single } from '../../app/magii/lib/store'

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

let _ready: unknown = null
function db() {
  purseReady()
  const d = accountsDb()
  if (_ready === d) return d
  getCollection('__ready__')   // makes sure magi_cards exists (magi-collection owns that table)
  d.exec(`
    CREATE TABLE IF NOT EXISTS magi_store_buys (
      user_id TEXT NOT NULL,
      day TEXT NOT NULL,
      slot INTEGER NOT NULL,
      card_id TEXT NOT NULL,
      finish TEXT NOT NULL,
      price INTEGER NOT NULL,
      at INTEGER NOT NULL,
      PRIMARY KEY (user_id, day, slot)
    );
    CREATE TABLE IF NOT EXISTS magi_sleeves (
      user_id TEXT NOT NULL,
      sleeve TEXT NOT NULL,
      price INTEGER NOT NULL,
      at INTEGER NOT NULL,
      PRIMARY KEY (user_id, sleeve)
    );
    CREATE TABLE IF NOT EXISTS magi_profile (
      user_id TEXT PRIMARY KEY,
      sleeve TEXT NOT NULL
    );`)
  _ready = d
  return d
}

export interface StoreView {
  day: string
  singles: (Single & { bought: boolean })[]
  sleeves: { id: string; price: number; owned: boolean }[]
  equipped: string
  marks: number
}

function owned(user_id: string): Set<string> {
  const rows = db().prepare('SELECT sleeve FROM magi_sleeves WHERE user_id = ?').all(user_id) as unknown as { sleeve: string }[]
  return new Set([DEFAULT_SLEEVE, ...rows.map(r => r.sleeve)])
}

export function equippedSleeve(user_id: string): string {
  const r = db().prepare('SELECT sleeve FROM magi_profile WHERE user_id = ?').get(user_id) as { sleeve: string } | undefined
  return r && isSleeve(r.sleeve) ? r.sleeve : DEFAULT_SLEEVE
}

export function getStore(user_id: string, now: number = Date.now()): StoreView {
  const d = db()
  const day = dayKey(now)
  const bought = new Set((d.prepare('SELECT slot FROM magi_store_buys WHERE user_id = ? AND day = ?').all(user_id, day) as unknown as { slot: number }[]).map(r => Number(r.slot)))
  const mine = owned(user_id)
  return {
    day,
    singles: dailySingles(day).map(s => ({ ...s, bought: bought.has(s.slot) })),
    sleeves: SLEEVES.map(s => ({ id: s.id, price: s.price, owned: mine.has(s.id) })),
    equipped: equippedSleeve(user_id),
    marks: getPurse(user_id).marks,
  }
}

export function buySingle(user_id: string, day: unknown, slot: unknown, now: number = Date.now()): Result<{ marks: number; card: Single; collection: CollectionView; store: StoreView }> {
  const today = dayKey(now)
  if (day !== today) return { ok: false, error: 'The store has changed. Look again.' }
  const single = dailySingles(today).find(s => s.slot === slot)
  if (!single || !poolCard(single.id)) return { ok: false, error: 'That card is not here today.' }
  const d = db()
  d.exec('BEGIN IMMEDIATE')
  try {
    const had = d.prepare('SELECT 1 FROM magi_store_buys WHERE user_id = ? AND day = ? AND slot = ?').get(user_id, today, single.slot)
    if (had) { d.exec('ROLLBACK'); return { ok: false, error: 'You bought that one today.' } }
    const left = debitInTx(d, user_id, single.price)
    if (left === null) { d.exec('ROLLBACK'); return { ok: false, error: 'Not enough Marks.' } }
    d.prepare('INSERT INTO magi_cards (user_id, card_id, finish, n) VALUES (?, ?, ?, 1) ON CONFLICT(user_id, card_id, finish) DO UPDATE SET n = n + 1').run(user_id, single.id, single.finish)
    d.prepare('INSERT INTO magi_store_buys (user_id, day, slot, card_id, finish, price, at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(user_id, today, single.slot, single.id, single.finish, single.price, now)
    d.exec('COMMIT')
  } catch (e) { d.exec('ROLLBACK'); throw e }
  return { ok: true, value: { marks: balanceInTx(d, user_id), card: single, collection: getCollection(user_id), store: getStore(user_id, now) } }
}

export function buySleeve(user_id: string, id: unknown, now: number = Date.now()): Result<{ marks: number; store: StoreView }> {
  if (!isSleeve(id) || id === DEFAULT_SLEEVE) return { ok: false, error: 'There is no such sleeve.' }
  const s = sleeveOf(id)
  const d = db()
  d.exec('BEGIN IMMEDIATE')
  try {
    if (d.prepare('SELECT 1 FROM magi_sleeves WHERE user_id = ? AND sleeve = ?').get(user_id, id)) { d.exec('ROLLBACK'); return { ok: false, error: 'That sleeve is already yours.' } }
    const left = debitInTx(d, user_id, s.price)
    if (left === null) { d.exec('ROLLBACK'); return { ok: false, error: 'Not enough Marks.' } }
    d.prepare('INSERT INTO magi_sleeves (user_id, sleeve, price, at) VALUES (?, ?, ?, ?)').run(user_id, id, s.price, now)
    d.exec('COMMIT')
  } catch (e) { d.exec('ROLLBACK'); throw e }
  return { ok: true, value: { marks: balanceInTx(d, user_id), store: getStore(user_id, now) } }
}

export function equipSleeve(user_id: string, id: unknown, now: number = Date.now()): Result<{ store: StoreView }> {
  if (!isSleeve(id)) return { ok: false, error: 'There is no such sleeve.' }
  if (!owned(user_id).has(id)) return { ok: false, error: 'Buy it first.' }
  db().prepare('INSERT INTO magi_profile (user_id, sleeve) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET sleeve = excluded.sleeve').run(user_id, id)
  return { ok: true, value: { store: getStore(user_id, now) } }
}
