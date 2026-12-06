import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { getPurse } from '@/lib/accounts/purse'
import { buySingle, buySleeve, equipSleeve, getStore } from '@/lib/accounts/magi-store'
import { dailySingles, dayKey, SLEEVES, DEFAULT_SLEEVE } from '@/app/magii/lib/store'

// Magi store, the Marks half (BETA M491 s1; rules in lib/accounts/magi-store.ts). WHO is the session.
//   GET  → signed in: { day, singles[{slot,id,finish,price,bought}], sleeves[{id,price,owned}], equipped, marks }
//          signed out: the same day's singles + sleeves (nothing owned, classic equipped), signedIn: false
//   POST { op: 'single', day, slot } → buy one of today's singles: debit + grant in one transaction
//   POST { op: 'sleeve', id }        → buy a sleeve
//   POST { op: 'equip', id }         → equip an owned sleeve (or classic)
//   Refusals (short purse, already bought, stale day, not owned) = 409 with the current marks; nothing changed.
const NOSTORE = { 'cache-control': 'no-store' }
const auth = (req: NextRequest) => readSessionToken(req.cookies.get(SESSION_COOKIE)?.value)?.user_id ?? null

export function GET(req: NextRequest) {
  const userId = auth(req)
  if (!userId) {
    const day = dayKey()
    return NextResponse.json({
      signedIn: false, day, singles: dailySingles(day).map(s => ({ ...s, bought: false })),
      sleeves: SLEEVES.map(s => ({ id: s.id, price: s.price, owned: s.id === DEFAULT_SLEEVE })), equipped: DEFAULT_SLEEVE, marks: 0,
    }, { headers: NOSTORE })
  }
  return NextResponse.json({ signedIn: true, ...getStore(userId) }, { headers: NOSTORE })
}

export async function POST(req: NextRequest) {
  if (!sameOriginPost(req)) return NextResponse.json({ error: 'Cross-site request refused' }, { status: 403 })
  const userId = auth(req)
  if (!userId) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Body must be JSON' }, { status: 400 })
  const r = b.op === 'single' ? buySingle(userId, b.day, b.slot)
    : b.op === 'sleeve' ? buySleeve(userId, b.id)
    : b.op === 'equip' ? equipSleeve(userId, b.id)
    : null
  if (!r) return NextResponse.json({ error: 'Unknown op' }, { status: 400 })
  if (!r.ok) return NextResponse.json({ error: r.error, marks: getPurse(userId).marks }, { status: 409, headers: NOSTORE })
  return NextResponse.json(r.value, { headers: NOSTORE })
}
