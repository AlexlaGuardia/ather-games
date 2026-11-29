// BETA M244 sheet 28: Aurlotl's four AWAKENED forms (owner preview). Run: npx tsx src/app/shimmer/open/ather/spirit-aurlotlaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, AURLOTL_AWAKENED, AURLOTL_AW_DIAL, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-aurlotl-2026-11-28'
// names: word for word off the canon line 'Aurlotl (Mana): Aurlok (Champion) . Aurlysse (Virtuoso) . Aurlis (Ace) . **Aureth** (Enigma, pure)'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Aurlotl (Mana):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Aurlotl \(Mana\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.aurlotl?.[b] ?? '')
ok(canon.length === 4 && named.join() === canon.join(), `AWAKENED_NAMES.aurlotl = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === AURLOTL_AWAKENED[n]) && Object.keys(AURLOTL_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(AURLOTL_AWAKENED)})`)
// gallery: four rows, consecutive from #175 (after Lumebear's), axolotl + mana
const rows = GALLERY.filter(r => r.aw && r.sp === 'axolotl' && r.el === 'mana')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i]) && rows[0].num === 175, `Aurlotl's four rows, consecutive from #175 (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Aurlotl' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Aurlotl, ${r.aw!.branch}`) }
const parent = SECOND_FORMS.axolotl!.mana!
const glbJson = (n: string) => { const b = readFileSync(`public/open/spirits/${n}-rigged.glb`), jl = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + jl).toString('utf8')) }
const ext = (n: string, mesh: string) => { const j = glbJson(n), mi = j.nodes.find((x: { name?: string }) => x.name === mesh).mesh, a = j.accessors[j.meshes[mi].primitives[0].attributes.POSITION]; return { min: a.min as number[], max: a.max as number[], count: a.count as number } }
const BIPED = ['aurlok', 'aurlysse', 'aureth']
for (const n of looks) {
  const L = AURLOTL_AWAKENED[n], m = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8')), up = BIPED.includes(n)
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: her gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(L.name === n && L.form === 'mana' && L.glow?.part === 'aura' && L.glow?.energy === true && L.skin?.emissive === parent.skin?.emissive, `${n}: a mana form look off Aurlotl, aura = an ENERGY glow part (M250)`)
  ok(AURLOTL_AW_DIAL[n] > formGrow('aurlotl') && Math.abs(L.h / parent.h - AURLOTL_AW_DIAL[n] / formGrow('aurlotl')) < 1e-9, `${n}: grown past Aurlotl in the same number space (dial ${AURLOTL_AW_DIAL[n]} vs ${formGrow('aurlotl')})`)
  if (!existsSync(`public${L.url}`)) continue
  const j = glbJson(n), nodes: string[] = j.nodes.map((x: { name?: string }) => x.name), bones = nodes.filter(x => x?.startsWith('b_')), body = ext(n, 'body')
  // PROP-STRIP 11-29 (Alex 11-28: nothing that is not part of her): Aurlok's glyph circle on the ground was a ground prop, stripped; she
  // carries NO aura part (as the base forms); the other three keep theirs (wisps / streaks / glow, all off the ground or on her)
  ok(['body', 'eyes'].every(x => nodes.includes(x)) && nodes.includes('aura') === (n !== 'aurlok'), `${n}: body / eyes${n !== 'aurlok' ? ' / aura' : ', no aura (ground prop stripped)'} parts`)
  ok((j.animations as { name: string }[]).map(a => a.name).sort().join() === 'idle,lie,run,sit,walk', `${n}: five clips`)
  const cap = n === 'aureth' ? 12000 : 9000   // Aureth's faceted crystal frills keep their flat blades through the decimation
  ok(body.count < cap, `${n}: body under ${cap / 1000}k verts (${body.count})`)
  ok(Math.abs(L.rig!.glbLen - (body.max[2] - body.min[2])) < 2e-3, `${n}: glbLen = her rest nose-to-tail (${L.rig!.glbLen} vs ${(body.max[2] - body.min[2]).toFixed(3)})`)
  if (up) {   // the ground biped: legs + arms + a four-bone tail; every clip on the ground, nothing under it; clipV = the metrics' v_glb
    ok(['b_leg_l', 'b_shin_r', 'b_arm_l', 'b_farm_r', 'b_tail4'].every(x => bones.includes(x)) && !bones.some(x => /^b_(fl|hl)_/.test(x)), `${n}: stands on the ground biped (${bones.length} bones)`)
    for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) ok(m[c].lowest_glb > -0.0015 && m[c].body_max_lowest_glb < (c === 'lie' ? 0.10 : 0.04), `${n} ${c}: on the ground (lowest ${m[c].lowest_glb}, body up at most ${m[c].body_max_lowest_glb} glb)`)
    ok(L.rig!.clipV.walk === m.walk.v_glb && L.rig!.clipV.run === m.run.v_glb, `${n}: clipV = her metrics (${m.walk.v_glb} / ${m.run.v_glb})`)
    ok(body.max[1] > 1.0, `${n}: STANDS (rest top ${body.max[1].toFixed(2)} glb; Aurlis on four legs stays near 1.05 with her plumes)`)
  } else {    // Aurlis: four legs on the live lotl skeleton script + the halo bone
    ok(['b_fl_up', 'b_hr_paw', 'b_ear_l', 'b_tail4', 'b_halo'].every(x => bones.includes(x)) && !bones.includes('b_arm_l'), `${n}: the lotl quadruped + halo (${bones.length} bones)`)
    for (const c of ['idle', 'walk', 'run', 'sit', 'lie']) ok(m[c].lowest_m > -0.002 && m[c].lowest_m < 0.02, `${n} ${c}: on the ground (lowest ${m[c].lowest_m} m)`)
    ok(m.weights_bad === 0, `${n}: weights clean`)
  }
}
// what makes each HER, read off the files (rest-pose accessor extents)
if (looks.every(n => existsSync(`public/open/spirits/${n}-rigged.glb`))) {
  const w = (n: string, k: number, mesh = 'body') => { const e = ext(n, mesh); return e.max[k] - e.min[k] }
  ok(!glbJson('aurlok').nodes.some((x: { name?: string }) => x.name === 'aura'), `aurlok: no glyph circle on the ground under her (stripped 11-29)`)
  ok(w('aurlok', 0) > w('aureth', 0) && ext('aurlok', 'body').max[1] > ext('aureth', 'body').max[1], `aurlok: the big one, pauldrons wide (${w('aurlok', 0).toFixed(2)} wide vs Aureth ${w('aureth', 0).toFixed(2)})`)
  const ws = ext('aurlysse', 'aura'); ok(ws.min[1] > 0.2 && w('aurlysse', 0, 'aura') > 1.0, `aurlysse: mana wisps looping round her, off the ground (${w('aurlysse', 0, 'aura').toFixed(2)} wide, from y ${ws.min[1].toFixed(2)})`)
  ok(w('aurlysse', 0) > w('aurlok', 0) - 0.05, `aurlysse: arms flung out wide (${w('aurlysse', 0).toFixed(2)})`)
  const st = ext('aurlis', 'aura'); ok(st.min[2] < ext('aurlis', 'body').min[2] - 0.1 && st.min[1] > 0.05, `aurlis: streaks trailing past her tail (${st.min[2].toFixed(2)} vs tail ${ext('aurlis', 'body').min[2].toFixed(2)})`)
  ok(ext('aurlis', 'body').max[1] < 1.1 && w('aurlis', 2) > 1.4, `aurlis: long and low on four legs (${w('aurlis', 2).toFixed(2)} long, top ${ext('aurlis', 'body').max[1].toFixed(2)})`)
  const gl = ext('aureth', 'aura'); ok(gl.min[1] > 0.2 && gl.max[1] > 0.9, `aureth: the belly glow + motes up round her frills (aura y ${gl.min[1].toFixed(2)}..${gl.max[1].toFixed(2)})`)
}
console.log(`spirit-aurlotlaw: ${pass} pass, ${fails.length} fail`)
if (fails.length) { for (const f of fails) console.log('  FAIL', f); process.exit(1) }
