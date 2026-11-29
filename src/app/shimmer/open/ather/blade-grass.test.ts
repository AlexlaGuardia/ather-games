// BETA M285: the blade-grass patch's pure half. Run: npx tsx src/app/shimmer/open/ather/blade-grass.test.ts
import { BLADE_IDX, BLADE_POS, BLADE_TRIS, FADE1, LAY_R, MAX_BLADES, PATCH, RELAY, TRAIL_N, grassDensity, grassMode, layBlades, patchWeight, pushTrail } from './blade-grass'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const flat = () => 2, all = () => true
const buf = () => new Float32Array(MAX_BLADES * 8)

// the blade: 3 tris, 5 verts, every index a real vertex, tip at y=1
ok(BLADE_TRIS === 3 && BLADE_POS.length === 15 && BLADE_IDX.every(i => i >= 0 && i < 5), 'blade = 5 verts, 3 tris')
ok(Math.max(...[1, 4, 7, 10, 13].map(i => BLADE_POS[i])) === 1, 'blade tip at y 1')

// knobs
ok(grassMode('', true) === 'blades' && grassMode('', false) === 'off', 'owner sees it by default, nobody else')
ok(grassMode('?grass=blades', false) === 'blades' && grassMode('?grass=off', true) === 'off', '?grass=blades / ?grass=off override')
ok(grassDensity('?grassd=0.5') === 0.5 && grassDensity('?grassd=7') === 1 && grassDensity('') === 1, '?grassd= takes the listed steps only')

// the patch weight
ok(patchWeight(PATCH.x, PATCH.z) === 1 && patchWeight(PATCH.x + PATCH.r + 1, PATCH.z) === 0, 'patch: 1 at the centre, 0 outside')
const mid = patchWeight(PATCH.x + PATCH.r - PATCH.edge / 2, PATCH.z)
ok(mid > 0.4 && mid < 0.6, `patch edge is soft (${mid.toFixed(2)} halfway)`)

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
ok(layBlades(PATCH.x + PATCH.r + LAY_R + 5, PATCH.z, 1, flat, all, buf()) === 0, 'outside the patch: nothing')
// at the patch rim only the inside half grows, and blades carry the patch weight
const r = buf(), rn = layBlades(PATCH.x + PATCH.r, PATCH.z, 1, flat, all, r)
let inside = true, wOk = true; for (let i = 0; i < rn; i++) { const d = Math.hypot(r[i * 8] - PATCH.x, r[i * 8 + 2] - PATCH.z); if (d >= PATCH.r) inside = false; if (r[i * 8 + 7] <= 0 || r[i * 8 + 7] > 1) wOk = false }
let soft = 0; for (let i = 0; i < rn; i++) if (r[i * 8 + 7] < 0.5) soft++
ok(soft > rn * 0.2, `rim blades carry the soft patch weight (${soft} under 0.5)`)
ok(rn > 0 && rn < n * 0.6 && inside && wOk, `on the rim: only inside the patch, weights in (0,1] (${rn})`)
// grows / ground refuse
ok(layBlades(PATCH.x, PATCH.z, 1, flat, (x) => x < PATCH.x, buf()) < n * 0.55, 'grows=false cells stay bare')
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
