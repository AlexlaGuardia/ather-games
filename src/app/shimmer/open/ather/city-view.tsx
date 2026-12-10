'use client'
// M360 s6: the graybox city drawn (city.ts builds it). Every part is ONE instance of a unit cube, tinted by its kind: one geometry,
// one flat-shaded material, one draw call for the whole city (M361: render-bound).
// M502 s1: a city with `chunk` set (the painted-lot city, ~2 km across) draws one InstancedMesh per chunk x chunk m square of
// building centres instead, each with its own bounds, so the frustum culls the city in pieces (one mesh would always draw it all).
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { DAY } from '../shared/sky-palette'
import { LEVERS, qualityTier } from '../shared/quality'
import { fogCullDistance } from '../shared/fog-cull'
import { OWN_SHADOW } from '../shared/sun-shadow'   // BETA M524
import type { City, CityPartKind } from './city'

const TINT: Record<CityPartKind, string> = {
  floor: '#8a8478', wall: '#a39d92', ceiling: '#8f8a80', roof: '#7d786f', filler: '#96918a', step: '#b3ad9f',
}

export function CityView({ city }: { city: City }) {
  if (city.chunk) return <ChunkedCityView city={city} />
  return <OneMeshCityView city={city} />
}

// ── M502 s2 PERF: LOD + FOG CULL for the painted-lot city (s1 drew every chunk in the frustum out to the camera's 900 m far plane,
// +4.9 ms). Per 128 m chunk, TWO meshes:
//   shell   every filler part (fillers + wings: a filler is its own simplest form) + ONE box per enterable building (floor to roof)
//   detail  the enterable buildings' real parts (walls, doorway, ceilings, roof, steps): only in a chunk the camera is NEAR
// A chunk beyond the fog's cull distance (the Wilds fog paints everything past it out: shared/fog-cull) draws nothing; a near chunk
// draws its detail and zero-scales its enterables' boxes in its shell; only chunks within SHADOW_R cast shadows. Re-judged when the
// camera has moved CITY_REJUDGE_M (or every second), never per mesh per frame. ──
// M502 s3 PERF (+2.85 -> <= +2 ms): shells cast shadows within 60 m (s2: 90; the detail meshes still cast within CITY_NEAR_M), and
// every box drops its BOTTOM face (never seen: a block stands on its ground) = 10 triangles, not 12. __city.tune({ shadowR, far })
// moves the shadow radius / a far cap at runtime for a same-page A/B (the check reads variants), never saved.
// M502 s4 PERF (s3 +3.0 ms = street-level FILL, not calls/tris): the sun's shadow map covers only a box SUN_SHADOW.half (16 m)
// round the keeper (shared/sun-shadow.ts), so a wall further off samples the map for nothing (three returns 'lit' outside the
// shadow camera). A shell RECEIVES the shadow only within CITY_RECV_R (its own Lambert program, the far chunks draw one without the
// shadow taps: the same pixels), and shells CAST within CITY_SHADOW_R 40 (s3: 60; a 3-storey wall 40 m off cannot reach the 32 m
// box). __city.tune also takes { recvR, mat, order } so the check reads each lever on the same page.
// M502 s5 (Alex 12-08: unlit, ~+1 ms vs +2.4 ms): the shells default to mat 'basic' (unlit, a baked per-face shade, no sun shadow
// taps); __city.tune({ mat: 'lambert' }) is the lit s4 shell, kept as the A/B.
export const CITY_NEAR_M = 40, CITY_SHADOW_R = 40, CITY_RECV_R = 32, CITY_REJUDGE_M = 4
export interface CityTune { shadowR: number; far: number; recvR: number; mat: 'lambert' | 'basic'; order: number }
export const cityTuneOf = (o?: Partial<CityTune> | null): CityTune => ({ shadowR: o?.shadowR ?? CITY_SHADOW_R, far: o?.far ?? Infinity, recvR: o?.recvR ?? CITY_RECV_R, mat: o?.mat ?? 'basic', order: o?.order ?? CITY_RENDER_ORDER })
/** what a chunk d m off (its AABB from the camera) draws: shown (fog cull / far cap), detail (near), casts, receives the sun shadow */
export function chunkLod(d: number, cull: number, t: CityTune, hasDetail: boolean) {
  const show = d < cull
  return { show, near: show && hasDetail && d < CITY_NEAR_M, cast: show && d < t.shadowR, recv: show && t.mat === 'lambert' && d < t.recvR }
}
/** s4 read: the box with a baked per-face shade in its vertex colours (top 1, sides 0.72..0.88) for the unlit 'basic' variant */
export function shadedBox(): THREE.BufferGeometry {
  const g = bottomlessBox(), n = g.getAttribute('normal'), col = new Float32Array(n.count * 3)
  for (let i = 0; i < n.count; i++) { const y = n.getY(i), x = n.getX(i), z = n.getZ(i), f = y > 0.5 ? 1 : x > 0.5 ? 0.86 : x < -0.5 ? 0.72 : z > 0.5 ? 0.8 : 0.88; col.set([f, f, f], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g
}
/** a unit box on [0,1]^3 without its bottom (-y) face */
export function bottomlessBox(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0.5, 0.5, 0.5)
  const ix = g.getIndex()!, keep: number[] = []
  // BoxGeometry's groups: px, nx, py, ny, pz, nz (6 indices each); drop ny (group 3)
  for (const gr of g.groups) if (gr.materialIndex !== 3) for (let i = gr.start; i < gr.start + gr.count; i++) keep.push(ix.getX(i))
  g.setIndex(keep); g.clearGroups(); return g
}
/** drawn BEFORE the ground (opaque, renderOrder first): a building's depth then rejects the comic ground's fragments behind it, so
 *  the city does not pay for ground nobody sees (three sorts opaque by renderOrder, then material, then depth) */
export const CITY_RENDER_ORDER = -1
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)
interface LodChunk { x0: number; z0: number; x1: number; z1: number; shell: number[]; boxes: { b: number; at: number }[]; detail: number[] }
/** the chunks: shell parts (+ a slot per enterable's box, after them), detail parts, the chunk's AABB (of its parts) */
export function lodChunksOf(city: City): LodChunk[] {
  const C = city.chunk ?? 128, by = new Map<string, LodChunk>()
  const key = (b: number) => { const q = city.buildings[b]; return `${Math.floor((q.x0 + q.x1) / 2 / C)}_${Math.floor((q.z0 + q.z1) / 2 / C)}` }
  const get = (b: number) => { const k = key(b); let c = by.get(k); if (!c) { c = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity, shell: [], boxes: [], detail: [] }; by.set(k, c) } return c }
  city.parts.forEach((p, i) => {
    const c = get(p.b), enter = city.buildings[p.b].enter
    if (p.kind === 'filler') c.shell.push(i); else if (enter) c.detail.push(i)
    c.x0 = Math.min(c.x0, p.x0); c.z0 = Math.min(c.z0, p.z0); c.x1 = Math.max(c.x1, p.x1); c.z1 = Math.max(c.z1, p.z1)
  })
  city.buildings.forEach(q => { if (q.enter) { const c = get(q.id); c.boxes.push({ b: q.id, at: c.shell.length + c.boxes.length }) } })
  return [...by.values()]
}
/** the box an enterable building shows from afar: its parts' extent (floor's foot to roof), steps left out */
function enterBox(city: City, b: number, parts: number[]): [number, number, number, number, number, number] {
  const r: [number, number, number, number, number, number] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  for (const i of parts) { const p = city.parts[i]; if (p.b !== b || p.kind === 'step') continue; r[0] = Math.min(r[0], p.x0); r[1] = Math.min(r[1], p.y0); r[2] = Math.min(r[2], p.z0); r[3] = Math.max(r[3], p.x1); r[4] = Math.max(r[4], p.y1); r[5] = Math.max(r[5], p.z1) }
  return r
}
const setPart = (m: THREE.InstancedMesh, i: number, o: THREE.Object3D, c: THREE.Color, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tint: string, b: number) => {
  o.position.set(x0, y0, z0); o.scale.set(x1 - x0, y1 - y0, z1 - z0); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
  c.set(tint).multiplyScalar(0.9 + ((b * 7) % 5) * 0.035); m.setColorAt(i, c)
}

/** M502: the painted-lot city (chunked, LOD, fog-culled); __city.hide(v) hides it (a same-page perf A/B) */
function ChunkedCityView({ city }: { city: City }) {
  const grp = useRef<THREE.Group>(null)
  const geo = useMemo(() => bottomlessBox(), [])
  const tune = useRef(cityTuneOf())
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  // s4: the far shells' own Lambert (no shadow taps) and the unlit read variant; one material per receive state = no program flips
  const matFar = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  const unlit = useMemo(() => ({ geo: shadedBox(), mat: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0.9, 0.9, 0.9) }) }), [])
  const chunks = useMemo(() => lodChunksOf(city), [city])
  // the meshes, built once per city (imperative: a few hundred meshes flip visible/castShadow without a React render)
  const meshes = useMemo(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    return chunks.map(ch => {
      const shell = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>(geo, mat, ch.shell.length + ch.boxes.length), boxM: THREE.Matrix4[] = []
      ch.shell.forEach((pi, i) => { const p = city.parts[pi]; setPart(shell, i, o, c, p.x0, p.y0, p.z0, p.x1, p.y1, p.z1, TINT[p.kind], p.b) })
      for (const q of ch.boxes) { const r = enterBox(city, q.b, ch.detail); setPart(shell, q.at, o, c, r[0], r[1], r[2], r[3], r[4], r[5], TINT.wall, q.b); boxM.push(o.matrix.clone()) }
      shell.receiveShadow = true; shell.castShadow = false; shell.renderOrder = CITY_RENDER_ORDER; shell.name = 'm502-city-shell'; shell.userData[OWN_SHADOW] = true; shell.computeBoundingSphere()   // M524: its cast/recv are chunkLod's, never the sun scan's
      let detail: THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material> | null = null
      if (ch.detail.length) {
        detail = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>(geo, mat, ch.detail.length)
        ch.detail.forEach((pi, i) => { const p = city.parts[pi]; setPart(detail!, i, o, c, p.x0, p.y0, p.z0, p.x1, p.y1, p.z1, TINT[p.kind], p.b) })
        detail.receiveShadow = true; detail.castShadow = true; detail.renderOrder = CITY_RENDER_ORDER; detail.visible = false; detail.name = 'm502-city-detail'; detail.userData[OWN_SHADOW] = true; detail.computeBoundingSphere()
      }
      return { ch, shell, detail, boxM, near: false }
    })
  }, [chunks, city, geo, mat])
  useEffect(() => () => { for (const m of meshes) { m.shell.dispose(); m.detail?.dispose() } }, [meshes])
  useEffect(() => () => { geo.dispose(); mat.dispose(); matFar.dispose(); unlit.geo.dispose(); unlit.mat.dispose() }, [geo, mat, matFar, unlit])
  const last = useRef({ x: Infinity, z: Infinity, t: 0, cull: 0 })
  const tally = useRef({ shells: 0, near: 0, shadow: 0, recv: 0 })
  useFrame(({ camera, scene }, dt) => {
    const L = last.current, p = camera.position
    L.t += dt
    const cam = camera as THREE.PerspectiveCamera
    const fog = scene.fog instanceof THREE.Fog ? Math.max(scene.fog.far, DAY.fogFar * LEVERS[qualityTier()].drawMul) : null
    const cull = Math.min(tune.current.far, cam.isPerspectiveCamera && cam.zoom >= 1 ? fogCullDistance(fog, cam.fov, cam.aspect) : Infinity)
    if (Math.hypot(p.x - L.x, p.z - L.z) < CITY_REJUDGE_M && L.t < 1 && cull === L.cull) return
    L.x = p.x; L.z = p.z; L.t = 0; L.cull = cull
    let shells = 0, near = 0, shadow = 0, recv = 0
    const T = tune.current, basic = T.mat === 'basic'
    for (const m of meshes) {
      const { ch } = m, dx = Math.max(ch.x0 - p.x, 0, p.x - ch.x1), dz = Math.max(ch.z0 - p.z, 0, p.z - ch.z1), d = Math.hypot(dx, dz)
      const lod = chunkLod(d, cull, T, !!m.detail), show = lod.show, nr = lod.near
      m.shell.visible = show; m.shell.castShadow = lod.cast; m.shell.receiveShadow = lod.recv
      m.shell.material = basic ? unlit.mat : lod.recv ? mat : matFar; m.shell.geometry = basic ? unlit.geo : geo; m.shell.renderOrder = T.order
      if (m.detail) { m.detail.material = basic ? unlit.mat : mat; m.detail.geometry = basic ? unlit.geo : geo; m.detail.renderOrder = T.order; m.detail.receiveShadow = !basic }
      if (nr !== m.near) {
        m.near = nr; if (m.detail) m.detail.visible = nr
        ch.boxes.forEach((q, i) => m.shell.setMatrixAt(q.at, nr ? ZERO : m.boxM[i]))
        m.shell.instanceMatrix.needsUpdate = true
      }
      shells += +show; near += +nr; shadow += +m.shell.castShadow; recv += +(show && lod.recv)
    }
    tally.current = { shells, near, shadow, recv }
  })
  useEffect(() => {
    const w = window as unknown as { __city?: unknown }
    const b = city.buildings
    const side = (q: typeof b[number], s: 'w' | 'e' | 'n' | 's') => { const i = q.i + (s === 'w' ? -1 : s === 'e' ? 1 : 0), j = q.j + (s === 'n' ? -1 : s === 's' ? 1 : 0); return i >= 0 && j >= 0 && i < city.nx && j < city.nz && city.cells[i + j * city.nx] === 'street' }
    w.__city = { lots: true, seed: city.seed, x0: city.x0, z0: city.z0, nx: city.nx, nz: city.nz, parts: city.parts.length, chunks: chunks.length,
      buildings: b.length, enterable: b.filter(q => q.enter).length, storeys: [1, 2, 3].map(n => b.filter(q => q.storeys === n).length),
      wings: b.reduce((n, q) => n + (q.wings?.length ?? 0), 0),
      streets: city.cells.filter(c => c === 'street').length, lotCells: city.cells.filter(c => c === 'lot').length, yards: city.cells.filter(c => c === 'yard').length,
      drawn: () => grp.current?.visible ? city.parts.length : 0, hide: (v: boolean) => { if (grp.current) grp.current.visible = !v },
      lod: () => ({ ...tally.current, chunks: chunks.length, ...tune.current }),
      tune: (o: Partial<CityTune> | null) => { tune.current = cityTuneOf(o); last.current.t = 9 },
      // [x0, z0, x1, z1, y, storeys, door side | null, steps, street sides, wings]
      footprints: () => b.map(q => [q.x0, q.z0, q.x1, q.z1, q.y, q.storeys, q.door?.side ?? null, q.door?.steps ?? 0, (['w', 'e', 'n', 's'] as const).filter(s => side(q, s)).join(''), (q.wings ?? []).map(r => [r.x0, r.z0, r.x1, r.z1])]),
      reserved: city.reserved ?? null,
      // [building, x0, z0, x1, z1, 'what it meets' (M502 s3: named, e.g. 'tree@-989,-1135 | prop@...')] per footprint / wing that meets one
      overlapsLive: city.liveSolids ? () => { const f = city.liveSolids!, h = city.liveHits; return b.flatMap(q => [[q.x0, q.z0, q.x1, q.z1], ...(q.wings ?? []).map(r => [r.x0, r.z0, r.x1, r.z1])].filter(([x0, z0, x1, z1]) => f(x0, z0, x1, z1) > 0).map(r => [q.id, ...r, h ? h(r[0], r[1], r[2], r[3]).join(' | ') : '?'])) } : null,
      at: (x: number, y: number, z: number, r = 0.08) => city.solids(x - r, y - r, z - r, x + r, y + r, z + r).map(p => `${p.kind}#${p.b}`) }
    return () => { delete w.__city }
  }, [city, chunks])
  return <group ref={grp} name="m502-city">{meshes.map((m, i) => <group key={i}><primitive object={m.shell} />{m.detail && <primitive object={m.detail} />}</group>)}</group>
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
