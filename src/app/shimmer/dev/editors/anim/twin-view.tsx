'use client'
// BETA M296 s1 (shared with M292 Move Workbench): TWO SYNCED PANELS ON ONE CANVAS. Left (top when narrow) = the caster's
// FIRST-PERSON lens (fov 75 at the eye, looking down +Z, the way the figure faces); right (bottom) = a THIRD-PERSON orbit with
// presets (Target view = in front of the caster looking back at it, Side = from its right). ONE WebGL context: a priority-1
// useFrame renders the same scene twice through scissored viewports, so whatever drives the scene (one timeline) shows in both.
// Drag in the right panel orbits, the wheel zooms. Children = the scene.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

export interface Orbit { az: number; el: number; dist: number; target: [number, number, number] }
export const ORBIT_PRESETS: { id: string; label: string; o: Pick<Orbit, 'az' | 'el'> }[] = [
  { id: 'target', label: 'Target view', o: { az: 0, el: 0.12 } },
  { id: 'side', label: 'Side', o: { az: Math.PI / 2, el: 0.08 } },
  { id: 'back', label: 'Behind', o: { az: Math.PI, el: 0.3 } },
]
export const STACK_BELOW = 600
type Rect = { x: number; y: number; w: number; h: number }
/** the two panels in CSS px, y from the TOP (the overlay's frame); stacked below STACK_BELOW px wide */
export function twinLayout(w: number, h: number): { stacked: boolean; fp: Rect; orbit: Rect } {
  const stacked = w < STACK_BELOW
  return stacked
    ? { stacked, fp: { x: 0, y: 0, w, h: Math.floor(h / 2) }, orbit: { x: 0, y: Math.floor(h / 2), w, h: h - Math.floor(h / 2) } }
    : { stacked, fp: { x: 0, y: 0, w: Math.floor(w / 2), h }, orbit: { x: Math.floor(w / 2), y: 0, w: w - Math.floor(w / 2), h } }
}
export const orbitPos = (o: Orbit, out = new THREE.Vector3()) =>
  out.set(o.target[0] + Math.sin(o.az) * Math.cos(o.el) * o.dist, o.target[1] + Math.sin(o.el) * o.dist, o.target[2] + Math.cos(o.az) * Math.cos(o.el) * o.dist)

/** the eye of the first-person panel: where it sits and how far it looks down (rad) */
export interface FpEye { pos: [number, number, number]; pitch: number }
/** M296 s3: THE GAME'S FIRST-PERSON LENS (open world walker / dev/hands): fov 75, near 0.05 */
export const FP_FOV = 75, FP_NEAR = 0.05
/** M296 s3 layers: 0 = both panels; ONLY_ORBIT = hidden from the first-person camera (the game hides the keeper's own doll in first
 *  person); ONLY_FP = drawn only in first person (the game's first-person gloves) */
export const ONLY_ORBIT = 1, ONLY_FP = 2
/** put a whole subtree on one layer (three layers are per object, not inherited) */
export const onLayer = (o: THREE.Object3D, layer: number) => o.traverse(c => c.layers.set(layer))

function Scissor({ fp, orbit, onFp }: { fp: React.RefObject<FpEye>; orbit: React.RefObject<Orbit>; onFp?: React.RefObject<((cam: THREE.PerspectiveCamera, dt: number) => void) | null> }) {
  // M296 s3: the first-person camera IS the canvas's default camera (so anything that follows "the camera", like the game's gloves
  // in open-hands.tsx, follows this one), with the game's lens; it sees layers 0 + ONLY_FP, the orbit sees 0 + ONLY_ORBIT
  const def = useThree(s => s.camera) as THREE.PerspectiveCamera
  const cams = useMemo(() => {
    def.fov = FP_FOV; def.near = FP_NEAR; def.far = 500; def.layers.set(0); def.layers.enable(ONLY_FP)
    const orbit = new THREE.PerspectiveCamera(40, 1, 0.05, 200); orbit.layers.set(0); orbit.layers.enable(ONLY_ORBIT)
    return { fp: def, orbit }
  }, [def])
  const look = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ gl, scene, size }, dt) => {
    const L = twinLayout(size.width, size.height), e = fp.current, o = orbit.current
    cams.fp.position.set(...e.pos); cams.fp.rotation.set(0, Math.PI, 0); cams.fp.rotateX(-e.pitch)   // looks down +Z (the figure's forward)
    cams.fp.updateMatrixWorld(); onFp?.current?.(cams.fp, dt)   // posed against THIS frame's camera (open-hands' rule)
    orbitPos(o, cams.orbit.position); cams.orbit.lookAt(look.set(...o.target))
    gl.setScissorTest(true)
    for (const [r, cam] of [[L.fp, cams.fp], [L.orbit, cams.orbit]] as const) {
      const y = size.height - r.y - r.h   // GL viewports count from the bottom
      gl.setViewport(r.x, y, r.w, r.h); gl.setScissor(r.x, y, r.w, r.h)
      cam.aspect = r.w / Math.max(1, r.h); cam.updateProjectionMatrix()
      gl.render(scene, cam)
    }
    gl.setScissorTest(false)
    const w = window as unknown as { __twinView?: { frames: number; stacked: boolean } }
    w.__twinView = { frames: (w.__twinView?.frames ?? 0) + 1, stacked: L.stacked }
  }, 1)
  return null
}

const chip: React.CSSProperties = { background: 'rgba(20,19,26,0.78)', border: '1px solid #38344a', color: '#ddd6ea', padding: '3px 8px', borderRadius: 4, fontSize: 10, cursor: 'pointer' }
const tag: React.CSSProperties = { position: 'absolute', left: 8, top: 6, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e8e3d8', textShadow: '0 1px 2px #000', pointerEvents: 'none' }

export function TwinView({ fp, orbit, children, background = '#cfe3ef', onFp }: { fp: React.RefObject<FpEye>; orbit: React.MutableRefObject<Orbit>; children: ReactNode; background?: string; onFp?: React.RefObject<((cam: THREE.PerspectiveCamera, dt: number) => void) | null> }) {
  const box = useRef<HTMLDivElement>(null)
  const [dim, setDim] = useState({ w: 1000, h: 600 })
  useEffect(() => {
    const el = box.current; if (!el) return
    const ro = new ResizeObserver(() => setDim({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const L = twinLayout(dim.w, dim.h)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const [, bump] = useState(0)
  const at = (r: Rect): React.CSSProperties => ({ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h })
  return (
    <div ref={box} data-twin={L.stacked ? 'stacked' : 'side'} style={{ position: 'relative', width: '100%', height: '100%', minHeight: 320, overflow: 'hidden' }}>
      <Canvas style={{ position: 'absolute', inset: 0 }} dpr={[1, 1.5]}>
        <color attach="background" args={[background]} />
        {children}
        <Scissor fp={fp} orbit={orbit} onFp={onFp} />
      </Canvas>
      <div data-panel="fp" style={{ ...at(L.fp), pointerEvents: 'none', borderRight: L.stacked ? 'none' : '1px solid #2c2a38', borderBottom: L.stacked ? '1px solid #2c2a38' : 'none' }}>
        <span style={tag}>First person</span>
      </div>
      <div data-panel="orbit" style={{ ...at(L.orbit), cursor: 'grab', touchAction: 'none' }}
        onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY }; (e.target as HTMLElement).setPointerCapture?.(e.pointerId) }}
        onPointerMove={e => {
          const d = drag.current; if (!d) return
          const o = orbit.current; o.az -= (e.clientX - d.x) * 0.01; o.el = Math.min(1.45, Math.max(-0.3, o.el + (e.clientY - d.y) * 0.01))
          drag.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}
        onWheel={e => { const o = orbit.current; o.dist = Math.min(12, Math.max(0.8, o.dist * (e.deltaY > 0 ? 1.1 : 0.9))) }}>
        <span style={tag}>Third person</span>
        <div style={{ position: 'absolute', right: 6, top: 4, display: 'flex', gap: 4 }} onPointerDown={e => e.stopPropagation()}>
          {ORBIT_PRESETS.map(p => <button key={p.id} data-orbit={p.id} style={chip} onClick={() => { Object.assign(orbit.current, p.o); bump(n => n + 1) }}>{p.label}</button>)}
        </div>
      </div>
    </div>
  )
}
