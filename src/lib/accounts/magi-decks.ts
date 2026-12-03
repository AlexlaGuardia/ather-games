// ── MAGI DECKS on the server (BETA M390 s1). One saved deck per ACCOUNT, validated HERE against the account's own
// collection (lib/accounts/magi-collection.ts) with the rule in app/magii/lib/deck.ts; the client's counts are never
// trusted. Every save writes an IMMUTABLE snapshot under a fresh ref (deck_xxxxxxxxxxxx) and points the account at it,
// so a table dealt from a ref keeps dealing the same 96 even if its host edits the deck mid-game.
// No saved deck = the STARTER (the house deck), so an empty collection can still host.
// Run: npx tsx src/lib/accounts/magi-decks.test.ts
import { randomInt } from 'node:crypto'
import { accountsDb } from './db'
import { getCollection } from './magi-collection'
import { STARTER, canonical, deckErrors, isDeckRef, ownedCounts, type DeckLine } from '../../app/magii/lib/deck'

export type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] }

let _ready: unknown = null
function db() {
  getCollection('') // makes magi_cards
  const d = accountsDb()
  if (_ready === d) return d
  d.exec(`
    CREATE TABLE IF NOT EXISTS magi_decks (
      ref TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      cards TEXT NOT NULL,
      at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS magi_deck_current (
      user_id TEXT PRIMARY KEY,
      ref TEXT NOT NULL
    );`)
  _ready = d
  return d
}

const A36 = 'abcdefghijklmnopqrstuvwxyz0123456789'
const newRef = () => 'deck_' + Array.from({ length: 12 }, () => A36[randomInt(0, A36.length)]).join('')

export interface MyDeck { ref: string | null; cards: DeckLine[]; starter: boolean }

/** the account's deck: its saved one, or the starter */
export function getMyDeck(user_id: string): MyDeck {
  const d = db()
  const row = d.prepare('SELECT d.ref AS ref, d.cards AS cards FROM magi_deck_current c JOIN magi_decks d ON d.ref = c.ref WHERE c.user_id = ?')
    .get(user_id) as { ref: string; cards: string } | undefined
  if (!row) return { ref: null, cards: [...STARTER], starter: true }
  return { ref: row.ref, cards: JSON.parse(row.cards) as DeckLine[], starter: false }
}

/** the cards each pool card may appear in this account's deck */
export function deckAllowance(user_id: string): Map<string, number> {
  return ownedCounts(getCollection(user_id).cards)
}

/** save a deck: refused (nothing written) unless it is legal against the account's OWN collection */
export function saveDeck(user_id: string, cards: unknown): Result<{ ref: string; cards: DeckLine[] }> {
  const d = db()
  const errors = deckErrors(cards, deckAllowance(user_id))
  if (errors.length) return { ok: false, errors }
  const list = canonical(cards as DeckLine[])
  const ref = newRef()
  d.exec('BEGIN IMMEDIATE')
  try {
    d.prepare('INSERT INTO magi_decks (ref, user_id, cards, at) VALUES (?, ?, ?, ?)').run(ref, user_id, JSON.stringify(list), Date.now())
    d.prepare('INSERT INTO magi_deck_current (user_id, ref) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET ref = excluded.ref').run(user_id, ref)
    d.exec('COMMIT')
  } catch (e) { d.exec('ROLLBACK'); throw e }
  return { ok: true, value: { ref, cards: list } }
}

/** back to the starter (the saved snapshots stay, for tables already dealt from them) */
export function resetDeck(user_id: string): void {
  db().prepare('DELETE FROM magi_deck_current WHERE user_id = ?').run(user_id)
}

/** a snapshot by ref, for every seat at a table the ref was dealt to (public: a deck list is not a secret) */
export function getDeckByRef(ref: string): DeckLine[] | null {
  if (!isDeckRef(ref)) return null
  const row = db().prepare('SELECT cards FROM magi_decks WHERE ref = ?').get(ref) as { cards: string } | undefined
  return row ? (JSON.parse(row.cards) as DeckLine[]) : null
}
