// BETA M402 s8: a line said while the page is still loading is HELD (its clock stopped) until the page is interactive
// (hud-say.ts › hudSayHeld / sayReady). Plain hudSay lines age as before. Run: npx tsx src/app/shimmer/open/shared/hud-say-hold.test.ts
import { hudSay, hudSayHeld, sayReady, sayIsReady, sayShowing, linesAt, _resetSay, TTL } from './hud-say'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const has = (t: number, text: string) => linesAt(t).some(l => l.text === text)

_resetSay()
// said at load (t ≈ now), the page not interactive yet: a held line outlives its ttl, a plain one does not
const t0 = performance.now() / 1000
hudSayHeld('Map updated. Lingston.', 'info', 6)
hudSay('a plain toast', 'info')
ok(!sayIsReady(), 'not ready before the first input')
ok(has(t0 + 60, 'Map updated. Lingston.'), 'held: still up a minute later while the page is not interactive')
ok(!has(t0 + 60, 'a plain toast'), 'plain: faded after its ttl as before')
// the keeper clicks in at t0+30: the held line lives its 6 s from THEN
sayReady(t0 + 30)
ok(sayIsReady(), 'ready after sayReady')
ok(has(t0 + 33, 'Map updated. Lingston.'), 'after ready: up for its ttl from the moment of input (3 s in)')
ok(!has(t0 + 37, 'Map updated. Lingston.'), 'after ready: gone after its ttl (7 s in)')
// once ready, hudSayHeld is a plain hudSay
hudSayHeld('Talk to Wend.', 'caption')
const t1 = performance.now() / 1000
ok(has(t1 + 1, 'Talk to Wend.') && !has(t1 + TTL.caption + 1, 'Talk to Wend.'), 'ready: hudSayHeld ages like hudSay')
// sayReady is once: a second call does not restart anything
sayReady(t0 + 100)
ok(!has(t0 + 37, 'Map updated. Lingston.'), 'sayReady twice: the first input wins')
// M521 s2: sayShowing = this exact line still up (the yard holds T6's prompt while T5's box shows)
_resetSay(); sayReady(0)
hudSay('T5 box', 'caption', 10, 100)
ok(sayShowing('T5 box', 105), 'sayShowing: T5 up inside its 10 s')
ok(!sayShowing('T5 box', 111), 'sayShowing: T5 gone after its 10 s')
ok(!sayShowing('T5 bo', 105), 'sayShowing: exact text only')
// reset clears the gate (tests)
_resetSay(); ok(!sayIsReady(), '_resetSay clears ready')

console.log(fails.length ? `FAIL ${fails.length}\n  ${fails.join('\n  ')}` : `ALL PASS ${pass}`)
process.exit(fails.length ? 1 : 0)
