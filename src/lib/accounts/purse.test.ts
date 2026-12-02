// The one Marks purse (BETA M368 s3) — run: npx tsx src/lib/accounts/purse.test.ts
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, upsertGoogleAccount } from './db'
import * as P from './purse'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

const path = join(tmpdir(), `purse-${process.pid}.db`)
_openAt(path)
const A = upsertGoogleAccount('g-purse-a', null, null).user_id
const B = upsertGoogleAccount('g-purse-b', null, null).user_id

ok(P.getPurse(A).marks === 0 && P.getPurse(A).migrated.length === 0, 'a new account starts at 0, nothing migrated')

// ── migration: once per source ──
const m1 = P.migrate(A, 'magi:local', 240)
ok(m1.ok && m1.value.added === 240 && m1.value.marks === 240 && !m1.value.already, 'the local Magi purse pours in: 240')
const m2 = P.migrate(A, 'magi:local', 240)
ok(m2.ok && m2.value.added === 0 && m2.value.already && P.getPurse(A).marks === 240, '★ the same source twice adds NOTHING (double migration impossible)')
const m3 = P.migrate(A, 'magi:local', 999)
ok(m3.ok && m3.value.already && P.getPurse(A).marks === 240, '★ and not with a different amount either')
const k1 = P.migrate(A, 'keeper:open.k_1:ather:trade:trial-ledger', 5000)
ok(k1.ok && P.getPurse(A).marks === 5240 && P.getPurse(A).migrated.length === 2, 'a keeper ledger is its own source: adds once')
ok(!P.migrate(A, 'anything', 10).ok && !P.migrate(A, 'magi:local2', 10).ok, 'an unknown source is refused')
ok(!P.migrate(B, 'magi:local', -5).ok && !P.migrate(B, 'magi:local', 1.5).ok && P.getPurse(B).migrated.length === 0, 'a negative / fractional pour is refused and burns nothing')
ok(P.getPurse(B).marks === 0, "B's purse is B's: untouched by A")

// ── never negative ──
ok(!P.spend(B, 1).ok && P.getPurse(B).marks === 0, '★ spending from an empty purse is refused and leaves 0')
ok(!P.move(A, -6000).ok && P.getPurse(A).marks === 5240, '★ a keeper spend bigger than the purse is refused, purse unchanged')
ok(P.move(A, -5000).ok && P.getPurse(A).marks === 240, 'a covered keeper spend lands')
ok(P.move(A, 60).ok && P.getPurse(A).marks === 300, 'a keeper earn lands')
ok(!P.move(A, 0.5).ok && !P.move(A, P.MAX_MOVE + 1).ok, 'fractional / runaway moves refused')
ok(P.spend(A, 300).ok && P.getPurse(A).marks === 0 && !P.spend(A, 1).ok, 'spend to exactly 0, then refused')

// ── buy-in ──
ok(P.migrate(B, 'magi:local', 60).ok && P.getPurse(B).marks === 60, 'B has 60')
const no = P.buyIn(B, 'solo-t1-aaaa', 100)
ok(!no.ok && P.getPurse(B).marks === 60, '★ a 100 buy-in with 60 is refused, nothing debited')
const no2 = P.settle(B, 'solo-t1-aaaa', true, 50)
ok(!no2.ok && P.getPurse(B).marks === 60, '★ and a refused buy-in leaves no table to collect from')
ok(!P.buyIn(B, 'solo-t2-aaaa', 33).ok, 'an un-offered stake is refused')
const yes = P.buyIn(B, 'solo-t3-aaaa', 50)
ok(yes.ok && yes.value.marks === 10, 'a covered 50 buy-in debits 60 -> 10')
ok(!P.buyIn(B, 'solo-t3-aaaa', 0).ok, 'cannot sit at the same table twice')

// ── settle once ──
const w1 = P.settle(B, 'solo-t3-aaaa', true, 100)
const expect = P.PRIZE_FLOOR + Math.floor(100 * P.PRIZE_SCORE_RATE) + 50 * P.TABLE_SEATS
ok(w1.ok && w1.value.paid === expect && w1.value.marks === 10 + expect, `the winner is credited ${expect}`)
const w2 = P.settle(B, 'solo-t3-aaaa', true, 100)
ok(w2.ok && w2.value.paid === 0 && w2.value.already && P.getPurse(B).marks === 10 + expect, '★ a second settle pays NOTHING (winner credited once)')
ok(!P.settle(B, 'never-sat-xx', true, 100).ok && P.getPurse(B).marks === 10 + expect, 'no seat, no pay')
ok(P.buyIn(B, 'solo-t4-aaaa', 0).ok && P.settle(B, 'solo-t4-aaaa', false, 999).ok && P.getPurse(B).marks === 10 + expect + P.PRIZE_FLOOR, 'a lost free table pays the floor')
ok(P.payout(0, true, 1e9) === P.PRIZE_FLOOR + Math.floor(P.SCORE_CAP * P.PRIZE_SCORE_RATE), 'a claimed score is capped')
ok(P.payout(10, false, 500) === P.PRIZE_FLOOR, 'a loser gets only the floor (the stake stays in the pot)')

try { unlinkSync(path) } catch { /* */ }
console.log(`purse: ${passes} pass, ${failures} fail`)
process.exit(failures ? 1 : 0)
