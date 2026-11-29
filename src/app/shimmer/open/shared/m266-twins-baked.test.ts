// M266 bake (Alex 11-28 18:04, "done tuning the Twins"): with NO saved dials the Twins read his Twins paste, every value exactly
// (docs/looks/m266-2026-11-28/alex-twins-values.json, read from the file itself): the hold (fp-gun GUN_BAKED.twins), FIRE_INTERVAL
// (gunplay M265_RHYTHM.twins), STATS as fired (M265_STATS.twins), BUILD (gun-build BUILD_BAKED.twins), TWINS_PLACE (twins-place).
// Run: npx tsx src/app/shimmer/open/shared/m266-twins-baked.test.ts
import { readFileSync } from 'node:fs'
import { firedGun, RANGE_GUNS } from './gunplay'
import { BENCH_GUNS, BENCH_ONLY_GUNS, benchGun, loadStats } from './gun-bench'
import { bakedBuild, BUILD_DIALS } from './gun-build'
import { TWINS_PLACE_BAKED, TWIN_DIALS, cleanTwinsPlace } from './twins-place'
import { defaultsFor, rhythmDefaultsFor, GUN_TUNE_KEYS } from './fp-gun'
import { TWINS_GUN, TWINS_FIRED, twinsHeld } from './twins-sim'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const A = JSON.parse(readFileSync(new URL('../../../../../docs/looks/m266-2026-11-28/alex-twins-values.json', import.meta.url), 'utf8'))
ok(A.gun === 'twins', 'the file is the Twins paste')
// (1) the hold: all 23 hands keys
ok(GUN_TUNE_KEYS.length === 23 && GUN_TUNE_KEYS.every(k => defaultsFor('twins')[k] === A[k]), 'hold: every hands key = Alex\'s')
// (2) rhythm + stats: the bench with nobody's moves (rhythmDefaultsFor, then benchGun with no stats) shows exactly his numbers
const row = BENCH_GUNS.find(g => g.id === 'twins')!, shown = benchGun(rhythmDefaultsFor(row), loadStats().twins)
ok(row === TWINS_GUN && shown.fireCd === A.FIRE_INTERVAL, `fire interval ${shown.fireCd} = ${A.FIRE_INTERVAL}`)
for (const [k, v] of Object.entries(A.STATS as Record<string, number>)) ok((shown as unknown as Record<string, number>)[k] === v, `stats ${k} ${(shown as unknown as Record<string, number>)[k]} = Alex's ${v} (bench dial grey)`)
ok(JSON.stringify(firedGun(TWINS_GUN)) === JSON.stringify(TWINS_FIRED) && TWINS_FIRED.fireCd === A.FIRE_INTERVAL, 'the sim carries the Twins as fired')
ok(Math.abs(shown.projSpeed * shown.projLife - 8.5) < 1e-9, 'a faster round keeps the reach (8.5 m)')
// M269 alternate fire at the new interval: L R L R, consecutive shots one interval apart
{ const s = twinsHeld(TWINS_FIRED, 4, true); ok(s.slice(0, 4).map(x => x.hand).join() === 'left,right,left,right' && s.slice(1, 5).every((x, i) => Math.abs(x.t - s[i].t - A.FIRE_INTERVAL) < 0.01), `M269 at ${A.FIRE_INTERVAL} s: alternating, one interval apart`) }
// (3) build: every dial
ok(BUILD_DIALS.every(d => bakedBuild('twins')[d.k] === A.BUILD[d.k]) && Object.keys(A.BUILD).length === BUILD_DIALS.length, 'build: every dial = Alex\'s')
// (4) placement: hip + aim, both twins (dial grey = equal to baked)
ok((['left', 'right'] as const).every(s => TWIN_DIALS.every(d => TWINS_PLACE_BAKED[s][d.k] === A.TWINS_PLACE[s][d.k] && TWINS_PLACE_BAKED.aim[s][d.k] === A.TWINS_PLACE.aim[s][d.k])), 'TWINS_PLACE: left, right, aim.left, aim.right = Alex\'s')
ok(JSON.stringify(cleanTwinsPlace(null)) === JSON.stringify(TWINS_PLACE_BAKED), 'nothing saved = baked')
// (5) M152 LIVE (meaning MOVED, 725f8624 + Alex 11-29 "Turn them on"): no longer bench only; the range row IS the baked row
ok(!BENCH_ONLY_GUNS.has('twins') && RANGE_GUNS.find(g => g.id === 'twins') === TWINS_GUN && Math.abs(firedGun(RANGE_GUNS.find(g => g.id === 'twins')!).damage - 48.8) < 1e-9, 'the Twins are live: the range row = the baked row (48.8 a pellet as fired)')

console.log(`m266-twins-baked: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
