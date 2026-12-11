// Magi FEEL2 helpers. run: npx tsx src/app/magii/lib/feel2.test.ts
import { parseFeel2, parseCozy, npcDelayMs, tallyAt, pendingSource, MAGI_PACE } from './feel2'

let fail = 0
const check = (m: string, c: boolean, d = '') => { if (!c) { fail++; console.log(`FAIL ${m} ${d}`) } }

// flag: default ON (M376)
check('no flag = on (default)', parseFeel2('') === true)
check('feel2=1 = on', parseFeel2('?feel2=1') === true)
check('feel2=0 = off', parseFeel2('?feel2=0') === false)
check('feel2=off/false = off', parseFeel2('?feel2=off') === false && parseFeel2('?feel2=false') === false)
check('other params leave it on', parseFeel2('?cards2=1') === true && parseFeel2('?cards2=0') === true)

// pace before M543 (?cozy=0): feel1 unchanged; feel2 quicker on both moves, at both ends of the random range
for (const r of [0, 0.5, 0.999]) {
  check(`feel1 draw ${r}`, npcDelayMs(true, false, r, false) === 800 + r * 600)
  check(`feel1 discard ${r}`, npcDelayMs(false, false, r, false) === 260 + r * 200)
  check(`feel2 draw quicker ${r}`, npcDelayMs(true, true, r, false) < npcDelayMs(true, false, r, false))
  check(`feel2 discard quicker ${r}`, npcDelayMs(false, true, r, false) < npcDelayMs(false, false, r, false))
  check(`feel2 still readable ${r}`, npcDelayMs(true, true, r, false) >= 400 && npcDelayMs(false, true, r, false) >= 200)
}
const round = (f: boolean) => 3 * (npcDelayMs(true, f, 0.5, false) + npcDelayMs(false, f, 0.5, false))
check('feel2 round < 2.5 s', round(true) < 2500, String(round(true)))
check('feel1 round > 3.5 s', round(false) > 3500, String(round(false)))

// M543 cozy pace (default): the regular thinks 1.2-2 s before its draw, and every move at the table is >= 1 s after the last
check('cozy flag: default on', parseCozy('') === true && parseCozy('?feel2=0') === true)
check('cozy flag: ?cozy=0/off/false = off', parseCozy('?cozy=0') === false && parseCozy('?cozy=off') === false && parseCozy('?cozy=false') === false)
for (const f of [true, false]) for (const r of [0, 0.5, 0.999]) {
  const think = npcDelayMs(true, f, r), beat = npcDelayMs(false, f, r)
  check(`cozy think in 1.2-2 s (feel2 ${f}, r ${r})`, think >= 1200 && think <= 2000, String(think))
  check(`cozy discard beat >= 1 s (feel2 ${f}, r ${r})`, beat >= 1000, String(beat))
  check(`cozy is the default arg (feel2 ${f}, r ${r})`, think === npcDelayMs(true, f, r, true))
}
check('cozy think has a spread', npcDelayMs(true, true, 0.999) - npcDelayMs(true, true, 0) >= 500)
check('MAGI_PACE lows >= 1 s', MAGI_PACE.thinkMs[0] >= 1000 && MAGI_PACE.discardBeatMs[0] >= 1000)
check('MAGI_PACE travel fits inside the beat', MAGI_PACE.landMs < MAGI_PACE.thinkMs[0] && MAGI_PACE.drawFlyMs < MAGI_PACE.discardBeatMs[0])
const cozyRound = 3 * (npcDelayMs(true, true, 0.5) + npcDelayMs(false, true, 0.5))
check('cozy round of three regulars is 6-12 s (a calm table, not a stall)', cozyRound >= 6000 && cozyRound <= 12000, String(cozyRound))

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
