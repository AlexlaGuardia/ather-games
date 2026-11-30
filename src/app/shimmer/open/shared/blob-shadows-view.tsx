'use client'
// ── BETA M286 s1: BLOB SHADOWS, the view ───────────────────────────────────────────────────────────────────────────────────
// <BlobAnchor r kind /> sits at a body's feet inside its model (keeper doll, spirit, Mana'mal, Moglin, folk, Greg, friends);
// <BlobShadows ground /> (one per world canvas) gathers every anchor in ITS scene that is shown, and draws one soft disc under
// each on the ground the page knows: ONE InstancedMesh, one draw call. A hidden ancestor (the doll in first person, a body
// culled by its view) hides the disc. Discs in another canvas (a panel's turntable) are never this mesh's business.
// The rules (size, fades, the cap) live in blob-shadow.ts.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { BLOB, blobDiscs, groundNormal, type BlobBody } from './blob-shadow'
import { blobKeep, sunShadowLive } from './sun-shadow'   // M286 s4: under the sun-shadow box a disc keeps a contact shade only

export type BlobKind = 'keeper' | 'spirit' | 'manamal' | 'moglin' | 'folk'
const anchors = new Set<THREE.Object3D>()
/** M286 s4: the sun shadow casts from every anchored body (sun-shadow-view.ts) */
export const blobAnchors: ReadonlySet<THREE.Object3D> = anchors

/** a body's feet: r = its footprint radius in the model's own units (the model's world scale is applied) */
export function BlobAnchor({ r, kind }: { r: number; kind: BlobKind }) {
  const ref = useRef<THREE.Object3D>(null)
  useEffect(() => { const o = ref.current; if (!o) return; anchors.add(o); return () => { anchors.delete(o) } }, [])
  return <object3D ref={ref} userData={{ blobR: r, blobKind: kind }} />
}

/** the check's probe; off = true (or ?blobs=0 in the url) draws none, for a before / after reading of the same scene */
type BlobProbe = { n: number; kinds: Record<string, number>; anchors: number; off: boolean }
const probe = (): BlobProbe => { const w = window as unknown as { __blob?: BlobProbe }; return (w.__blob ??= { n: 0, kinds: {}, anchors: 0, off: new URLSearchParams(location.search).get('blobs') === '0' }) }

const VERT = /* glsl */ `
attribute float aFade;
varying vec2 vUv;
varying float vFade;
void main() {
  vUv = uv; vFade = aFade;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`
const FRAG = /* glsl */ `
varying vec2 vUv;
varying float vFade;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.25, 1.0, d)) * vFade;
  if (a < 0.004) discard;
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}`

/** shown = every ancestor visible and the chain ends at this scene */
function shownIn(o: THREE.Object3D, scene: THREE.Object3D): boolean {
  let p: THREE.Object3D | null = o
  while (p) { if (!p.visible) return false; if (p === scene) return true; p = p.parent }
  return false
}

export function BlobShadows({ ground }: { ground: (x: number, z: number) => number }) {
  const scene = useThree(s => s.scene), camera = useThree(s => s.camera)
  const groundRef = useRef(ground); groundRef.current = ground
  const mesh = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2)
    const fade = new THREE.InstancedBufferAttribute(new Float32Array(BLOB.max), 1); fade.setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('aFade', fade)
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    const m = new THREE.InstancedMesh(geo, mat, BLOB.max)
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false
    m.name = 'blob-shadows'; m.renderOrder = 1; m.raycast = () => {}
    return m
  }, [])
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose() }, [mesh])
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), s: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), up: new THREE.Vector3(0, 1, 0), n: new THREE.Vector3(), cam: new THREE.Vector3(), bodies: [] as BlobBody[], kinds: [] as string[], tick: 0 }), [])
  useFrame(() => {
    const { v, s, q, m, up, n, cam, bodies, kinds } = tmp
    const p = probe()
    if (p.off) { mesh.visible = false; mesh.count = 0; p.n = 0; p.kinds = {}; return }
    bodies.length = 0; kinds.length = 0
    camera.getWorldPosition(cam)
    for (const a of anchors) {
      if (!shownIn(a, scene)) continue
      a.updateWorldMatrix(true, false)
      a.matrixWorld.decompose(v, q, s)
      const r = (a.userData.blobR as number) * Math.max(Math.abs(s.x), Math.abs(s.z))
      bodies.push({ x: v.x, y: v.y, z: v.z, r, dist: v.distanceTo(cam) }); kinds.push(a.userData.blobKind as string)
    }
    const g = groundRef.current
    const discs = blobDiscs(bodies, g)
    const fade = mesh.geometry.getAttribute('aFade') as THREE.InstancedBufferAttribute
    for (let i = 0; i < discs.length; i++) {
      const d = discs[i], gn = groundNormal(g, d.x, d.z)
      n.set(gn.x, gn.y, gn.z); q.setFromUnitVectors(up, n)
      v.set(d.x, d.y, d.z); s.set(d.r * 2, 1, d.r * 2)
      m.compose(v, q, s); mesh.setMatrixAt(i, m); fade.setX(i, d.a * blobKeep(d.x, d.z, sunShadowLive))
    }
    mesh.count = discs.length; mesh.visible = discs.length > 0
    if (discs.length) { mesh.instanceMatrix.needsUpdate = true; fade.needsUpdate = true }
    p.n = discs.length; p.anchors = anchors.size
    // which kinds cast (a check reads it), twice a second: the bodies list is index-aligned with kinds; a disc keeps its body's xz
    if (++tmp.tick % 30) return
    const k: Record<string, number> = {}
    for (const d of discs) { const i = bodies.findIndex(b => b.x === d.x && b.z === d.z); const kk = kinds[i] ?? '?'; k[kk] = (k[kk] ?? 0) + 1 }
    p.kinds = k
  })
  return <primitive object={mesh} />
}
