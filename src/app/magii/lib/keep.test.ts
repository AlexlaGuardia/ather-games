// Run: npx tsx src/app/magii/lib/keep.test.ts
// BETA M503 s7: the keep-playing pitches' pure half: the flag (only 1|2|3 switch; no param = nothing), the mock streak,
// the match track, the tavern goals.
import { parseKeep, KEEP_PITCHES, mockStreakDay, streakTiles, STREAK_DAYS, trackFilled, nextTrackReward, TRACK_STEPS, TRACK_REWARDS, tavernGoals, KEEP_COPY } from './keep'
import { TAVERNS } from '../../../lib/magi-taverns'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// flag
ok(parseKeep('1') === 1 && parseKeep('2') === 2 && parseKeep('3') === 3, '1|2|3 parse')
for (const junk of [null, undefined, '', '0', '4', 'a', ' 1', '1 ', '01']) ok(parseKeep(junk as string) === null, `junk ${JSON.stringify(junk)} -> null`)
ok(KEEP_PITCHES.length === 3, 'three pitches')

// streak: a run already going (2..6), varies by day and by player, stable for one (day, games)
const days = new Set<number>()
for (let d = 1; d <= 28; d++) for (const g of [0, 3, 17]) {
  const n = mockStreakDay(`2026-12-${String(d).padStart(2, '0')}`, g)
  ok(n >= 2 && n <= 6, `streak day in 2..6 (${n})`)
  days.add(n)
}
ok(days.size >= 4, `streak day varies (${[...days]})`)
ok(mockStreakDay('2026-12-09', 5) === mockStreakDay('2026-12-09', 5), 'streak day stable')
ok(STREAK_DAYS.length === 7 && STREAK_DAYS[6].kind === 'packet' && (STREAK_DAYS[6] as { big?: boolean }).big, 'day 7 = the big packet')
{
  const t = streakTiles(4, false)
  ok(t.map(x => x.state).join() === 'done,done,done,today,later,later,later', `tiles before claim: ${t.map(x => x.state)}`)
  const c = streakTiles(4, true)
  ok(c.map(x => x.state).join() === 'done,done,done,done,later,later,later', `tiles after claim: ${c.map(x => x.state)}`)
}

// track
ok(trackFilled(0) === 4, 'fresh player sees the mock 4')
ok(trackFilled(1) === 1 && trackFilled(7) === 7 && trackFilled(10) === TRACK_STEPS && trackFilled(13) === 3, 'one step per match, loops')
for (let g = 0; g < 40; g++) { const f = trackFilled(g); ok(f >= 1 && f <= TRACK_STEPS, `filled in range at ${g}`) }
ok(nextTrackReward(0) === 3 && nextTrackReward(3) === 6 && nextTrackReward(4) === 6 && nextTrackReward(9) === 10 && nextTrackReward(10) === null, 'next reward step')
ok(Object.keys(TRACK_REWARDS).map(Number).every(s => s >= 1 && s <= TRACK_STEPS), 'rewards sit on the track')

// goals: three per tavern, using its own top buy-in, harder deeper in the road, progress clamped
for (const t of TAVERNS) {
  const gs = tavernGoals(t, 2, 1)
  ok(gs.length === 3, `${t.id} three goals`)
  ok(gs.some(g => g.text.includes(String(Math.max(...t.stakes)))), `${t.id} names its own top buy-in`)
  ok(gs.every(g => g.have >= 0 && g.have <= g.need), `${t.id} progress clamped`)
  ok(gs.every(g => !g.text.includes('{')), `${t.id} no unfilled slot`)
}
const need = (id: string) => tavernGoals(TAVERNS.find(t => t.id === id)!, 0, 0).find(g => g.id === 'win')!.need
ok(need('fallen-cap') < need('gale-haven') && need('gale-haven') < need('michivile'), 'deeper tavern = harder goal')
ok(tavernGoals(TAVERNS[0], 100, 100).every(g => g.id === 'stake' || g.have === g.need), 'over-progress clamps to need')
ok(tavernGoals(TAVERNS[0], 0, 0).some(g => g.have >= g.need), 'fresh player: one goal already claimable on the pitch')
ok(Object.values(KEEP_COPY).every(s => !s.includes('—')), 'no em dash in the placeholders')

console.log(`keep: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
