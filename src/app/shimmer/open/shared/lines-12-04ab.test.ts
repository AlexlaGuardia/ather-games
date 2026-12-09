// Run: npx tsx src/app/shimmer/open/shared/lines-12-04ab.test.ts   (BETA M404 s5 / M402 lark wiring)
// lark 12-04a (athernyx 8b95b77) + 12-04b (873e88a), SIGNED MAIN: every wired string read from the canon files, word for word.
import { readFileSync } from 'node:fs'
import { OPEN_ITEMS } from './inventory'
import { QUEST_T5_TITLE } from './spine-champion-lines'
import { PENDING_STUDIOS, STUDIOS } from '../radio/radio-lines'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const A = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-04a.md', 'utf8')
const B = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-04b.md', 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-04[^\n]*MAIN on every row/.test(A), '12-04a signed MAIN')
ok(/^\*\*SIGNED by Alex 2026-12-04[^\n]*MAIN on every row[^\n]*JORY HALLORAN/.test(B), '12-04b signed MAIN, host Jory Halloran')
/** the MAIN cell of a `| \`key\` | ... |` row (a seat amendment in *(...)* after it is dropped) */
const main = (f: string, key: string) => f.split('\n').find(l => l.startsWith(`| \`${key}\``))?.split('|').map(c => c.trim())[4]?.replace(/\s*\*\(amended[^)]*\)\*$/, '')
ok(main(A, 'quest.t5.title') === QUEST_T5_TITLE, `quest.t5.title (${QUEST_T5_TITLE})`)
// M522: lark 12-09c (signed 12-09) replaced this blurb (the keys come from Veyra now): station-courser.test.ts (9) asserts the new MAIN
ok(!!main(A, 'item.keys.blurb')?.startsWith(OPEN_ITEMS.courser_keys.blurb) && OPEN_ITEMS.courser_keys.blurb === 'Keys to your own courser.', `item.keys.blurb: 12-04a's first sentence, 12-09c's MAIN (${main(A, 'item.keys.blurb')})`)
ok(main(A, 'item.rifle.blurb') === OPEN_ITEMS['charred-rifle'].blurb, 'item.rifle.blurb')
ok(main(B, 'item.venium.blurb') === OPEN_ITEMS.venium.blurb, 'item.venium.blurb')
ok(main(B, 'item.eurleen.blurb') === OPEN_ITEMS.eurleen.blurb, 'item.eurleen.blurb')
const ws = readFileSync(new URL('../ather/workshop.tsx', import.meta.url), 'utf8'), pv = readFileSync(new URL('../ather/glade-teach-pads-view.tsx', import.meta.url), 'utf8')
ok(ws.includes(main(A, 'pad.bench.hint')!), 'pad.bench.hint MAIN in the visiting bench')
ok(pv.includes(` ${main(A, 'herb.noseeds')}'`), 'herb.noseeds MAIN in the Herb pad')
// Highsun: B1-B8 MAIN word for word, B5 held back (G1), still off air
const hs = PENDING_STUDIOS.find(p => p.station === 'Highsun')!, L = hs.lines!
ok(hs.host === 'Jory Halloran', 'Highsun host')
const on = (k: string, t: string) => B.includes(`highsun.${k}${' '.repeat(Math.max(1, 12 - `highsun.${k}`.length))}JORY: ${t}\n`)
for (const [k, t] of [['B1', L.b1], ['B2', L.b2], ['B3', L.b3], ['B6', L.b6], ['B7', L.b7], ['B8', L.b8], ...L.b4.map((x, i) => [`B4${'abcd'[i]}`, x.text])] as const) ok(on(k, t), `highsun.${k} word for word (${t})`)
ok(L.b4.length === 4 && L.b5 === null, 'four B4 bits; B5 placeholder (12-04b G1 open)')
ok(!STUDIOS.some(s => s.station === 'Highsun'), 'Highsun still off air (no record, voice/sign G4/G5)')
console.log(`lines-12-04ab: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
