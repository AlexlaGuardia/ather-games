// Run: npx tsx src/app/shimmer/open/shared/lines-12-05g.test.ts   (lark 12-05g wiring: M435 Move Workbench, Line shape)
// SIGNED by Alex 2026-12-05, all MAIN (athernyx b25e39b). Every MAIN cell is read from the canon file and matched against the
// string the bench shows: Height + Solid are keeps, the Solid checkbox gains the MAIN hover tip (a title on its label).
import { existsSync, readFileSync } from 'node:fs'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05g.md'
if (!existsSync(F)) { console.log('(lark 12-05g not on this box: skipped)'); process.exit(0) }
const B = readFileSync(F, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-05[^\n]*all MAIN/.test(B), '12-05g signed, all MAIN')
const row = (key: string) => {
  const l = B.split('\n').find(x => x.startsWith(`| \`${key}\` |`))
  if (!l) throw new Error(`no row ${key}`)
  return l.split('|').slice(1, -1).map(c => c.trim())
}
const main = (key: string) => [...row(key)[3].matchAll(/`([^`]+)`/g)].map(m => m[1])[0]
const bench = readFileSync(new URL('../../dev/editors/moves-bench/MoveBench.tsx', import.meta.url), 'utf8')

ok(main('bench.line.height') === 'Height', 'bench.line.height MAIN is Height (keep)')
ok(bench.includes(`<label style={lab}>${main('bench.line.height')}\n          <input data-knob="lineHeight"`), 'bench.line.height: Height labels the lineHeight slider')
ok(main('bench.line.solid') === 'Solid', 'bench.line.solid MAIN is Solid (keep)')
const tip = main('bench.line.solid.tip')
ok(tip === 'Stands as cover for its Duration.', `bench.line.solid.tip MAIN is the signed tip: "${tip}"`)
// the one Solid checkbox: its label carries the MAIN tip as title, and its text is the MAIN label
const solid = bench.match(/<label style=\{lab\}([^>]*)><input data-knob="lineSolid"[\s\S]*?\/>([^<]*)<\/label>/)
ok(solid, 'the lineSolid checkbox label is found')
ok(solid && solid[1] === ` title="${tip}"`, `Solid label title = MAIN tip (got ${solid?.[1]})`)
ok(solid && solid[2] === main('bench.line.solid'), `Solid label text = MAIN (got "${solid?.[2]}")`)
ok(!bench.includes('Blocks shots and movement'), 'the ALT tip is not used')
console.log(`lines-12-05g: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
