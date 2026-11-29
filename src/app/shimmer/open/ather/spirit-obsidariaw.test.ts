// BETA M244 sheet 23: Obsidari's four AWAKENED forms (owner preview). Run: npx tsx src/app/shimmer/open/ather/spirit-obsidariaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, OBSIDARI_AWAKENED, OBSIDARI_AW_GROW, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { AWAKEN_PUBLIC_LINES } from './spirit-awaken'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-obsidari-2026-11-28'
// names: word for word off the canon line 'Obsidari (Earth): Geothar (Champion, pure) . Obsidaya . Obsidis . Obsidmyr'
const ROW0 = 155   // gallery rows after Voltari's (#151-#154)
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Obsidari (Earth):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Obsidari \(Earth\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.obsidari?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.obsidari = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === OBSIDARI_AWAKENED[n]) && Object.keys(OBSIDARI_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(OBSIDARI_AWAKENED)})`)
const rows = GALLERY.filter(r => r.aw && r.sp === 'hummingbird' && r.el === 'earth')
ok(rows.length === 4 && rows[0].num === ROW0 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i]), `Obsidari's four rows in branch order, consecutive from #${ROW0} (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Obsidari' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Obsidari, ${r.aw!.branch}`) }
ok(!AWAKEN_PUBLIC_LINES.has('obsidari'), 'Obsidari is NOT a public awakening line (owner preview until Alex looks)')
const parent = SECOND_FORMS.hummingbird!.earth!, M: Record<string, any> = {}
for (const n of looks) {
  const L = OBSIDARI_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(OBSIDARI_AW_GROW[n] === m.grow && OBSIDARI_AW_GROW[n] > formGrow('obsidari') && L.h > parent.h * 1.1, `${n}: grown past Obsidari (grow ${OBSIDARI_AW_GROW[n]} vs ${formGrow('obsidari')}, = her metrics)`)
  ok(L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) is M250 ENERGY, not a solid prop`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(Math.abs(L.rig!.hover!.low - m.hover_low) < 1e-3 && Math.abs(L.rig!.hover!.top - m.hover_top) < 1e-3, `${n}: hover low / top = her idle metrics (${m.hover_low} / ${m.hover_top})`)
  ok(JSON.stringify(L.rig!.cull) === JSON.stringify(m.cull), `${n}: culling = her metrics (${JSON.stringify(m.cull)})`)
  ok(m.bones === 24 && Math.abs(m.hover_m * OBSIDARI_AW_GROW[n] - 0.9 * 3.75) < 1e-6, `${n}: the Hovari 24-bone hover rig, hanging at the line's height (hover ${m.hover_m} x ${OBSIDARI_AW_GROW[n]})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  ok(m.all_lowest_with_aura_glb > 1.0 && ['idle', 'walk', 'run', 'sit', 'lie', 'glance'].every(c => m[c].lowest_m > 0.2), `${n}: every clip up in the air (lowest with aura ${m.all_lowest_with_aura_glb} glb)`)
}
// the body changes, not the colour: the Champion the biggest and armoured, the Virtuoso the longest tail, the Ace the slightest
// with prism wings wide of her, the Enigma a round puff under floating gems
const gt = M.geothar, oy = M.obsidaya, os = M.obsidis, om = M.obsidmyr
ok(OBSIDARI_AW_GROW.geothar >= Math.max(...Object.values(OBSIDARI_AW_GROW)) && gt.aura_tris > 200, `geothar: the biggest (grow ${OBSIDARI_AW_GROW.geothar}), her armour shards (${gt.aura_tris} tris)`)
ok(oy.glb_long > Math.max(gt.glb_long, os.glb_long, om.glb_long), `obsidaya: the longest nose to tail (${oy.glb_long})`)
// PROP-STRIP 11-29 (Alex 11-28: nothing that is not part of her): her cradle of energy rings under her (the art's moss bowl, on the hover
// bone) was a ground prop, stripped; what is left of her aura is the green crystals at her back, all on her chest bone
const oyAura = JSON.parse(readFileSync(`${DIR}/obsidaya-aura.json`, 'utf8')) as [number, string][]
ok(oyAura.length > 0 && oyAura.every(([, b]) => b === 'chest'), `obsidaya: no cradle under her, only her back crystals on her chest (${JSON.stringify(oyAura)})`)
ok(os.extent_hi[0] - os.extent_lo[0] > om.extent_hi[0] - om.extent_lo[0] && OBSIDARI_AW_GROW.obsidis <= Math.min(...Object.values(OBSIDARI_AW_GROW)), `obsidis: the slightest, her prism wings the widest reach (x ${os.extent_lo[0]} / ${os.extent_hi[0]})`)
ok(om.glb_long < gt.glb_long && om.glb_long < os.glb_long && om.extent_hi[1] > Math.max(gt.extent_hi[1], oy.extent_hi[1]), `obsidmyr: a round puff (${om.glb_long} nose to tail), gems floating highest (${om.extent_hi[1]})`)
if (fails.length) { console.error(`FAIL ${fails.length}\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`spirit-obsidariaw: ${pass} passed`)
