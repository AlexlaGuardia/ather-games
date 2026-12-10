// ── BETA M493 s7b: THE SHIP'S INVITE (Alex 12-08: "the Crucible is queued FROM THE SHIP"; the ship's queue panel gets an INVITE option
// before launch, so the chord enters the queue together). Replaces s7's same-zone Fair-lobby grouping for the Crucible.
//
// Who: a CHORD (shared/chord.ts: lib/party's code + lib/party-lobby's cross-zone roster). The keeper at the ship (the HOST of this
// launch) invites the chordmates the roster lists, wherever they stand; each mate's page hears the invite by polling the same route
// (api/crucible/queue, op 'invites') and answers yes / no. The host launches when it likes: the host + every mate who said YES go
// into the line as ONE unit (crucible-queue.ts › joinCru, size = them; packMatch never splits it, >4 is cut as before). A mate who
// said no, never answered by ANSWER_MS, or whose page went quiet (STALE_MS) is simply not in it: the rest queue on.
// A mate who accepted may still drop out before the match forms: the unit shrinks and KEEPS its place in the line.
// When the line matches the host's unit, member i of the launch order goes to sqs[i] (the same squad for a chord of <= 4).
// Ids: a chordmate is its roster `look` (the browser id the lobby seats it by); the host's line key is the route's (u:/g:).
// Trust: the chord code is the only secret (as the relay's party rooms); flag-gated v1 (?crucibleq=1).
// PURE: the clock is passed in. Test: crucible-invite.test.ts.
import { type CruQueue, unitSize, UNIT_MAX, CRU_QUEUE } from './crucible-queue'

export const CRU_INVITE = {
  /** an invite not answered in this long counts as a no */
  ANSWER_MS: 30_000,
  /** a page (host or mate) that has not polled for this long has gone */
  STALE_MS: 10_000,
  /** M520 s2: a mate who said YES stands in the lobby (a 3D stage over the world): its first frames can stall the page's poll for
   *  seconds (shader compile), so a yes keeps its seat this long without a poll before it counts as gone */
  STALE_YES_MS: 30_000,
  /** a party is forgotten this long after its last poll */
  KEEP_MS: 120_000,
} as const

export type MateState = 'asked' | 'yes' | 'no'
export interface PartyMate { id: string; name: string; state: MateState; seen: number }
export interface CruParty {
  chord: string; host: string; hostKey: string; hostName: string
  at: number; seen: number
  mates: PartyMate[]
  /** set at launch: [host, ...mates who said yes], the unit's member order */
  order: string[] | null
  /** frozen once the line matched the unit */
  done: boolean
}
export type CruParties = Map<string, CruParty>
export const newCruParties = (): CruParties => new Map()

const CHORD_RE = /^[A-Za-z0-9_-]{2,24}$/, ID_RE = /^[A-Za-z0-9_:-]{2,64}$/
export const isChord = (c: unknown): c is string => typeof c === 'string' && CHORD_RE.test(c)
export const isMateId = (c: unknown): c is string => typeof c === 'string' && ID_RE.test(c)
const nm = (v: unknown) => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N} _'.-]/gu, '').slice(0, 24) : '')

/** a mate's answer as of `now`: an unanswered invite past ANSWER_MS, or a quiet page, is a no */
export function mateState(m: PartyMate, p: CruParty, now: number): MateState {
  if (m.state === 'no') return 'no'
  if (m.state === 'asked' && now - p.at >= CRU_INVITE.ANSWER_MS) return 'no'
  if (now - m.seen > (m.state === 'yes' ? CRU_INVITE.STALE_YES_MS : CRU_INVITE.STALE_MS) && !(m.state === 'asked' && m.seen === p.at)) return 'no'
  return m.state
}

/** drop parties nobody polls; settle each mate's state */
export function tickParties(ps: CruParties, now: number) {
  for (const [k, p] of ps) {
    if (now - p.seen > CRU_INVITE.KEEP_MS) { ps.delete(k); continue }
    if (p.done) continue
    for (const m of p.mates) m.state = mateState(m, p, now)
  }
}

/** the host invites `mates` (roster looks + names, not itself) to a launch of chord `chord`. A fresh invite replaces this host's
 *  unlaunched one; a launch already in the line (another host's, or this one's) is not overwritten. */
export function invite(ps: CruParties, chord: string, host: string, hostKey: string, hostName: string, mates: readonly { id: string; name?: string }[], now: number): CruParty | null {
  if (!isChord(chord) || !isMateId(host)) return null
  tickParties(ps, now)
  const old = ps.get(chord)
  if (old && old.order && !old.done) return old.host === host ? old : null   // a launch in the line is never overwritten
  const seen = new Set([host]), list: PartyMate[] = []
  for (const m of mates) {
    if (!isMateId(m.id) || seen.has(m.id) || list.length >= UNIT_MAX - 1) continue
    seen.add(m.id); list.push({ id: m.id, name: nm(m.name), state: 'asked', seen: now })
  }
  const p: CruParty = { chord, host, hostKey, hostName: nm(hostName), at: now, seen: now, mates: list, order: null, done: false }
  ps.set(chord, p)
  return p
}

/** a mate answers (yes / no). After launch a 'no' takes the mate out of the unit (the rest stay queued, same place). */
export function answer(ps: CruParties, q: CruQueue | null, chord: string, id: string, yes: boolean, now: number): CruParty | null {
  tickParties(ps, now)
  const p = ps.get(chord); if (!p || p.done) return p ?? null
  const m = p.mates.find(x => x.id === id); if (!m) return p
  m.seen = now
  if (!p.order) { if (m.state !== 'no') m.state = yes ? 'yes' : 'no'; return p }
  if (!yes && p.order.includes(id)) {   // dropped out of a queued launch
    m.state = 'no'; p.order = p.order.filter(x => x !== id)
    resize(q, p)
  }
  return p
}

/** the host launches: host + every mate whose answer is YES now = the unit's order; the rest are out */
export function launch(ps: CruParties, chord: string, host: string, now: number): CruParty | null {
  tickParties(ps, now)
  const p = ps.get(chord); if (!p || p.host !== host) return null
  if (!p.order) {
    for (const m of p.mates) if (m.state !== 'yes') m.state = 'no'
    p.order = [p.host, ...p.mates.filter(m => m.state === 'yes').map(m => m.id)]
  }
  p.seen = now
  return p
}

/** the unit size the host's line poll should carry (1 = no launch on file) */
export function launchSize(ps: CruParties, chord: unknown, hostKey: string): number {
  if (!isChord(chord)) return 1
  const p = ps.get(chord)
  return p && p.order && p.hostKey === hostKey ? unitSize(p.order.length) : 1
}

/** quiet accepted mates leave a queued launch (as a 'no' after launch); the host's poll calls this */
export function hostPoll(ps: CruParties, q: CruQueue | null, chord: unknown, host: unknown, now: number) {
  if (!isChord(chord)) return
  const p = ps.get(chord); if (!p || p.host !== host) return
  p.seen = now
  tickParties(ps, now)
  if (p.order && !p.done) {
    const keep = p.order.filter(id => id === p.host || p.mates.find(m => m.id === id)?.state === 'yes')
    if (keep.length !== p.order.length) { p.order = keep; resize(q, p) }
  }
  markDone(p, q)
}

function resize(q: CruQueue | null, p: CruParty) {
  if (!q || !p.order) return
  const u = q.waiting.find(x => x.key === p.hostKey)
  if (u) u.size = unitSize(p.order.length)   // keeps `since`: the unit keeps its place
}
function markDone(p: CruParty, q: CruQueue | null) { if (q && p.order && q.matched.has(p.hostKey)) p.done = true }

/** the host lets the launch go (leaves the line / closes the panel) */
export function disband(ps: CruParties, chord: unknown, host: unknown) {
  if (!isChord(chord)) return
  const p = ps.get(chord); if (p && p.host === host) ps.delete(chord)
}

export type InviteView =
  | { state: 'none' }
  | { state: 'asked' | 'yes' | 'no'; host: string; hostName: string; queued: boolean; left: number; search?: MateSearch }
  | { state: 'go'; code: string; sq: number; i: number; squads: number }

/** M520 s2: the host's unit in the line, as the accepted mate's lobby shows it (the same clock the host's ticket reads) */
export interface MateSearch { waited: number; waitMs: number; inLine: number; rush: boolean }
export function mateSearch(q: CruQueue | null, p: CruParty, now: number): MateSearch | undefined {
  if (!q || !p.order || p.done || !q.waiting.length) return undefined
  const u = q.waiting.find(x => x.key === p.hostKey); if (!u) return undefined
  return { waited: now - q.waiting[0].since, waitMs: CRU_QUEUE.WAIT_MS, inLine: q.waiting.reduce((n, x) => n + x.size, 0), rush: !!u.rush }
}

/** what a chordmate's page reads (its poll: refreshes `seen`) */
export function mateView(ps: CruParties, q: CruQueue | null, chord: unknown, id: unknown, now: number, squads: number): InviteView {
  if (!isChord(chord) || !isMateId(id)) return { state: 'none' }
  tickParties(ps, now)
  const p = ps.get(chord); if (!p || p.host === id) return { state: 'none' }
  const m = p.mates.find(x => x.id === id); if (!m) return { state: 'none' }
  if (!p.done) { m.seen = now; markDone(p, q) }
  if (p.done && p.order) {
    const i = p.order.indexOf(id), t = q?.matched.get(p.hostKey)
    if (i >= 0 && t && i < t.sqs.length) return { state: 'go', code: t.code, sq: t.sqs[i], i, squads }
    if (i < 0) return { state: 'no', host: p.host, hostName: p.hostName, queued: true, left: 0 }
  }
  const search = m.state === 'yes' ? mateSearch(q, p, now) : undefined
  return { state: m.state, host: p.host, hostName: p.hostName, queued: !!p.order, left: Math.max(0, CRU_INVITE.ANSWER_MS - (now - p.at)), ...(search ? { search } : {}) }
}

/** what the host's ship panel reads */
export function hostView(p: CruParty | null | undefined, now: number) {
  if (!p) return null
  return { chord: p.chord, launched: !!p.order, order: p.order ?? [], left: Math.max(0, CRU_INVITE.ANSWER_MS - (now - p.at)),
    mates: p.mates.map(m => ({ id: m.id, name: m.name, state: p.done ? m.state : mateState(m, p, now) })) }
}
export type HostView = NonNullable<ReturnType<typeof hostView>>

/** plain UI placeholders for @lark (no canon words) */
export const CRU_INVITE_UI = {
  invite: 'Invite your chord',
  invited: 'Invited',
  asked: 'Asked',
  yes: 'Coming',
  no: 'Not coming',
  none: 'No chordmates',
  prompt: '{name} invites you to the Crucible',
  accept: 'Join',
  decline: 'Not now',
  joined: 'Waiting for {name} to queue',
  queuedWith: 'In the queue with {name}',
} as const
