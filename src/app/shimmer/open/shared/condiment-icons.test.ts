// M304 gem-icons + sauce-infusion-icons: the four gems (old *_crystal save ids) and every condiment carry their OWN drawn icon,
// a real file on disk, never a borrowed gem/shard icon. Run: npx tsx src/app/shimmer/open/shared/condiment-icons.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { itemDef } from './inventory'
import { INFUSION, ELEMENTS, SHARD_SALT, SPICE_MIXES } from '../ather/infusions'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const file = (icon: string) => `public${icon}`

const GEMS: Record<string, string> = { water_crystal: 'Aqual', earth_crystal: 'Dinloid', violet_crystal: 'Fuli', storm_crystal: 'Rhyloid' }
for (const [id, name] of Object.entries(GEMS)) {
  const d = itemDef(id)
  ok(d?.name === name, `${id} is the gem ${name}`)
  ok(!!d?.icon && existsSync(file(d.icon)), `${id} icon file exists (${d?.icon})`)
  ok(!!d?.icon && readFileSync(file(d.icon), 'utf8').includes(`${name} (the `), `${id} icon is the redrawn ${name}, not the retired crystal`)
}
const gemIcons = new Set(Object.keys(GEMS).map(id => itemDef(id)?.icon))
const condiments = [...ELEMENTS.map(el => INFUSION[el].id), SHARD_SALT, ...SPICE_MIXES.map(m => m.id)]
ok(condiments.includes('golden_tonic') && condiments.includes('shard_salt') && condiments.length === 6, `six condiments: ${condiments}`)
for (const id of condiments) {
  const icon = itemDef(id)?.icon ?? ''
  ok(icon === `/open/icons/${id.replace(/_/g, '-')}.svg`, `${id} wears its own icon (${icon})`)
  ok(existsSync(file(icon)), `${id} icon file exists`)
  ok(!gemIcons.has(icon) && icon !== '/open/icons/raw-mana-shard.svg', `${id} no longer borrows a gem/shard icon`)
}
console.log(`${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('FAIL', f)
process.exit(fails.length ? 1 : 0)
