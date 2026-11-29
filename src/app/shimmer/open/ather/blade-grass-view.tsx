'use client'
// ── BETA M285: the blade-grass patch, drawn (blade-grass.ts = the pure half) ───────────────────────────────────────────────────
// ONE draw call: an InstancedBufferGeometry of 3-triangle blades on a Lambert material (scene light, fog and the hour as usual),
// opaque and double-sided. The CPU lays the blades round the keeper every RELAY metres; everything that moves is in the vertex
// shader: the sink-into-the-ground fade round the LIVE keeper position, wind sway, bend away from the keeper, and the trail (the
// last few footfalls flatten and darken the blades, recovering over TRAIL_LIFE s; a uniform array, no render target).

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useIsOwner } from '@/app/_components/useIsOwner'
import { BLADE_IDX, BLADE_POS, FADE0, FADE1, MAX_BLADES, RELAY, TRAIL_LIFE, TRAIL_N, TRAIL_STEP, grassDensity, grassMode, layBlades, pushTrail } from './blade-grass'
import { BIOME } from './wilds'
import { pathDistance, PATH_HALF, type Network } from './network'
import { SETTLEMENT } from './first-settlement'
import type { WildsWorld } from './wilds-world'

const VERT_HEAD = /* glsl */ `
attribute vec4 aA;
attribute vec4 aB;
uniform float uTime;
uniform vec3 uKeeper;
uniform vec3 uTrail[${TRAIL_N}];
uniform vec3 uBase;
uniform vec3 uTip;
uniform vec3 uGround;
varying vec3 vGc;
`
const VERT_BODY = /* glsl */ `
float gt = position.y;
vec2 rel = aA.xz - uKeeper.xz;
float kd = length(rel);
float fade = (1.0 - smoothstep(${FADE0.toFixed(2)}, ${FADE1.toFixed(2)}, kd)) * aB.w;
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
vec3 gc = mix(uBase, uTip, gt) * (0.86 + 0.28 * aB.z);
gc = mix(gc, gc * 0.62, trod);
vGc = mix(uGround, gc, smoothstep(0.0, 0.7, fade));
`

/** nothing aims at grass (the blades sit far from the base geometry's bounds, so a raycast would be wrong anyway) */
const NO_RAY = () => {}

function bladeMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  const u = {
    uTime: { value: 0 }, uKeeper: { value: new THREE.Vector3() },
    uTrail: { value: Array.from({ length: TRAIL_N }, () => new THREE.Vector3(0, 0, -99)) },
    uBase: { value: new THREE.Color('#5f8f45') }, uTip: { value: new THREE.Color('#c9dd86') }, uGround: { value: new THREE.Color('#9cc46a') },
  }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u)
    sh.vertexShader = VERT_HEAD + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', VERT_BODY)
    sh.fragmentShader = 'varying vec3 vGc;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vGc;')
  }
  m.customProgramCacheKey = () => 'm285-blades'
  return { m, u }
}

export function BladeGrass({ density, ground, grows, focus }: {
  density: number
  ground: (x: number, z: number) => number
  /** may grass root here (biome, path, settlement); asked once per metre cell and cached */
  grows: (x: number, z: number) => boolean
  focus: React.MutableRefObject<{ x: number; z: number }>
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
  const last = useRef({ x: Infinity, z: Infinity, d: 0 })
  const cache = useRef(new Map<number, boolean>())
  const trail = useMemo(() => ({ a: new Float32Array(TRAIL_N * 3).fill(-99), head: 0, x: Infinity, z: Infinity }), [])
  const n = useRef(0)
  const t0 = useMemo(() => performance.now(), [])
  // the check's hook: how many blades stand, and the lay's centre
  useEffect(() => {
    const g = window as unknown as { __grass?: unknown }
    g.__grass = { blades: () => n.current, at: () => ({ x: last.current.x, z: last.current.z }), density: () => density }
    return () => { delete g.__grass }
  }, [density])
  useEffect(() => { cache.current.clear(); last.current.x = Infinity }, [grows])

  useFrame(() => {
    const f = focus.current, me = mesh.current
    if (!me) return
    const time = (performance.now() - t0) / 1000
    if (density !== last.current.d || Math.hypot(f.x - last.current.x, f.z - last.current.z) >= RELAY) {
      last.current = { x: f.x, z: f.z, d: density }
      const C = cache.current
      const cached = (x: number, z: number) => {
        const k = Math.floor(x) * 100003 + Math.floor(z)
        let v = C.get(k)
        if (v === undefined) { v = grows(Math.floor(x) + 0.5, Math.floor(z) + 0.5); if (C.size > 20000) C.clear(); C.set(k, v) }
        return v
      }
      n.current = layBlades(f.x, f.z, density, ground, cached, buf, MAX_BLADES)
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

/** the page's one line: the Wilds patch, owner preview by default (?grass=blades for anyone, ?grass=off to hide, ?grassd= density) */
export function WildsBladeGrass({ ww, net, focus }: { ww: WildsWorld; net: Network | null; focus: React.MutableRefObject<{ x: number; z: number }> }) {
  const owner = useIsOwner()
  const mode = typeof window === 'undefined' ? 'off' : grassMode(location.search, owner)
  const density = typeof window === 'undefined' ? 1 : grassDensity(location.search)
  const grows = useMemo(() => (x: number, z: number) => {
    const b = ww.biomeAt(x, z)
    if (b !== BIOME.meadow && b !== BIOME.woods) return false
    if (Math.hypot(x - SETTLEMENT.x, z - SETTLEMENT.z) < SETTLEMENT.r + 3) return false
    return !net || pathDistance(net, x, z, PATH_HALF + 1) > PATH_HALF + 0.4
  }, [ww, net])
  if (mode === 'off') return null
  return <BladeGrass density={density} ground={ww.heightAt} grows={grows} focus={focus} />
}
