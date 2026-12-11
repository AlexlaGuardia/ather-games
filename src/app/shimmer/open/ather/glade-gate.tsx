'use client'
// THE GLADE'S GROWN GATE, DRAWN (BETA M165 s1; glade-gate-figure.ts). Mounted by glade-cluster-view.tsx in the 'glade' zone only, where
// the plot islands' gold ring is off (four stood in each other: the keeper's island and the three friends'). GATE_CALLS draw calls.
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { figureMats } from '../shared/friend-model'
import { folkInk } from '../shared/folk-model'
import { GATE_FACE, GROUND_Y } from './plot'
import { GLADE_GATE } from './glade-cluster'
import { GATE_BASE, LIGHT, gladeGateFigure } from './glade-gate-figure'

let mat: THREE.MeshBasicMaterial | null = null
const lightMat = () => (mat ??= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }))
/** BETA M545 (walk 5 N1): the Glade's OWN gate's light ignores the fog: it stands ~175 m from Greg's bench, past the night fog's 165 m,
 *  and T12 points at it ("my garden's gate is right there" / "Past him, an arch of stone and leaf. It hums."), so its glow
 *  must read across the Glade. Brightstead's copies (`at`) keep the fogged one (they stand inside the Wilds' fog cull). */
let beacon: THREE.MeshBasicMaterial | null = null
const beaconMat = () => (beacon ??= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }))

/** BETA M399 s6: `at` stands the same grown gate elsewhere (Brightstead's plaza gate, settlement-gate-view.tsx): its ground y, yaw
 *  (+Z = face), a scale to read at city scale, and NO point light (a new light in the Wilds recompiles every lit material) nor the
 *  Glade's probe. Without it: the Glade's own gate, as before. */
export type GateAt = { x: number; y: number; z: number; yaw: number; scale?: number }
export function GladeGate({ at }: { at?: GateAt } = {}) {
  const f = gladeGateFigure(), spin = useRef<THREE.Mesh>(null), scene = useThree(s => s.scene), camera = useThree(s => s.camera)
  useFrame(({ clock }) => { const s = spin.current; if (s) s.rotation.z = -clock.elapsedTime * 0.35 })
  // READ only (m165-glade-look): how many of each gate this frame holds
  useEffect(() => {
    if (at) return
    const w = window as unknown as { __gladeGate?: unknown }
    w.__gladeGate = { drawn: () => { let grown = 0, ring = 0; scene.traverse(o => { if (o.userData?.gladeGate) grown++; if (o.userData?.foldGate) ring++ }); return { grown, ring } },
      // M545 (m545-arch-in-frame-check): the light's centre in the live camera's NDC (in frame = |x|,|y| < 1, z < 1), its distance,
      // and the first visible mesh (not the gate's own) on the line from the lens to it, nearer than the gate (null = a clear line)
      view: () => {
        const s = spin.current; if (!s) return null
        camera.updateMatrixWorld(); s.updateWorldMatrix(true, false)
        const at = s.getWorldPosition(new THREE.Vector3()), eye = camera.getWorldPosition(new THREE.Vector3()), dist = at.distanceTo(eye), ndc = at.clone().project(camera)
        const gate = s.parent, rc = new THREE.Raycaster(eye, at.clone().sub(eye).normalize(), 0.3, Math.max(0.3, dist - LIGHT.r - 0.5)); rc.camera = camera
        let by: string | null = null
        for (const h of rc.intersectObjects(scene.children, true)) {
          let o: THREE.Object3D | null = h.object, own = false, vis = true
          for (let q: THREE.Object3D | null = o; q; q = q.parent) { if (q === gate) own = true; if (!q.visible) vis = false }
          if (own || !vis || !(o as THREE.Mesh).isMesh) continue
          o = h.object; by = `${o.name || o.parent?.name || o.type}@${h.distance.toFixed(1)}`; break
        }
        return { x: ndc.x, y: ndc.y, z: ndc.z, dist, by }
      } }
    return () => { delete w.__gladeGate }
  }, [scene, camera, at])
  return (
    <group name="glade-gate" position={at ? [at.x, at.y - GATE_BASE * (at.scale ?? 1), at.z] : [GLADE_GATE.x, GROUND_Y - GATE_BASE, GLADE_GATE.z]}
      rotation-y={at ? at.yaw : GATE_FACE} scale={at?.scale ?? 1} userData={at ? { grownGate: true } : { gladeGate: true }}>
      <mesh geometry={f.toon} material={figureMats().toon} /><mesh geometry={f.ink} material={folkInk()} />
      <mesh ref={spin} name="glade-gate-spiral" position-y={LIGHT.y} geometry={f.light} material={at ? lightMat() : beaconMat()} renderOrder={2} />
      {!at && <pointLight position-y={LIGHT.y} color="#f2d88a" intensity={14} distance={18} />}
    </group>
  )
}
