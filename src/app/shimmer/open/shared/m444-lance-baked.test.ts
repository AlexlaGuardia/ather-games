// M444 bake (Alex 12-05, his Lance paste off the gun bench): with NO saved dials the Lance reads docs/tuning/lance-2026-12-05.json,
// every value exactly (read from the file itself): the hold (fp-gun GUN_BAKED.lance, all 23 hands keys), FIRE_INTERVAL
// (gunplay M265_RHYTHM.lance), STATS as fired (M265_STATS.lance through the M369 bolt action: clip 1), BUILD (gun-build BUILD_BAKED.lance).
// Run: npx tsx src/app/shimmer/open/shared/m444-lance-baked.test.ts
import { readFileSync } from 'node:fs'
import { firedGun, RANGE_GUNS, M369_BOLT } from './gunplay'
import { BENCH_GUNS, benchGun, loadStats } from './gun-bench'
import { bakedBuild, BUILD_DIALS } from './gun-build'
import { defaultsFor, rhythmDefaultsFor, GUN_TUNE_KEYS } from './fp-gun'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9
const A = JSON.parse(readFileSync(new URL('../../../../../docs/tuning/lance-2026-12-05.json', import.meta.url), 'utf8'))
ok(A.gun === 'lance', 'the file is the Lance paste')
// (1) the hold: all 23 hands keys, each one by name
ok(GUN_TUNE_KEYS.length === 23, 'the hold has 23 hands keys')
for (const k of GUN_TUNE_KEYS) ok(defaultsFor('lance')[k] === A[k], `hold ${k} ${defaultsFor('lance')[k]} = Alex's ${A[k]}`)
// (2) rhythm + stats: the bench with nobody's moves shows exactly his numbers, and the gun in hand fires them
const row = BENCH_GUNS.find(g => g.id === 'lance')!, shown = benchGun(rhythmDefaultsFor(row), loadStats().lance)
const fired = firedGun(RANGE_GUNS.find(g => g.id === 'lance')!)
ok(row.burst === 1 && near(shown.fireCd, A.FIRE_INTERVAL), `bench fire interval ${shown.fireCd} = ${A.FIRE_INTERVAL}`)
ok(fired.burst === 1 && near(fired.fireCd, A.FIRE_INTERVAL), `fired fire interval ${fired.fireCd} = ${A.FIRE_INTERVAL}`)
for (const [k, v] of Object.entries(A.STATS as Record<string, number>)) {
  ok(near((shown as unknown as Record<string, number>)[k], v), `bench ${k} ${(shown as unknown as Record<string, number>)[k]} = Alex's ${v}`)
  ok(near((fired as unknown as Record<string, number>)[k], v), `fired ${k} ${(fired as unknown as Record<string, number>)[k]} = Alex's ${v}`)
}
// the M369 bolt action still holds: one round, so every shot is followed by the (now 1.3 s) reload; the bolt keeps its mana share
ok(fired.clip === 1 && M369_BOLT.lance.clip === 1 && M369_BOLT.lance.was === 6, 'M369: bolt action, clip 1 (bench clip 6 kept as was)')
ok(near(fired.projSpeed * fired.projLife, 129.6), 'a faster round keeps the reach (129.6 m)')
// (3) build: every dial (already his, verified not touched)
ok(Object.keys(A.BUILD).length === BUILD_DIALS.length && BUILD_DIALS.every(d => bakedBuild('lance')[d.k] === A.BUILD[d.k]), 'build: every dial = Alex\'s')

console.log(`m444-lance-baked: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
