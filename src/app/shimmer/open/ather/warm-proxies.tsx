'use client'
// M44 FIRST-VISIT WARM-UP: the shader programs that compiled AFTER the fade lifted on a first Wilds/Glade visit (logged on devwin
// 11-20 with ProgramKeeper's __programOwners probe) belong to things that mount LATER than the zone: the Hollow layer (node mounds
// = flat Phong; a Hollow's goop = INSTANCED Standard, first without its envMap, then with the borrowed-ground env, whose PMREM
// conversion compiles two more programs) instanced Phong and instanced TEXTURED Lambert (settlement house parts, prod 11-20). These proxies stand in for them from the zone's first frame, so
// arrive()'s compile behind the veil builds those programs; ProgramKeeper pins them for the life of the page. One instance each,
// far under the ground; gone after a few seconds. A program's key depends only on the material TYPE + its flags (flatShading,
// instancing, envMap, map...) and the scene's lights/fog, never on colours, so plain look-alikes match the real ones.
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { makeWalker } from './walker-body'
import { goopMaterial, groundEnv, wetEnv, borrowedGround } from './hollow-goop'
import { makeWaterMaterial, disposeWater } from '../shared/water-material'
import { fallMaterials } from './wilds-scene'
import { hazeMaterial } from './void-look'
import { infectMaskMaterial } from './champ-crumble-view'
import { P } from './palette'

const UNDER = -400
const one = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
  const m = new THREE.InstancedMesh(geo, mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false; return m
}

// ms > the arrival veil's 6.5 s cap (page.tsx arrive()): the veil's gl.compile is what builds a proxy's program (they sit far under
// the ground), so a proxy gone before it ran warmed nothing. 12-01: at 4 s, once the veil began waiting up to 6 s for the stage queue.
/** The proxies (M446 s47 split out of the component so a test can count what they free). Their env maps are CLONES of the cached
 *  ground envs: combat-layer frees that cache 5 s after the fight goes idle, which can land while a proxy still draws the env, and a
 *  disposed texture that is drawn again is re-uploaded with nobody left to free it (m9-gpu-left 1212: COLLECTED while on the GPU). */
export function makeWarmObjs(): THREE.Object3D[] {
  const geo = new THREE.OctahedronGeometry(0.1, 0)
  const goopSkin = goopMaterial(); goopSkin.envMap = wetEnv(borrowedGround('#9cc46a', 0)).clone()   // M163: a Walker is SKINNED, its env set before its first draw
  const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); tex.needsUpdate = true
  const goopEnv = goopMaterial(); goopEnv.envMap = groundEnv(borrowedGround('#9cc46a', 0)).clone()   // the env a Hollow borrows on grass
  const G = { h: [0, 0, 0, 0], nx: 2, nz: 2, x0: 0, z0: 0, cell: 1 }, fall = fallMaterials()
  return [
    new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ flatShading: true })),   // node mound / champion
    one(new THREE.MeshPhongMaterial({ flatShading: true }), geo),           // instanced Phong
    one(new THREE.MeshPhongMaterial(), geo),
    one(goopMaterial(), geo),                                               // a Hollow's goop before its env lands
    one(goopEnv, geo),                                                      // ... and with it (+ the PMREM programs)
    makeWalker(goopSkin).mesh,
    one(new THREE.MeshLambertMaterial({ map: tex }), geo),                  // instanced textured parts (settlement houses, 128 px maps) streaming in with tiles
    // 12-01 (edesk prod, a loaded box): the STAGED tile pieces (staged-mount.tsx) can mount after the veil lifts when the 6 s
    // cap runs out first, and each brought its program with it. Same factories as the real pieces, so the keys match:
    new THREE.Mesh(geo, makeWaterMaterial({ color: P.water, opacity: 0.8, ground: G, alphaMap: tex, alphaTest: 0.5 })),   // WaterPlane over a pit
    new THREE.Mesh(geo, makeWaterMaterial({ color: P.water, opacity: 0.8, ground: G })),   // Ponds
    new THREE.Mesh(geo, fall.sheet), new THREE.Mesh(geo, fall.foam), new THREE.Points(geo, fall.spray),   // Waterfalls
    new THREE.Mesh(geo, hazeMaterial()),                                    // VoidHaze (a shared singleton: never disposed here)
    new THREE.Mesh(geo, infectMaskMaterial()),                              // a node's InfectMask (combat layer)
  ]
}
/** Free every proxy: materials, their own textures (the 1x1 map, the env clones, the water ground), the skeleton's bone texture, the geometry. */
export function disposeWarmObjs(objs: THREE.Object3D[]) {
  for (const o of objs) {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial
    if ((m as THREE.Material) === hazeMaterial()) continue
    if (m.userData.water) { disposeWater(m); continue }
    m.map?.dispose(); m.envMap?.dispose(); m.dispose(); if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose()
  }
  ;(objs[0] as THREE.Mesh).geometry.dispose()
}

// ms > the arrival veil's 6.5 s cap (page.tsx arrive()): see above. M446 s47: made in an EFFECT, not a useMemo: a render React throws
// away (a suspending sibling) ran the memo and never its cleanup, so its proxies, once drawn, stayed on the GPU with nobody to free them.
export function WarmProxies({ ms = 9000 }: { ms?: number }) {
  const [on, setOn] = useState(true), [objs, setObjs] = useState<THREE.Object3D[] | null>(null)
  useEffect(() => { const t = setTimeout(() => setOn(false), ms); return () => clearTimeout(t) }, [ms])
  useEffect(() => { const o = makeWarmObjs(); setObjs(o); return () => disposeWarmObjs(o) }, [])
  // __noWarm: the A/B leg (scripts/arrival-programs-check.mts --nowarm) that leaves the proxies out, so the check proves they matter
  if (!on || !objs || (typeof window !== 'undefined' && (window as unknown as { __noWarm?: boolean }).__noWarm)) return null
  return <group position-y={UNDER}>{objs.map((o, k) => <primitive key={k} object={o} />)}</group>
}
