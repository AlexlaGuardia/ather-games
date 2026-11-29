// BETA M244 sheet 30: Leparc's four AWAKENED forms (owner preview), the second Lepara-line sheet: a re-shape of the live storm hare that STANDS UP.
// Run: npx tsx src/app/shimmer/open/ather/spirit-leparcaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, LEPARC_AWAKENED, LEPARC_AW_DIAL, LEPARC_AW_LEN, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-leparc-2026-11-28'
// names: word for word off the canon line 'Leparc (Storm): Leparkor . Leparaya . Brontis (Ace, pure) . Leparceth'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Leparc (Storm):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Leparc \(Storm\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.leparc?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.leparc = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === LEPARC_AWAKENED[n]) && Object.keys(LEPARC_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(LEPARC_AWAKENED)})`)
// gallery: four rows, consecutive, rabbit + storm, branch order, right after Lepnix's
const rows = GALLERY.filter(r => r.aw && r.sp === 'rabbit' && r.el === 'storm'), nix = GALLERY.filter(r => r.aw && r.sp === 'rabbit' && r.el === 'water')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Leparc's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
ok(nix.length === 4 && rows[0]?.num === nix[3].num + 1, `Leparc's rows follow Lepnix's (#${nix.map(r => r.num)} then #${rows[0]?.num})`)
const parent = SECOND_FORMS.rabbit!.storm!, M: Record<string, any> = {}
for (const n of looks) {
  const L = LEPARC_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(LEPARC_AW_DIAL[n] > formGrow('leparc') && L.h > parent.h * 1.2, `${n}: the awakened form is bigger than Leparc (dial ${LEPARC_AW_DIAL[n]} vs ${formGrow('leparc')})`)
  ok(L.form === 'storm' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) glows as energy (M250)`)
  ok(Math.abs(L.rig!.glbLen - m.nose_to_tail) < 1e-3 && LEPARC_AW_LEN[n] === L.rig!.glbLen, `${n}: glbLen = her metrics nose_to_tail (${m.nose_to_tail})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9.8k verts (${m.body_verts})`)
  // the live Leparc's rig (the base Lepara's 20 bones via m202 rig_lep.py) + her 'glow' bone (the aura): 21 bones, the five clips
  ok(m.bones === 21 && ['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c]), `${n}: the Lepara rig + the glow bone (${m.bones} bones)`)
  ok(Object.keys(m.aura_bones ?? {}).join() === 'glow', `${n}: every aura piece rides the glow bone (${Object.keys(m.aura_bones ?? {})})`)
  ok(['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c].lowest_m > -0.0015) && m.all_lowest_with_aura_glb > -0.003, `${n}: body / eyes / aura keep above the ground (lowest ${m.all_lowest_with_aura_glb} glb)`)
  ok(m.walk.planted_foot_drift_max_m < 0.012, `${n}: planted feet hold in the hop (${m.walk.planted_foot_drift_max_m} m)`)
  // THE POSE (M250, art #125-128): every one is UP on her hind end in the idle, head joint well over the live rest head (.48 glb)
  ok(m.idle_head_y_min > 0.52 && m.stand < -0.3, `${n}: stands / sits up in her idle (turned ${m.stand} rad, head joint at least ${m.idle_head_y_min} glb)`)
  if (n === 'leparceth') ok(m.idle_lowest > 0.05 && m.hover > 0, `${n}: HOVERS in her idle (art #128: lowest ${m.idle_lowest} glb off the ground)`)
  else ok(m.idle_lowest < 0.004 && m.hover === 0, `${n}: stands on the ground (idle lowest ${m.idle_lowest} glb)`)
}
// BODY, not only colour: Leparkor the broadest, Brontis the tallest at rest (long jagged ears), Leparaya the slimmest of the three
// non-enigma bodies, Leparkor the biggest burst of bolts
const kr = M.leparkor, ay = M.leparaya, bt = M.brontis, cx = M.leparceth
ok(kr.span_glb > Math.max(ay.span_glb, bt.span_glb, cx.span_glb) + 0.02, `leparkor the broadest (${[kr, ay, bt, cx].map(x => x.span_glb)})`)
ok(bt.glb_tall > Math.max(kr.glb_tall, ay.glb_tall, cx.glb_tall) + 0.03, `brontis the tallest at rest (ears: ${[kr, ay, bt, cx].map(x => x.glb_tall)})`)
ok(ay.span_glb < kr.span_glb - 0.03, `leparaya slimmer than leparkor (${ay.span_glb} vs ${kr.span_glb})`)
ok(Object.keys(LEPARC_AWAKENED).length === 4, 'four forms')
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
