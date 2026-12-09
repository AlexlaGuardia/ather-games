// ── THE MAGI COLLECTION (BETA M389 s1). One collection per ACCOUNT on the server, beside the one Marks purse.
// Opening a packet is ONE transaction: the purse debit (debitInTx, refused when short = nothing changes), the SERVER's roll
// (lib packets.ts rollPacket over crypto randomness; the client never names a card), the grant into magi_cards and a log
// row. Any throw rolls the whole thing back, so Marks never leave without the cards landing.
// Run: npx tsx src/lib/accounts/magi-collection.test.ts
import { randomInt } from 'node:crypto'
import { accountsDb } from './db'
import { purseReady, debitInTx, balanceInTx } from './purse'
import { PACKET, rollPacket, poolCard, type Finish, type Pulled } from '../../app/magii/lib/packets'
import type { Rng } from '../../app/magii/lib/rng'

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

let _ready: unknown = null
function db() {
  purseReady()
  const d = accountsDb()
  if (_ready === d) return d
  d.exec(`
    CREATE TABLE IF NOT EXISTS magi_cards (
      user_id TEXT NOT NULL,
      card_id TEXT NOT NULL,
      finish TEXT NOT NULL,
      n INTEGER NOT NULL DEFAULT 0 CHECK (n >= 0),
      PRIMARY KEY (user_id, card_id, finish)
    );
    CREATE TABLE IF NOT EXISTS magi_packets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      price INTEGER NOT NULL,
      cards TEXT NOT NULL,
      at INTEGER NOT NULL
    );`)
  _ready = d
  return d
}

/** crypto-backed [0,1) for the live roll (tests pass a seeded Rng) */
export const serverRng: Rng = () => randomInt(0, 2 ** 31) / 2 ** 31

export interface Owned { id: string; finish: Finish; n: number }
export interface CollectionView { cards: Owned[]; total: number; packets: number }

export function getCollection(user_id: string): CollectionView {
  const d = db()
  const cards = (d.prepare('SELECT card_id, finish, n FROM magi_cards WHERE user_id = ? AND n > 0 ORDER BY card_id, finish').all(user_id) as unknown as { card_id: string; finish: Finish; n: number }[])
    .map(r => ({ id: r.card_id, finish: r.finish, n: Number(r.n) }))
  const packets = Number((d.prepare('SELECT COUNT(*) AS c FROM magi_packets WHERE user_id = ?').get(user_id) as { c: number }).c)
  return { cards, total: cards.reduce((s, c) => s + c.n, 0), packets }
}

/** Roll + grant ONE packet inside the CALLER's open transaction: the cards land in magi_cards and a magi_packets log row
 *  records what it cost (`price` 0 = a free packet, the M503 daily claim). The one path every packet takes. */
export function grantPacketInTx(d: ReturnType<typeof db>, user_id: string, rng: Rng, price: number): Pulled[] {
  const cards = rollPacket(rng)
  const up = d.prepare('INSERT INTO magi_cards (user_id, card_id, finish, n) VALUES (?, ?, ?, 1) ON CONFLICT(user_id, card_id, finish) DO UPDATE SET n = n + 1')
  for (const c of cards) {
    if (!poolCard(c.id)) throw new Error(`grantPacket: ${c.id} is not a pool card`)
    up.run(user_id, c.id, c.finish)
  }
  d.prepare('INSERT INTO magi_packets (user_id, price, cards, at) VALUES (?, ?, ?, ?)').run(user_id, price, JSON.stringify(cards), Date.now())
  return cards
}

/** the collection tables exist (a caller about to open its own transaction on accountsDb()) */
export function collectionReady(): void { db() }

/** Buy + open one packet. Short purse = refused, nothing changed. */
export function openPacket(user_id: string, rng: Rng = serverRng): Result<{ marks: number; cards: Pulled[]; collection: CollectionView }> {
  const d = db()
  d.exec('BEGIN IMMEDIATE')
  let cards: Pulled[], marks: number
  try {
    const left = debitInTx(d, user_id, PACKET.price)
    if (left === null) { d.exec('ROLLBACK'); return { ok: false, error: 'Not enough Marks for a packet.' } }
    cards = grantPacketInTx(d, user_id, rng, PACKET.price)
    marks = balanceInTx(d, user_id)
    d.exec('COMMIT')
  } catch (e) { d.exec('ROLLBACK'); throw e }
  return { ok: true, value: { marks, cards, collection: getCollection(user_id) } }
}
