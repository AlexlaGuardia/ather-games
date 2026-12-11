// M544 s2: every word in lines.ts is the SIGNED MAIN of lark 12-11b / 12-11d, verbatim.
// Run: npx tsx src/app/voranyx/lib/lines.test.ts
import { readFileSync } from 'node:fs'
import { LINES, shedsLine } from './lines'
import { PAIRS, PAIR_KEY } from './wheel'
import { CAUSE_KEY } from './lives'

let pass = 0, fail = 0
const ok = (name: string, c: boolean) => { if (c) pass++; else { fail++; console.log('FAIL', name) } }

const DIR = '/root/athernyx/CANON/game/'
const files = ['shimmer-lines-batch-2026-12-11b.md', 'shimmer-lines-batch-2026-12-11d.md']
// key -> MAIN cell, from the `| key | Trigger | Placeholder | MAIN | ALT |` tables; the later batch wins
const main = new Map<string, string>()
for (const f of files) {
  const md = readFileSync(DIR + f, 'utf8')
  ok(`${f} is SIGNED ALL MAIN`, /^\*\*SIGNED by Alex 2026-12-11[^\n]*ALL MAIN/.test(md))
  for (const row of md.split('\n')) {
    const cells = row.split('|').map((c) => c.trim())
    const key = /^`(voranyx\.[a-z0-9.]+)`$/.exec(cells[1] ?? '')
    if (!key || cells.length < 6) continue
    const m = /^`([^`]+)`/.exec(cells[4]) // the MAIN cell's first code span (drops "(keep)" / "(signed, keep)")
    if (m) main.set(key[1], m[1])
  }
}
ok('both batches parsed (13 + 29 rows seen)', main.size >= 38)

for (const [k, v] of Object.entries(LINES)) ok(`${k} = signed MAIN "${main.get(k)}"`, main.get(k) === v)
// retired: the arena edge is a sleeping giant now (Alex amendment 12-11, 12-11d E)
ok('`the void` is retired and not wired', !('voranyx.card.cause.void' in LINES) && !Object.values(LINES).includes('the void' as never))
ok('every pair chip key is a signed line, wheel order', PAIRS.every((p) => (LINES as Record<string, string>)[PAIR_KEY[p]] === p))
ok('every cause key is a signed line', Object.values(CAUSE_KEY).every((k) => k in LINES))
ok('sheds line format', shedsLine(0) === 'sheds 0 / 5' && shedsLine(5) === 'sheds 5 / 5')
ok('no em dash in any wired word', Object.values(LINES).every((v) => !v.includes('—')))

console.log(`\nVORANYX signed lines: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
