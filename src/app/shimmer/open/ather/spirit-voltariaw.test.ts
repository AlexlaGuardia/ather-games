// BETA M244 sheet 22: Voltari's four AWAKENED forms (owner preview). Run: npx tsx src/app/shimmer/open/ather/spirit-voltariaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, VOLTARI_AWAKENED, VOLTARI_AW_GROW, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { AWAKEN_PUBLIC_LINES } from './spirit-awaken'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-voltari-2026-11-28'
// names: word for word off the canon line 'Voltari (Storm): Voltarok . Voltarelle . Fulvex (Ace, pure) . Voltareth'
const ROW0 = 151   // gallery rows after Noctarc's (#147-#150)
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Voltari (Storm):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Voltari \(Storm\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.voltari?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.voltari = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === VOLTARI_AWAKENED[n]) && Object.keys(VOLTARI_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(VOLTARI_AWAKENED)})`)
const rows = GALLERY.filter(r => r.aw && r.sp === 'hummingbird' && r.el === 'storm')
ok(rows.length === 4 && rows[0].num === ROW0 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i]), `Voltari's four rows in branch order, consecutive from #${ROW0} (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Voltari' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Voltari, ${r.aw!.branch}`) }
ok(!AWAKEN_PUBLIC_LINES.has('voltari'), 'Voltari is NOT a public awakening line (owner preview until Alex looks)')
const parent = SECOND_FORMS.hummingbird!.storm!, M: Record<string, any> = {}
for (const n of looks) {
  const L = VOLTARI_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(VOLTARI_AW_GROW[n] === m.grow && VOLTARI_AW_GROW[n] > formGrow('voltari') && L.h > parent.h * 1.1, `${n}: grown past Voltari (grow ${VOLTARI_AW_GROW[n]} vs ${formGrow('voltari')}, = her metrics)`)
  ok(L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) is M250 ENERGY, not a solid prop`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(Math.abs(L.rig!.hover!.low - m.hover_low) < 1e-3 && Math.abs(L.rig!.hover!.top - m.hover_top) < 1e-3, `${n}: hover low / top = her idle metrics (${m.hover_low} / ${m.hover_top})`)
  ok(JSON.stringify(L.rig!.cull) === JSON.stringify(m.cull), `${n}: culling = her metrics (${JSON.stringify(m.cull)})`)
  ok(m.bones === 24 && Math.abs(m.hover_m * VOLTARI_AW_GROW[n] - 0.9 * 3.75) < 1e-6, `${n}: the Hovari 24-bone hover rig, hanging at Voltari's height (hover ${m.hover_m} x ${VOLTARI_AW_GROW[n]})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  ok(m.all_lowest_with_aura_glb > 1.0 && ['idle', 'walk', 'run', 'sit', 'lie', 'glance'].every(c => m[c].lowest_m > 0.2), `${n}: every clip up in the air (lowest with aura ${m.all_lowest_with_aura_glb} glb)`)
}
// the body changes, not the colour: the Champion the biggest, the Virtuoso dives nose-down through her hoop, the Ace's ghosts flank her, the Enigma a round puff
const rk = M.voltarok, vy = M.voltarelle, fx = M.fulvex, vt = M.voltareth
ok(VOLTARI_AW_GROW.voltarok >= Math.max(...Object.values(VOLTARI_AW_GROW)), `voltarok: the biggest (grow ${VOLTARI_AW_GROW.voltarok})`)
ok(vy.dive > 0.5 && vy.extent_hi[0] - vy.extent_lo[0] > 1.4, `voltarelle: dives nose-down (pitch ${vy.dive}) inside her hoop (width ${(vy.extent_hi[0] - vy.extent_lo[0]).toFixed(2)} glb)`)
ok(fx.extent_lo[0] < -0.6 && fx.extent_hi[0] > 0.6 && VOLTARI_AW_GROW.fulvex <= Math.min(...Object.values(VOLTARI_AW_GROW)), `fulvex: the slightest, two ghosts at her flanks (x ${fx.extent_lo[0]} / ${fx.extent_hi[0]})`)
ok(vt.glb_long < rk.glb_long && vt.glb_long < fx.glb_long, `voltareth: a round puff, the shortest nose to tail (${vt.glb_long} vs ${rk.glb_long} / ${fx.glb_long})`)
if (fails.length) { console.error(`FAIL ${fails.length}\n  ` + fails.join('\n  ')); process.exit(1) }
console.log(`spirit-voltariaw: ${pass} passed`)
