// SIGNED LINES, WORD FOR WORD (BETA M158 s2): the settlement Moglins' remembered greetings. athernyx
// CANON/game/shimmer-lines-batch-2026-12-03c.md (athernyx 2b41a89), SIGNED by Alex 12-03. Every pool must equal the batch's
// table for that slot, same lines, same order (lark's ids). Needs /root/athernyx; elsewhere SKIP.
//   npx tsx src/app/shimmer/open/ather/signed-lines-m158.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { REMEMBER, SIGNED } from './folk-memory-lines'
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03c.md'
if (!existsSync(BATCH)) { console.log('SKIP: athernyx canon not on this machine'); process.exit(0) }
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const src = readFileSync(BATCH, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-03/m.test(src), 'the batch is SIGNED')
ok(SIGNED === true, 'folk-memory-lines SIGNED=true')
const slots = ['again', 'often', 'longAway'] as const
let total = 0
for (const slot of slots) {
  const sec = src.split(/^## /m).find(s => s.startsWith(`REMEMBER.${slot} `)) ?? ''
  ok(!!sec, `section REMEMBER.${slot} found`)
  const canon = [...sec.matchAll(/^\| `([a-zA-Z]+)\.(\d+)` \| (.+?) \|$/gm)].map(m => { ok(m[1] === slot, `${slot}: id ${m[1]}.${m[2]} in its own section`); return m[3].trim() })
  total += canon.length
  const game = REMEMBER[slot] as readonly string[]
  ok(canon.length === 6, `${slot}: 6 lines in canon (got ${canon.length})`)
  ok(game.length === canon.length, `${slot}: ${game.length} wired vs ${canon.length} in canon`)
  canon.forEach((c, i) => ok(game[i] === c, `${slot}.${i + 1}: game "${game[i]}" vs canon "${c}"`))
}
ok(total === 18, `18 signed lines in all (got ${total})`)
console.log(fails ? `FAIL ${fails}/${n}` : `PASS ${n}/${n}`); process.exit(fails ? 1 : 0)
