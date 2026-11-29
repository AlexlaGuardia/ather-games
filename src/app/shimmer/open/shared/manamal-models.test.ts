// BETA M274 s1: the Mana'mal model rows + the clip pick. Run: npx tsx src/app/shimmer/open/shared/manamal-models.test.ts
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { MANAMAL_MODELS, MANAMAL_PUBLIC, MANAMAL_CLIPS, manamalClip, manamalModel, isPendingManamal } from './manamal-models'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ROOT = join(__dirname, '../../../../..')

ok(MANAMAL_PUBLIC === false, 'owner preview: the model is not public yet')
const d = manamalModel('drifthorn')
ok(!!d, 'Drifthorn has a model row')
ok(manamalModel('tuskroot') === null, 'Tuskroot (not built) has none: it keeps the glow')   // was Rootback until M274 s2 built it
ok(!!d && d.h >= 0.45 && d.h <= 0.75, `a young fawn, small: 0.45-0.75 m (got ${d?.h})`)
const r = manamalModel('rootback')   // M274 s2
ok(!!r && r.h >= 0.5 && r.h <= 0.8 && r.walkV < r.runV, `Rootback, a young cub: 0.5-0.8 m to the mushroom, walk under run (got ${r?.h})`)
const w = manamalModel('wakepup')   // M274 Wakepup: the swimmer that tows a 1.74 m keeper
ok(!!w && w.h >= 0.3 && w.h <= 0.6 && w.walkV < w.runV, `Wakepup, the tow swimmer: 0.3-0.6 m tall, walk under run (got ${w?.h})`)
ok(isPendingManamal('wakepup') && !isPendingManamal('drifthorn'), 'Wakepup waits on its roster row; Drifthorn is a companion')
{ const b = readFileSync(join(ROOT, 'public', w!.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { animations?: { name: string }[] }
  ok((j.animations ?? []).some(a => a.name === 'swim'), 'Wakepup: the glb carries the extra swim clip for the tow') }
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
