// Run: npx tsx src/app/magii/lib/keep.test.ts
// BETA M503 s8: the daily packet + 7-day streak, pure half: the ladder (Alex 12-09), the day arithmetic, where a player
// stands (missed day resets, day 7 wraps, a claim today = claimed), the tiles.
import { STREAK_DAYS, LADDER_LEN, DAY7_PACKETS, rewardFor, prevDayKey, dailyState, streakTiles, KEEP_COPY } from './keep'
import { PACKET } from './packets'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// the ladder, exactly as ruled
ok(LADDER_LEN === 7, '7 days')
ok(STREAK_DAYS.map(r => r.kind === 'marks' ? `m${r.n}` : `p${r.n}`).join() === `p1,p1,m20,p1,p1,m40,p${DAY7_PACKETS}`, `ladder p p 20 p p 40 better (${STREAK_DAYS.map(r => r.kind + r.n)})`)
ok(DAY7_PACKETS > 1, 'day 7 beats a plain packet day')
ok(rewardFor(3).kind === 'marks' && rewardFor(6).kind === 'marks' && rewardFor(7).kind === 'packet', 'rewardFor indexes from 1')
ok(PACKET.cards > 0, 'packets.ts PACKET is the one packet kind')

// day arithmetic
ok(prevDayKey('2026-12-09') === '2026-12-08', 'prev day')
ok(prevDayKey('2026-03-01') === '2026-02-28', 'prev day over Feb')
ok(prevDayKey('2028-03-01') === '2028-02-29', 'prev day leap year')
ok(prevDayKey('2027-01-01') === '2026-12-31', 'prev day over the year')
ok(prevDayKey('2026-11-02') === '2026-11-01', 'prev day across the US clock change')

// where the player stands
const T = '2026-12-09', Y = '2026-12-08'
const s = (x: { ladder: number; claimed: boolean }) => `${x.ladder}${x.claimed ? 'c' : ''}`
ok(s(dailyState(null, T)) === '1', 'never claimed -> day 1, open')
for (let n = 1; n <= 7; n++) ok(s(dailyState({ day: T, ladder: n }, T)) === `${n}c`, `claimed today on day ${n} -> ${n} claimed`)
for (let n = 1; n <= 6; n++) ok(s(dailyState({ day: Y, ladder: n }, T)) === `${n + 1}`, `claimed yesterday day ${n} -> day ${n + 1}`)
ok(s(dailyState({ day: Y, ladder: 7 }, T)) === '1', '★ after day 7 the ladder starts over at day 1')
ok(s(dailyState({ day: '2026-12-07', ladder: 4 }, T)) === '1', '★ missed a day -> back to day 1')
ok(s(dailyState({ day: '2026-11-01', ladder: 6 }, T)) === '1', 'missed weeks -> day 1')
ok(s(dailyState({ day: '2026-12-10', ladder: 3 }, T)) === '1', 'a claim dated after today (clock skew) never counts as yesterday')
// a whole run: 7 straight days, then the 8th is day 1 again
{
  let last: { day: string; ladder: number } | null = null
  const seen: number[] = []
  for (let d = 1; d <= 9; d++) {
    const day = `2026-12-${String(d).padStart(2, '0')}`
    const st = dailyState(last, day)
    ok(!st.claimed, `day ${day} opens unclaimed`)
    seen.push(st.ladder); last = { day, ladder: st.ladder }
    ok(dailyState(last, day).claimed, `same day after claiming = claimed (${day})`)
  }
  ok(seen.join() === '1,2,3,4,5,6,7,1,2', `straight run ${seen}`)
}

// tiles
{
  const t = streakTiles(4, false)
  ok(t.map(x => x.state).join() === 'done,done,done,today,later,later,later', `tiles before claim: ${t.map(x => x.state)}`)
  const c = streakTiles(4, true)
  ok(c.map(x => x.state).join() === 'done,done,done,done,later,later,later', `tiles after claim: ${c.map(x => x.state)}`)
  ok(streakTiles(1, false).map(x => x.state).join() === 'today,later,later,later,later,later,later', 'day 1: nothing done')
}
ok(KEEP_COPY.streak.includes('{n}') && KEEP_COPY.nextIn.includes('{t}'), 'copy templates')

console.log(`\nkeep: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
