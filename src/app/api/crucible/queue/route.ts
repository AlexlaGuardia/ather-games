import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { CRU_QUEUE, newCruQueue, joinCru, leaveCru, isCruKey, type CruQueue } from '@/app/shimmer/open/ather/crucible-queue'

// BETA M493 s7: THE CRUCIBLE QUEUE (the rule in app/shimmer/open/ather/crucible-queue.ts). Magi's quick match route, the same shape:
//   POST { op: 'join', guest, size } -> join, or poll your ticket (idempotent; poll every ~1.5 s)
//        -> { state: 'waiting', waited, waitMs, inLine, size } | { state: 'matched', code, squads, sqs, keepers }
//   POST { op: 'leave', guest }      -> out of the line / let go of the match -> { state: 'left' }
// size = 1 for a solo; a chord's lobby host queues for every chordmate who pressed Queue (size = them), the mates hear the answer
// over the chord's relay. WHO: the signed-in account (u:<id>), else the tab's guest id (g:<guest>). Every keeper may queue.
// The line lives in this process's memory (ather-games runs one fork-mode process); a restart empties it and pollers join again.
const NOSTORE = { 'cache-control': 'no-store' }
const g = globalThis as unknown as { __cruQueue?: CruQueue }
const queue = () => (g.__cruQueue ??= newCruQueue())

function keyOf(req: NextRequest, guest: unknown): string | null {
  const uid = readSessionToken(req.cookies.get(SESSION_COOKIE)?.value)?.user_id ?? null
  const k = uid ? 'u:' + String(uid).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64) : 'g:' + String(guest ?? '')
  return isCruKey(k) ? k : null
}

export function GET() {
  const q = queue()
  return NextResponse.json({ waiting: q.waiting.reduce((n, u) => n + u.size, 0), waitMs: CRU_QUEUE.WAIT_MS }, { headers: NOSTORE })
}

export async function POST(req: NextRequest) {
  if (!sameOriginPost(req)) return NextResponse.json({ error: 'Cross-site request refused' }, { status: 403 })
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Body must be JSON' }, { status: 400 })
  const key = keyOf(req, b.guest)
  if (!key) return NextResponse.json({ error: 'Bad guest id' }, { status: 400 })
  const now = Date.now()
  if (b.op === 'join') return NextResponse.json(joinCru(queue(), key, Number(b.size) || 1, now), { headers: NOSTORE })
  if (b.op === 'leave') return NextResponse.json(leaveCru(queue(), key, now), { headers: NOSTORE })
  return NextResponse.json({ error: 'op must be join or leave' }, { status: 400 })
}
