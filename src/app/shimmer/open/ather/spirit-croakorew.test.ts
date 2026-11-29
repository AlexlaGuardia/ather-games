// BETA M244 sheet 12: Croakore's four AWAKENED forms (owner preview). Run: npx tsx src/app/shimmer/open/ather/spirit-croakorew.test.ts
import { existsSync, readFileSync, statSync } from 'node:fs'
import { AWAKENED_FORMS, CROAKORE_AWAKENED, CROAKORE_AW_DIAL, SECOND_FORMS, formGrow } from './spirit-models'
import { AWAKENED_BRANCHES, AWAKENED_NAMES } from '../../spirits/spirit'
import { PUBLIC_FORMS } from './spirit-public'
import { GALLERY } from '../../dev/editors/spirit-gallery'
let pass = 0; const fails: string[] = []
const glbNodes = (p: string): string[] => { const b = readFileSync(p), jl = b.readUInt32LE(12); return (JSON.parse(b.subarray(20, 20 + jl).toString('utf8')).nodes as { name?: string }[]).map(x => x.name ?? '') }
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const CANON = '/root/athernyx/CANON/world/spirits-species.md', DIR = 'docs/looks/m244-croakore-2026-11-28'
// M270 (Alex 11-28, his own doodle, Magii #19480): Croakormyr rebuilt to her new locked art: a tangle on four curled lure legs, her own rig
const MYR_DIR = 'docs/looks/m270-2026-11-28', MYR = 'croakormyr'
// names: word for word off the canon line 'Croakore (Earth): **Oregrak** (Champion, pure) . Croakorelle . Croakoris . Croakormyr'
const line = existsSync(CANON) ? readFileSync(CANON, 'utf8').split('\n').find(x => x.includes('**Croakore (Earth):**')) ?? '' : ''
const canon = line.replace(/.*\*\*Croakore \(Earth\):\*\*/, '').replace(/\*|\([^)]*\)/g, '').split('·').map(x => x.trim())
const named = AWAKENED_BRANCHES.map(b => AWAKENED_NAMES.croakore?.[b] ?? '')
ok(canon.length === 4 && named.join() === canon.join(), `AWAKENED_NAMES.croakore = the canon line in branch order (${named} vs ${canon})`)
const looks = named.map(n => n.toLowerCase())
ok(looks.every(n => AWAKENED_FORMS[n] === CROAKORE_AWAKENED[n]) && Object.keys(CROAKORE_AWAKENED).sort().join() === [...looks].sort().join(), `each wired once into AWAKENED_FORMS (${Object.keys(CROAKORE_AWAKENED)})`)
// gallery: four rows, consecutive, frog + earth, right after Croakara's (#091-#094)
const rows = GALLERY.filter(r => r.aw && r.sp === 'frog' && r.el === 'earth'), croakaraLast = Math.max(...GALLERY.filter(r => r.aw && r.sp === 'frog' && r.el === 'mana').map(r => r.num))
ok(rows.length === 4 && rows.every((r, i) => r.num === croakaraLast + 1 + i && r.num === 95 + i && r.name === named[i] && r.aw!.look === looks[i]), `Croakore's rows #095-#098 follow Croakara's (#${rows.map(r => r.num)}: ${rows.map(r => r.name)})`)
const L3 = '/root/athernyx/assets/stage3/grimoire-ledger-stage3.json'
if (existsSync(L3)) { const locks = JSON.parse(readFileSync(L3, 'utf8')).locks as { name: string; branch_name: string; second_form: string }[]
  for (const r of rows) ok(locks.some(l => l.name === r.name && l.second_form === 'Croakore' && l.branch_name.toLowerCase() === r.aw!.branch), `${r.name}: a stage-3 lock off Croakore, ${r.aw!.branch}`) }
const parent = SECOND_FORMS.frog!.earth!
const M: Record<string, any> = {}   // eslint-disable-line @typescript-eslint/no-explicit-any
for (const n of looks) {
  const L = CROAKORE_AWAKENED[n], m = M[n] = JSON.parse(readFileSync(`${n === MYR ? MYR_DIR : DIR}/${n}-metrics.json`, 'utf8'))
  ok(L.url === `/open/spirits/${n}-rigged.glb` && existsSync(`public${L.url}`) && statSync(`public${L.url}`).size === m.glb_bytes, `${n}: her glb is in public/ and is the one the metrics measured (${m.glb_bytes} B)`)
  ok(existsSync(`public/open/spirits/${n}-icon.png`), `${n}: her gallery icon (our render)`)
  ok(!PUBLIC_FORMS.has(n), `${n}: not in PUBLIC_FORMS (owner preview only)`)
  ok(CROAKORE_AW_DIAL[n] > formGrow('croakore') && L.h > parent.h * 1.2, `${n}: grown past Croakore (dial ${CROAKORE_AW_DIAL[n]} vs ${formGrow('croakore')})`)
  // PROP-STRIP 11-29 (Alex 11-28: nothing that is not part of her): Oregrak's glowing cracks in the ground were her whole aura, stripped: no aura part
  const nodes: string[] = glbNodes(`public${L.url}`)
  if (n === 'oregrak') ok(m.tris.aura === 0 && m.aura_box === null && !nodes.includes('aura') && nodes.includes('body') && nodes.includes('eyes'), `${n}: no aura part (ground cracks stripped 11-29; glb nodes ${nodes.filter(x => !x.startsWith('b_')).join('/')})`)
  else ok(L.glow?.part === 'aura' && m.tris.aura > 0 && nodes.includes('aura'), `${n}: her motif (aura part, ${m.tris.aura} tris) glows`)
  ok(Math.abs(L.rig!.glbLen - m.glbLen) < 1e-3, `${n}: glbLen = her metrics (${m.glbLen})`)
  if (n === 'croakoris') ok(m.biped && m.bones === 18 + 8 && m.whips?.bones === 8 && Math.abs(L.rig!.clipV.walk - m.walk.v_glb) < 1e-3 && Math.abs(L.rig!.clipV.run - m.run.v_glb) < 1e-3, `${n}: M270 stands up: the upright biped + a four-bone whip chain a side (${m.bones} bones), clips at v_glb ${m.walk?.v_glb} / ${m.run?.v_glb}`)
  else if (n === 'croakorelle') ok(m.bones === 20 + m.hair.bones && Math.abs(L.rig!.clipV.walk - 0.55 / m.height_m) < 2e-3 && Math.abs(L.rig!.clipV.run - 2.4 / m.height_m) < 1e-2, `${n}: the live Croakore frog rig + the ground bone + M270 hair (${m.hair.bones} bones), clips timed at her height_m ${m.height_m}`)
  else if (n !== MYR) ok(m.bones === 20 && Math.abs(L.rig!.clipV.walk - 0.55 / m.height_m) < 2e-3 && Math.abs(L.rig!.clipV.run - 2.4 / m.height_m) < 1e-2, `${n}: the live Croakore frog rig (19 bones + the ground bone), clips timed at her height_m ${m.height_m}`)
  ok((n === 'oregrak' ? m.aura_lowest_glb === null : m.aura_lowest_glb >= 0) && ['idle', 'walk', 'run', 'sit', 'lie'].every(c => (m[c].lowest_m ?? m[c].lowest_glb) > -0.003), `${n}: body / eyes / aura keep above the ground in every clip (aura lowest ${m.aura_lowest_glb})`)
  if (n === 'croakorelle') ok(m.hair.strands >= 10 && m.hair.sway_peak_rad.walk > 0.1 && m.hair.sway_peak_rad.idle > 0.03 && m.hair.farthest_vert < 0.03, `${n}: her hair (${m.hair.strands} lure strands, each its own two-bone chain) sways (walk ${m.hair.sway_peak_rad.walk} / idle ${m.hair.sway_peak_rad.idle} rad), every vert on its strand`)
  else if (n === 'croakoris') ok(m.whip_spring_peak_rad.walk > 0.05 && m.jiggle_peak_rad.walk > 0.05, `${n}: baked whip + tail springs (walk ${m.whip_spring_peak_rad.walk} / ${m.jiggle_peak_rad.walk} rad)`)
  else if (n !== MYR) ok(m.jiggle_peak_rad.walk > 0.05, `${n}: baked lure springs (walk peak ${m.jiggle_peak_rad.walk} rad)`)
  ok(m.verts.body < 9000, `${n}: body under 9k verts (${m.verts.body})`)
}
// what makes each HER: Oregrak the heaviest (the Champion, pure Earth) with ground cracks reaching past her; Croakorelle's crystal ball out in
// front of her chest; Croakoris's burrow behind her; Croakormyr's crust standing up off her back
const [o, e, a, y] = looks.map(n => M[n])
const wide = (m: { body_box: number[][] }) => m.body_box[1][0] - m.body_box[0][0]
ok(wide(o) > Math.max(wide(e), wide(a), wide(y)) && o.body_box[1][1] > e.body_box[1][1] && CROAKORE_AW_DIAL.oregrak >= Math.max(...Object.values(CROAKORE_AW_DIAL)), `oregrak: the broadest + tallest body (${wide(o).toFixed(2)} glb wide), the biggest dial`)
// PROP-STRIP 11-29: Oregrak's cracks (flat on the ground, wider than her) are gone (pinned above: no aura part); Croakorelle's amber sprouts on the
// ground are gone too: what is left of her aura is her hair, at rest all of it well up off the ground (it used to reach 2 mm, the sprouts;
// in her lie the hanging bulbs may still rest on the floor, which is her, so the clip minimum is not pinned here)
ok(e.aura_box[0][1] > 0.1, `croakorelle: no ground crystals, her aura (hair) lowest ${e.aura_box[0][1]} glb at rest`)
// M270 (new locked art): Croakorelle's lures are HAIR (strands out past her body on both sides and over her crown); Croakoris STANDS (over 1.4x a
// sitting sister's height, her tail out behind) with her whips up over her head. Oregrak's 'tallest' now counts the sitting toads only.
ok(e.aura_box[0][0] < e.body_box[0][0] - 0.1 && e.aura_box[1][0] > e.body_box[1][0] + 0.1 && e.aura_box[1][1] > e.body_box[1][1] + 0.15, `croakorelle: her hair out past both sides and over her crown (aura x ${e.aura_box[0][0]}..${e.aura_box[1][0]} vs body ${e.body_box[0][0]}..${e.body_box[1][0]}, top ${e.aura_box[1][1]} vs ${e.body_box[1][1]})`)
ok(a.body_box[1][1] > 1.4 * Math.max(e.body_box[1][1], o.body_box[1][1]) && a.body_box[0][2] < -0.6 && a.aura_box[1][1] > a.body_box[1][1] + 0.2, `croakoris: stands up (top ${a.body_box[1][1]} vs sitting ${e.body_box[1][1]}), tail behind (z ${a.body_box[0][2]}), whips over her head (aura top ${a.aura_box[1][1]})`)
// M270 Croakormyr: the LURE WALKER (plans/lurewalker.py): 24 bones = root + body (hang / sway) + neck + head + four 5-bone lure legs; clips
// timed at the line's height_m; the tangle HANGS between the legs (its underside well off the ground standing), the legs walk her in
// diagonal pairs (front feet alternate, hind feet alternate), her feet on the ground and nothing under it in any clip
const Ly = CROAKORE_AWAKENED[MYR]
ok(y.plan === 'lurewalker' && y.bones === 24 && y.legs === 4 && y.leg_bones === 20 && Ly.rig!.neck === 'b_neck' && Ly.rig!.head === 'b_head' && Ly.rig!.lie === true, `croakormyr: the lure-walker rig, four legs (${y.legs}, ${y.leg_bones} leg bones, ${y.bones} bones)`)
ok(Math.abs(Ly.rig!.clipV.walk - 0.55 / y.height_m) < 2e-3 && Math.abs(Ly.rig!.clipV.run - 2.4 / y.height_m) < 1e-2, `croakormyr: clips timed at her height_m ${y.height_m} (walk ${Ly.rig!.clipV.walk})`)
ok(y.idle.ball_bottom_glb[0] > 0.2 && y.walk.ball_bottom_glb[0] > 0.2, `croakormyr: the tangle hangs between her legs (its underside ${y.idle.ball_bottom_glb[0]} glb up in the idle, ${y.walk.ball_bottom_glb[0]} walking)`)
ok(y.idle.body_sway_x > 0.02 && y.idle.foot_lift_max < 0.005, `croakormyr: the idle sways the tangle (${y.idle.body_sway_x} glb) between planted feet (they lift ${y.idle.foot_lift_max})`)
for (const g of ['walk', 'run'] as const) ok(y[g].lead_fl_minus_fr[0] < -0.08 && y[g].lead_fl_minus_fr[1] > 0.08 && y[g].lead_hl_minus_hr[0] < -0.08 && y[g].lead_hl_minus_hr[1] > 0.08 && y[g].foot_lift_max > 0.04, `croakormyr ${g}: the four legs step, feet alternating (front ${y[g].lead_fl_minus_fr}, hind ${y[g].lead_hl_minus_hr}, lift ${y[g].foot_lift_max})`)
for (const c of ['idle', 'walk', 'sit', 'lie']) ok(y[c].lowest_glb >= -0.002 && y[c].body_lowest_max_glb < 0.03, `croakormyr ${c}: on the ground, nothing under it (lowest ${y[c].lowest_glb}, body lowest at most ${y[c].body_lowest_max_glb} glb)`)
ok(y.sit.ball_bottom_glb[0] < 0.04 && y.lie.ball_bottom_glb[0] < 0.02, `croakormyr: sit lets the tangle down (${y.sit.ball_bottom_glb[0]}), lie puts it on the ground (${y.lie.ball_bottom_glb[0]})`)
console.log(`${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('FAIL', f); process.exit(fails.length ? 1 : 0)
