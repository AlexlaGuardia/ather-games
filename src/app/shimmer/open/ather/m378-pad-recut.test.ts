// Run: npx tsx src/app/shimmer/open/ather/m378-pad-recut.test.ts
// BETA M378: lark batch 12-03a (SIGNED by Alex 12-03, athernyx 8dceafd), the pad re-cut. Reads the signed canon file's table A
// and asserts every NEW (MAIN) string is the shipped line at its id, word for word, and that no OLD room word survives in them.
import { readFileSync } from 'node:fs'
import { GLADE_LINES, line } from './glade-tutorial-lines'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const src = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03a.md', 'utf-8')
ok(/SIGNED by Alex 2026-12-03/.test(src), 'batch 12-03a is signed')
const rows: { id: string; old: string; neu: string }[] = []
for (const raw of src.split('\n')) {
  const c = raw.split('|').map(x => x.trim())
  if (c.length < 7 || c[0] || !/^\d+$/.test(c[1])) continue
  const m = /^`([a-z]+\.b1\.[a-z0-9.]+)`/.exec(c[2]); if (!m) continue
  rows.push({ id: m[1], old: c[4], neu: c[5] })
}
ok(rows.length === 12, `12 re-cut rows (got ${rows.length})`)
for (const r of rows) {
  ok(GLADE_LINES[r.id]?.text === r.neu, `${r.id} ships the signed NEW: ${JSON.stringify(GLADE_LINES[r.id]?.text)}`)
  ok(GLADE_LINES[r.id]?.text !== r.old, `${r.id} no longer reads OLD`)
}
// The quest step the tour shows at Fennel (the done-check's prod line), pinned literally too.
ok(line('quest.b1.step.fennel') === 'Visit Fennel at the Hearth Pad.', 'Fennel quest step = Hearth Pad')
ok(line('quest.b1.step.hazel') === "Visit Hazel's Woodwork Pad.", 'Hazel quest step = Woodwork Pad')
// No re-cut line still names an old room word or carries a dash.
for (const r of rows) ok(!/Carpentry|Stonery|Rinnshop|Cooking room|kitchen|—/.test(GLADE_LINES[r.id]?.text ?? ''), `${r.id}: no old room word / em dash`)

// Row 13 (athernyx 4963443, added after signing, same one-noun swap): Fennel's first-rinstick page 0, use-rinquest.ts.
{ const r13 = src.split('\n').find(l => /^\| 13 \|/.test(l)) ?? ''
  ok(/\| A Rinn Pad! Look at the shelves\. Now all it needs is a stick\./.test(r13), 'canon row 13 NEW = A Rinn Pad!')
  const rq = readFileSync('src/app/shimmer/open/ather/use-rinquest.ts', 'utf-8')
  ok(rq.includes(`"A Rinn Pad! Look at the shelves. Now all it needs is a stick. Here's the trouble. No stick, no catch. No catch, no stick. Unless one gives itself."`), 'use-rinquest ships the row 13 line exactly')
  ok(!rq.includes('A Rinnshop!'), 'use-rinquest no longer says A Rinnshop!') }
console.log(`${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
