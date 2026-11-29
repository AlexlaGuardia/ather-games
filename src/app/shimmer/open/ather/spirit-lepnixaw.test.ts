// BETA M244 sheet 29: Lepnix's four AWAKENED forms (owner preview), the first Lepara-line sheet: a re-shape of the live foal.
// Run: npx tsx src/app/shimmer/open/ather/spirit-lepnixaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, LEPNIX_AWAKENED, LEPNIX_AW_DIAL, LEPNIX_AW_LEN, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-lepnix-2026-11-28'
// names: word for word off the canon line 'Lepnix (Water): Lepnithar . Maraya (Virtuoso, pure) . Lepnivex . Lepnixeth'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Lepnix (Water):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Lepnix \(Water\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.lepnix?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.lepnix = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === LEPNIX_AWAKENED[n]) && Object.keys(LEPNIX_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(LEPNIX_AWAKENED)})`)
// gallery: four rows, consecutive, rabbit + water, branch order
const rows = GALLERY.filter(r => r.aw && r.sp === 'rabbit' && r.el === 'water')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Lepnix's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const parent = SECOND_FORMS.rabbit!.water!, M: Record<string, any> = {}
for (const n of looks) {
  const L = LEPNIX_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(LEPNIX_AW_DIAL[n] > formGrow('lepnix') && L.h > parent.h * 1.2, `${n}: the awakened form is bigger than Lepnix (dial ${LEPNIX_AW_DIAL[n]} vs ${formGrow('lepnix')})`)
  ok(L.form === 'water' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) glows as energy`)
  ok(Math.abs(L.rig!.glbLen - m.nose_to_tail) < 1e-3 && LEPNIX_AW_LEN[n] === L.rig!.glbLen, `${n}: glbLen = her metrics nose_to_tail (${m.nose_to_tail})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9.8k verts (${m.body_verts})`)
  // the live Lepnix's foal rig (m202 rig_lep.py FOAL + trot_lepnix.py via rig_lepnixaw.py): 20 bones, her five clips
  ok(m.bones === 20 && ['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c]), `${n}: the Lepnix foal rig (${m.bones} bones)`)
  ok(m.walk.planted_foot_drift_max_m < 0.012, `${n}: planted hooves hold in the walk (${m.walk.planted_foot_drift_max_m} m)`)
  ok(['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c].lowest_m > -0.0015) && m.all_lowest_with_aura_glb > -0.003, `${n}: body / eyes / aura keep above the ground (lowest ${m.all_lowest_with_aura_glb} glb)`)
  ok(m.idle.lowest_m < 0.004, `${n}: stands on the ground (idle lowest ${m.idle.lowest_m} m)`)
  ok(Object.keys(m.aura_bones ?? {}).length >= 1 && Object.keys(m.aura_bones).every(b => !/^(arm|paw|thigh|foot)_/.test(b)), `${n}: every aura piece rides a body bone, never a leg (${Object.keys(m.aura_bones ?? {})})`)
}
// BODY + POSE, not only colour: Lepnithar the heaviest (most verts of the three non-enigma bodies, thickest legs = most aura round her
// shoulders), Maraya REARS (her idle's top rises far over her standing top), Lepnivex the longest (mane + tail swept back), Lepnixeth
// the tallest at rest (ears + horn); the four signatures differ
const th = M.lepnithar, ma = M.maraya, lv = M.lepnivex, lx = M.lepnixeth
ok(ma.idle_top_max - ma.body_mean_top > 0.06 && [th, lv, lx].every(x => x.idle_top_max - x.body_mean_top < 0.03), `maraya rears in her idle (top max - mean: ${[th, ma, lv, lx].map(x => (x.idle_top_max - x.body_mean_top).toFixed(3))})`)
ok(lv.nose_to_tail > Math.max(th.nose_to_tail, ma.nose_to_tail, lx.nose_to_tail) + 0.05, `lepnivex the longest (${[th, ma, lv, lx].map(x => x.nose_to_tail)})`)
ok(lx.glb_tall > Math.max(th.glb_tall, ma.glb_tall, lv.glb_tall) + 0.03, `lepnixeth the tallest at rest (${[th, ma, lv, lx].map(x => x.glb_tall)})`)
ok(th.aura_tris > Math.max(ma.aura_tris, lv.aura_tris, lx.aura_tris), `lepnithar carries the biggest aura (crown + shoulder ring: ${[th, ma, lv, lx].map(x => x.aura_tris)})`)
ok(Object.keys(LEPNIX_AWAKENED).length === 4, 'four forms')
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
