// Run: npx tsx src/app/magii/lib/home.test.ts
// BETA M503 s1: the main-screen directions' pure half: the flag parser (anything but a|b|c = the default lobby), the
// store-rotation countdown (must land exactly on the store's own day change), the tavern-road progress.
import { parseHomeVariant, msToNextDay, hms, tavernProgress, fill } from './home'
import { dayKey } from './store'
import { TAVERNS } from '../../../lib/magi-taverns'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// flag: only the three letters switch; the default url (null) and junk stay on the lobby
ok(parseHomeVariant('a') === 'a' && parseHomeVariant('b') === 'b' && parseHomeVariant('c') === 'c', 'a|b|c parse')
for (const junk of [null, undefined, '', 'd', 'A', 'b ', '1']) ok(parseHomeVariant(junk as string) === null, `junk ${JSON.stringify(junk)} -> null`)

// countdown: at now+left the day key has changed, one second before it has not (to bisection precision)
for (const t of [Date.UTC(2026, 11, 8, 10, 0, 0), Date.UTC(2026, 11, 8, 4, 59, 0), Date.UTC(2026, 11, 8, 5, 0, 1), Date.UTC(2026, 2, 8, 6, 30)]) {
  const left = msToNextDay(t)
  ok(left > 0 && left <= 25 * 3600_000, `left in range at ${t}: ${left}`)
  ok(dayKey(t + left) !== dayKey(t), `day changed after left at ${t}`)
  ok(dayKey(t + left - 1500) === dayKey(t), `day not yet changed 1.5 s before at ${t}`)
}
// 10:00 UTC on 12-08 = 05:00 New York (EST) -> 19 h to midnight
ok(Math.abs(msToNextDay(Date.UTC(2026, 11, 8, 10, 0, 0)) - 19 * 3600_000) <= 1000, '05:00 NY -> 19 h left')
ok(hms(19 * 3600_000) === '19h 00m' && hms(65_000) === '1m 05s' && hms(-5) === '0m 00s', 'hms format')

// tavern road
const t0 = tavernProgress(0)
ok(t0.here.id === TAVERNS[0].id && t0.next?.id === TAVERNS[1].id && t0.pct === 0 && t0.found === 1, 'games 0: at the first, next the second, 0%')
const mid = TAVERNS[1].unlockGames + Math.floor((TAVERNS[2].unlockGames - TAVERNS[1].unlockGames) / 2)
const tm = tavernProgress(mid)
ok(tm.here.id === TAVERNS[1].id && tm.next?.id === TAVERNS[2].id && tm.pct > 0.3 && tm.pct < 0.7, `games ${mid}: between second and third (${tm.pct})`)
const tAll = tavernProgress(999)
ok(tAll.next === null && tAll.pct === 1 && tAll.found === TAVERNS.length, 'all found: no next, 100%')
ok(tavernProgress(TAVERNS[1].unlockGames).here.id === TAVERNS[1].id, 'found exactly at the unlock count')

ok(fill('{w} wins · {g} games', { w: 3, g: 7 }) === '3 wins · 7 games', 'fill')

console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
