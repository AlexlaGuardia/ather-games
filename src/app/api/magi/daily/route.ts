import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { claimDaily, getDaily, marksOf } from '@/lib/accounts/magi-daily'
import { dayKey } from '@/app/magii/lib/store'

// Magi daily packet + 7-day streak (BETA M503 s8; rules in lib/accounts/magi-daily.ts, the ladder in app/magii/lib/keep.ts).
//   GET  → signed in: { signedIn: true, day, ladder, claimed }; signed out: { signedIn: false, day, ladder: 1, claimed: false }
//   POST { op: 'claim', day } → today's reward, granted by the SERVER in one transaction
//        → { reward, cards, marks, collection, daily }; already claimed today / stale day = 409, nothing granted.
// The body names only the act and the store day the screen shows; the server picks the reward (a body naming one is refused).
const NOSTORE = { 'cache-control': 'no-store' }
const auth = (req: NextRequest) => readSessionToken(req.cookies.get(SESSION_COOKIE)?.value)?.user_id ?? null

export function GET(req: NextRequest) {
  const userId = auth(req)
  if (!userId) return NextResponse.json({ signedIn: false, day: dayKey(), ladder: 1, claimed: false }, { headers: NOSTORE })
  return NextResponse.json({ signedIn: true, ...getDaily(userId) }, { headers: NOSTORE })
}

export async function POST(req: NextRequest) {
  if (!sameOriginPost(req)) return NextResponse.json({ error: 'Cross-site request refused' }, { status: 403 })
  const userId = auth(req)
  if (!userId) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Body must be JSON' }, { status: 400 })
  if (b.op !== 'claim') return NextResponse.json({ error: 'Unknown op' }, { status: 400 })
  if (Object.keys(b).some(k => k !== 'op' && k !== 'day')) return NextResponse.json({ error: 'The server picks the reward.' }, { status: 400, headers: NOSTORE })
  const r = claimDaily(userId, b.day)
  if (!r.ok) return NextResponse.json({ error: r.error, code: r.code, marks: marksOf(userId), daily: getDaily(userId) }, { status: 409, headers: NOSTORE })
  return NextResponse.json(r.value, { headers: NOSTORE })
}
