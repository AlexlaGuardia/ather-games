// BETA M293 s3: npx tsx src/app/shimmer/open/ather/settlement-props.test.ts
// The merged settlement / stall / heap props must draw EXACTLY what the old one-mesh-per-primitive JSX drew. OLD below is that JSX
// rebuilt as plain THREE objects (copied from network-scene.tsx before 2026-11-29); every triangle of both is compared in the
// prop's frame: corner positions, normals, colour (linear) and material setup. Plus the draw-call counts the slice bought.
import * as THREE from 'three'
import { mergeStatic, kindKey, staticMaterial, type StaticKind } from '../shared/static-merge'
import { settlementParts, stallParts, heapParts, h01 } from './settlement-props'
let n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { console.error('✗ ' + m); process.exitCode = 1 } }

type V3 = [number, number, number]
const G = (p?: V3, ry = 0) => { const g = new THREE.Group(); if (p) g.position.set(...p); g.rotation.y = ry; return g }
const M = (geo: THREE.BufferGeometry, col: string, k: StaticKind = {}, p: V3 = [0, 0, 0], r?: V3, s?: V3) => {
  const m = new THREE.Mesh(geo); m.position.set(...p); if (r) m.rotation.set(...r); if (s) m.scale.set(...s)
  m.userData = { col, k }; return m
}
function oldSettlement(id: string): THREE.Group {
  const doors = 3 + Math.floor(h01(id, 1) * 3), turn = h01(id, 2) * Math.PI * 2
  const root = G()
  root.add(M(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#7fae5a', { flat: true }, [0, -1.2, -6], undefined, [11, 5.2, 8]))
  for (let k = 0; k < doors; k++) {
    const a = -0.9 + (k / Math.max(1, doors - 1)) * 1.8, dx = Math.sin(a) * 10.4, dz = -6 + Math.cos(a) * 7.2
    const g = G([dx, 0.05, dz], a); root.add(g)
    g.add(M(new THREE.CircleGeometry(1.05, 16), '#5a3d26', {}, [0, 1.05, 0.05]))
    g.add(M(new THREE.RingGeometry(1.05, 1.32, 16), '#a48a64', {}, [0, 1.05, 0.02]))
    g.add(M(new THREE.SphereGeometry(0.07, 6, 5), '#f4d58a', { basic: true }, [0.55, 1.0, 0.12]))
    g.add(M(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 5), '#6b4a30', {}, [1.7, 0.9, 0.6]))
    g.add(M(new THREE.SphereGeometry(0.2, 8, 6), '#ffe6a6', { emissive: '#ffcf6a', ei: 0.9 }, [1.7, 1.9, 0.6]))
  }
  const w = G([0, 0, 5]); root.add(w)
  w.add(M(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 12, 1, true), '#9c9384', { flat: true, double: true }, [0, 0.45, 0]))
  w.add(M(new THREE.CircleGeometry(1.05, 12), '#3d5a6e', {}, [0, 0.3, 0]))
  for (const side of [-1, 1]) w.add(M(new THREE.BoxGeometry(0.14, 1.8, 0.14), '#6b4a30', {}, [side * 1.05, 1.3, 0]))
  w.add(M(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 6), '#6b4a30', {}, [0, 2.25, 0], [0, 0, Math.PI / 2]))
  const s = G([7, 0, 10], -turn); root.add(s)
  s.add(M(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), '#6b4a30', {}, [0, 1.1, 0]))
  s.add(M(new THREE.BoxGeometry(1.6, 0.45, 0.08), '#b89a6a', {}, [0, 1.85, 0.1]))
  return root
}
function oldStall(): THREE.Group {
  const root = G()
  for (const sx of [-0.75, 0.75]) root.add(M(new THREE.CylinderGeometry(0.22, 0.26, 0.6, 8), '#7a5636', {}, [sx, 0.3, 0.9]))
  root.add(M(new THREE.BoxGeometry(2.1, 0.1, 0.6), '#b89a6a', {}, [0, 0.65, 0.9]))
  for (const [bx, col] of [[-0.5, '#c9a46a'], [0.05, '#8a5aa8'], [0.55, '#6f8f5a']] as const) root.add(M(new THREE.BoxGeometry(0.32, 0.24, 0.3), col, {}, [bx, 0.82, 0.9]))
  const pack = G([0, 0, -0.1]); root.add(pack)
  pack.add(M(new THREE.SphereGeometry(0.55, 10, 8), '#9b7a4e', { flat: true }, [0, 0.75, -0.5]))
  pack.add(M(new THREE.SphereGeometry(0.32, 8, 6), '#7d6a8f', { flat: true }, [0.25, 1.25, -0.55]))
  pack.add(M(new THREE.BoxGeometry(0.36, 0.3, 0.3), '#a6894f', {}, [-0.28, 1.15, -0.45]))
  return root
}
function oldHeap(): THREE.Group {
  const root = G()
  for (const [x, yy, z, r, c] of [[0, 0.5, 0, 0.9, '#9b7a4e'], [0.8, 0.4, 0.5, 0.6, '#7d6a8f'], [-0.7, 0.35, 0.6, 0.55, '#a6894f'], [0.2, 1.2, 0.1, 0.5, '#6f8f5a']] as const)
    root.add(M(new THREE.SphereGeometry(r, 10, 8), c, { flat: true }, [x, yy, z]))
  return root
}

const q = (v: number) => (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4)
/** one line per triangle (its 3 corners: position, normal, colour) + its material setup, sorted: order-free comparison */
function trisOf(geo: THREE.BufferGeometry, kind: string, m: THREE.Matrix4 | null, col: THREE.Color | null): string[] {
  const g = m ? geo.clone().applyMatrix4(m) : geo
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color
  const idx = g.index ? Array.from(g.index.array) : Array.from({ length: P.count }, (_, i) => i)
  const out: string[] = []
  for (let t = 0; t + 2 < idx.length; t += 3) {
    const corners = [idx[t], idx[t + 1], idx[t + 2]].map(i => {
      const c = col ?? new THREE.Color(C.getX(i), C.getY(i), C.getZ(i))
      return [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), c.r, c.g, c.b].map(q).join(',')
    })
    out.push(`${kind}|${corners.join('|')}`)
  }
  return out
}
function oldTris(root: THREE.Group): string[] {
  root.updateMatrixWorld(true)
  const out: string[] = []
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) out.push(...trisOf(m.geometry, kindKey(m.userData.k), m.matrixWorld, new THREE.Color(m.userData.col))) })
  return out.sort()
}
const newTris = (ms: ReturnType<typeof mergeStatic>) => ms.flatMap(x => trisOf(x.geo, x.key, null, null)).sort()
function same(name: string, a: string[], b: string[]) {
  ok(a.length > 0 && a.length === b.length, `${name}: triangle count ${a.length} old vs ${b.length} merged`)
  const diff = a.findIndex((t, i) => t !== b[i])
  ok(diff < 0, `${name}: every triangle identical (first diff at ${diff}: ${a[diff]?.slice(0, 120)} vs ${b[diff]?.slice(0, 120)})`)
}

// ── settlements: every door count the hash gives (3-5) and both turn halves
const ids = ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 'thistle', 'barrow']
const doorsSeen = new Set(ids.map(id => 3 + Math.floor(h01(id, 1) * 3)))
ok(doorsSeen.size >= 2, `test settlements cover more than one door count (${[...doorsSeen]})`)
for (const id of ids) {
  const m = mergeStatic(settlementParts(id))
  same(`settlement ${id}`, oldTris(oldSettlement(id)), newTris(m))
  ok(m.length === 5, `settlement ${id}: 5 draw calls (lambert, flat, basic, door-lamp glow, flat double) not ${m.length}: ${m.map(x => x.key)}`)
}
// ── the stall + the heap
const st = mergeStatic(stallParts()); same('stall', oldTris(oldStall()), newTris(st))
ok(st.length === 2, `stall: 2 draw calls not ${st.length}`)
const hp = mergeStatic(heapParts()); same('heap', oldTris(oldHeap()), newTris(hp))
ok(hp.length === 1, `heap: 1 draw call not ${hp.length}`)
// ── the materials: vertex colours on a white base (diffuse = the old colour), the old flags
const lamp = staticMaterial({ emissive: '#ffcf6a', ei: 0.9 }) as THREE.MeshLambertMaterial
ok(lamp.vertexColors && lamp.color.getHex() === 0xffffff && lamp.emissive.getHexString() === new THREE.Color('#ffcf6a').getHexString() && lamp.emissiveIntensity === 0.9, 'door-lamp material: vertex colours, white base, the old glow')
const well = staticMaterial({ flat: true, double: true }) as THREE.MeshLambertMaterial
ok(well.flatShading && well.side === THREE.DoubleSide && (staticMaterial({}) as THREE.MeshLambertMaterial).side === THREE.FrontSide && !(staticMaterial({}) as THREE.MeshLambertMaterial).flatShading, 'flat / double-sided carried over, plain stays front + smooth')
ok((staticMaterial({ basic: true }) as THREE.Material).type === 'MeshBasicMaterial', 'the door knob stays unlit')
ok(staticMaterial({ flat: true }) === staticMaterial({ flat: true }), 'one shared material per kind')
console.log(`settlement-props: ${n} checks${process.exitCode ? ' — FAILED' : ' — all pass'}`)
