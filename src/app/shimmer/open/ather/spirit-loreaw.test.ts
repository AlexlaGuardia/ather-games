// BETA M244 sheet 36: Lepore's four AWAKENED forms (public, art locked Alex 'yes x 24'), a re-shape of the live Lepore on sheet 35's rig.
// Run: npx tsx src/app/shimmer/open/ather/spirit-loreaw.test.ts      (LEPORE_GLB_DIR=<dir> reads the colour off another folder: the mutation check)
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, LEPORE_AWAKENED, LEPORE_AW_DIAL, LEPORE_AW_LEN, SECOND_FORMS } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { AWAKEN_PUBLIC_LINES } from './spirit-awaken'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-lepore-2026-11-30'
// names: word for word off the canon line 'Lepore (Earth): Terrok (Champion, pure) . Leporelle . Leporis . Lepormyr'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Lepore (Earth):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Lepore \(Earth\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.lepore?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.lepore = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === LEPORE_AWAKENED[n]) && Object.keys(LEPORE_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(LEPORE_AWAKENED)})`)
ok(AWAKEN_PUBLIC_LINES.has('lepore'), 'Lepore line public (sheet 36, 11-30)')
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
const rows = GALLERY.filter(r => r.aw && r.sp === 'rabbit' && r.el === 'earth')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Lepore's four rows in branch order, consecutive (#${rows.map(r => r.num)})`)
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Lepore' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Lepore, ${r.aw!.branch}`) }
// v2 (11-30 hub look): Terrok + Leporelle STAND on Lepaura v2's two-bone hind legs (rig_lepauraw.BIPFIX: + shin_l / shin_r = 23 bones)
const BIPED = new Set(['terrok', 'leporelle'])
const parent = SECOND_FORMS.rabbit!.earth!, M: Record<string, any> = {}   // eslint-disable-line @typescript-eslint/no-explicit-any
for (const n of looks) {
  const L = LEPORE_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size > 100000, `${n}: her glb is in public/`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (awakenings go public by line)`)
  ok(L.name === n && L.form === 'earth' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: an earth form off Lepore, the motif (aura, ${m.aura_tris} tris) glows as energy`)
  ok(L.h > parent.h * 1.2 && Math.abs(m.nose_to_tail - LEPORE_AW_LEN[n]) < 1e-3 && L.rig!.glbLen === LEPORE_AW_LEN[n], `${n}: grown past Lepore (h ${L.h.toFixed(2)} vs ${parent.h.toFixed(2)}), glbLen = her metrics (${m.nose_to_tail})`)
  ok(m.bones === (BIPED.has(n) ? 23 : 21) && m.all_lowest_with_aura_glb > -0.0015, `${n}: the Lepara rig + glow bone${BIPED.has(n) ? ' + two shins' : ''} (${m.bones}); nothing under the ground in any clip (${m.all_lowest_with_aura_glb} glb)`)
  if (BIPED.has(n)) ok(m.biped === true && m.idle_hip_frac > 0.22, `${n}: STANDS TALL on long legs (idle hip at ${m.idle_hip_frac} of her height, > .22; the stood-up hare of v1 sat at ~.18)`)
  for (const c of ['sit', 'lie']) ok(m[c].lowest_m > -0.0005 && m[c].lowest_m < 0.01, `${n} ${c}: on the ground (lowest ${m[c].lowest_m} m)`)
}
ok(M.leporis.idle.lowest_m > 0.04 && M.lepormyr.idle.lowest_m > 0.04 && ['terrok', 'leporelle'].every(n => M[n].idle.lowest_m < 0.005), `leporis LEAPS, lepormyr SITS ON HER STUMP (art #112; idle body lowest ${looks.map(n => M[n].idle.lowest_m)} m); terrok + leporelle stand on the ground`)
const glbJson = (p: string) => { const b = readFileSync(p), n = b.readUInt32LE(12); return { b, n, j: JSON.parse(b.subarray(20, 20 + n).toString()) } }
const trisOf = (p: string) => { const { j } = glbJson(p), o: Record<string, number> = {}
  for (const nd of j.nodes) if (nd.mesh !== undefined) o[nd.name] = (o[nd.name] ?? 0) + j.meshes[nd.mesh].primitives.reduce((a: number, pr: any) => a + j.accessors[pr.indices].count / 3, 0); return o }   // eslint-disable-line @typescript-eslint/no-explicit-any
for (const n of looks) { const t = trisOf(`public/open/spirits/${n}-rigged.glb`); ok(t.body > 0 && t.body + (t.aura ?? 0) <= 19000, `${n}: body + aura <= 19k tris (${t.body} + ${t.aura ?? 0})`) }
// COLOUR (the Tidebear lesson + 11-30 hub look 'dark chocolate, the art is golden'): COLOR_0 is read LINEAR and shown through sRGB, so the
// body colours are taken to DISPLAY space first. The locked art's fur (#109-112, sampled 11-30, hue 22-42 sat > .35 pixels): mean #ca975b /
// #bd8c53 / #cf9e62 / #b68857, the lit quartile v .81-.92, hue 30-33. The COAT (the warm vertices: hue 20-45, sat >= .30) must read golden:
// hue 28-40, sat >= .45 and BRIGHT, value >= .81 (the v1 glbs' coats sat at v .72-.80 = the brown the hub saw), and be >= 35% of her body.
// Written as raw hex without disp() (LOREAW_NO_DISP=1) the coat reads pale + grey (sat ~.3): fails; the v1 glbs (dark) fail the value floor.
const GDIR = process.env.LEPORE_GLB_DIR ?? 'public/open/spirits'
const coatColour = (p: string) => { const { b, n, j } = glbJson(p), bin = 20 + n + 8
  const nd = j.nodes.find((x: any) => x.name === 'body' && x.mesh !== undefined), pr = j.meshes[nd.mesh].primitives[0], a = j.accessors[pr.attributes.COLOR_0], bv = j.bufferViews[a.bufferView]   // eslint-disable-line @typescript-eslint/no-explicit-any
  const k = a.type === 'VEC4' ? 4 : 3, o = bin + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), s = [0, 0, 0]; let nc = 0
  const hsv = (d: number[]) => { const hi = Math.max(...d), lo = Math.min(...d), [r, g, bl] = d
    const h = hi === lo ? 0 : hi === r ? 60 * (((g - bl) / (hi - lo)) % 6) : hi === g ? 60 * ((bl - r) / (hi - lo) + 2) : 60 * ((r - g) / (hi - lo) + 4); return { hue: (h + 360) % 360, sat: hi ? (hi - lo) / hi : 0, val: hi } }
  for (let i = 0; i < a.count; i++) { const d = [0, 1, 2].map(c => b.readUInt8(o + i * k + c) / 255).map(v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), c = hsv(d)
    if (c.hue >= 20 && c.hue <= 45 && c.sat >= 0.30) { nc++; for (let q = 0; q < 3; q++) s[q] += d[q] } }
  const m = s.map(v => v / Math.max(nc, 1)); return { ...hsv(m), share: nc / a.count, rgb: m.map(v => Math.round(v * 255)) } }
for (const n of looks) { if (!existsSync(`${GDIR}/${n}-rigged.glb`)) continue; const c = coatColour(`${GDIR}/${n}-rigged.glb`)
  ok(c.hue >= 28 && c.hue <= 40 && c.sat >= 0.45 && c.val >= 0.81 && c.share >= 0.35, `${n}: her coat reads bright golden tan like the art (display mean rgb ${c.rgb}, hue ${c.hue.toFixed(0)}, sat ${c.sat.toFixed(3)}, value ${c.val.toFixed(2)} >= .81, ${(c.share * 100).toFixed(0)}% of her body)`) }
// BODY, not only pose: Terrok the biggest (dial) + widest (armour), Leporis the longest (stretched leap) + the narrowest, the four differ
const D = LEPORE_AW_DIAL, sig = looks.map(n => [M[n].span_glb, M[n].body_mean_top, M[n].nose_to_tail])
ok(D.terrok > Math.max(D.leporelle, D.leporis, D.lepormyr), 'terrok the biggest (the pure Champion)')
ok(M.terrok.span_glb > Math.max(M.leporelle.span_glb, M.leporis.span_glb, M.lepormyr.span_glb), `terrok the widest (${looks.map(n => M[n].span_glb)})`)
// v2: Leporelle is now a slim standing dancer as narrow as the racer, so 'narrowest' is shared by the two slim ones (was: leporis alone)
ok(M.leporis.nose_to_tail > Math.max(M.terrok.nose_to_tail, M.leporelle.nose_to_tail, M.lepormyr.nose_to_tail) && Math.max(M.leporis.span_glb, M.leporelle.span_glb) < Math.min(M.terrok.span_glb, M.lepormyr.span_glb), `leporis the longest; leporis + leporelle the slim two (long ${looks.map(n => M[n].nose_to_tail)}, span ${looks.map(n => M[n].span_glb)})`)
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
console.log(`spirit-loreaw: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
