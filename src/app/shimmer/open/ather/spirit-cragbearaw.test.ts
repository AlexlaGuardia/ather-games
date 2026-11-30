// BETA M244 sheet 34: Cragbear's four AWAKENED forms (public, art locked Alex 'yes x 24'), the third Dewbear-line sheet: the moss barrel cocoon's break-out.
// Run: npx tsx src/app/shimmer/open/ather/spirit-cragbearaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, CRAGBEAR_AWAKENED, CRAGBEAR_AW_DIAL, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-cragbear-2026-11-30'
// names: word for word off the canon line 'Cragbear (Earth): Cragmok (Champion, pure) . Cragbelle . Cragbris . Cragbeth'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Cragbear (Earth):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Cragbear \(Earth\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.cragbear?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.cragbear = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === CRAGBEAR_AWAKENED[n]) && Object.keys(CRAGBEAR_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(CRAGBEAR_AWAKENED)})`)
// gallery: four rows, consecutive, water-bear + earth, branch order
const rows = GALLERY.filter(r => r.aw && r.sp === 'water-bear' && r.el === 'earth')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Cragbear's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const parent = SECOND_FORMS['water-bear']!.earth!, M: Record<string, any> = {}
for (const n of looks) {
  const L = CRAGBEAR_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (PUBLIC_FORMS is the base-form list; awakenings go public by line: AWAKEN_PUBLIC_LINES)`)
  ok(CRAGBEAR_AW_DIAL[n] > formGrow('cragbear') && L.h > parent.h * 1.2, `${n}: the break-out is bigger than the cocoon (dial ${CRAGBEAR_AW_DIAL[n]} vs ${formGrow('cragbear')})`)
  ok(L.form === 'earth' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) glows as energy`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  // the Dewbear line's skeleton plan (rig_bear.py via rig_lumaw.py via rig_cragbaw.py): 24 bones, the bear's clips
  ok(m.bones === 24 && ['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c]), `${n}: the Dewbear line's 24-bone quadruped plan (${m.bones} bones)`)
  ok(m.walk.planted_foot_drift_max_m < 0.01, `${n}: planted feet hold in the walk (${m.walk.planted_foot_drift_max_m} m)`)
  ok(['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c].lowest_m > -0.0015) && m.all_lowest_with_aura_glb > -0.004, `${n}: body / eyes / aura keep above the ground (lowest ${m.all_lowest_with_aura_glb} glb)`)
  ok(m.idle.lowest_m < 0.004, `${n}: stands on the ground (idle lowest ${m.idle.lowest_m} m)`)
}
// the 19k budget (hub 11-30): body + aura tris per glb, eyes excluded, read off the glb's own index accessors
const trisOf = (p: string) => { const b = readFileSync(p), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), o: Record<string, number> = {}
  for (const nd of j.nodes) if (nd.mesh !== undefined) o[nd.name] = (o[nd.name] ?? 0) + j.meshes[nd.mesh].primitives.reduce((a: number, pr: any) => a + j.accessors[pr.indices].count / 3, 0); return o }
for (const n of looks) { const t = trisOf(`public/open/spirits/${n}-rigged.glb`); ok(t.body > 0 && t.body + (t.aura ?? 0) <= 19000, `${n}: body + aura <= 19k tris (${t.body} + ${t.aura ?? 0})`) }
// NOT GREY / NOT MUDDY (hub lesson 11-30, sheets 31 + 32 failed the look on colour): the glb's COLOR_0 is read as LINEAR by three.js and
// shown through sRGB, so the body's mean colour is taken to display space before judging it. The locked art's earth bears are warm
// orange-brown (body clusters #c86f35 / #bd6d3a / #b68346 / #c07446, sat .6-.7): each form's mean must keep a WARM hue (15-42 deg) and a
// saturation >= 0.45 (a palette stored as display hex without disp() comes out pale + grey; spirit-cragbearaw mutation: sat drops ~.35).
// CRAGBEAR_GLB_DIR points the colour read at another folder (the mutation check uses it); default = the shipped glbs in public/.
const GDIR = process.env.CRAGBEAR_GLB_DIR ?? 'public/open/spirits'
const bodyColour = (p: string) => { const b = readFileSync(p), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), bin = 20 + n + 8
  const nd = j.nodes.find((x: any) => x.name === 'body' && x.mesh !== undefined), pr = j.meshes[nd.mesh].primitives[0], a = j.accessors[pr.attributes.COLOR_0], bv = j.bufferViews[a.bufferView]
  const k = a.type === 'VEC4' ? 4 : 3, sz = a.componentType === 5121 ? 1 : a.componentType === 5123 ? 2 : 4, mx = sz === 1 ? 255 : sz === 2 ? 65535 : 1, o = bin + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), s = [0, 0, 0]
  for (let i = 0; i < a.count; i++) for (let c = 0; c < 3; c++) { const q = o + (i * k + c) * sz; s[c] += (sz === 1 ? b.readUInt8(q) : sz === 2 ? b.readUInt16LE(q) : b.readFloatLE(q)) / mx }
  const d = s.map(v => v / a.count).map(v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), hi = Math.max(...d), lo = Math.min(...d), [r, g, bl] = d
  const h = hi === lo ? 0 : hi === r ? 60 * (((g - bl) / (hi - lo)) % 6) : hi === g ? 60 * ((bl - r) / (hi - lo) + 2) : 60 * ((r - g) / (hi - lo) + 4)
  return { sat: (hi - lo) / hi, hue: (h + 360) % 360, rgb: d.map(v => Math.round(v * 255)) } }
for (const n of looks) { const c = bodyColour(`${GDIR}/${n}-rigged.glb`); ok(c.sat >= 0.45 && c.hue >= 15 && c.hue <= 42, `${n}: body reads warm EARTH orange-brown, not grey/muddy (display mean rgb ${c.rgb}, sat ${c.sat.toFixed(3)}, hue ${c.hue.toFixed(0)})`) }
// DISTINCT FORMS, BODY not recolour (hub lesson 11-30): Cragmok the colossus = the widest (boulder shoulders) and the biggest dial (pure,
// colossal per her art); Cragbris the rolling boulder = the shortest body front to back and nearly as tall as she is long (one ball);
// Cragbeth the geode tortoise-bear = the longest (low shell body, the crest over it); and the four silhouettes differ
const mk = M.cragmok, be = M.cragbelle, bs = M.cragbris, bt = M.cragbeth, D = CRAGBEAR_AW_DIAL
ok(mk.span_glb > Math.max(be.span_glb, bs.span_glb, bt.span_glb), `cragmok the widest (spans ${[mk, be, bs, bt].map(x => x.span_glb)})`)
ok(D.cragmok > Math.max(D.cragbelle, D.cragbris, D.cragbeth), 'cragmok the biggest (pure Champion, the colossus)')
ok(bs.glb_long < Math.min(mk.glb_long, be.glb_long, bt.glb_long) && bs.glb_tall / bs.glb_long > 0.85, `cragbris the boulder: the shortest and round (long ${[mk, be, bs, bt].map(x => x.glb_long)}, tall/long ${(bs.glb_tall / bs.glb_long).toFixed(2)})`)
ok(bt.glb_long > Math.max(mk.glb_long, be.glb_long, bs.glb_long), `cragbeth the longest (the shell body) (long ${[mk, be, bs, bt].map(x => x.glb_long)})`)
const sig = [mk, be, bs, bt].map(x => [x.span_glb, x.body_mean_top, x.glb_long])
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
ok(Object.keys(CRAGBEAR_AWAKENED).length === 4, 'four forms')
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
