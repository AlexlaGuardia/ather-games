// Run: npx tsx src/app/shimmer/open/shared/lines-12-05d.test.ts   (lark 12-05d wiring: M430 Mana'nana star rows)
// SIGNED by Alex 2026-12-05, all MAIN (athernyx 68b2b5f). Every MAIN cell is read from the canon file and matched against
// the row the level card + win banner show (quests.ts starLabels). D2: scoreNeeded + scoreShort are RETIRED (gone from LABELS).
import { existsSync, readFileSync } from 'node:fs'
import { LABELS } from '../../../manana/lib/feel'
import { LEVELS, starLabels } from '../../../manana/lib/quests'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05d.md'
if (!existsSync(F)) { console.log('(lark 12-05d not on this box: skipped)'); process.exit(0) }
const B = readFileSync(F, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-05[^\n]*all MAIN/.test(B), '12-05d signed, all MAIN')
const row = (key: string) => {
  const l = B.split('\n').find(x => x.startsWith(`| \`${key}\` |`) || x.startsWith(`| \`${key}\` (`))
  if (!l) throw new Error(`no row ${key}`)
  return l.split('|').slice(1, -1).map(c => c.trim())
}
const ticks = (c: string) => [...c.matchAll(/`([^`]+)`/g)].map(m => m[1])
/** the MAIN words: the first backticked string of the MAIN cell (a '(keep)' MAIN repeats the placeholder in ticks) */
const main = (key: string) => ticks(row(key)[3])[0]
const fill = (t: string, n: number) => t.replace('{N}', n.toLocaleString())

// ── D1: star rows, each checked on every level that shows it
ok(main('manana.stars.surge') === 'Set off the Ather Surge', 'batch surge MAIN is the signed line')
let seen = 0
for (const lv of LEVELS) {
  if (!lv.bonus) continue
  const [, s2, s3] = starLabels(lv)
  ok(s2 === fill(main('manana.stars.score'), lv.score2 ?? 0), `L${lv.id} manana.stars.score: "${s2}"`)
  const b = lv.bonus
  const want = b.kind === 'moves' ? fill(main('manana.stars.moves'), b.n) : b.kind === 'nocloud' ? main('manana.stars.nocloud') : main(`manana.stars.${b.feat}`)
  ok(s3 === want, `L${lv.id} star 3: MAIN "${want}" vs game "${s3}"`)
  seen++
}
ok(seen >= 14, `star rows checked on ${seen} levels`)
const kinds = new Set<string>(LEVELS.flatMap(l => (l.bonus ? [l.bonus.kind === 'feat' ? l.bonus.feat : l.bonus.kind] : [])))
ok(['moves', 'nocloud', 'surge', 'prism', 'chain4'].every(k => kinds.has(k)), `every bonus kind is on some level (${[...kinds].join()})`)
ok(starLabels(LEVELS.find(l => l.id === 13)!)[2] === 'Set off the Ather Surge', 'L13 card row = Set off the Ather Surge')
const q = readFileSync(new URL('../../../manana/lib/quests.ts', import.meta.url), 'utf8')
ok(!/Fire the Ather Surge/i.test(q), 'old "Fire the Ather Surge" row gone, even in comments')

// ── D2: retired labels
ok(/RETIRED/.test(row('LABELS.scoreNeeded')[2]) && !('scoreNeeded' in LABELS), 'manana.goal.scoreNeeded RETIRED, not in LABELS')
ok(/RETIRED/.test(row('LABELS.scoreShort')[2]) && !('scoreShort' in LABELS), 'manana.end.scoreShort RETIRED, not in LABELS')
console.log(`lines-12-05d: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
