// M385 s3: npx tsx src/app/shimmer/open/shared/wend-look.test.ts
// Wend (CANON design-briefs/wend.md) is the ONE Moglin body in his own dress: the brief's hard laws are asserted on the palette AND
// on the built figure's vertex colours: never grey / silver (fur stays warm and saturated), no metal (no metal-named piece, no
// near-neutral colour but the ink), no purple (Benji's), no teal (the Burrfolk's), no tail; and the pose is the counter pose.
import * as THREE from 'three'
import { readFileSync } from 'node:fs'
import { WEND_COLOR, WEND_POSE, wendFigure } from './wend-look'
import { moglinFigure } from './moglin-figure'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const hsl = (hex: string) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace)
const isGrey = (h: { s: number; l: number }) => h.s < 0.18 && h.l > 0.15   // a near-neutral that is not ink-dark
const isPurple = (h: { h: number; s: number }) => h.h > 0.7 && h.h < 0.92 && h.s > 0.2
const isTeal = (h: { h: number; s: number }) => h.h > 0.42 && h.h < 0.55 && h.s > 0.2

// the brief is the source: it still asks for what this test pins
const brief = readFileSync('/root/athernyx/CANON/design-briefs/wend.md', 'utf8')
for (const w of ['NEVER grey', 'spectacles', 'cardigan-coat', 'wooden toggle', 'counting beads', 'pencil', 'No purple', 'no\n  teal', 'Bare feet']) ok(brief.replace(/\s+/g, ' ').includes(w.replace(/\s+/g, ' ')), `the brief still says "${w}"`)

// the palette
const fur = hsl(WEND_COLOR.fur)
ok(fur.h > 0.06 && fur.h < 0.14 && fur.s > 0.35, `fur is warm oatmeal / cream-buff, not grey (h ${fur.h.toFixed(3)} s ${fur.s.toFixed(2)})`)
ok(fur.l > 0.6, 'fur is PALE (age without grey)')
const coat = hsl(WEND_COLOR.cloth); ok(coat.h > 0.17 && coat.h < 0.3 && coat.s > 0.15 && coat.s < 0.4, `the coat is a FADED moss green (h ${coat.h.toFixed(3)} s ${coat.s.toFixed(2)})`)
for (const [k, c] of Object.entries(WEND_COLOR)) {
  const h = hsl(c)
  ok(!isGrey(h), `${k} is not grey / silver`)
  ok(!isPurple(h), `${k} is not purple`)
  ok(!isTeal(h), `${k} is not teal`)
  ok(!/metal|brass|iron|steel|silver|buckle|rivet/i.test(k), `${k}: no metal piece`)
}
const tog = hsl(WEND_COLOR.toggle); ok(tog.h > 0.05 && tog.h < 0.12 && tog.l < 0.45, 'toggles are warm wood')

// the built figure: every vertex colour obeys the same laws (the ink line is the one dark neutral allowed)
const f = wendFigure(), glade = moglinFigure('hazel')
const seen = new Set<string>()
const scan = (g: THREE.BufferGeometry) => { const c = g.attributes.color; if (!c) return; for (let k = 0; k < c.count; k += 1) seen.add(new THREE.Color(c.getX(k), c.getY(k), c.getZ(k)).getHexString()) }
for (const j of Object.values(f.joints)) scan(j.toon)
scan(f.face); scan(f.eyes)
let greys = 0, purples = 0, teals = 0
for (const hex of seen) { const sh = hsl('#' + hex); if (isGrey(sh) && sh.l < 0.97) greys++; if (isPurple(sh)) purples++; if (isTeal(sh)) teals++ }
ok(greys === 0, `no grey on the figure (${greys} grey colours)`)
ok(purples === 0, `no purple on the figure (${purples})`)
ok(teals === 0, `no teal on the figure (${teals})`)
const has = (hex: string) => seen.has(new THREE.Color(hex).getHexString())
for (const k of ['fur', 'light', 'cloth', 'clothDark', 'toggle', 'cord', 'bead', 'beadLight', 'rim', 'pencil', 'wisp'] as const) ok(has(WEND_COLOR[k]), `${k} is on the figure`)
// one Moglin: the same joints as the Glade's five, no tail joint, bare feet (no boot colour on the legs: the legs are fur only)
ok(JSON.stringify(Object.keys(f.joints).sort()) === JSON.stringify(Object.keys(glade.joints).sort()), 'the Moglin joints, no more (no tail)')
const legCols = new Set<string>(); const lc = f.joints.legL.toon.attributes.color
for (let k = 0; k < lc.count; k++) legCols.add(new THREE.Color(lc.getX(k), lc.getY(k), lc.getZ(k)).getHexString())
ok([...legCols].every(c => c === new THREE.Color(WEND_COLOR.fur).getHexString() || c === new THREE.Color('#1c1712').getHexString()), `bare feet: the legs are fur (+ claw ink) only (${legCols.size})`)
// rounder than the Glade's base, and the head wears the spectacles + tufts + pencil
const r = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!.max.x - g.boundingBox!.min.x }
ok(r(f.joints.body.toon) > r(moglinFigure('yarrow').joints.body.toon), 'soft-bellied: a rounder body than Yarrow')
const vc = (g: THREE.BufferGeometry) => g.attributes.position.count
ok(vc(f.joints.head.toon) > vc(glade.joints.head.toon) + 200, `the head carries spectacles, tufts, pencil (${vc(f.joints.head.toon)} vs ${vc(glade.joints.head.toon)})`)
// the pose: paws forward onto the counter (both), a lean, a tip, a little shorter
ok(f.holds !== null && f.holds.pitch < -1.5 && f.holds.pitch > -2.3, 'both paws forward (onto the counter)')
ok(WEND_POSE.lean > 0.05 && WEND_POSE.lean < 0.25, 'leaning in a little')
ok(Math.abs(WEND_POSE.tip) > 0.08 && Math.abs(WEND_POSE.tip) < 0.3, 'head tipped')
ok(WEND_POSE.scale > 0.85 && WEND_POSE.scale < 1, 'a little shorter than the Glade five')
ok(wendFigure() === f, 'built once')

console.log(`wend-look: ${pass} pass, ${fails.length} fail`)
for (const x of fails) console.log('  FAIL', x)
if (fails.length) process.exit(1)
