// SIGNED LINES, WORD FOR WORD (BETA M188 s5): the party brewing session labels. athernyx
// CANON/game/shimmer-lines-batch-2026-12-03d.md (athernyx b17f223), SIGNED by Alex 12-03: MAIN ships, 'saved' everywhere.
// Every label the game shows must equal the batch's MAIN column (its KEEP:/CHANGED: marker dropped), filled the way the table
// writes it. Also checks the two refusals come out of party-brew.ts › seatWhy as signed. Needs /root/athernyx; elsewhere SKIP.
//   npx tsx src/app/shimmer/open/ather/signed-lines-m188.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { BREW_SESSION_LINES, SIGNED, brewLine, type BrewLineId } from './brew-session-lines'
import { seatWhy, type Brewing } from './party-brew'
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03d.md'
if (!existsSync(BATCH)) { console.log('SKIP: athernyx canon not on this machine'); process.exit(0) }
let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }
const src = readFileSync(BATCH, 'utf8')
ok(/^\*\*SIGNED by Alex 2026-12-03: MAIN ships, 'saved' everywhere/m.test(src), 'the batch is SIGNED (MAIN, saved everywhere)')
ok(SIGNED === true, 'brew-session-lines SIGNED=true')
// the table: | `id` / where | placeholder | MAIN | ALT |
const rows = [...src.matchAll(/^\| `([a-zA-Z]+\.[a-zA-Z]+)` \/ [^|]+\| [^|]+\| ([^|]+) \| [^|]+ \|$/gm)]
  .map(m => ({ id: m[1], main: m[2].trim().replace(/^(KEEP|CHANGED(?: \(Alex\))?): /, '') }))
ok(rows.length === 12, `12 label rows in the batch table (its header says 11; the table has 12) (got ${rows.length})`)
// how the table writes each slot: {potion}, {name}, {name (station)} for the seat list, "in N min" for whenLabel's output
const fill = { potion: '{potion}', name: '{name}', seats: '{name (station)}', when: 'in N min' }
for (const r of rows) {
  ok(r.id in BREW_SESSION_LINES, `${r.id} is wired`)
  if (!(r.id in BREW_SESSION_LINES)) continue
  const game = brewLine(r.id as BrewLineId, fill)
  ok(game === r.main, `${r.id}: game "${game}" vs canon "${r.main}"`)
}
// 'saved' everywhere: no wired label still says 'kept' (the batch's own note: if one says saved, both do)
for (const [id, t] of Object.entries(BREW_SESSION_LINES)) ok(!/\bkept\b/i.test(t), `${id}: no 'kept' left ("${t}")`)
// the only label not in the table: seat.open (the batch: "`seat.*` also has an `open` label in the build. Plain, keep.")
ok(/`seat\.\*` also has an `open` label in the build\. Plain, keep\./.test(src) && BREW_SESSION_LINES['seat.open'] === 'open', 'seat.open kept plain')
ok(Object.keys(BREW_SESSION_LINES).length === rows.length + 1, `wired labels = the batch's 12 + open (got ${Object.keys(BREW_SESSION_LINES).length})`)
// the refusals as the game actually says them
const b: Brewing = { host: 'h', potion: 'health', hands: ['h'], runs: {}, plan: { seats: { 1: 'pally' }, until: 1e15 } } as Brewing
ok(seatWhy(b, 'g', 'wren', 0, 0) === 'The host keeps that step for now.', `refuse.host from seatWhy ("${seatWhy(b, 'g', 'wren', 0, 0)}")`)
ok(seatWhy(b, 'g', 'wren', 1, 0) === 'That step is saved for pally a little longer.', `refuse.kept from seatWhy ("${seatWhy(b, 'g', 'wren', 1, 0)}")`)
console.log(fails ? `FAIL ${fails}/${n}` : `PASS ${n}/${n}`); process.exit(fails ? 1 : 0)
