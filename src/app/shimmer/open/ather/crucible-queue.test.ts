// BETA M493 s7: the Crucible queue, by numbers. Run: npx tsx src/app/shimmer/open/ather/crucible-queue.test.ts
import { CRU_QUEUE, UNIT_MAX, newCruQueue, joinCru, leaveCru, tickCru, packMatch, chunks, unitSize, newMatchCode, isCruKey,
  matchUrl, queueAsked, type CruTicket } from './crucible-queue'
import { SEARCH_CAP_S } from '@/app/_components/lobby-launch'
import { MATCH_CAP, matchCode, squadWish, seatKeepers } from './crucible-match'
import { crucibleAllowed, crucibleSpawnPad, buildCrucible, CRUCIBLE_SEED } from './crucible-map'
import { crucibleSquads, SQUAD, SQUADS } from './crucible-squads'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
let n = 0
const code = () => 'QTEST' + (n++)
const U = (key: string, size: number) => ({ key, size })
const sqCount = (p: Map<string, number[]>) => { const c = Array(SQUADS).fill(0); for (const s of p.values()) for (const q of s) c[q]++; return c }
const matched = (t: CruTicket) => (t.state === 'matched' ? t : null)
/** everyone in `keys` polls every second from `from` to `to` (a live tab polls; one that stops is dropped) */
const pollAll = (q: ReturnType<typeof newCruQueue>, keys: [string, number][], from: number, to: number) => { for (let t = from; t < to; t += 1000) for (const [k, s] of keys) joinCru(q, k, s, t, code) }

// ── codes, keys, sizes ──
for (let i = 0; i < 50; i++) { const c = newMatchCode(); ok(matchCode('?match=' + c) === c, 'a queue code survives matchCode ' + c) }
ok(isCruKey('g:abcd1234') && isCruKey('u:42ab') && !isCruKey('g:ab') && !isCruKey('x') && !isCruKey(null), 'keys')
ok(unitSize(3) === 3 && unitSize(0) === 1 && unitSize(UNIT_MAX + 1) === 1 && unitSize('x') === 1 && unitSize(2.5) === 1, 'unit size off the wire')
ok(chunks(5).join() === '4,1' && chunks(4).join() === '4' && chunks(8).join() === '4,4' && chunks(1).join() === '1', 'chunks')

// ── packing ──
{
  const p = packMatch([1, 2, 3, 4].map(i => U('s' + i, 1)))
  ok(p.size === 4 && [...p.values()].every(s => s[0] === 0), 'four solos make ONE squad of 4')
  const p5 = packMatch([1, 2, 3, 4, 5].map(i => U('s' + i, 1)))
  ok(sqCount(p5).join() === '4,1,0,0', 'the fifth solo starts the next squad')
  for (const size of [2, 3, 4]) {
    const pc = packMatch([U('a', 1), U('chord', size), U('b', 1), U('c', 1)])
    const s = pc.get('chord')!
    ok(s.length === size && s.every(q => q === s[0]), `a chord of ${size} lands whole in one squad`)
    ok(sqCount(pc).every(c => c <= SQUAD), `no squad over ${SQUAD} (chord ${size})`)
  }
  // 3 + 2: the 2 does not fit beside the 3, never split to fill it
  const p32 = packMatch([U('three', 3), U('two', 2)])
  ok(p32.get('three')!.every(q => q === 0) && p32.get('two')!.every(q => q === 1), 'a chord of 2 beside a chord of 3 goes to its own squad')
  // the cap: 16 solos -> 15 placed, the 16th waits
  const p16 = packMatch(Array.from({ length: 16 }, (_, i) => U('s' + i, 1)))
  ok(p16.size === MATCH_CAP && !p16.has('s15'), 'never over MATCH_CAP: the 16th solo waits')
  // squads full: 4 chords of 3 fill four squads; a 2 cannot fit anywhere, a 1 can
  const pf = packMatch([U('a', 3), U('b', 3), U('c', 3), U('d', 3), U('e', 2), U('f', 1)])
  ok(!pf.has('e') && pf.has('f') && sqCount(pf).every(c => c <= SQUAD), 'a unit that fits nowhere waits; a smaller younger one may pass')
  // a chord bigger than a squad: cut in its own order, deterministic, all or nothing
  const pb = packMatch([U('big', 6)])
  ok(pb.get('big')!.join() === '0,0,0,0,1,1', 'a chord of 6 = 4 in squad 0 then 2 in squad 1 (member order)')
  ok(packMatch([U('big', 6)]).get('big')!.join() === pb.get('big')!.join(), 'the same chord packs the same way twice')
  const pb2 = packMatch([U('a', 3), U('b', 3), U('c', 3), U('big', 8)])
  ok(!pb2.has('big'), 'a big chord that cannot fit whole waits whole (never half in)')
  ok(sqCount(pb2).join() === '3,3,3,0', 'and leaves the others as packed')
  // every packing keeps seatKeepers' answer: wishes = the packed squads, nobody moved
  const units = [U('a', 1), U('b', 2), U('c', 1), U('d', 4), U('e', 3), U('f', 1), U('g', 2)]
  const pk = packMatch(units)
  const ks = [...pk].flatMap(([k, s], ui) => s.map((q, i) => ({ id: `${k}${i}`, since: ui * 10 + i, wish: q })))
  const seats = seatKeepers(ks, SQUADS)
  ok(ks.every(k => seats.get(k.id)?.squad === k.wish), 'every queued keeper sits in the squad the queue gave (s6 seats agree)')
}

// ── the line ──
{
  const q = newCruQueue(); n = 0
  const a = joinCru(q, 'g:aaaa1', 1, 0, code)
  ok(a.state === 'waiting' && a.waitMs === CRU_QUEUE.WAIT_MS, 'a solo waits')
  const b = joinCru(q, 'g:bbbb1', 1, 1000, code)
  ok(b.state === 'waiting' && b.inLine === 2, 'two in line')
  ok(joinCru(q, 'g:aaaa1', 1, 5000, code).state === 'waiting', 'the poll before the clock: still waiting')
  pollAll(q, [['g:aaaa1', 1], ['g:bbbb1', 1]], 6000, CRU_QUEUE.WAIT_MS)
  ok(q.matched.size === 0, 'nothing starts before WAIT_MS')
  const a2 = matched(joinCru(q, 'g:aaaa1', 1, CRU_QUEUE.WAIT_MS, code)), b2 = matched(joinCru(q, 'g:bbbb1', 1, CRU_QUEUE.WAIT_MS + 1, code))
  ok(!!a2 && !!b2 && a2.code === b2.code, 'two solos -> the SAME match when the clock runs out (bots fill)')
  ok(!!a2 && !!b2 && a2.sqs[0] === b2.sqs[0], 'two solos share a squad')
  ok(!!a2 && a2.keepers === 2 && a2.squads === SQUADS, 'the match knows its keepers')
  ok(matched(joinCru(q, 'g:aaaa1', 1, CRU_QUEUE.WAIT_MS + 5000, code))?.code === a2?.code, 'a later poll reads the same match')
  ok(leaveCru(q, 'g:aaaa1', CRU_QUEUE.WAIT_MS + 6000).state === 'left', 'leave')
  ok(joinCru(q, 'g:aaaa1', 1, CRU_QUEUE.WAIT_MS + 7000, code).state === 'waiting', 'joining after leave = a fresh wait')
}
{
  // full = at once
  const q = newCruQueue(); n = 0
  let last: CruTicket = { state: 'left' }
  for (let i = 0; i < MATCH_CAP; i++) last = joinCru(q, `g:solo${i}x`, 1, i, code)
  ok(last.state === 'matched', 'MATCH_CAP keepers start a match at once, no clock')
  ok(joinCru(q, 'g:soloLATE', 1, 20, code).state === 'waiting', 'the next keeper starts a new line')
}
{
  // a chord's host queues for its chord: one unit, one squad, never split even when solos come first
  const q = newCruQueue(); n = 0
  joinCru(q, 'g:solo1aa', 1, 0, code); joinCru(q, 'g:solo2aa', 1, 0, code); joinCru(q, 'g:solo3aa', 1, 0, code)
  joinCru(q, 'g:host1aa', 2, 100, code)
  pollAll(q, [['g:solo1aa', 1], ['g:solo2aa', 1], ['g:solo3aa', 1], ['g:host1aa', 2]], 1000, CRU_QUEUE.WAIT_MS)
  const t = matched(joinCru(q, 'g:host1aa', 2, CRU_QUEUE.WAIT_MS + 1, code))
  ok(!!t && t.sqs.length === 2 && t.sqs[0] === t.sqs[1], 'a 2-keeper chord lands in one squad')
  const s1 = matched(joinCru(q, 'g:solo1aa', 1, CRU_QUEUE.WAIT_MS + 2, code))
  ok(!!t && !!s1 && s1.code === t.code && s1.sqs[0] !== t.sqs[0], 'beside three solos, the chord takes the next squad (3 + 2 > 4)')
  // a size change while waiting keeps the place
  const q2 = newCruQueue()
  joinCru(q2, 'g:hostBBB', 1, 0, code); joinCru(q2, 'g:otherBB', 1, 10, code)
  const w = joinCru(q2, 'g:hostBBB', 3, 20, code)
  ok(w.state === 'waiting' && w.size === 3 && q2.waiting[0].key === 'g:hostBBB', 'a mate pressing Queue grows the unit, its place kept')
}
{
  // stale waiters drop; nothing forms from nobody
  const q = newCruQueue(); n = 0
  joinCru(q, 'g:gone1aa', 1, 0, code)
  tickCru(q, CRU_QUEUE.STALE_MS + 1, code)
  ok(q.waiting.length === 0 && q.matched.size === 0, 'a waiter that stops polling is dropped, no match made')
}

// ── M520 s1 (Alex 12-09, was s7b's 45 s): search up to 300 s for other teams, then bots fill ──
{
  ok(CRU_QUEUE.WAIT_MS === 300_000 && CRU_QUEUE.WAIT_MS === SEARCH_CAP_S * 1000, 'the search cap is 300 s (the lobby\'s SEARCH_CAP_S)')
  const q = newCruQueue(); n = 0
  pollAll(q, [['g:solo1', 1]], 0, 300_000)
  ok(q.matched.size === 0 && joinCru(q, 'g:solo1', 1, 299_999, code).state === 'waiting', 'a solo still searches at 299.999 s')
  const t = matched(joinCru(q, 'g:solo1', 1, 300_000, code))
  ok(!!t && t.keepers === 1, 'and goes in at 300 s (bots take the other seats)')
}
// ── M520 s1: Launch now (until beta) = this unit's match starts at once, bots fill ──
{
  const q = newCruQueue(); n = 0
  ok(joinCru(q, 'g:solo1', 1, 0, code).state === 'waiting', 'a plain join waits')
  const t = matched(joinCru(q, 'g:solo1', 1, 1000, code, true))
  ok(!!t && t.keepers === 1, 'Launch now on a waiting unit: matched at once')
  const q2 = newCruQueue()
  ok(!!matched(joinCru(q2, 'g:host1', 2, 0, code, true)), 'Launch now as the first join: matched at once')
  const q3 = newCruQueue()
  joinCru(q3, 'g:solo1', 1, 0, code); joinCru(q3, 'g:solo2', 1, 500, code)
  const r = matched(joinCru(q3, 'g:solo2', 1, 1000, code, true))
  ok(!!r && r.keepers === 2 && matched(joinCru(q3, 'g:solo1', 1, 1100, code))?.code === r.code, 'a rush takes the waiting keepers that fit into the same match')
  const q4 = newCruQueue()
  joinCru(q4, 'g:solo1', 1, 0, code, false)
  ok(joinCru(q4, 'g:solo1', 1, 1000, code).state === 'waiting', 'a plain poll never rushes')
}

// ── the URL a matched keeper walks to, and the gate it opens ──
{
  const u = matchUrl('QABCDEF', 2, 1), s = u.slice(u.indexOf('?'))
  ok(matchCode(s) === 'QABCDEF' && squadWish(s, SQUADS) === 2 && crucibleSquads(s) === SQUADS && queueAsked(s), 'the match URL carries code, squad, squads, queue')
  const c = buildCrucible(CRUCIBLE_SEED, { x: 0, z: 0, y: 100 })
  ok(c.pads[crucibleSpawnPad(s)].chamber === 2, 'set down in its squad\'s chamber')
  ok(crucibleAllowed(s, false, 'production'), 'a NON-owner with a queued match URL gets the Crucible')
  ok(!crucibleAllowed('?crucible=1', false, 'production') && !crucibleAllowed('?crucible=1&crucibleq=1', false, 'production'), 'no match = still the owner\'s')
  ok(!crucibleAllowed('?crucible=1&match=QABCDEF&squads=4', false, 'production'), 'a hand-shared match without the queue flag stays the owner\'s')
  ok(crucibleAllowed('?crucible=1', true, 'production'), 'the owner keeps ?crucible=1')
}

console.log(`crucible-queue: ${pass} passed, ${fails.length} failed`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
