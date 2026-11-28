// BETA M244 sheet 20: Noctara's four AWAKENED forms (owner preview), the first Noctyx-line sheet. Run: npx tsx src/app/shimmer/open/ather/spirit-noctaraw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, NOCTARA_AWAKENED, NOCTARA_AW_DIAL, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-noctara-2026-11-28'
// names: word for word off the canon line 'Noctara (Mana): Noctarok (Champion) . Noctaralys (Virtuoso) . Noctavex (Ace) . Aethun (Enigma, pure)'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Noctara (Mana):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Noctara \(Mana\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.noctara?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.noctara = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === NOCTARA_AWAKENED[n]) && Object.keys(NOCTARA_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(NOCTARA_AWAKENED)})`)
// gallery: four rows, consecutive, bat + mana, branch order
const rows = GALLERY.filter(r => r.aw && r.sp === 'bat' && r.el === 'mana')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Noctara's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const parent = SECOND_FORMS.bat!.mana!, M: Record<string, any> = {}
for (const n of looks) {
  const L = NOCTARA_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(NOCTARA_AW_DIAL[n] > formGrow('noctara') && L.h > parent.h * 1.1, `${n}: grown past Noctara (dial ${NOCTARA_AW_DIAL[n]} vs ${formGrow('noctara')})`)
  ok(L.form === 'mana' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) glows as energy`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  // the live Noctyx-line flier rig, unchanged: 32 bones, the base's clips + timings
  ok(m.bones === 32 && m.height_m === 0.45 && ['idle', 'walk', 'run', 'glide', 'sit', 'lie'].every(c => m[c]), `${n}: the live 32-bone flier rig (${m.bones} bones)`)
  ok(m.walk.planted_foot_drift_max_m < 0.01 || n === 'noctaralys', `${n}: planted feet hold in the hop (${m.walk.planted_foot_drift_max_m} m)`)
  ok(['idle', 'walk', 'sit', 'lie'].every(c => m[c].lowest_m > -0.0015) && m.all_lowest_with_aura_glb > -0.004, `${n}: body / eyes / aura keep above the ground (lowest ${m.all_lowest_with_aura_glb} glb)`)
  ok(m.run.lowest_m > 0.05, `${n}: run = flight, up in the air (${m.run.lowest_m} m)`)
  // every awakened art holds her wings OPEN: the idle keeps them spread (the live Noctara's idle wraps them round her)
  ok(m.noctaw?.idle_wings === 'open' && m.idle.span_m > 0.75 * m.span_rest_glb * m.height_m, `${n}: idle wings open (idle span ${m.idle.span_m} m vs rest ${(m.span_rest_glb * m.height_m).toFixed(3)} m)`)
}
// BODY, not only pose (canon): the Virtuoso floats with her legs tucked, the Ace's streak trails far behind her, the four silhouettes differ
const rk = M.noctarok, ly = M.noctaralys, vx = M.noctavex, ae = M.aethun
ok(ly.noctaw?.hover_glb > 0.01 && ['idle', 'sit', 'lie'].every(c => ly[c].lowest_m > 0.004), `noctaralys: she hovers (idle lowest ${ly.idle.lowest_m} m, sit ${ly.sit.lowest_m}, lie ${ly.lie.lowest_m})`)
ok(['idle', 'sit'].every(c => rk[c].lowest_m < 0.002 && ae[c].lowest_m < 0.002), 'noctarok + aethun stand on the ground')
ok(vx.extent_lo[2] < -0.6 && vx.extent_lo[2] < Math.min(rk.extent_lo[2], ly.extent_lo[2], ae.extent_lo[2]) - 0.2, `noctavex: her violet streak trails far behind (back ${vx.extent_lo[2]} glb)`)
ok(vx.span_rest_glb > Math.max(rk.span_rest_glb, ly.span_rest_glb, ae.span_rest_glb) && ly.span_rest_glb < Math.min(rk.span_rest_glb, ae.span_rest_glb), `noctavex the longest wings, noctaralys the shortest (spans ${[rk, ly, vx, ae].map(x => x.span_rest_glb)})`)
const sig = [rk, ly, vx, ae].map(x => [x.span_rest_glb, x.body_mean_top, x.glb_long])
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
ok(Object.keys(NOCTARA_AWAKENED).length === 4, 'four forms')
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
