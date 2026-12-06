// REKINDLE palette — run with: npx tsx src/app/rekindle/lib/palette.test.ts
import { HUE, MIX, DARK, BG, luminance, contrast } from './palette'

let pass = 0, fail = 0
function ok(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.log(`  ✗ ${name}`) }
}

ok('contrast math: white on black = 21', Math.abs(contrast('#ffffff', '#000000') - 21) < 0.01)
ok(`unlit wire reads on the board: ${contrast(DARK, BG).toFixed(2)}:1 >= 3`, contrast(DARK, BG) >= 3)
for (const [name, c] of Object.entries({ ...HUE, mixed: MIX })) {
  const r = (luminance(c) + 0.05) / (luminance(DARK) + 0.05)
  ok(`lit ${name} stays clearly brighter than unlit (${r.toFixed(2)}x >= 1.75)`, r >= 1.75)
}

console.log(`\n${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
