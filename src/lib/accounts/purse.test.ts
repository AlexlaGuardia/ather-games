// The one Marks purse (BETA M368 s3) — run: npx tsx src/lib/accounts/purse.test.ts
import { unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { _openAt, upsertGoogleAccount } from './db'
import * as P from './purse'
import * as T from '../../app/shimmer/open/economy/tycoon'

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

// ── M372: credits bounded by what the game can pay ──
// the largest legit single credit, DERIVED from the tycoon (not typed): its best 5-building set at tier 2, caught up for the
// full MAX_CATCHUP_MIN. The cap must sit above it (legit pay lands whole) and not absurdly above it (still a cap).
{
  let best = 0
  const rec = (i: number, cur: string[]) => {
    if (cur.length === T.MAX_OWNED) { best = Math.max(best, T.rateOf(cur.map((k, j) => ({ lotId: 'l' + j, kind: k as never, tier: 2 as const, paid: 0 })))); return }
    for (let j = i; j < T.BIZ_KINDS.length; j++) rec(j, [...cur, T.BIZ_KINDS[j]])
  }
  rec(0, [])
  const awayMax = Math.ceil(best * T.MAX_CATCHUP_MIN)
  ok(awayMax > 400_000 && awayMax <= P.MOVE_CREDIT_CAP && P.MOVE_CREDIT_CAP <= 2 * awayMax, `the move cap ${P.MOVE_CREDIT_CAP} sits above the legit max away pay ${awayMax}, below 2x it`)
  ok(P.HOUR_CREDIT_BUDGET >= awayMax + best * 60 && P.HOUR_CREDIT_BUDGET <= 4 * awayMax, 'the hour budget covers one away pay + an hour of steady tycoon, still a bound')

  const t0 = 1_900_000_000_000
  const C = upsertGoogleAccount('g-purse-c', null, null).user_id
  const legit = P.move(C, awayMax, { now: t0 })
  ok(legit.ok && legit.value.credited === awayMax && !legit.value.clamped && P.getPurse(C).marks === awayMax, '★ the legit max business away pay is credited IN FULL')
  ok(P.anomalies(C).length === 0, 'and nothing is logged for it')

  const D = upsertGoogleAccount('g-purse-d', null, null).user_id
  const mint = P.move(D, 5_000_000, { now: t0 })
  ok(mint.ok && mint.value.clamped && mint.value.credited === P.MOVE_CREDIT_CAP && P.getPurse(D).marks === P.MOVE_CREDIT_CAP, '★ a +5,000,000 move is CLAMPED to the per-move cap (reply says clamped)')
  const an = P.anomalies(D)
  ok(an.length === 1 && an[0].amount === 5_000_000 && an[0].credited === P.MOVE_CREDIT_CAP && an[0].source === 'move:cap', '★ and logged to purse_anomalies (asked, credited, source)')

  // the hour: D already has 750k this hour; more credits land only up to the budget, then nothing until the hour rolls
  const m2 = P.move(D, 700_000, { now: t0 + 60_000 })
  ok(m2.ok && m2.value.credited === 700_000 && !m2.value.clamped, 'a second big credit inside the budget lands')
  const m3 = P.move(D, 100_000, { now: t0 + 120_000 })
  const left = P.HOUR_CREDIT_BUDGET - P.MOVE_CREDIT_CAP - 700_000
  ok(m3.ok && m3.value.clamped && m3.value.credited === left && P.anomalies(D)[0].source === 'move:hour', `★ past the HOUR budget a credit is clamped to what is left (${left})`)
  const m4 = P.move(D, 10, { now: t0 + 180_000 })
  ok(m4.ok && m4.value.credited === 0 && m4.value.clamped, '★ then even a small credit lands 0 within the hour')
  const sp = P.move(D, -500_000, { now: t0 + 200_000 })
  ok(sp.ok && P.move(D, 400_000, { now: t0 + 240_000 }).ok && P.getPurse(D).marks === P.HOUR_CREDIT_BUDGET - 500_000 + 400_000, 'a spend opens room (the budget is the NET; resale / refunds of a spend land)')
  const after = P.move(D, 600_000, { now: t0 + P.HOUR_MS + 60_000 })
  ok(after.ok && after.value.credited === 600_000, 'an hour later the budget has rolled: a big credit lands again')
  ok(P.move(D, -1, { now: t0 }).ok && P.getPurse(D).marks >= 0, 'debits stay uncapped (balance-checked)')

  // ★ the owner bypasses (server-side flag from the cookie check in the route)
  const own = P.move(D, 5_000_000, { owner: true, now: t0 + P.HOUR_MS + 61_000 })
  ok(own.ok && own.value.credited === 5_000_000 && !own.value.clamped, '★ an OWNER move is not capped')
  const ownAfter = P.move(D, 100_000, { owner: true, now: t0 + P.HOUR_MS + 62_000 })
  ok(ownAfter.ok && ownAfter.value.credited === 100_000, 'nor hour-budgeted')
  ok(P.move(D, -5_100_000, { owner: true }).ok, 'and the owner grant can be taken back')

  // the pour: once-only already; clamped to POUR_CAP (not refused) and a big one logged
  const E = upsertGoogleAccount('g-purse-e', null, null).user_id
  const pr = P.migrate(E, 'keeper:ledger', 4_000_000)
  ok(pr.ok && pr.value.added === P.POUR_CAP && pr.value.clamped && P.getPurse(E).marks === P.POUR_CAP, '★ an over-cap ledger pour is CLAMPED to POUR_CAP, not refused')
  ok(P.anomalies(E)[0]?.source === 'pour:keeper:ledger' && P.anomalies(E)[0].amount === 4_000_000, 'and logged')
  const F = upsertGoogleAccount('g-purse-f', null, null).user_id
  const pf = P.migrate(F, 'keeper:ledger', 600_000)
  ok(pf.ok && pf.value.added === 600_000 && !pf.value.clamped && P.anomalies(F).length === 1, 'a big-but-capped pour lands whole and is logged')
  const G = upsertGoogleAccount('g-purse-g', null, null).user_id
  ok(P.migrate(G, 'keeper:ledger', 40_000).ok && P.anomalies(G).length === 0, 'an ordinary pour is not logged')
  ok(P.migrate(G, 'magi:local', 500_000).ok && P.getPurse(G).marks === 40_000 + P.MAGI_LOCAL_CAP, 'the old Magi purse pour clamps to MAGI_LOCAL_CAP')
}

try { unlinkSync(path) } catch { /* */ }
console.log(`purse: ${passes} pass, ${failures} fail`)
process.exit(failures ? 1 : 0)
