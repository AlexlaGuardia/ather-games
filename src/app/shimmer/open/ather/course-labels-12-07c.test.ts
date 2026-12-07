// BETA M431: the four station-course props carry lark 12-07c (SIGNED all MAIN, athernyx aa2652f) word for word: MAIN label
// + MAIN blurb (the catalog card's `desc`), read from the canon file. Run: npx tsx src/app/shimmer/open/ather/course-labels-12-07c.test.ts
import { readFileSync } from 'node:fs'
import { SCENERY_BY } from './scenery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const KEYS = ['course-start', 'course-spot', 'course-target', 'course-mover']
let md: string | null = null
try { md = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-07c.md', 'utf8') } catch { /* canon repo absent: skip */ }
if (md) {
  ok(/^\*\*SIGNED/.test(md), 'canon batch 12-07c is SIGNED')
  const row = (k: string, part: string) => part.split('\n').find(l => l.startsWith(`| \`${k}\``))?.split('|').map(c => c.trim()) ?? []
  const [labels, blurbs] = md.split('## Hover blurbs')
  for (const k of KEYS) {
    const main = row(k, labels)[3], blurb = row(k, blurbs ?? '')[2]
    const kind = SCENERY_BY.get(`filler:${k}`)
    ok(!!main && kind?.label === main, `★ ${k} label = signed MAIN "${main}" (is "${kind?.label}")`)
    ok(!!blurb && kind?.desc === blurb, `★ ${k} desc = signed MAIN blurb "${blurb}" (is "${kind?.desc}")`)
  }
}
// the retired placeholders are gone (Moving target stays: it is the signed MAIN)
for (const old of ['Course start', 'Course spot', 'Course target'])
  ok(!KEYS.some(k => SCENERY_BY.get(`filler:${k}`)?.label === old), `placeholder "${old}" retired`)

if (fails.length) { for (const f of fails) console.log('  FAIL ', f); console.log(`course-labels-12-07c: ${pass} passed, ${fails.length} FAILED`); process.exit(1) }
console.log(`course-labels-12-07c: ${pass}/0`)
