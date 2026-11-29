// BETA M244 sheet 13: Tideowl's four AWAKENED forms (owner preview). Run: npx tsx src/app/shimmer/open/ather/spirit-tidowaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, TIDEOWL_AWAKENED, TIDEOWL_AW_DIAL, TIDEOWL_AW_LEN, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
import { alexSized } from '../../dev/editors/m249-sized'  // M249 s2: sizes Alex set in the gallery pass (pinned exactly by gallery-size-m249.test.ts)
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-tideowl-2026-11-28'
// names: word for word off the canon line 'Tideowl (Water): Tidowrok . **Tidelle** (Virtuoso, pure) . Tidowsk . Tidowmyr'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Tideowl (Water):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Tideowl \(Water\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.tideowl?.[b] ?? '')
ok(canon.length === 4 && named.join() === canon.join(), `AWAKENED_NAMES.tideowl = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === TIDEOWL_AWAKENED[n]) && Object.keys(TIDEOWL_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(TIDEOWL_AWAKENED)})`)
// gallery: four rows, consecutive, owl + water, right after Croakrill's (#099-#102)
const rows = GALLERY.filter(r => r.aw && r.sp === 'owl' && r.el === 'water'), prevLast = Math.max(...GALLERY.filter(r => r.aw && r.sp === 'frog' && r.el === 'water').map(r => r.num))
ok(rows.length === 4 && rows.every((r, i) => r.num === prevLast + 1 + i && r.num === 103 + i && r.name === named[i] && r.aw!.look === looks[i]), `Tideowl's rows #103-#106 follow Croakrill's (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Tideowl' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Tideowl, ${r.aw!.branch}`) }
const parent = SECOND_FORMS.owl!.water!
const glbJson = (n: string) => { const b = readFileSync(`public/open/spirits/${n}-rigged.glb`), jl = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + jl).toString('utf8')) }
const pbones = (glbJson('tideowl').nodes as { name?: string }[]).filter(x => x.name?.startsWith('b_')).map(x => x.name).sort().join()
const M: Record<string, any> = {}   // eslint-disable-line @typescript-eslint/no-explicit-any
for (const n of looks) {
  const L = TIDEOWL_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: her gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(L.name === n && L.form === 'water' && L.glow?.part === 'aura' && L.skin?.emissive === parent.skin?.emissive, `${n}: a water form look off Tideowl, aura = glow part`)
  ok(alexSized('awakened:' + n, 'form:tideowl') || (TIDEOWL_AW_DIAL[n] > formGrow('tideowl') && L.h > parent.h * 1.2 && m.dial === TIDEOWL_AW_DIAL[n]), `${n}: grown past Tideowl (dial ${TIDEOWL_AW_DIAL[n]} vs ${formGrow('tideowl')}; rig dial ${m.dial})`)
  ok(!L.rig?.hover && !!L.rig?.fly && Math.abs(m.glb_long - TIDEOWL_AW_LEN[n]) < 1e-3 && L.rig!.glbLen === TIDEOWL_AW_LEN[n], `${n}: an owl on the ground that flies, glbLen = her metrics (${m.glb_long})`)
  for (const c of ['idle', 'walk', 'sit', 'lie']) ok(m[c].lowest_m > -0.0005 && m[c].lowest_m < 0.01, `${n} ${c}: on the ground, nothing under it (lowest ${m[c].lowest_m} m)`)
  ok(m.run.lowest_m > 0.05 && m.all_lowest_with_aura_glb > -0.0015, `${n}: the run is FLIGHT (lowest ${m.run.lowest_m} m); her aura never under the ground (${m.all_lowest_with_aura_glb} glb)`)
  ok(m.quality.springs.peak['walk:earl'] > 0.05 && m.quality.springs.peak['run:wingl'] > 0.05, `${n}: baked springs on the tufts + wing tips`)
  if (!existsSync(`public${L.url}`)) continue
  const j = glbJson(n), nodes: string[] = j.nodes.map((x: { name?: string }) => x.name)
  ok(['body', 'eyes', 'aura'].every(x => nodes.includes(x)) && nodes.filter(x => x?.startsWith('b_')).sort().join() === pbones, `${n}: body / eyes / aura on Tideowl's own ${pbones.split(',').length} bones`)
  ok((j.animations as { name: string }[]).map(a => a.name).sort().join() === 'glide,idle,lie,run,sit,walk', `${n}: the owl's six clips`)
  const bodyVerts = j.accessors[j.meshes[j.nodes.find((x: { name?: string }) => x.name === 'body').mesh].primitives[0].attributes.POSITION].count
  ok(bodyVerts < 9000, `${n}: body under 9k verts (${bodyVerts})`)
}
// what makes each HER, read off the files (rest-pose accessor extents)
const ext = (n: string, mesh: string) => { const j = glbJson(n), mi = j.nodes.find((x: { name?: string }) => x.name === mesh).mesh, a = j.accessors[j.meshes[mi].primitives[0].attributes.POSITION]; return { min: a.min as number[], max: a.max as number[] } }
const span = (n: string, mesh: string, k: number) => { const e = ext(n, mesh); return e.max[k] - e.min[k] }, base = span('tideowl', 'body', 0)
if (looks.every(n => existsSync(`public/open/spirits/${n}-rigged.glb`))) {
  ok(span('tidowrok', 'body', 0) > 1.8 * base && span('tidowmyr', 'body', 0) > 1.8 * base, `spread wings: Tidowrok ${span('tidowrok', 'body', 0).toFixed(2)}, Tidowmyr ${span('tidowmyr', 'body', 0).toFixed(2)} wide vs Tideowl ${base.toFixed(2)}`)
  ok(ext('tidelle', 'body').max[1] > 1.2 * ext('tideowl', 'body').max[1], `tidelle: wings raised high (top ${ext('tidelle', 'body').max[1].toFixed(2)} vs ${ext('tideowl', 'body').max[1].toFixed(2)})`)
  ok(ext('tidowsk', 'body').min[2] < -0.6, `tidowsk: wings swept back, the dive (back z ${ext('tidowsk', 'body').min[2].toFixed(2)})`)
  ok(ext('tidowrok', 'aura').max[1] > 1.0 && span('tidowrok', 'aura', 0) > 1.6, `tidowrok: waves cresting up off both wing tips (aura top ${ext('tidowrok', 'aura').max[1].toFixed(2)}, ${span('tidowrok', 'aura', 0).toFixed(2)} wide)`)
  // PROP-STRIP 11-29 (Alex 11-28: nothing that is not part of her): this was 'tidelle: stands in a pool' (aura from y < .09, 1.1 across):
  // the pool, its ripples + splash are gone, her aura = the drops under her wings + her crown gem
  ok(ext('tidelle', 'aura').min[1] > 0.25 && span('tidelle', 'aura', 0) > 1.5, `tidelle: no pool on the ground, only the drops under both wings + the gem (aura from y ${ext('tidelle', 'aura').min[1].toFixed(3)}, ${span('tidelle', 'aura', 0).toFixed(2)} wide)`)
  ok(ext('tidowsk', 'aura').max[1] > 1.6, `tidowsk: the spear of water rises over her head (top ${ext('tidowsk', 'aura').max[1].toFixed(2)})`)
  ok(span('tidowsk', 'aura', 0) > 0.8 && span('tidowsk', 'aura', 0) < 1.05, `tidowsk: the column winds round her, no splash crown / ripples out past it on the ground (aura ${span('tidowsk', 'aura', 0).toFixed(2)} wide, was 1.18)`)
  ok(ext('tidowmyr', 'aura').min[2] < -0.65 && ext('tidowmyr', 'aura').min[1] < 0.25, `tidowmyr: mist veils off her lower half + trailing off her tail (back z ${ext('tidowmyr', 'aura').min[2].toFixed(2)})`)
}
console.log(`spirit-tidowaw: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
