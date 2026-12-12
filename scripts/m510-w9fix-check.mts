// M510 walk 9 (a)-list fixes: read a newborn walk's beats.json and print N1 / N6 / N7 (scripts/lib/m510-w9fix.mts). Exit 1 on a FAIL.
//   npx tsx scripts/m510-w9fix-check.mts docs/looks/m510-walk9-2026-12-12/beats.json      (walk 9, the old build: N1 + N7 FAIL)
// The live leg is the driver itself: tools/edesk-check.sh scripts/m510-newborn-walk.mts --out <dir> prints the same W9FIX lines.
import { readFileSync } from 'node:fs'
import { w9fixVerdict, type W9Beat } from './lib/m510-w9fix.mts'

const f = process.argv[2]
if (!f) { console.log('usage: npx tsx scripts/m510-w9fix-check.mts <beats.json>'); process.exit(2) }
const j = JSON.parse(readFileSync(f, 'utf8')) as { beats: W9Beat[] }
const v = w9fixVerdict(j.beats)
for (const x of v) console.log(`W9FIX ${x.id} ${x.pass === null ? 'NOT MEASURED' : x.pass ? 'PASS' : 'FAIL'}: ${x.why}`)
process.exit(v.some(x => x.pass === false) ? 1 : 0)
