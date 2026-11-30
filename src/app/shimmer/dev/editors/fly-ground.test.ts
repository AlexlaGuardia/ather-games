// M319: the Fly view's ground reading (pure). Run: npx tsx src/app/shimmer/dev/editors/fly-ground.test.ts
import { slopeShade, groundLines, FLAT_SHADE, GRID_M, CONTOUR_M, LINE_LIFT } from './fly-ground'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const unit = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l] as const }

// ── slopeShade: the sun is north-west (-x, -z) and low ──
const flat = slopeShade(0, 1, 0)
ok(Math.abs(flat - FLAT_SHADE) < 1e-9 && flat > 0.85 && flat < 0.95, `flat ground = ${flat.toFixed(3)} (FLAT_SHADE)`)
const toSun = slopeShade(...unit(-0.5, 0.7, -0.5)), away = slopeShade(...unit(0.5, 0.7, 0.5))
ok(toSun > flat * 1.1, `a slope facing the sun is brighter than flat (${toSun.toFixed(3)} > ${flat.toFixed(3)})`)
ok(away < flat * 0.75, `a slope facing away is clearly darker (${away.toFixed(3)} < 0.75 x flat)`)
ok(toSun / away > 1.8, `sun face vs shade face ratio ${(toSun / away).toFixed(2)} > 1.8 (the slope READS)`)
ok(slopeShade(...unit(1, 0.01, 1)) > 0.3, `a cliff in shade is never black (${slopeShade(...unit(1, 0.01, 1)).toFixed(3)})`)
ok(toSun <= 1.25, `the lit face does not blow out (${toSun.toFixed(3)} <= 1.25)`)

// ── groundLines on a drawn grid: 8 m spacing (FLY_STRIDE 2 x 4 m cells), a ramp rising along +x ──
const cols = 17, rows = 9, step = 8, waterY = 2
const P = new Float32Array(cols * rows * 3)
const rise = 1.25   // m per m along x: 0..160 m over 128 m
for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const v = j * cols + i; P[v * 3] = i * step; P[v * 3 + 1] = waterY + i * step * rise; P[v * 3 + 2] = j * step }
const L = groundLines(P, cols, rows, waterY)
// contours: levels 10..160 (0 sits on the corner row: only levels strictly crossed). Each level crosses each of rows-1 quad rows once.
const segs = (a: Float32Array) => a.length / 6
const allLevels = segs(L.contour) + segs(L.major)
const crossed = new Set<number>()
for (const a of [L.contour, L.major]) for (let s = 0; s < a.length; s += 3) crossed.add(Math.round(a[s + 1] - waterY - LINE_LIFT))
ok([...crossed].every(h => h % CONTOUR_M === 0), `every contour sits on a ${CONTOUR_M} m level above the water (${[...crossed].sort((a, b) => a - b).join(',')})`)
ok(crossed.has(50) && crossed.has(100) && segs(L.major) > 0, `major contours at 50 / 100 / 150 m (${segs(L.major)} segs)`)
// a contour line of constant height runs along z here (the ramp rises along x): every segment's two ends share x
let straight = true
for (const a of [L.contour, L.major]) for (let s = 0; s < a.length; s += 6) if (Math.abs(a[s] - a[s + 3]) > 1e-3 || Math.abs(a[s + 1] - a[s + 4]) > 1e-3) straight = false
ok(straight && allLevels > 0, `contours follow the level (${allLevels} segments, each level along z)`)
// grid: lines at x, z = 0, 32, 64, ... ; the tile is 128 x 64 m: 5 x-lines x 8 quads + 3 z-lines x 16 quads
ok(segs(L.grid) === 5 * (rows - 1) + 3 * (cols - 1), `grid every ${GRID_M} m: ${segs(L.grid)} segments (want ${5 * (rows - 1) + 3 * (cols - 1)})`)
let draped = true
for (let s = 0; s < L.grid.length; s += 3) if (Math.abs(L.grid[s + 1] - (waterY + L.grid[s] * rise + LINE_LIFT)) > 1e-3) draped = false
ok(draped, 'the grid is draped on the ground (each point = the ground height + the lift)')
// holes (void) draw nothing; flat ground draws no contours; below the sea draws no contours
const none = groundLines(P, cols, rows, waterY, () => true)
ok(none.grid.length === 0 && none.contour.length === 0 && none.major.length === 0, 'void quads draw no lines')
const F = new Float32Array(P); for (let v = 0; v < cols * rows; v++) F[v * 3 + 1] = waterY + 23
ok(groundLines(F, cols, rows, waterY).contour.length === 0, 'flat ground: no contours')
const S = new Float32Array(P); for (let v = 0; v < cols * rows; v++) S[v * 3 + 1] = waterY - 40 + (v % cols) * 2
ok(groundLines(S, cols, rows, waterY).contour.length + groundLines(S, cols, rows, waterY).major.length === 0, 'under the sea: no contours')
// a saddle (two highs on one diagonal, two lows on the other) gives two segments for its level
const Q = new Float32Array([0, 19, 0, 8, 1, 0, 0, 1, 8, 8, 19, 8])
ok(segs(groundLines(Q, 2, 2, 0).contour) === 2, 'a saddle quad: two segments at 10 m')

console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
