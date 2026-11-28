// BETA M244 sheet 19: Lumari's four AWAKENED forms (owner preview). Run: npx tsx src/app/shimmer/open/ather/spirit-lumariaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, LUMARI_AWAKENED, LUMARI_AW_GROW, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { AWAKEN_PUBLIC_LINES } from './spirit-awaken'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-lumari-2026-11-28'
// names: word for word off the canon line 'Lumari (Mana): Lumarkor (Champion) . Lumarelle (Virtuoso) . Lumaris (Ace) . Sylun (Enigma, pure)'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Lumari (Mana):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Lumari \(Mana\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.lumari?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.lumari = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === LUMARI_AWAKENED[n]) && Object.keys(LUMARI_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(LUMARI_AWAKENED)})`)
const rows = GALLERY.filter(r => r.aw && r.sp === 'hummingbird' && r.el === 'mana')
ok(rows.length === 4 && rows[0].num === 143 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i]), `Lumari's four rows in branch order, consecutive from #143 (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Lumari' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Lumari, ${r.aw!.branch}`) }
ok(!AWAKEN_PUBLIC_LINES.has('lumari'), 'Lumari is NOT a public awakening line (owner preview until Alex looks)')
const parent = SECOND_FORMS.hummingbird!.mana!, M: Record<string, any> = {}
for (const n of looks) {
  const L = LUMARI_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(LUMARI_AW_GROW[n] === m.grow && LUMARI_AW_GROW[n] > formGrow('lumari') && L.h > parent.h * 1.1, `${n}: grown past Lumari (grow ${LUMARI_AW_GROW[n]} vs ${formGrow('lumari')}, = her metrics)`)
  ok(L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) is M250 ENERGY, not a solid prop`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(Math.abs(L.rig!.hover!.low - m.hover_low) < 1e-3 && Math.abs(L.rig!.hover!.top - m.hover_top) < 1e-3, `${n}: hover low / top = her idle metrics (${m.hover_low} / ${m.hover_top})`)
  ok(JSON.stringify(L.rig!.cull) === JSON.stringify(m.cull), `${n}: culling = her metrics (${JSON.stringify(m.cull)})`)
  ok(m.bones === 24 && Math.abs(m.hover_m * LUMARI_AW_GROW[n] - 0.9 * 3.75) < 1e-6, `${n}: the Hovari 24-bone hover rig, hanging at Lumari's height (hover ${m.hover_m} x ${LUMARI_AW_GROW[n]})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  ok(m.all_lowest_with_aura_glb > 1.0 && ['idle', 'walk', 'run', 'sit', 'lie', 'glance'].every(c => m[c].lowest_m > 0.2), `${n}: every clip up in the air (lowest with aura ${m.all_lowest_with_aura_glb} glb)`)
}
// the body changes, not the colour: the Champion the heaviest-bodied, the Virtuoso's tail trailing farthest, the Ace the thinnest, the Enigma upside down
const rk = M.lumarkor, ly = M.lumarelle, rs = M.lumaris, sy = M.sylun
ok(LUMARI_AW_GROW.lumarkor >= Math.max(...Object.values(LUMARI_AW_GROW)), `lumarkor: the biggest (grow ${LUMARI_AW_GROW.lumarkor})`)
ok(ly.idle.length_m > Math.max(rk.idle.length_m, sy.idle.length_m), `lumarelle: her tail trails the longest (idle length ${ly.idle.length_m} m vs ${rk.idle.length_m} / ${sy.idle.length_m})`)
ok(rs.extent_lo[2] < -1.2, `lumaris: her energy trail streams far behind (back ${rs.extent_lo[2]} glb)`)
ok(sy.upside_down === true && sy.head_below_tail === true, `sylun: hangs upside down (head below tail in the idle: ${sy.head_below_tail})`)
if (fails.length) { console.error(`FAIL ${fails.length}\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`spirit-lumariaw: ${pass} passed`)
