// BETA M244 sheet 27: Lumebear's four AWAKENED forms (owner preview), the first Dewbear-line sheet: the cocoon's break-out.
// Run: npx tsx src/app/shimmer/open/ather/spirit-lumebearaw.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, LUMEBEAR_AWAKENED, LUMEBEAR_AW_DIAL, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-lumebear-2026-11-28'
// names: word for word off the canon line 'Lumebear (Mana): Lumebrak . Lumebaya . Lumebis . Lumun (Enigma, pure)'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Lumebear (Mana):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Lumebear \(Mana\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.lumebear?.[b] ?? '')
ok(!existsSync(CANON) || (canon.length === 4 && named.join() === canon.join()), `AWAKENED_NAMES.lumebear = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === LUMEBEAR_AWAKENED[n]) && Object.keys(LUMEBEAR_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(LUMEBEAR_AWAKENED)})`)
// gallery: four rows, consecutive, water-bear + mana, branch order
const rows = GALLERY.filter(r => r.aw && r.sp === 'water-bear' && r.el === 'mana')
ok(rows.length === 4 && rows.every((r, i) => r.num === rows[0].num + i && r.name === named[i] && r.aw!.look === looks[i] && r.aw!.branch === AWAKENED_BRANCHES[i]), `Lumebear's four rows in branch order, consecutive (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const parent = SECOND_FORMS['water-bear']!.mana!, M: Record<string, any> = {}
for (const n of looks) {
  const L = LUMEBEAR_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(LUMEBEAR_AW_DIAL[n] > formGrow('lumebear') && L.h > parent.h * 1.2, `${n}: the break-out is bigger than the cocoon (dial ${LUMEBEAR_AW_DIAL[n]} vs ${formGrow('lumebear')})`)
  ok(L.form === 'mana' && L.glow?.part === 'aura' && L.glow.energy === true && m.aura_tris > 0, `${n}: the motif (aura part, ${m.aura_tris} tris) glows as energy`)
  ok(Math.abs(L.rig!.glbLen - m.glb_long) < 1e-3, `${n}: glbLen = her metrics (${m.glb_long})`)
  ok(m.body_verts <= 9800, `${n}: body under ~9k verts (${m.body_verts})`)
  // Lumebear's skeleton plan (rig_bear.py via rig_lumaw.py): 24 bones, the bear's clips
  ok(m.bones === 24 && ['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c]), `${n}: the Dewbear line's 24-bone quadruped plan (${m.bones} bones)`)
  ok(m.walk.planted_foot_drift_max_m < 0.01, `${n}: planted feet hold in the walk (${m.walk.planted_foot_drift_max_m} m)`)
  ok(['idle', 'walk', 'run', 'sit', 'lie'].every(c => m[c].lowest_m > -0.0015) && m.all_lowest_with_aura_glb > -0.004, `${n}: body / eyes / aura keep above the ground (lowest ${m.all_lowest_with_aura_glb} glb)`)
  ok(m.idle.lowest_m < 0.004, `${n}: stands on the ground (idle lowest ${m.idle.lowest_m} m)`)
}
// BODY, not only pose (canon: each its own break-out): Lumebrak the widest and heaviest, Lumebaya the slimmest with the longest
// body (her tail), Lumebis the lowest head (the runner), Lumun the tallest top under her hood; the four silhouettes differ
const bk = M.lumebrak, ba = M.lumebaya, bs = M.lumebis, lu = M.lumun
ok(bk.span_glb > Math.max(ba.span_glb, bs.span_glb, lu.span_glb), `lumebrak the widest (spans ${[bk, ba, bs, lu].map(x => x.span_glb)})`)
ok(ba.span_glb < Math.min(bk.span_glb, bs.span_glb, lu.span_glb), 'lumebaya the slimmest')
ok(bs.body_mean_top < Math.min(bk.body_mean_top, ba.body_mean_top, lu.body_mean_top), `lumebis the lowest, head down to run (tops ${[bk, ba, bs, lu].map(x => x.body_mean_top)})`)
const sig = [bk, ba, bs, lu].map(x => [x.span_glb, x.body_mean_top, x.glb_long])
ok(sig.every((a, i) => sig.every((b, j) => i === j || a.some((v, k) => Math.abs(v - b[k]) > 0.03))), `four different bodies (span / top / long: ${JSON.stringify(sig)})`)
ok(Object.keys(LUMEBEAR_AWAKENED).length === 4, 'four forms')
console.log(`${pass} passed, ${fails.length} failed`); for (const f of fails) console.log('FAIL', f); if (fails.length) process.exit(1)
