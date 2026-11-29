// BETA M274 s1: the Mana'mal model rows + the clip pick. Run: npx tsx src/app/shimmer/open/shared/manamal-models.test.ts
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { MANAMAL_MODELS, MANAMAL_PUBLIC, MANAMAL_CLIPS, manamalClip, manamalModel } from './manamal-models'
import { COMPANIONS } from './companion'
import { IDLE } from '../ather/workroom-idlers'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ROOT = join(__dirname, '../../../../..')

ok(MANAMAL_PUBLIC === false, 'owner preview: the model is not public yet')
const d = manamalModel('drifthorn')
ok(!!d, 'Drifthorn has a model row')
ok(manamalModel('glowmite') === null, 'Glowmite (not built) has none: it keeps the glow')   // was Rootback until M274 s2, Tuskroot until M274 tuskroot
ok(!!d && d.h >= 0.45 && d.h <= 0.75, `a young fawn, small: 0.45-0.75 m (got ${d?.h})`)
const r = manamalModel('rootback')   // M274 s2
ok(!!r && r.h >= 0.5 && r.h <= 0.8 && r.walkV < r.runV, `Rootback, a young cub: 0.5-0.8 m to the mushroom, walk under run (got ${r?.h})`)
const w = manamalModel('wakepup')   // M274 Wakepup: the swimmer that tows a 1.74 m keeper
ok(!!w && w.h >= 0.3 && w.h <= 0.6 && w.walkV < w.runV, `Wakepup, the tow swimmer: 0.3-0.6 m tall, walk under run (got ${w?.h})`)
ok(COMPANIONS.some(c => c.id === 'wakepup'), 'Wakepup is on the roster (M273)')
{ const b = readFileSync(join(ROOT, 'public', w!.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { animations?: { name: string }[] }
  ok((j.animations ?? []).some(a => a.name === 'swim'), 'Wakepup: the glb carries the extra swim clip for the tow') }
const ds = manamalModel('deepsail')   // M274 Deepsail: the ridden one, carries a 1.74 m keeper on its flat back
ok(!!ds && ds.h >= 0.8 && ds.h <= 1.4 && ds.walkV < ds.runV, `Deepsail, the ridden raft: 0.8-1.4 m to the fin, walk under run (got ${ds?.h})`)
ok(COMPANIONS.some(c => c.id === 'deepsail'), 'Deepsail is on the roster (M273)')
{ const b = readFileSync(join(ROOT, 'public', ds!.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { animations?: { name: string }[] }
  ok((j.animations ?? []).some(a => a.name === 'swim'), 'Deepsail: the glb carries the extra swim clip for the ride') }
{ const m = JSON.parse(readFileSync(join(ROOT, 'docs/looks/m274-deepsail-2026-11-29/deepsail-metrics.json'), 'utf8'))
  ok(m.walk.length_m >= 1.74 && m.deck_m < 0.9 && m.walk.span_m > 2, `Deepsail carries a keeper: ${m.walk.length_m} m long (>= a 1.74 m keeper), deck ${m.deck_m} m, span ${m.walk.span_m} m`) }
const sp = manamalModel('sporeling')   // M274 Sporeling: the tiny Alchemy @15 that dances by the table on each craft
ok(!!sp && sp.h >= 0.2 && sp.h <= 0.45 && sp.walkV < sp.runV, `Sporeling, tiny: 0.2-0.45 m to the cap, walk under run (got ${sp?.h})`)
{ const b = readFileSync(join(ROOT, 'public', sp!.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { animations?: { name: string }[]; accessors: { count: number }[]; meshes: { primitives: { indices: number }[] }[] }
  ok((j.animations ?? []).some(a => a.name === 'dance'), 'Sporeling: the glb carries the extra dance clip for the workroom idler')
  const tris = j.meshes.flatMap(m => m.primitives).reduce((t, p) => t + j.accessors[p.indices].count / 3, 0)
  ok(tris <= 10000, `Sporeling stays light: ${tris} tris <= 10k`) }
const sh = manamalModel('sporehound')   // M274 Sporehound: the Alchemy @100 that roams round the table and dances on each craft
ok(!!sh && sh.h >= 0.55 && sh.h <= 0.9 && sh.walkV < sh.runV, `Sporehound, a lean hound: 0.55-0.9 m to the ears, walk under run (got ${sh?.h})`)
{ const b = readFileSync(join(ROOT, 'public', sh!.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { animations?: { name: string }[]; accessors: { count: number }[]; meshes: { primitives: { indices: number }[] }[] }
  ok((j.animations ?? []).some(a => a.name === 'dance'), 'Sporehound: the glb carries the extra dance clip for the workroom idler')
  const tris = j.meshes.flatMap(m => m.primitives).reduce((t, p) => t + j.accessors[p.indices].count / 3, 0)
  ok(tris <= 10000, `Sporehound stays light: ${tris} tris <= 10k`) }
const dw = manamalModel('dustwhisker')   // M274 Dustwhisker: the Farming @15 that settles in the Farm room's back corner
ok(!!dw && dw.h >= 0.3 && dw.h <= 0.55 && dw.walkV < dw.runV, `Dustwhisker, a small upright rabbit: 0.3-0.55 m to the ear tips, walk under run (got ${dw?.h})`)
ok(!!dw && Math.abs(dw.walkV - IDLE.walk.dustwhisker.v) < 0.05, `Dustwhisker's walk plays 1:1 at the Farm idler's stroll (${dw?.walkV} vs ${IDLE.walk.dustwhisker.v})`)
{ const b = readFileSync(join(ROOT, 'public', dw!.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { accessors: { count: number }[]; meshes: { primitives: { indices: number }[] }[] }
  const tris = j.meshes.flatMap(m => m.primitives).reduce((t, p) => t + j.accessors[p.indices].count / 3, 0)
  ok(tris <= 10000, `Dustwhisker stays light: ${tris} tris <= 10k`) }
const tk = manamalModel('tuskroot')   // M274 Tuskroot: the Farming @100 that settles in the Farm room's back-right corner
ok(!!tk && tk.h >= 0.55 && tk.h <= 0.9 && tk.walkV < tk.runV, `Tuskroot, a chunky upright boar: 0.55-0.9 m to the mane, walk under run (got ${tk?.h})`)
ok(!!tk && Math.abs(tk.walkV - IDLE.walk.tuskroot.v) < 0.05, `Tuskroot's walk plays 1:1 at the Farm idler's stroll (${tk?.walkV} vs ${IDLE.walk.tuskroot.v})`)
{ const b = readFileSync(join(ROOT, 'public', tk!.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { accessors: { count: number }[]; meshes: { primitives: { indices: number }[] }[] }
  const tris = j.meshes.flatMap(m => m.primitives).reduce((t, p) => t + j.accessors[p.indices].count / 3, 0)
  ok(tris <= 10000, `Tuskroot stays light: ${tris} tris <= 10k`) }
const em = manamalModel('embermole')   // M274 Embermole: the Prospecting @100 (Gemsense), a small ember-flecked mole
ok(!!em && em.h >= 0.25 && em.h <= 0.45 && em.walkV < em.runV, `Embermole, a small mole: 0.25-0.45 m to the ears, walk under run (got ${em?.h})`)
{ const b = readFileSync(join(ROOT, 'public', em!.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { accessors: { count: number }[]; meshes: { primitives: { indices: number }[] }[]; animations?: { name: string }[] }
  const tris = j.meshes.flatMap(m => m.primitives).reduce((t, p) => t + j.accessors[p.indices].count / 3, 0)
  ok(tris <= 10000, `Embermole stays light: ${tris} tris <= 10k`)
  const names = (j.animations ?? []).map(a => a.name); ok(MANAMAL_CLIPS.every(c => names.some(x => x.split('_')[0] === c || x === c)), `Embermole carries every MANAMAL_CLIP (${names.join(',')})`) }
for (const [id, s] of Object.entries(MANAMAL_MODELS)) {
  const glb = join(ROOT, 'public', s!.url), icon = join(ROOT, 'public', s!.icon)
  ok(existsSync(glb) && existsSync(icon), `${id}: glb + icon are in public/`)
  if (!existsSync(glb)) continue
  const b = readFileSync(glb), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { animations?: { name: string }[]; nodes: { name?: string }[]; skins?: unknown[] }
  const names = (j.animations ?? []).map(a => a.name)
  ok(MANAMAL_CLIPS.every(c => names.includes(c)), `${id}: every clip in the glb (${names.join(' ')})`)
  ok(j.nodes.some(x => x.name === 'body') && j.nodes.some(x => x.name === 'eyes') && (j.skins?.length ?? 0) > 0, `${id}: skinned body + eyes nodes`)
}
ok(manamalClip(0, 0) === 'idle' && manamalClip(0.1, 0) === 'idle', 'still = idle')
ok(manamalClip(0.8, 0) === 'walk' && manamalClip(1.39, 0) === 'walk', 'under 1.4 m/s = walk')
ok(manamalClip(1.4, 0) === 'run' && manamalClip(5, 0) === 'run', '1.4 m/s and over = run')
ok(manamalClip(0, 0.9) === 'lie' && manamalClip(0, 0.4) === 'idle', 'the nap skit lies her down')
if (fails) { console.log(`${fails} FAIL`); process.exit(1) } else console.log('ALL PASS')
