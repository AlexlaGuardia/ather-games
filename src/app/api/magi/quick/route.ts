import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { QUICK, newQueue, join, leave, isQueueKey, type QueueState } from '@/app/magii/lib/quick-match'

// Magi QUICK MATCH (BETA M391; the queue rule in app/magii/lib/quick-match.ts).
// One line for the whole game (Ather keepers and the Nyx side share it). The queue only says WHO shares a
// table code; the table itself is the shimmer-server card table (lib/table.ts), regulars fill empty chairs.
//   POST { op: 'join', guest, name } → join, or poll your ticket (idempotent; poll every ~1-2 s)
//        → { state: 'waiting', waited, waitMs, inLine } | { state: 'seated', code, players, names }
//   POST { op: 'leave', guest }      → out of the line / let go of your table → { state: 'left' }
// WHO: the signed-in account (u:<id>) when there is a session, else the browser's guest id (g:<guest>).
// The line lives in this process's memory (ather-games runs one fork-mode process); a restart empties it
// and every poller simply joins again.
const NOSTORE = { 'cache-control': 'no-store' }
const g = globalThis as unknown as { __magiQuick?: QueueState }
const queue = () => (g.__magiQuick ??= newQueue())

function keyOf(req: NextRequest, guest: unknown): string | null {
  const uid = readSessionToken(req.cookies.get(SESSION_COOKIE)?.value)?.user_id
  if (uid) {
    const k = 'u:' + String(uid).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64)
    return isQueueKey(k) ? k : null
  }
  const k = 'g:' + String(guest ?? '')
  return isQueueKey(k) ? k : null
}

export function GET() {
  const q = queue()
  return NextResponse.json({ waiting: q.waiting.length, waitMs: QUICK.WAIT_MS, seats: QUICK.SEATS }, { headers: NOSTORE })
}

export async function POST(req: NextRequest) {
  if (!sameOriginPost(req)) return NextResponse.json({ error: 'Cross-site request refused' }, { status: 403 })
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Body must be JSON' }, { status: 400 })
  const key = keyOf(req, b.guest)
  if (!key) return NextResponse.json({ error: 'Bad guest id' }, { status: 400 })
  const now = Date.now()
  if (b.op === 'join') {
    const name = typeof b.name === 'string' ? b.name.replace(/[^\p{L}\p{N} _'.-]/gu, '').trim() : ''
    return NextResponse.json(join(queue(), key, name, now), { headers: NOSTORE })
  }
  if (b.op === 'leave') return NextResponse.json(leave(queue(), key, now), { headers: NOSTORE })
  return NextResponse.json({ error: 'op must be join or leave' }, { status: 400 })
}
