// MAGI STORE pure rules (BETA M491 s1) — run: npx tsx src/app/magii/lib/store.test.ts
import { readFileSync } from 'node:fs'
import { DAILY, STORE_PRICES, SLEEVES, DEFAULT_SLEEVE, SHELF_COPY, dailySingles, dayKey, isSleeve, sleeveOf, storeCardLabel } from './store'
import { POOL, PACKET, poolCard } from './packets'

let failures = 0, passes = 0
const ok = (c: boolean, label: string) => { if (c) passes++; else { failures++; console.log(`  FAIL  ${label}`) } }

const a = dailySingles('2026-12-06')
ok(a.length === DAILY.count, `★ ${DAILY.count} singles a day`)
ok(new Set(a.map(s => s.id)).size === a.length, '★ the day\'s singles are distinct cards')
ok(a.every(s => !!poolCard(s.id)), 'every single is a pool card')
ok(a.every((s, i) => s.slot === i), 'slots are 0..9 in order')
ok(a.every(s => s.price === STORE_PRICES.single[s.finish]), '★ the finish sets the price')
ok(JSON.stringify(a) === JSON.stringify(dailySingles('2026-12-06')), '★ same day = same set (date-seeded, same for everyone)')
ok(JSON.stringify(a.map(s => s.id)) !== JSON.stringify(dailySingles('2026-12-07').map(s => s.id)), '★ the next day rotates the set')
// across a month: every day distinct-ish and the finishes show up
const month = Array.from({ length: 60 }, (_, i) => dailySingles(`2027-01-${String((i % 28) + 1).padStart(2, '0')}-${i}`))
const fin = month.flat().reduce((m, s) => (m[s.finish] = (m[s.finish] ?? 0) + 1, m), {} as Record<string, number>)
ok((fin.gleam ?? 0) > 0 && (fin.plain ?? 0) > (fin.gleam ?? 0), 'finishes roll: plain most, some gleam')
ok(POOL.length >= DAILY.count, 'the pool can fill a day')
// ★ daily finish odds (Alex 12-09: halved to gleam 6% / shimmer 1.5%, was 12% / 3%), measured over many seeded days, both sides
ok(DAILY.odds.gleam === 0.06 && DAILY.odds.shimmer === 0.015, `★ daily odds = gleam 6%, shimmer 1.5% (${DAILY.odds.gleam}/${DAILY.odds.shimmer})`)
{
  const days = 20_000, c = { plain: 0, gleam: 0, shimmer: 0 } as Record<string, number>
  for (let i = 0; i < days; i++) for (const s of dailySingles(`odds-${i}`)) c[s.finish]++
  const n = days * DAILY.count, rate = (k: string) => c[k] / n
  ok(Math.abs(rate('shimmer') - 0.015) < 0.0015, `★ daily shimmer rate ${rate('shimmer').toFixed(4)} ~ 0.015`)
  ok(Math.abs(rate('gleam') - 0.06) < 0.003, `★ daily gleam rate ${rate('gleam').toFixed(4)} ~ 0.06`)
  ok(Math.abs(rate('plain') - 0.925) < 0.003, `daily plain rate ${rate('plain').toFixed(4)} ~ 0.925`)
}
// the shelf line 'more often here than in packets' stays TRUE
ok(DAILY.odds.gleam > PACKET.odds.gleam && DAILY.odds.shimmer > PACKET.odds.shimmer, '★ the daily set stays kinder than a packet (the shinyLine is true)')

// the store day turns over at midnight New York, not UTC
ok(dayKey(Date.UTC(2026, 11, 7, 3, 0)) === '2026-12-06', '★ 22:00 ET on 12-06 is still the 12-06 store day')
ok(dayKey(Date.UTC(2026, 11, 7, 5, 30)) === '2026-12-07', '00:30 ET on 12-07 is the 12-07 store day')

ok(sleeveOf(DEFAULT_SLEEVE).price === 0 && SLEEVES.filter(s => s.id !== DEFAULT_SLEEVE).every(s => s.price === STORE_PRICES.sleeve), 'classic free, the rest at the sleeve price')
ok(sleeveOf('nope').id === DEFAULT_SLEEVE && !isSleeve('nope') && isSleeve('crimson'), 'an unknown sleeve falls back to classic')
ok(new Set(SLEEVES.map(s => s.id)).size === SLEEVES.length, 'sleeve ids unique')

// M491 s4: labels = canon RUNE names (Magii 66a7ae1), Title Case, never the species; the signed finish line word for word
{
  const CANON = '/root/athernyx/CANON/game'
  const runesMd = readFileSync(`${CANON}/runes.md`, 'utf8')
  const matrix = runesMd.slice(runesMd.indexOf('## The Element & Rune Matrix'))
  const rows = matrix.split('\n').filter(l => /^\| \*\*[A-Z]/.test(l)).slice(0, 7)
  const canonRunes = new Set(rows.flatMap(l => l.split('|').slice(2).map(c => c.trim()).filter(c => c && c !== '—')))
  ok(canonRunes.size === 20, `★ the canon matrix has 20 runes (read ${canonRunes.size})`)
  const labels = POOL.map(p => storeCardLabel(p.id)!)
  ok(labels.every(l => canonRunes.has(l.title)), `★ every card label is a canon rune name (off: ${[...new Set(labels.map(l => l.title).filter(t => !canonRunes.has(t)))].join(',')})`)
  ok(POOL.every(p => !storeCardLabel(p.id)!.title.toLowerCase().includes(p.spirit.toLowerCase())), '★ a label never carries the species')
  ok(labels.every(l => /^[A-Z][a-z]+$/.test(l.title)), 'labels are Title Case words')
  ok(storeCardLabel(POOL.find(p => p.rune === 'Metallurgy')!.id)!.title === 'Metalergy', 'the build\'s Metallurgy reads as canon Metalergy')
  ok(storeCardLabel('nope') === null, 'an unknown id has no label')
  const batch = readFileSync(`${CANON}/shimmer-lines-batch-2026-12-07a.md`, 'utf8')
  ok(batch.startsWith('**SIGNED') && batch.includes(SHELF_COPY.finishExplain), '★ the Gleam/Shimmer line is signed canon text, word for word')
}

console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
process.exit(failures ? 1 : 0)
