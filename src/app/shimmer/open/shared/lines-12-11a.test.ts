// Run: npx tsx src/app/shimmer/open/shared/lines-12-11a.test.ts   (M545: lark 12-11a, SIGNED by Alex 2026-12-11 ALL MAIN, athernyx 322f1eb)
// Every MAIN cell is read from the canon file and matched against the string the game shows; the 03i 'right there' / 'Past him' lines are gone.
// §1 T12 Greg line 2 · §2 the T12 scene · §4 glade:takecare-bark + glade:stay-no
import { existsSync, readFileSync } from 'node:fs'
import { T12, T12_SCENE, TAKECARE_BARK, STAY_NO_LINE } from './spine-gate-lines'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-11a.md'
if (!existsSync(F)) { console.log('(lark 12-11a not on this box: skipped)'); process.exit(0) }
const B = readFileSync(F, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-11[^*]*: ALL MAIN\*\*/.test(B), '12-11a: signed, all MAIN')
const secOf = (head: string, next: string) => B.slice(B.indexOf(head), B.indexOf(next))
const mainCell = (sec: string, first?: string) => {
  const l = sec.split('\n').find(x => first ? x.startsWith(`| \`${first}\` | `) : x.startsWith('| MAIN |'))
  if (!l) throw new Error(`no MAIN row ${first ?? ''}`)
  return l.split('|').slice(1, -1).map(c => c.trim())[1]
}
const s1 = mainCell(secOf('## 1.', '## 2.'))
ok(s1 === `GREG: ${T12[1]}`, `§1 T12[1] = MAIN ("${s1}")`)
const s2 = mainCell(secOf('## 2.', '## 3.'))
ok(s2 === `[SCENE: ${T12_SCENE}]`, `§2 T12 scene = MAIN ("${s2}")`)
const s4 = secOf('## 4.', '## Counts')
const bark = mainCell(s4, 'glade:takecare-bark'), no = mainCell(s4, 'glade:stay-no')
ok(bark === `GREG: ${TAKECARE_BARK}`, `§4 takecare-bark = MAIN ("${bark}")`)
ok(no === `GREG: ${STAY_NO_LINE}`, `§4 stay-no = MAIN ("${no}")`)
const all = [T12[1], T12_SCENE, TAKECARE_BARK, STAY_NO_LINE]
ok(all.every(l => !/right there|Past him|—|;/.test(l)), "no 'right there', no 'Past him', no em dash, no semicolon")
// the old 03i strings are nowhere in the shipped open-world source
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
for (const f of ['./spine-gate-lines.ts', '../ather/spine-greg.ts', '../ather/page.tsx']) {
  ok(!/gate is right there|gate's right there|Past him, an arch/.test(src(f)), `${f}: the 03i 'right there' strings are gone`)
}
console.log(`lines-12-11a: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
