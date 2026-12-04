'use client'

// The Wilds' scene: the biome-tinted tile, water, instanced trees and the waymark stones. Split out of page.tsx.

import { bandColourAt, useBands, BAND_GROUND_MIX, type BandGrid } from './bands'   // M395 s0
import { pavedWeight, useAthercret, ATHERCRET_RGB, ATHERCRET_GROUND_MIX, type AthercretGrid } from './athercret'   // M395 s1
import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type ReactElement } from 'react'
import * as THREE from 'three'
import { BIOME, type Wilds, type BiomeId, type Tree } from './wilds'
import { TREE_KINDS, isPruned, regrowIn, subscribeForestry, forestryRev, crownOf, shakeOf, type TreeKind } from './forestry'
import { TREE_DIAL } from './gather-dials'
import { useQualityTier, LEVERS, qualityTier } from '../shared/quality'   // BETA M310
import { drawROf, groundBuildROf, groundDropROf } from './draw-range'   // M310 s2: the rings follow the tier
import { hasNodeModel, nodeTreeGeometry, nodeTreeMaterial, nodeScale, depOf, nearROf, FAR_WIDEN } from './node-trees'   // M272: a kind with a built model
import { useFrame } from '@react-three/fiber'
import { GREG_WAYMARK, isLit, type Waymark } from './waymarks'
import { Crystals } from './crystal-nodes'
import { P } from './palette'
import { pondSheet, wildsPondGrid } from './pond-sheet'
import { useWaterMaterial } from '../shared/water-material'   // BETA M289: stylised water (ripples, Fresnel, shore foam, sky colour)
import { GROUND, useGroundMaterial } from './ground-look'
import { DAY } from '../shared/sky-palette'
import { FogCull } from '../shared/fog-cull-group'   // M308: the void haze past the fog is not drawn
import { Staged, tilePri } from '../shared/staged-mount'   // M44: one piece per React commit
import { VoidHaze, VOID_FLOOR, voidShare, RIM_DARK, RIM_UNTILED, CLIFF_BLACK } from './void-look'
const CLIFF_UNTILED = 3   // metres of pit drop past which the cliff draws untextured (the void's matte black takes it)

/** The tile's ground, cut into CHUNKS×CHUNKS pieces so the renderer can skip what the camera cannot see and what the
 *  fog has swallowed (Alex 11-16 lag: one 375k-vertex mesh per tile drew whole, four tiles a frame). Flat-shaded,
 *  colour per triangle, so a piece is still its own unindexed triangles. */
const CHUNKS = 8
type ChunkPlan = { i0: number; i1: number; j0: number; j1: number; cx: number; cz: number; r: number }
function chunkPlan(W: Wilds): ChunkPlan[] {
  const { nx, nz, cell, sizeX, sizeZ } = W.meta
  const hx = sizeX / 2, hz = sizeZ / 2, out: ChunkPlan[] = []
  const ci = Math.ceil((nx - 1) / CHUNKS), cj = Math.ceil((nz - 1) / CHUNKS)
  for (let J = 0; J < CHUNKS; J++) for (let I = 0; I < CHUNKS; I++) {
    const i0 = I * ci, i1 = Math.min(nx - 1, i0 + ci), j0 = J * cj, j1 = Math.min(nz - 1, j0 + cj)
    if (i1 <= i0 || j1 <= j0) continue
    const xa = i0 * cell - hx, xb = i1 * cell - hx, za = j0 * cell - hz, zb = j1 * cell - hz
    out.push({ i0, i1, j0, j1, cx: (xa + xb) / 2, cz: (za + zb) / 2, r: Math.hypot(xb - xa, zb - za) / 2 })
  }
  return out
}
function chunkGeometry(W: Wilds, { i0, i1, j0, j1 }: ChunkPlan, bands?: { g: BandGrid; off: { x: number; z: number } } | null, ac?: { g: AthercretGrid; off: { x: number; z: number } } | null): THREE.BufferGeometry {
  const { nx, cell, sizeX, sizeZ } = W.meta
  const hx = sizeX / 2, hz = sizeZ / 2
  const c = new THREE.Color(), cv = new THREE.Color(), dr = W.voidDrop
  const vh = (i: number, j: number) => W.h[j * nx + i]
  const cells = (i1 - i0) * (j1 - j0)
  const pos = new Float32Array(cells * 18), col = new Float32Array(cells * 18), lay = new Float32Array(cells * 6)
  let o = 0
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    const b = W.biomes[j * (nx - 1) + i] as BiomeId
    const x0 = i * cell - hx, z0 = j * cell - hz, x1 = x0 + cell, z1 = z0 + cell
    const y00 = vh(i, j), y10 = vh(i + 1, j), y01 = vh(i, j + 1), y11 = vh(i + 1, j + 1)
    const tris = [[x0, y00, z0, x1, y11, z1, x1, y10, z0], [x0, y00, z0, x0, y01, z1, x1, y11, z1]]
    const k00 = j * nx + i, tvi = [[k00, k00 + nx + 1, k00 + 1], [k00, k00 + nx, k00 + nx + 1]]
    const vd = W.voided, isVoid = !!vd?.[j * (nx - 1) + i]
    const rim = vd && !isVoid ? voidShare(vd, nx - 1, W.meta.nz - 1, i, j) : 0   // the 11-23 void look: the lip rolls into the dark
    for (let t = 0; t < 2; t++) {
      let paved = false   // M395 s1: the triangle wears the stone tile once it reads paved (the tiles look's grass texture kept it green)
      const n = ((i * 7 + j * 13 + t * 5) % 11) / 11
      if (isVoid) c.copy(VOID_FLOOR).offsetHSL(0, 0, (n - 0.5) * 0.008)   // M41 + the 11-23 void look: matte near-black
      else if (b === BIOME.water) c.copy(P.bed)
      else if (b === BIOME.shore) c.copy(P.shore)
      else if (b === BIOME.rock) c.copy(P.rock)
      else if (b === BIOME.woods) c.copy(P.woods).lerp(P.woodsHi, n * 0.5)
      else c.copy(P.grass).lerp(P.grassHi, n * 0.45).lerp(P.gold, ((i * 3 + j) % 17) / 17 * 0.15)
      if (bands && !isVoid && b !== BIOME.water) { const q = bandColourAt(bands.g, bands.off.x + (x0 + x1) / 2, bands.off.z + (z0 + z1) / 2); if (q) c.lerp(cv.setRGB(q[0], q[1], q[2], THREE.SRGBColorSpace), BAND_GROUND_MIX) }   // M395 s0 (?bands=1): the climate band's tint
      if (ac && !isVoid && b !== BIOME.water) { const w = pavedWeight(ac.g, ac.off.x + (x0 + x1) / 2, ac.off.z + (z0 + z1) / 2); paved = w > 0.5; if (w > 0) c.lerp(cv.setRGB(ATHERCRET_RGB[0] / 255, ATHERCRET_RGB[1] / 255, ATHERCRET_RGB[2] / 255, THREE.SRGBColorSpace).offsetHSL(0, 0, (n - 0.5) * 0.035), w * ATHERCRET_GROUND_MIX) }   // M395 s1 (?athercret=1): paved = athercret grey
      if (rim > 0) c.lerp(VOID_FLOOR, Math.min(RIM_DARK, rim * 1.8))
      const tri = tris[t]
      for (let k = 0; k < 9; k++) pos[o + k] = tri[k]
      const vi = tvi[t]
      for (let k = 0; k < 3; k++) {
        // void v2: the cliff goes black with depth (per vertex, so the wall fades smoothly into the fog column, no band)
        const dk = dr ? Math.min(1, dr[vi[k]] / CLIFF_BLACK) : 0
        if (dk > 0) { cv.copy(c).lerp(VOID_FLOOR, Math.sqrt(dk)); col[o + k * 3] = cv.r; col[o + k * 3 + 1] = cv.g; col[o + k * 3 + 2] = cv.b }
        else { col[o + k * 3] = c.r; col[o + k * 3 + 1] = c.g; col[o + k * 3 + 2] = c.b }
      }
      const cliff = dr ? (dr[tvi[t][0]] + dr[tvi[t][1]] + dr[tvi[t][2]]) / 3 > CLIFF_UNTILED : false   // void v2: no stretched tile on the wall
      const L = isVoid || cliff || rim > RIM_UNTILED ? GROUND.void : paved ? GROUND.stone : b === BIOME.water || b === BIOME.shore ? GROUND.sand : b === BIOME.rock ? GROUND.stone : b === BIOME.woods ? GROUND.loam : GROUND.grass
      lay[o / 3] = L; lay[o / 3 + 1] = L; lay[o / 3 + 2] = L
      o += 9
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aLayer', new THREE.BufferAttribute(lay, 1))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

/** ★ M44 part 3: a tile's 64 ground pieces were built in ONE task when it mounted (341 ms on the edesk, mid-walk, the frame
 *  the next tiles streamed in). Now the piece nearest the keeper is built at mount (so arrive()'s compile still finds the
 *  ground material, and the ground under a fresh arrival is there on the first frame) and the rest a few ms a frame,
 *  nearest first. Same geometry, same material: only WHEN each piece is built changed. */
const GROUND_BUDGET_MS = 4
/** ONE budget per frame shared by every tile's Ground (three tiles stream in together; per-tile budgets stacked). The first
 *  Ground to run in a frame may always build one piece, so the ground keeps coming even on a slow device. */
const budget = { frame: -1, used: 0, built: false }
function claimBudget(frameKey: number): number {
  if (budget.frame !== frameKey) { budget.frame = frameKey; budget.used = 0; budget.built = false }
  return GROUND_BUDGET_MS - budget.used
}

/** Probe for shot scripts (M58, 11-21): ground pieces within draw range of the keeper not built yet, summed over every mounted
 *  tile. On SwiftShader a tile's ground takes many seconds to come in (one piece a slow frame), so a shot waits for 0. */
const pendingOf = new Set<() => number>()
if (typeof window !== 'undefined') (window as unknown as { __groundPending?: () => number }).__groundPending = () => { let n = 0; for (const f of pendingOf) n += f(); return n }
/** M257 s2 probe: ground pieces built (resident) over every mounted tile. A piece is ~234 KB of typed arrays (977 cells x 60
 *  floats: position, colour, layer, normal) on the CPU, and as much again on the GPU once it has drawn. */
const builtOf = new Set<() => number>()
if (typeof window !== 'undefined') (window as unknown as { __groundBuilt?: () => number }).__groundBuilt = () => { let n = 0; for (const f of builtOf) n += f(); return n }
/** ★ M257 s2 (11-28, MP memory): Ground used to build ALL 64 pieces of every mounted tile, nearest first, whatever the distance,
 *  and kept them; only `visible` honoured the draw range. stream() keeps a 5x5 ring mounted, so a keeper in the Wilds walked
 *  toward 25 x 64 pieces (~15 MB of arrays per tile) that were never drawn: browser memory climbed for minutes after arriving
 *  while the renderer's geometry count (drawn pieces only) stayed flat. Now a piece is built only within BUILD_R of the keeper
 *  and given back (geometry disposed, arrays freed) past DROP_R; the gap is hysteresis, so pacing a border never churns. */
export const GROUND_BUILD_R = DAY.fogFar + 30 + 40   // TREE_DRAW_R (declared below) + 40. The LOW ring; M310 s2: groundBuildROf(tier)
export const GROUND_DROP_R = DAY.fogFar + 30 + 160
/** which pieces to build (inRange) and which to give back (drop), by a piece's edge distance to the keeper. PURE.
 *  M310 s2: the rings are the tier's (draw-range.ts); the defaults are Low's. */
export function groundReach(d: number, r: number, build = GROUND_BUILD_R, drop = GROUND_DROP_R): 'build' | 'keep' | 'drop' { const e = d - r; return e < build ? 'build' : e > drop ? 'drop' : 'keep' }

/** The ground pieces: frustum-culled by three, and hidden past the fog by distance from the keeper. */
function Ground({ W, focus, off }: { W: Wilds; focus: Focus; off: { x: number; z: number } }) {
  const plan = useMemo(() => chunkPlan(W), [W])
  const mat = useGroundMaterial()
  const group = useRef<THREE.Group>(null)
  const built = useRef<(THREE.Mesh | null)[]>([])
  const matRef = useRef(mat); matRef.current = mat
  const bandG = useBands()   // M395 s0: ?bands=1 tints the ground by climate band (null = off: the ground exactly as before)
  const bandsRef = useRef<{ g: BandGrid; off: { x: number; z: number } } | null>(null); bandsRef.current = bandG ? { g: bandG, off } : null
  const acG = useAthercret()   // M395 s1: ?athercret=1 paves the East band's cells grey (null = off: the ground exactly as before)
  const acRef = useRef<{ g: AthercretGrid; off: { x: number; z: number } } | null>(null); acRef.current = acG ? { g: acG, off } : null
  // build the nearest still-missing piece; false when none is left
  const buildNext = (lx: number, lz: number, any = false, build = GROUND_BUILD_R, drop = GROUND_DROP_R) => {
    let best = -1, bd = Infinity
    plan.forEach((k, i) => { if (built.current[i]) return; const d = Math.hypot(k.cx - lx, k.cz - lz); if (d < bd) { bd = d; best = i } })
    if (best < 0 || !group.current || (!any && groundReach(bd, plan[best].r, build, drop) !== 'build')) return false
    const m = new THREE.Mesh(chunkGeometry(W, plan[best], bandsRef.current, acRef.current), matRef.current)
    built.current[best] = m; group.current.add(m)
    return true
  }
  useLayoutEffect(() => {
    built.current = plan.map(() => null)
    const f = focus.current; buildNext(f.x - off.x, f.z - off.z, true)   // one piece at mount even if far: arrive()'s compile finds the material
    const g = group.current
    return () => { for (const m of built.current) if (m) { g?.remove(m); m.geometry.dispose() } built.current = [] }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, bandG, acG])
  useEffect(() => { for (const m of built.current) if (m) m.material = mat }, [mat])
  useEffect(() => {
    const f = () => { const q = focus.current, lx = q.x - off.x, lz = q.z - off.z; let n = 0; const R = drawROf(qualityTier()); plan.forEach((k, i) => { if (!built.current[i] && Math.hypot(k.cx - lx, k.cz - lz) - k.r < R) n++ }); return n }
    const b = () => built.current.reduce((n, m) => n + (m ? 1 : 0), 0)
    pendingOf.add(f); builtOf.add(b); return () => { pendingOf.delete(f); builtOf.delete(b) }
  }, [plan, focus, off])
  useFrame(state => {
    const f = focus.current, lx = f.x - off.x, lz = f.z - off.z
    const t = qualityTier(), R = drawROf(t), B = groundBuildROf(t), D = groundDropROf(t)   // M310 s2: live, so a switch grows / shrinks the ring
    const left = claimBudget(state.clock.elapsedTime)
    if (left > 0 || !budget.built) {
      const t0 = performance.now()
      while ((performance.now() - t0 < left || !budget.built) && buildNext(lx, lz, false, B, D)) budget.built = true   // nearest first
      budget.used += performance.now() - t0
    }
    const g = group.current
    plan.forEach((k, i) => { const m = built.current[i]; if (!m) return; const d = Math.hypot(k.cx - lx, k.cz - lz)
      if (groundReach(d, k.r, B, D) === 'drop') { g?.remove(m); m.geometry.dispose(); built.current[i] = null; return }
      m.visible = d - k.r < R })
  })
  return <group ref={group} />
}

// The Ather's four trees, each its own look (canon: game/shimmer-skilling.md › Tree Types). A pruned tree stands
// thinned (a smaller, duller crown) until it regrows: forestry.ts keeps the timers, this only draws them.
export const LOOK: Record<TreeKind, { trunk: string; crown: string; emissive?: string; trunkW: number; shape: 'round' | 'dome' | 'weep' | 'giant' | 'spire' }> = {
  goldwood:   { trunk: '#8a6a45', crown: '#c9c25e', trunkW: 1, shape: 'round' },     // warm golden bark, round canopy
  shimmeroak: { trunk: '#6a4630', crown: '#98bd34', trunkW: 1.9, shape: 'dome' },   // larger, harder bark, rich grain. M272: the model's colours (this is its FAR draw)
  starwillow: { trunk: '#8a6838', crown: '#cfc52a', emissive: '#f2e3a0', trunkW: 0.8, shape: 'weep' },   // weeping, glowing tips. M272: the model's colours (this is its FAR draw)
  dawnwood:   { trunk: '#6e4a2c', crown: '#d79b45', trunkW: 2, shape: 'giant' },    // ancient thick trunk, amber-gold
  tensacia:   { trunk: '#1f8a5a', crown: '#2f7f4c', trunkW: 1.8, shape: 'spire' },  // M135 s1 (canon 4d65536): emerald bark; a heavy trunk under a broad, tall spire
}
/** Trees past the fog are not drawn (Alex 11-16: "the lag hits pretty hard here"). The day fog ends at DAY.fogFar
 *  and the night and the gloom only pull it closer, so a crown past this ring is painted fog colour anyway. Before
 *  this every tree on the four loaded 1 km tiles drew every frame: ~38k trees, 9.1M vertices a frame (wilds-perf.mts). */
export const TREE_DRAW_R = DAY.fogFar + 30
const Y_AXIS = new THREE.Vector3(0, 1, 0)
// M272 probe (checks): every drawn modelled tree's pruned amount by id. window.__nodeTrees.dep(id) = 0 full .. 1 pruned, null = not drawn
const NODE_PROBE = new Map<object, () => { id: string; dep: number; kind: string }[]>()
if (typeof window !== 'undefined') (window as unknown as { __nodeTrees: unknown }).__nodeTrees = {
  dep: (id: string) => { for (const f of NODE_PROBE.values()) { const h = f().find(t => t.id === id); if (h) return h.dep } return null },
  drawn: () => [...NODE_PROBE.values()].flatMap(f => f()),
}
const RELAY_M = 12   // re-lay the near set once the keeper has walked this far
type Focus = React.MutableRefObject<{ x: number; z: number }>

// M272 shimmeroak: lod 'near' = the model inside nearROf(kind) only, 'far' = the old trunk + crown beyond it (a kind with no near radius: one mesh)
function TreeKindMesh({ trees, kind, focus, off, lod }: { trees: Tree[]; kind: TreeKind; focus: Focus; off: { x: number; z: number }; lod?: 'near' | 'far' }) {
  const trunk = useRef<THREE.InstancedMesh>(null), crown = useRef<THREE.InstancedMesh>(null)
  const frev = useSyncExternalStore(subscribeForestry, forestryRev, () => 0)
  const L = LOOK[kind]
  // each DRAWN crown's resting placement, so the one the light is cutting can sway about its base and settle back
  const base = useRef<{ x: number; y: number; z: number; sx: number; sy: number; id: string; bottom: number; yaw?: number }[]>([])
  const tier = useQualityTier()   // M310: High widens the near radius live (a re-lay below)
  const drawR = drawROf(tier)   // M310 s2: the draw ring is the tier's (a change re-lays below)
  const model = hasNodeModel(kind) && lod !== 'far', nearR = nearROf(kind, undefined, LEVERS[tier].treeNearMul) ?? 0, N2 = nearR * nearR
  // M272: the model's geometry is the shared build plus this mesh's own per-tree pruned amount (0 full .. 1 pruned), and the drawn
  // trees still on a timer (their amount slides each frame: the cut-back right after a prune, the regrow over the timer's end)
  const live = useRef<number[]>([])
  const mgeo = useMemo(() => { if (!model) return null; const g = nodeTreeGeometry(kind).clone(); const a = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, trees.length)), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aDep', a); return g }, [model, kind, trees.length])
  const mmat = useMemo(() => (model ? nodeTreeMaterial() : null), [model])
  useEffect(() => () => { mgeo?.dispose() }, [mgeo])
  useEffect(() => () => { mmat?.dispose() }, [mmat])
  useEffect(() => {
    if (!model) return
    const key = {}
    NODE_PROBE.set(key, () => { const cm = crown.current, a = cm?.geometry.getAttribute('aDep'); if (!cm || !a) return []; return base.current.slice(0, cm.count).map((b, j) => ({ id: b.id, dep: a.getX(j), kind })) })
    return () => { NODE_PROBE.delete(key) }
  }, [model, kind])
  const swaying = useRef(-1)
  const laidAt = useRef<{ x: number; z: number } | null>(null)
  const lay = (fx: number, fz: number) => {
    const tm = model ? crown.current : trunk.current, cm = crown.current; if (!tm || !cm) return
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color()
    const now = Date.now(), R2 = drawR * drawR, lx = fx - off.x, lz = fz - off.z
    let j = 0
    base.current = []; live.current = []
    const dep = model ? cm.geometry.getAttribute('aDep') as THREE.InstancedBufferAttribute | undefined : undefined
    trees.forEach((t, k) => {
      const dx = t.x - lx, dz = t.z - lz, d2 = dx * dx + dz * dz; if (d2 > R2) return
      if ((lod === 'near' && d2 > N2) || (lod === 'far' && d2 <= N2)) return
      if (model) {   // M272: the built model, ONE mesh: its own size from crownOf's numbers, a turn and a shade by k, the pruned slide in aDep
        const gs = nodeScale(kind, t), left = regrowIn(t.id, now)
        q.setFromAxisAngle(Y_AXIS, k * 2.39996); p.set(t.x, t.y, t.z); s.set(gs.sx, gs.sy, gs.sx); cm.setMatrixAt(j, m.compose(p, q, s))
        base.current[j] = { x: t.x, y: t.y, z: t.z, sx: gs.sx, sy: gs.sy, id: t.id, bottom: t.y, yaw: k * 2.39996 }
        cm.setColorAt(j, c.setScalar(0.94 + ((k * 0.11) % 0.08) * 1.2))
        if (dep) { dep.setX(j, depOf(left, TREE_DIAL[kind].respawnMs)); if (left > 0) live.current.push(j) }
        j++; return
      }
      const cut = isPruned(t.id, now), w = L.trunkW, cr = crownOf(t, cut ? 0.55 : 1), h = cr.trunkH, wide = lod === 'far' ? FAR_WIDEN : 1
      p.set(t.x, t.y + h / 2, t.z); s.set(w, h, w); tm.setMatrixAt(j, m.compose(p, q, s))
      // a crown's BOTTOM sits above the keeper's eye (crownOf; the willow's skirt hangs low on purpose)
      const sy = L.shape === 'weep' || L.shape === 'spire' ? cr.hh * 2 : cr.hh
      p.set(t.x, cr.cy, t.z); s.set(cr.r * wide, sy, cr.r * wide)
      base.current[j] = { x: t.x, y: cr.cy, z: t.z, sx: cr.r * wide, sy, id: t.id, bottom: cr.cy - cr.hh }
      cm.setMatrixAt(j, m.compose(p, q, s))
      c.set(L.crown).offsetHSL(((k * 0.07) % 0.04) - 0.02, cut && lod !== 'far' ? -0.15 : 0, (((k * 0.11) % 0.08) - 0.04) - (cut ? 0.06 : 0))   // by k: a tree keeps its shade
      cm.setColorAt(j, c)
      j++
    })
    tm.count = j; cm.count = j
    tm.instanceMatrix.needsUpdate = true; cm.instanceMatrix.needsUpdate = true
    if (cm.instanceColor) cm.instanceColor.needsUpdate = true
    if (dep) dep.needsUpdate = true
    swaying.current = -1
    laidAt.current = { x: fx, z: fz }
  }
  useFrame(() => {
    const f = focus.current, la = laidAt.current
    if (!la || Math.hypot(f.x - la.x, f.z - la.z) > RELAY_M) lay(f.x, f.z)
    const cm = crown.current; if (!cm) return
    const now = Date.now()
    if (model && live.current.length) {   // M272: slide each timed tree's pruned amount (a handful at most; the rest never move)
      const dep = cm.geometry.getAttribute('aDep') as THREE.InstancedBufferAttribute, total = TREE_DIAL[kind].respawnMs
      live.current = live.current.filter(j => { const b = base.current[j], left = b ? regrowIn(b.id, now) : 0; dep.setX(j, depOf(left, total)); return left > 0 })
      dep.needsUpdate = true
    }
    let k = swaying.current
    if (k < 0) { k = base.current.findIndex(b => shakeOf(b.id, now) >= 0); if (k < 0) return; swaying.current = k }
    const b = base.current[k], u = shakeOf(b.id, now), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
    if (model) {   // M272: one mesh, so the whole tree shivers about its foot (smaller, the trunk moves with it)
      const yq = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, b.yaw ?? 0), sc = new THREE.Vector3(b.sx, b.sy, b.sx), at = new THREE.Vector3(b.x, b.y, b.z)
      if (u < 0) cm.setMatrixAt(k, m.compose(at, yq, sc))
      else { const amp = 0.035 * (1 - u); q.setFromEuler(e.set(Math.sin(u * 38) * amp, 0, Math.cos(u * 31) * amp * 0.7)).multiply(yq); cm.setMatrixAt(k, m.compose(at, q, sc)) }
      cm.instanceMatrix.needsUpdate = true; if (u < 0) swaying.current = -1; return
    }
    if (u < 0) { cm.setMatrixAt(k, m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.sx, b.sy, b.sx))); cm.instanceMatrix.needsUpdate = true; swaying.current = -1; return }
    // a quick shiver that dies away: tilt about the crown's base, so the top moves and the bottom stays on the trunk
    const amp = 0.16 * (1 - u), a1 = Math.sin(u * 38) * amp, a2 = Math.cos(u * 31) * amp * 0.7
    q.setFromEuler(e.set(a1, 0, a2))
    const offv = new THREE.Vector3(0, b.y - b.bottom, 0).applyQuaternion(q)
    cm.setMatrixAt(k, m.compose(new THREE.Vector3(b.x, b.bottom, b.z).add(offv), q, new THREE.Vector3(b.sx * (1 + 0.04 * Math.sin(u * 50)), b.sy, b.sx)))
    cm.instanceMatrix.needsUpdate = true
  })
  // ⚠ a kind with no trees on this tile renders null, so its refs are null: lay() checks them
  // (shipped without that guard, every tile missing a kind crashed the page on entering the Wilds, 11-15).
  // A prune (frev) or a new tile re-lays at once; walking re-lays from useFrame.
  useEffect(() => { laidAt.current = null }, [trees, frev, L, nearR, drawR])
  if (trees.length === 0) return null
  if (model && mgeo && mmat) return <instancedMesh name={`node-tree-${kind}`} frustumCulled={false} userData={{ sunCaster: true }} ref={crown} args={[mgeo, mmat, trees.length]} />
  // frustumCulled off: an InstancedMesh is culled by its base geometry's bounds at the origin (see open/hillside/page.tsx)
  return (
    <>
      <instancedMesh frustumCulled={false} userData={{ sunCaster: true }} ref={trunk} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[0.24, 0.32, 1, 6]} /><meshLambertMaterial color={L.trunk} flatShading />
      </instancedMesh>
      <instancedMesh name={lod === 'far' ? `node-tree-far-${kind}` : undefined} frustumCulled={false} userData={{ sunCaster: true }} ref={crown} args={[undefined, undefined, trees.length]}>
        {L.shape === 'weep' ? <coneGeometry args={[1, 1, 9, 1, true]} /> : L.shape === 'spire' ? <coneGeometry args={[1, 1, 7, 3]} /> : L.shape === 'dome' ? <dodecahedronGeometry args={[1, 0]} /> : <icosahedronGeometry args={[1, 0]} />}
        <meshLambertMaterial flatShading side={L.shape === 'weep' ? THREE.DoubleSide : THREE.FrontSide} emissive={L.emissive ?? '#000000'} emissiveIntensity={L.emissive ? 0.22 : 0} />
      </instancedMesh>
    </>
  )
}
/** `stagePri` (M44): each kind's mesh mounts as its own staged piece (one kind measured 76 ms in a single commit on edesk). */
export function Trees({ W, focus, off, stagePri }: { W: Pick<Wilds, 'trees'>; focus: Focus; off: { x: number; z: number }; stagePri?: number }) {
  const byKind = useMemo(() => TREE_KINDS.map(k => [k, W.trees.filter(t => t.kind === k)] as const), [W])
  const st = (key: string, el: ReactElement) => stagePri === undefined ? el : <Staged key={key} pri={stagePri}>{el}</Staged>
  // M272 shimmeroak: a modelled kind with a near radius draws twice: the model near, the old trunk + crown far
  return <>{byKind.map(([k, ts]) => hasNodeModel(k) && nearROf(k) ? [st(k, <TreeKindMesh key={k} kind={k} trees={ts} focus={focus} off={off} lod="near" />), st(`${k}-far`, <TreeKindMesh key={`${k}-far`} kind={k} trees={ts} focus={focus} off={off} lod="far" />)] : st(k, <TreeKindMesh key={k} kind={k} trees={ts} focus={focus} off={off} />))}</>
}

/** A waymark in the world: a standing stone with Enchant's binding ring hovering over it. */
/** M75 s2: `dark` = its ground went grey again (waymarks.ts isLit): the ring and socket dim, the stone stays. */
export function WaymarkStone({ w, greg, dark }: { w: Waymark; greg?: boolean; dark?: boolean }) {
  const glow = dark ? '#5c6066' : greg ? '#e7c766' : '#6fd3c4'
  return (
    <group position={[w.x, w.y, w.z]}>
      <mesh position-y={0.8}><boxGeometry args={[0.55, 1.6, 0.45]} /><meshLambertMaterial color="#b8ae9c" flatShading /></mesh>
      <mesh position-y={2.15} rotation-x={Math.PI / 2}><torusGeometry args={[0.55, 0.06, 5, 16]} /><meshLambertMaterial color={glow} emissive={glow} emissiveIntensity={dark ? 0.05 : 0.9} /></mesh>
      <mesh position-y={0.02} rotation-x={-Math.PI / 2}><ringGeometry args={[1.2, 1.5, 16]} /><meshBasicMaterial color={glow} transparent opacity={dark ? 0.25 : 0.55} /></mesh>
    </group>
  )
}

/** (exported for Fly, M408: the builder draws a draft's ponds with this same piece) M62 s2: the owner's painted water (wilds-edits, parse › ponds): one flat sheet over the wet cells at each cell's own level (welded strips), a
 *  single mesh per tile, the sea's look. Rebuilt only when the tile re-parses (a new Wilds object). */
export function Ponds({ W }: { W: Wilds }) {
  const geo = useMemo(() => {
    const cells = W.ponds; if (!cells?.length) return null
    return pondSheet(cells, wildsPondGrid(W.meta))   // M293: welded strips (pond-sheet.ts), the same coverage as one quad per cell
  }, [W])
  useEffect(() => () => geo?.dispose(), [geo])
  useEffect(() => {   // M408 probe: the painted ponds drawn per tile (wet cells + the highest level), for the game and Fly checks alike
    const g = window as unknown as { __wildsPonds?: Record<string, { cells: number; levels: Record<string, number> }> }, c = geo ? W.ponds ?? [] : [], levels: Record<string, number> = {}
    for (const q of c) levels[q.y.toFixed(1)] = (levels[q.y.toFixed(1)] ?? 0) + 1   // wet cells per water level (m)
    g.__wildsPonds = { ...(g.__wildsPonds ?? {}), [W.meta.name]: { cells: c.length, levels } }
    return () => { if (g.__wildsPonds) delete g.__wildsPonds[W.meta.name] }
  }, [W, geo])
  const mat = useWaterMaterial(() => W.ponds?.length ? wildsWaterOpts(W) : { color: P.water, opacity: 0.8 }, [W])   // M289: foam from the tile's own heightfield
  if (!geo) return null
  return <mesh geometry={geo} material={mat} />
}
/** M289: a tile's water material: its heightfield (W.h, vertex grid at the sheet's own local coords) is the foam's ground */
const wildsWaterOpts = (W: Wilds) => ({ color: P.water, opacity: 0.8, ground: { h: W.h, nx: W.meta.nx, nz: W.meta.nz, x0: -W.meta.sizeX / 2, z0: -W.meta.sizeZ / 2, cell: W.meta.cell }, ref: W.meta.waterY })

/** M62 s3: WATERFALLS (wilds-edits fallSheets via the parse: pond edges over lower water + the owner's waterfall lines). Per tile:
 *  one mesh of falling sheets (lip at the top, slanting out to where the water lands; a scrolling streak shader), one mesh of foam
 *  ellipses on the water at each landing (pulsing), and one Points cloud of spray rising off the landings. Probe: window.__wildsFx. */
const SHEET_VS = `varying vec2 vUv; varying float vLen; attribute float len; void main() { vUv = uv; vLen = len; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const SHEET_FS = `uniform float uTime; varying vec2 vUv; varying float vLen;
float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
void main() {
  float col = floor(vUv.x * vLen * 1.5), j = h(col);
  float s = fract(vUv.y * (2.0 + j) - uTime * (1.6 + j * 0.8) + j * 7.0);
  float streak = smoothstep(0.0, 0.25, s) * (1.0 - smoothstep(0.55, 1.0, s));
  float edge = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
  vec3 c = mix(vec3(0.62, 0.80, 0.92), vec3(0.97, 0.99, 1.0), streak);
  gl_FragColor = vec4(c, (0.5 + 0.4 * streak) * edge * (0.75 + 0.25 * vUv.y));
}`
const FOAM_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const FOAM_FS = `uniform float uTime; varying vec2 vUv;
void main() {
  float d = length(vUv * 2.0 - 1.0);
  float ring = smoothstep(1.0, 0.75, d) * (0.55 + 0.3 * sin(uTime * 3.0 - d * 9.0));
  gl_FragColor = vec4(vec3(0.96, 0.98, 1.0), ring * 0.8);
}`
export function Waterfalls({ W }: { W: Wilds }) {
  const built = useMemo(() => {
    const S = W.sheets; if (!S?.length) return null
    const sp: number[] = [], suv: number[] = [], sl: number[] = [], si: number[] = []
    const fp: number[] = [], fuv: number[] = [], fi: number[] = []
    const spray: { x: number; y: number; z: number; ux: number; uz: number; len: number; w: number }[] = []
    for (const q of S) {
      const len = Math.hypot(q.bx - q.ax, q.bz - q.az), lx = q.dx * q.land, lz = q.dz * q.land, o = 0.15   // lip, nudged off the rock
      const n = sp.length / 3
      sp.push(q.ax + q.dx * o, q.top, q.az + q.dz * o, q.bx + q.dx * o, q.top, q.bz + q.dz * o, q.bx + lx + q.dx * o, q.bottom, q.bz + lz + q.dz * o, q.ax + lx + q.dx * o, q.bottom, q.az + lz + q.dz * o)
      // an end that meets another sheet's end does not fade (a drawn line's segments join as one curtain): u = 0.5 there
      const joined = (x: number, z: number) => S.some(r => r !== q && (Math.hypot(r.ax - x, r.az - z) < 0.05 || Math.hypot(r.bx - x, r.bz - z) < 0.05))
      const ua = joined(q.ax, q.az) ? 0.5 : 0, ub = joined(q.bx, q.bz) ? 0.5 : 1
      suv.push(ua, 0, ub, 0, ub, 1, ua, 1); sl.push(len, len, len, len); si.push(n, n + 1, n + 2, n, n + 2, n + 3)
      // the foam: an ellipse on the landing water, centred just out from where the sheet meets it
      const ux = (q.bx - q.ax) / len, uz = (q.bz - q.az) / len, mx = (q.ax + q.bx) / 2 + lx + q.dx * (0.9 + q.w * 0.3), mz = (q.az + q.bz) / 2 + lz + q.dz * (0.9 + q.w * 0.3)
      const hl = len / 2 + 1 + q.w * 0.6, hd = 1.3 + q.w * 0.5, y = q.bottom + 0.04, m = fp.length / 3
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) fp.push(mx + ux * hl * a + q.dx * hd * b, y, mz + uz * hl * a + q.dz * hd * b)
      fuv.push(0, 0, 1, 0, 1, 1, 0, 1); fi.push(m, m + 2, m + 1, m, m + 3, m + 2)
      spray.push({ x: mx, y: q.bottom, z: mz, ux, uz, len, w: q.w })
    }
    const sheet = new THREE.BufferGeometry()
    sheet.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sheet.setAttribute('uv', new THREE.Float32BufferAttribute(suv, 2))
    sheet.setAttribute('len', new THREE.Float32BufferAttribute(sl, 1)); sheet.setIndex(si)
    const foam = new THREE.BufferGeometry()
    foam.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); foam.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2)); foam.setIndex(fi)
    // spray: particles spread along each landing, count by length x weight (capped per tile)
    const parts: { bx: number; by: number; bz: number; ph: number; sp: number; dr: number; ux: number; uz: number }[] = []
    for (const f of spray) { const n = Math.min(60, Math.round(f.len * 1.5 * f.w) + 6); for (let k = 0; k < n && parts.length < 900; k++) { const a = (Math.random() - 0.5) * (f.len + 1); parts.push({ bx: f.x + f.ux * a, by: f.y, bz: f.z + f.uz * a, ph: Math.random(), sp: 0.5 + Math.random() * 0.7, dr: 0.8 + f.w * 0.5, ux: Math.random() - 0.5, uz: Math.random() - 0.5 }) } }
    const sprayGeo = new THREE.BufferGeometry(); sprayGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(parts.length * 3), 3))
    return { sheet, foam, sprayGeo, parts, count: S.length }
  }, [W])
  const mats = useMemo(fallMaterials, [])
  useEffect(() => () => { built?.sheet.dispose(); built?.foam.dispose(); built?.sprayGeo.dispose() }, [built])
  useEffect(() => () => { mats.sheet.dispose(); mats.foam.dispose(); mats.spray.dispose() }, [mats])
  useEffect(() => {
    const g = window as unknown as { __wildsFx?: Record<string, { sheets: number; auto: number; lines: number }> }
    g.__wildsFx = { ...(g.__wildsFx ?? {}), [W.meta.name]: { sheets: built?.count ?? 0, auto: W.sheets?.filter(q => q.auto).length ?? 0, lines: W.sheets?.filter(q => !q.auto).length ?? 0 } }
    return () => { if (g.__wildsFx) delete g.__wildsFx[W.meta.name] }
  }, [built, W])
  useFrame(({ clock }) => {
    if (!built) return
    const t = clock.elapsedTime; mats.sheet.uniforms.uTime.value = t; mats.foam.uniforms.uTime.value = t
    const a = built.sprayGeo.getAttribute('position') as THREE.BufferAttribute, arr = a.array as Float32Array
    built.parts.forEach((p, k) => { const u = (t * p.sp + p.ph) % 1; arr[k * 3] = p.bx + p.ux * u * p.dr; arr[k * 3 + 1] = p.by + Math.sin(u * Math.PI) * (0.8 + p.dr); arr[k * 3 + 2] = p.bz + p.uz * u * p.dr })
    a.needsUpdate = true
  })
  if (!built) return null
  return (
    <>
      <mesh geometry={built.sheet} material={mats.sheet} renderOrder={2} />
      <mesh geometry={built.foam} material={mats.foam} renderOrder={3} />
      <points geometry={built.sprayGeo} material={mats.spray} renderOrder={4} frustumCulled={false} />
    </>
  )
}

/** A waterfall's three materials (sheet, landing foam, spray). Exported for warm-proxies.tsx (M44: same shader source = same program). */
export const fallMaterials = () => ({
  sheet: new THREE.ShaderMaterial({ vertexShader: SHEET_VS, fragmentShader: SHEET_FS, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  foam: new THREE.ShaderMaterial({ vertexShader: FOAM_VS, fragmentShader: FOAM_FS, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  spray: new THREE.PointsMaterial({ color: '#f4f9ff', size: 0.35, transparent: true, opacity: 0.7, depthWrite: false }),
})

/** Void v2: 0 on every cell the pit carve lowered out of DRY land (the sea plane must not show at the bottom of a pit dug below
 *  it), 255 elsewhere. Rows run +z to -z, as the plane's v does once it is laid flat (rotation-x -90deg). null = no pit. PURE. */
export function waterMask(W: Wilds): Uint8Array | null {
  const dr = W.voidDrop; if (!dr) return null
  const { nx, nz, waterY } = W.meta, cx = nx - 1, cz = nz - 1, m = new Uint8Array(cx * cz * 4).fill(255)
  const h = W.h   // M44: no per-cell arrays or closures (63k cells a tile, inside the WaterPlane's mount commit)
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1
    if (!(dr[a] > 0 || dr[b] > 0 || dr[c] > 0 || dr[d] > 0)) continue
    if (h[a] + dr[a] > waterY && h[b] + dr[b] > waterY && h[c] + dr[c] > waterY && h[d] + dr[d] > waterY) { const o = ((cz - 1 - j) * cx + i) * 4; m[o] = m[o + 1] = m[o + 2] = m[o + 3] = 0 }
  }
  return m
}
/** The tile's sea plane; masked over a pit (waterMask) by an alphaMap + alphaTest, still one quad and one draw. */
export function WaterPlane({ W }: { W: Wilds }) {
  const tex = useMemo(() => {
    const m = waterMask(W); if (!m) return null
    const t = new THREE.DataTexture(m, W.meta.nx - 1, W.meta.nz - 1, THREE.RGBAFormat)
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.needsUpdate = true
    return t
  }, [W])
  useEffect(() => () => tex?.dispose(), [tex])
  // M289: the plane laid flat IN the geometry (same uv as rotation-x -90deg), so its local xz is the tile's and the foam can read W.h
  const geo = useMemo(() => new THREE.PlaneGeometry(W.meta.sizeX, W.meta.sizeZ).rotateX(-Math.PI / 2).translate(0, W.meta.waterY - 0.15, 0), [W])
  useEffect(() => () => geo.dispose(), [geo])
  const mat = useWaterMaterial(() => ({ ...wildsWaterOpts(W), alphaMap: tex, alphaTest: 0.5 }), [W, tex])
  return <mesh geometry={geo} material={mat} />
}

/** `off` = this tile's world offset (the group it sits in); `focus` = the keeper, in world coords. */
export function WildsScene({ W, waymarks, focus, off, infected }: { W: Wilds; waymarks: Waymark[]; focus: Focus; off: { x: number; z: number }; infected?: ReadonlySet<string> }) {
  const greg = { ...GREG_WAYMARK, y: W.heightAt(GREG_WAYMARK.x, GREG_WAYMARK.z) }
  // M44: the tile's pieces mount one per React commit, nearest tile first (shared/staged-mount.tsx); the ground has its own budget
  const pri = tilePri(focus.current, off)
  return (
    <>
      <Ground W={W} focus={focus} off={off} />
      {/* M308: the haze is one mesh per tile and fades to nothing by fogFar (fog: true), so a tile's haze wholly past the fog was
          ~130k tris of invisible layers in the Springs view: the shared fog cull (shared/fog-cull.ts) stops submitting it */}
      <Staged pri={pri + 4}><FogCull><VoidHaze W={W} off={off} /></FogCull></Staged>
      <Staged pri={pri + 2}><WaterPlane W={W} /></Staged>
      <Staged pri={pri + 3}><Ponds W={W} /></Staged>
      <Staged pri={pri + 3}><Waterfalls W={W} /></Staged>
      <Trees W={W} focus={focus} off={off} stagePri={pri} />
      <Crystals W={W} focus={focus} off={off} stagePri={pri + 1} />
      {W.meta.name === GREG_WAYMARK.tile && <WaymarkStone w={greg} greg />}
      {waymarks.filter(w => w.tile === W.meta.name).map(w => <WaymarkStone key={w.id} w={w} dark={!!infected && !isLit(w, infected)} />)}
    </>
  )
}

