'use client'
// ── BETA M286 s4: ONE SUN SHADOW, the view (rules + why in sun-shadow.ts) ────────────────────────────────────────────────────
// useSunShadow(sunRef, focus, share) runs INSIDE VoxelDayNight, after its own frame step has set the Core's light: it moves the
// light + target with the snapped box centre (the direction is kept, so the lighting does not change), renders the map only
// when it should, and once a second sorts the scene:
//   · bodies (every blob anchor's model): cast, never receive (a small toon body under its own head reads as dirt)
//   · props: a lit opaque mesh that frustum-culls and is prop-sized (bound radius < propMaxR) casts; the shadow camera's own
//     frustum culls it, so only the ones inside the box draw into the map. Anything else (never culled, the ground, a whole
//     merged plot) does not cast, whatever flag it carried: the dead castShadow flags are dropped
//   · lit opaque meshes receive (the ground, props, trees)
//   · an InstancedMesh tagged userData.sunCaster (trees, scenery) gets a near-copy on the shadow-only layer holding just the
//     instances inside the box, so a tile of 300 trees casts with the 10 round you
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { loadGfx } from '../../play3d/gfx'
import { blobAnchors } from './blob-shadows-view'
import { SUN_SHADOW, snapFocus, shouldRender, sunShadowLive } from './sun-shadow'

export type SunFocus = () => { x: number; y: number; z: number } | null
type Probe = { off?: boolean; on: boolean; lit: boolean; renders: number; bodies: number; props: number; receivers: number; dropped: number; sources: number; copies: number; cx: number; cz: number }

const LIT = (m: THREE.Material) => !m.transparent && ((m as THREE.MeshLambertMaterial).isMeshLambertMaterial || (m as THREE.MeshStandardMaterial).isMeshStandardMaterial
  || (m as THREE.MeshToonMaterial).isMeshToonMaterial || (m as THREE.MeshPhongMaterial).isMeshPhongMaterial)

/** the pick: on unless the quality pick says shadows off or the url asks ?sunshadow=0 */
export function sunShadowWanted(): boolean {
  if (typeof window === 'undefined') return false
  try { if (new URLSearchParams(location.search).get('sunshadow') === '0') return false } catch { /* no url */ }
  return loadGfx().shadows !== 'off'
}

function shown(o: THREE.Object3D, scene: THREE.Object3D): boolean {
  let p: THREE.Object3D | null = o
  while (p) { if (!p.visible) return false; if (p === scene) return true; p = p.parent }
  return false
}

export function useSunShadow(sunRef: React.RefObject<THREE.DirectionalLight | null>, focus: SunFocus | undefined, share: () => number) {
  const gl = useThree(s => s.gl), scene = useThree(s => s.scene)
  const on = useMemo(() => !!focus && sunShadowWanted(), [focus])
  const focusRef = useRef(focus); focusRef.current = focus
  const st = useMemo(() => ({
    dir: new THREE.Vector3(), c: new THREE.Vector3(), last: new THREE.Vector3(1e9, 0, 1e9), fill: new THREE.Vector3(1e9, 0, 1e9),
    m: new THREE.Matrix4(), frame: 0, renders: 0, scanAt: 0, offWas: false,
    copies: new Map<THREE.InstancedMesh, THREE.InstancedMesh>(),
  }), [])
  const probe = (): Probe => { const w = window as unknown as { __sunShadow?: Probe }; return (w.__sunShadow ??= { on: false, lit: false, renders: 0, bodies: 0, props: 0, receivers: 0, dropped: 0, sources: 0, copies: 0, cx: 0, cz: 0 }) }

  useLayoutEffect(() => {
    const sun = sunRef.current
    if (!on || !sun) return
    // ⚠ the Canvas must carry shadows="percentage" when sunShadowWanted(): r3f sets gl.shadowMap.enabled from that prop on EVERY
    // configure (each parent render), so a flag set here alone is switched back off (11-29: the map was never made)
    gl.shadowMap.enabled = true; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true
    sun.castShadow = true
    const sh = sun.shadow, cam = sh.camera
    sh.mapSize.set(SUN_SHADOW.map, SUN_SHADOW.map); sh.bias = SUN_SHADOW.bias; sh.normalBias = SUN_SHADOW.normalBias; sh.radius = SUN_SHADOW.radius
    cam.left = -SUN_SHADOW.half; cam.right = SUN_SHADOW.half; cam.top = SUN_SHADOW.half; cam.bottom = -SUN_SHADOW.half
    cam.near = SUN_SHADOW.near; cam.far = SUN_SHADOW.far; cam.layers.enable(SUN_SHADOW.layer); cam.updateProjectionMatrix()
    sh.map?.dispose(); sh.map = null   // a map made before the size was set is rebuilt at 1024
    probe().on = true
    return () => {
      sun.castShadow = false; gl.shadowMap.autoUpdate = true   // `enabled` is the Canvas's `shadows` prop (r3f re-applies it on every configure)
      sunShadowLive.on = false; probe().on = false
      for (const cp of st.copies.values()) { cp.removeFromParent(); cp.dispose() }
      st.copies.clear()
    }
  }, [on, gl, sunRef, st])
  useEffect(() => { st.last.set(1e9, 0, 1e9) }, [scene, st])

  function scan() {
    const p = probe()
    const bodies = new Set<THREE.Object3D>()
    for (const a of blobAnchors) { const root = a.parent; if (!root || root === scene || !shown(a, scene)) continue; root.traverse(o => { bodies.add(o) }) }
    let nb = 0, nr = 0, nd = 0, np = 0
    const sources = new Set<THREE.InstancedMesh>()
    scene.traverse(o => {
      const m = o as THREE.Mesh
      if (!m.isMesh || m.userData.sunCopy) return
      if (bodies.has(o)) { if (!m.castShadow) m.castShadow = true; m.receiveShadow = false; nb++; return }
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      const lit = mats.length > 0 && mats.every(LIT)
      if (lit) { m.receiveShadow = true; nr++ }
      let cast = false
      if (lit && m.frustumCulled && !(m as THREE.InstancedMesh).isInstancedMesh && !mats.some(x => x.userData.ground)) {
        const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere()
        const e = m.matrixWorld.elements, sc = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]))
        cast = (g.boundingSphere?.radius ?? 1e9) * sc < SUN_SHADOW.propMaxR
      }
      if (m.castShadow !== cast) { if (m.castShadow) nd++; m.castShadow = cast }
      if (cast) np++
      if ((m as THREE.InstancedMesh).isInstancedMesh && m.userData.sunCaster && shown(o, scene)) sources.add(m as THREE.InstancedMesh)
    })
    for (const [src, cp] of st.copies) if (!sources.has(src)) { cp.removeFromParent(); cp.dispose(); st.copies.delete(src) }
    let fresh = false
    for (const src of sources) if (!st.copies.has(src)) {
      const cp = new THREE.InstancedMesh(src.geometry, src.material, SUN_SHADOW.propCap)
      cp.layers.set(SUN_SHADOW.layer); cp.castShadow = true; cp.receiveShadow = false; cp.frustumCulled = false; cp.count = 0
      cp.matrixAutoUpdate = false; cp.raycast = () => {}; cp.userData.sunCopy = true; cp.name = `sun-copy-${src.name || 'props'}`
      scene.add(cp); st.copies.set(src, cp); fresh = true
    }
    if (fresh) st.fill.set(1e9, 0, 1e9)
    p.bodies = nb; p.props = np; p.receivers = nr; p.dropped += nd; p.sources = sources.size
  }

  function refill() {
    const { c, m } = st, reach = SUN_SHADOW.half + SUN_SHADOW.propReach
    let total = 0
    for (const [src, cp] of st.copies) {
      src.updateWorldMatrix(true, false)
      let n = 0
      for (let i = 0; i < src.count && n < SUN_SHADOW.propCap; i++) {
        src.getMatrixAt(i, m)
        if (m.elements[0] === 0 && m.elements[5] === 0 && m.elements[10] === 0) continue   // a hidden instance (scale 0)
        m.premultiply(src.matrixWorld)
        if (Math.abs(m.elements[12] - c.x) > reach || Math.abs(m.elements[14] - c.z) > reach) continue
        cp.setMatrixAt(n++, m)
      }
      cp.count = n; cp.instanceMatrix.needsUpdate = true; total += n
    }
    st.fill.copy(c); probe().copies = total
  }

  useFrame(() => {
    const sun = sunRef.current, f = focusRef.current?.()
    if (!on || !sun || !f) { sunShadowLive.on = false; return }
    const p = probe(), s = share()
    // a check's before / after of the SAME scene: __sunShadow.off drops the whole pass (map, casters' draws, the receive term)
    const off = p.off === true
    if (off !== st.offWas) { st.offWas = off; sun.castShadow = !off; st.last.set(1e9, 0, 1e9) }   // no casting light = no shadow pass, no receive term
    if (off) { sunShadowLive.on = false; p.lit = false; return }
    st.frame++
    st.dir.copy(sun.position).normalize()   // day-night just set the Core's position this frame: only its direction is used
    snapFocus(st.c, f, st.dir)
    sun.position.copy(st.c).addScaledVector(st.dir, SUN_SHADOW.dist)
    sun.target.position.copy(st.c); sun.target.updateMatrixWorld()
    const dx = f.x - st.last.x, dz = f.z - st.last.z, moved = Math.sqrt(dx * dx + dz * dz)
    const forced = moved > 4
    if (forced || st.frame - st.scanAt >= 60) { scan(); st.scanAt = st.frame }
    if (st.copies.size && (forced || Math.abs(st.c.x - st.fill.x) > SUN_SHADOW.refillStep || Math.abs(st.c.z - st.fill.z) > SUN_SHADOW.refillStep)) refill()
    if (shouldRender({ moved, frame: st.frame, sun: s, forced })) { gl.shadowMap.needsUpdate = true; st.last.set(f.x, f.y, f.z); st.renders++ }
    sunShadowLive.on = s >= SUN_SHADOW.minSun; sunShadowLive.cx = st.c.x; sunShadowLive.cz = st.c.z
    p.lit = sunShadowLive.on; p.renders = st.renders; p.cx = st.c.x; p.cz = st.c.z
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __sunShadowDbg?: unknown }).__sunShadowDbg = { gl, sun, scene }
  })
}
