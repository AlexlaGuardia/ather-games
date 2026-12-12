// BETA M493: the Puppet Guard glbs + loader (puppet-guards.ts). Parses the SHIPPED files in public/open/guards/ with three's GLTFLoader.
// Brief /root/athernyx/CANON/design-briefs/puppet-guards.md: human-sized, the Three in colour (never grey), the suit grey and empty,
// a 'hand-r' socket on every figure, three distinct silhouettes, a hit flakes colour to the construct grey (no blood).
// Run: npx tsx src/app/shimmer/open/shared/puppet-guards.test.ts   (MUTATE=grey|nosocket|flake to see it go red)
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { GUARD_IDS, SUIT_ID, guardUrl, GUARD_SOCKET, SUIT_NODES, WAKE_CLIP, GUARD_GUN, CONSTRUCT_GREY, flakeMask, flakeNoise, dressGuard, armGuard } from './puppet-guards'
import { LIVE_FAMILY } from './live-guns'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const MUT = process.env.MUTATE ?? ''

async function load(id: string): Promise<GLTF> {
  const b = readFileSync(`public${guardUrl(id as never)}`)
  const ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
  return new Promise((res, rej) => new GLTFLoader().parse(ab, '', res, rej))
}
const sat = (c: THREE.Color) => { const h = { h: 0, s: 0, l: 0 }; c.getHSL(h); return h.s }
const triCount = (o: THREE.Object3D) => { let n = 0; o.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) { const g = m.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3 } }); return n }
/** area-weighted mean saturation of a figure's materials (by triangle count) */
function meanSat(o: THREE.Object3D) {
  let s = 0, n = 0
  o.traverse(x => { const m = x as THREE.Mesh; if (!m.isMesh) return; const c = (m.material as THREE.MeshStandardMaterial).color.clone(); if (MUT === 'grey') c.set(CONSTRUCT_GREY)
    const t = (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; s += sat(c) * t; n += t })
  return s / n
}

async function main() {
const KEEPER_TRIS = 21728   // buildKeeper(DEFAULT_LOOK) with its ink hulls, measured 12-12 (keeper-figure.ts)
const boxes: Record<string, THREE.Box3> = {}
for (const id of GUARD_IDS) {
  const g = await load(id), root = g.scene
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root); boxes[id] = box
  const h = box.max.y - box.min.y
  ok(h > 1.5 && h < 1.95, `${id}: human-sized (${h.toFixed(2)} m; the keeper is 1.80)`)
  ok(Math.abs(box.min.y) < 0.05, `${id}: origin at the feet (min y ${box.min.y.toFixed(3)})`)
  const sock = MUT === 'nosocket' ? undefined : root.getObjectByName(GUARD_SOCKET)
  ok(!!sock, `${id}: has the '${GUARD_SOCKET}' socket`)
  if (sock) {
    const p = sock.getWorldPosition(new THREE.Vector3())
    ok(p.x < 0, `${id}: the socket is on the figure's RIGHT (-x, facing +z like a keeper): x ${p.x.toFixed(2)}`)
    ok(p.y > 0.6 && p.y < 1.4, `${id}: the socket is at hand height (${p.y.toFixed(2)})`)
  }
  ok(meanSat(root) > 0.2, `${id}: in COLOUR, not grey (mean saturation ${meanSat(root).toFixed(2)})`)
  const t = triCount(root)
  ok(t > 1500 && t < KEEPER_TRIS / 2, `${id}: ${t} tris (with ink x2 = ${2 * t}, a keeper is ${KEEPER_TRIS})`)
  // dressing: toon + ink, flake uniform shared; a gun on the socket
  const d = dressGuard(root.clone())
  ok(d.tris === 2 * t, `${id}: dressGuard adds one ink hull per mesh (${d.tris})`)
  let toon = 0; d.root.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).type === 'MeshToonMaterial') toon++ })
  ok(toon * 2 === d.meshes, `${id}: every coloured mesh is toon (${toon}/${d.meshes / 2})`)
  d.setFlake(2); ok(d.flake.value === 1, `${id}: flake clamps to 1`); d.setFlake(-1); ok(d.flake.value === 0, `${id}: flake clamps to 0`)
  const gun = armGuard(d.root, GUARD_GUN[id])
  ok(!!gun && gun.parent?.name === GUARD_SOCKET && gun.name === `gun:${GUARD_GUN[id]}`, `${id}: armGuard hangs gun:${GUARD_GUN[id]} on the socket`)
  armGuard(d.root, 'backbone')
  ok(d.root.getObjectByName(GUARD_SOCKET)!.children.filter(c => c.name.startsWith('gun:')).length === 1, `${id}: a second armGuard swaps, never stacks`)
}
for (const id of Object.values(GUARD_GUN)) ok((LIVE_FAMILY as readonly string[]).includes(id), `GUARD_GUN ${id} is one of the player's own guns`)

// three distinct silhouettes (brief: read from the stances): width / depth / height differ pairwise by a visible margin
const dims = (b: THREE.Box3) => [b.max.x - b.min.x, b.max.z - b.min.z, b.max.y - b.min.y]
for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
  const a = dims(boxes[GUARD_IDS[i]]), b = dims(boxes[GUARD_IDS[j]])
  const diff = Math.max(...a.map((v, k) => Math.abs(v - b[k])))
  ok(diff > 0.06, `${GUARD_IDS[i]} vs ${GUARD_IDS[j]}: silhouettes differ (max bbox diff ${diff.toFixed(2)} m)`)
}
ok(dims(boxes.seren)[0] > dims(boxes.wren)[0] && dims(boxes.seren)[0] > dims(boxes.cade)[0], 'Seren is the widest (feet planted wide)')
ok(boxes.wren.max.y < boxes.seren.max.y - 0.05, 'Wren stands lowest (coiled)')
ok(dims(boxes.cade)[1] > dims(boxes.seren)[1], 'Cade is the deepest (weight on the back foot)')

// the suit: grey, a stand, the parts, the wake clip moves it OFF the stand onto the floor, forward (+z)
{
  const g = await load(SUIT_ID), root = g.scene
  ok(!!root.getObjectByName(SUIT_NODES.stand) && !!root.getObjectByName(SUIT_NODES.suit), 'suit: stand + suit nodes')
  for (const p of SUIT_NODES.parts) ok(!!root.getObjectByName(p), `suit: part ${p}`)
  ok(!!root.getObjectByName(GUARD_SOCKET), 'suit: hand-r socket')
  ok(meanSat(root) < 0.12, `suit: GREY (mean saturation ${meanSat(root).toFixed(2)})`)
  const clip = g.animations.find(a => a.name === WAKE_CLIP) ?? g.animations[0]
  ok(!!clip && g.animations.length >= 1, `suit: has the '${WAKE_CLIP}' clip (${g.animations.map(a => a.name).join(',')})`)
  if (clip) {
    ok(clip.name === WAKE_CLIP, `suit: the clip is named '${WAKE_CLIP}' (${clip.name})`)
    const mixer = new THREE.AnimationMixer(root), act = mixer.clipAction(clip); act.play()
    const suit = root.getObjectByName(SUIT_NODES.suit)!
    mixer.setTime(0); root.updateMatrixWorld(true); const p0 = suit.getWorldPosition(new THREE.Vector3())
    mixer.setTime(clip.duration * 0.999); root.updateMatrixWorld(true); const p1 = suit.getWorldPosition(new THREE.Vector3())
    ok(p0.y > 0.15, `suit: still = standing ON the stand (feet y ${p0.y.toFixed(2)})`)
    ok(Math.abs(p1.y) < 0.02, `suit: woken = feet on the floor (${p1.y.toFixed(3)})`)
    ok(p1.z - p0.z > 0.5, `suit: stepped forward off it (+z ${(p1.z - p0.z).toFixed(2)})`)
    ok(clip.duration > 1 && clip.duration < 3, `suit: the wake takes ${clip.duration.toFixed(2)} s`)
  }
  ok(triCount(root) < KEEPER_TRIS / 2, `suit: ${triCount(root)} tris`)
}

// the flake mask: 0 = all colour, 1 = all grey, more amount = more grey, patches (neighbours agree more than far points)
{
  const pts: [number, number, number][] = []
  for (let i = 0; i < 4000; i++) pts.push([Math.sin(i * 1.3) * 0.3, (i % 97) / 97 * 1.8, Math.cos(i * 0.7) * 0.2])
  const frac = (a: number) => pts.filter(p => flakeMask(p[0], p[1], p[2], MUT === 'flake' ? 0 : a)).length / pts.length
  ok(frac(0) === 0, 'flake 0: no grey')
  ok(frac(1) === 1, 'flake 1: all grey')
  const f = [0.2, 0.4, 0.6, 0.8].map(frac)
  ok(f.every((v, i) => i === 0 || v >= f[i - 1]) && f[0] > 0.02 && f[3] < 0.999 && f[3] - f[0] > 0.3, `flake grows with the amount (${f.map(v => v.toFixed(2)).join(' ')})`)
  let near = 0, far = 0
  for (const p of pts.slice(0, 1000)) {
    const a = flakeNoise(p[0], p[1], p[2])
    near += Math.abs(a - flakeNoise(p[0] + 0.01, p[1], p[2])); far += Math.abs(a - flakeNoise(p[0] + 0.37, p[1] + 0.21, p[2]))
  }
  ok(near < far * 0.4, `flake comes off in PATCHES (1 cm apart differ ${(near / 1000).toFixed(3)}, far ${(far / 1000).toFixed(3)})`)
}

console.log(`puppet-guards: ${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log('  FAIL ' + f)
process.exit(fails.length ? 1 : 0)
}
void main()
