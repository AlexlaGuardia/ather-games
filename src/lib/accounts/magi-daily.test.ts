// The Magi daily packet + 7-day streak, server half (BETA M503 s8) — run: npx tsx src/lib/accounts/magi-daily.test.ts
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, upsertGoogleAccount, accountsDb } from './db'
import * as P from './purse'
import * as C from './magi-collection'
import * as D from './magi-daily'
import { dayKey } from '../../app/magii/lib/store'
import { PACKET } from '../../app/magii/lib/packets'
import { DAY7_PACKETS } from '../../app/magii/lib/keep'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

const path = join(tmpdir(), `magi-daily-${process.pid}.db`)
_openAt(path)
const A = upsertGoogleAccount('g-daily-a', null, null).user_id
const B = upsertGoogleAccount('g-daily-b', null, null).user_id
const DAY_MS = 86_400_000
const T0 = Date.UTC(2026, 11, 9, 18, 0)   // 13:00 New York
const at = (n: number) => T0 + n * DAY_MS
const dk = (n: number) => dayKey(at(n))

// fresh: day 1, open
const v0 = D.getDaily(A, at(0))
ok(v0.day === dk(0) && v0.ladder === 1 && !v0.claimed, `fresh account: day 1, unclaimed (${JSON.stringify(v0)})`)

// day 1 = a packet, free, through the packet path
const m0 = P.getPurse(A).marks
const c1 = D.claimDaily(A, dk(0), at(0))
ok(c1.ok && c1.value.reward.kind === 'packet' && c1.value.cards.length === PACKET.cards, '★ day 1 grants one packet (its cards rolled)')
ok(C.getCollection(A).total === PACKET.cards && C.getCollection(A).packets === 1, '★ the cards land in the collection + one packet log row')
ok(P.getPurse(A).marks === m0, 'a free packet costs nothing')
ok(c1.ok && c1.value.daily.ladder === 1 && c1.value.daily.claimed, 'after the claim: day 1, claimed')

// same day again: refused, nothing granted (double tap / second tab)
const again = D.claimDaily(A, dk(0), at(0) + 60_000)
ok(!again.ok && again.code === 'claimed', '★ second claim the same store day is refused')
ok(C.getCollection(A).total === PACKET.cards && C.getCollection(A).packets === 1, '★ the refused claim granted nothing')
// stale screen: yesterday's day key
const stale = D.claimDaily(A, dk(-1), at(0))
ok(!stale.ok && stale.code === 'stale', 'a stale day key is refused')
ok(!D.claimDaily(A, 'junk', at(0)).ok && !D.claimDaily(A, undefined, at(0)).ok, 'junk day refused')

// B is separate
ok(D.getDaily(B, at(0)).ladder === 1 && !D.getDaily(B, at(0)).claimed, 'claims are per account')

// days 2..7 straight: rewards per the ladder
const grants: string[] = ['p1']
for (let n = 1; n <= 6; n++) {
  const pre = D.getDaily(A, at(n))
  ok(pre.ladder === n + 1 && !pre.claimed, `day ${n + 1} opens (${pre.ladder})`)
  const mb = P.getPurse(A).marks, cb = C.getCollection(A).total
  const r = D.claimDaily(A, dk(n), at(n))
  if (!r.ok) { ok(false, `claim day ${n + 1}: ${r.error}`); continue }
  const rw = r.value.reward
  grants.push(rw.kind === 'marks' ? `m${rw.n}` : `p${rw.n}`)
  if (rw.kind === 'marks') ok(P.getPurse(A).marks === mb + rw.n && C.getCollection(A).total === cb, `day ${n + 1}: +${rw.n} Marks into the purse, no cards`)
  else ok(C.getCollection(A).total === cb + rw.n * PACKET.cards && P.getPurse(A).marks === mb && r.value.cards.length === rw.n * PACKET.cards, `day ${n + 1}: ${rw.n} packet(s) of cards, no Marks`)
}
ok(grants.join() === `p1,p1,m20,p1,p1,m40,p${DAY7_PACKETS}`, `★ the ladder as granted: ${grants}`)
// day 8 = day 1 again
ok(D.getDaily(A, at(7)).ladder === 1, '★ after day 7 the ladder starts over at day 1')
// claim day 8 (ladder 1), skip day 9, day 10 = day 1
ok(D.claimDaily(A, dk(7), at(7)).ok, 'day 8 claims')
ok(D.getDaily(A, at(8)).ladder === 2, 'day 9 would be ladder 2')
ok(D.getDaily(A, at(9)).ladder === 1 && !D.getDaily(A, at(9)).claimed, '★ missed a day -> back to day 1')
const r10 = D.claimDaily(A, dk(9), at(9))
ok(r10.ok && r10.value.daily.ladder === 1 && r10.value.reward.kind === 'packet', 'the reset claim grants day 1')

// one row per claim, PK (user_id, day)
const rows = accountsDb().prepare('SELECT COUNT(*) AS c FROM magi_daily WHERE user_id = ?').get(A) as { c: number }
ok(Number(rows.c) === 9, `one row per claimed day (${rows.c})`)
// a throw inside the grant rolls the row back too
{
  const before = C.getCollection(B).total
  let threw = false
  try { D.claimDaily(B, dk(0), at(0), () => { throw new Error('boom') }) } catch { threw = true }
  ok(threw && C.getCollection(B).total === before && !D.getDaily(B, at(0)).claimed, '★ a failed grant leaves no claim row (B can still claim)')
  ok(D.claimDaily(B, dk(0), at(0)).ok, 'B claims after the failed attempt')
}

try { unlinkSync(path) } catch { /* leave it */ }
console.log(`\nmagi-daily: ${passes} pass, ${failures} fail`)
if (failures) process.exit(1)
