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
// M274 glowmite: all 10 roster Mana'mals are built, so 'an unbuilt one keeps the glow' is now 'every companion has a model' (+ an id with no row still gets none)
ok(COMPANIONS.every(c => !!manamalModel(c.id)), `every companion on the roster has a model (missing: ${COMPANIONS.filter(c => !manamalModel(c.id)).map(c => c.id).join(',')})`)
ok(manamalModel('unbuilt' as never) === null, 'an id with no row has no model: it keeps the glow')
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
const gm = manamalModel('glowmite')   // M274 Glowmite: the Prospecting @15, a SWARM of seven mites in one glb (a rigid mite per bone)
ok(!!gm && gm.h >= 0.35 && gm.h <= 0.75 && gm.walkV < gm.runV, `Glowmite, a hovering swarm: 0.35-0.75 m to the cloud's top, walk under run (got ${gm?.h})`)
{ const b = readFileSync(join(ROOT, 'public', gm!.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { accessors: { count: number }[]; meshes: { primitives: { indices: number }[] }[]; nodes: { name?: string }[] }
  const tris = j.meshes.flatMap(m => m.primitives).reduce((t, p) => t + j.accessors[p.indices].count / 3, 0)
  ok(tris <= 10000, `Glowmite stays light: ${tris} tris <= 10k for the whole swarm`)
  ok(j.meshes.flatMap(m => m.primitives).length <= 2, `Glowmite is 1-2 draw calls (${j.meshes.flatMap(m => m.primitives).length} primitives)`)
  const mites = j.nodes.filter(x => /^b_m\d+$/.test(x.name ?? '')).length; ok(mites >= 5, `Glowmite is a swarm: ${mites} mite bones >= 5`) }
{ const m = JSON.parse(readFileSync(join(ROOT, 'docs/looks/m274-glowmite-2026-11-29/glowmite-metrics.json'), 'utf8'))
  ok(m.idle.lowest_m > 0.08 && m.sit.top_m < 0.15 && m.lie.top_m < 0.15, `Glowmite hovers in idle (lowest ${m.idle.lowest_m} m) and settles on the ground for sit / lie (top ${m.sit.top_m} / ${m.lie.top_m} m)`)
  ok(m.run.length_m > m.idle.length_m * 1.4 && m.walk.spread_m < m.idle.spread_m, `Glowmite run streams out (${m.run.length_m} vs idle ${m.idle.length_m} m long), walk draws in (${m.walk.spread_m} vs ${m.idle.spread_m} m wide)`) }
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
