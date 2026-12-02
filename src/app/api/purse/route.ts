import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { getPurse, migrate, move, spend, buyIn, settle } from '@/lib/accounts/purse'

// The one Marks purse (BETA M368 s3; rules in lib/accounts/purse.ts). WHO is the session; the body names only the act.
// Signed out = 401, and the client keeps its local play-money purse (never called Marks).
//   GET                                   → { marks, migrated }
//   POST { op: 'migrate', source, amount } → pour a local balance in once per source
//   POST { op: 'move', delta }              → the keeper's ledger earned / spent (open world); a credit is CLAMPED to what the
//                                             game can pay (M372: per move + rolling hour, owner exempt) → { marks, credited, clamped }
//   POST { op: 'spend', amount }            → a Magi collection unlock
//   POST { op: 'buyin', table, stake }      → sit down at a Magi table (balance checked here)
//   POST { op: 'settle', table, won, score } → the table ended; paid once

const NOSTORE = { 'cache-control': 'no-store' }
const auth = (req: NextRequest) => readSessionToken(req.cookies.get(SESSION_COOKIE)?.value)?.user_id ?? null
// M372: the OWNER (the httpOnly ather_owner cookie = OWNER_KEY, the same server check as /api/owner) bypasses the move caps,
// so ?tune=1 ] still grants. Never a client flag.
const isOwner = (req: NextRequest) => { const c = req.cookies.get('ather_owner')?.value; return !!c && !!process.env.OWNER_KEY && c === process.env.OWNER_KEY }

export function GET(req: NextRequest) {
  const userId = auth(req)
  if (!userId) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  return NextResponse.json(getPurse(userId), { headers: NOSTORE })
}

export async function POST(req: NextRequest) {
  if (!sameOriginPost(req)) return NextResponse.json({ error: 'Cross-site request refused' }, { status: 403 })
  const userId = auth(req)
  if (!userId) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Body must be JSON' }, { status: 400 })
  const r =
    b.op === 'migrate' ? migrate(userId, String(b.source ?? ''), b.amount)
    : b.op === 'move' ? move(userId, b.delta, { owner: isOwner(req) })
    : b.op === 'spend' ? spend(userId, b.amount)
    : b.op === 'buyin' ? buyIn(userId, b.table, b.stake)
    : b.op === 'settle' ? settle(userId, b.table, b.won, b.score)
    : { ok: false as const, error: 'Unknown op' }
  if (!r.ok) return NextResponse.json({ error: r.error, marks: getPurse(userId).marks }, { status: 409, headers: NOSTORE })
  return NextResponse.json(r.value, { headers: NOSTORE })
}
