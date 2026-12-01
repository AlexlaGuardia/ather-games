// LARK LINES, WORD FOR WORD: athernyx CANON/game/shimmer-lines-batch-2026-12-01b.md (M352 s1b, MAIN). Needs /root/athernyx; elsewhere SKIP.
//   npx tsx src/app/shimmer/open/ather/lines-batch-01b.test.ts
import { existsSync, readFileSync } from 'node:fs'
import * as L from './lines-01b'
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-01b.md'
if (!existsSync(BATCH)) { console.log('SKIP: athernyx canon not on this machine'); process.exit(0) }
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const doc = readFileSync(BATCH, 'utf8')
const main = /- \*\*MAIN:\*\* `([^`]+)`/.exec(doc)?.[1]
const btn = (what: string) => new RegExp(`- ${what}\\. \\*\\*MAIN:\\*\\* \`([^\`]+)\``).exec(doc)?.[1]
ok(!!main && L.NODE_ASK_LINE === main, `the line: game "${L.NODE_ASK_LINE}" vs canon "${main}"`)
ok(!!btn('Go-ahead') && L.NODE_ASK_GO === btn('Go-ahead'), `go-ahead: "${L.NODE_ASK_GO}" vs "${btn('Go-ahead')}"`)
ok(!!btn('Back-out') && L.NODE_ASK_BACK === btn('Back-out'), `back-out: "${L.NODE_ASK_BACK}" vs "${btn('Back-out')}"`)
ok(L.nodeAskLine('the Starwillow') === 'You will run out of mana before the Starwillow is done. Your progress stays.', 'the node fills {node}')
ok(!/—/.test(L.NODE_ASK_LINE + L.NODE_ASK_GO + L.NODE_ASK_BACK), 'Ather side: no em dash')
ok(!/Your work is kept|Work it/.test(L.NODE_ASK_LINE + L.NODE_ASK_GO + L.NODE_ASK_BACK), 'the ALTs do not ship')
if (fails) { console.log(`lines-batch-01b: ${fails} of ${n} FAILED`); process.exit(1) }
console.log(`lines-batch-01b: all ${n} passed`)
