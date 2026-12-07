// VORANYX take levels (Alex 12-07: "the sounds for eating a mana seed, speed boost") — run with: npx tsx src/app/voranyx/lib/sfx-levels.test.ts
// The seed + boost takes were mastered 5-12 dB hotter than the cabinet's other takes (boost el-3 mean -12 dB and it LOOPS while
// held; seed el-1 -19.7 dB; kill / magnet / ring / death sit -21..-27). Their rows carry a vol so each plays near the rest, and the
// seed cue is throttled so a cluster of seeds eaten back to back is one chime. Reads the committed sounds.json through gameTakes,
// the same resolver the cabinet uses.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gameTakes, type ArcadeRow } from '@/lib/arcade/sfx-takes'

let pass = 0, fail = 0
const ok = (name: string, cond: boolean) => { if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.error(`  ✗ ${name}`) } }

const rows = JSON.parse(readFileSync(join(process.cwd(), 'src/app/shimmer/open/shared/sounds.json'), 'utf8')) as ArcadeRow[]
const takes = gameTakes(rows, 'voranyx')
const seed = takes.get('seed'), boost = takes.get('boost')
ok('seed still resolves to a take (yay row)', !!seed && seed.files.length > 0)
ok('boost still resolves to a take (yay row)', !!boost && boost.files.length > 0)
ok(`seed vol in (0.3, 0.65] (${seed?.vol})`, !!seed && seed.vol > 0.3 && seed.vol <= 0.65)
ok(`boost vol in (0.1, 0.3] (${boost?.vol})`, !!boost && boost.vol > 0.1 && boost.vol <= 0.3)
// the cabinet's throttle: a seed cue at most once per >= 400 ms (the take is ~1 s)
const src = readFileSync(join(process.cwd(), 'src/app/voranyx/lib/sfx.ts'), 'utf8')
const m = /throttle:\s*\{[^}]*\bseed:\s*(\d+)/.exec(src)
ok(`seed throttled >= 400 ms (${m?.[1]})`, !!m && Number(m[1]) >= 400)

console.log(`\n${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
