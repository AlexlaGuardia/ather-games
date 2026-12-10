// BETA M493 s7b: the ship's invite, by numbers. Run: npx tsx src/app/shimmer/open/ather/crucible-invite.test.ts
import { CRU_QUEUE, newCruQueue, joinCru, type CruTicket } from './crucible-queue'
import { CRU_INVITE, newCruParties, invite, answer, launch, launchSize, hostPoll, mateView, hostView, disband, isChord } from './crucible-invite'
import { SQUADS } from './crucible-squads'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
let n = 0
const code = () => 'QINV' + (n++)
const W = CRU_QUEUE.WAIT_MS
const HK = 'u:host1', CH = 'CHORD1'
const matched = (t: CruTicket) => (t.state === 'matched' ? t : null)

/** the host's ship panel poll: the launch's size, quiet mates dropped (what the route does) */
function hostJoin(ps: ReturnType<typeof newCruParties>, q: ReturnType<typeof newCruQueue>, now: number) {
  hostPoll(ps, q, CH, 'hostlook', now)
  const t = joinCru(q, HK, launchSize(ps, CH, HK), now, code)
  hostPoll(ps, q, CH, 'hostlook', now)
  return t
}
/** mates poll their invite every second from..to (a live page polls) */
const matesPoll = (ps: ReturnType<typeof newCruParties>, q: ReturnType<typeof newCruQueue>, ids: string[], from: number, to: number) => {
  for (let t = from; t < to; t += 1000) for (const id of ids) mateView(ps, q, CH, id, t, SQUADS)
}

// ── ids ──
ok(isChord('CHORD1') && isChord('QC12AB') && !isChord('x') && !isChord('a b') && !isChord(null), 'chord codes')
ok(invite(newCruParties(), 'bad code!', 'hostlook', HK, 'H', [], 0) === null, 'a bad chord code invites nobody')

// ── the group: invited on other plots / zones (the server never asks where), all accept -> ONE unit, ONE squad, each mate its go ──
{
  const ps = newCruParties(), q = newCruQueue(); n = 0
  const p = invite(ps, CH, 'hostlook', HK, 'Host', [{ id: 'mateA', name: 'A' }, { id: 'mateB', name: 'B' }, { id: 'hostlook' }, { id: 'mateA' }], 0)!
  ok(p.mates.length === 2, 'the host and a repeated mate are invited once (2 mates)')
  ok(mateView(ps, q, CH, 'mateA', 500, SQUADS).state === 'asked', 'mate A sees the invite')
  ok(mateView(ps, q, CH, 'stranger', 500, SQUADS).state === 'none' && mateView(ps, q, 'OTHER1', 'mateA', 500, SQUADS).state === 'none', 'nobody else sees it')
  answer(ps, q, CH, 'mateA', true, 1000); answer(ps, q, CH, 'mateB', true, 1500)
  ok(hostView(ps.get(CH), 2000)!.mates.every(m => m.state === 'yes'), 'the host sees both coming')
  ok(launchSize(ps, CH, HK) === 1, 'before launch the host is a unit of 1')
  launch(ps, CH, 'hostlook', 2000)
  ok(launchSize(ps, CH, HK) === 3, 'launched: the unit is host + 2')
  // three strangers queue too (solos)
  const t0 = 2000
  for (let t = t0; t < t0 + W; t += 1000) { hostJoin(ps, q, t); for (const s of ['g:s1aa', 'g:s2aa', 'g:s3aa']) joinCru(q, s, 1, t, code); matesPoll(ps, q, ['mateA', 'mateB'], t, t + 1) }
  const w = joinCru(q, HK, launchSize(ps, CH, HK), t0 + W - 1, code)
  ok(w.state === 'waiting' && w.size === 3, 'the group waits as ONE unit of 3')
  const h = matched(hostJoin(ps, q, t0 + W))!
  ok(!!h && h.sqs.length === 3 && h.sqs.every(s => s === h.sqs[0]), 'the launch lands whole in one squad')
  const a = mateView(ps, q, CH, 'mateA', t0 + W + 200, SQUADS), b = mateView(ps, q, CH, 'mateB', t0 + W + 400, SQUADS)
  ok(a.state === 'go' && b.state === 'go' && a.code === h.code && b.code === h.code, 'both mates read the host\'s match code')
  ok(a.state === 'go' && b.state === 'go' && a.sq === h.sqs[0] && b.sq === h.sqs[0] && a.i === 1 && b.i === 2, 'and the host\'s squad, members 1 and 2')
  const s1 = matched(joinCru(q, 'g:s1aa', 1, t0 + W + 1, code))!
  ok(s1.code === h.code && (s1.sqs[0] !== h.sqs[0] || h.sqs.length + 1 <= 4), 'the strangers share the match, never splitting the group')
  ok(ps.get(CH)!.done && answer(ps, q, CH, 'mateA', false, t0 + W + 2000)!.order!.length === 3, 'once matched the launch is frozen')
}

// ── decline: the rest queue ──
{
  const ps = newCruParties(), q = newCruQueue(); n = 0
  invite(ps, CH, 'hostlook', HK, 'Host', [{ id: 'mateA' }, { id: 'mateB' }], 0)
  answer(ps, q, CH, 'mateA', true, 1000); answer(ps, q, CH, 'mateB', false, 1000)
  ok(answer(ps, q, CH, 'mateB', true, 1200)!.mates.find(m => m.id === 'mateB')!.state === 'no', 'a no stays a no')
  launch(ps, CH, 'hostlook', 2000)
  ok(launchSize(ps, CH, HK) === 2 && ps.get(CH)!.order!.join() === 'hostlook,mateA', 'a decline: host + the one who said yes queue')
  for (let t = 2000; t < 2000 + W; t += 1000) { hostJoin(ps, q, t); matesPoll(ps, q, ['mateA', 'mateB'], t, t + 1) }
  const h = matched(hostJoin(ps, q, 2000 + W))!
  ok(!!h && h.sqs.length === 2, 'the rest go in at the wait')
  const b = mateView(ps, q, CH, 'mateB', 2000 + W + 1, SQUADS)
  ok(b.state === 'no', 'the decliner is not sent in')
  ok(mateView(ps, q, CH, 'mateA', 2000 + W + 1, SQUADS).state === 'go', 'the one who accepted is')
}

// ── timeout: an invite never answered is a no; the rest queue ──
{
  const ps = newCruParties(), q = newCruQueue(); n = 0
  invite(ps, CH, 'hostlook', HK, 'Host', [{ id: 'mateA' }, { id: 'mateB' }], 0)
  answer(ps, q, CH, 'mateA', true, 1000)
  for (let t = 1000; t < CRU_INVITE.ANSWER_MS - 1000; t += 1000) mateView(ps, q, CH, 'mateA', t, SQUADS)
  ok(hostView(ps.get(CH), CRU_INVITE.ANSWER_MS - 1)!.mates.find(m => m.id === 'mateB')!.state === 'asked', 'an unanswered invite is still asked just before ANSWER_MS')
  ok(hostView(ps.get(CH), CRU_INVITE.ANSWER_MS)!.mates.find(m => m.id === 'mateB')!.state === 'no', 'and a no at ANSWER_MS')
  // a mate who polled once then went quiet is a no after STALE_MS
  const ps2 = newCruParties()
  invite(ps2, CH, 'hostlook', HK, 'Host', [{ id: 'mateC' }], 0); mateView(ps2, null, CH, 'mateC', 100, SQUADS)
  ok(hostView(ps2.get(CH), 100 + CRU_INVITE.STALE_MS + 1)!.mates[0].state === 'no', 'a page gone quiet is a no')
  // launch before anyone answered: the host goes alone, the pending are out
  const ps3 = newCruParties()
  invite(ps3, CH, 'hostlook', HK, 'Host', [{ id: 'mateD' }], 0); launch(ps3, CH, 'hostlook', 500)
  ok(launchSize(ps3, CH, HK) === 1 && answer(ps3, null, CH, 'mateD', true, 600)!.order!.length === 1, 'launch first: a late yes does not ride in')
  launch(ps, CH, 'hostlook', CRU_INVITE.ANSWER_MS)
  ok(launchSize(ps, CH, HK) === 2, 'the timed-out mate is out, the rest are a unit of 2')
}

// ── an accepted mate drops out of a QUEUED launch: the unit shrinks and keeps its place ──
{
  const ps = newCruParties(), q = newCruQueue(); n = 0
  invite(ps, CH, 'hostlook', HK, 'Host', [{ id: 'mateA' }, { id: 'mateB' }], 0)
  answer(ps, q, CH, 'mateA', true, 100); answer(ps, q, CH, 'mateB', true, 100)
  launch(ps, CH, 'hostlook', 200)
  joinCru(q, 'g:olds1', 1, 150, code)   // an older solo
  hostJoin(ps, q, 200)
  const since = q.waiting.find(u => u.key === HK)!.since
  answer(ps, q, CH, 'mateB', false, 5000)
  ok(q.waiting.find(u => u.key === HK)!.size === 2 && q.waiting.find(u => u.key === HK)!.since === since, 'a drop-out: the unit is 2 and keeps its place')
  // mate A's page goes quiet: dropped on the host's next poll
  for (let t = 5000; t < 5000 + CRU_INVITE.STALE_YES_MS + 2000; t += 1000) { hostJoin(ps, q, t); joinCru(q, 'g:olds1', 1, t, code) }
  ok(q.waiting.find(u => u.key === HK)?.size === 1 && ps.get(CH)!.order!.join() === 'hostlook', 'an accepted mate whose page went quiet leaves; the host still queues')
}

// ── one launch per chord in the line ──
{
  const ps = newCruParties()
  invite(ps, CH, 'hostlook', HK, 'Host', [{ id: 'mateA' }], 0); launch(ps, CH, 'hostlook', 100)
  ok(invite(ps, CH, 'mateA', 'g:mateAkey', 'A', [{ id: 'hostlook' }], 200) === null, 'a chordmate cannot overwrite a launch in the line')
  ok(launch(ps, CH, 'mateA', 300) === null, 'nor launch someone else\'s')
  disband(ps, CH, 'mateA'); ok(ps.has(CH), 'nor disband it')
  disband(ps, CH, 'hostlook'); ok(!ps.has(CH), 'the host can')
  const p2 = invite(ps, CH, 'hostlook', HK, 'Host', [{ id: 'mateA' }], 400)!
  ok(invite(ps, CH, 'hostlook', HK, 'Host', [{ id: 'mateB' }], 500)!.mates[0].id === 'mateB' && p2 !== ps.get(CH), 're-inviting before launch replaces the invite')
  ok(mateView(ps, null, CH, 'hostlook', 600, SQUADS).state === 'none', 'the host never sees its own invite')
}

// ── M520 s2: the accepted mate's lobby reads the host's search (same clock as the host's ticket) ──
{
  const ps = newCruParties(), q = newCruQueue(); n = 0
  invite(ps, CH, 'hostlook', HK, 'Host', [{ id: 'mateA', name: 'A' }, { id: 'mateB', name: 'B' }], 0)
  const asked = mateView(ps, q, CH, 'mateA', 100, SQUADS)
  ok(asked.state === 'asked' && !('search' in asked && asked.search), 'asked: no search yet')
  answer(ps, q, CH, 'mateA', true, 200); answer(ps, q, CH, 'mateB', false, 200)
  const pre = mateView(ps, q, CH, 'mateA', 300, SQUADS)
  ok(pre.state === 'yes' && !pre.queued && !pre.search, 'accepted, before Launch: waiting on the host, no search')
  joinCru(q, 'g:early', 1, 400, code)   // a stranger already in the line: the clock is the line's oldest
  launch(ps, CH, 'hostlook', 1000); const ht = hostJoin(ps, q, 1000); matesPoll(ps, q, ['mateA'], 1000, 6001)
  const ht2 = hostJoin(ps, q, 6000)
  const v = mateView(ps, q, CH, 'mateA', 6000, SQUADS)
  ok(ht.state === 'waiting' && ht2.state === 'waiting' && v.state === 'yes' && v.queued && !!v.search, 'launched: the mate sees the search')
  ok(v.state === 'yes' && ht2.state === 'waiting' && v.search!.waited === ht2.waited && v.search!.waitMs === ht2.waitMs && v.search!.waitMs === W && v.search!.inLine === ht2.inLine, 'the mate\'s clock = the host\'s ticket (waited, waitMs, in line)')
  ok(v.state === 'yes' && v.search!.rush === false, 'no rush yet')
  const no = mateView(ps, q, CH, 'mateB', 6100, SQUADS)
  ok(!('search' in no && no.search), 'a mate who said no never reads the search')
  q.waiting.find(u => u.key === HK)!.rush = true   // Launch now marks the unit (the next tick matches it at once)
  const r = mateView(ps, q, CH, 'mateA', 6200, SQUADS)
  ok(r.state === 'yes' && r.search?.rush === true, 'Launch now: the mate sees the rush')
  const g = matched(joinCru(q, HK, launchSize(ps, CH, HK), 6300, code, true))
  const r2 = mateView(ps, q, CH, 'mateA', 6400, SQUADS)
  ok(!!g && r2.state === 'go' && r2.code === g.code, 'then the rush matches and the mate goes (no search left to read)')
}

// ── M520 s2: a yes survives a long stall (the lobby's stage compiling), an ask does not; a yes quiet past STALE_YES_MS is gone ──
{
  const ps = newCruParties(), q = newCruQueue(); n = 0
  invite(ps, CH, 'hostlook', HK, 'Host', [{ id: 'mateA' }, { id: 'mateB' }], 0)
  mateView(ps, q, CH, 'mateA', 100, SQUADS); mateView(ps, q, CH, 'mateB', 100, SQUADS)
  answer(ps, q, CH, 'mateA', true, 200)
  const t = 200 + CRU_INVITE.STALE_MS + 5000
  const hv = hostView(ps.get(CH), t)!
  ok(hv.mates.find(m => m.id === 'mateA')!.state === 'yes', 'a yes quiet for STALE_MS + 5 s keeps its seat')
  ok(hv.mates.find(m => m.id === 'mateB')!.state === 'no', 'an unanswered ask quiet that long is gone')
  ok(mateView(ps, q, CH, 'mateA', t, SQUADS).state === 'yes', 'and the yes reads yes when its page polls again')
  ok(hostView(ps.get(CH), t + CRU_INVITE.STALE_YES_MS + 1)!.mates.find(m => m.id === 'mateA')!.state === 'no', 'a yes quiet past STALE_YES_MS is gone')
}

console.log(`crucible-invite: ${pass} passed, ${fails.length} failed`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
