// BETA M340: the look-review reader. Run: npx tsx src/app/shimmer/dev/looks/looks.test.ts
import { frontmatter, toCard, flagOf, safeLook, applyReview, sortCards, loadCards } from './looks'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }

const row = `---
id: M100
area: ui
title: The M map pans + zooms
status: alex-look
touched: '2026-11-29'
sha: 99779e12
ask: '**M100 map (11-23, LIVE):** it''s at ?roads=v2: press M.'
look: docs/looks/m100/sheet.jpg
lark:
- a label
---
body`
const f = frontmatter(row)
ok(f.id === 'M100' && f.touched === '2026-11-29' && f.ask === "**M100 map (11-23, LIVE):** it's at ?roads=v2: press M.", 'frontmatter: plain + single-quoted with escaped quote')
ok(!('lark' in f) || f.lark === '', 'frontmatter: a list value is not taken as a scalar')
const c = toCard(f)!
ok(!!c && c.image && c.flag === '?roads=v2', `card: image + flag (${c?.flag})`)
ok(toCard({ ...f, status: 'done' }) === null, 'only alex-look rows are cards')
ok(flagOf('try ?spirits=3d, then') === '?spirits=3d' && flagOf('no flag here') === '' && flagOf('`?pillar=1`') === '?pillar=1', 'flagOf')

ok(safeLook('docs/looks/a/b.png') === 'docs/looks/a/b.png', 'safeLook: a look image')
for (const bad of ['docs/looks/../../.env', 'docs/looks/../../public/x.png', 'docs/looks/a/../../../secret.png', '../docs/looks/a.png', '/etc/passwd', 'docs/looks/a.txt', 'src/app/x.png', 'docs/looks/./a.png', 'docs/looks/a\\..\\b.png', '', 'docs/looks/x.png\0'])
  ok(safeLook(bad) === null, `safeLook refuses ${JSON.stringify(bad)}`)

const now = '2026-11-30T00:00:00Z'
const r1 = applyReview({}, { id: 'M100', verdict: 'fix', note: 'too dark' }, now)
ok(typeof r1 === 'object' && r1.M100.verdict === 'fix' && r1.M100.note === 'too dark' && r1.M100.at === now, 'applyReview: fix + note')
const r2 = applyReview(r1 as object as Record<string, never>, { id: 'M100', verdict: 'clear' }, now)
ok(typeof r2 === 'object' && !('M100' in r2), 'applyReview: clear')
ok(typeof applyReview({}, { id: 'M100', verdict: 'maybe' }, now) === 'string', 'applyReview refuses an unknown verdict')
ok(typeof applyReview({}, { id: '../x', verdict: 'keep' }, now) === 'string', 'applyReview refuses a non-M# id')

const s = sortCards([{ ...c, id: 'M2', area: 'ui', touched: '2026-11-30' }, { ...c, id: 'M9', area: 'art', touched: '2026-11-30' }, { ...c, id: 'M5', area: 'ui', touched: '2026-11-20' }])
ok(s.map(x => x.id).join() === 'M9,M5,M2', `sort: area, then oldest first (${s.map(x => x.id)})`)

// The live board: not blind.
loadCards().then(cs => {
  ok(cs.length > 0, 'BLIND: no alex-look cards read from board/rows')
  ok(cs.every(x => x.id && x.ask !== undefined), 'every live card has an id')
  console.log(`looks: ${cs.length} live cards, ${cs.filter(x => x.image).length} with images, ${cs.filter(x => x.flag).length} with Try it`)
  if (fails.length) { console.error(`FAIL ${fails.length}:\n  ${fails.join('\n  ')}`); process.exit(1) }
  console.log(`PASS ${pass}`)
})
