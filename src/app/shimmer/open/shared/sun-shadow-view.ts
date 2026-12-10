'use client'
// ── BETA M286 s4: ONE SUN SHADOW, the view (rules + why in sun-shadow.ts) ────────────────────────────────────────────────────
// useSunShadow(sunRef, focus, share) runs INSIDE VoxelDayNight, after its own frame step has set the Core's light: it moves the
// light + target with the snapped box centre (the direction is kept, so the lighting does not change), renders the map only
// when it should, and once a second sorts the scene:
//   · bodies (every blob anchor's model): cast (s4b: inside the box, within a draw budget), never receive (a small toon body under its own head reads as dirt)
//   · props: a lit opaque mesh that frustum-culls and is prop-sized (propMinR <= bound radius < propMaxR) is a candidate; it never
//     casts itself (its castShadow is dropped): its KIND's near-copy does (s4b, see refill). Anything else (never culled, the
//     ground, a whole merged plot) does not cast, whatever flag it carried: the dead castShadow flags are dropped
//   · lit opaque meshes receive (the ground, props, trees)
//   · an InstancedMesh tagged userData.sunCaster (trees, scenery) is a candidate too: its kind's near-copy on the shadow-only
//     layer holds just the instances round the box (from every tile), so a tile of 300 trees casts with the 10 round you
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { loadGfx } from '../../play3d/gfx'
import { useQualityTier, LEVERS } from './quality'   // BETA M310: High = a finer map, same box
import { blobAnchors } from './blob-shadows-view'
import { SUN_SHADOW, snapFocus, shouldRender, sunShadowLive, casterKind, pickKinds, casterScore, pickBodyMeshes, scanSkips } from './sun-shadow'

export type SunFocus = () => { x: number; y: number; z: number } | null
type Probe = { off?: boolean; on: boolean; lit: boolean; renders: number; bodies: number; props: number; receivers: number; dropped: number; sources: number; copies: number; kinds?: number; cx: number; cz: number; map?: number }
type Cand = { mesh: THREE.Mesh; key: string; r: number; draws: number }
type Hit = { cd: Cand; mw: THREE.Matrix4; score: number }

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
  const mapSize = LEVERS[useQualityTier()].shadowMap
  const focusRef = useRef(focus); focusRef.current = focus
  const st = useMemo(() => ({
    dir: new THREE.Vector3(), c: new THREE.Vector3(), last: new THREE.Vector3(1e9, 0, 1e9), fill: new THREE.Vector3(1e9, 0, 1e9),
    m: new THREE.Matrix4(), frame: 0, renders: 0, scanAt: 0, offWas: false,
    copies: new Map<string, THREE.InstancedMesh>(), srcs: [] as Cand[], props: [] as Cand[], v: new THREE.Vector3(),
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
    sh.mapSize.set(mapSize, mapSize); sh.bias = SUN_SHADOW.bias; sh.normalBias = SUN_SHADOW.normalBias; sh.radius = SUN_SHADOW.radius
    cam.left = -SUN_SHADOW.half; cam.right = SUN_SHADOW.half; cam.top = SUN_SHADOW.half; cam.bottom = -SUN_SHADOW.half
    cam.near = SUN_SHADOW.near; cam.far = SUN_SHADOW.far; cam.layers.enable(SUN_SHADOW.layer); cam.updateProjectionMatrix()
    sh.map?.dispose(); sh.map = null   // a map made before the size was set is rebuilt at 1024
    st.fill.set(1e9, 0, 1e9); st.last.set(1e9, 0, 1e9)   // M310: a tier change re-runs this (the cleanup dropped the copies): refill + render at once
    probe().on = true
    return () => {
      sun.castShadow = false; gl.shadowMap.autoUpdate = true   // `enabled` is the Canvas's `shadows` prop (r3f re-applies it on every configure)
      sunShadowLive.on = false; probe().on = false
      for (const cp of st.copies.values()) { cp.removeFromParent(); cp.dispose() }
      st.copies.clear()
    }
  }, [on, gl, sunRef, st, mapSize])
  useEffect(() => { st.last.set(1e9, 0, 1e9) }, [scene, st])

  // s4b: the casters other than bodies are BATCHED BY KIND (sun-shadow.ts casterKind): every tagged instanced prop (trees, scenery,
  // any tile) and every prop-sized plain mesh is a candidate; refill() scores the ones round the box, picks kinds nearest first
  // within SUN_SHADOW.kindDraws, and packs each picked kind into ONE near-copy on the shadow-only layer. No plain prop casts itself.
  function scan() {
    const p = probe()
    const bodies = new Set<THREE.Object3D>(), roots = new Set<THREE.Object3D>()
    for (const a of blobAnchors) { const root = a.parent; if (!root || root === scene || !shown(a, scene) || roots.has(root)) continue; roots.add(root); root.traverse(o => { bodies.add(o) }) }
    // s4b: bodies inside the box only, round-robin within SUN_SHADOW.bodyDraws (sun-shadow.ts pickBodyMeshes)
    const lim = SUN_SHADOW.half + SUN_SHADOW.bodyReach, wp = st.v, list: { d: number; meshes: { m: THREE.Mesh; r: number; draws: number }[] }[] = []
    for (const root of roots) {
      root.getWorldPosition(wp); const dx = wp.x - st.c.x, dz = wp.z - st.c.z
      if (Math.abs(dx) > lim || Math.abs(dz) > lim) continue
      const meshes: { m: THREE.Mesh; r: number; draws: number }[] = []
      root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return; const c = cand(m), e = m.matrixWorld.elements; meshes.push({ m, r: c.r * Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]), draws: c.draws }) })
      list.push({ d: Math.sqrt(dx * dx + dz * dz), meshes })
    }
    const casting = new Set<THREE.Object3D>(pickBodyMeshes(list).map(([i, j]) => list[i].meshes[j].m))
    let nb = 0, nr = 0, nd = 0, np = 0
    const srcs: Cand[] = [], props: Cand[] = []
    scene.traverse(o => {
      const m = o as THREE.Mesh
      if (!m.isMesh || scanSkips(m)) return   // M524: a copy, or a mesh that runs its own shadow LOD (city, plaza tower)
      if (bodies.has(o)) { const c = casting.has(o); if (m.castShadow !== c) m.castShadow = c; m.receiveShadow = false; if (c) nb++; return }
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      const lit = mats.length > 0 && mats.every(LIT)
      if (lit) { m.receiveShadow = true; nr++ }
      if (m.castShadow) { m.castShadow = false; nd++ }   // a plain mesh never casts itself: its kind's near-copy does
      const im = m as THREE.InstancedMesh
      if (im.isInstancedMesh) { if (im.userData.sunCaster && lit && shown(o, scene)) srcs.push(cand(m)); return }
      if (!lit || !m.frustumCulled || (m as THREE.SkinnedMesh).isSkinnedMesh || mats.some(x => x.userData.ground) || !shown(o, scene)) return
      const c = cand(m), e = m.matrixWorld.elements
      const r = c.r * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]))
      if (r < SUN_SHADOW.propMinR || r >= SUN_SHADOW.propMaxR) return
      props.push(c); np++
    })
    st.srcs = srcs; st.props = props
    const keys = new Set([...srcs, ...props].map(c => c.key))
    for (const [k, cp] of st.copies) if (!keys.has(k)) { cp.removeFromParent(); cp.dispose(); st.copies.delete(k) }
    st.fill.set(1e9, 0, 1e9)   // re-pick now (a prop may have moved, a tile streamed in)
    p.bodies = nb; p.props = np; p.receivers = nr; p.dropped += nd; p.sources = srcs.length
  }
  function cand(m: THREE.Mesh): Cand {
    const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere()
    return { mesh: m, key: casterKind(g, m.material), r: g.boundingSphere?.radius ?? 1, draws: Array.isArray(m.material) ? Math.max(1, g.groups.length) : 1 }
  }

  function refill() {
    const { c, m, v } = st, reach = SUN_SHADOW.half + SUN_SHADOW.propReach
    // 1. every candidate instance / mesh round the box, scored
    const hits: Hit[] = [], best = new Map<string, { key: string; score: number; draws: number }>()
    const add = (cd: Cand, mw: THREE.Matrix4, r: number) => {
      const e = mw.elements, dx = e[12] - c.x, dz = e[14] - c.z
      if (Math.abs(dx) > reach + r || Math.abs(dz) > reach + r) return false
      const score = casterScore(dx, dz, r)
      hits.push({ cd, mw: mw.clone(), score })
      const b = best.get(cd.key); if (!b || score < b.score) best.set(cd.key, { key: cd.key, score, draws: cd.draws })
      return true
    }
    for (const cd of st.srcs) {
      const src = cd.mesh as THREE.InstancedMesh
      src.updateWorldMatrix(true, false)
      for (let i = 0; i < src.count; i++) {
        src.getMatrixAt(i, m)
        const e = m.elements
        if (e[0] === 0 && e[5] === 0 && e[10] === 0) continue   // a hidden instance (scale 0)
        v.set(e[12], e[13], e[14]).applyMatrix4(src.matrixWorld)   // reject far ones before the full product
        if (Math.abs(v.x - c.x) > reach + 8 || Math.abs(v.z - c.z) > reach + 8) continue
        m.premultiply(src.matrixWorld)
        const sc = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6]))
        add(cd, m, cd.r * sc)
      }
    }
    for (const cd of st.props) { cd.mesh.updateWorldMatrix(true, false); const e = cd.mesh.matrixWorld.elements; add(cd, cd.mesh.matrixWorld, cd.r * Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2])) }
    // 2. kinds nearest first within the draw budget; 3. each picked kind = one near-copy, its nearest instances first
    const picked = pickKinds(best.values())
    hits.sort((a, b) => a.score - b.score)
    const n = new Map<string, number>()
    let total = 0
    for (const h of hits) {
      if (!picked.has(h.cd.key)) continue
      let cp = st.copies.get(h.cd.key)
      if (!cp) {
        cp = new THREE.InstancedMesh(h.cd.mesh.geometry, h.cd.mesh.material, SUN_SHADOW.propCap)
        cp.layers.set(SUN_SHADOW.layer); cp.castShadow = true; cp.receiveShadow = false; cp.frustumCulled = false; cp.count = 0
        cp.matrixAutoUpdate = false; cp.raycast = () => {}; cp.userData.sunCopy = true; cp.name = `sun-copy-${h.cd.mesh.name || 'props'}`
        scene.add(cp); st.copies.set(h.cd.key, cp)
      }
      const k = n.get(h.cd.key) ?? 0
      if (k === 0) { cp.geometry = h.cd.mesh.geometry; cp.material = h.cd.mesh.material }   // the live geometry (a tile's own)
      if (k >= SUN_SHADOW.propCap) continue
      cp.setMatrixAt(k, h.mw); n.set(h.cd.key, k + 1); total++
    }
    let kinds = 0
    for (const [k, cp] of st.copies) { const c2 = n.get(k) ?? 0; cp.count = c2; cp.visible = c2 > 0; if (c2) { cp.instanceMatrix.needsUpdate = true; kinds++ } }
    st.fill.copy(c); const p = probe(); p.copies = total; p.kinds = kinds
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
    if ((st.srcs.length || st.props.length) && (forced || Math.abs(st.c.x - st.fill.x) > SUN_SHADOW.refillStep || Math.abs(st.c.z - st.fill.z) > SUN_SHADOW.refillStep)) refill()
    if (shouldRender({ moved, frame: st.frame, sun: s, forced })) { gl.shadowMap.needsUpdate = true; st.last.set(f.x, f.y, f.z); st.renders++ }
    sunShadowLive.on = s >= SUN_SHADOW.minSun; sunShadowLive.cx = st.c.x; sunShadowLive.cz = st.c.z
    p.lit = sunShadowLive.on; p.renders = st.renders; p.cx = st.c.x; p.cz = st.c.z; p.map = sun.shadow.map?.width ?? 0   // M310 s2: the map's REAL size (a tier switch rebuilds it)
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __sunShadowDbg?: unknown }).__sunShadowDbg = { gl, sun, scene }
  })
}
