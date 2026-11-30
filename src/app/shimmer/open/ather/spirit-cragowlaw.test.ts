// BETA M244 sheet 32: Cragowl's four AWAKENED forms (public, art locked Alex 'yes x 24'), on the live owl rig (sheet 10's route).
// Run: npx tsx src/app/shimmer/open/ather/spirit-cragowlaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, CRAGOWL_AWAKENED, CRAGOWL_AW_DIAL, CRAGOWL_AW_LEN, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { AWAKEN_PUBLIC_LINES } from './spirit-awaken'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-cragowl-2026-11-30'
// names: word for word off the canon line 'Cragowl (Earth): Cragrend (Champion, pure; ...) . Cragowenne . Cragowvex . Cragowun'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Cragowl (Earth):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Cragowl \(Earth\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.cragowl?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.cragowl = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === CRAGOWL_AWAKENED[n]) && Object.keys(CRAGOWL_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(CRAGOWL_AWAKENED)})`)
ok(AWAKEN_PUBLIC_LINES.has('cragowl'), 'Cragowl line public (sheet 32, 11-30)')
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
const rows = GALLERY.filter(r => r.aw && r.sp === 'owl' && r.el === 'earth')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Cragowl's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Cragowl' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Cragowl, ${r.aw!.branch}`) }
const parent = SECOND_FORMS.owl!.earth!, M: Record<string, any> = {}   // eslint-disable-line @typescript-eslint/no-explicit-any
for (const n of looks) {
  const L = CRAGOWL_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (awakenings go public by line)`)
  ok(L.name === n && L.form === 'earth' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: an earth form off Cragowl, the motif (aura, ${m.aura_tris} tris) glows as energy`)
  ok(CRAGOWL_AW_DIAL[n] > formGrow('cragowl') && L.h > parent.h * 1.2 && Math.abs(m.dial * 1.88 / 1.4 - CRAGOWL_AW_DIAL[n]) < 0.006, `${n}: grown past Cragowl (dial ${CRAGOWL_AW_DIAL[n]} = rig dial ${m.dial} x 1.88 / 1.4)`)
  ok(!L.rig?.hover && !!L.rig?.fly && Math.abs(m.glb_long - CRAGOWL_AW_LEN[n]) < 1e-3 && L.rig!.glbLen === CRAGOWL_AW_LEN[n], `${n}: an owl on the ground that flies, glbLen = her metrics (${m.glb_long})`)
  for (const c of ['idle', 'sit', 'lie']) ok(m[c].lowest_m > -0.0005 && m[c].lowest_m < 0.01, `${n} ${c}: on the ground, nothing under it (lowest ${m[c].lowest_m} m)`)
  ok(m.run.lowest_m > 0.05 && m.all_lowest_with_aura_glb > -0.0015, `${n}: the run is FLIGHT (lowest ${m.run.lowest_m} m); her aura never under the ground (${m.all_lowest_with_aura_glb} glb)`)
  ok(m.quality.springs.peak['walk:earl'] > 0.05 && m.quality.springs.peak['run:wingl'] > 0.05, `${n}: baked springs on the tufts + wing tips`)
}
// the 19k budget (hub 11-30): body + aura tris per glb, eyes excluded, read off the glb's own index accessors
const trisOf = (p: string) => { const b = readFileSync(p), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), o: Record<string, number> = {}
  for (const nd of j.nodes) if (nd.mesh !== undefined) o[nd.name] = (o[nd.name] ?? 0) + j.meshes[nd.mesh].primitives.reduce((a: number, pr: any) => a + j.accessors[pr.indices].count / 3, 0); return o }   // eslint-disable-line @typescript-eslint/no-explicit-any
for (const n of looks) { if (!existsSync(`public/open/spirits/${n}-rigged.glb`)) continue; const t = trisOf(`public/open/spirits/${n}-rigged.glb`); ok(t.body > 0 && t.body + (t.aura ?? 0) <= 19000, `${n}: body + aura <= 19k tris (${t.body} + ${t.aura ?? 0})`) }
// COLOUR (hub look 11-30: all four read muddy grey-brown). three.js reads the glb's COLOR_0 as LINEAR and shows it through sRGB, so the
// body's mean colour is taken to display space before judging it against the locked art: Cragrend warm tawny, Cragowenne bright golden
// amber, Cragowvex warm russet (redder than Cragowenne), Cragowun a pale GREY owl (the art; the earlier 'stays brown' note was wrong).
// The first build read sat 0.33-0.44 for all four, hue 35-42 (Cragowun brown): every line below failed on it.
const bodyColour = (p: string) => { const b = readFileSync(p), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), bin = 20 + n + 8
  const nd = j.nodes.find((x: any) => x.name === 'body' && x.mesh !== undefined), pr = j.meshes[nd.mesh].primitives[0], a = j.accessors[pr.attributes.COLOR_0], bv = j.bufferViews[a.bufferView]   // eslint-disable-line @typescript-eslint/no-explicit-any
  const k = a.type === 'VEC4' ? 4 : 3, sz = a.componentType === 5121 ? 1 : a.componentType === 5123 ? 2 : 4, mx = sz === 1 ? 255 : sz === 2 ? 65535 : 1, o = bin + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), s = [0, 0, 0]
  for (let i = 0; i < a.count; i++) for (let c = 0; c < 3; c++) { const q = o + (i * k + c) * sz; s[c] += (sz === 1 ? b.readUInt8(q) : sz === 2 ? b.readUInt16LE(q) : b.readFloatLE(q)) / mx }
  const d = s.map(v => v / a.count).map(v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), hi = Math.max(...d), lo = Math.min(...d), [r, g, bl] = d
  const h = hi === lo ? 0 : hi === r ? 60 * (((g - bl) / (hi - lo)) % 6) : hi === g ? 60 * ((bl - r) / (hi - lo) + 2) : 60 * ((r - g) / (hi - lo) + 4)
  return { sat: (hi - lo) / hi, hue: (h + 360) % 360, val: hi, rgb: d.map(v => Math.round(v * 255)) } }
const COL: Record<string, { want: string, test: (c: ReturnType<typeof bodyColour>) => boolean }> = {
  cragrend: { want: 'warm tawny: hue 20-38, sat >= 0.50', test: c => c.hue >= 20 && c.hue <= 38 && c.sat >= 0.5 },
  cragowenne: { want: 'bright golden amber: hue 30-46, sat >= 0.62, value >= 0.80', test: c => c.hue >= 30 && c.hue <= 46 && c.sat >= 0.62 && c.val >= 0.8 },
  cragowvex: { want: 'warm russet: hue 16-32, sat >= 0.50', test: c => c.hue >= 16 && c.hue <= 32 && c.sat >= 0.5 },
  cragowun: { want: 'pale grey: sat <= 0.14, value >= 0.60', test: c => c.sat <= 0.14 && c.val >= 0.6 },
}
const cols: Record<string, ReturnType<typeof bodyColour>> = {}
for (const n of looks) { if (!existsSync(`public/open/spirits/${n}-rigged.glb`) || !COL[n]) { ok(false, `${n}: a colour rule + glb`); continue }
  const c = cols[n] = bodyColour(`public/open/spirits/${n}-rigged.glb`); ok(COL[n].test(c), `${n}: body reads ${COL[n].want} (display mean rgb ${c.rgb}, hue ${c.hue.toFixed(0)}, sat ${c.sat.toFixed(3)}, value ${c.val.toFixed(2)})`) }
if (cols.cragowvex && cols.cragowenne) ok(cols.cragowvex.hue < cols.cragowenne.hue - 4, `cragowvex redder than cragowenne (hue ${cols.cragowvex.hue.toFixed(0)} vs ${cols.cragowenne.hue.toFixed(0)})`)
// BODY, not only pose: Cragrend the biggest + widest (the pure Champion, wings spread), Cragowvex the longest (tail + swept wings),
// Cragowenne + Cragowun not spread (wings down / folded) so narrower than Cragrend; the four silhouettes differ
const rd = M.cragrend, we = M.cragowenne, vx = M.cragowvex, un = M.cragowun, D = CRAGOWL_AW_DIAL
ok(D.cragrend > Math.max(D.cragowenne, D.cragowvex, D.cragowun), 'cragrend the biggest (the pure Champion, full 10 Earth)')
ok(rd.span_rest_glb > Math.max(we.span_rest_glb, un.span_rest_glb), `cragrend wider than the unspread two (spans ${[rd, we, vx, un].map(x => x.span_rest_glb)})`)
ok(vx.glb_long > Math.max(rd.glb_long, we.glb_long, un.glb_long), `cragowvex the longest (${[rd, we, vx, un].map(x => x.glb_long)})`)
const sig = [rd, we, vx, un].map(x => [x.span_rest_glb, x.body_mean_top, x.glb_long])
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
