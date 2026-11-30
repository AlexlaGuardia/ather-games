// M185 s4: THE RECIPES SIT ON THE NEW RESOURCES, WITH ICONS (RULED athernyx c73ab4e: "recipes take the matching gem").
// (1) every prospecting-group item a recipe asks for is gathered TODAY: a gem node, a mana seep (+ its large-seep rare roll),
//     a stone in a chain, a metal seam, or the Stonery's own refine. A recipe that names a retired resource fails here.
// (2) the four element recipes take the gem of their element (Aqual water, Dinloid earth, Fuli mana, Rhyloid storm).
// (3) every prospecting item, and every Stonery refine output, has a bag icon file (no 'Sto' chip in the refine tab).
// Run: npx tsx src/app/shimmer/open/ather/m185-recipes.test.ts
import { existsSync } from 'fs'
import { join } from 'path'
import { OPEN_ITEMS, ITEM_GROUP } from '../shared/inventory'
import { crystalFor, CRYSTAL_ITEM, CRYSTAL_NAME, GEM, METAL_KINDS, seepRareDrop, stoneChain, idRoll, type CrystalKind } from './prospecting'
import { STONE_REFINE, KEEPSTONES } from './furniture'
import { ALL_JOBS } from './station-queue'
import { INFUSION, SHARD_SALT_RECIPE, SPICE_MIXES, ELEMENTS } from './infusions'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── what the Wilds place today (sampled straight off the placement code, not a hand list) ─────────────────────────
const zones = ['meadows', 'springs', 'arid', 'caverns', 'trails', 'thicket'] as const
const placed = new Set<CrystalKind>()
for (const z of zones) for (let b = 0; b < 8; b++) for (let i = 0; i < 400; i++) { const c = crystalFor(z, b, i / 400); if (c && c.p > 0) placed.add(c.kind) }
let chains = 0; for (let i = 0; i < 200; i++) chains += stoneChain(idRoll(`t:c${i}`)).length
if (chains > 0) placed.add('stone')
for (const m of METAL_KINDS) placed.add(m)                     // M223: the owner-painted seams
const gathered = new Set<string>()
for (const k of placed) {
  if (k === 'egg') { for (const e of ['violet', 'storm', 'earth', 'water'] as const) gathered.add(CRYSTAL_ITEM[e]); continue }   // the hidden one is any gem
  gathered.add(CRYSTAL_ITEM[k as Exclude<CrystalKind, 'egg'>])
}
if (placed.has('seep_l')) for (let u = 0; u < 1; u += 0.001) { const r = seepRareDrop(u); if (r) gathered.add(r) }
for (const j of STONE_REFINE) gathered.add(j.out.id)          // the Stonery's own parts
ok(['seep_s', 'seep_m', 'seep_l', 'stone', 'violet', 'storm', 'earth', 'water'].every(k => placed.has(k as CrystalKind)), `the Wilds place seeps + stone + four gems (got ${[...placed]})`)
ok(!placed.has('raw') && !placed.has('pure') && !placed.has('ather'), `retired nodes still placed: ${[...placed].filter(k => ['raw', 'pure', 'ather'].includes(k))}`)

// ── (1) every recipe's prospecting inputs are gathered today ─────────────────────────────────────────────────────
const recipes: { at: string; in: readonly { id: string; n: number }[] }[] = [
  ...ALL_JOBS.map(j => ({ at: `job ${j.id}`, in: j.in })),
  ...ELEMENTS.map(el => ({ at: `infusion ${el}`, in: INFUSION[el].in })),
  { at: 'shard salt', in: SHARD_SALT_RECIPE.in }, ...SPICE_MIXES.map(m => ({ at: `spice ${m.id}`, in: m.in })),
  ...Object.entries(KEEPSTONES).map(([id, k]) => ({ at: `keepstone ${id}`, in: [{ id: k.crystal, n: 1 }] })),
]
let asked = 0
for (const r of recipes) for (const c of r.in) {
  if (ITEM_GROUP[c.id] !== 'prospecting' && !(METAL_KINDS as readonly string[]).includes(c.id)) continue
  asked++
  ok(gathered.has(c.id), `${r.at} asks for ${c.id}, which nothing in the Wilds pays any more`)
}
ok(asked >= 20, `only ${asked} prospecting inputs found across the recipes (the walk went blind?)`)
ok(recipes.some(r => r.in.some(c => c.id === 'blankstone')) && recipes.some(r => r.in.some(c => c.id === 'raw_mana_shard')), 'a recipe takes blankstone (stone) and one takes a raw mana shard (seep)')

// ── (2) each element recipe takes its own gem, and the gem reads as its canon name ──────────────────────────────
const GEM_OF = { water: 'water_crystal', earth: 'earth_crystal', mana: 'violet_crystal', storm: 'storm_crystal' } as const
const NAME_OF = { water: GEM.water, earth: GEM.earth, mana: GEM.violet, storm: GEM.storm } as const
for (const el of ELEMENTS) {
  const gems = INFUSION[el].in.filter(c => c.id.endsWith('_crystal')).map(c => c.id)
  ok(gems.length === 1 && gems[0] === GEM_OF[el], `${el} infusion takes ${gems} (want ${GEM_OF[el]})`)
  ok(OPEN_ITEMS[GEM_OF[el]]?.name === NAME_OF[el], `${GEM_OF[el]} reads '${OPEN_ITEMS[GEM_OF[el]]?.name}' (want ${NAME_OF[el]})`)
}
ok(CRYSTAL_NAME.stone === 'Stone' && OPEN_ITEMS.blankstone?.name === 'Blankstone', 'stone node / blankstone names')

// ── (3) icons: every prospecting item + every Stonery output has a drawn file ───────────────────────────────────
const PUB = join(__dirname, '../../../../../public')
const iconOk = (id: string) => { const d = OPEN_ITEMS[id]; return !!d?.icon && existsSync(join(PUB, d.icon)) }
const prospecting = Object.keys(OPEN_ITEMS).filter(id => ITEM_GROUP[id] === 'prospecting')
ok(prospecting.length >= 11, `prospecting items: ${prospecting.length}`)
for (const id of prospecting) ok(iconOk(id), `${id} (${OPEN_ITEMS[id]?.name}) has no icon file: icon='${OPEN_ITEMS[id]?.icon}'`)
for (const j of STONE_REFINE) ok(iconOk(j.out.id), `Stonery '${j.label}' makes ${j.out.id} with no icon`)
for (const id of ['stone_brick', 'crystal_pane', 'stucco']) ok(OPEN_ITEMS[id]?.icon === `/open/icons/${id.replace(/_/g, '-')}.svg`, `${id} icon path ${OPEN_ITEMS[id]?.icon}`)

console.log(`m185-recipes: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails.slice(0, 30)) console.log('  FAIL ' + f); process.exit(1) }
