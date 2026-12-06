// BETA M398 s2: the drifting fog of discovery (fog-drift.ts) over the walked grid (explored.ts).
// Run: npx tsx src/app/shimmer/open/ather/fog-drift.test.ts
const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) }, removeItem: (k: string) => { mem.delete(k) }, clear: () => mem.clear(), key: () => null, length: 0 } as Storage
import { newFog, reveal, isRevealed, loadFog, saveFog, REVEAL_R, FOG_CELL, cellOf } from './explored'
import { fogDriftOn, seedFog, SEED_R, cellWindow, unwalkedMask, driftAt, wispNoise } from './fog-drift'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── the flag: default OFF
ok(!fogDriftOn(''), 'no ?fog = off'); ok(!fogDriftOn('?fog=0'), '?fog=0 = off'); ok(fogDriftOn('?fog=1'), '?fog=1 = on'); ok(fogDriftOn('?x=2&fog=1'), 'with other params')

// ── clear radius: walking clears a REVEAL_R disc round the keeper, not past it
{
  const f = newFog(), x = 100, z = -200
  ok(reveal(f, x, z), 'a first step opens ground'); ok(f.rev === 1, 'rev bumps')
  ok(!reveal(f, x, z), 'the same step again opens nothing'); ok(f.rev === 1, 'no bump when nothing new')
  ok(isRevealed(f, x, z), 'where she stands is clear')
  ok(isRevealed(f, x + REVEAL_R - FOG_CELL, z), 'inside the radius is clear')
  ok(!isRevealed(f, x + REVEAL_R + 2 * FOG_CELL, z), 'past the radius stays fogged')
  ok(!isRevealed(f, x, z + REVEAL_R + 2 * FOG_CELL), 'past the radius (south) stays fogged')
}

// ── seed: additive discs round each point; never clears a walked cell; junk points skipped
{
  const f = newFog(); reveal(f, 3000, 1000)
  const n = seedFog(f, [{ x: 0, z: 0 }, { x: 500, z: 500 }, { x: NaN, z: 0 }])
  ok(n === 2, `two real points opened (${n})`)
  ok(isRevealed(f, 0, 0) && isRevealed(f, 500, 500) && isRevealed(f, SEED_R - FOG_CELL, 0), 'seeded discs are clear')
  ok(!isRevealed(f, SEED_R + 2 * FOG_CELL, 0), 'past the seed radius stays fogged')
  ok(isRevealed(f, 3000, 1000), 'the walked cell is kept (additive)')
  ok(seedFog(f, [{ x: 0, z: 0 }]) === 0, 'seeding the same place again opens nothing (no save churn)')
}

// ── save round trip through ather.fog.v2 (no new key)
{
  const f = newFog(); reveal(f, -1234, 567); seedFog(f, [{ x: 4000, z: 2000 }])
  saveFog(f)
  ok(mem.size === 1 && [...mem.keys()][0].includes('ather.fog.v2'), `one key, the existing ather.fog.v2 (${[...mem.keys()]})`)
  const g = loadFog()
  ok(g.bits.length === f.bits.length && g.bits.every((b, i) => b === f.bits[i]), 'every bit comes back')
  ok(isRevealed(g, -1234, 567) && isRevealed(g, 4000, 2000) && !isRevealed(g, 0, 0), 'walked + seeded cells come back; the rest stay fogged')
}

// ── the unwalked mask: the drift shows only on unwalked cells
{
  const f = newFog(); reveal(f, 0, 0)
  const win = cellWindow(-200, -200, 200, 200), m = unwalkedMask(f, win)
  ok(win.w === Math.ceil(400 / FOG_CELL) + 2 || win.w === Math.ceil(400 / FOG_CELL) + 3, `window spans the view + margin (${win.w})`)
  const at = (x: number, z: number) => { const c = cellOf(x, z); return m[(c.cy - win.cy0) * win.w + (c.cx - win.cx0)] }
  ok(at(0, 0) === 0, 'walked cell: no drift'); ok(at(180, 180) === 255, 'unwalked cell: drift')
  const share = m.reduce((a, v) => a + (v ? 1 : 0), 0) / m.length
  ok(share > 0.7 && share < 0.99, `most of a fresh view is fogged, the walked disc is not (${share.toFixed(2)})`)
  const all = newFog(); for (let x = -260; x <= 260; x += 40) for (let z = -260; z <= 260; z += 40) reveal(all, x, z)
  ok(unwalkedMask(all, win).every(v => v === 0), 'a fully walked view has no drift')
}

// ── the drift moves, and two layers move differently
{
  const a0 = driftAt(0, 0), a1 = driftAt(10, 0), b1 = driftAt(10, 1)
  ok(a0[0] === 0 && a0[1] === 0, 'no offset at t=0'); ok(a1[0] !== 0 || a1[1] !== 0, 'it drifts over time')
  ok(a1[0] !== b1[0] && a1[1] !== b1[1], 'the two layers shear past each other')
  ok(Math.hypot(...driftAt(1, 0)) < 8, 'slow: under 8 m a second')
}

// ── wisp noise: bounded, tileable, seeded
{
  const n = wispNoise(64, 16, 7), n2 = wispNoise(64, 16, 7), n3 = wispNoise(64, 16, 8)
  ok(n.every(v => v >= 0 && v <= 1), 'noise in 0..1'); ok(n.every((v, i) => v === n2[i]), 'same seed = same noise')
  ok(n.some((v, i) => v !== n3[i]), 'another seed differs')
  let seam = 0; for (let y = 0; y < 64; y++) seam = Math.max(seam, Math.abs(n[y * 64 + 63] - n[y * 64]))
  let inner = 0; for (let y = 0; y < 64; y++) inner = Math.max(inner, Math.abs(n[y * 64 + 31] - n[y * 64 + 30]))
  ok(seam <= inner * 3 + 0.05, `tiles without a seam (edge step ${seam.toFixed(3)} vs inner ${inner.toFixed(3)})`)
}

// ── no columns (prod 12-06: a 4-cell lattice put the wisps in vertical bands): column means spread about as row means do
{
  for (const per of [128 / 5, 128 / 11]) {   // the shipped lattices (WISP: 5 and 11 cells a tile)
  const S = 128, n = wispNoise(S, per, 7), col = new Array(S).fill(0), row = new Array(S).fill(0)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { col[x] += n[y * S + x] / S; row[y] += n[y * S + x] / S }
  const sd = (v: number[]) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) }
  const r = sd(col) / Math.max(1e-6, sd(row))
  ok(r < 2 && r > 0.5, `no stripes (lattice ${per.toFixed(1)} px): column spread / row spread = ${r.toFixed(2)}`)
  }
}

console.log(`fog-drift: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
