// M282 s3: Greg's seed bag, the draw: six DISTINCT Mana Seeds from the pool, laid out on the table top, never overlapping.
// Run: npx tsx src/app/shimmer/open/ather/seed-pick.test.ts
import { drawSeedBag, drawSpecies, layOut, PICK_N, TOP_HALF_X, TOP_HALF_Z, MIN_GAP } from './seed-pick'
import { readFileSync, existsSync } from 'node:fs'
import { GLADE_LINES } from './glade-tutorial-lines'
import { SPECIES, isSeed, speciesOf, SEED_NAME } from './seed-items'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
/** a seeded LCG, so a failure reproduces */
const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }

ok(PICK_N === 6, 'Greg lays out six (Alex 11-29: "a random 6")')
const seen = new Set<string>()
let allIn = true, allApart = true, allDistinct = true, allSeeds = true
for (let k = 1; k <= 400; k++) {
  const bag = drawSeedBag(rng(k))
  if (bag.length !== PICK_N) { ok(false, `draw ${k}: ${bag.length} seeds`); continue }
  if (new Set(bag.map(b => b.species)).size !== PICK_N) allDistinct = false
  for (const b of bag) {
    seen.add(b.species)
    if (!SPECIES.includes(b.species) || !isSeed(b.seed) || speciesOf(b.seed) !== b.species) allSeeds = false
    if (Math.abs(b.x) > TOP_HALF_X + 1e-9 || Math.abs(b.z) > TOP_HALF_Z + 1e-9) allIn = false
  }
  for (let i = 0; i < bag.length; i++) for (let j = i + 1; j < bag.length; j++) if (Math.hypot(bag[i].x - bag[j].x, bag[i].z - bag[j].z) < MIN_GAP - 1e-9) allApart = false
}
ok(allDistinct, 'every draw: six DISTINCT species')
ok(allSeeds, 'every seed is a Mana Seed id of the pool, the seed IS its species')
ok(allIn, 'every seed lies on the table top')
ok(allApart, `no two seeds closer than ${MIN_GAP} m (each one tappable)`)
ok(seen.size === SPECIES.length, `over many draws every seed of the pool turns up (${seen.size}/${SPECIES.length})`)
ok(new Set(Array.from({ length: 20 }, (_, k) => drawSpecies(rng(k + 7)).join())).size > 15, 'the draw is random (20 draws, nearly all different)')
ok(drawSpecies(rng(3), ['fox', 'owl'], 6).length === 2, 'a pool smaller than six gives the whole pool, no repeats')
ok(layOut(() => 0.5, 6).length === 6, 'a stuck random source still lays out six (the grid fallback)')
ok(SEED_NAME === 'Mana Seed', "on screen every seed is 'Mana Seed' (Magii b5e6ad4: never 'Anemonyx')")
// the confirm label is SIGNED canon (Alex 11-29, Magii #20195): strict against the canon file, wired from the line, no TODO left
{
  const CANON = '/root/athernyx/CANON/game/shimmer-quest-glade-tutorial-m282.md'
  const view = readFileSync(new URL('./seed-pick-view.tsx', import.meta.url), 'utf8')
  ok(GLADE_LINES['greg.seeds.ui.confirm'].text === 'Take this one', 'greg.seeds.ui.confirm is exactly "Take this one"')
  ok(/SEED_PICK_CONFIRM = line\('greg\.seeds\.ui\.confirm'\)/.test(view) && !/TODO @lark/.test(view), 'the button reads the signed line; no TODO @lark in the view')
  if (existsSync(CANON)) ok(/`greg\.seeds\.ui\.confirm` UI: Take this one\n/.test(readFileSync(CANON, 'utf8')), 'canon file carries the signed confirm label')
}

console.log(`seed-pick: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
