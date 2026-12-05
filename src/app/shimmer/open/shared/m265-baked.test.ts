// M265 (Alex 11-28, "im done with the gun bench ... get the new values for each of the guns except the twins"): with NO saved dials,
// every gun reads Alex's bench values (docs/looks/m265-2026-11-28/alex-bench-values.json, read from the file itself):
//   open:gun-stats.v1 -> the gun as fired (gunplay firedGun = what the bench shows with no moves) ; open:gun-build.v1 -> BUILD_BAKED
//   open:gun-tune.v2's rhythm (FIRE_INTERVAL / BURST_*) -> the fired gun's fireCd / burstGap. (The hold keys: fp-gun.test.)
// Run: npx tsx src/app/shimmer/open/shared/m265-baked.test.ts
import { readFileSync } from 'node:fs'
import { firedGun, RANGE_GUNS, M369_BOLT } from './gunplay'
import { BENCH_GUNS, BENCH_ONLY_GUNS, benchGun } from './gun-bench'
import { BUILD_BAKED, BUILD_ZERO, bakedBuild, builtModel, BENCH_KITS, type BenchKitId } from './gun-build'
import { TWINS_GUN } from './twins-sim'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9
const J = JSON.parse(readFileSync(new URL('../../../../../docs/looks/m265-2026-11-28/alex-bench-values.json', import.meta.url), 'utf8')) as Record<string, Record<string, Record<string, number>>>
const stats = J['open:gun-stats.v1'], tune = J['open:gun-tune.v2'], builds = J['open:gun-build.v1']
const M444_LANCE = JSON.parse(readFileSync(new URL('../../../../../docs/tuning/lance-2026-12-05.json', import.meta.url), 'utf8')) as { STATS: Record<string, number> }   // M444 supersedes the Lance's rhythm + stats
const gun = (id: string) => firedGun(BENCH_GUNS.find(g => g.id === id)!)

// (1) stats: every key Alex set, as the bench shows the gun with nobody's moves (benchGun(fired, {}) is the same object)
for (const [id, s] of Object.entries(stats)) {
  const g = gun(id)
  ok(benchGun(g, {}) === g, `${id}: the bench with no moves = the gun as fired`)
  for (const [k, v] of Object.entries(s)) {
    if (id === 'lance' && k in M444_LANCE.STATS) continue   // M444 (Alex 12-05): the Lance's stats are his 12-05 paste now (m444-lance-baked.test)
    // M369 (Alex 12-02): a bolt-action gun's clip is its bolt's (1), and the bench clip it had is kept as `was` (its reload's mana share)
    if (k === 'clip' && M369_BOLT[id]) { ok(g.clip === M369_BOLT[id].clip && M369_BOLT[id].was === v, `${id}: bolt action clip ${g.clip} (bench ${v} kept as was)`); continue }
    ok(near((g as unknown as Record<string, number>)[k], v), `${id}: ${k} ${(g as unknown as Record<string, number>)[k]} = Alex's ${v}`)
  }
}
// a faster round keeps the gun's reach (the bench's rule): reach as fired = the row's reach before M265 (speed x life)
ok(near(gun('lance').projSpeed * gun('lance').projLife, 129.6) && near(gun('backbone').projSpeed * gun('backbone').projLife, 92), 'reach kept (Lance 129.6 m, Backbone 92 m)')
// (2) rhythm: each gun's FIRE_INTERVAL / BURST_GAP + BURST_DELAY
for (const [id, t] of Object.entries(tune)) {
  const g = gun(id)
  if (t.FIRE_INTERVAL !== undefined && id !== 'lance') ok(g.burst === 1 && near(g.fireCd, t.FIRE_INTERVAL), `${id}: fire interval ${g.fireCd} = ${t.FIRE_INTERVAL}`)
  if (t.BURST_GAP !== undefined) ok(g.burst > 1 && near(g.burstGap, t.BURST_GAP) && near(g.fireCd, t.BURST_DELAY), `${id}: burst ${g.burstGap} / ${g.fireCd} = ${t.BURST_GAP} / ${t.BURST_DELAY}`)
}
// only the keys he set move: the Spitter / Roar keep their row's rhythm and damage; the Roar's stats are all its row's
for (const id of ['spitter', 'roar']) { const row = BENCH_GUNS.find(g => g.id === id)!; ok(gun(id) === row || near(gun(id).fireCd, row.fireCd), `${id}: no rhythm baked (row fire rate)`) }
ok(gun('roar').clip === 6 && gun('roar').pellets === 8 && gun('roar').damage === 12, 'Roar: no stats set, its row stands (6 clip, 8 x 12)')
ok(gun('spitter').damage === 16 && gun('spitter').clip === 24, 'Spitter: damage / clip untouched (16, 24)')
// (3) builds: the bench starts each gun on Alex's dials (M266 bake: the Twins' build is his Twins paste, m266-twins-baked.test)
for (const [id, b] of Object.entries(builds)) {
  ok(Object.entries(b).every(([k, v]) => bakedBuild(id as BenchKitId)[k as keyof typeof BUILD_ZERO] === v), `${id}: every build dial baked`)
  ok(builtModel(id as BenchKitId, BENCH_KITS[id as BenchKitId].own, bakedBuild(id as BenchKitId)) !== builtModel(id as BenchKitId, BENCH_KITS[id as BenchKitId].own, BUILD_ZERO), `${id}: the baked build moves the model`)
}
ok(!builds.twins && JSON.stringify(bakedBuild('twins')) !== JSON.stringify(BUILD_ZERO), 'the M265 file holds no Twins build (M266 bake: theirs is baked from the Twins paste)')
// (4) the Twins not in the M265 file (M266 bake moved this: they are baked from alex-twins-values.json), the Grinder still bench only
ok(!stats.twins && !tune.twins && !builds.twins && TWINS_GUN.id === 'twins', 'the Twins: nothing from the M265 file (M266 bake: m266-twins-baked.test)')
ok(BENCH_ONLY_GUNS.has('grinder') && !RANGE_GUNS.some(g => g.id === 'grinder'), 'the Grinder stays bench only (no player holds it)')

console.log(`m265-baked: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
