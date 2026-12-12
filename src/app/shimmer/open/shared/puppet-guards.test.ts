// BETA M493: the Puppet Guard glbs + loader (puppet-guards.ts). Parses the SHIPPED files in public/open/guards/ with three's GLTFLoader.
// Brief /root/athernyx/CANON/design-briefs/puppet-guards.md: human-sized, the Three in colour (never grey), the suit grey and empty,
// a 'hand-r' socket on every figure, three distinct silhouettes, a hit flakes colour to the construct grey (no blood).
// Run: npx tsx src/app/shimmer/open/shared/puppet-guards.test.ts   (MUTATE=grey|nosocket|flake|smile|faceink|even|nocap to see it go red)
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { GUARD_IDS, SUIT_ID, guardUrl, GUARD_SOCKET, SUIT_NODES, WAKE_CLIP, GUARD_GUN, CONSTRUCT_GREY, flakeMask, flakeNoise, dressGuard, armGuard, FACE_NOINK,
  woundAmount, woundMask, surfaceSamples, spreadSites, FLAKE_CAP, type GuardHit } from './puppet-guards'
import { LIVE_FAMILY } from './live-guns'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l); if (process.env.VERBOSE) console.log((c ? "  ok " : "  FAIL ") + l) }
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

/** MUTATE=even: the s2 flake (one amount, evenly over the figure) at the coverage a given wound pattern has: the amount whose share it is */
function flakeAmountFor(cov: number) { let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; let n = 0; for (let i = 0; i < 2000; i++) if (flakeNoise(Math.sin(i * 1.3) * 0.3, (i % 97) / 97 * 1.8, Math.cos(i * 0.7) * 0.2) < m) n++; if (n / 2000 < cov) lo = m; else hi = m } return lo }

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
  // s2: every mesh gets an ink hull EXCEPT the face details (FACE_NOINK): s1's hull round the nose drew the "smile" chevron under it
  let toon = 0, inked = 0, inkedTris = 0, faceInked = 0, face = 0
  d.root.traverse(x => { const m = x as THREE.Mesh; if (!m.isMesh || m.name.endsWith(':ink')) return
    const mt = m.material as THREE.Material; if (mt.type === 'MeshToonMaterial') toon++
    const hull = m.children.find(c => c.name.endsWith(':ink')) as THREE.Mesh | undefined
    if (FACE_NOINK.test(mt.name)) { face++; if (hull || MUT === 'faceink') faceInked++ }
    else if (hull) { inked++; inkedTris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 } })
  ok(toon + inked === d.meshes, `${id}: every coloured mesh is toon (${toon}), and inked unless a face detail (${inked} hulls, ${d.meshes} meshes)`)
  ok(d.tris === t + inkedTris, `${id}: dressGuard tris = body + its hulls (${d.tris})`)
  ok(face >= 4 && faceInked === 0, `${id}: the face details (${face} meshes: eyes, mouth, nose + lids, brows) carry no ink hull`)
  d.setFlake(2); ok(d.flake.value === 1, `${id}: flake clamps to 1`); d.setFlake(-1); ok(d.flake.value === 0, `${id}: flake clamps to 0`)
  const gun = armGuard(d.root, GUARD_GUN[id])
  ok(!!gun && gun.parent?.name === GUARD_SOCKET && gun.name === `gun:${GUARD_GUN[id]}`, `${id}: armGuard hangs gun:${GUARD_GUN[id]} on the socket`)
  // s2 (review 12-12: s1's Three SMILED like toy soldiers): a puppet wearing a remembered face = a STRAIGHT closed mouth line, never a
  // curve, and dead doll eyes (a dull sclera, an iris, a flat lid). The mouth's own verts: level (a smile bends them up at the corners).
  const mouth: THREE.Vector3[] = []; let sclera = 0
  root.updateMatrixWorld(true)
  root.traverse(x => { const m = x as THREE.Mesh; if (!m.isMesh) return; const n = (m.material as THREE.Material).name
    if (n === 'guard-sclera') sclera++
    if (n !== 'guard-mouth') return
    const a = m.geometry.attributes.position
    for (let k = 0; k < a.count; k++) mouth.push(new THREE.Vector3().fromBufferAttribute(a, k).applyMatrix4(m.matrixWorld)) })
  if (MUT === 'smile') { const cx = mouth.reduce((q, v) => q + v.x, 0) / (mouth.length || 1); for (const v of mouth) v.y += 9 * (v.x - cx) ** 2 }   // a 5 mm smile at the corners
  ok(sclera > 0, `${id}: has the doll eyes (guard-sclera)`)
  ok(mouth.length >= 8, `${id}: has a mouth line (${mouth.length} verts)`)
  if (mouth.length) {
    const mb = new THREE.Box3().setFromPoints(mouth), mw = Math.hypot(mb.max.x - mb.min.x, mb.max.z - mb.min.z), mh = mb.max.y - mb.min.y
    ok(mw > 0.03 && mh > 0.002 && mh < 0.008, `${id}: the mouth is a straight closed line, no smile (${(mw * 100).toFixed(1)} cm wide, ${(mh * 1000).toFixed(1)} mm tall)`)
  }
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

// s3 (review 12-12: s2's 50% = an even chip field over the whole figure = DIGITAL CAMOUFLAGE): the flake CLUSTERS ROUND HITS. On each of
// the Three, the shipped glb: a hit's surroundings go grey, the far side of the figure does not; hits add up; the cap holds; setFlake
// still works (as spread synthetic hits); addHit takes a WORLD point. MUTATE=even = s2's behaviour (the same coverage, spread evenly).
for (const id of GUARD_IDS) {
  const g = await load(id), d = dressGuard(g.scene.clone(), false)
  const samp = surfaceSamples(d.root), front = samp.filter(p => p.z > 0.04)
  const site = spreadSites(front, 1)[0]
  d.addHitLocal(site, 1)
  const hits = d.hits(), cov1 = d.coverage()
  const evenAmt = MUT === 'even' ? Math.max(0.001, flakeAmountFor(cov1)) : 0
  const mask = (p: THREE.Vector3, hs: readonly GuardHit[]) => MUT === 'even' ? flakeMask(p.x, p.y, p.z, evenAmt) : woundMask(p.x, p.y, p.z, hs)
  const near = samp.filter(p => p.distanceTo(site) < 0.06), far = samp.filter(p => p.distanceTo(site) > 0.4)
  const nearG = near.filter(p => mask(p, hits)).length / (near.length || 1), farG = far.filter(p => mask(p, hits)).length / (far.length || 1)
  ok(near.length >= 5 && nearG > 0.6 && farG < 0.01 && nearG > 20 * Math.max(farG, 0.005),
    `${id}: ONE hit = a LOCAL wound: ${(nearG * 100).toFixed(0)}% grey within 6 cm of it, ${(farG * 100).toFixed(1)}% beyond 40 cm (${near.length}/${far.length} samples; figure ${(cov1 * 100).toFixed(1)}%)`)
  // the wound's edge thins out: a ring 6-12 cm off is partly grey (ragged, outlying chips), less than the core
  const ring = samp.filter(p => { const r = p.distanceTo(site); return r > 0.07 && r < 0.14 }), ringG = ring.filter(p => mask(p, hits)).length / (ring.length || 1)
  ok(ringG > 0.03 && ringG < nearG * 0.8, `${id}: the wound thins out (core ${(nearG * 100).toFixed(0)}%, 7-14 cm ring ${(ringG * 100).toFixed(0)}%)`)
  // more hits = more grey; neighbours MERGE (two hits 20 cm apart: the point between them flakes more than either alone makes it)
  const sites = spreadSites(front, 10), cov: number[] = []
  for (const n of [1, 4, 10]) { d.clearHits(); for (const p of sites.slice(0, n)) d.addHitLocal(p, 1); cov.push(d.coverage()) }
  ok(cov[0] > 0.01 && cov[1] > cov[0] * 2 && cov[2] > cov[1] * 1.6 && cov[2] < 0.4, `${id}: 1 / 4 / 10 hits = ${cov.map(c => (c * 100).toFixed(1) + '%').join(' / ')}`)
  const a: GuardHit = { x: site.x - 0.1, y: site.y, z: site.z, s: 1 }, b: GuardHit = { ...a, x: site.x + 0.1 }
  ok(woundAmount(site.x, site.y, site.z, [a, b]) > woundAmount(site.x, site.y, site.z, [a]) + 0.1, `${id}: two hits 20 cm apart merge (the point between them flakes more than either alone makes it)`)
  // the cap: shot to pieces, no more than FLAKE_CAP of the surface is grey (and close to it)
  d.clearHits(); for (let k = 0; k < 400; k++) d.addHitLocal(samp[(k * 37) % samp.length], 3)
  const sat = MUT === 'nocap' ? samp.filter(p => flakeMask(p.x, p.y, p.z, 1)).length / samp.length : d.coverage()
  ok(sat <= FLAKE_CAP && sat > 0.8, `${id}: shot to pieces = ${(sat * 100).toFixed(1)}% grey (cap ${FLAKE_CAP * 100}%)`)
  ok(d.hits().length <= 48, `${id}: past the slots, hits merge into their nearest wound (${d.hits().length} wounds after 400)`)
  // setFlake back-compat: synthetic hits, grows with the amount, 0 = none; it leaves addHit wounds alone and clearHits leaves it alone
  d.clearHits()
  const sf = [0.25, 0.5, 0.75, 1].map(v => { d.setFlake(v); return d.coverage() })
  ok(sf.every((v, i) => i === 0 || v > sf[i - 1]) && sf[0] > 0.03 && sf[1] > 0.2 && sf[1] < 0.6 && sf[3] <= FLAKE_CAP, `${id}: setFlake .25/.5/.75/1 = ${sf.map(c => (c * 100).toFixed(0) + '%').join(' / ')}`)
  d.setFlake(0); ok(d.coverage() === 0 && d.hits().length === 0, `${id}: setFlake(0) = untouched`)
  d.setFlake(0.5); const nSyn = d.hits().length; d.addHitLocal(site, 1); d.setFlake(0.5)
  ok(d.hits().length === nSyn + 1, `${id}: setFlake keeps the addHit wounds (${nSyn} synthetic + 1)`)
  d.clearHits(); ok(d.hits().length === nSyn, `${id}: clearHits keeps setFlake's spread`)
  d.setFlake(0)
  // addHit takes a WORLD point: the figure stands yawed and moved in the arena; the wound lands at the same place on the body
  const holder = new THREE.Group(); holder.position.set(4, 0.5, -3); holder.rotation.y = 1.1; holder.add(d.root); holder.updateMatrixWorld(true)
  const wp = d.root.localToWorld(site.clone()); d.addHit(wp, 1)
  const h0 = d.hits()[0]
  ok(!!h0 && Math.hypot(h0.x - site.x, h0.y - site.y, h0.z - site.z) < 1e-4, `${id}: addHit(worldPoint) wounds the figure where the round landed (${h0 ? Math.hypot(h0.x - site.x, h0.y - site.y, h0.z - site.z).toExponential(1) : 'none'} m off)`)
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
    near += Math.abs(a - flakeNoise(p[0] + 0.005, p[1], p[2])); far += Math.abs(a - flakeNoise(p[0] + 0.37, p[1] + 0.21, p[2]))
  }
  // s2: the chips are ~3 cm now (s1: ~12 cm runs), so "neighbours" moved from 1 cm to 5 mm apart
  ok(near < far * 0.4, `flake comes off in PATCHES (5 mm apart differ ${(near / 1000).toFixed(3)}, far ${(far / 1000).toFixed(3)})`)
  // s2 (review 12-12: s1's 50% flake = big smooth blue/grey blobs = CAMOUFLAGE): at 50% the grey comes in SMALL, RAGGED chips. Walk lines
  // over the figure in 2 mm steps: the mean grey run is a few cm (s1 measured 12.0 cm), and torn edges leave slivers under 1 cm (s1: 1%).
  const runs: number[] = []; let cur = 0
  for (let l = 0; l < 200; l++) {
    const y0 = 0.1 + (l * 0.0083) % 1.6, z0 = Math.sin(l) * 0.15
    for (let k = 0; k <= 300; k++) { if (k < 300 && flakeMask(-0.3 + k * 0.002, y0, z0, 0.5)) cur++; else if (cur) { runs.push(cur * 0.002); cur = 0 } }
  }
  const mean = runs.reduce((q, r) => q + r, 0) / runs.length, sliver = runs.filter(r => r < 0.01).length / runs.length
  ok(mean > 0.015 && mean < 0.06, `flake at 50% = small chips: mean grey run ${(mean * 100).toFixed(1)} cm (1.5-6; s1 was 12.0)`)
  ok(sliver > 0.08, `flake edges are ragged: ${(sliver * 100).toFixed(0)}% of grey runs under 1 cm (s1 was 1%)`)
}

console.log(`puppet-guards: ${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log('  FAIL ' + f)
process.exit(fails.length ? 1 : 0)
}
void main()
