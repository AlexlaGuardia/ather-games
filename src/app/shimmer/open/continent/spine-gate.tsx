'use client'
// ── ACT 4 OF THE SPINE: THE RUNE HOLD GATE (BETA M402 s4). Ruling (athernyx af389ff): the Rune Hold gate is the square's Ather gate,
// a travelers' shortcut between towns; the KEEPER'S BLOOD opens it, into the Moonwell Glade (why Greg is surprised, T11).
// Drawn only for a keeper on the spine (?spine=1) from act 4 (shared/spine.ts gateOpens). On foot within GATE_REACH of the
// square's gate spot (the s3 'rune-gate' marker spot): the prompt; E = through: /shimmer/open/ather?spinegate=1 (the Ather page
// lands the keeper in the Glade, records glade:arrive, and Greg's T11 opens). Off the spine nothing here mounts.
// THE MODEL (M402 gate slice): canon gates.md › What a gate LOOKS like (08-24): the square's public landing is a FRAMED doorway,
// the frame is the tuning (an arch, a plinth), and the gate itself is a SHIMMERING SPIRAL standing in the frame. How the frame is
// modelled + spiral colour/geometry = Jin's build: a stepped stone plinth, two posts, a voussoir arch with a keystone, plain carved
// slots, and a turning spiral (one shader disc). Code-built, no light added (a new light recompiles every material). No colliders.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { gateOpens } from '../shared/spine'
import { getSpine } from '../shared/spine-store'
import { GATE_PROMPT } from '../shared/spine-gate-lines'
/** the E-prompt row while the keeper stands in the gate (continent/page.tsx prompts) */
export const GATE_E = `E · ${GATE_PROMPT}`

/** how near (m) the gate's spot E works */
export const GATE_REACH = 6
export const GATE_URL = '/shimmer/open/ather?spinegate=1'
/** BETA M546: standing this near the gate's spot (m) the prompt shows whatever the camera faces (the keeper is IN the gate) */
export const GATE_IN = 2.5
/** BETA M546: a projected point (NDC) is in frame: in front of the camera, inside the middle 90% of the screen across */
export const gateInFrame = (p: { x: number; y: number; z: number }): boolean => p.z > -1 && p.z < 1 && Math.abs(p.x) <= 0.9 && Math.abs(p.y) <= 1

/** the gate's frame (m): posts' inner half-gap, post height above the plinth, plinth height. The arch springs at PLINTH + POST_H. */
export const GATE_FRAME = { half: 2.9, post: 1.1, postH: 5.2, plinth: 0.7, depth: 1.1 } as const
/** the spiral's centre height over the plinth and radius (fills the opening below the arch's crown) */
export const SPIRAL = { y: 4.3, r: 2.75 } as const

type RoadLike = { pts: ArrayLike<number>[] }
/** which way the gate faces: toward the nearest road point (the way travelers come in), as a rotation-y for local +z.
 *  0 when no road lies within 80 m. */
export function gateFace(at: { x: number; z: number }, roads: readonly RoadLike[]): number {
  let best = Infinity, dx = 0, dz = 0
  for (const r of roads) for (const q of r.pts) {
    const ex = q[0] - at.x, ez = q[1] - at.z, d = Math.hypot(ex, ez)
    if (d > 0.5 && d < best) { best = d; dx = ex; dz = ez }
  }
  return best <= 80 ? Math.atan2(dx, dz) : 0
}

/** the arch's stones: n voussoirs over a half circle of radius rad (centre at the springing line), keystone in the middle */
export function archStones(rad: number, n = 9): { x: number; y: number; rot: number; w: number; key: boolean }[] {
  const out: { x: number; y: number; rot: number; w: number; key: boolean }[] = []
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (i + 0.5) / n
    out.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad, rot: a - Math.PI / 2, w: (Math.PI * rad) / n * 0.94, key: i === (n - 1) / 2 })
  }
  return out
}

const SPIRAL_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
// a few arms wound in toward a bright eye, turning; soft edge so it reads as held light, not a disc
const SPIRAL_FRAG = `uniform float uT; uniform vec3 uA; uniform vec3 uB; varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float th = atan(p.y, p.x);
  float arm = 0.5 + 0.5 * sin(3.0 * th + 9.0 * log(r + 0.04) - uT * 1.6);
  arm = smoothstep(0.35, 0.95, arm);
  float eye = smoothstep(0.32, 0.0, r);
  float edge = smoothstep(1.0, 0.72, r);
  float shim = 0.85 + 0.15 * sin(uT * 3.1 + r * 14.0);
  vec3 col = mix(uA, uB, clamp(eye + arm * 0.35, 0.0, 1.0));
  float a = (0.18 + arm * 0.55 + eye * 0.7) * edge * shim;
  gl_FragColor = vec4(col, a);
}`

const STONE = '#b3a78f', STONE_DARK = '#958a74', SLOT = '#9fe6c8'

/** the framed gate, local +z = its face. Pure three.js; `spiral` is the turning disc's material (useFrame ticks uT). */
function GateModel({ spiral }: { spiral: THREE.ShaderMaterial }) {
  const F = GATE_FRAME, px = F.half + F.post / 2, spring = F.plinth + F.postH
  const stones = useMemo(() => archStones(px), [px])
  const stone = useMemo(() => new THREE.MeshLambertMaterial({ color: STONE, flatShading: true }), [])
  const dark = useMemo(() => new THREE.MeshLambertMaterial({ color: STONE_DARK, flatShading: true }), [])
  const slot = useMemo(() => new THREE.MeshBasicMaterial({ color: SLOT, toneMapped: false }), [])
  useEffect(() => () => { stone.dispose(); dark.dispose(); slot.dispose() }, [stone, dark, slot])
  return (
    <group name="spine-gate-model">
      {/* two steps of plinth */}
      <mesh material={dark} position-y={F.plinth * 0.25}><boxGeometry args={[px * 2 + 3.2, F.plinth * 0.5, F.depth + 3.4]} /></mesh>
      <mesh material={stone} position-y={F.plinth * 0.75}><boxGeometry args={[px * 2 + 1.8, F.plinth * 0.5, F.depth + 1.8]} /></mesh>
      {[-1, 1].map(sd => (
        <group key={sd} position-x={sd * px}>
          <mesh material={dark} position-y={F.plinth + 0.25}><boxGeometry args={[F.post + 0.35, 0.5, F.depth + 0.35]} /></mesh>
          <mesh material={stone} position-y={F.plinth + F.postH / 2}><boxGeometry args={[F.post, F.postH, F.depth]} /></mesh>
          <mesh material={dark} position-y={spring - 0.12}><boxGeometry args={[F.post + 0.25, 0.24, F.depth + 0.25]} /></mesh>
          {/* plain carved slots down each post's two faces, lit by the gate's note */}
          {[0, 1, 2].map(k => [1, -1].map(fz => (
            <mesh key={`${k}${fz}`} material={slot} position={[0, F.plinth + 1.3 + k * 1.25, fz * (F.depth / 2 + 0.01)]}>
              <boxGeometry args={[0.16, 0.7, 0.02]} />
            </mesh>
          )))}
        </group>
      ))}
      {/* the arch: voussoirs over the posts, keystone proud and lit */}
      <group position-y={spring}>
        {stones.map((v, i) => (
          <mesh key={i} material={v.key ? stone : (i % 2 ? dark : stone)} position={[v.x, v.y, 0]} rotation-z={v.rot}>
            <boxGeometry args={[v.w, F.post * (v.key ? 1.25 : 1), F.depth * (v.key ? 1.15 : 1)]} />
          </mesh>
        ))}
        <mesh material={slot} position={[0, px + F.post * 0.62, F.depth * 0.58]}><boxGeometry args={[0.22, 0.5, 0.02]} /></mesh>
        <mesh material={slot} position={[0, px + F.post * 0.62, -F.depth * 0.58]}><boxGeometry args={[0.22, 0.5, 0.02]} /></mesh>
      </group>
      {/* the spiral: the note standing in the frame */}
      <mesh name="spine-gate-spiral" material={spiral} position-y={F.plinth + SPIRAL.y}>
        <planeGeometry args={[SPIRAL.r * 2, SPIRAL.r * 2]} />
      </mesh>
    </group>
  )
}

export function SpineGate({ at, groundY, face = 0, focus, enabled, onReach }: { at: { x: number; z: number }; groundY: number; face?: number; focus: React.RefObject<THREE.Vector3>; enabled: boolean; onReach?: (near: boolean) => void }) {
  const onReachRef = useRef(onReach); onReachRef.current = onReach
  const enabledRef = useRef(enabled); enabledRef.current = enabled
  const near = useRef(false)
  const model = useRef<THREE.Group>(null)
  const spiral = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: SPIRAL_VERT, fragmentShader: SPIRAL_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uT: { value: 0 }, uA: { value: new THREE.Color('#5fd6c0') }, uB: { value: new THREE.Color('#f2fff9') } },
  }), [])
  useEffect(() => () => spiral.dispose(), [spiral])
  const step = () => {
    if (!gateOpens(getSpine())) return
    window.location.href = GATE_URL
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'KeyE' && !e.repeat && enabledRef.current && near.current) step() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  useEffect(() => {   // probe for scripted checks (scripts/m402-s4-gate-check.mts): READ only
    const w = window as unknown as { __spineGate?: unknown }
    w.__spineGate = { at: () => ({ ...at, y: groundY }), near: () => near.current, seen: () => dbg.current, reach: GATE_REACH, face: () => face,
      model: () => { const g = model.current; let meshes = 0; g?.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes++ }); return { mounted: !!g?.parent, visible: !!g?.visible, meshes, t: spiral.uniforms.uT.value } } }
    return () => { delete w.__spineGate }
  }, [at, groundY, face, spiral])
  const ndc = useMemo(() => new THREE.Vector3(), [])
  const dbg = useRef<unknown>(null)   // M546: read-only probe (__spineGate.seen)
  useFrame(({ camera }, dt) => {
    spiral.uniforms.uT.value += Math.min(dt, 0.1)
    const c = focus.current
    const d = c ? Math.hypot(c.x - at.x, c.z - at.z) : Infinity
    // BETA M546 (walk-5 N5): the prompt asks for the gate, so the gate is on screen when it shows: past GATE_IN of its spot, its
    // opening (1.5 m over the plinth, where the keeper walks through) must be in frame (a keeper walking in from the road had 'E · Step through the gate' over the tunnel)
    if (d > GATE_IN && d <= GATE_REACH) camera.updateMatrixWorld()   // the page places the camera itself; its matrices may be a frame (or a mode) stale
    const seen = d <= GATE_IN || gateInFrame(ndc.set(at.x, groundY + GATE_FRAME.plinth + 1.5, at.z).project(camera))
    dbg.current = { d: +d.toFixed(2), ndc: [+ndc.x.toFixed(2), +ndc.y.toFixed(2), +ndc.z.toFixed(4)], cam: [+camera.position.x.toFixed(1), +camera.position.y.toFixed(1), +camera.position.z.toFixed(1)], fwd: (() => { const v = camera.getWorldDirection(new THREE.Vector3()); return [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)] })(), seen }
    const n = !!c && enabledRef.current && gateOpens(getSpine()) && d <= GATE_REACH && seen
    // M402 s8: the prompt is the page's E-prompt row while in reach (it was an 8 s caption: it faded while the keeper stood there)
    if (n !== near.current) { near.current = n; onReachRef.current?.(n) }
  })
  return (
    <group ref={model} position={[at.x, groundY - 0.1, at.z]} rotation-y={face}>
      <GateModel spiral={spiral} />
    </group>
  )
}
