// BETA M244 sheet 27: Tidebear's four AWAKENED forms (public, art locked Alex 'yes x 24'), the second Dewbear-line sheet: the slug cocoon's break-out.
// Run: npx tsx src/app/shimmer/open/ather/spirit-tidebearaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, TIDEBEAR_AWAKENED, TIDEBEAR_AW_DIAL, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-tidebear-2026-11-30'
// names: word for word off the canon line 'Tidebear (Water): Tidebrok . Hibernyx (Virtuoso, pure; ruled 2026-07-05) . Tidebvex . Tidebmyr'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Tidebear (Water):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Tidebear \(Water\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.tidebear?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.tidebear = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === TIDEBEAR_AWAKENED[n]) && Object.keys(TIDEBEAR_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(TIDEBEAR_AWAKENED)})`)
// gallery: four rows, consecutive, water-bear + water, branch order
const rows = GALLERY.filter(r => r.aw && r.sp === 'water-bear' && r.el === 'water')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Tidebear's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const parent = SECOND_FORMS['water-bear']!.water!, M: Record<string, any> = {}
for (const n of looks) {
  const L = TIDEBEAR_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (PUBLIC_FORMS is the base-form list; awakenings go public by line: AWAKEN_PUBLIC_LINES)`)
  ok(TIDEBEAR_AW_DIAL[n] > formGrow('tidebear') && L.h > parent.h * 1.2, `${n}: the break-out is bigger than the cocoon (dial ${TIDEBEAR_AW_DIAL[n]} vs ${formGrow('tidebear')})`)
  ok(L.form === 'water' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) glows as energy`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  // the Dewbear line's skeleton plan (rig_bear.py via rig_lumaw.py via rig_tidebaw.py): 24 bones, the bear's clips
  ok(m.bones === 24 && ['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c]), `${n}: the Dewbear line's 24-bone quadruped plan (${m.bones} bones)`)
  ok(m.walk.planted_foot_drift_max_m < 0.01, `${n}: planted feet hold in the walk (${m.walk.planted_foot_drift_max_m} m)`)
  ok(['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c].lowest_m > -0.0015) && m.all_lowest_with_aura_glb > -0.004, `${n}: body / eyes / aura keep above the ground (lowest ${m.all_lowest_with_aura_glb} glb)`)
  ok(m.idle.lowest_m < 0.004, `${n}: stands on the ground (idle lowest ${m.idle.lowest_m} m)`)
}
// the 19k budget (hub 11-30): body + aura tris per glb, eyes excluded, read off the glb's own index accessors
const trisOf = (p: string) => { const b = readFileSync(p), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), o: Record<string, number> = {}
  for (const nd of j.nodes) if (nd.mesh !== undefined) o[nd.name] = (o[nd.name] ?? 0) + j.meshes[nd.mesh].primitives.reduce((a: number, pr: any) => a + j.accessors[pr.indices].count / 3, 0); return o }
for (const n of looks) { const t = trisOf(`public/open/spirits/${n}-rigged.glb`); ok(t.body > 0 && t.body + (t.aura ?? 0) <= 19000, `${n}: body + aura <= 19k tris (${t.body} + ${t.aura ?? 0})`) }
// BODY, not only pose (canon: each its own break-out): Tidebrok the widest (pauldron shards), Hibernyx the biggest dial (the
// ice-titan) and the slim tall column of a body, Tidebvex the lowest top + the longest (head down, mane swept back), Tidebmyr the
// tallest top (her crest); the four silhouettes differ
const br = M.tidebrok, hb = M.hibernyx, bv = M.tidebvex, my = M.tidebmyr, D = TIDEBEAR_AW_DIAL
ok(br.span_glb > Math.max(hb.span_glb, bv.span_glb, my.span_glb), `tidebrok the widest (spans ${[br, hb, bv, my].map(x => x.span_glb)})`)
ok(D.hibernyx > Math.max(D.tidebrok, D.tidebvex, D.tidebmyr), 'hibernyx the biggest (canon: colossal ice-titan)')
ok(bv.body_mean_top < Math.min(br.body_mean_top, hb.body_mean_top, my.body_mean_top) && bv.glb_long > Math.max(br.glb_long, hb.glb_long, my.glb_long), `tidebvex the lowest + longest, head down to sprint (tops ${[br, hb, bv, my].map(x => x.body_mean_top)})`)
ok(my.body_mean_top > Math.max(br.body_mean_top, hb.body_mean_top, bv.body_mean_top), 'tidebmyr the tallest top (her crest)')
const sig = [br, hb, bv, my].map(x => [x.span_glb, x.body_mean_top, x.glb_long])
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
ok(Object.keys(TIDEBEAR_AWAKENED).length === 4, 'four forms')
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
