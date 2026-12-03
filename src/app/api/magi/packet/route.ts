import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { getPurse } from '@/lib/accounts/purse'
import { getCollection, openPacket } from '@/lib/accounts/magi-collection'
import { PACKET } from '@/app/magii/lib/packets'

// Magi packets + the collection (BETA M389 s1; rules in lib/accounts/magi-collection.ts). WHO is the session.
//   GET                → { collection, marks, packet: { price, cards, odds } }
//   POST { op: 'open' } → buy + open one packet: the SERVER debits the purse and rolls the cards in one transaction
//                         → { marks, cards: [{ id, finish }], collection }; short purse = 409, nothing changed.
// The body names only the act. A body that tries to name the roll (cards / finish / seed / anything but `op`) is
// refused 400: the client never rolls.
const NOSTORE = { 'cache-control': 'no-store' }
const auth = (req: NextRequest) => readSessionToken(req.cookies.get(SESSION_COOKIE)?.value)?.user_id ?? null

export function GET(req: NextRequest) {
  const userId = auth(req)
  if (!userId) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  return NextResponse.json({ collection: getCollection(userId), marks: getPurse(userId).marks, packet: PACKET }, { headers: NOSTORE })
}

export async function POST(req: NextRequest) {
  if (!sameOriginPost(req)) return NextResponse.json({ error: 'Cross-site request refused' }, { status: 403 })
  const userId = auth(req)
  if (!userId) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Body must be JSON' }, { status: 400 })
  if (b.op !== 'open') return NextResponse.json({ error: 'Unknown op' }, { status: 400 })
  if (Object.keys(b).some(k => k !== 'op')) return NextResponse.json({ error: 'The server rolls packets.' }, { status: 400, headers: NOSTORE })
  const r = openPacket(userId)
  if (!r.ok) return NextResponse.json({ error: r.error, marks: getPurse(userId).marks }, { status: 409, headers: NOSTORE })
  return NextResponse.json(r.value, { headers: NOSTORE })
}
