// M72 (11-28): the keeper's freeze (page.tsx frozen.current) is DERIVED from live state, never latched. The old cutscene hold set
// frozen.current = true directly and relied on the cutOn effect to clear it, so a hold(true) + hold(false) inside one React batch
// (cutOn back where it started, no effect run) would leave every channel, the walker and the hotbar frozen for good.
// Run: npx tsx src/app/shimmer/open/ather/freeze-derived.test.ts
import { readFileSync } from 'node:fs'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const src = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')

const hold = src.match(/hold: on => \{([^\n]*)\},/)?.[1] ?? ''
ok(!!hold, 'page.tsx: the cutscene hold is found')
ok(/cutHeld\.current = on\b/.test(hold), 'hold writes the live cutscene flag both ways (cutHeld.current = on)')
ok(/frozen\.current = freezeUi\.current \|\| on\b/.test(hold), 'hold derives frozen from the panel inputs OR the hold, both ways')
ok(!/if \(on\) frozen\.current = true/.test(src), 'no one-way write that only an effect can undo')

const eff = src.match(/useEffect\(\(\) => \{ freezeUi\.current = ([^}]*)\}/)?.[1] ?? ''
ok(!!eff, 'page.tsx: the freeze effect is found')
ok(/frozen\.current = freezeUi\.current \|\| cutHeld\.current/.test(eff), 'the effect derives frozen from the inputs OR the live cutscene flag')
ok(['panel !== null', 'optionsOpen', 'birthUp', 'building', '!!tour?.talk'].every(k => eff.includes(k)), 'the effect still reads every panel/menu input')
const writes = [...src.matchAll(/frozen\.current = /g)].length
ok(writes === 2, `frozen.current is written in exactly the two derived places (found ${writes})`)

console.log(`freeze-derived: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
