'use client'
// M360 s6: the graybox city drawn (city.ts builds it). Every part is ONE instance of a unit cube, tinted by its kind: one geometry,
// one flat-shaded material, one draw call for the whole city (M361: render-bound).
// M502 s1: a city with `chunk` set (the painted-lot city, ~2 km across) draws one InstancedMesh per chunk x chunk m square of
// building centres instead, each with its own bounds, so the frustum culls the city in pieces (one mesh would always draw it all).
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { City, CityPartKind } from './city'

const TINT: Record<CityPartKind, string> = {
  floor: '#8a8478', wall: '#a39d92', ceiling: '#8f8a80', roof: '#7d786f', filler: '#96918a', step: '#b3ad9f',
}

/** the parts' indices per draw chunk (one chunk = every part when the city has no `chunk`) */
function chunksOf(city: City): number[][] {
  if (!city.chunk) return [city.parts.map((_, i) => i)]
  const by = new Map<string, number[]>(), C = city.chunk
  city.parts.forEach((p, i) => { const b = city.buildings[p.b], k = `${Math.floor((b.x0 + b.x1) / 2 / C)}_${Math.floor((b.z0 + b.z1) / 2 / C)}`; const a = by.get(k); if (a) a.push(i); else by.set(k, [i]) })
  return [...by.values()]
}

function CityChunk({ city, idx, geo, mat }: { city: City; idx: number[]; geo: THREE.BufferGeometry; mat: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), c = new THREE.Color()
    idx.forEach((pi, i) => {
      const p = city.parts[pi]
      o.position.set(p.x0, p.y0, p.z0); o.scale.set(p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0); o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      c.set(TINT[p.kind]).multiplyScalar(0.9 + ((p.b * 7) % 5) * 0.035)
      m.setColorAt(i, c)
    })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [city, idx])
  return <instancedMesh ref={ref} args={[geo, mat, idx.length]} castShadow receiveShadow frustumCulled name="m502-city-chunk" />
}

export function CityView({ city }: { city: City }) {
  if (city.chunk) return <ChunkedCityView city={city} />
  return <OneMeshCityView city={city} />
}

/** M502 s1: the painted-lot city, one mesh per chunk; __city.hide(v) hides it (a same-page perf A/B) */
function ChunkedCityView({ city }: { city: City }) {
  const grp = useRef<THREE.Group>(null)
  const geo = useMemo(() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0.5, 0.5, 0.5); return g }, [])
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  const chunks = useMemo(() => chunksOf(city), [city])
  useEffect(() => {
    const w = window as unknown as { __city?: unknown }
    const b = city.buildings
    w.__city = { lots: true, seed: city.seed, x0: city.x0, z0: city.z0, nx: city.nx, nz: city.nz, parts: city.parts.length, chunks: chunks.length,
      buildings: b.length, enterable: b.filter(q => q.enter).length, storeys: [1, 2, 3].map(n => b.filter(q => q.storeys === n).length),
      streets: city.cells.filter(c => c === 'street').length, lotCells: city.cells.filter(c => c === 'lot').length, yards: city.cells.filter(c => c === 'yard').length,
      drawn: () => grp.current?.visible ? city.parts.length : 0, hide: (v: boolean) => { if (grp.current) grp.current.visible = !v },
      footprints: () => b.map(q => [q.x0, q.z0, q.x1, q.z1, q.y, q.storeys]),
      at: (x: number, y: number, z: number, r = 0.08) => city.solids(x - r, y - r, z - r, x + r, y + r, z + r).map(p => `${p.kind}#${p.b}`) }
    return () => { delete w.__city }
  }, [city, chunks])
  return <group ref={grp} name="m502-city">{chunks.map((idx, i) => <CityChunk key={i} city={city} idx={idx} geo={geo} mat={mat} />)}</group>
}

function OneMeshCityView({ city }: { city: City }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0.5, 0.5, 0.5); return g }, [])
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), c = new THREE.Color()
    city.parts.forEach((p, i) => {
      o.position.set(p.x0, p.y0, p.z0); o.scale.set(p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0); o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      // a little per-building shade so the blocks read apart in the graybox
      c.set(TINT[p.kind]).multiplyScalar(0.9 + ((p.b * 7) % 5) * 0.035)
      m.setColorAt(i, c)
    })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [city])
  // read-only probe (scripts/m360-tower-check.mts t9): what was drawn and how to walk it
  useEffect(() => {
    const w = window as unknown as { __city?: unknown }
    const b = city.buildings
    w.__city = { seed: city.seed, x0: city.x0, z0: city.z0, nx: city.nx, nz: city.nz, parts: city.parts.length, drawn: () => ref.current?.count ?? 0,
      buildings: b.length, enterable: b.filter(q => q.enter).length, storeys: [1, 2, 3].map(n => b.filter(q => q.storeys === n).length),
      streets: city.cells.filter(c => c === 'street').length, lots: city.cells.filter(c => c === 'lot' || c === 'yard').length, yards: city.cells.filter(c => c === 'yard').length, yardAt: city.cells.flatMap((c, k) => c === 'yard' ? [{ x: city.x0 + (k % city.nx + 0.5) * 8, z: city.z0 + (Math.floor(k / city.nx) + 0.5) * 8 }] : []), gates: city.gates.length, route: city.route,
      visit: city.visit && { ...city.visit, building: b[city.visit.b] },
      at: (x: number, y: number, z: number, r = 0.08) => city.solids(x - r, y - r, z - r, x + r, y + r, z + r).map(p => `${p.kind}#${p.b}`) }
    return () => { delete w.__city }
  }, [city])
  return <instancedMesh ref={ref} args={[geo, mat, city.parts.length]} castShadow receiveShadow frustumCulled name="m360-city" />
}
