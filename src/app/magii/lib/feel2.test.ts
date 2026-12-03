// Magi FEEL2 helpers. run: npx tsx src/app/magii/lib/feel2.test.ts
import { parseFeel2, npcDelayMs, tallyAt, pendingSource } from './feel2'

let fail = 0
const check = (m: string, c: boolean, d = '') => { if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }

// flag: default ON (M376)
check('no flag = on (default)', parseFeel2('') === true)
check('feel2=1 = on', parseFeel2('?feel2=1') === true)
check('feel2=0 = off', parseFeel2('?feel2=0') === false)
check('feel2=off/false = off', parseFeel2('?feel2=off') === false && parseFeel2('?feel2=false') === false)
check('other params leave it on', parseFeel2('?cards2=1') === true && parseFeel2('?cards2=0') === true)

// pace: feel1 unchanged; feel2 quicker on both moves, at both ends of the random range
for (const r of [0, 0.5, 0.999]) {
  check(`feel1 draw ${r}`, npcDelayMs(true, false, r) === 800 + r * 600)
  check(`feel1 discard ${r}`, npcDelayMs(false, false, r) === 260 + r * 200)
  check(`feel2 draw quicker ${r}`, npcDelayMs(true, true, r) < npcDelayMs(true, false, r))
  check(`feel2 discard quicker ${r}`, npcDelayMs(false, true, r) < npcDelayMs(false, false, r))
  check(`feel2 still readable ${r}`, npcDelayMs(true, true, r) >= 400 && npcDelayMs(false, true, r) >= 200)
}
// a round of three regulars (draw + discard each, mid-range) is under 2.5 s with feel2, over 3.5 s without
const round = (f: boolean) => 3 * (npcDelayMs(true, f, 0.5) + npcDelayMs(false, f, 0.5))
check('feel2 round < 2.5 s', round(true) < 2500, String(round(true)))
check('feel1 round > 3.5 s', round(false) > 3500, String(round(false)))

// tally count-up
check('tally 0 before start', tallyAt(90, 100, 200, 600) === 0)
check('tally full at end', tallyAt(90, 800, 200, 600) === 90)
check('tally full after end', tallyAt(90, 5000, 200, 600) === 90)
const mid = tallyAt(90, 500, 200, 600)
check('tally mid between, ease-out (past half)', mid > 45 && mid < 90, String(mid))
check('tally monotonic', [0, 100, 250, 400, 550, 700, 800].map(t => tallyAt(90, t, 200, 600)).every((v, i, a) => i === 0 || v >= a[i - 1]))
check('false call counts down to -50', tallyAt(-50, 800, 200, 600) === -50 && tallyAt(-50, 500, 200, 600) < 0)

// pending source
check('drawn from deck = null', pendingSource(['a', 'b', 'c', 'd'], 'z', 0) === null)
check('took seat 2 discard', pendingSource(['a', 'b', 'c', 'd'], 'c', 0) === 2)
check('own discard never a source', pendingSource(['a', 'b', 'c', 'd'], 'a', 0) === null)
check('empty piles', pendingSource([null, null, null, null], 'x', 1) === null)

console.log(fail ? `FAIL ${fail}` : 'feel2 helpers ALL PASS')
process.exit(fail ? 1 : 0)
