// BETA M493 s14b: the Throne's real figures (crucible-guard-models.ts) built from the SHIPPED glbs in public/open/guards/.
// Run: npx tsx src/app/shimmer/open/ather/crucible-guard-models.test.ts   (MUTATE=nopose|stand|oneclip to see it go red)
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { GUARD_IDS, SUIT_ID, guardUrl, SUIT_NODES, WAKE_CLIP, type GuardId } from '../shared/puppet-guards'
import { wakeClipOf, throneGuard, suitBodyGeometry, suitStandGeometry, suitStandTop, wakeSlot, poseWake, armWakeSlot, type ThroneModels } from './crucible-guard-models'
import { SUIT_STAND_H, SUIT_GUNS, THREE_GUNS } from './crucible-guards'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l); if (process.env.VERBOSE) console.log((c ? '  ok ' : '  FAIL ') + l) }
const MUT = process.env.MUTATE ?? ''
async function load(id: string): Promise<GLTF> {
  const b = readFileSync(`public${guardUrl(id as never)}`)
  return new Promise((res, rej) => new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', res, rej))
}
const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3

async function main() {
  const gs = await Promise.all([...GUARD_IDS, SUIT_ID].map(load))
  const guards = {} as Record<GuardId, THREE.Object3D>; GUARD_IDS.forEach((id, i) => { guards[id] = gs[i].scene })
  const s = gs[GUARD_IDS.length]
  const m: ThroneModels = { guards, suit: s.scene, wake: MUT === 'oneclip' ? s.animations.find(a => a.name === WAKE_CLIP)! : wakeClipOf(s.animations), urls: [] }

  // the Three: dressed, armed in 'hand-r' with their throne slot's gun, named for the scene probe
  for (const id of GUARD_IDS) {
    const g = throneGuard(m, id, THREE_GUNS[id])
    ok(g.root.name === `m493-guard-${id}` && !!g.gun && g.gun.parent?.name === 'hand-r' && g.gun.name === `gun:${THREE_GUNS[id]}`, `${id}: armed on hand-r with ${THREE_GUNS[id]} (${g.gun?.name})`)
    ok(g.tris > 1000 && g.meshes >= 2, `${id}: the glb's body (${g.tris} tris, ${g.meshes} meshes), not a placeholder box`)
    g.root.position.set(5, 0, -3); g.root.updateMatrixWorld(true)
    const c0 = g.coverage(); g.addHit(new THREE.Vector3(5, 1.2, -2.85), 1); g.addHit(new THREE.Vector3(5.05, 1.25, -2.85), 1)
    ok(c0 === 0 && g.coverage() > 0 && g.coverage() < 0.5, `${id}: a hit at a world point grows a local grey wound (coverage ${c0} -> ${g.coverage().toFixed(3)})`)
  }
  ok(throneGuard(m, 'seren', 'lance').root !== throneGuard(m, 'seren', 'lance').root && m.guards.seren.getObjectByName('hand-r')!.children.length === 0, 'a guard is a clone: the loaded glb is never armed')

  // the hall's suits: rest pose, feet on y 0, one geometry per gun (the gun in it), the ink hull as its second group
  const bare = suitBodyGeometry(m, 'repeater'); bare.computeBoundingBox()
  const bb = bare.boundingBox!
  ok(Math.abs(bb.min.y) < 0.06 && bb.max.y > 1.6 && bb.max.y < 2.1, `suit body: feet on the floor, human height (y ${bb.min.y.toFixed(2)}..${bb.max.y.toFixed(2)})`)
  ok(bare.groups.length === 2 && bare.groups[1].count === bare.groups[0].count, `suit body: body + its ink hull as two groups (${bare.groups.map(g => g.count).join(' / ')})`)
  const per = SUIT_GUNS.map(id => tris(suitBodyGeometry(m, id)))
  ok(new Set(per).size >= 3, `suit body: the gun is baked in (tris per gun ${per.join(' / ')})`)
  const st = suitStandGeometry(m); st.computeBoundingBox()
  const top = suitStandTop(m)
  ok(st.boundingBox!.max.y > top && st.boundingBox!.min.y > -0.03 && st.boundingBox!.min.y < 0.03, `stand: base on the floor, reaching above the suit's feet (y ${st.boundingBox!.min.y.toFixed(3)}..${st.boundingBox!.max.y.toFixed(3)}, feet ${top})`)
  ok(Math.abs((MUT === 'stand' ? 0.35 : SUIT_STAND_H) - top) < 0.005, `SUIT_STAND_H (the game's hit height) = the glb's stand (${SUIT_STAND_H} vs ${top})`)

  // a waking suit: the glb's own clip, posed by fraction; its stand left behind (the instanced stand stays)
  const w = wakeSlot(m), node = () => w.root.getObjectByName(SUIT_NODES.suit)!
  ok(!w.root.getObjectByName(SUIT_NODES.stand) && !!w.action, 'wake slot: no stand of its own, the wake clip bound')
  const at = (k: number) => { if (MUT !== 'nopose') poseWake(w, k); const p = node().position; return { y: p.y, z: p.z, limbs: ['arm-l', 'arm-r', 'leg-l', 'leg-r', 'head'].map(n => node().getObjectByName(n)!.quaternion.clone()) } }
  const turned = (a: ReturnType<typeof at>, b: ReturnType<typeof at>) => a.limbs.reduce((t, q, i) => t + q.angleTo(b.limbs[i]), 0)
  const a0 = at(0), a5 = at(0.75), a1 = at(1)
  ok(Math.abs(a0.y - top) < 0.01 && Math.abs(a0.z) < 0.01, `wake k=0: on the stand (y ${a0.y.toFixed(3)} z ${a0.z.toFixed(3)})`)
  ok(Math.abs(a1.y) < 0.02 && a1.z > 0.6, `wake k=1: off the stand, a step forward (y ${a1.y.toFixed(3)} z ${a1.z.toFixed(3)})`)
  ok(a5.z > 0.05 && a5.z < a1.z - 0.05 && turned(a5, a0) > 0.1 && turned(a5, a1) > 0.05, `wake mid-motion (k 0.75) differs from both ends (z ${a5.z.toFixed(3)}, limbs turned ${turned(a5, a0).toFixed(3)} / ${turned(a5, a1).toFixed(3)} rad)`)
  armWakeSlot(w, 'lance'); armWakeSlot(w, 'roar')
  const guns = w.root.getObjectByName('hand-r')!.children.filter(c => c.name.startsWith('gun:')).map(c => c.name)
  ok(guns.length === 1 && guns[0] === 'gun:roar', `wake slot re-armed per suit: one gun (${guns.join(',')})`)

  console.log(`crucible-guard-models: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  FAIL ' + f)
  process.exit(fails.length ? 1 : 0)
}
main()
