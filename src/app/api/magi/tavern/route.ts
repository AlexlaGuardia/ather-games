import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { gamesFinished } from '@/lib/accounts/purse'
import { tavernsFor } from '@/lib/magi-taverns'

// Magi TAVERNS (BETA M392 s1; the rule is lib/magi-taverns.ts). GET → { games, taverns: [{ id, town, label, placeholder,
// stakes, tables, open, gamesLeft, ... }] } for the signed-in account (games = settled tables, server truth). Signed out = 401
// and the lobby reads the card save's gamesPlayed through the same tavernsFor(). Seating is the purse's buy-in, which refuses
// a tavern still hidden (lib/accounts/purse.ts › buyIn).
const NOSTORE = { 'cache-control': 'no-store' }

export function GET(req: NextRequest) {
  const userId = readSessionToken(req.cookies.get(SESSION_COOKIE)?.value)?.user_id ?? null
  if (!userId) return NextResponse.json({ error: 'Sign in first', taverns: tavernsFor(0) }, { status: 401, headers: NOSTORE })
  const games = gamesFinished(userId)
  return NextResponse.json({ games, taverns: tavernsFor(games) }, { headers: NOSTORE })
}
