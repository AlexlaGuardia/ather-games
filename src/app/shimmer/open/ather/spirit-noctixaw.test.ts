// BETA M244 sheet 26: Noctix's four AWAKENED forms (owner preview), the fourth (last) Noctyx-line sheet. Run: npx tsx src/app/shimmer/open/ather/spirit-noctixaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, NOCTIX_AWAKENED, NOCTIX_AW_DIAL, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const glbNodes = (f: string): string[] => { const b = readFileSync(f), jl = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + jl).toString('utf8')).nodes.map((x: { name?: string }) => x.name) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-noctix-2026-11-28'
// names: word for word off the canon line 'Noctix (Water): Noctithar . Undelle (Virtuoso, pure) . Noctivex . Noctixeth'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Noctix (Water):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Noctix \(Water\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.noctix?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.noctix = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === NOCTIX_AWAKENED[n]) && Object.keys(NOCTIX_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(NOCTIX_AWAKENED)})`)
// gallery: four rows, consecutive, bat + storm, branch order
const rows = GALLERY.filter(r => r.aw && r.sp === 'bat' && r.el === 'water')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Noctix's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const parent = SECOND_FORMS.bat!.water!, M: Record<string, any> = {}
for (const n of looks) {
  const L = NOCTIX_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(NOCTIX_AW_DIAL[n] > formGrow('noctix') && L.h > parent.h * 1.1, `${n}: grown past Noctix (dial ${NOCTIX_AW_DIAL[n]} vs ${formGrow('noctix')})`)
  // PROP-STRIP 11-29 (Alex 11-28: nothing that is not part of her): Noctithar's wake + spray, Undelle's ripple rings and Noctivex's spray were
  // ground props, stripped: those three ship NO aura part (metrics aura_tris 0, no 'aura' node in the glb); Noctixeth's lure (her head) stays
  const bare = n !== 'noctixeth', hasAura = existsSync(`public${L.url}`) && glbNodes(`public${L.url}`).includes('aura')
  ok(L.form === 'water' && L.glow?.part === 'aura' && L.glow.energy === true && (bare ? m.aura_tris === 0 && !hasAura : m.aura_tris > 0 && hasAura), `${n}: ${bare ? 'no aura part (ground prop stripped 11-29)' : `the motif (aura part, ${m.aura_tris} tris) glows as energy`}`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  // the live Noctyx-line flier rig, unchanged: 32 bones, the base's clips + timings
  ok(m.bones === 32 && m.height_m === 0.45 && ['idle', 'walk', 'run', 'glide', 'sit', 'lie'].every(c => m[c]), `${n}: the live 32-bone flier rig (${m.bones} bones)`)
  ok(m.walk.planted_foot_drift_max_m < 0.01 || n === 'noctithar', `${n}: planted feet hold in the hop (${m.walk.planted_foot_drift_max_m} m)`)
  ok(['idle', 'walk', 'sit', 'lie'].every(c => m[c].lowest_m > -0.0015) && m.all_lowest_with_aura_glb > -0.004, `${n}: body / eyes / aura keep above the ground (lowest ${m.all_lowest_with_aura_glb} glb)`)
  ok(m.run.lowest_m > 0.05, `${n}: run = flight, up in the air (${m.run.lowest_m} m)`)
  // every awakened art holds her wings OPEN: the idle keeps them spread
  ok(m.noctaw?.idle_wings === 'open' && m.idle.span_m > 0.75 * m.span_rest_glb * m.height_m, `${n}: idle wings open (idle span ${m.idle.span_m} m vs rest ${(m.span_rest_glb * m.height_m).toFixed(3)} m)`)
}
// BODY, not only pose (canon + Alex's 'pose over prop'): Noctithar HOVERS (legs hanging, his body well up: since PROP-STRIP 11-29 his wake is
// gone, a point at its old height holds him where it did, so he is a named hoverer in m244-awakened-check); Undelle stands flat on the floor;
// Noctivex runs on fin feet;
// Noctixeth the roundest, her lure drop on her head bone; the four silhouettes differ
const th = M.noctithar, un = M.undelle, vx = M.noctivex, xe = M.noctixeth
ok(th.noctaw?.hang === true && ['idle', 'sit'].every(c => th[c].lowest_m > 0.04) && th.all_lowest_with_aura_glb > 0.08 && th.all_lowest_with_aura_glb < 0.14, `noctithar: he hovers at his old height with no wake under him (idle body lowest ${th.idle.lowest_m} m, sit ${th.sit.lowest_m}; lowest ${th.all_lowest_with_aura_glb} glb)`)
ok(un.idle.lowest_m < 0.002 && un.all_lowest_with_aura_glb < 0.004 && un.noctaw?.toes === undefined, `undelle: stands flat on the floor (idle lowest ${un.idle.lowest_m} m; pointed toes float in the game, which re-plants the feet)`)
ok([vx, xe].every(x => x.idle.lowest_m < 0.002 && x.sit.lowest_m < 0.01), `noctivex + noctixeth stand on the ground (idle ${vx.idle.lowest_m} / ${xe.idle.lowest_m}, sit ${vx.sit.lowest_m} / ${xe.sit.lowest_m})`)
ok([th, un, vx].every(x => x.noctaw?.aura === undefined) && xe.noctaw?.aura?.head > 0, 'nothing on the ground any more (wake, ripples, spray stripped 11-29); the lure rides her head')
ok(xe.noctaw?.aura?.root === undefined, 'noctixeth: the whole lure follows her head (nothing on the root)')
const wide = (x: any) => x.extent_hi[0] - x.extent_lo[0]
ok(xe.span_rest_glb < Math.min(th.span_rest_glb, un.span_rest_glb, vx.span_rest_glb) && th.span_rest_glb > Math.max(un.span_rest_glb, xe.span_rest_glb), `noctixeth the smallest wings, noctithar wider than the dancer + the pebble (spans ${[th, un, vx, xe].map(x => x.span_rest_glb)}; extents ${[th, un, vx, xe].map(wide).map(v => v.toFixed(2))})`)
const sig = [th, un, vx, xe].map(x => [x.span_rest_glb, x.body_mean_top, x.glb_long])
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
ok(Object.keys(NOCTIX_AWAKENED).length === 4, 'four forms')
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
