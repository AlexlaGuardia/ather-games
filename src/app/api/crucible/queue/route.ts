import { NextResponse, type NextRequest } from 'next/server'
import { readSessionToken, SESSION_COOKIE } from '@/lib/accounts/session'
import { sameOriginPost } from '@/lib/accounts/save-guards'
import { CRU_QUEUE, joinCru, leaveCru, isCruKey } from '@/app/shimmer/open/ather/crucible-queue'
import { invite, answer, launch, launchSize, hostPoll, mateView, hostView, disband } from '@/app/shimmer/open/ather/crucible-invite'
import { SQUADS } from '@/app/shimmer/open/ather/crucible-squads'
import { cruState, saveCru } from '@/lib/accounts/crucible-store'

// BETA M493 s7: THE CRUCIBLE QUEUE (the rule in app/shimmer/open/ather/crucible-queue.ts). Magi's quick match route, the same shape:
//   POST { op: 'join', guest, size, now? } -> join (now: true = M520 'Launch now': this unit's match starts at once, bots fill), or poll your ticket (idempotent; poll every ~1.5 s)
//        -> { state: 'waiting', waited, waitMs, inLine, size } | { state: 'matched', code, squads, sqs, keepers }
//   POST { op: 'leave', guest }      -> out of the line / let go of the match -> { state: 'left' }
// s7b (Alex 12-08): queued FROM THE SHIP, the chord by INVITE (crucible-invite.ts). `chord` = the chord code, `me` = this page's
// roster look:
//   POST { op: 'invite', chord, me, name, mates: [{ id, name }] } -> the host's party view (host = me, any zone)
//   POST { op: 'party', chord, me }                  -> the host's party view (its poll before launch)
//   POST { op: 'launch', chord, me }                 -> host + every mate who said yes = the unit; then 'join' with chord + me
//   POST { op: 'invites', chord, me }                -> a chordmate's poll: none | asked/yes/no (+ host) | go (code, sq, i, squads)
//   POST { op: 'answer', chord, me, yes }            -> a chordmate says yes / no (a no after launch takes it out of the unit)
// The host's 'join' with chord + me takes the launch's size (never the client's), and drops quiet mates; 'leave' disbands it.
// WHO in the line: the signed-in account (u:<id>), else the tab's guest id (g:<guest>). Every keeper may queue.
// The line lives in this process's memory (ather-games runs one fork-mode process). M520 s3: every op also writes it to accounts.db
// (lib/accounts/crucible-store.ts), and a fresh process resumes it, so a deploy / restart drops no party and no place in line.
const NOSTORE = { 'cache-control': 'no-store' }
const queue = () => cruState(Date.now()).q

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
  const now = Date.now(), { q, ps } = cruState(now)
  const J = (o: unknown) => { try { saveCru({ q, ps }, now) } catch { /* the line still runs in memory */ } return NextResponse.json(o, { headers: NOSTORE }) }
  const chord = b.chord, me = typeof b.me === 'string' ? b.me : ''
  if (b.op === 'join') {
    if (chord) hostPoll(ps, q, chord, me, now)
    const t = joinCru(q, key, chord ? launchSize(ps, chord, key) : 1, now, undefined, b.now === true)
    if (chord) hostPoll(ps, q, chord, me, now)
    return J(t)
  }
  if (b.op === 'leave') { disband(ps, chord, me); return J(leaveCru(q, key, now)) }
  if (b.op === 'invite') {
    const mates = Array.isArray(b.mates) ? (b.mates as unknown[]).slice(0, 8).map(m => (m && typeof m === 'object' ? m as { id: string; name?: string } : { id: '' })) : []
    return J({ party: hostView(invite(ps, String(chord ?? ''), me, key, typeof b.name === 'string' ? b.name : '', mates, now), now) })
  }
  if (b.op === 'party') { hostPoll(ps, q, chord, me, now); const p = typeof chord === 'string' ? ps.get(chord) : undefined; return J({ party: p && p.host === me ? hostView(p, now) : null }) }
  if (b.op === 'launch') return J({ party: hostView(launch(ps, String(chord ?? ''), me, now), now) })
  if (b.op === 'invites') return J(mateView(ps, q, chord, me, now, SQUADS))
  if (b.op === 'answer') { answer(ps, q, String(chord ?? ''), me, b.yes === true, now); return J(mateView(ps, q, chord, me, now, SQUADS)) }
  return NextResponse.json({ error: 'op must be join, leave, invite, party, launch, invites or answer' }, { status: 400 })
}
