// Run: npx tsx src/app/magi/home-mock/home-mock-copy.test.ts
// BETA M371: lark batch 12-02g (SIGNED by Alex 12-03, athernyx 6df610d). The page is a client page (next/link), so this reads
// its MOCK_COPY source as text and checks the signed values against the canon file: H1 default name 'Player' (struck 'Keeper'
// is not MAIN), H7 'Season {n}', and every other simple MAIN label present word for word.
import { readFileSync } from 'node:fs'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const canon = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-02g.md', 'utf-8')
const page = readFileSync(new URL('./page.tsx', import.meta.url), 'utf-8')
ok(/SIGNED by Alex 2026-12-03/.test(canon), '12-02g is signed')
const MAIN: Record<string, string> = {}
for (const l of canon.split('\n')) {
  const c = l.split('|').map(x => x.trim())
  if (/^[HX]\d+$/.test(c[1] ?? '')) { const m = /`([^`]+)`/.exec((c[3] ?? '').replace(/~~[^~]*~~/g, '')); if (m) MAIN[c[1]] = m[1] }
}
ok(MAIN.H1 === 'Player', `canon H1 MAIN = Player (got ${MAIN.H1})`)
ok(MAIN.H7 === 'Season {n}', `canon H7 MAIN = Season {n} (got ${MAIN.H7})`)
ok(/^\s*player: 'Player',$/m.test(page), "MOCK_COPY.player = 'Player'")
ok(/^\s*season: \(n: number\) => `Season \$\{n\}`,$/m.test(page), 'MOCK_COPY.season(n) = `Season ${n}`')
ok(!/player: 'Keeper'/.test(page), "no 'Keeper' default name")
// Plain string MAINs (no tokens) the mock carries word for word.
const simple: [string, string][] = [['marks', 'H2'], ['pass', 'H5'], ['play', 'H8'], ['lastMode', 'H11'], ['modeChip', 'H12'], ['locked', 'H13'],
  ['deck', 'H15'], ['deckEdit', 'H16'], ['packets', 'H17'], ['packetOpen', 'H18'], ['packetEmpty', 'H19'], ['badge', 'H22'],
  ['leaderboard', 'H23'], ['you', 'H24'], ['favourite', 'H25'], ['tavernLocked', 'H26'], ['noScore', 'X4']]
for (const [k, id] of simple) ok(page.includes(`  ${k}: '${MAIN[id]}',`), `MOCK_COPY.${k} = ${id} '${MAIN[id]}'`)
ok(!page.slice(page.indexOf('const MOCK_COPY'), page.indexOf('const BADGES')).includes('—'), 'no em dash in MOCK_COPY')

console.log(`${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
