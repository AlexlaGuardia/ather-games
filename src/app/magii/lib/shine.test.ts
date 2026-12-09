// BETA M512: the per-card glint timer + the finish CSS (default since s3). Run: npx tsx src/app/magii/lib/shine.test.ts
import { glintTimer, FLARE_MS, SHINE_CSS } from './shine'
import { readFileSync } from 'node:fs'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.error('FAIL', m) } }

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
ok(SHINE_CSS.includes('.mshine > .ms-ring'), 'the sweep masks to the frame band')
ok(!SHINE_CSS.includes('data-shine'), 'no variant selectors left (one finish)')
// s3: the default IS the shine: FinishCard sends every shiny to ShineCard, no ?shine param path left
const fc = readFileSync(new URL('../packets-panel.tsx', import.meta.url), 'utf8')
ok(/finish !== 'plain' && card\) return <ShineCard/.test(fc), 'FinishCard: every Shimmer / Gleam card wears the shine by default')
ok(!/useShine|parseShine|shine=/.test(fc + readFileSync(new URL('../shine-card.tsx', import.meta.url), 'utf8')), 'no ?shine param path left')
ok(SHINE_CSS.includes('prefers-reduced-motion'), 'reduced motion stops the glint')

console.log(`shine.test: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
