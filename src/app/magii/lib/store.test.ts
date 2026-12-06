// MAGI STORE pure rules (BETA M491 s1) — run: npx tsx src/app/magii/lib/store.test.ts
import { DAILY, STORE_PRICES, SLEEVES, DEFAULT_SLEEVE, dailySingles, dayKey, isSleeve, sleeveOf } from './store'
import { POOL, poolCard } from './packets'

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

// the store day turns over at midnight New York, not UTC
ok(dayKey(Date.UTC(2026, 11, 7, 3, 0)) === '2026-12-06', '★ 22:00 ET on 12-06 is still the 12-06 store day')
ok(dayKey(Date.UTC(2026, 11, 7, 5, 30)) === '2026-12-07', '00:30 ET on 12-07 is the 12-07 store day')

ok(sleeveOf(DEFAULT_SLEEVE).price === 0 && SLEEVES.filter(s => s.id !== DEFAULT_SLEEVE).every(s => s.price === STORE_PRICES.sleeve), 'classic free, the rest at the sleeve price')
ok(sleeveOf('nope').id === DEFAULT_SLEEVE && !isSleeve('nope') && isSleeve('crimson'), 'an unknown sleeve falls back to classic')
ok(new Set(SLEEVES.map(s => s.id)).size === SLEEVES.length, 'sleeve ids unique')

console.log(failures ? `\n${failures} FAILED, ${passes} passed` : `\nALL PASS (${passes})`)
process.exit(failures ? 1 : 0)
