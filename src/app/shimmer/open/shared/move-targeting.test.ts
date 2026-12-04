// Run: npx tsx src/app/shimmer/open/shared/move-targeting.test.ts
// BETA M426: the Move Workbench's top section. TARGETING (location / projectile / self) + DURATION saved on a move entry, read back
// from the game's own data when unsaved (cast.ts archetype / castRange / areaSecs), the bench preview schedule each targeting plays,
// and the game's half: benchCastSpec swaps cast.ts areaSecs for the saved duration on a placed keeper move saved as a LOCATION only.
import { AREA_SECS, MOVE_TARGETING, areaSecsOf, atFor, benchCastSpec, cleanEntry, codeAreaSecs, copySettings, defaultEntry, isPlacedKeeper, previewSchedule, projectileTravel, targetingFor, type MoveFxEntry } from './move-fx'
import { castForMove } from '../../play3d/cast'
import { FX_PRESETS } from './fx-pool-core'
import { runCast } from '../ather/combat-casts'

let pass = 0
const fails: string[] = []
const ok = (c: unknown, m: string) => { if (c) pass++; else fails.push(m) }

// the move's own targeting, from cast.ts
ok(targetingFor('keeper:firewall') === 'location' && isPlacedKeeper('keeper:firewall'), 'Firewall (status, castRange 7) = location, placed')
ok(targetingFor('keeper:ice-dart') === 'projectile' && !isPlacedKeeper('keeper:ice-dart'), 'Ice Dart (projectile) = projectile')
ok(targetingFor('keeper:static-burst') === 'self' && !isPlacedKeeper('keeper:static-burst'), 'Static Burst (surge) = self')
ok(targetingFor('keeper:stonewall') === 'location', 'Stonewall (terrain) = location')
ok(targetingFor('spirit:x', 'solid') === 'projectile' && targetingFor('spirit:x', 'flow') === 'self', 'spirit: a target state travels, the rest on her')
ok(codeAreaSecs('keeper:firewall') === castForMove('firewall').areaSecs, 'Firewall code duration = cast.ts areaSecs (6)')
ok(codeAreaSecs('keeper:static-burst') === castForMove('static-burst').surgeSecs, 'a surge self cast shows its surgeSecs')

// cleaning: targeting sets `at`, the duration is bounded
const fresh = defaultEntry('keeper:firewall', 'status')
ok(fresh.targeting === undefined && fresh.areaSecs === undefined, 'an unsaved move carries no targeting / duration (the game plays its own)')
ok(areaSecsOf('keeper:firewall', fresh) === 6, 'unsaved duration reads the code')
const c1 = cleanEntry({ ...fresh, targeting: 'self', at: 'target', areaSecs: 9.3 })
ok(c1.targeting === 'self' && c1.at === 'hand' && c1.areaSecs === 9.5, 'self -> at hand; 9.3 s -> 9.5 (half seconds)')
ok(cleanEntry({ targeting: 'location' }).at === 'target' && atFor('projectile') === 'target', 'location / projectile play at the target')
ok(cleanEntry({ targeting: 'beam', areaSecs: 'x' }).targeting === undefined && cleanEntry({ areaSecs: 'x' }).areaSecs === undefined, 'bad targeting / duration dropped')
ok(cleanEntry({ areaSecs: 999 }).areaSecs === AREA_SECS.max && cleanEntry({ areaSecs: -1 }).areaSecs === AREA_SECS.min, 'duration clamped')
ok(MOVE_TARGETING.join() === 'location,projectile,self', 'three targetings')
const cp = copySettings(cleanEntry({ targeting: 'location', areaSecs: 4 }), fresh)
ok(cp.targeting === 'location' && cp.areaSecs === 4, 'copy settings carries targeting + duration')

// the preview: each targeting spawns somewhere else / travels
const loc = previewSchedule('location', 6, 0.9), self = previewSchedule('self', 6, 0.9), proj = previewSchedule('projectile', 1.5, 0.9)
ok(loc.length > 5 && loc.every(e => e.at === 'ground') && loc[loc.length - 1].t > 5, 'location re-fires on the ground for its whole duration')
ok(self.every(e => e.at === 'caster') && self.length === loc.length, 'self re-fires on the caster')
ok(proj.every(e => e.at === 'path') && proj[0].k === 0 && proj[proj.length - 1].k === 1 && proj[proj.length - 1].t === projectileTravel(1.5), 'projectile travels hand -> target, the full burst on arrival')
ok(proj.slice(1).every((e, i) => e.k > proj[i].k && e.t > proj[i].t), 'projectile path moves forward in time')
ok(previewSchedule('location', 30, 0.05).length <= 60 && previewSchedule('projectile', 4, 1).length <= 60, 'emit cap')
ok(previewSchedule('location', 2, 0.9).length < previewSchedule('location', 6, 0.9).length, 'a longer duration = a longer effect')

// the game's half
ok(!!FX_PRESETS.flame && FX_PRESETS.flame.id === 'flame', 'a flame family exists')
const table = (e: Partial<MoveFxEntry> | null) => (k: string) => k === 'keeper:firewall' && e ? cleanEntry(e) : null
const fw = castForMove('firewall')
ok(benchCastSpec(fw, table({ targeting: 'location', areaSecs: 10 })).areaSecs === 10, 'Firewall saved location 10 s -> the game holds 10 s')
ok(benchCastSpec(fw, table({ targeting: 'self', areaSecs: 10 })).areaSecs === fw.areaSecs, 'saved as self: the game keeps the code duration')
ok(benchCastSpec(fw, table({ targeting: 'location' })).areaSecs === fw.areaSecs, 'location with no duration: the code')
ok(benchCastSpec(fw, table(null)) === fw, 'unsaved: spec untouched')
const dart = castForMove('ice-dart')
ok(benchCastSpec(dart, () => cleanEntry({ targeting: 'location', areaSecs: 10 })).areaSecs === dart.areaSecs, 'a projectile move saved as location: the game does not place it, untouched')
// end to end in the open world's combat sim: a placed field lasts the saved seconds
const grove = Object.entries({ g: castForMove('healing-grove') }).map(([, s]) => s)[0]
if (grove.archetype === 'field') {
  const c = { clock: 0, nextId: 1, keeper: { hp: 10, maxHp: 10 }, hollows: [], events: [], fields: [] } as unknown as Parameters<typeof runCast>[0]
  const T = { heightAt: () => 0, walkable: () => true } as unknown as Parameters<typeof runCast>[1]
  runCast(c, T, { x: 0, y: 1.7, z: 0 }, { x: 0, y: -0.2, z: 1 }, benchCastSpec(grove, k => k === 'keeper:healing-grove' ? cleanEntry({ targeting: 'location', areaSecs: 3 }) : null))
  const f = (c as unknown as { fields: { until: number }[] }).fields
  ok(f.length === 1 && f[0].until === 3, `combat field lasts the saved 3 s (got ${f[0]?.until})`)
} else ok(true, 'no grove field to run (skipped)')

console.log(fails.length ? `❌ ${pass} passed, ${fails.length} FAILED` : `✅ ${pass} passed`)
for (const f of fails) console.log(`   · ${f}`)
process.exit(fails.length ? 1 : 0)
