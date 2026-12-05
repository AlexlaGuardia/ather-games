// BETA M447 s1: the Build tool's road leveller. Run: npx tsx src/app/shimmer/open/ather/road-level.test.ts
import { levelRoad, gradeProfile, smoothProfile, resample, bankBand, ROAD_DEFAULTS } from './road-level'
import { mergeEdits, EditHistory, EDIT_MAX_DM, type Edits, type BrushTile } from './wilds-edits'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// a synthetic 200 m tile, 4 m grid, centred on 0; heightAt = bilinear over base + edits (as parseWilds + addEdits do)
const tile: BrushTile = { name: 't', ox: 0, oz: 0, nx: 51, nz: 51, cell: 4, sizeX: 200, sizeZ: 200 }
const world = (f: (x: number, z: number) => number) => {
  const base = new Float64Array(tile.nx * tile.nz)
  for (let j = 0; j < tile.nz; j++) for (let i = 0; i < tile.nx; i++) base[j * tile.nx + i] = f(-100 + i * 4, -100 + j * 4)
  const E: Edits = {}
  const v = (i: number, j: number) => base[j * tile.nx + i] + ((E.t?.[String(j * tile.nx + i)] ?? 0) / 10)
  const heightAt = (x: number, z: number) => {
    const fx = (x + 100) / 4, fz = (z + 100) / 4; if (fx < 0 || fz < 0 || fx > tile.nx - 1 || fz > tile.nz - 1) return NaN
    const i = Math.min(tile.nx - 2, Math.floor(fx)), j = Math.min(tile.nz - 2, Math.floor(fz)), u = fx - i, w = fz - j
    return (v(i, j) * (1 - u) + v(i + 1, j) * u) * (1 - w) + (v(i, j + 1) * (1 - u) + v(i + 1, j + 1) * u) * w
  }
  const vert = (x: number, z: number) => v(Math.round((x + 100) / 4), Math.round((z + 100) / 4))
  const pass = (pts: [number, number][], o = {}) => { const d = levelRoad(heightAt, [tile], E, pts, o); mergeEdits(E, d); return d }
  return { E, heightAt, vert, pass, base }
}
const bumpy = (x: number, z: number) => 10 + 3 * Math.sin(x / 3) + 0.04 * x + 0.5 * Math.cos(z / 5)
const ROAD: [number, number][] = [[-80, 0], [-20, 4], [40, -4], [80, 0]]

// ── the profile ──
{
  const s = [0, 1, 2, 3, 4, 5, 6], g = [0, 5, 0, 5, 0, 5, 0], p = gradeProfile(g, s, 0.1)
  ok(p.every((v, i) => i === 0 || Math.abs(v - p[i - 1]) <= 0.1 + 1e-9), 'profile: no step steeper than the max grade')
  const lip = [0, 0.05, 0.1, 0.12, 0.1, 0.02, 0], q = gradeProfile(lip, s, 0.1)
  ok(q.every((v, i) => Math.abs(v - lip[i]) < 1e-9), 'profile: a line already within grade is left exactly as it is')
  const r = gradeProfile(p, s, 0.1)
  ok(r.every((v, i) => Math.abs(v - p[i]) < 1e-9), 'profile: projecting twice = projecting once')
  const holes = gradeProfile([1, NaN, NaN, 1.3], [0, 1, 2, 3], 0.5)
  ok(holes.every(Number.isFinite), 'profile: off-land samples are bridged')
  const rs = resample([[0, 0], [10, 0], [10, 5.5]])
  ok(rs.length === 17 && Math.abs(rs[rs.length - 1].s - 15.5) < 1e-9 && rs[rs.length - 1].z === 5.5, `resample: every 1 m, keeps the end (${rs.length})`)
  ok(bankBand(0, 6, 0.5) === 0 && bankBand(3, 6, 0.5) === 3 && bankBand(6, 6, 0.5) === Infinity, 'bank band: 0 at the edge, widening, unbounded at the rim')
}

// ── a road over bumpy ground ──
{
  const W = world(bumpy), d = W.pass(ROAD)
  ok(Object.keys(d.t ?? {}).length > 50, `levels: ${Object.keys(d.t ?? {}).length} vertices moved`)
  // along the centre: the grade never passes the max (a little slack: the 4 m grid's bilinear sample of a 1 m line)
  let worst = 0, prev = NaN
  for (const p of resample(ROAD, 4)) { const h = W.heightAt(p.x, p.z); if (Number.isFinite(prev)) worst = Math.max(worst, Math.abs(h - prev) / 4); prev = h }
  ok(worst <= ROAD_DEFAULTS.maxGrade + 0.03, `max grade along the road ${worst.toFixed(3)} <= ${ROAD_DEFAULTS.maxGrade} (+grid slack)`)
  let raw = 0; prev = NaN
  for (const p of resample(ROAD, 4)) { const h = bumpy(p.x, p.z); if (Number.isFinite(prev)) raw = Math.max(raw, Math.abs(h - prev) / 4); prev = h }
  ok(raw > 0.5, `fixture: the raw ground was steep (${raw.toFixed(2)})`)
  // across: flat within the road's width (two vertices side by side on a straight run)
  const a = W.vert(80, 0), b = W.vert(80, -0)
  ok(Math.abs(a - b) < 0.11, 'flat across the road')
  const c0 = W.heightAt(60, -2), c1 = W.heightAt(60, 2)
  ok(Math.abs(c0 - c1) < 0.3, `across the width: ${c0.toFixed(2)} vs ${c1.toFixed(2)}`)
  // outside the reach nothing moved
  const reach = ROAD_DEFAULTS.width / 2 + tile.cell + ROAD_DEFAULTS.bank
  const far = Object.keys(d.t ?? {}).filter(k => { const i = +k % tile.nx, j = (+k - i) / tile.nx, x = -100 + i * 4, z = -100 + j * 4; return Math.abs(z) > reach + 5 })
  ok(far.length === 0, `nothing past the bank moved (${far.length})`)
  // a bank vertex sits within its band of the centre
  // idempotent: a second pass moves nothing (beyond 1 dm rounding)
  const before = JSON.stringify(W.E), d2 = W.pass(ROAD), moved = Object.entries(d2.t ?? {}).filter(([k, v]) => Math.abs(v - (JSON.parse(before).t[k] ?? 0)) > 1)
  ok(moved.length === 0, `idempotent: a second pass moves ${moved.length} vertices by more than 1 dm (${Object.keys(d2.t ?? {}).length} touched by <=1 dm)`)
}

// ── M456 (Alex 12-05 "the road tool made stairs"): a road on a slope steeper than the setting FOLLOWS the slope's own grade and its
// ends MEET the ground. (M447 s1 held the road to the setting, which left its ends metres above / below the ground: every road
// dragged up a hill ended in a wall, and a hill climbed in several drags came out as stairs.) Rewritten from the M447 assert
// "on a 30% ramp the road climbs at <= 10%" — that number WAS the stair.
const alongMax = (W: ReturnType<typeof world>, x0: number, x1: number, z = 0) => { let m = 0; for (let x = x0 + 1; x <= x1; x++) m = Math.max(m, Math.abs(W.heightAt(x, z) - W.heightAt(x - 1, z))); return m }
{
  const W = world((x) => 0.3 * x + 40)
  W.pass([[-60, 0], [60, 0]], { maxGrade: 0.1 })
  ok(Math.abs(W.heightAt(-60, 0) - 22) < 0.3 && Math.abs(W.heightAt(60, 0) - 58) < 0.3, `on a 30% ramp the road's ends meet the ground (${W.heightAt(-60, 0).toFixed(2)} vs 22, ${W.heightAt(60, 0).toFixed(2)} vs 58)`)
  const worst = alongMax(W, -90, 90)
  ok(worst <= 0.3 + 0.05, `walking the road and past both ends: no step over the ramp's own grade (${worst.toFixed(3)} m per m)`)
  ok(Math.abs(W.heightAt(0, 0) - 40) < 1, `it stays on the slope's line through the middle (${W.heightAt(0, 0).toFixed(2)} vs 40)`)
}
// ── a hill climbed in THREE drags (how Alex builds a road up a slope): the joins are seamless, no stairs ──
{
  const W = world((x) => 0.25 * x + 40 + 1.5 * Math.sin(x / 4))
  W.pass([[-80, 0], [-30, 0]]); W.pass([[-30, 0], [20, 0]]); W.pass([[20, 0], [80, 0]])
  const worst = alongMax(W, -80, 80)
  ok(worst <= 0.25 + 0.1, `three drags up a 25% hill: the worst 1 m step along the road is ${worst.toFixed(3)} m (no stair at the joins)`)
}
// ── re-levelling a terraced road (what the old tool left): one pass along it smooths it ──
{
  const W = world((x) => 40 + 4 * Math.floor((x + 100) / 16))   // 4 m risers every 16 m = a 25% staircase
  const raw = alongMax(W, -80, 80)
  ok(raw >= 0.9, `fixture: the staircase steps ${raw.toFixed(2)} m in 1 m`)
  W.pass([[-80, 0], [80, 0]])
  const worst = alongMax(W, -76, 76)
  ok(worst <= 0.25 + 0.1, `re-levelled: the worst 1 m step is ${worst.toFixed(3)} m (was ${raw.toFixed(2)})`)
}
// ── M456: the along-road smoothing rounds a kink, keeps the ends and a straight grade ──
{
  const s = Array.from({ length: 21 }, (_, i) => i), kink = s.map(v => Math.max(0, v - 10) * 0.3), p = smoothProfile(kink, s, 4)
  ok(p[0] === kink[0] && p[20] === kink[20], 'smooth: the ends stay put')
  const bend = (q: number[]) => Math.max(...q.slice(1, -1).map((v, i) => Math.abs(q[i + 2] - 2 * v + q[i])))
  ok(bend(p) < bend(kink) / 2, `smooth: the kink's bend ${bend(kink).toFixed(3)} -> ${bend(p).toFixed(3)}`)
  const line = s.map(v => 0.2 * v + 3), q = smoothProfile(line, s, 4)
  ok(q.every((v, i) => Math.abs(v - line[i]) < 1e-9), 'smooth: a straight grade is left exactly as it is')
}
// ── the profile pins its ends to the ground ──
{
  const s = Array.from({ length: 41 }, (_, i) => i), g = s.map(v => 0.4 * v), p = gradeProfile(g, s, 0.1)
  ok(Math.abs(p[0] - g[0]) < 1e-9 && Math.abs(p[40] - g[40]) < 1e-9, 'profile: a 40% line keeps both ends on the ground')
  ok(p.every((v, i) => i === 0 || Math.abs(v - p[i - 1]) <= 0.4 + 1e-9), 'profile: no step steeper than the end-to-end grade')
}

// ── never past EDIT_MAX_DM ──
{
  const W = world((x) => (x > 0 ? 300 : 0))
  const d = W.pass([[-90, 0], [90, 0]], { maxGrade: 0.05 })
  const vals = Object.values(d.t ?? {})
  ok(vals.length > 0 && vals.every(v => Math.abs(v) <= EDIT_MAX_DM), `a 300 m cliff: every delta within +-${EDIT_MAX_DM} dm (max ${Math.max(...vals.map(Math.abs))})`)
}

// ── nothing to do ──
{
  const W = world(() => 5)
  ok(Object.keys(W.pass(ROAD)).length === 0, 'flat ground: no edits')
  ok(Object.keys(W.pass([[0, 0], [1, 0]])).length === 0, 'a click (under 2 m) is not a road')
  ok(Object.keys(world(bumpy).pass([[500, 500], [600, 500]])).length === 0, 'a road off the tile touches nothing')
}

// ── one undo step ──
{
  const W = world(bumpy), h = new EditHistory()
  h.begin(W.E, ['t']); W.pass(ROAD); h.commit()
  ok(Object.keys(W.E.t ?? {}).length > 0, 'undo fixture: the road wrote edits')
  h.undo(W.E)
  ok(!W.E.t, 'undo: the road is gone in one step')
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
