// Run: npx tsx src/app/shimmer/open/shared/lines-12-05j.test.ts   (lark 12-05j wiring: M451 Threshold = an instant bubble, the move card)
// SIGNED by Alex 2026-12-05, MAIN (athernyx 72588d8). The card's MAIN cell is read from the canon file and matched against MOVE_CARD
// word for word; the old doorway line is gone from the card.
import { existsSync, readFileSync } from 'node:fs'
import { MOVE_CARD } from './move-cards'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

ok(!/doorway|set down/i.test(MOVE_CARD['threshold']), 'the card no longer promises a shell set down across a doorway')
const F = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-05j.md'
if (!existsSync(F)) { console.log('(lark 12-05j not on this box: canon half skipped)') } else {
  const B = readFileSync(F, 'utf8')
  ok(/^\*\*SIGNED by Alex 2026-12-05, MAIN\*\*/.test(B), '12-05j signed, MAIN')
  const l = B.split('\n').find(x => x.startsWith('| threshold |'))
  ok(!!l, 'the threshold row is in the batch')
  const main = l ? l.split('|').slice(1, -1).map(c => c.trim())[3] : ''
  ok(main.startsWith('A bubble of mana skin'), `the MAIN cell is the bubble line ("${main.slice(0, 40)}")`)
  ok(MOVE_CARD['threshold'] === main, `move-cards.threshold = MAIN word for word (got "${MOVE_CARD['threshold']}")`)
}
console.log(`lines-12-05j: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
