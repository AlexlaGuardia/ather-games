'use client'
// BETA M254 s1 (sprites, 2026-11-28): THE EVOLUTION MOMENT, DRAWN. evolve-moment.ts is its clock; this is its look:
//  · useEvolveLook(id, look): every drawer of a keeper's spirit (SpiritOnPlanter = her planter + the follow trio + the Wilds
//    walkers, SpiritAvatar = her panel) keeps the look it was showing while the shell builds, and takes her new look at the PEAK.
//    The new glb is preloaded during the build, so the swap never drops to the Suspense orb.
//  · <EvolveFx>: inside her model's group (it walks with her): motes drawn in, a light shell in her element's colour closing round
//    her, a white flash at the peak, the shell bursting out as a ring, and her body (EvolveBody) shrinking into the shell and
//    springing out as the new form, settling at 1. Nothing is drawn when no moment plays (zero cost the rest of the time).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { ELEMENT_COLORS } from '../../spirits/spirit'
import type { SpiritLook } from './spirit-models'
import { EVOLVE_PEAK, evolveEl, evolveLook, evolveProbe, evolveT, holdsOldLook, phaseAt, subscribeEvolve } from './evolve-moment'

/** her moment is live for this id (re-renders as it begins and as it ends) */
function useEvolveLive(id: string | undefined): boolean {
  const [, bump] = useState(0)
  useEffect(() => subscribeEvolve(() => bump(v => v + 1)), [])
  const t = evolveT(id), live = t != null
  useEffect(() => {
    if (t == null) return
    const h = setTimeout(() => bump(v => v + 1), (Math.max(0, EVOLVE_PEAK - t) + 0.02) * 1000)   // re-render at the peak (the swap)
    const end = setTimeout(() => bump(v => v + 1), 3200)                                           // and once it is over
    return () => { clearTimeout(h); clearTimeout(end) }
  }, [live, id])   // eslint-disable-line react-hooks/exhaustive-deps
  return live
}

/** the look a drawer shows: the one it was showing until the peak of her moment, then `look` (her new form) for good */
export function useEvolveLook(id: string | undefined, look: SpiritLook): SpiritLook {
  useEvolveLive(id)
  const shown = useRef(look), t = evolveT(id)
  if (holdsOldLook(t)) {
    if (look.url !== shown.current.url) useGLTF.preload(look.url)
    return shown.current
  }
  if (id && t != null && look.url !== shown.current.url) { const p = evolveProbe(); p.swaps[id] = (p.swaps[id] ?? 0) + 1 }
  shown.current = look
  return look
}

const rgb = (hex: string) => new THREE.Color(hex)
const SHELL_VERT = 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }'
const SHELL_FRAG = `uniform vec3 uC; uniform float uO; uniform float uCore; uniform float uT; varying vec3 vN; varying vec3 vV;
  void main() { float f = pow(1.0 - abs(dot(vN, vV)), 2.2); float band = 0.5 + 0.5 * sin(vN.y * 14.0 - uT * 6.0);
    vec3 c = mix(uC, vec3(1.0), 0.35 + 0.65 * uCore); gl_FragColor = vec4(c, clamp((f * (0.75 + 0.25 * band) + uCore * 0.9) * uO, 0.0, 1.0)); }`
const MOTES = 28

/** her body inside the moment: shrinks into the shell with a shiver, springs out as the new form, settles at 1 */
export function EvolveBody({ id, children }: { id?: string; children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => { if (!g.current) return; const t = evolveT(id); const s = t == null ? 1 : evolveLook(t).body; g.current.scale.setScalar(s) })
  return <group ref={g}>{children}</group>
}

/** the light: drawn only while her moment plays. `h` = her height, `cy` = her middle (both in the group's units) */
export function EvolveFx({ id, h, cy }: { id?: string; h: number; cy: number }) {
  const live = useEvolveLive(id)
  return live ? <EvolveLight id={id!} h={h} cy={cy} /> : null
}

function EvolveLight({ id, h, cy }: { id: string; h: number; cy: number }) {
  const el = evolveEl(id), col = useMemo(() => rgb(el && (ELEMENT_COLORS as Record<string, string>)[el] || '#ffd36a'), [el])
  const shell = useRef<THREE.Mesh>(null), ring = useRef<THREE.Mesh>(null), motes = useRef<THREE.Points>(null), core = useRef<THREE.Mesh>(null)
  const mats = useMemo(() => {
    const sh = new THREE.ShaderMaterial({ vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uC: { value: col }, uO: { value: 0 }, uCore: { value: 0 }, uT: { value: 0 } } })
    const rg = new THREE.MeshBasicMaterial({ color: col.clone().lerp(new THREE.Color(1, 1, 1), 0.4), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })
    const co = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    const mo = new THREE.PointsMaterial({ color: col.clone().lerp(new THREE.Color(1, 1, 1), 0.5), size: Math.max(0.03, h * 0.07), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    return { sh, rg, co, mo }
  }, [col, h])
  const geo = useMemo(() => {
    const seed = Array.from({ length: MOTES }, (_, i) => ({ a: i * 2.399, y: ((i * 37) % MOTES) / MOTES, r: 0.8 + ((i * 53) % 7) / 7 * 0.7 }))
    const pts = new THREE.BufferGeometry(); pts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3))
    return { seed, pts, sphere: new THREE.SphereGeometry(1, 28, 18), ringG: new THREE.RingGeometry(0.82, 1, 48), coreG: new THREE.SphereGeometry(1, 16, 12) }
  }, [])
  useEffect(() => () => { for (const m of Object.values(mats)) m.dispose(); geo.pts.dispose(); geo.sphere.dispose(); geo.ringG.dispose(); geo.coreG.dispose() }, [mats, geo])
  useFrame(() => {
    const t = evolveT(id)
    if (t == null) return
    const L = evolveLook(t), p = evolveProbe(); p.frames[id] = (p.frames[id] ?? 0) + 1; p.phase[id] = phaseAt(t)
    const R = h * 0.62
    if (shell.current) { shell.current.scale.setScalar(R * L.shellR); mats.sh.uniforms.uO.value = L.shellO; mats.sh.uniforms.uCore.value = L.core; mats.sh.uniforms.uT.value = t }
    if (core.current) { core.current.scale.setScalar(R * (0.25 + 0.75 * L.core)); mats.co.opacity = L.core * 0.95 }
    if (ring.current) { ring.current.scale.setScalar(R * Math.max(0.01, L.ringR)); mats.rg.opacity = L.ringO }
    const a = geo.pts.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < MOTES; i++) {
      const s = geo.seed[i]
      // building: a spiral drawn in to her heart; after the peak: thrown out and falling, fading with the ring
      const out = L.building ? 0.15 + L.motes * s.r * 1.4 : 0.3 + (t - EVOLVE_PEAK) * 2.2 * s.r
      const ang = s.a + t * (L.building ? 3.2 : 0.8), y = L.building ? (s.y - 0.5) * 2 * L.motes : (s.y - 0.5) * 1.2 - (t - EVOLVE_PEAK) * 0.6
      a.setXYZ(i, Math.cos(ang) * out * R, cy + y * R, Math.sin(ang) * out * R)
    }
    a.needsUpdate = true; mats.mo.opacity = L.building ? 0.35 + 0.6 * (1 - L.motes) : L.ringO
  })
  return <group>
    <mesh ref={shell} position-y={cy} geometry={geo.sphere} material={mats.sh} renderOrder={10} />
    <mesh ref={core} position-y={cy} geometry={geo.coreG} material={mats.co} renderOrder={11} />
    <mesh ref={ring} position-y={cy} rotation-x={-Math.PI / 2} geometry={geo.ringG} material={mats.rg} renderOrder={11} />
    <points ref={motes} geometry={geo.pts} material={mats.mo} renderOrder={12} frustumCulled={false} />
  </group>
}
