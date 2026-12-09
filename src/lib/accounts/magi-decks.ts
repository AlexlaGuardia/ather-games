// ── MAGI DECKS on the server (BETA M390 s1). One saved deck per ACCOUNT, validated HERE against the account's own
// collection (lib/accounts/magi-collection.ts) with the rule in app/magii/lib/deck.ts; the client's counts are never
// trusted. Every save writes an IMMUTABLE snapshot under a fresh ref (deck_xxxxxxxxxxxx) and points the account at it,
// so a table dealt from a ref keeps dealing the same 96 even if its host edits the deck mid-game.
// No saved deck = the STARTER (the house deck), so an empty collection can still host.
// Run: npx tsx src/lib/accounts/magi-decks.test.ts
import { randomInt } from 'node:crypto'
import { accountsDb } from './db'
import { getCollection } from './magi-collection'
import { STARTER, isDeckRef, ownedCounts, type DeckLine } from '../../app/magii/lib/deck'
import { STARTER_GRID, gridErrors, gridFromCards, gridToCards, ownsFrom, type Grid, type GridSlot } from '../../app/magii/lib/deck-grid'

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
    );
    CREATE TABLE IF NOT EXISTS magi_deck_list (
      user_id TEXT NOT NULL,
      n INTEGER NOT NULL,
      name TEXT NOT NULL,
      ref TEXT,
      active INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, n)
    );`)
  // s2: the slot grid the deck was built in (the cards a table deals are derived from it, each x4)
  const cols = d.prepare('PRAGMA table_info(magi_decks)').all() as unknown as { name: string }[]
  if (!cols.some(c => c.name === 'grid')) d.exec('ALTER TABLE magi_decks ADD COLUMN grid TEXT')
  _ready = d
  return d
}

const A36 = 'abcdefghijklmnopqrstuvwxyz0123456789'
const newRef = () => 'deck_' + Array.from({ length: 12 }, () => A36[randomInt(0, A36.length)]).join('')

/** grid = the slot grid (s2); null only for an s1 list that does not fit a grid (it still deals as saved) */
export interface MyDeck { ref: string | null; cards: DeckLine[]; grid: Grid | null; starter: boolean }

/** the account's deck: its saved one, or the starter */
export function getMyDeck(user_id: string): MyDeck {
  const d = db()
  const row = d.prepare('SELECT d.ref AS ref, d.cards AS cards, d.grid AS grid FROM magi_deck_current c JOIN magi_decks d ON d.ref = c.ref WHERE c.user_id = ?')
    .get(user_id) as { ref: string; cards: string; grid: string | null } | undefined
  if (!row) return { ref: null, cards: [...STARTER], grid: STARTER_GRID.slice(), starter: true }
  const cards = JSON.parse(row.cards) as DeckLine[]
  return { ref: row.ref, cards, grid: row.grid ? (JSON.parse(row.grid) as Grid) : gridFromCards(cards), starter: false }
}

/** the cards each pool card may appear in this account's deck (s1 counts; kept for the s1 tests) */
export function deckAllowance(user_id: string): Map<string, number> {
  return ownedCounts(getCollection(user_id).cards)
}

/** every (card, finish) this account may put in a slot: the house deck plain + its collection */
export function ownedFinishes(user_id: string): GridSlot[] {
  const out: GridSlot[] = STARTER.map(c => ({ id: c.id, finish: 'plain' as const }))
  for (const c of getCollection(user_id).cards) if (c.n > 0 && !out.some(o => o.id === c.id && o.finish === c.finish)) out.push({ id: c.id, finish: c.finish })
  return out
}

// ── BETA M511 s1: SEVERAL SAVED DECKS per account, one ACTIVE. magi_deck_list holds the named decks (n = 1..MAX_DECKS),
// each pointing at an immutable snapshot ref (null = the starter grid). magi_deck_current keeps its M390 meaning: the
// ACTIVE deck's ref (no row = the starter), so everything that deals from it is unchanged. An account from before M511
// gets its one deck as deck 1 (active) the first time the list is read.
export const MAX_DECKS = 8
export const DECK_NAME_MAX = 20
/** a deck's default name ("Deck {n}": functional label, placeholder for @lark) */
export const defaultDeckName = (n: number) => `Deck ${n}`
/** a player-typed deck name: printable, trimmed, 1..DECK_NAME_MAX chars; null = refused */
export function cleanDeckName(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim()
  return s.length >= 1 && [...s].length <= DECK_NAME_MAX ? s : null
}

export interface DeckEntry { n: number; name: string; ref: string | null; active: boolean; grid: Grid; starter: boolean }

function ensureList(user_id: string) {
  const d = db()
  if (d.prepare('SELECT 1 FROM magi_deck_list WHERE user_id = ? LIMIT 1').get(user_id)) return d
  const cur = d.prepare('SELECT ref FROM magi_deck_current WHERE user_id = ?').get(user_id) as { ref: string } | undefined
  d.prepare('INSERT OR IGNORE INTO magi_deck_list (user_id, n, name, ref, active) VALUES (?, 1, ?, ?, 1)').run(user_id, defaultDeckName(1), cur?.ref ?? null)
  return d
}

function gridOfRef(ref: string | null): { grid: Grid; cards: DeckLine[] } {
  if (!ref) return { grid: STARTER_GRID.slice(), cards: [...STARTER] }
  const row = db().prepare('SELECT cards, grid FROM magi_decks WHERE ref = ?').get(ref) as { cards: string; grid: string | null } | undefined
  if (!row) return { grid: STARTER_GRID.slice(), cards: [...STARTER] }
  const cards = JSON.parse(row.cards) as DeckLine[]
  return { grid: row.grid ? (JSON.parse(row.grid) as Grid) : (gridFromCards(cards) ?? STARTER_GRID.slice()), cards }
}

/** every saved deck of this account, deck 1 first (an empty account gets deck 1 = the starter, active) */
export function listDecks(user_id: string): DeckEntry[] {
  const rows = ensureList(user_id).prepare('SELECT n, name, ref, active FROM magi_deck_list WHERE user_id = ? ORDER BY n').all(user_id) as unknown as
    { n: number; name: string; ref: string | null; active: number }[]
  return rows.map(r => ({ n: Number(r.n), name: r.name, ref: r.ref, active: !!r.active, grid: gridOfRef(r.ref).grid, starter: !r.ref }))
}

/** a new deck (the starter grid, not active) under the next free number; refused past MAX_DECKS */
export function newDeck(user_id: string, name?: unknown): Result<DeckEntry[]> {
  const d = ensureList(user_id)
  const ns = (d.prepare('SELECT n FROM magi_deck_list WHERE user_id = ?').all(user_id) as unknown as { n: number }[]).map(r => Number(r.n))
  if (ns.length >= MAX_DECKS) return { ok: false, errors: ['too many decks'] }
  const n = Math.max(0, ...ns) + 1
  const nm = name === undefined ? defaultDeckName(n) : cleanDeckName(name)
  if (!nm) return { ok: false, errors: ['bad name'] }
  d.prepare('INSERT INTO magi_deck_list (user_id, n, name, ref, active) VALUES (?, ?, ?, NULL, 0)').run(user_id, n, nm)
  return { ok: true, value: listDecks(user_id) }
}

export function renameDeck(user_id: string, n: unknown, name: unknown): Result<DeckEntry[]> {
  const nm = cleanDeckName(name)
  if (!nm) return { ok: false, errors: ['bad name'] }
  if (!Number.isInteger(n)) return { ok: false, errors: ['no such deck'] }
  const r = ensureList(user_id).prepare('UPDATE magi_deck_list SET name = ? WHERE user_id = ? AND n = ?').run(nm, user_id, n as number)
  if (!Number(r.changes)) return { ok: false, errors: ['no such deck'] }
  return { ok: true, value: listDecks(user_id) }
}

/** make deck n the one your tables deal (magi_deck_current follows it; a starter deck = no current row) */
export function setActiveDeck(user_id: string, n: unknown): Result<DeckEntry[]> {
  if (!Number.isInteger(n)) return { ok: false, errors: ['no such deck'] }
  const d = ensureList(user_id)
  const row = d.prepare('SELECT ref FROM magi_deck_list WHERE user_id = ? AND n = ?').get(user_id, n as number) as { ref: string | null } | undefined
  if (!row) return { ok: false, errors: ['no such deck'] }
  d.exec('BEGIN IMMEDIATE')
  try {
    d.prepare('UPDATE magi_deck_list SET active = CASE WHEN n = ? THEN 1 ELSE 0 END WHERE user_id = ?').run(n as number, user_id)
    if (row.ref) d.prepare('INSERT INTO magi_deck_current (user_id, ref) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET ref = excluded.ref').run(user_id, row.ref)
    else d.prepare('DELETE FROM magi_deck_current WHERE user_id = ?').run(user_id)
    d.exec('COMMIT')
  } catch (e) { d.exec('ROLLBACK'); throw e }
  return { ok: true, value: listDecks(user_id) }
}

/** M511 s2: delete deck n. Refused for the LAST deck (an account always keeps one). Deleting the ACTIVE deck makes the
 *  lowest-numbered remaining deck active (magi_deck_current follows it). The snapshots stay (tables dealt from them). */
export function deleteDeck(user_id: string, n: unknown): Result<DeckEntry[]> {
  if (!Number.isInteger(n)) return { ok: false, errors: ['no such deck'] }
  const d = ensureList(user_id)
  const rows = d.prepare('SELECT n, ref, active FROM magi_deck_list WHERE user_id = ? ORDER BY n').all(user_id) as unknown as { n: number; ref: string | null; active: number }[]
  const row = rows.find(r => Number(r.n) === n)
  if (!row) return { ok: false, errors: ['no such deck'] }
  if (rows.length <= 1) return { ok: false, errors: ['last deck'] }
  const next = rows.find(r => Number(r.n) !== n)!
  d.exec('BEGIN IMMEDIATE')
  try {
    d.prepare('DELETE FROM magi_deck_list WHERE user_id = ? AND n = ?').run(user_id, n as number)
    if (row.active) {
      d.prepare('UPDATE magi_deck_list SET active = CASE WHEN n = ? THEN 1 ELSE 0 END WHERE user_id = ?').run(Number(next.n), user_id)
      if (next.ref) d.prepare('INSERT INTO magi_deck_current (user_id, ref) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET ref = excluded.ref').run(user_id, next.ref)
      else d.prepare('DELETE FROM magi_deck_current WHERE user_id = ?').run(user_id)
    }
    d.exec('COMMIT')
  } catch (e) { d.exec('ROLLBACK'); throw e }
  return { ok: true, value: listDecks(user_id) }
}

const activeN = (user_id: string): number =>
  Number((ensureList(user_id).prepare('SELECT n FROM magi_deck_list WHERE user_id = ? AND active = 1').get(user_id) as { n: number } | undefined)?.n ?? 1)

/** save a deck GRID into deck n (default: the ACTIVE deck): refused (nothing written) unless it is legal against the
 *  account's OWN collection (deck-grid.ts). Saving the active deck moves magi_deck_current with it. */
export function saveDeck(user_id: string, grid: unknown, n?: unknown): Result<{ ref: string; cards: DeckLine[]; grid: Grid; n: number }> {
  const d = ensureList(user_id)
  const target = n === undefined ? activeN(user_id) : n
  if (!Number.isInteger(target)) return { ok: false, errors: ['no such deck'] }
  const entry = d.prepare('SELECT active FROM magi_deck_list WHERE user_id = ? AND n = ?').get(user_id, target as number) as { active: number } | undefined
  if (!entry) return { ok: false, errors: ['no such deck'] }
  const errors = gridErrors(grid, ownsFrom(getCollection(user_id).cards))
  if (errors.length) return { ok: false, errors }
  const g = (grid as GridSlot[]).map(s => ({ id: s.id, finish: s.finish }))
  const list = gridToCards(g)
  const ref = newRef()
  d.exec('BEGIN IMMEDIATE')
  try {
    d.prepare('INSERT INTO magi_decks (ref, user_id, cards, at, grid) VALUES (?, ?, ?, ?, ?)').run(ref, user_id, JSON.stringify(list), Date.now(), JSON.stringify(g))
    d.prepare('UPDATE magi_deck_list SET ref = ? WHERE user_id = ? AND n = ?').run(ref, user_id, target as number)
    if (entry.active) d.prepare('INSERT INTO magi_deck_current (user_id, ref) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET ref = excluded.ref').run(user_id, ref)
    d.exec('COMMIT')
  } catch (e) { d.exec('ROLLBACK'); throw e }
  return { ok: true, value: { ref, cards: list, grid: g, n: target as number } }
}

/** the ACTIVE deck back to the starter (the saved snapshots stay, for tables already dealt from them) */
export function resetDeck(user_id: string): void {
  const d = ensureList(user_id)
  d.prepare('UPDATE magi_deck_list SET ref = NULL WHERE user_id = ? AND active = 1').run(user_id)
  d.prepare('DELETE FROM magi_deck_current WHERE user_id = ?').run(user_id)
}

/** a snapshot by ref, for every seat at a table the ref was dealt to (public: a deck list is not a secret) */
export function getDeckByRef(ref: string): DeckLine[] | null {
  if (!isDeckRef(ref)) return null
  const row = db().prepare('SELECT cards FROM magi_decks WHERE ref = ?').get(ref) as { cards: string } | undefined
  return row ? (JSON.parse(row.cards) as DeckLine[]) : null
}
