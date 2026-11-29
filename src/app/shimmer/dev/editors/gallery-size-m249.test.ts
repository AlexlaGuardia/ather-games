// BETA M249 s2 (sprites, 2026-11-28): ALEX'S GALLERY SIZE PASS IS IN THE TABLES. His 100 slider values (open:gallery-size.v1,
// docs/looks/m249-sizes-2026-11-28/alex-gallery-sizes.json) were MULTIPLIERS on the table value of the day (sizeLines prints
// `was x scale`). tables-before.json = the table value each form had when he tuned (HEAD 7f35dc1c). Every form/awakened key must now
// read exactly what 'Copy values' printed for his slider then. The four BASE keys are GROWN (creature-size.ts), which canon rules
// (npm run canon grown-sizes). RULED 11-28 (athernyx 878a2ba, CANON_GAPS 'Spirit SIZES re-set'): Lepara x1.5 -> 0.72, Noctyx x1.5 -> 0.675 (heights);
// Luminara x2.0 -> 0.60 long, Hovari x2.5 -> 0.75 long (the two fliers' heights stay the build's reading, so their table height does not move).
// Run: npx tsx src/app/shimmer/dev/editors/gallery-size-m249.test.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import { tableValue, awakenedSlot, sizeLines, type SizeForm } from './gallery-size'
import { GROWN, formAnchor } from '../../sprites/creature-size'
import { formLook, formGrow, MARLOTL_RIG, AWAKENED_FORMS } from '../../open/ather/spirit-models'
import { BASE_PREVIEW } from '../../open/ather/spirit-base-preview'
import type { Species } from '../../spirits/spirit'

let fails = 0
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.error('FAIL ' + m) } }
const dir = join(process.cwd(), 'docs/looks/m249-sizes-2026-11-28')
const sizes: Record<string, number> = JSON.parse(readFileSync(join(dir, 'alex-gallery-sizes.json'), 'utf8'))
const before: Record<string, number> = JSON.parse(readFileSync(join(dir, 'tables-before.json'), 'utf8'))
const r2 = (n: number) => Math.round(n * 100) / 100
const sizes2: Record<string, number> = JSON.parse(readFileSync(join(dir, 'alex-gallery-sizes-2.json'), 'utf8'))
const before2: Record<string, number> = JSON.parse(readFileSync(join(dir, 'tables-before-2.json'), 'utf8'))
// M249 s4: pass 3 (below); a slot he re-tuned there is pinned by pass 3, and pass 1 checks he tuned ON pass 1's number
const d3 = join(process.cwd(), 'docs/looks/m249-2026-11-28')
const sizes3: Record<string, number> = JSON.parse(readFileSync(join(d3, 'alex-gallery-sizes-1830.json'), 'utf8'))
const before3: Record<string, number> = JSON.parse(readFileSync(join(d3, 'tables-before-3.json'), 'utf8'))

const PENDING_CANON = ['base:firefly', 'base:rabbit', 'base:hummingbird', 'base:bat']
const formOf = (k: string): Exclude<SizeForm, { kind: 'manamal' }> => {   // M277: these passes are spirit slots only
  const [kind, name] = k.split(':')
  return kind === 'base' ? { kind: 'base', sp: name as Species } : { kind: kind as 'form' | 'awakened', name }
}

ok(Object.keys(sizes).length === 100, `100 entries (got ${Object.keys(sizes).length})`)
const unmapped: string[] = [], pending: string[] = []
let written = 0
for (const [k, s] of Object.entries(sizes)) {
  const f = formOf(k), now = tableValue(f), was = before[k]
  if (now == null || was == null) { unmapped.push(k); continue }
  if (f.kind === 'base') { pending.push(k); const flier = k === 'base:firefly' || k === 'base:hummingbird'; ok(Math.abs(now - (flier ? was : was * s)) < 1e-9 || (k in sizes3), `${k}: GROWN height ${now} = ${flier ? 'the build\'s (flier: canon rules the LENGTH)' : `${was} x ${s}`}`); continue }
  if (k in sizes3) ok(before3[k] === r2(was * s), `${k}: pass 3 tuned on pass 1's ${before3[k]} = ${r2(was * s)} (${was} x ${s})`)
  else ok(now === r2(was * s), `${k}: table ${now}, Copy values printed ${r2(was * s)} (${was} x ${s})`)
  written++
}
ok(unmapped.length === 0, `keys with no table slot: ${unmapped.join(', ')}`)
ok(written === 96, `96 form/awakened values written (got ${written})`)
ok(pending.sort().join() === [...PENDING_CANON].sort().join(), `canon-ruled set is exactly the four bases (got ${pending.join(', ')})`)
ok(GROWN.rabbit.height === 0.72 && GROWN.bat.height === 0.675 && GROWN.firefly.length === 0.6 && GROWN.hummingbird.length === 0.53 && GROWN.firefly.height === 0.1 && GROWN.hummingbird.height === 0.12, `GROWN = the 11-28 canon ruling (rabbit ${GROWN.rabbit.height}, bat ${GROWN.bat.height}, firefly long ${GROWN.firefly.length}, hummingbird long ${GROWN.hummingbird.length})`)
// hub call 2 (11-28): the awakened lines Alex did NOT size keep their look against their 2nd form: each dial x that form's factor
// (Arclotl x1.61, Aurmere x1.39, Craglotl x2.0). tables-before.json 'follow:<TABLE>:<name>' = the dial before.
const FOLLOW_FORM: Record<string, string> = { ARCLOTL_AW_DIAL: 'arclotl', AURMERE_AW_DIAL: 'aurmere', CRAGLOTL_AW_DIAL: 'craglotl' }
let followed = 0
for (const [k, was] of Object.entries(before)) {
  if (!k.startsWith('follow:')) continue
  const [, table, name] = k.split(':'), a = awakenedSlot(name), f = sizes[`form:${FOLLOW_FORM[table]}`]
  // M249 s3: all 12 were then sized by Alex in pass 2, ON the follow dial: the follow value is what he tuned on (his number wins, pinned below)
  const p2 = `awakened:${name}`
  if (p2 in sizes2) ok(before2[p2] === r2(was * f), `${name}: pass 2 tuned on the follow dial ${before2[p2]} = ${r2(was * f)} (${was} x${f})`)
  else ok(!sizes[p2] && a?.table === table && a.was === r2(was * f), `${name}: follows ${FOLLOW_FORM[table]} x${f}: ${a?.was} = ${r2(was * f)} (${was})`)
  followed++
}
ok(followed === 12, `12 unsized awakened dials follow their 2nd form (got ${followed})`)
// the awakened lines on their own dials are now visible to Copy values (they printed nothing before)
ok(awakenedSlot('mesamun')?.table === 'MESAMERE_AW_DIAL' && awakenedSlot('croakarkor')?.table === 'CROAK_AW_DIAL', 'dial lookup')
ok(awakenedSlot('vulnitar')?.table === 'AWAKEN_GROW', 'AWAKEN_GROW lookup')

// M249 s3 (11-28): his SECOND pass, 21 awakened forms (docs/looks/m249-sizes-2026-11-28/alex-gallery-sizes-2.json), tuned on HEAD's tables
// (the 6db003f2 follow dials included). tables-before-2.json = each slot's table value then. Same rule: table = Copy values (was x slider, 2 dp).
ok(Object.keys(sizes2).length === 21, `pass 2: 21 entries (got ${Object.keys(sizes2).length})`)
let written2 = 0
for (const [k, s] of Object.entries(sizes2)) {
  const f = formOf(k), now = tableValue(f), was = before2[k]
  if (f.kind !== 'awakened' || now == null || was == null) { ok(false, `pass 2: ${k} has no awakened table slot`); continue }
  ok(now === r2(was * s), `pass 2: ${k}: table ${now}, Copy values printed ${r2(was * s)} (${was} x ${s})`)
  ok(sizeLines(f, 1)[1] === `${f.name}: ${now},`, `pass 2: ${k}: Copy values sees her slot (${sizeLines(f, 1).join(' ')})`)
  written2++
}
ok(written2 === 21, `pass 2: 21 awakened values written (got ${written2})`)
ok(awakenedSlot('voltmeraya')?.table === 'VOLTMERE_AW_DIAL' && awakenedSlot('voltwis')?.table === 'VOLTOWL_AW_DIAL' && awakenedSlot('tidemerk')?.table === 'TIDE_AW_DIAL', 'pass 2: Voltmere / Voltowl / Tidemere dials visible to Copy values')

// M249 s4 (11-28 ~18:30): his THIRD pass (docs/looks/m249-2026-11-28/alex-gallery-sizes-1830.json, 20 slots), tuned on prod's tables
// then (tables-before-3.json). The 15 form / awakened slots: table = Copy values (was x slider, 2 dp). The 5 BASE slots are GROWN, canon-gated
// (npm run canon grown-sizes): until Magii rules them (CANON_GAPS 'Spirit SIZES re-set, pass 3') GROWN must still read its pre-pass value;
// when the ruling lands, flip BASE3_RULED and each must equal was x slider (the fliers: the LENGTH, as pass 1).
const BASE3_RULED = true   // RULED 11-28 (athernyx 5e7d803): fox 0.81, axolotl 0.54 / 1.38 long, turtle 0.55, frog 0.49, hummingbird 1.33 long; Hovari RE-RULED 0.53 long (athernyx fa70790, x1.77 of the 0.30 m look the game drew)
ok(Object.keys(sizes3).length === 20, `pass 3: 20 entries (got ${Object.keys(sizes3).length})`)
let written3 = 0, base3 = 0
for (const [k, s] of Object.entries(sizes3)) {
  const f = formOf(k), now = tableValue(f), was = before3[k]
  if (now == null || was == null) { ok(false, `pass 3: ${k} has no table slot / no before value`); continue }
  if (f.kind === 'base' && k === 'base:hummingbird') { base3++; ok(now === was && GROWN.hummingbird.length === (BASE3_RULED ? 0.53 : 0.75), `pass 3: ${k}: the flier's height stays ${now}, length ${GROWN.hummingbird.length} (canon rules the length)`); continue }
  if (f.kind === 'base') { base3++; ok(Math.abs(now - (BASE3_RULED ? r2(was * s) : was)) < 1e-9, `pass 3: ${k}: GROWN height ${now} (${BASE3_RULED ? `ruled ${was} x ${s}` : `pending canon: still ${was}`})`); continue }
  ok(now === r2(was * s), `pass 3: ${k}: table ${now}, Copy values printed ${r2(was * s)} (${was} x ${s})`)
  ok(sizeLines(f, 1)[1] === `${f.name}: ${now},`, `pass 3: ${k}: Copy values sees her slot (${sizeLines(f, 1).join(' ')})`)
  written3++
}
// the five bases grew ALONE (his base slider sized the base only): each line's forms keep the size he tuned them at (creature-size formAnchor)
ok(formAnchor('fox') === 0.7 / 0.81 && formAnchor('axolotl') === 0.9 / 1.38 && formAnchor('turtle') === 0.45 / 0.55 && formAnchor('frog') === 0.4 / 0.49 && formAnchor('bat') === 1, 'pass 3: form anchors = tuned-on / grown')
{ const M = formLook('axolotl', 'water')!, len = M.h * MARLOTL_RIG.glbLen
  ok(Math.abs(len - 0.9 * formGrow('marlotl')) < 1e-9, `pass 3: Marlotl ${len.toFixed(3)} m long = 0.90 (the Manalotl he tuned her on) x ${formGrow('marlotl')}`)
  const C = AWAKENED_FORMS.croakalys!, fr = BASE_PREVIEW.frog!.h
  ok(Math.abs(C.h - fr * (0.4 / 0.49) * 3.11) < 1e-9, `pass 3: Croakalys h ${C.h.toFixed(3)} = the 0.40 m Croakling's rig x 3.11`)
  ok(Math.abs(BASE_PREVIEW.frog!.h / formLook('frog', 'storm')!.h - 0.49 / 0.4 / formGrow(formLook('frog', 'storm')!.name!)) < 1e-9, 'pass 3: a Croakling form did not grow with her base') }
ok(written3 === 15 && base3 === 5, `pass 3: 15 form/awakened written + 5 base pending (got ${written3} + ${base3})`)

if (fails) { console.error(`${fails} failed`); process.exit(1) }
console.log(`gallery-size-m249: PASS (96 + ${written2} + ${written3} sizes written, 4 base sizes canon-ruled: ${PENDING_CANON.join(', ')}; pass 3's ${base3} bases ruled 11-28, their forms anchored)`)
