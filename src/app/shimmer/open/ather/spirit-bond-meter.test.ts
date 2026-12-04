// Run: npx tsx src/app/shimmer/open/ather/spirit-bond-meter.test.ts   (BETA M418 s1: the bond meter on her info panel)
// The meter is her STORED bond (Pot.bond, 0..BOND_MAX) as a fill; its words are lark 12-04c Part C MAIN (UNSIGNED, built on MAIN).
import { existsSync, readFileSync } from 'node:fs'
import { seedOf } from './spirit-seeds'
import { bondFrac, bondOf, feedDish, BOND_MAX, BOND_DAY_CAP, DISH_UI } from './spirit-dishes'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// the fill is the stored number over the ceiling, clamped, never a new source
ok(bondFrac(undefined) === 0, 'no pot = empty meter')
ok(bondFrac({ bond: 0 } as never) === 0, 'bond 0 = empty')
ok(Math.abs(bondFrac({ bond: 51 } as never) - 51 / 255) < 1e-9, 'bond 51 = 51/255')
ok(bondFrac({ bond: BOND_MAX } as never) === 1, 'bond max = full')
ok(bondFrac({ bond: 999 } as never) === 1 && bondFrac({ bond: -4 } as never) === 0, 'clamped to 0..1 (the same clamp bondOf uses)')
ok(bondFrac({ bond: 12.9 } as never) === bondOf({ bond: 12.9 } as never) / BOND_MAX, 'reads bondOf (floored), not the raw field')
ok(BOND_MAX === 255 && BOND_DAY_CAP === 12, 'scale 0..255, day cap 12 (spirit-dishes.ts dials the meter draws against)')

// the meter moves only with what a meal already gives: one day's cap is a small step, not a jump
const fed = feedDish({ seed: seedOf('axolotl'), at: 1, bloomed: true }, 'axolotl', 'roast_rinn', () => 0, 100)
ok(fed.ok && bondFrac(fed.pot) > 0 && bondFrac(fed.pot) <= BOND_DAY_CAP / BOND_MAX, `a meal moves the fill a little (${fed.ok ? bondFrac(fed.pot).toFixed(4) : 'refused'})`)

// the words: lark 12-04c Part C MAIN, word for word
ok(DISH_UI.bond === 'Bond', 'label')
ok(![DISH_UI.bondTip, DISH_UI.bondHint].some(t => /[—;]/.test(t) || /\d/.test(t)), 'no em dash, no semicolon, no number in the tip/hint')
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-04c.md'
if (existsSync(BATCH)) {
  const md = readFileSync(BATCH, 'utf8')
  /** first `...` span in the MAIN cell of a `| \`key\` | trigger | current | MAIN | ALT |` row */
  const main = (key: string) => md.split('\n').find(l => l.startsWith(`| \`${key}\``))?.split('|').map(c => c.trim())[4]?.match(/`([^`]+)`/)?.[1]
  ok(main('spirit.bond.label') === DISH_UI.bond, `spirit.bond.label (${main('spirit.bond.label')})`)
  ok(main('spirit.bond.tip') === DISH_UI.bondTip, `spirit.bond.tip (${main('spirit.bond.tip')})`)
  ok(main('spirit.bond.hint') === DISH_UI.bondHint, `spirit.bond.hint (${main('spirit.bond.hint')})`)
} else console.log('(lark batch not on this box: word check skipped)')

// the panel draws it: the fill width is bondFrac, the words are DISH_UI's, the old number line is gone from her face
const tsx = readFileSync(new URL('./spirit-talk.tsx', import.meta.url), 'utf8')
ok(/data-bond-fill style=\{\{ width: `\$\{\(bondFrac\(pot\) \* 100\)/.test(tsx), 'the fill width is bondFrac(pot)')
ok(tsx.includes('title={DISH_UI.bondTip}') && tsx.includes('{DISH_UI.bondHint}') && tsx.includes('{DISH_UI.bond}</span>'), 'label, tip and hint wired')
ok(!tsx.includes('DISH_UI.bondLine('), 'the old "Bond N · today x/12" line is replaced')
console.log(`spirit-bond-meter: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
