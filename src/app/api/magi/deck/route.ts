import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { deleteDeck, getDeckByRef, getMyDeck, listDecks, newDeck, ownedFinishes, renameDeck, resetDeck, saveDeck, setActiveDeck } from '@/lib/accounts/magi-decks'
import { getCollection } from '@/lib/accounts/magi-collection'
import { DECK } from '@/app/magii/lib/deck'
import { GRID } from '@/app/magii/lib/deck-grid'

// Magi decks (BETA M390 s1/s2; the grid rule in app/magii/lib/deck-grid.ts, storage in lib/accounts/magi-decks.ts).
// WHO is the session.
//   GET ?ref=deck_xxx   → { ref, cards } — the snapshot a table was dealt from (any seat may read it; no sign-in)
//   GET                 → { deck: { ref, cards, grid, starter }, owned: [{ id, finish }], rules }
//   POST { grid }       → save the 24-slot grid: the SERVER checks it against the grid rule and your own collection;
//                         illegal (empty slot, wrong rune/element, duplicate, two rows one rune, unowned card or finish,
//                         extra fields) = 400 { errors }, nothing saved. → { deck: { ref, cards (24 x4 = 96), grid } }
//   POST { op: 'starter' } → the ACTIVE deck back to the starter deck
// M511 s1 (several saved decks, one active; the GET also carries decks: [{ n, name, ref, active, grid, starter }] and
// collection: [{ id, finish, n }] = the cards the account holds, with counts, for the Cards tab's grouped collection):
//   POST { grid, n }            → save into deck n (no n = the active deck); same validation as above
//   POST { op: 'new', name? }   → a new deck (starter grid, not active), at most MAX_DECKS
//   POST { op: 'name', n, name }→ rename deck n (1..20 printable chars)
//   POST { op: 'active', n }    → deck n is what your tables deal
// M511 s2:
//   POST { op: 'delete', n }    → delete deck n; the LAST deck is refused (400 'last deck'); deleting the active deck
//                                 makes the lowest remaining deck active
const NOSTORE = { 'cache-control': 'no-store' }
const auth = (req: NextRequest) => readSessionToken(req.cookies.get(SESSION_COOKIE)?.value)?.user_id ?? null

export function GET(req: NextRequest) {
  const ref = req.nextUrl.searchParams.get('ref')
  if (ref !== null) {
    const cards = getDeckByRef(ref)
    if (!cards) return NextResponse.json({ error: 'No such deck' }, { status: 404 })
    return NextResponse.json({ ref, cards }, { headers: { 'cache-control': 'public, max-age=86400, immutable' } })
  }
  const userId = auth(req)
  if (!userId) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  return NextResponse.json({ deck: getMyDeck(userId), decks: listDecks(userId), owned: ownedFinishes(userId), collection: getCollection(userId).cards,
    rules: { ...DECK, ...GRID } }, { headers: NOSTORE })
}

export async function POST(req: NextRequest) {
  if (!sameOriginPost(req)) return NextResponse.json({ error: 'Cross-site request refused' }, { status: 403 })
  const userId = auth(req)
  if (!userId) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Body must be JSON' }, { status: 400 })
  if (b.op === 'starter' && Object.keys(b).length === 1) {
    resetDeck(userId)
    return NextResponse.json({ deck: getMyDeck(userId), decks: listDecks(userId) }, { headers: NOSTORE })
  }
  const only = (...ks: string[]) => Object.keys(b).every(k => ks.includes(k))
  if (b.op !== undefined) {
    const r = b.op === 'new' && only('op', 'name') ? newDeck(userId, b.name)
      : b.op === 'name' && only('op', 'n', 'name') ? renameDeck(userId, b.n, b.name)
      : b.op === 'active' && only('op', 'n') ? setActiveDeck(userId, b.n)
      : b.op === 'delete' && only('op', 'n') ? deleteDeck(userId, b.n)
      : null
    if (!r) return NextResponse.json({ error: 'Unknown op' }, { status: 400, headers: NOSTORE })
    if (!r.ok) return NextResponse.json({ error: r.errors[0] }, { status: 400, headers: NOSTORE })
    return NextResponse.json({ deck: getMyDeck(userId), decks: r.value }, { headers: NOSTORE })
  }
  if (!only('grid', 'n')) return NextResponse.json({ error: 'Unknown field' }, { status: 400, headers: NOSTORE })
  const r = saveDeck(userId, b.grid, b.n)
  if (!r.ok) return NextResponse.json({ error: 'Not a legal deck', errors: r.errors.slice(0, 12) }, { status: 400, headers: NOSTORE })
  return NextResponse.json({ deck: getMyDeck(userId), saved: { ...r.value, starter: false }, decks: listDecks(userId) }, { headers: NOSTORE })
}
