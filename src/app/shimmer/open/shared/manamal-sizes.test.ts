// BETA M277 s2: the Mana'mal size file + the game's reader. Run: npx tsx src/app/shimmer/open/shared/manamal-sizes.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanH, cleanSizes, savedManamalH, H_MIN, H_MAX } from './manamal-sizes'
import { MANAMAL_MODELS, manamalModel, type ManamalModelId } from './manamal-models'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

ok(cleanH(0.6) === 0.6 && cleanH(0.12345) === 0.123, 'a height keeps, rounds to the mm')
for (const bad of [0, -1, H_MIN / 2, H_MAX + 1, NaN, Infinity, '0.6', null, undefined]) ok(cleanH(bad) === null, `bad height refused: ${String(bad)}`)
const c = cleanSizes({ drifthorn: 0.7, 'x/y': 1, '../a': 1, rootback: 'big', embermole: 99, glowmite: 0.5 })
ok(JSON.stringify(c) === JSON.stringify({ drifthorn: 0.7, glowmite: 0.5 }), 'file: bad ids and numbers dropped')
ok(Object.keys(cleanSizes([1, 2])).length === 0 && Object.keys(cleanSizes(null)).length === 0, 'non-object -> empty')

// the file in the repo is clean, and names only built models (a saved id with no model would be dead weight)
const file = JSON.parse(readFileSync(join(process.cwd(), 'src/app/shimmer/open/shared/manamal-sizes.json'), 'utf-8'))
ok(JSON.stringify(cleanSizes(file)) === JSON.stringify(file), 'manamal-sizes.json is clean')
for (const id of Object.keys(file)) ok(!!MANAMAL_MODELS[id as ManamalModelId], `saved id has a model: ${id}`)

// THE READER: the game's spec takes the saved h where one exists, else the table's
for (const id of Object.keys(MANAMAL_MODELS) as ManamalModelId[]) {
  const t = MANAMAL_MODELS[id]!, g = manamalModel(id)!, s = savedManamalH(id)
  ok(g.h === (s ?? t.h), `game reads ${s == null ? 'the table' : 'the saved'} h for ${id}`)
  ok(g.url === t.url && g.walkV === t.walkV, `only h differs: ${id}`)
}
ok(manamalModel('nope' as ManamalModelId) === null, 'no model -> null')
console.log(`manamal-sizes: ${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0)
