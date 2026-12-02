// IDRIS RE-CUT LINE (BETA M93): lark batch 2026-12-02e, SIGNED (athernyx 03c93a0), MAIN word for word. Reads the canon file itself and diffs
// idris.recut against the string the game ships, then checks idrisTalk shows it exactly while re-cut is on.
//   npx tsx src/app/shimmer/open/business/idris-recut-line.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { IDRIS_LINES, IDRIS_LINES_02E, idrisLine, idrisTalk } from './idris-lines'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

const FILE = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-02e.md'
if (existsSync(FILE)) {
  const md = readFileSync(FILE, 'utf8')
  const main = md.match(/^MAIN\s+idris\.recut\s+IDRIS: (.+)$/m)?.[1].trim()
  ok(!!main, 'batch 12-02e has a MAIN idris.recut line')
  ok(/^\*\*SIGNED by Alex/m.test(md), 'batch 12-02e is SIGNED')
  ok(IDRIS_LINES_02E['idris.recut'] === main, `idris.recut: game "${IDRIS_LINES_02E['idris.recut']}" vs canon MAIN "${main}"`)
} else console.log(`SKIP canon diff: ${FILE} not on this machine`)
ok(idrisLine('idris.recut') === IDRIS_LINES_02E['idris.recut'], 'idrisLine resolves idris.recut (not the bare id)')
ok(!('idris.recut' in IDRIS_LINES), 'idris.recut lives in the 12-02e map, not the goodbyes-file map')

// re-cut on: the line replaces greet.repeat and the bark
const on = idrisTalk({ done: false, first: false, recut: true, status: null })
ok(on.lines.includes('idris.recut') && !on.lines.includes('idris.greet.repeat') && !on.bark, `re-cut on: recut shown, repeat + bark hidden (${on.lines})`)
// re-cut off: the usual greet + bark, no recut line
const off = idrisTalk({ done: false, first: false, recut: false, status: null })
ok(!off.lines.includes('idris.recut') && off.lines.includes('idris.greet.repeat') && off.bark, `re-cut off: no recut line (${off.lines})`)
// a blank (status = offer) never fires it; a finished cut shows done only
ok(!idrisTalk({ done: false, first: false, recut: false, status: 'idris.offer' }).lines.includes('idris.recut'), 'picker on a blank: no recut line')
ok(JSON.stringify(idrisTalk({ done: true, first: false, recut: true, status: null }).lines) === '["idris.done"]', 'after the cut: done only')
// first visit with re-cut on keeps the first greeting and adds the line
const f = idrisTalk({ done: false, first: true, recut: true, status: null })
ok(f.lines[0] === 'idris.greet.first.1' && f.lines.at(-1) === 'idris.recut', `first visit + re-cut: greet.first then recut (${f.lines})`)

console.log(`${n - fails}/${n} re-cut line asserts${fails ? ` · ${fails} FAILED` : ' · ALL PASS'}`)
process.exit(fails ? 1 : 0)
