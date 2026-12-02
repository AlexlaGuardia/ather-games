// BETA M365 A: Fly's near/far stride pick (pure). Run: npx tsx src/app/shimmer/dev/editors/fly-detail.test.ts
import { flyStride, tileDist, strideGrid, FLY_STRIDE, FLY_NEAR_M, FLY_NEAR_OUT_M } from './fly-detail'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// a Wilds tile: 1 km square centred at (0, 0)
const T = { ox: 0, oz: 0, sizeX: 1000, sizeZ: 1000 }
ok(tileDist(T, 0, 0) === 0 && tileDist(T, 499, -499) === 0, 'inside the tile: distance 0')
ok(tileDist(T, 600, 0) === 100 && tileDist(T, 0, -650) === 150, 'off one side: the gap to that edge')
ok(Math.abs(tileDist(T, 800, 900) - Math.hypot(300, 400)) < 1e-9, 'off a corner: the straight line to the corner')

ok(FLY_STRIDE === 2, 'far tiles keep stride 2')
ok(flyStride(T, 0, 0, 20) === 1, 'the tile under a low camera: full detail (stride 1)')
ok(flyStride(T, 500 + FLY_NEAR_M - 1, 0, 0) === 1, `a neighbour whose edge is just inside ${FLY_NEAR_M} m: stride 1`)
ok(flyStride(T, 500 + FLY_NEAR_M + 1, 0, 0) === FLY_STRIDE, `a neighbour just past ${FLY_NEAR_M} m: stride 2`)
ok(flyStride(T, 1500, 0, 20) === FLY_STRIDE, 'a tile 1 km off: stride 2')
// height counts: a camera high over the tile is far from its ground
ok(flyStride(T, 0, 0, FLY_NEAR_M + 50) === FLY_STRIDE, 'high over the tile (350 m up): stride 2')
ok(flyStride(T, 0, 0, 200) === 1, '200 m up over the tile: stride 1')
ok(flyStride(T, 0, 0, NaN) === 1, 'no ground under the camera (NaN height): treated as on the ground')
// hysteresis: once near, it stays near until FLY_NEAR_OUT_M
const mid = 500 + (FLY_NEAR_M + FLY_NEAR_OUT_M) / 2
ok(flyStride(T, mid, 0, 0, 1) === 1 && flyStride(T, mid, 0, 0, 2) === FLY_STRIDE, `between ${FLY_NEAR_M} and ${FLY_NEAR_OUT_M} m: keeps the stride it has`)
ok(flyStride(T, 500 + FLY_NEAR_OUT_M + 1, 0, 0, 1) === FLY_STRIDE, `past ${FLY_NEAR_OUT_M} m a near tile goes back to stride 2`)
// a full tile (Glade / Green / Dash) is always stride 1; the A/B hook turns near detail off
ok(flyStride({ ...T, full: true }, 5000, 0, 900) === 1, 'a full tile: stride 1 anywhere')
ok(flyStride(T, 0, 0, 10, 1, false) === FLY_STRIDE, 'near detail off: stride 2 even under the camera')
// the drawn grid: a Wilds tile (251 vertices a side, 4 m) is 251^2 at stride 1 and 126^2 at stride 2
const g1 = strideGrid(251, 251, 1), g2 = strideGrid(251, 251, 2), n2 = strideGrid(201, 201, 2)
ok(g1.cols === 251 && g1.rows === 251, `stride 1: every vertex (${g1.cols}x${g1.rows})`)
ok(g2.cols === 126 && g2.rows === 126 && (g2.cols - 1) * 2 === 250, `stride 2: 126x126, the last column on the edge vertex`)
ok(n2.cols === 101, 'Nyx (201 a side) at stride 2: 101')

console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
