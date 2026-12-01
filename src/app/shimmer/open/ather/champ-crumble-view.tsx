'use client'

// M252: the champion's infected ground and the crumble, DRAWN (the rules are champ-crumble.ts). Phone budget: one mesh per
// node for the mask (a draped grid, so the ground's rise and fall do not cut it), one instanced mesh for every crumb.
// Look: the Hollows' own goop greys (combat-layer NodeMound / design-briefs/hollows.md), no colour of their own.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Combat, Terrain } from './combat'
import type { WildsNode } from './nodes'
import { INFECT_R, WAVE_K, maskProg, crumblePhase, CRUMBLE } from './champ-crumble'

/** what was actually DRAWN (checks read it: a slow box shoots fewer frames than a crumble lasts) */
export const CRUMBLE_SEEN = { maskFrames: 0, maskProgMax: 0, maskMidFrames: 0, bodyMinScale: 1, bitFrames: 0 }

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const FRAG = /* glsl */`
varying vec2 vUv;
uniform float uProg; uniform float uTime;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 q = vUv * 2.0 - 1.0; float r = length(q);
  float n = noise(vUv * 9.0 + uTime * 0.03) * 0.6 + noise(vUv * 27.0) * 0.4;
  float edge = 1.0 - smoothstep(0.7, 1.0, r + (n - 0.5) * 0.22);   // a ragged rim, sprayed on, not a disc
  if (edge <= 0.0) discard;
  float d = r + (n - 0.5) * 0.35 - uProg * ${WAVE_K.toFixed(2)};   // the crumble front, out from the node
  if (uProg > 0.0 && d < 0.0) discard;
  float rim = uProg > 0.0 ? 1.0 - smoothstep(0.0, 0.07, d) : 0.0;  // the evaporating edge, lit pale
  float blot = smoothstep(0.35, 0.78, n);
  vec3 col = mix(vec3(0.15, 0.155, 0.17), vec3(0.30, 0.31, 0.325), blot);
  col = mix(col, vec3(0.80, 0.81, 0.83), rim);
  float a = edge * (0.48 + 0.3 * blot);
  a = max(a, rim * 0.85 * edge) * (1.0 - smoothstep(0.88, 1.0, uProg));
  gl_FragColor = vec4(col, a);
}`

/** The infected mask round one node: a 2R grid draped on the ground. Shows while the node is not cleared, and while its
 *  crumble runs. */
/** The mask's material. Exported for warm-proxies.tsx (M44: same shader source = same program). */
export const infectMaskMaterial = () => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uProg: { value: 0 }, uTime: { value: 0 } },
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })

export function InfectMask({ n, T, c, cleared }: { n: WildsNode; T: Terrain; c: React.MutableRefObject<Combat>; cleared: (id: string) => boolean }) {
  const mesh = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(INFECT_R * 2, INFECT_R * 2, 24, 24)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position as THREE.BufferAttribute, y0 = T.heightAt(n.x, n.z)
    for (let i = 0; i < pos.count; i++) pos.setY(i, T.heightAt(n.x + pos.getX(i), n.z + pos.getZ(i)) - y0 + 0.14)
    pos.needsUpdate = true; g.computeBoundingSphere()
    return g
  }, [n.x, n.z, T])
  const mat = useMemo(infectMaskMaterial, [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame(({ clock }) => {
    const m = mesh.current; if (!m) return
    const cr = c.current.crumbles?.find(k => k.nodeId === n.id)
    const prog = cr ? maskProg(cr) : 0
    m.visible = cr ? prog < 1 : !cleared(n.id)
    mat.uniforms.uProg.value = prog; mat.uniforms.uTime.value = clock.elapsedTime
    if (m.visible) { CRUMBLE_SEEN.maskFrames++; if (cr) { CRUMBLE_SEEN.maskProgMax = Math.max(CRUMBLE_SEEN.maskProgMax, prog); if (prog > 0.1 && prog < 0.9) CRUMBLE_SEEN.maskMidFrames++ } }
  })
  return <mesh ref={mesh} geometry={geo} material={mat} position={[n.x, T.heightAt(n.x, n.z), n.z]} renderOrder={1} />
}

/** Wraps one Hollow's body: while it crumbles it slumps and narrows round its own feet (the body's own pose runs on inside). */
export function CrumbleWrap({ c, id, children }: { c: React.MutableRefObject<Combat>; id: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const m = useMemo(() => ({ a: new THREE.Matrix4(), b: new THREE.Matrix4(), s: new THREE.Matrix4() }), [])
  useFrame(({ clock }) => {
    const G = g.current; if (!G) return
    const h = c.current.hollows.find(x => x.id === id), p = h ? crumblePhase(h) : null
    if (!h || p === null || (h.crumble ?? 0) < 0) {
      // the front not yet here: a shiver; untouched: identity
      if (h && h.crumble !== undefined) { const j = Math.sin(clock.elapsedTime * 40 + id) * 0.04; m.a.makeTranslation(j, 0, 0); G.matrix.copy(m.a) } else G.matrix.identity()
      G.matrixWorldNeedsUpdate = true; return
    }
    const e = p * p * (3 - 2 * p), sy = Math.max(0.02, 1 - e * 0.98), sx = 1 + e * 0.35 + Math.sin(clock.elapsedTime * 23 + id) * 0.05 * (1 - e)
    m.a.makeTranslation(h.x, h.y, h.z); m.s.makeScale(sx * (1 - e * 0.5), sy, sx * (1 - e * 0.5)); m.b.makeTranslation(-h.x, -h.y - e * 0.15, -h.z)
    G.matrix.copy(m.a).multiply(m.s).multiply(m.b); G.matrixWorldNeedsUpdate = true
    CRUMBLE_SEEN.bodyMinScale = Math.min(CRUMBLE_SEEN.bodyMinScale, sy)
  })
  return <group ref={g} matrixAutoUpdate={false}>{children}</group>
}

const BITS = 8, BIT_CAP = 160
/** The crumbs: each crumbling Hollow sheds BITS grey bits that fall and scatter from its body over its dissolve. */
export function CrumbleBits({ c }: { c: React.MutableRefObject<Combat> }) {
  const im = useRef<THREE.InstancedMesh>(null)
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), e: new THREE.Euler() }), [])
  useFrame(() => {
    const M = im.current; if (!M) return
    let n = 0
    for (const h of c.current.hollows) {
      const p = crumblePhase(h); if (p === null || (h.crumble ?? 0) < 0 || p >= 1) continue
      for (let k = 0; k < BITS && n < BIT_CAP; k++, n++) {
        const a = (k / BITS) * Math.PI * 2 + h.id * 1.7, sp = 0.5 + ((h.id * 7 + k * 13) % 10) / 12, y0 = 0.25 + (k % 4) * 0.35
        const fall = Math.max(0, y0 + 1.2 * p - 4.5 * p * p)
        tmp.p.set(h.x + Math.cos(a) * sp * p * 1.4, h.y + fall, h.z + Math.sin(a) * sp * p * 1.4)
        tmp.q.setFromEuler(tmp.e.set(p * 5 + k, p * 3 + a, 0)); tmp.s.setScalar(Math.max(0.01, (1 - p) * (0.7 + (k % 3) * 0.25)))
        tmp.m.compose(tmp.p, tmp.q, tmp.s); M.setMatrixAt(n, tmp.m)
      }
    }
    M.count = n; M.instanceMatrix.needsUpdate = true
    if (n) CRUMBLE_SEEN.bitFrames++
  })
  return (
    <instancedMesh ref={im} args={[undefined, undefined, BIT_CAP]} frustumCulled={false}>
      <icosahedronGeometry args={[0.13, 0]} /><meshPhongMaterial color="#3a3c40" emissive="#55585b" specular="#eef3f6" shininess={70} flatShading />
    </instancedMesh>
  )
}

/** the probe (__ather.infection): every mask's state and every crumbling Hollow's phase */
export function infectionProbe(c: Combat, nodes: WildsNode[], cleared: (id: string) => boolean) {
  return {
    r: INFECT_R, dials: { ...CRUMBLE },
    masks: nodes.map(n => { const cr = c.crumbles?.find(k => k.nodeId === n.id); return { node: n.id, x: n.x, z: n.z, shown: cr ? maskProg(cr) < 1 : !cleared(n.id), prog: cr ? maskProg(cr) : null, took: cr?.n ?? null } }),
    crumbling: c.hollows.filter(h => h.crumble !== undefined).map(h => ({ id: h.id, phase: crumblePhase(h), x: h.x, z: h.z })),
    drops: c.crumbleDrops ?? 0, seen: { ...CRUMBLE_SEEN },
  }
}
