// BETA M244 sheet 24: Tidari's four AWAKENED forms (owner preview). Run: npx tsx src/app/shimmer/open/ather/spirit-tidariaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, TIDARI_AWAKENED, TIDARI_AW_GROW, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { AWAKEN_PUBLIC_LINES } from './spirit-awaken'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-tidari-redo-2026-11-28'
// names: word for word off the canon line 'Tidari (Water): Tidarok . Nimbelle (Virtuoso, pure) . Tidarvex . Tidareth'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Tidari (Water):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Tidari \(Water\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.tidari?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.tidari = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === TIDARI_AWAKENED[n]) && Object.keys(TIDARI_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(TIDARI_AWAKENED)})`)
const rows = GALLERY.filter(r => r.aw && r.sp === 'hummingbird' && r.el === 'water')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i]), `Tidari's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Tidari' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Tidari, ${r.aw!.branch}`) }
ok(!AWAKEN_PUBLIC_LINES.has('tidari'), 'Tidari is NOT a public awakening line (owner preview until Alex looks)')
const parent = SECOND_FORMS.hummingbird!.water!, M: Record<string, any> = {}
const glbNodes = (f: string): string[] => { const b = readFileSync(f), jl = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + jl).toString('utf8')).nodes.map((x: { name?: string }) => x.name) }
// PROP-STRIP 11-29 (Alex 11-28: nothing that is not part of her): the pre-strip idle low (hover_low: her hover height in the game, which the
// gallery stands on its floor). Hover-vs-stand is Alex's open call, so stripping her ground prop must not move it (her hanging body, not the
// prop, was always her lowest point)
const HELD: Record<string, number> = { tidarok: 2.95, nimbelle: 2.539, tidareth: 2.934 }
const auraBones = (n: string): string[] => existsSync(`${DIR}/${n}-aura.json`) ? (JSON.parse(readFileSync(`${DIR}/${n}-aura.json`, 'utf8')) as [number, string][]).map(x => x[1]) : []
for (const n of looks) {
  const L = TIDARI_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(TIDARI_AW_GROW[n] === m.grow && TIDARI_AW_GROW[n] > formGrow('tidari') && L.h > parent.h * 1.1, `${n}: grown past Tidari (grow ${TIDARI_AW_GROW[n]} vs ${formGrow('tidari')}, = her metrics)`)
  const bare = n === 'tidarok', hasAura = existsSync(`public${L.url}`) && glbNodes(`public${L.url}`).includes('aura')
  ok(L.glow?.part === 'aura' && L.glow.energy === true && (bare ? m.aura_tris === 0 && !hasAura : m.aura_tris > 0 && hasAura), `${n}: ${bare ? 'no aura part (her splash, a ground prop, stripped 11-29)' : `the motif (aura part, ${m.aura_tris} tris) is M250 ENERGY, not a solid prop`}`)
  if (HELD[n] !== undefined) ok(m.hover_low === HELD[n] && L.rig!.hover!.low === HELD[n], `${n}: her prop is gone, her hover is not moved (hover_low ${m.hover_low} = pre-strip ${HELD[n]})`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(Math.abs(L.rig!.hover!.low - m.hover_low) < 1e-3 && Math.abs(L.rig!.hover!.top - m.hover_top) < 1e-3, `${n}: hover low / top = her idle metrics (${m.hover_low} / ${m.hover_top})`)
  ok(JSON.stringify(L.rig!.cull) === JSON.stringify(m.cull), `${n}: culling = her metrics (${JSON.stringify(m.cull)})`)
  ok(m.bones === 24 && Math.abs(m.hover_m * TIDARI_AW_GROW[n] - 0.9 * 3.75) < 1e-6, `${n}: the Hovari 24-bone hover rig, hanging at the line's height (hover ${m.hover_m} x ${TIDARI_AW_GROW[n]})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  ok(m.all_lowest_with_aura_glb > 1.0 && ['idle', 'walk', 'run', 'sit', 'lie', 'glance'].every(c => m[c].lowest_m > 0.2), `${n}: every clip up in the air (lowest with aura ${m.all_lowest_with_aura_glb} glb)`)
}
// the body changes, not the colour: the Champion the biggest, the Virtuoso the longest tail, the Ace a compact bullet trailing her wake back
// past the Champion's tail, the Enigma's drips hanging on her. PROP-STRIP 11-29: nothing on the ground under any of them any more
const tk = M.tidarok, nb = M.nimbelle, tv = M.tidarvex, te = M.tidareth
ok(TIDARI_AW_GROW.tidarok >= Math.max(...Object.values(TIDARI_AW_GROW)) && tk.aura_tris === 0 && tk.glb_long < nb.glb_long, `tidarok: the biggest (grow ${TIDARI_AW_GROW.tidarok}), no splash under her (${tk.aura_tris} aura tris)`)
ok(nb.aura_tris > 0 && nb.aura_tris <= 5 * 80 && auraBones('nimbelle').length === 5, `nimbelle: only her five droplets in the air (${nb.aura_tris} tris, ${auraBones('nimbelle').length} pieces), no mist below her`)
ok(nb.glb_long > Math.max(tk.glb_long, tv.glb_long, te.glb_long), `nimbelle: the longest nose to tail (${nb.glb_long} vs ${tk.glb_long} / ${tv.glb_long} / ${te.glb_long})`)
ok(tv.glb_long < Math.min(nb.glb_long, te.glb_long) && tv.extent_lo[2] < tk.extent_lo[2] - 0.1, `tidarvex: compact (${tv.glb_long}), her wake streaming back past the Champion's tail (z ${tv.extent_lo[2]} vs ${tk.extent_lo[2]})`)
// RING 11-29 (Alex: 'a floating ring she sits in / holds onto, since she is not flapping her wings'): her chest drips (3, on 'chest') + an upright
// water hoop round her on her PELVIS (hoop, its winding strand, 3 drips off its bar), so it hovers, bobs and settles with her, never on the ground
const teB = auraBones('tidareth'), teA = existsSync(`${DIR}/tidareth-aura.json`) ? JSON.parse(readFileSync(`${DIR}/tidareth-aura.json`, 'utf8')) as [number, string][] : []
ok(teB.slice(0, 3).every(b => b === 'chest') && teB.filter(b => b === 'chest').length === 3, `tidareth: her three drips still hang on her chest (${teB.join(', ')})`)
ok(teB.length === 8 && teB.slice(3).every(b => b === 'pelvis') && teA.slice(3).reduce((a, x) => a + x[0], 0) > 1000, `tidareth: her water ring rides her pelvis (hoop + strand + 3 bar drips: ${teB.slice(3).join(', ')}; ${teA.slice(3).reduce((a, x) => a + x[0], 0)} verts)`)
ok(te.aura_tris > 960 && te.aura_tris <= 5000, `tidareth: the ring is a real piece, not a speck, and stays light (${te.aura_tris} aura tris, drips alone were 960)`)
// the hoop stands round her: wider than her folded body, its top over her head, its bar under her feet but above her tail (her tail is still her
// lowest point, so hover_low does not move: HELD above), so in idle she reads as sitting in it
ok(te.hover_top > 4.56 && te.hover_top < 4.7 && te.hover_low === HELD.tidareth && te.extent_hi[0] < 0.95, `tidareth: the ring tops her head (idle top ${te.hover_top} vs 4.545 drips only), her low is unmoved (${te.hover_low}), it stays inside her cull (x ${te.extent_hi[0]})`)
// REDO 11-29 (Alex 'too alike'): each holds her art's pose in idle (rig_tidaw.py IDLE_POSE): Tidareth's wings FOLDED (the narrowest by far),
// Nimbelle's spread flat in a glide (the widest)
const span = (m: any) => m.idle.span_m
ok(span(te) < 0.5 * Math.min(span(tk), span(nb), span(tv)), `tidareth: wings folded in idle (span ${span(te)} m vs ${span(tk)} / ${span(nb)} / ${span(tv)})`)
ok(span(nb) > Math.max(span(tk), span(tv), span(te)), `nimbelle: wings spread widest in her glide (span ${span(nb)} m)`)
if (fails.length) { console.error(`FAIL ${fails.length}\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`spirit-tidariaw: ${pass} passed`)
