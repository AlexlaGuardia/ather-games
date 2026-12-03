// M408: Fly's Wilds-shaped view of a builder tile (what the game's water pieces draw). Run: npx tsx src/app/shimmer/dev/editors/fly-wilds.test.ts
import { flyWilds, sampler, type FlyWildsTile } from './fly-wilds'
import { paintWater, ponds } from '../../open/ather/wilds-edits'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// a 65x65-vertex tile, 4 m cells, flat at 30 m (well above the sea at 0): a hill top
const N = 65, CELL = 4, S = (N - 1) * CELL
const t: FlyWildsTile = { name: 't', ox: 0, oz: 0, nx: N, nz: N, cell: CELL, sizeX: S, sizeZ: S, waterY: 0, h: new Float32Array(N * N).fill(30) }
// carve a hollow 3 m deep, radius ~20 m, at the centre (the draft's deltas, dm)
const E: Record<string, number> = {}
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = -S / 2 + i * CELL, z = -S / 2 + j * CELL; if (Math.hypot(x, z) < 20) E[j * N + i] = -30 }
// an ELEVATED pond: level 29.5 m (above the sea, below the rim at 30), painted over the hollow with the editor's own brush
const LV = 29.5, tiles = [{ name: 't', ox: 0, oz: 0, nx: N, nz: N, cell: CELL, sizeX: S, sizeZ: S }]
const water = paintWater(tiles, 0, 0, 30, LV).t
ok(!!water && Object.keys(water).length > 0, `the brush painted ${Object.keys(water ?? {}).length} cells`)

const W = flyWilds(t, E, water, undefined)
ok((W.ponds?.length ?? 0) > 0, `the drafted hollow holds water (${W.ponds?.length} wet cells)`)
ok(!!W.ponds?.every(c => Math.abs(c.y - LV) < 1e-6), `every wet cell stands at the pond's level ${LV} m, above the sea (${t.waterY})`)
// the game's ponds() over the same edited heights wets exactly the same cells (Fly = the game)
const H = Float32Array.from(t.h, (v, k) => v + (E[k] ?? 0) / 10)
const game = ponds({ nx: N, nz: N, cell: CELL, sizeX: S, sizeZ: S }, H, water)
ok(JSON.stringify(game.cells) === JSON.stringify(W.ponds), `Fly's wet cells == the game's ponds() over the edited ground (${game.cells.length})`)
// higher ground stays dry: the brush reached past the hollow (radius 30 > 20), the rim at 30 m stays dry
ok((W.ponds?.length ?? 0) < Object.keys(water!).length, `ground above the level stays dry (${W.ponds?.length} wet of ${Object.keys(water!).length} painted)`)
// WITHOUT the sculpt the hill top is dry everywhere (the level is under the ground): the heights the sheet reads are the draft's
ok((flyWilds(t, undefined, water, undefined).ponds?.length ?? 0) === 0, 'no hollow, no pond (the draft sculpt is read)')
ok((flyWilds(t, E, undefined, undefined).ponds?.length ?? 0) === 0, 'no water painted, no pond')
// the sampler stands on the game's triangles
ok(Math.abs(sampler(t, H)(0, 0) - 27) < 1e-6 && Math.abs(sampler(t, H)(S / 2 - 1, S / 2 - 1) - 30) < 1e-6, 'the sampler reads the edited ground')
// a void pit passes through for the masked sea + haze
const vd = new Float32Array(N * N); vd[5] = 4
ok(flyWilds({ ...t, voidDrop: vd }, undefined, undefined, undefined).voidDrop === vd, 'the void drop reaches the game pieces')

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); if (fails) process.exit(1)
