// BETA M285: the blade-grass patch's pure half. Run: npx tsx src/app/shimmer/open/ather/blade-grass.test.ts
import { BLADE_IDX, BLADE_POS, BLADE_TRIS, FADE1, LAY_R, MAX_BLADES, RELAY, SOIL, TRAIL_N, GOV_FPS, GOV_WARM, GOV_WINDOW, govern, grassDensity, grassMode, layBlades, newGov, pushTrail, soilFor, startDensity } from './blade-grass'
import { BIOME } from './wilds'
const PATCH = { x: -300, z: 250, r: 28 }   // s1's patch spot, now just a test point
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const flat = () => 2, all = () => SOIL.meadow
const buf = () => new Float32Array(MAX_BLADES * 8)

// the blade: 3 tris, 5 verts, every index a real vertex, tip at y=1
ok(BLADE_TRIS === 3 && BLADE_POS.length === 15 && BLADE_IDX.every(i => i >= 0 && i < 5), 'blade = 5 verts, 3 tris')
ok(Math.max(...[1, 4, 7, 10, 13].map(i => BLADE_POS[i])) === 1, 'blade tip at y 1')

// knobs
ok(grassMode('') === 'off' && grassMode('?grass=x') === 'off', 'PINNED (Alex 11-30): off for everyone by default')
ok(grassMode('?grass=blades') === 'blades' && grassMode('?grass=off') === 'off', '?grass=blades shows it, ?grass=off hides it')
ok(grassDensity('?grassd=0.5') === 0.5 && grassDensity('?grassd=7') === null && grassDensity('') === null, '?grassd= pins the listed steps only (else null = auto)')

// the mask's verdict
ok(BIOME.meadow === 2 && BIOME.woods === 3, 'soilFor hard-codes the meadow / woods biome ids')
ok(soilFor(BIOME.meadow, 'meadows', false, false) === SOIL.meadow && soilFor(BIOME.woods, 'thicket', false, false) === SOIL.woods, 'meadow + woods ground grows, tinted by its soil')
ok([BIOME.water, BIOME.shore, BIOME.rock].every(b => soilFor(b, 'meadows', false, false) === SOIL.none), 'water, shore/sand, rock: bare')
ok(soilFor(BIOME.meadow, 'arid', false, false) === SOIL.none && soilFor(BIOME.meadow, 'caverns', false, false) === SOIL.none, 'the Scald + the caverns: bare')
ok(soilFor(BIOME.meadow, 'meadows', true, false) === SOIL.none, 'under water (a painted pond, the lake): bare')
ok(soilFor(BIOME.meadow, 'springs', false, true) === SOIL.none, 'a path / settlement / building: bare')

// the auto step-down
ok(startDensity('high') === 1 && startDensity('low') === 0.5 && startDensity('off') === 0.5, 'a low quality pick starts at half density')
const run = (fps: number, secs: number, g = newGov(1, 0), t0 = 0) => { let t = t0, d = g.d; const dt = 1 / fps; while (t < t0 + secs) { t += dt; d = govern(g, dt, t) } return { g, d, t } }
ok(run(60, 60).d === 1, '60 fps for a minute: full density')
ok(run(20, GOV_WARM - 0.5).d === 1, `nothing judged in the first ${GOV_WARM} s (streaming hitches)`)
const s1 = run(20, GOV_WARM + GOV_WINDOW + 0.5)
ok(s1.d === 0.5 && s1.g.steps === 1, `sustained ${20} fps (< ${GOV_FPS}): density halves (${s1.d})`)
const s2 = run(20, GOV_WARM + GOV_WINDOW + 0.5, s1.g, s1.t)
ok(s2.d === 0, `still low after the step: off (${s2.d})`)
ok(run(60, 120, s2.g, s2.t).d === 0, 'never steps back up in a session')
const hid = newGov(1, 0); let hd = 1; for (let t = 0; t < 30; t += 1) hd = govern(hid, 1, t)
ok(hd === 1, 'stalls / hidden-tab frames (dt > GOV_MAX_DT) are not counted')
ok(run(45, 60).d === 1, '45 fps holds (above the floor)')
ok(layBlades(0, 0, 0, flat, all, buf()) === 0, 'density 0 = off: nothing laid')

// the lay
const a = buf(), n = layBlades(PATCH.x, PATCH.z, 1, flat, all, a)
const area = Math.PI * LAY_R * LAY_R
ok(n > area * 22 * 0.85 && n < area * 22 * 1.15, `density 1 lays ~22/m2 in the disc (${n}, ${(n / area).toFixed(1)}/m2)`)
ok(n * BLADE_TRIS < 60000, `default patch costs ${n * BLADE_TRIS} tris (< 60k, Wilds budget headroom ~160k)`)
const b = buf(); ok(layBlades(PATCH.x, PATCH.z, 1, flat, all, b) === n && a.subarray(0, n * 8).every((v, i) => v === b[i]), 'same place, same blades')
let far = 0; for (let i = 0; i < n; i++) far = Math.max(far, Math.hypot(a[i * 8] - PATCH.x, a[i * 8 + 2] - PATCH.z))
ok(far <= LAY_R, `nothing past LAY_R (${far.toFixed(2)})`)
ok(LAY_R >= FADE1 + RELAY, 'the laid disc outlasts the fade by a relay (a blade is sunk before it is dropped)')
const q = layBlades(PATCH.x, PATCH.z, 0.25, flat, all, buf())
ok(q < n * 0.32 && q > n * 0.18, `density 0.25 lays a quarter (${q})`)
// s2: anywhere (no fixed patch): far from s1's spot the same count stands
const farN = layBlades(4321, -1234, 1, flat, all, buf())
ok(Math.abs(farN - n) < n * 0.06, `wilds-wide: a far spot lays as many (${farN} vs ${n})`)
// each blade carries its soil (the shader's tint + fade-to colour)
const mix2 = buf(), mn = layBlades(0, 0, 1, flat, (x) => x < 0 ? SOIL.woods : SOIL.meadow, mix2)
let soilOk = true; for (let i = 0; i < mn; i++) if (mix2[i * 8 + 7] !== (mix2[i * 8] < 0 ? SOIL.woods : SOIL.meadow)) soilOk = false
ok(mn > 0 && soilOk, 'each blade carries the soil under it (woods west, meadow east)')
// grows / ground refuse
const bare = buf(), bn = layBlades(PATCH.x, PATCH.z, 1, flat, (x) => x < PATCH.x ? SOIL.meadow : SOIL.none, bare)
let bareOk = true; for (let i = 0; i < bn; i++) if (bare[i * 8] >= PATCH.x) bareOk = false
ok(bn < n * 0.55 && bareOk, 'soil 0 cells stay bare (none east of the line)')
ok(layBlades(PATCH.x, PATCH.z, 1, () => NaN, all, buf()) === 0, 'no ground, no blades')
// the cap
ok(layBlades(PATCH.x, PATCH.z, 2, flat, all, buf(), 100) === 100, 'max caps the lay')
// heights + widths sane
let hOk = true; for (let i = 0; i < n; i++) { const h = a[i * 8 + 4], w = a[i * 8 + 5]; if (!(h >= 0.32 && h <= 0.62 && w > 0.05 && w < 0.1)) hOk = false }
ok(hOk, 'blade heights 0.32-0.62 m, widths 6-9.5 cm')
// the trail ring buffer wraps
const t = new Float32Array(TRAIL_N * 3); let h = 0; for (let i = 0; i < TRAIL_N + 2; i++) h = pushTrail(t, h, i, -i, i * 0.1)
ok(h === 2 && t[0] === TRAIL_N && t[3] === TRAIL_N + 1 && t[6] === 2, 'trail overwrites the oldest footfall')

console.log(fails ? `${fails} FAIL` : 'blade-grass: all pass')
process.exit(fails ? 1 : 0)
