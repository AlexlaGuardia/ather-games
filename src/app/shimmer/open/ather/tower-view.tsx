'use client'
// M360 s1: the graybox tower drawn (tower.ts builds it). Every part is ONE instance of a unit cube, tinted by its kind:
// one geometry, one flat-shaded material, one draw call for the whole tower (M361: render-bound).
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { towerSurvivors, type PartKind, type Tower } from './tower'
import { OWN_SHADOW } from '../shared/sun-shadow'   // BETA M524
import { MoglinModel, furOf } from '../shared/moglin-model'   // M360 s4: the survivors graybox stands in the one Moglin body
const WARM = new THREE.Color('#b39a78'), COLD = new THREE.Color('#7f8fa8')

const TINT: Record<PartKind, string> = {
  slab: '#8d8f94', shell: '#a6a8ad', pier: '#7c7f86', wall: '#9a9ca1', column: '#74777e', stair: '#b9b4a6', rail: '#c9c4b4', rubble: '#6d6a66',
  machine: '#857b6e', stall: '#a8987c',   // M360 s8 kit: vats, counters
}

/** M396 s5: `survivors` false = the graybox alone (Brightstead's plaza tower); `probe` = its window handle, `name` = its mesh name;
 *  `shadowR` = it casts + receives the sun shadow only while the camera is within that many metres of its walls (the sun shadow box
 *  is ~16 m round the keeper: a far tower paid the receive taps on every pixel for nothing, M502 s4's lesson). Unset = always. */
export function TowerView({ tower, survivors: withSurvivors = true, probe = '__tower', name = 'm360-tower', shadowR }: { tower: Tower; survivors?: boolean; probe?: string; name?: string; shadowR?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const shadowRef = useRef<number>(shadowR ?? Infinity)
  useFrame(({ camera }) => {
    const m = ref.current; if (!m || shadowRef.current === Infinity) return
    const p = camera.position, dx = Math.max(tower.x0 - p.x, 0, p.x - tower.x0 - tower.w), dz = Math.max(tower.z0 - p.z, 0, p.z - tower.z0 - tower.d)
    const near = Math.hypot(dx, dz) < shadowRef.current
    if (m.receiveShadow !== near) { m.receiveShadow = near; m.castShadow = near }
  })
  const geo = useMemo(() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0.5, 0.5, 0.5); return g }, [])
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), c = new THREE.Color()
    tower.parts.forEach((p, i) => {
      o.position.set(p.x0, p.y0, p.z0); o.scale.set(p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0); o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      // a little per-floor shade so the storeys read apart in the graybox
      c.set(TINT[p.kind]).multiplyScalar(0.92 + ((p.floor + 1) % 3) * 0.05)
      // M360 s3 placeholder markers (graybox): the SURVIVOR floors' slabs a warm grey, the BOSS roof's a cold one (tower.ts floorTag)
      if (p.kind === 'slab' && p.floor >= 0 && p.floor <= tower.floors) { const tag = tower.tags[p.floor]; if (tag === 'survivors') c.lerp(WARM, 0.35); else if (tag === 'boss') c.lerp(COLD, 0.3) }
      m.setColorAt(i, c)
    })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [tower])
  // M360 s4: the survivors (markers only, not solids: tower.ts towerSurvivors)
  const survivors = useMemo(() => withSurvivors ? towerSurvivors(tower) : [], [tower, withSurvivors])
  const survRef = useRef<THREE.Group>(null)
  // read-only probe (scripts/m360-tower-check.mts): what was drawn and how to walk it
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>
    w[probe] = { seed: tower.seed, shape: tower.silhouette.kind, roof: tower.silhouette.roof, x0: tower.x0, z0: tower.z0, y: tower.y, w: tower.w, d: tower.d, floorH: tower.floorH, floors: tower.floors, pier: tower.pier, facade: tower.facade, layouts: tower.layouts, roofY: tower.roofY, parts: tower.parts.length, drawn: () => ref.current?.count ?? 0, route: tower.route,
      // M360 s3: each floor's stair (lane rect), the floors' surfaces and tags
      stairs: tower.stairs, floorYs: Array.from({ length: tower.floors + 1 }, (_, n) => tower.floorY(n)), tags: tower.tags,
      at: (x: number, y: number, z: number, r = 0.08) => tower.solids(x - r, y - r, z - r, x + r, y + r, z + r).map(p => `${p.kind}@${p.floor}`),
      // M360 s4: the survivors placed, how many stand in the scene, and a same-session A/B switch for the frame-time read
      survivors, survivorsDrawn: () => survRef.current?.children.filter(c => c.visible).length ?? 0,
      survivorsShow: (on: boolean) => { if (survRef.current) survRef.current.visible = on },
      // M396 s5: the whole tower drawn or not (a same-session frame-cost A/B; its solids stay)
      show: (on: boolean) => { if (ref.current) ref.current.visible = on },
      // M396 s5: the shadow reach A/B (Infinity = always cast + receive, as M360's towers); what it is now
      shadowR: (r?: number) => { if (r !== undefined) { shadowRef.current = r; if (r === Infinity && ref.current) { ref.current.receiveShadow = true; ref.current.castShadow = true } } return shadowRef.current },
      shadowOn: () => ref.current?.receiveShadow ?? null }
    return () => { delete w[probe] }
  }, [tower, probe])
  return (
    <>
      <instancedMesh ref={ref} args={[geo, mat, tower.parts.length]} castShadow receiveShadow frustumCulled name={name} userData={shadowR !== undefined ? { [OWN_SHADOW]: true } : undefined} />
      <group ref={survRef} name="m360-survivors">
        {survivors.map((s, k) => (
          <group key={s.id} position={[s.x, s.y, s.z]} rotation-y={s.yaw} userData={{ towerSurvivor: s.id }}>
            <MoglinModel action="shy" tone={furOf(s.id)} seed={k * 1.3} />
          </group>
        ))}
      </group>
    </>
  )
}
