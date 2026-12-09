// BETA M512 s1: ?shine parse + the per-card glint timer. Run: npx tsx src/app/magii/lib/shine.test.ts
import { parseShine, glintTimer, FLARE_MS, SHINE_CSS } from './shine'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.error('FAIL', m) } }

ok(parseShine('') === null, 'default = null (old finish unchanged)')
ok(parseShine('?shine=a') === 'a' && parseShine('?shine=B') === 'b', 'a / b (any case)')
ok(parseShine('?shine=c') === null && parseShine('?shine=') === null && parseShine('?cards2=0') === null, 'anything else = null')

// timers: period inside 4.6..7.4 s, phase negative and within one period, and two cards of a hand rarely match
for (const [a, b] of [[0, 0], [0.999, 0.999], [0.5, 0.25]]) {
  const t = glintTimer(a, b)
  ok(t.periodS >= 4.6 && t.periodS <= 7.4, `period in range ${t.periodS}`)
  ok(t.delayS <= 0 && -t.delayS < t.periodS, `phase within one period ${t.delayS}`)
}
ok(glintTimer(0, 0).periodS !== glintTimer(0.999, 0).periodS, 'r1 moves the period')
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const hand = Array.from({ length: 6 }, () => glintTimer(rnd(), rnd()))
const keys = new Set(hand.map(t => `${t.periodS}|${t.delayS}`))
ok(keys.size === hand.length, 'a six-card hand: no two cards on the same timer')

// every flare kind has a keyframe rule and the CSS wires the timer vars
for (const k of Object.keys(FLARE_MS)) ok(SHINE_CSS.includes(`[data-flare="${k}"]`) && SHINE_CSS.includes(`ms-flare-${k}`), `flare ${k} wired`)
ok(SHINE_CSS.includes('var(--per') && SHINE_CSS.includes('var(--del'), 'per-card period/phase vars drive the glint')
ok(SHINE_CSS.includes('[data-shine="a"] > .ms-ring'), 'A masks to the frame band')
ok(SHINE_CSS.includes('prefers-reduced-motion'), 'reduced motion stops the glint')

console.log(`shine.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
