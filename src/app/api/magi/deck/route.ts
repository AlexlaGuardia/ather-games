import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { getDeckByRef, getMyDeck, ownedFinishes, resetDeck, saveDeck } from '@/lib/accounts/magi-decks'
import { DECK } from '@/app/magii/lib/deck'
import { GRID } from '@/app/magii/lib/deck-grid'

// Magi decks (BETA M390 s1/s2; the grid rule in app/magii/lib/deck-grid.ts, storage in lib/accounts/magi-decks.ts).
// WHO is the session.
//   GET ?ref=deck_xxx   → { ref, cards } — the snapshot a table was dealt from (any seat may read it; no sign-in)
//   GET                 → { deck: { ref, cards, grid, starter }, owned: [{ id, finish }], rules }
//   POST { grid }       → save the 24-slot grid: the SERVER checks it against the grid rule and your own collection;
//                         illegal (empty slot, wrong rune/element, duplicate, two rows one rune, unowned card or finish,
//                         extra fields) = 400 { errors }, nothing saved. → { deck: { ref, cards (24 x4 = 96), grid } }
//   POST { op: 'starter' } → back to the starter deck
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
  return NextResponse.json({ deck: getMyDeck(userId), owned: ownedFinishes(userId), rules: { ...DECK, ...GRID } }, { headers: NOSTORE })
}

export async function POST(req: NextRequest) {
  if (!sameOriginPost(req)) return NextResponse.json({ error: 'Cross-site request refused' }, { status: 403 })
  const userId = auth(req)
  if (!userId) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Body must be JSON' }, { status: 400 })
  if (b.op === 'starter' && Object.keys(b).length === 1) {
    resetDeck(userId)
    return NextResponse.json({ deck: getMyDeck(userId) }, { headers: NOSTORE })
  }
  if (Object.keys(b).some(k => k !== 'grid')) return NextResponse.json({ error: 'Unknown field' }, { status: 400, headers: NOSTORE })
  const r = saveDeck(userId, b.grid)
  if (!r.ok) return NextResponse.json({ error: 'Not a legal deck', errors: r.errors.slice(0, 12) }, { status: 400, headers: NOSTORE })
  return NextResponse.json({ deck: { ...r.value, starter: false } }, { headers: NOSTORE })
}
