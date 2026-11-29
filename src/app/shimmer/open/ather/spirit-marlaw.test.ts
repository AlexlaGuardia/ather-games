// BETA M244 sheet 18 (+ M250 energy): Marlotl's four AWAKENED forms (owner preview). Run: npx tsx src/app/shimmer/open/ather/spirit-marlaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, MARLOTL_AWAKENED, MARLOTL_AW_DIAL, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
import { awakenedSlot } from '../../dev/editors/gallery-size'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-marlotl-2026-11-28'
// names: word for word off the canon line 'Marlotl (Water): Marlothar . **Marnami** (Virtuoso, pure: ...) . Marlivex . Marleth'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Marlotl (Water):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Marlotl \(Water\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.marlotl?.[b] ?? '')
ok(canon.length === 4 && named.join() === canon.join(), `AWAKENED_NAMES.marlotl = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === MARLOTL_AWAKENED[n]) && Object.keys(MARLOTL_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(MARLOTL_AWAKENED)})`)
// gallery: four rows, consecutive from #135 (after Tidemere's), axolotl + water
const rows = GALLERY.filter(r => r.aw && r.sp === 'axolotl' && r.el === 'water')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i]) && rows[0].num === 135, `Marlotl's four rows, consecutive from #135 (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Marlotl' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Marlotl, ${r.aw!.branch}`) }
const parent = SECOND_FORMS.axolotl!.water!
const glbJson = (n: string) => { const b = readFileSync(`public/open/spirits/${n}-rigged.glb`), jl = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + jl).toString('utf8')) }
const ext = (n: string, mesh: string) => { const j = glbJson(n), mi = j.nodes.find((x: { name?: string }) => x.name === mesh).mesh, a = j.accessors[j.meshes[mi].primitives[0].attributes.POSITION]; return { min: a.min as number[], max: a.max as number[], count: a.count as number } }
for (const n of looks) {
  const L = MARLOTL_AWAKENED[n], m = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: her gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(L.name === n && L.form === 'water' && L.glow?.part === 'aura' && L.skin?.emissive === parent.skin?.emissive, `${n}: a water form look off Marlotl, aura = glow part`)
  ok(L.glow?.energy === true, `${n}: M250 her water motif is ENERGY (see-through, additive), not a solid prop`)
  // M249: Marlotl unsized by Alex (her grow at HEAD); each dial sits past hers in the same number space
  ok(MARLOTL_AW_DIAL[n] > formGrow('marlotl') && Math.abs(L.h / parent.h - MARLOTL_AW_DIAL[n] / formGrow('marlotl')) < 1e-9, `${n}: grown past Marlotl in the same number space (dial ${MARLOTL_AW_DIAL[n]} vs ${formGrow('marlotl')})`)
  ok(awakenedSlot(n)?.table === 'MARLOTL_AW_DIAL' && awakenedSlot(n)?.was === MARLOTL_AW_DIAL[n], `${n}: the gallery size tool reads her dial (${JSON.stringify(awakenedSlot(n))})`)
  if (!existsSync(`public${L.url}`)) continue
  const j = glbJson(n), nodes: string[] = j.nodes.map((x: { name?: string }) => x.name), bones = nodes.filter(x => x?.startsWith('b_')), body = ext(n, 'body')
  // PROP-STRIP 11-29 (Alex 11-28: nothing that is not part of her): Marlothar's splash arcs + rings and Marnami's ripple rings were ground
  // props, stripped; those two carry NO aura part; Marlivex's frill light + Marleth's gill ribbons (off her body) stay
  const bare = n === 'marlothar' || n === 'marnami'
  ok(['body', 'eyes'].every(x => nodes.includes(x)) && nodes.includes('aura') === !bare, `${n}: body / eyes${bare ? ', no aura (ground prop stripped)' : ' / aura'} parts`)
  ok((j.animations as { name: string }[]).map(a => a.name).sort().join() === 'idle,lie,run,sit,walk', `${n}: five clips`)
  ok(body.count < 9000, `${n}: body under 9k verts (${body.count})`)
  ok(Math.abs(L.rig!.glbLen - (body.max[2] - body.min[2])) < 2e-3, `${n}: glbLen = her rest nose-to-tail (${L.rig!.glbLen} vs ${(body.max[2] - body.min[2]).toFixed(3)})`)
  ok(['b_fl_up', 'b_hr_paw', 'b_ear_l', 'b_tail4', 'b_halo'].every(x => bones.includes(x)) && !bones.includes('b_arm_l'), `${n}: the lotl quadruped + halo (${bones.length} bones)`)
  for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) ok(m[c].lowest_m > -0.002 && m[c].lowest_m < 0.02, `${n} ${c}: on the ground (lowest ${m[c].lowest_m} m)`)
  ok(m.weights_bad === 0, `${n}: weights clean`)
}
// what makes each HER, read off the files (rest-pose accessor extents)
if (looks.every(n => existsSync(`public/open/spirits/${n}-rigged.glb`))) {
  const w = (n: string, k: number, mesh = 'body') => { const e = ext(n, mesh); return e.max[k] - e.min[k] }
  for (const n of ['marlothar', 'marnami']) ok(!glbJson(n).nodes.some((x: { name?: string }) => x.name === 'aura'), `${n}: no ground prop (splash arcs / ripple rings stripped 11-29)`)
  ok(ext('marlothar', 'body').max[1] > ext('marlivex', 'body').max[1] + 0.05, `marlothar: the tall raised frills + crest (top ${ext('marlothar', 'body').max[1].toFixed(2)} vs Marlivex ${ext('marlivex', 'body').max[1].toFixed(2)})`)
  ok(w('marnami', 0) < w('marlothar', 0) && ext('marnami', 'body').min[1] >= 0, `marnami: gills mostly lost (her width ${w('marnami', 0).toFixed(2)} under Marlothar's frills ${w('marlothar', 0).toFixed(2)})`)
  const lv = ext('marlivex', 'aura'); ok(lv.min[1] > 0.2 && lv.min[2] < -0.1, `marlivex: light streaming back off her frills (aura y ${lv.min[1].toFixed(2)}.., z ${lv.min[2].toFixed(2)})`)
  ok(w('marleth', 2) > w('marlothar', 2) + 0.05, `marleth: longer than Marlothar (${w('marleth', 2).toFixed(2)} vs ${w('marlothar', 2).toFixed(2)})`)
  const rn = ext('marleth', 'aura'); ok(rn.min[1] > 0.15 && rn.max[1] - rn.min[1] > 0.2, `marleth: gill ribbons hanging down like rain, clear of the ground (aura y ${rn.min[1].toFixed(2)}..${rn.max[1].toFixed(2)})`)
}
console.log(`spirit-marlaw: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
