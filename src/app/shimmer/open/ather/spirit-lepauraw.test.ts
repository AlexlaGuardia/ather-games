// BETA M244 sheet 35: Lepaura's four AWAKENED forms (public, art locked Alex 'yes x 24'), a re-shape of the live moon hare on sheet 30's rig.
// Run: npx tsx src/app/shimmer/open/ather/spirit-lepauraw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, LEPAURA_AWAKENED, LEPAURA_AW_DIAL, LEPAURA_AW_LEN, SECOND_FORMS } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { AWAKEN_PUBLIC_LINES } from './spirit-awaken'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-lepaura-2026-11-30'
// names: word for word off the canon line 'Lepaura (Mana): Lepaurok (Champion) . Lepaurelle (Virtuoso) . Lepauris (Ace) . Aurun (Enigma, pure)'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Lepaura (Mana):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Lepaura \(Mana\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.lepaura?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.lepaura = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === LEPAURA_AWAKENED[n]) && Object.keys(LEPAURA_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(LEPAURA_AWAKENED)})`)
ok(AWAKEN_PUBLIC_LINES.has('lepaura'), 'Lepaura line public (sheet 35, 11-30)')
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
const rows = GALLERY.filter(r => r.aw && r.sp === 'rabbit' && r.el === 'mana')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Lepaura's four rows in branch order, consecutive (#${rows.map(r => r.num)})`)
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Lepaura' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Lepaura, ${r.aw!.branch}`) }
const parent = SECOND_FORMS.rabbit!.mana!, M: Record<string, any> = {}   // eslint-disable-line @typescript-eslint/no-explicit-any
for (const n of looks) {
  const L = LEPAURA_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size > 100000, `${n}: her glb is in public/`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (awakenings go public by line)`)
  ok(L.name === n && L.form === 'mana' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: a mana form off Lepaura, the motif (aura, ${m.aura_tris} tris) glows as energy`)
  ok(L.h > parent.h * 1.2 && Math.abs(m.nose_to_tail - LEPAURA_AW_LEN[n]) < 1e-3 && L.rig!.glbLen === LEPAURA_AW_LEN[n], `${n}: grown past Lepaura, glbLen = her metrics (${m.nose_to_tail})`)
  const biped = n === 'lepaurok' || n === 'lepaurelle'   // v2 (11-30 hub look): the two STANDING forms, + shin_l / shin_r (two-bone hind legs)
  ok(m.bones === (biped ? 23 : 21) && !!m.biped === biped && m.all_lowest_with_aura_glb > -0.0015, `${n}: the Lepara rig + glow bone${biped ? ' + two shins' : ''} (${m.bones}); nothing under the ground (${m.all_lowest_with_aura_glb} glb)`)
  for (const c of ['sit', 'lie']) ok(m[c].lowest_m > -0.0005 && m[c].lowest_m < 0.01, `${n} ${c}: on the ground (lowest ${m[c].lowest_m} m)`)
}
ok(M.lepauris.idle.lowest_m > 0.05 && M.aurun.idle.lowest_m > 0.02 && M.lepaurok.idle.lowest_m < 0.005 && M.lepaurelle.idle.lowest_m < 0.005, `lepauris LEAPS + aurun floats in her moon (idle body lowest ${looks.map(n => M[n].idle.lowest_m)} m); the other two stand on the ground`)
// v2 STANDING HEIGHT (11-30 hub look: Lepaurok + Lepaurelle read as a round hare SAT UP on stub legs; the art draws long-legged standing
// figures). idle_hip_frac = her hip joint's height over her idle top (rig_lepauraw.py, mean over the idle): the sat-up hare reads 0.18
// (Aurun's rig, the same metric), the standing pair stand on long two-bone legs: hip above 0.22 of her height, every walk / run / sit key grounded.
for (const n of ['lepaurok', 'lepaurelle']) {
  ok(M[n].idle_hip_frac > 0.22, `${n}: stands on long legs (hip at ${M[n].idle_hip_frac} of her idle height, > 0.22; a sat-up hare reads 0.18)`)
  for (const c of ['idle', 'walk', 'run']) ok(Math.abs(M[n][c].lowest_m) < 0.002, `${n} ${c}: feet on the floor (lowest ${M[n][c].lowest_m} m)`)
  ok(M[n].walk.planted_foot_drift_max_m < 0.01 && M[n].walk.leg_reach_ratio_max <= 1, `${n} walk: planted feet hold (${M[n].walk.planted_foot_drift_max_m} m), no leg stretch (${M[n].walk.leg_reach_ratio_max})`)
}
// the 19k budget: body + aura tris per glb, eyes excluded, read off the glb's own index accessors
const glbJson = (p: string) => { const b = readFileSync(p), n = b.readUInt32LE(12); return { b, n, j: JSON.parse(b.subarray(20, 20 + n).toString()) } }
const trisOf = (p: string) => { const { j } = glbJson(p), o: Record<string, number> = {}
  for (const nd of j.nodes) if (nd.mesh !== undefined) o[nd.name] = (o[nd.name] ?? 0) + j.meshes[nd.mesh].primitives.reduce((a: number, pr: any) => a + j.accessors[pr.indices].count / 3, 0); return o }   // eslint-disable-line @typescript-eslint/no-explicit-any
for (const n of looks) { const t = trisOf(`public/open/spirits/${n}-rigged.glb`); ok(t.body > 0 && t.body + (t.aura ?? 0) <= 19000, `${n}: body + aura <= 19k tris (${t.body} + ${t.aura ?? 0})`) }
// COLOUR (the Tidebear lesson: COLOR_0 is read LINEAR and shown through sRGB, so a hex written as the colour to SEE comes out pale + grey).
// The COAT (violet / indigo verts: blue over green, not the gold plates, pink ears or white muzzle) is taken to display space and judged
// against the locked art, sampled: Lepaurok hue 257 sat .30 val .68, Lepaurelle 273 / .34 / .66 (redder violet), Lepauris 251 / .31 / .51
// (dark indigo), Aurun 255 / .30 / .70. Written as the raw hex (no disp()) the coats read sat .14-.19, val .80+: every rule below fails.
const coat = (p: string) => { const { b, n, j } = glbJson(p), bin = 20 + n + 8
  const nd = j.nodes.find((x: any) => x.name === 'body' && x.mesh !== undefined), pr = j.meshes[nd.mesh].primitives[0], a = j.accessors[pr.attributes.COLOR_0], bv = j.bufferViews[a.bufferView]   // eslint-disable-line @typescript-eslint/no-explicit-any
  const k = a.type === 'VEC4' ? 4 : 3, o = bin + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), s = [0, 0, 0]; let cnt = 0, all = 0
  for (let i = 0; i < a.count; i++) {
    const d = [0, 1, 2].map(c => b.readUInt8(o + i * k + c) / 255).map(v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); all++
    if (d[2] > d[1] + 0.05 && d[2] >= d[0]) { cnt++; for (let c = 0; c < 3; c++) s[c] += d[c] } }
  const d = s.map(v => v / Math.max(cnt, 1)), hi = Math.max(...d), lo = Math.min(...d), [r, g, bl] = d
  const h = hi === lo ? 0 : hi === r ? 60 * (((g - bl) / (hi - lo)) % 6) : hi === g ? 60 * ((bl - r) / (hi - lo) + 2) : 60 * ((r - g) / (hi - lo) + 4)
  return { sat: (hi - lo) / hi, hue: (h + 360) % 360, val: hi, share: cnt / all, rgb: d.map(v => Math.round(v * 255)) } }
const COL: Record<string, { want: string, test: (c: ReturnType<typeof coat>) => boolean }> = {
  lepaurok: { want: 'lavender violet: hue 245-265, sat >= 0.24, value 0.62-0.78', test: c => c.hue >= 245 && c.hue <= 265 && c.sat >= 0.24 && c.val >= 0.62 && c.val <= 0.78 },
  lepaurelle: { want: 'red-violet: hue 262-282, sat >= 0.27, value 0.60-0.75', test: c => c.hue >= 262 && c.hue <= 282 && c.sat >= 0.27 && c.val >= 0.6 && c.val <= 0.75 },
  lepauris: { want: 'dark indigo: hue 240-260, sat >= 0.25, value <= 0.58', test: c => c.hue >= 240 && c.hue <= 260 && c.sat >= 0.25 && c.val <= 0.58 },
  aurun: { want: 'soft grey-lavender: hue 245-265, sat 0.20-0.30, value >= 0.64', test: c => c.hue >= 245 && c.hue <= 265 && c.sat >= 0.2 && c.sat <= 0.3 && c.val >= 0.64 },
}
const cols: Record<string, ReturnType<typeof coat>> = {}
for (const n of looks) { const c = cols[n] = coat(`public/open/spirits/${n}-rigged.glb`)
  ok(c.share > 0.6 && COL[n].test(c), `${n}: coat reads ${COL[n].want} (display mean rgb ${c.rgb}, hue ${c.hue.toFixed(0)}, sat ${c.sat.toFixed(3)}, value ${c.val.toFixed(2)}, ${(c.share * 100).toFixed(0)}% of verts)`) }
ok(cols.lepauris.val < Math.min(cols.lepaurok.val, cols.lepaurelle.val, cols.aurun.val) - 0.08, 'lepauris the darkest (indigo vs lavender)')
ok(cols.lepaurelle.hue > Math.max(cols.lepaurok.hue, cols.aurun.hue) + 8, 'lepaurelle the redder violet')
// BODY, not only pose: Lepaurok the biggest (dial) + widest (barrel + plates), Lepaurelle the longest (the swept plume tail), the four differ
const D = LEPAURA_AW_DIAL, sig = looks.map(n => [M[n].span_glb, M[n].body_mean_top, M[n].nose_to_tail])
ok(D.lepaurok > Math.max(D.lepaurelle, D.lepauris, D.aurun), 'lepaurok the biggest (the Champion)')
ok(M.lepaurok.span_glb > Math.max(M.lepaurelle.span_glb, M.lepauris.span_glb), `lepaurok wider than the dancer + the racer (${looks.map(n => M[n].span_glb)})`)
ok(M.lepaurelle.nose_to_tail > Math.max(M.lepaurok.nose_to_tail, M.lepauris.nose_to_tail, M.aurun.nose_to_tail), `lepaurelle the longest (${looks.map(n => M[n].nose_to_tail)})`)
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
console.log(`spirit-lepauraw: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
