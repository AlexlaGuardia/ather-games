// Run: npx tsx src/app/magii/lib/home.test.ts
// BETA M503 s1: the main-screen directions' pure half: the flag parser (anything but a|b|c = the default lobby), the
// store-rotation countdown (must land exactly on the store's own day change), the tavern-road progress.
import { parseHomeVariant, homeFromParam, DEFAULT_HOME, msToNextDay, hms, tavernProgress, fill, HOME_COPY, parseTavernPreview, heroTavern, heroSrc, HERO_IDS } from './home'
import { existsSync, statSync } from 'node:fs'
import { dayKey } from './store'
import { TAVERNS } from '../../../lib/magi-taverns'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// flag: only the three letters switch; the default url (null) and junk stay on the lobby
ok(parseHomeVariant('a') === 'a' && parseHomeVariant('b') === 'b' && parseHomeVariant('c') === 'c', 'a|b|c parse')
for (const junk of [null, undefined, '', 'd', 'A', 'b ', '1']) ok(parseHomeVariant(junk as string) === null, `junk ${JSON.stringify(junk)} -> null`)
// M503 s6: the url -> screen: no param / junk = hub b (the default), ?home=0 = the old lobby, a|b|c stay as flags
ok(DEFAULT_HOME === 'b', 'default home is hub b')
for (const none of [null, undefined, '', 'd', 'A', 'b ', '1', 'old']) ok(homeFromParam(none as string) === 'b', `${JSON.stringify(none)} -> hub b`)
ok(homeFromParam('0') === null, '?home=0 -> the old lobby')
ok(homeFromParam('a') === 'a' && homeFromParam('b') === 'b' && homeFromParam('c') === 'c', 'a|b|c still switch')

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

// M503 s2 hero: a preview names a real tavern or nothing; the hero follows the player's tavern otherwise
for (const t of TAVERNS) ok(parseTavernPreview(t.id) === t.id, `preview ${t.id} parses`)
for (const junk of [null, undefined, '', 'nope', 'FALLEN-CAP', ' fallen-cap', '../x']) ok(parseTavernPreview(junk as string) === null, `preview junk ${JSON.stringify(junk)} -> null`)
ok(heroTavern(0, null).id === TAVERNS[0].id && heroTavern(mid, null).id === TAVERNS[1].id && heroTavern(999, null).id === TAVERNS[2].id, 'hero follows the tavern road')
for (const t of TAVERNS) ok(heroTavern(0, t.id).id === t.id, `preview ${t.id} overrides at 0 games`)
ok(heroTavern(0, 'nope').id === TAVERNS[0].id, 'unknown preview -> where the player is')
// every tavern has its art on disk, light (<= 250 KB), and the three are three different files
for (const id of HERO_IDS) {
  const f = `public${heroSrc(id)}`
  ok(existsSync(f) && statSync(f).size > 10_000 && statSync(f).size <= 250_000, `hero art ${f} present + <= 250 KB`)
}
ok(heroSrc('gale-haven') === '/magii/heroes/gale-haven-2.webp' && heroSrc('michivile') === '/magii/heroes/michivile-2.webp' && heroSrc('fallen-cap') === '/magii/heroes/fallen-cap.webp', 'a redrawn hero gets a new file name (immutable cache)')
ok(new Set(HERO_IDS.map(id => existsSync(`public${heroSrc(id)}`) ? statSync(`public${heroSrc(id)}`).size : id)).size === HERO_IDS.length, 'three distinct hero files')

ok(fill('{w} wins · {g} games', { w: 3, g: 7 }) === '3 wins · 7 games', 'fill')

// M503 s3: the hub header/menu/social words exist (placeholders for @lark) and the token chip shows a non-number placeholder
for (const k of ['tokens', 'tokensTbd', 'menu', 'social', 'socialSoon', 'socialStub', 'learn', 'classic', 'marks'] as const) ok(typeof HOME_COPY[k] === 'string' && HOME_COPY[k].length > 0, `HOME_COPY.${k}`)
ok(!/\d/.test(HOME_COPY.tokensTbd), 'tokens placeholder is not a fake balance')

console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
