// BETA M244 sheet 27: Tidebear's four AWAKENED forms (public, art locked Alex 'yes x 24'), the second Dewbear-line sheet: the slug cocoon's break-out.
// Run: npx tsx src/app/shimmer/open/ather/spirit-tidebearaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, TIDEBEAR_AWAKENED, TIDEBEAR_AW_DIAL, TIDEBEAR_BIPED, SECOND_FORMS, BEAR_GLB_TALL, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-tidebear-2026-11-30', BIP = 'docs/looks/biped-bear-2026-11-30', BIP3 = 'docs/looks/biped-bear-2026-12-01'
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
const parent = SECOND_FORMS['water-bear']!.water!, M: Record<string, any> = {}, Q: Record<string, any> = {}
// M311 s2: the upright three read the biped metrics (rig_bipbear.py / rig_hibup.py); Q = the four-leg sheet-31 metrics
for (const n of looks) {
  const bip = TIDEBEAR_BIPED.has(n), L = TIDEBEAR_AWAKENED[n], q = Q[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  // M311 s3: Tidebrok + Tidebvex re-sculpted upright (docs/looks/biped-bear-2026-12-01); Hibernyx stays on her s2 metrics
  const m = M[n] = bip ? JSON.parse(readFileSync(`${n === 'hibernyx' ? BIP : BIP3}/${n}-biped-metrics.json`, 'utf8')) : q
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (PUBLIC_FORMS is the base-form list; awakenings go public by line: AWAKEN_PUBLIC_LINES)`)
  // M311 s2 (meaning moved): a dial is metres per glb unit, and the upright glbs are taller, so the upright three compare standing TOPS
  if (!bip) ok(TIDEBEAR_AW_DIAL[n] > formGrow('tidebear') && L.h > parent.h * 1.2, `${n}: the break-out is bigger than the cocoon (dial ${TIDEBEAR_AW_DIAL[n]} vs ${formGrow('tidebear')})`)
  else ok(L.h * m.glb_tall > parent.h * BEAR_GLB_TALL.tidebear, `${n}: the break-out stands taller than the cocoon (${(L.h * m.glb_tall).toFixed(2)} vs ${(parent.h * BEAR_GLB_TALL.tidebear).toFixed(2)} m)`)
  ok(L.form === 'water' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) glows as energy`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  // the Dewbear line's skeleton plan (rig_bear.py via rig_lumaw.py via rig_tidebaw.py): 24 bones, the bear's clips; M311 s2: the upright
  // three on the 26-bone biped plan (plans/biped.py), Tidebmyr (her art on four legs) stays on the quad
  ok(m.bones === (bip ? 26 : 24) && ['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c]), `${n}: ${bip ? 'the 26-bone biped' : "the Dewbear line's 24-bone quadruped"} plan (${m.bones} bones)`)
  // M311 s2: standing UP she keeps her size in game: her standing top (h x glb_tall) = the one she had on four legs (dial 3.6 / 4.0 / 3.3)
  const QUAD_DIAL: Record<string, number> = { tidebrok: 3.6, hibernyx: 4.0, tidebvex: 3.3 }, top = L.h * m.glb_tall, was = (L.h / TIDEBEAR_AW_DIAL[n]) * QUAD_DIAL[n] * q.glb_tall
  if (bip) ok(Math.abs(top - was) < 0.01 * was, `${n}: upright she stands as tall in game as on four legs (${top.toFixed(3)} vs ${was.toFixed(3)} m)`)
  ok(m.walk.planted_foot_drift_max_m < 0.01, `${n}: planted feet hold in the walk (${m.walk.planted_foot_drift_max_m} m)`)
  ok(['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c].lowest_m > -0.0015) && m.all_lowest_with_aura_glb > -0.004, `${n}: body / eyes / aura keep above the ground (lowest ${m.all_lowest_with_aura_glb} glb)`)
  ok(m.idle.lowest_m < 0.004, `${n}: stands on the ground (idle lowest ${m.idle.lowest_m} m)`)
}
// the 19k budget (hub 11-30): body + aura tris per glb, eyes excluded, read off the glb's own index accessors
const trisOf = (p: string) => { const b = readFileSync(p), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), o: Record<string, number> = {}
  for (const nd of j.nodes) if (nd.mesh !== undefined) o[nd.name] = (o[nd.name] ?? 0) + j.meshes[nd.mesh].primitives.reduce((a: number, pr: any) => a + j.accessors[pr.indices].count / 3, 0); return o }
for (const n of looks) { const t = trisOf(`public/open/spirits/${n}-rigged.glb`); ok(t.body > 0 && t.body + (t.aura ?? 0) <= 19000, `${n}: body + aura <= 19k tris (${t.body} + ${t.aura ?? 0})`) }
// NOT GREY (hub look 11-30: the first build read flat slate-grey; the art is pale ICE-CYAN, and living things are never grey). The glb's
// COLOR_0 is read as LINEAR by three.js and shown through sRGB, so the body's mean colour is taken to display space before judging it:
// saturation >= 0.27 (the first build sat 0.17-0.20, the art's body #9fdfe8 is 0.31) and the hue cyan (175-200 deg)
const bodyColour = (p: string) => { const b = readFileSync(p), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), bin = 20 + n + 8
  const nd = j.nodes.find((x: any) => x.name === 'body' && x.mesh !== undefined), pr = j.meshes[nd.mesh].primitives[0], a = j.accessors[pr.attributes.COLOR_0], bv = j.bufferViews[a.bufferView]
  const k = a.type === 'VEC4' ? 4 : 3, sz = a.componentType === 5121 ? 1 : a.componentType === 5123 ? 2 : 4, mx = sz === 1 ? 255 : sz === 2 ? 65535 : 1, o = bin + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), s = [0, 0, 0]
  for (let i = 0; i < a.count; i++) for (let c = 0; c < 3; c++) { const q = o + (i * k + c) * sz; s[c] += (sz === 1 ? b.readUInt8(q) : sz === 2 ? b.readUInt16LE(q) : b.readFloatLE(q)) / mx }
  const d = s.map(v => v / a.count).map(v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), hi = Math.max(...d), lo = Math.min(...d), [r, g, bl] = d
  const h = hi === lo ? 0 : hi === r ? 60 * (((g - bl) / (hi - lo)) % 6) : hi === g ? 60 * ((bl - r) / (hi - lo) + 2) : 60 * ((r - g) / (hi - lo) + 4)
  return { sat: (hi - lo) / hi, hue: (h + 360) % 360, rgb: d.map(v => Math.round(v * 255)) } }
for (const n of looks) { const c = bodyColour(`public/open/spirits/${n}-rigged.glb`); ok(c.sat >= 0.27 && c.hue >= 175 && c.hue <= 200, `${n}: body reads ICE-CYAN, not grey (display mean rgb ${c.rgb}, sat ${c.sat.toFixed(3)}, hue ${c.hue.toFixed(0)})`) }
// BODY, not only pose (canon: each its own break-out): Tidebrok the widest (pauldron shards), Hibernyx the biggest dial (the
// ice-titan) and the slim tall column of a body, Tidebvex the lowest top + the longest (head down, mane swept back), Tidebmyr the
// tallest top (her crest); the four silhouettes differ
const br = M.tidebrok, hb = M.hibernyx, bv = M.tidebvex, my = M.tidebmyr, D = TIDEBEAR_AW_DIAL
ok(br.span_glb > Math.max(hb.span_glb, bv.span_glb, my.span_glb), `tidebrok the widest (spans ${[br, hb, bv, my].map(x => x.span_glb)})`)
ok(D.hibernyx > Math.max(D.tidebrok, D.tidebvex, D.tidebmyr), 'hibernyx the biggest (canon: colossal ice-titan)')
// M311 s2 (meaning moved: three of them stand UP now): 'Tidebvex lowest + longest, Tidebmyr tallest top' were four-leg silhouettes. Now
// the upright three stand over Tidebmyr's four-leg top, she is the longest nose to tail (on four legs) and Hibernyx (re-sculpted upright,
// her art: a round standing bear) the shortest nose to tail of the upright three
ok([br, hb, bv].every(x => x.body_mean_top > my.body_mean_top), `the upright three stand over Tidebmyr's four-leg top (tops ${[br, hb, bv, my].map(x => x.body_mean_top)})`)
ok(my.glb_long > Math.max(br.glb_long, hb.glb_long, bv.glb_long) && hb.glb_long < Math.min(br.glb_long, bv.glb_long), `tidebmyr the longest on four legs, hibernyx the shortest upright (longs ${[br, hb, bv, my].map(x => x.glb_long)})`)
const sig = [br, hb, bv, my].map(x => [x.span_glb, x.body_mean_top, x.glb_long])
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
ok(Object.keys(TIDEBEAR_AWAKENED).length === 4, 'four forms')
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
