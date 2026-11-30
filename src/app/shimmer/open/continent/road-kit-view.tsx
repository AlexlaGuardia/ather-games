'use client'
// M325 ROAD SURFACE v2, the view (?roads=v2; pure geometry + the canon rule in shared/road-kit.ts). Replaces the continent's
// Roads + Junctions with ONE merged mesh per layer, so the whole network costs a fixed 8 draw calls on Alex's Intel UHD 630
// (the old drawer: one mesh per kind + one per junction part, ~53):
//   edge     (layer edge)      heartland kerb strip / frontier dirt fringe, a little wider than the surface
//   surface  (layer road)      every road + every junction pad + the squares, one asphalt/dirt material with a world-space
//                              grain texture; a pad is the SAME colour and texture as the road it joins and sits in the same
//                              no-depth-write layer, so the old two-tone, z-fighting patches cannot happen
//   lines    (layer junction)  edge lines (heartland), stopped short of every pad
//   paint    (junction + .01)  centre line (dashed; solid through bends), red/white rumble on bend outsides, roundabout
//                              arrows (counter-clockwise: drive on the right), give-way bars at roundabout mouths, stop bars
//   kerb / island              the roundabout centre ring + planted island
//   chevrons + posts           instanced boards on the outside of tight bends, one per direction of travel
// The frontier (trail, pass) gets the dirt surface and fringe only: no paint, no kerb, no boards (canon: transportation.md).
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { drivable, type Region, type RegionJunction } from '../region'
import { groundOrder, groundMat } from '../shared/ground-layers'
import { ribbonXZ, drape, type P2 } from '../shared/road-ribbon'
import { heartland, densify, offsetLine, bends, runsOutside, dashes, strip, chevrons, ccwTangent, rightOf, arrowXZ, annulusXZ, KIT, type Pad } from '../shared/road-kit'

const SURF: Record<string, string> = { paved: '#55575c', road: '#625f5a', trail: '#7d6447', pass: '#8a7462' }
const SQUARE = '#cfc6b2', KERB = '#cbc4b4', ISLAND = '#5d7a43', WHITE = '#e9e7df', GOLD = '#e2b84a', RED = '#b23a30', POST = '#3b3f47'
const RANK: Record<string, number> = { trail: 0, pass: 1, road: 2, paved: 3 }
const LIFT = 0.07

class Buf {
  pos: number[] = []; col: number[] = []
  add(xz: readonly number[], y: (x: number, z: number) => number, hex: string) {
    const n0 = this.pos.length
    drape(xz, y, this.pos)
    // every triangle FRONT-facing from above: a DoubleSide Lambert flips the normal of a back face, so a clockwise
    // triangle lit as if facing down (the first local look: ribbons near black beside a grey pad)
    const P = this.pos
    for (let i = n0; i < P.length; i += 9) {
      const ax = P[i + 3] - P[i], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], bz = P[i + 8] - P[i + 2]
      if (az * bx - ax * bz < 0) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t }
    }
    const c = new THREE.Color(hex)
    for (let i = n0; i < this.pos.length; i += 3) this.col.push(c.r, c.g, c.b)
  }
  geo(uv = false) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    // flat roads: an up normal everywhere (cheaper than computeVertexNormals, and immune to triangle winding)
    const nrm = new Float32Array(this.pos.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
    if (uv) {   // world-space grain: 1 texture repeat per 7 m
      const u = new Float32Array(this.pos.length / 3 * 2)
      for (let i = 0, k = 0; i < this.pos.length; i += 3, k += 2) { u[k] = this.pos[i] / 7; u[k + 1] = this.pos[i + 2] / 7 }
      g.setAttribute('uv', new THREE.BufferAttribute(u, 2))
    }
    g.computeBoundingSphere()
    return g
  }
}

/** Asphalt / dirt grain: a seeded 128² multiplier (0.8..1), fine speckle over soft patches; tiles seamlessly. */
function grainTexture(): THREE.Texture {
  const N = 128, data = new Uint8Array(N * N * 4)
  let seed = 325
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  const coarse = Array.from({ length: 8 * 8 }, rnd)
  const cAt = (x: number, z: number) => coarse[((z & 7) * 8) + (x & 7)]
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const fx = x / 16, fz = z / 16, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz
    const s = (t: number) => t * t * (3 - 2 * t)
    const c = (cAt(ix, iz) * (1 - s(tx)) + cAt(ix + 1, iz) * s(tx)) * (1 - s(tz)) + (cAt(ix, iz + 1) * (1 - s(tx)) + cAt(ix + 1, iz + 1) * s(tx)) * s(tz)
    const v = Math.max(0, Math.min(1, 0.84 + 0.09 * c + 0.07 * rnd() - (rnd() < 0.015 ? 0.12 : 0)))
    const b = Math.round(v * 255), i = (z * N + x) * 4
    data[i] = data[i + 1] = data[i + 2] = b; data[i + 3] = 255
  }
  const t = new THREE.DataTexture(data, N, N)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true
  return t
}

/** The chevron board face: a dark slate board, a glowing amber arrow pointing local +x (mana-tech: it reads after dark). */
function chevronTexture(): THREE.Texture {
  const W = 64, H = 48, data = new Uint8Array(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, border = x < 3 || x >= W - 3 || y < 3 || y >= H - 3
    // a ">" : |x - (20 + |y - 24|·…)| band
    const cy = Math.abs(y - H / 2), cx = 40 - cy * 0.9, inArrow = x > cx - 9 && x < cx && cy < 18
    const [r, g, b] = border ? [205, 200, 188] : inArrow ? [240, 190, 70] : [28, 34, 48]
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255
  }
  const t = new THREE.DataTexture(data, W, H); t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true
  return t
}

export function RoadKit({ R }: { R: Region }) {
  const built = useMemo(() => {
    const edge = new Buf(), surf = new Buf(), lines = new Buf(), paint = new Buf(), kerb = new Buf(), island = new Buf()
    const surfY = (id: string) => (x: number, z: number) => { const t = R.tunnelAt(x, z); return (t && t.cover > 0.3 && t.tunnel.edge === id ? t.y : R.groundAt(x, z)) + LIFT }
    const padY = (x: number, z: number) => R.groundAt(x, z) + LIFT
    const juncs = (R.meta.network?.junctions ?? []).filter(j => j.r > 0)
    const pads: Pad[] = juncs.map(j => ({ x: j.x, z: j.z, r: j.r }))
    const roads = [...drivable(R)].sort((a, b) => (RANK[a.kind] ?? 0) - (RANK[b.kind] ?? 0))
    const boards: { x: number; y: number; z: number; yaw: number; flip: number }[] = [], posts: [number, number, number][] = []
    for (const r of roads) {
      const line = densify(r.pts), y = surfY(r.id), hw = r.width / 2, home = heartland(r.kind)
      edge.add(ribbonXZ(line, hw + (home ? KIT.kerb : KIT.fringe)), y, home ? KERB : '#' + new THREE.Color(SURF[r.kind] ?? SURF.trail).multiplyScalar(0.8).getHexString())
      surf.add(ribbonXZ(line, hw), y, SURF[r.kind] ?? SURF.road)
      if (!home) continue
      const B = bends(line)
      const sAt: number[] = [0]; for (let k = 1; k < line.length; k++) sAt.push(sAt[k - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]))
      for (const run of runsOutside(line, pads)) {
        const sub = run.map(i => line[i]) as P2[]
        for (const side of [1, -1]) lines.add(strip(offsetLine(sub, side * (hw - KIT.edgeIn)), KIT.edgeW), y, WHITE)
        // centre: solid through bends, dashed on the straights (dash phase = arc length, so the pattern runs on)
        let a = 0
        while (a < run.length - 1) {
          const solid = B[run[a]].r < KIT.solidR
          let b = a; while (b < run.length - 1 && (B[run[b + 1]].r < KIT.solidR) === solid) b++
          const seg = run.slice(a, b + 1).map(i => line[i]) as P2[]
          if (seg.length > 1) {
            if (solid) paint.add(strip(seg, KIT.centreW), y, GOLD)
            else for (const d of dashes(seg, KIT.dashOn, KIT.dashOff, sAt[run[a]])) paint.add(strip(d.pts, KIT.centreW), y, GOLD)
          }
          a = Math.max(b, a + 1)
        }
        // rumble: runs of the same tight bend, on its outside (away from the turn), red/white blocks
        a = 0
        while (a < run.length) {
          const q = B[run[a]]
          if (!(q.r < KIT.rumbleR)) { a++; continue }
          let b = a; while (b < run.length - 1 && B[run[b + 1]].r < KIT.rumbleR && B[run[b + 1]].turn === q.turn) b++
          const seg = run.slice(a, b + 1).map(i => line[i]) as P2[]
          if (seg.length > 1) for (const d of dashes(offsetLine(seg, -q.turn * (hw - KIT.rumbleW / 2)), KIT.rumbleLen, 0, sAt[run[a]])) paint.add(strip(d.pts, KIT.rumbleW), y, d.i % 2 ? WHITE : RED)
          a = b + 1
        }
      }
      // chevrons on the outside of tight bends, never in a junction's mouth
      const C = chevrons(line, hw, B)
      const nearPad = (x: number, z: number) => pads.some(j => Math.hypot(x - j.x, z - j.z) < j.r + 10)
      C.posts.forEach((p, i) => {
        const gy = R.groundAt(p[0], p[1])
        if (!Number.isFinite(gy) || nearPad(p[0], p[1])) return
        posts.push([p[0], gy, p[1]])
        for (const bd of [C.boards[i * 2], C.boards[i * 2 + 1]]) boards.push({ x: bd.x + Math.sin(bd.yaw) * 0.05, y: gy, z: bd.z + Math.cos(bd.yaw) * 0.05, yaw: bd.yaw, flip: bd.flip })
      })
    }
    // junction pads: the top road's own surface colour, on the same layer; squares in pale paving on top of them
    const top = (j: RegionJunction) => j.arms.map(a => roads.find(r => r.id === a.edge)).filter(Boolean).sort((a, b) => b!.width - a!.width)[0]
    for (const j of juncs) {
      const t = top(j), home = heartland(t?.kind ?? 'road')
      edge.add(annulusXZ(j.x, j.z, 0, j.r + (home ? KIT.kerb : KIT.fringe)), padY, home ? KERB : '#5f4a33')
      surf.add(annulusXZ(j.x, j.z, 0, j.r), padY, j.kind === 'square' ? SQUARE : SURF[t?.kind ?? 'road'])
      if (j.island) {
        kerb.add(annulusXZ(j.x, j.z, j.island - 0.6, j.island), (x, z) => padY(x, z) + 0.05, KERB)
        island.add(annulusXZ(j.x, j.z, 0, j.island - 0.6), (x, z) => padY(x, z) + 0.03, ISLAND)
        // counter-clockwise arrows (drive on the right), midway between the arms
        const isl = j.island, angs = j.arms.map(a => a.ang).sort((a, b) => a - b), rm = (isl + j.r) / 2
        angs.forEach((a0, i) => {
          const a1 = i + 1 < angs.length ? angs[i + 1] : angs[0] + 2 * Math.PI, a = (a0 + a1) / 2
          paint.add(arrowXZ(j.x + Math.cos(a) * rm, j.z + Math.sin(a) * rm, ccwTangent(a), Math.min(3, (j.r - isl) * 0.6)), padY, WHITE)
        })
      }
      if (j.island || j.kind === 'stop4') for (const arm of j.arms) {
        // the entry lane (right of a car driving IN) gets a bar at the pad's edge: dashed = give way, solid = stop
        const road = roads.find(r => r.id === arm.edge); if (!road || !heartland(road.kind)) continue
        const u: [number, number] = [Math.cos(arm.ang), Math.sin(arm.ang)], d: [number, number] = [-u[0], -u[1]], n = rightOf(d)
        const px = j.x + u[0] * (j.r + 0.8), pz = j.z + u[1] * (j.r + 0.8), w = road.width / 2 - KIT.edgeIn
        const bar: P2[] = [[px, pz], [px + n[0] * w, pz + n[1] * w]]
        if (j.kind === 'stop4') paint.add(strip(bar, 0.45), padY, WHITE)
        else for (const q of dashes(bar, 0.6, 0.4)) paint.add(strip(q.pts, 0.3), padY, WHITE)
      }
    }
    const grain = grainTexture(), chevTex = chevronTexture()
    const boardGeo = new THREE.PlaneGeometry(1.1, 0.8), postGeo = new THREE.BoxGeometry(0.09, 1.3, 0.09)
    const boardMesh = new THREE.InstancedMesh(boardGeo, new THREE.MeshBasicMaterial({ map: chevTex, side: THREE.DoubleSide }), Math.max(1, boards.length))
    const postMesh = new THREE.InstancedMesh(postGeo, new THREE.MeshLambertMaterial({ color: POST }), Math.max(1, posts.length))
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
    boards.forEach((b, i) => { q.setFromAxisAngle(up, b.yaw); m.compose(new THREE.Vector3(b.x, b.y + 1.25, b.z), q, new THREE.Vector3(b.flip, 1, 1)); boardMesh.setMatrixAt(i, m) })
    posts.forEach((p, i) => { m.compose(new THREE.Vector3(p[0], p[1] + 0.65, p[2]), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); postMesh.setMatrixAt(i, m) })
    boardMesh.count = boards.length; postMesh.count = posts.length
    boardMesh.name = 'road-v2:chevrons'; postMesh.name = 'road-v2:chevron-posts'
    for (const im of [boardMesh, postMesh]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = false }
    return { edge: edge.geo(), surf: surf.geo(true), lines: lines.geo(), paint: paint.geo(), kerb: kerb.geo(), island: island.geo(), grain, boardMesh, postMesh }
  }, [R])
  useEffect(() => () => {
    for (const g of [built.edge, built.surf, built.lines, built.paint, built.kerb, built.island]) g.dispose()
    built.grain.dispose(); built.boardMesh.dispose(); built.postMesh.dispose()
    ;(built.boardMesh.material as THREE.MeshBasicMaterial).map?.dispose()
  }, [built])
  const mat = (layer: Parameters<typeof groundOrder>[0]) => groundMat(layer, undefined, true)
  return (
    <>
      <mesh name="road-v2:edge" geometry={built.edge} renderOrder={groundOrder('edge', true)}><meshLambertMaterial vertexColors side={THREE.DoubleSide} {...mat('edge')} /></mesh>
      <mesh name="road-v2:surface" geometry={built.surf} renderOrder={groundOrder('road', true)}><meshLambertMaterial vertexColors map={built.grain} side={THREE.DoubleSide} {...mat('road')} /></mesh>
      <mesh name="road-v2:edge-lines" geometry={built.lines} renderOrder={groundOrder('junction', true)}><meshLambertMaterial vertexColors emissive="#2a2a2a" side={THREE.DoubleSide} {...mat('junction')} /></mesh>
      <mesh name="road-v2:paint" geometry={built.paint} renderOrder={groundOrder('junction', true) + 0.01}><meshLambertMaterial vertexColors emissive="#2a2a2a" side={THREE.DoubleSide} {...mat('junction')} /></mesh>
      <mesh name="road-v2:kerb" geometry={built.kerb} renderOrder={groundOrder('kerb', true)}><meshLambertMaterial vertexColors side={THREE.DoubleSide} {...mat('kerb')} /></mesh>
      <mesh name="road-v2:island" geometry={built.island} renderOrder={groundOrder('island', true)}><meshLambertMaterial vertexColors side={THREE.DoubleSide} {...mat('island')} /></mesh>
      <primitive object={built.boardMesh} />
      <primitive object={built.postMesh} />
    </>
  )
}

/** Harness only (scripts/road-look-check.mts): window.__roads = the frame's draw calls + the road-v2 meshes present. */
export function RoadProbe({ v2 }: { v2: boolean }) {
  const { gl, scene } = useThree()
  const last = useMemo(() => ({ calls: 0, tris: 0 }), [])
  useFrame(() => { last.calls = gl.info.render.calls; last.tris = gl.info.render.triangles })
  useEffect(() => {
    const W = window as unknown as { __roads?: unknown }
    W.__roads = {
      v2, frame: () => ({ ...last }),
      meshes: () => {
        const out: Record<string, number> = {}
        scene.traverse(o => {
          if (!o.name.startsWith('road-v2:') || !(o as THREE.Mesh).isMesh) return
          const g = (o as THREE.Mesh).geometry, n = g.index ? g.index.count : g.attributes.position.count
          const inst = (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 1
          out[o.name] = Math.round(n / 3) * inst
        })
        return out
      },
    }
    return () => { delete W.__roads }
  }, [gl, scene, last, v2])
  return null
}
