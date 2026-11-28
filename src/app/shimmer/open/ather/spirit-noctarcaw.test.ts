// BETA M244 sheet 21: Noctarc's four AWAKENED forms (owner preview), the second Noctyx-line sheet. Run: npx tsx src/app/shimmer/open/ather/spirit-noctarcaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, NOCTARC_AWAKENED, NOCTARC_AW_DIAL, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-noctarc-2026-11-28'
// names: word for word off the canon line 'Noctarc (Storm): Noctarkor . Noctarcelle . Keravis (Ace, pure) . Noctarceth'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Noctarc (Storm):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Noctarc \(Storm\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.noctarc?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.noctarc = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === NOCTARC_AWAKENED[n]) && Object.keys(NOCTARC_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(NOCTARC_AWAKENED)})`)
// gallery: four rows, consecutive, bat + storm, branch order
const rows = GALLERY.filter(r => r.aw && r.sp === 'bat' && r.el === 'storm')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Noctarc's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const parent = SECOND_FORMS.bat!.storm!, M: Record<string, any> = {}
for (const n of looks) {
  const L = NOCTARC_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(NOCTARC_AW_DIAL[n] > formGrow('noctarc') && L.h > parent.h * 1.1, `${n}: grown past Noctarc (dial ${NOCTARC_AW_DIAL[n]} vs ${formGrow('noctarc')})`)
  ok(L.form === 'storm' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) glows as energy`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  // the live Noctyx-line flier rig, unchanged: 32 bones, the base's clips + timings
  ok(m.bones === 32 && m.height_m === 0.45 && ['idle', 'walk', 'run', 'glide', 'sit', 'lie'].every(c => m[c]), `${n}: the live 32-bone flier rig (${m.bones} bones)`)
  ok(m.walk.planted_foot_drift_max_m < 0.01 || n === 'keravis', `${n}: planted feet hold in the hop (${m.walk.planted_foot_drift_max_m} m)`)
  ok(['idle', 'walk', 'sit', 'lie'].every(c => m[c].lowest_m > -0.0015) && m.all_lowest_with_aura_glb > -0.004, `${n}: body / eyes / aura keep above the ground (lowest ${m.all_lowest_with_aura_glb} glb)`)
  ok(m.run.lowest_m > 0.05, `${n}: run = flight, up in the air (${m.run.lowest_m} m)`)
  // every awakened art holds her wings OPEN: the idle keeps them spread
  ok(m.noctaw?.idle_wings === 'open' && m.idle.span_m > 0.75 * m.span_rest_glb * m.height_m, `${n}: idle wings open (idle span ${m.idle.span_m} m vs rest ${(m.span_rest_glb * m.height_m).toFixed(3)} m)`)
}
// BODY, not only pose (canon): the Ace flies (up off the ground, legs hanging), the others stand; Keravis the longest wings, Noctarcelle the
// shortest; Noctarceth the tallest of the standers; the four silhouettes differ
const kr = M.noctarkor, ce = M.noctarcelle, kv = M.keravis, th = M.noctarceth
ok(kv.noctaw?.hover_glb > 0.05 && ['idle', 'sit', 'lie'].every(c => kv[c].lowest_m > 0.02), `keravis: she flies (idle lowest ${kv.idle.lowest_m} m, sit ${kv.sit.lowest_m}, lie ${kv.lie.lowest_m})`)
ok(['idle', 'sit'].every(c => kr[c].lowest_m < 0.002 && ce[c].lowest_m < 0.002 && th[c].lowest_m < 0.002), 'noctarkor + noctarcelle + noctarceth stand on the ground')
ok(kv.span_rest_glb > Math.max(kr.span_rest_glb, ce.span_rest_glb, th.span_rest_glb) && ce.span_rest_glb < Math.min(kr.span_rest_glb, th.span_rest_glb), `keravis the longest wings, noctarcelle the shortest (spans ${[kr, ce, kv, th].map(x => x.span_rest_glb)})`)
ok(th.body_mean_top > Math.max(kr.body_mean_top, ce.body_mean_top), `noctarceth the tallest standing (top ${[kr, ce, th].map(x => x.body_mean_top)})`)
ok(kr.noctaw?.aura?.head > 0 && ce.noctaw?.aura?.head > 0 && th.noctaw?.aura?.head > 0 && kv.noctaw?.aura?.root > 0, 'the sound rings ride her head (Keravis: behind her, on the root)')
const sig = [kr, ce, kv, th].map(x => [x.span_rest_glb, x.body_mean_top, x.glb_long])
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
ok(Object.keys(NOCTARC_AWAKENED).length === 4, 'four forms')
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
