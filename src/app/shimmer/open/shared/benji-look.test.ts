// M385 s1 + s2 (matched to the LOCKED front, athernyx assets/concept-1672/benji/benji-1672-LOCKED.png): npx tsx src/app/shimmer/open/shared/benji-look.test.ts
// Benji is a KEEPER (built like Bonn / Otto / Tess): the brief's points are on the figure (design-briefs/benji.md), Strixen sits
// on his shoulder with NOTHING round its neck, every piece shares the keeper's own materials, and the keeper merge + pose run on him.
import * as THREE from 'three'
import { BENJI, BENJI_COLOR, buildBenji } from './benji-look'
import { OPT } from './keeper-look'
import { SCARF_STYLES } from './keeper-bodies'
import { cartoonHead } from './keeper-heads'
import { mergeKeeper, KEEPER_MOVERS } from './keeper-merge'
import { poseKeeper } from './keeper-figure'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const hsl = (hex: string) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace)

ok(BENJI.sex === 'M' && cartoonHead(BENJI.look.head)?.sex === 'M', 'a male head')
ok(OPT.ears[BENJI.look.ears] === 'Pointed', 'Alkin: pointed ears')
ok(BENJI.dress.hairStyle === 'Spiky', 'spiky hair')
ok(hsl(BENJI_COLOR.hair).l < 0.12, 'black hair')
ok(hsl(BENJI_COLOR.iris).l < 0.2, 'dark eyes')
const sc = hsl(BENJI_COLOR.scarf); ok(sc.h > 0.72 && sc.h < 0.85 && sc.l < 0.35, 'a DARK PURPLE scarf')
// dark purple only in the scarf: no other piece of his is purple
for (const [k, c] of Object.entries(BENJI_COLOR)) if (k !== 'scarf' && !k.startsWith('owl')) { const h = hsl(c); ok(!(h.h > 0.7 && h.h < 0.9 && h.s > 0.3), `${k} is not purple`) }
const tr = hsl(BENJI_COLOR.trouser); ok(tr.h > 0.12 && tr.h < 0.22, 'olive trousers')

const k = buildBenji(), g = k.group
const colours = new Set<string>(), owlColours = new Set<string>()
g.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshToonMaterial; if (m?.isMeshToonMaterial) colours.add('#' + m.color.getHexString()) })
const owl = g.getObjectByName('strixen')
ok(!!owl && owl.parent?.name === 'body', 'Strixen rides the body')
owl?.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshToonMaterial; if (m?.isMeshToonMaterial) owlColours.add('#' + m.color.getHexString()) })
// LOCKED (Alex 12-03): Strixen rides his LEFT shoulder (+x: a keeper faces +z, his left hand is hand-l at +x); s1 had him on the right
const handL = g.getObjectByName('hand-l')!
ok(owl !== undefined && owl.position.x > 0 && Math.sign(owl.position.x) === Math.sign(handL.position.x), `Strixen on his LEFT shoulder (+x, x=${owl?.position.x.toFixed(3)})`)
// the scarf knot + tails hang on his RIGHT front (Twin Tails, knot -1), away from the owl
ok(SCARF_STYLES[BENJI.look.scarfStyle].knot === -1, 'scarf knot on his right')
// Strixen as locked: white body, lavender wings, GOLD eyes
ok(hsl(BENJI_COLOR.owl).l > 0.9, 'Strixen white'); { const w = hsl(BENJI_COLOR.owlWing); ok(w.h > 0.7 && w.h < 0.85, 'lavender wings') }
{ const e = hsl(BENJI_COLOR.owlEye); ok(e.h > 0.08 && e.h < 0.16 && e.s > 0.5, 'gold eyes') }
// never collared: no ring / torus geometry anywhere on the owl except the brow mark (above its eyes)
let rings = 0, ringLow = 0
owl?.traverse(o => { const mesh = o as THREE.Mesh; if (mesh.geometry?.type === 'TorusGeometry') { rings++; if (mesh.position.y < 0.2) ringLow++ } })
ok(rings === 1 && ringLow === 0, `no collar on Strixen (rings ${rings}, low ${ringLow})`)
ok(g.userData.benji?.collar === false, 'the figure says collar:false')
for (const c of ['vest', 'guard', 'trouser', 'pouch', 'brass', 'glove', 'boot', 'bootCuff', 'shirt'] as const) ok(colours.has(BENJI_COLOR[c].toLowerCase()), `${c} is on the figure`)
ok(owlColours.has(BENJI_COLOR.owl.toLowerCase()), 'Strixen is drawn')
// every toon piece shares ONE ramp (the keeper's), so the merge folds them into the keeper's own draws
const ramps = new Set<string>(); g.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshToonMaterial; if (m?.isMeshToonMaterial) ramps.add(m.gradientMap?.uuid ?? 'none') })
ok(ramps.size === 1 && !ramps.has('none'), `one toon ramp (${ramps.size})`)
// the rig: merge, then pose moves the hands
mergeKeeper(k)
let meshes = 0; g.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes++ })
ok(meshes <= 16, `merged to a keeper's draw count (${meshes})`)
for (const n of KEEPER_MOVERS) ok(!!g.getObjectByName(n), `mover ${n} kept`)
const hand = g.getObjectByName('hand-l')!; poseKeeper(k, 0); const y0 = hand.position.y; poseKeeper(k, 1); ok(Math.abs(hand.position.y - y0) > 1e-4, 'idle pose moves the hands')
ok(k.height > 1.5 && k.height < 1.9, `keeper height (${k.height.toFixed(2)})`)

console.log(`benji-look: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
