'use client'
// ── BETA M285: the blade grass, drawn (blade-grass.ts = the pure half) · ★ s2: Wilds-wide on grassy ground, public, self-limiting ──
// ONE draw call: an InstancedBufferGeometry of 3-triangle blades on a Lambert material (scene light, fog and the hour as usual),
// opaque and double-sided. The CPU lays the blades round the keeper every RELAY metres; everything that moves is in the vertex
// shader: the sink-into-the-ground fade round the LIVE keeper position, wind sway, bend away from the keeper, and the trail (the
// last few footfalls flatten and darken the blades, recovering over TRAIL_LIFE s; a uniform array, no render target).

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BLADE_IDX, BLADE_POS, FADE0, FADE1, MAX_BLADES, RELAY, SOIL, TRAIL_LIFE, TRAIL_N, TRAIL_STEP, govern, grassDensity, tierGrassMode, layBlades, newGov, pushTrail, soilFor, startDensity } from './blade-grass'
import { BIOME } from './wilds'
import { pathDistance, tentsOf, PATH_HALF, SETTLEMENT_CLEAR, FAIR_CLEAR, type Network } from './network'
import { LINGSTON_CLEARING, LINGSTON_CLEAR } from './lingston'
import { SETTLEMENT } from './first-settlement'
import { settlementSolids } from './settlement-lots'
import { tileOf, zonesOf, type WildsWorld } from './wilds-world'
import type { Zone } from './forestry'
import { P } from './palette'
import { loadGfx } from '../../play3d/gfx'
import { useQualityTier, LEVERS } from '../shared/quality'   // BETA M310
import { useAutoQuality } from '../shared/quality-auto'

const VERT_HEAD = /* glsl */ `
attribute vec4 aA;
attribute vec4 aB;
uniform float uTime;
uniform vec3 uKeeper;
uniform vec3 uTrail[${TRAIL_N}];
uniform vec3 uBase;
uniform vec3 uTip;
uniform vec3 uMeadow;
uniform vec3 uWoods;
varying vec3 vGc;
`
const VERT_BODY = /* glsl */ `
float gt = position.y;
vec2 rel = aA.xz - uKeeper.xz;
float kd = length(rel);
float fade = 1.0 - smoothstep(${FADE0.toFixed(2)}, ${FADE1.toFixed(2)}, kd);
vec3 soil = aB.w > 1.5 ? uWoods : uMeadow;
float bh = aB.x * fade;
float bw = aB.y * mix(0.45, 1.0, fade);
float cy = cos(aA.w), sy = sin(aA.w);
vec2 across = vec2(cy, sy);
vec2 facing = vec2(-sy, cy);
vec2 bend = facing * 0.2;
float ph = uTime * 1.6 + aA.x * 0.31 + aA.z * 0.23;
float gust = sin(ph) * 0.6 + sin(ph * 2.3 + aA.z * 0.7) * 0.25 + 0.2;
bend += vec2(0.85, 0.5) * gust * 0.32;
vec2 away = kd > 0.001 ? rel / kd : facing;
float kpush = 1.0 - smoothstep(0.35, 1.5, kd);
bend += away * kpush * 1.2;
float trod = 0.0;
for (int k = 0; k < ${TRAIL_N}; k++) {
  vec3 tr = uTrail[k];
  float age = uTime - tr.z;
  if (age < 0.0 || age > ${TRAIL_LIFE.toFixed(1)}) continue;
  vec2 dv = aA.xz - tr.xy;
  float dd = length(dv);
  float s = (1.0 - smoothstep(0.2, 0.8, dd)) * (1.0 - age / ${TRAIL_LIFE.toFixed(1)});
  if (s > trod) { trod = s; bend += (dd > 0.001 ? dv / dd : facing) * s * 1.3; }
}
float bt = gt * gt;
vec3 transformed = vec3(
  aA.x + across.x * position.x * bw + bend.x * bt * bh,
  aA.y + gt * bh / sqrt(1.0 + dot(bend, bend) * bt),
  aA.z + across.y * position.x * bw + bend.y * bt * bh);
vec3 gc = mix(mix(uBase, soil * 0.7, 0.55), mix(uTip, soil, 0.45), gt) * (0.86 + 0.28 * aB.z);
gc = mix(gc, gc * 0.62, trod);
vGc = mix(soil, gc, smoothstep(0.0, 0.7, fade));
`

/** nothing aims at grass (the blades sit far from the base geometry's bounds, so a raycast would be wrong anyway) */
const NO_RAY = () => {}

function bladeMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  const u = {
    uTime: { value: 0 }, uKeeper: { value: new THREE.Vector3() },
    uTrail: { value: Array.from({ length: TRAIL_N }, () => new THREE.Vector3(0, 0, -99)) },
    uBase: { value: new THREE.Color('#5f8f45') }, uTip: { value: new THREE.Color('#c9dd86') },
    // the ground's mean colour per soil (wilds-scene.tsx chunkGeometry: meadow = grass lerped to grassHi and a touch of gold; woods)
    uMeadow: { value: P.grass.clone().lerp(P.grassHi, 0.22).lerp(P.gold, 0.07) }, uWoods: { value: P.woods.clone().lerp(P.woodsHi, 0.25) },
  }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u)
    sh.vertexShader = VERT_HEAD + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', VERT_BODY)
    sh.fragmentShader = 'varying vec3 vGc;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vGc;')
  }
  m.customProgramCacheKey = () => 'm285-blades-s2'
  return { m, u }
}

export function BladeGrass({ density: pinned, ground, soil, focus, probe }: {
  /** a pinned density (?grassd=), or null = start from the quality pick and step down on sustained low fps */
  density: number | null
  ground: (x: number, z: number) => number
  /** what the ground under a point grows (SOIL); asked once per metre cell and cached */
  soil: (x: number, z: number) => number
  focus: React.MutableRefObject<{ x: number; z: number }>
  /** the check's extra hooks (where the nearest pond / road / Scald square is) */
  probe?: Record<string, unknown>
}) {
  const { geo, buf, attr } = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(BLADE_POS, 3))
    g.setIndex(BLADE_IDX)
    const b = new Float32Array(MAX_BLADES * 8), ib = new THREE.InstancedInterleavedBuffer(b, 8)
    ib.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aA', new THREE.InterleavedBufferAttribute(ib, 4, 0))
    g.setAttribute('aB', new THREE.InterleavedBufferAttribute(ib, 4, 4))
    g.instanceCount = 0
    return { geo: g, buf: b, attr: ib }
  }, [])
  const mat = useMemo(bladeMaterial, [])
  useEffect(() => () => { geo.dispose(); mat.m.dispose() }, [geo, mat])
  const mesh = useRef<THREE.Mesh>(null)
  const last = useRef({ x: Infinity, z: Infinity, d: -1 })
  const cache = useRef(new Map<number, number>())
  const trail = useMemo(() => ({ a: new Float32Array(TRAIL_N * 3).fill(-99), head: 0, x: Infinity, z: Infinity }), [])
  const n = useRef(0)
  const t0 = useMemo(() => performance.now(), [])
  const gov = useMemo(() => newGov(pinned ?? startDensity(loadGfx().shadows), 0), [pinned])
  const prev = useRef(0)
  const soilCached = useMemo(() => (x: number, z: number) => {
    const C = cache.current, fx = Math.floor(x), fz = Math.floor(z), k = fx * 100003 + fz
    let v = C.get(k)
    if (v === undefined) { v = soil(fx + 0.5, fz + 0.5); if (C.size > 40000) C.clear(); C.set(k, v) }
    return v
  }, [soil])
  // the check's hook: how many blades stand (and near a point), the lay's centre, the density in use, the mask
  useEffect(() => {
    const g = window as unknown as { __grass?: unknown }
    g.__grass = {
      blades: () => n.current, at: () => ({ x: last.current.x, z: last.current.z }), density: () => gov.d, pinned: () => pinned, steps: () => gov.steps,
      near: (x: number, z: number, r: number) => { let c = 0; for (let i = 0; i < n.current; i++) if (Math.hypot(buf[i * 8] - x, buf[i * 8 + 2] - z) <= r) c++; return c },
      soil: (x: number, z: number) => soil(x, z),
      ...probe,
      audit: () => (probe?.audit as ((b: Float32Array, n: number) => unknown) | undefined)?.(buf, n.current),
    }
    return () => { delete g.__grass }
  }, [gov, pinned, buf, soil, probe])
  useEffect(() => { cache.current.clear(); last.current.x = Infinity }, [soil])

  useFrame(() => {
    const f = focus.current, me = mesh.current
    if (!me) return
    const now = performance.now(), time = (now - t0) / 1000
    const dt = prev.current ? (now - prev.current) / 1000 : 0; prev.current = now
    const d = pinned ?? govern(gov, document.visibilityState === 'visible' ? dt : 0, time)
    if (d !== last.current.d || Math.hypot(f.x - last.current.x, f.z - last.current.z) >= RELAY) {
      last.current = { x: f.x, z: f.z, d }
      n.current = layBlades(f.x, f.z, d, ground, soilCached, buf, MAX_BLADES)
      geo.instanceCount = n.current
      attr.needsUpdate = true
      attr.updateRanges.length = 0; attr.addUpdateRange(0, n.current * 8)
    }
    me.visible = n.current > 0
    if (!me.visible) return
    if (Math.hypot(f.x - trail.x, f.z - trail.z) >= TRAIL_STEP) { trail.head = pushTrail(trail.a, trail.head, f.x, f.z, time); trail.x = f.x; trail.z = f.z }
    const u = mat.u
    u.uTime.value = time
    u.uKeeper.value.set(f.x, 0, f.z)
    for (let k = 0; k < TRAIL_N; k++) u.uTrail.value[k].set(trail.a[k * 3], trail.a[k * 3 + 1], trail.a[k * 3 + 2])
  })

  return <mesh ref={mesh} name="m285-blade-grass" geometry={geo} material={mat.m} frustumCulled={false} visible={false} raycast={NO_RAY} />
}

/** the page's one line: blade grass round the keeper anywhere in the Wilds, PINNED off for everyone (Alex 11-30): ?grass=blades shows it, ?grassd= pins the
 *  density). The soil mask reads what the world already knows: biome, the zone square, the tile's water level + painted ponds, the
 *  void, the path network's paths / settlements / fair tents / Lingston, and the standing settlement buildings. */
export function WildsBladeGrass({ ww, net, focus }: { ww: WildsWorld; net: Network | null; focus: React.MutableRefObject<{ x: number; z: number }> }) {
  useAutoQuality()   // M310: Auto's fps sample runs in the Wilds (this component is the Wilds' one always-mounted Canvas child)
  const tier = useQualityTier()
  const mode = typeof window === 'undefined' ? 'off' : tierGrassMode(location.search, LEVERS[tier].grass)
  const density = typeof window === 'undefined' ? null : grassDensity(location.search)
  const soil = useMemo(() => {
    const zoneFns = new Map<string, (i: number, j: number) => Zone>()
    const discs: [number, number, number][] = [[SETTLEMENT.x, SETTLEMENT.z, SETTLEMENT.r + 3], [LINGSTON_CLEARING.x, LINGSTON_CLEARING.z, LINGSTON_CLEAR]]
    if (net) {
      for (const st of net.settlements) discs.push([st.x, st.z, SETTLEMENT_CLEAR])
      for (const t of tentsOf(net)) discs.push([t.x, t.z, FAIR_CLEAR])
    }
    return (x: number, z: number): number => {
      const p = ww.tileAtPoint(x, z); if (!p) return SOIL.none
      const W = p.W, lx = x - p.ox, lz = z - p.oz, y = W.heightAt(lx, lz)
      if (!Number.isFinite(y)) return SOIL.none
      const b = W.biomeAt(lx, lz)
      if (b !== BIOME.meadow && b !== BIOME.woods) return SOIL.none   // cheap first: most bare ground ends here
      const { nx, cell, sizeX, sizeZ } = W.meta
      const ci = Math.floor((lx + sizeX / 2) / cell), cj = Math.floor((lz + sizeZ / 2) / cell)
      if (W.voided?.[cj * (nx - 1) + ci]) return SOIL.none
      let wet = y <= W.meta.waterY + 0.05
      if (!wet && W.pondBoxes) for (const q of W.pondBoxes) if (lx >= q.x0 && lx <= q.x1 && lz >= q.z0 && lz <= q.z1 && q.y1 >= y - 0.05) { wet = true; break }
      const t = ww.at(tileOf(x, z).tx, tileOf(x, z).ty)
      let zone: Zone = 'meadows'
      if (t) {
        let zf = zoneFns.get(t.name); if (!zf) { zf = zonesOf(ww, t.name); zoneFns.set(t.name, zf) }
        zone = zf(Math.min(4, Math.floor((lx + 500) / 200)), Math.min(4, Math.floor((lz + 500) / 200)))
      }
      let cleared = discs.some(([cx, cz, r]) => (x - cx) * (x - cx) + (z - cz) * (z - cz) < r * r)
      if (!cleared && net) cleared = pathDistance(net, x, z, PATH_HALF + 2) <= PATH_HALF + 1.1   // asked at the metre cell's centre: + 0.71 so no blade in the cell reaches the ribbon
      if (!cleared) cleared = settlementSolids(x - 0.5, z - 0.5, x + 0.5, z + 0.5).length > 0
      return soilFor(b, zone, wet, cleared)
    }
  }, [ww, net])
  // the check's finder: the nearest painted pond cell, path point, open-water point and Scald square to (x, z)
  const probe = useMemo(() => ({
    spots: (x: number, z: number) => {
      let pond: { x: number; z: number } | null = null, pd = Infinity
      for (const [name, W] of ww.loaded) {
        const o = ww.offsetOf(name), { cell, sizeX, sizeZ } = W.meta
        for (const c of W.ponds ?? []) { const px = o.x + c.i * cell - sizeX / 2 + cell / 2, pz = o.z + c.j * cell - sizeZ / 2 + cell / 2, d = Math.hypot(px - x, pz - z); if (d < pd) { pd = d; pond = { x: px, z: pz } } }
      }
      let road: { x: number; z: number } | null = null, rd = Infinity
      for (const pa of net?.paths ?? []) for (let k = 1; k < pa.pts.length; k++) {
        const [ax, az] = pa.pts[k - 1], [bx, bz] = pa.pts[k], mx = (ax + bx) / 2, mz = (az + bz) / 2, d = Math.hypot(mx - x, mz - z)
        if (d < rd && d > 30) { rd = d; road = { x: mx, z: mz } }   // past the keeper's own settlement green
      }
      let water: { x: number; z: number } | null = null
      for (let r = 4; r < 400 && !water; r += 4) for (let a = 0; a < 64; a++) {
        const wx = x + Math.cos(a / 64 * Math.PI * 2) * r, wz = z + Math.sin(a / 64 * Math.PI * 2) * r
        if (ww.tileAtPoint(wx, wz) && ww.biomeAt(wx, wz) === BIOME.water) { water = { x: wx, z: wz }; break }
      }
      let scald: { x: number; z: number } | null = null, sd = Infinity
      for (const t of ww.index.tiles) for (const nd of t.nodes) if (nd.zone === 'arid') {
        const sx = t.tx * 1000 - 400 + nd.i * 200, sz = t.ty * 1000 - 400 + nd.j * 200, d = Math.hypot(sx - x, sz - z)
        if (d < sd) { sd = d; scald = { x: sx, z: sz } }
      }
      let springs: { x: number; z: number } | null = null, pd2 = Infinity
      for (const t of ww.index.tiles) for (const nd of t.nodes) if (nd.zone === 'springs') {
        const sx = t.tx * 1000 - 400 + nd.i * 200, sz = t.ty * 1000 - 400 + nd.j * 200, d = Math.hypot(sx - x, sz - z)
        if (d < pd2) { pd2 = d; springs = { x: sx, z: sz } }
      }
      // the map edge: the keeper's tile row, the westmost land tile's westmost node (index node x/z are tile-local, on land)
      const ty = tileOf(x, z).ty, row = ww.index.tiles.filter(t => t.ty === ty && t.nodes.length)
      const wt = row.length ? row.reduce((a, b) => (b.tx < a.tx ? b : a)) : null
      const wn = wt ? wt.nodes.reduce((a, b) => (b.x < a.x ? b : a)) : null
      const edge = wt && wn ? { x: wt.tx * 1000 + wn.x, z: wt.ty * 1000 + wn.z } : null
      return { pond, road, water, scald, springs, edge }
    },
    // the check's second instrument: the laid blades read against the WORLD (not the mask): any on water / under a pond, on a
    // path's ribbon, in a Scald or caverns square, or on non-grass biome
    audit: (b: Float32Array, n: number) => {
      const r = { blades: n, wet: 0, road: 0, scald: 0, bare: 0 }
      for (let i = 0; i < n; i++) {
        const x = b[i * 8], z = b[i * 8 + 2], p = ww.tileAtPoint(x, z); if (!p) { r.bare++; continue }
        const bio = ww.biomeAt(x, z), y = ww.heightAt(x, z)
        if (bio === BIOME.water || y <= p.W.meta.waterY - 0.05 || (p.W.pondBoxes ?? []).some(q => x - p.ox >= q.x0 && x - p.ox <= q.x1 && z - p.oz >= q.z0 && z - p.oz <= q.z1 && q.y1 >= y)) r.wet++
        if (bio !== BIOME.meadow && bio !== BIOME.woods) r.bare++
        if (net && pathDistance(net, x, z, PATH_HALF) < PATH_HALF) r.road++
        const t = ww.at(tileOf(x, z).tx, tileOf(x, z).ty), zn = t && zonesOf(ww, t.name)(Math.min(4, Math.floor((x - p.ox + 500) / 200)), Math.min(4, Math.floor((z - p.oz + 500) / 200)))
        if (zn === 'arid' || zn === 'caverns') r.scald++
      }
      return r
    },
  }), [ww, net])
  if (mode === 'off') return null
  return <BladeGrass density={density} ground={ww.heightAt} soil={soil} focus={focus} probe={probe} />
}
