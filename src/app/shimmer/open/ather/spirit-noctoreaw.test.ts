// BETA M244 sheet 25: Noctore's four AWAKENED forms (owner preview), the third Noctyx-line sheet. Run: npx tsx src/app/shimmer/open/ather/spirit-noctoreaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, NOCTORE_AWAKENED, NOCTORE_AW_DIAL, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-noctore-2026-11-28'
// names: word for word off the canon line 'Noctore (Earth): Petrakor (Champion, pure) . Noctorelle . Noctoris . Noctormyr'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Noctore (Earth):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Noctore \(Earth\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.noctore?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.noctore = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === NOCTORE_AWAKENED[n]) && Object.keys(NOCTORE_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(NOCTORE_AWAKENED)})`)
// gallery: four rows, consecutive, bat + earth, branch order
const rows = GALLERY.filter(r => r.aw && r.sp === 'bat' && r.el === 'earth')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Noctore's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const parent = SECOND_FORMS.bat!.earth!, M: Record<string, any> = {}
for (const n of looks) {
  const L = NOCTORE_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(NOCTORE_AW_DIAL[n] > formGrow('noctore') && L.h > parent.h * 1.1, `${n}: grown past Noctore (dial ${NOCTORE_AW_DIAL[n]} vs ${formGrow('noctore')})`)
  ok(L.form === 'earth' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) glows as energy`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  // the live Noctyx-line flier rig, unchanged: 32 bones, the base's clips + timings
  ok(m.bones === 32 && m.height_m === 0.45 && ['idle', 'walk', 'run', 'glide', 'sit', 'lie'].every(c => m[c]), `${n}: the live 32-bone flier rig (${m.bones} bones)`)
  ok(m.walk.planted_foot_drift_max_m < 0.01 || n === 'noctoris', `${n}: planted feet hold in the hop (${m.walk.planted_foot_drift_max_m} m)`)
  ok(['idle', 'walk', 'sit', 'lie'].every(c => m[c].lowest_m > -0.0015) && m.all_lowest_with_aura_glb > -0.004, `${n}: body / eyes / aura keep above the ground (lowest ${m.all_lowest_with_aura_glb} glb)`)
  ok(m.run.lowest_m > 0.05, `${n}: run = flight, up in the air (${m.run.lowest_m} m)`)
  // every awakened art holds her wings OPEN: the idle keeps them spread
  ok(m.noctaw?.idle_wings === 'open' && m.idle.span_m > 0.75 * m.span_rest_glb * m.height_m, `${n}: idle wings open (idle span ${m.idle.span_m} m vs rest ${(m.span_rest_glb * m.height_m).toFixed(3)} m)`)
}
// BODY, not only pose (canon): the Ace flies (up off the ground, legs hanging), the others stand; Noctoris the longest wings, Petrakor the
// widest of the standers, Noctormyr the lowest (crouched); the four silhouettes differ
const pk = M.petrakor, el = M.noctorelle, ns = M.noctoris, my = M.noctormyr
ok(ns.noctaw?.hover_glb > 0.05 && ['idle', 'sit', 'lie'].every(c => ns[c].lowest_m > 0.02), `noctoris: she flies (idle lowest ${ns.idle.lowest_m} m, sit ${ns.sit.lowest_m}, lie ${ns.lie.lowest_m})`)
ok(['idle', 'sit'].every(c => pk[c].lowest_m < 0.002 && el[c].lowest_m < 0.002 && my[c].lowest_m < 0.002), 'petrakor + noctorelle + noctormyr stand on the ground')
ok(ns.span_rest_glb > Math.max(pk.span_rest_glb, el.span_rest_glb, my.span_rest_glb) && pk.span_rest_glb > Math.max(el.span_rest_glb, my.span_rest_glb), `noctoris the longest wings, petrakor the widest stander (spans ${[pk, el, ns, my].map(x => x.span_rest_glb)})`)
ok(my.body_mean_top < Math.min(pk.body_mean_top, el.body_mean_top), `noctormyr the lowest, crouched (top ${[pk, el, my].map(x => x.body_mean_top)})`)
ok(pk.noctaw?.aura?.near > 0 && el.noctaw?.aura?.root > 0 && ns.noctaw?.aura?.root > 0 && my.noctaw?.aura?.near > 0, 'the aura rides her: shards + glints on the body, motes + trail on the root')
const sig = [pk, el, ns, my].map(x => [x.span_rest_glb, x.body_mean_top, x.glb_long])
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
ok(Object.keys(NOCTORE_AWAKENED).length === 4, 'four forms')
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
