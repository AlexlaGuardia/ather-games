// shared/fp-gun.tsx + sight-marks.ts: aiming puts EVERY gun's sight line dead on the camera axis (so the etched mark sits at screen
// centre with no HUD crosshair), and the etching lights only while mana runs through a drawn gun (canon: never a free light).
//   npx tsx src/app/shimmer/open/shared/fp-gun.test.ts
import { twinsModelAt } from './fp-gun'
import { RIGHT_PARTS, placeTwins, twinsAt, TWINS_PLACE_BAKED } from './twins-place'
import { builtModel, bakedBuild } from './gun-build'
import { modelOf, sightOf, adsPos, VM, defaultsFor, selectGunTune, GUN_DEFAULTS, GUN_TUNE_KEYS as ALL_TUNE_KEYS, MODEL_FIT_KEYS, supportRole, GUN_MODEL_FIT, FINGER_KEYS } from './fp-gun'
// M513 s3: the modelled mitts' keys are not on Alex's bench pastes; every OTHER key still ships exactly as he tuned it
const GUN_TUNE_KEYS = ALL_TUNE_KEYS.filter(k => !MODEL_FIT_KEYS.includes(k) && !FINGER_KEYS.includes(k))   // M567 s1: the finger keys are their own set
if (GUN_TUNE_KEYS.length !== 23 || MODEL_FIT_KEYS.length !== 13 || FINGER_KEYS.length !== 18 || !FINGER_KEYS.every(k => GUN_DEFAULTS[k as keyof typeof GUN_DEFAULTS] === 0) || !MODEL_FIT_KEYS.every(k => ALL_TUNE_KEYS.includes(k))) throw new Error(`tune keys: ${GUN_TUNE_KEYS.length} bench + ${MODEL_FIT_KEYS.length} model`)
import { readFileSync } from 'node:fs'
import { opticOf } from './optics'
import { RANGE_GUNS } from './gunplay'
import { MARKS, TINTS, markGlow, MARK_IDLE, MARK_FLARE_MS, defaultLook, isLook } from './sight-marks'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('✗', m) } }
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) < e

// ── the sight line: gun-local sight point, scaled and placed at adsPos, lands at (0, 0, -ADS_DIST) in the camera's frame ──
for (const g of RANGE_GUNS) {
  const m = modelOf(g), o = opticOf(g), s = sightOf(m, o), p = adsPos(m, o)
  const x = p[0], y = p[1] + s.y * VM.S, z = p[2] + s.z * VM.S
  // M150 s6: a family sight carries its own eye distance (adsK, as the bench aims it): the axis point is ADS_DIST x adsK ahead
  ok(near(x, 0) && near(y, 0) && near(z, -VM.ADS_DIST * (m.adsK ?? 1)), `${g.id}: aimed, the sight sits on the camera axis (${x.toFixed(4)}, ${y.toFixed(4)}, ${z.toFixed(4)})`)
  ok(s.y > m.top, `${g.id}: the sight line rides above the receiver`)
  ok(p[1] < 0, `${g.id}: aimed, the gun sits BELOW the eye (you look over it, not through it)`)
}
// one silhouette per Slate, Kael's rifle its own; every gun has a model
ok(RANGE_GUNS.every(g => modelOf(g).parts.length > 0), 'every gun on the racks has a model')
ok(modelOf({ id: 'charred-rifle', slot: 'LONGBARREL' }) !== modelOf({ id: 'backbone', slot: 'LONGBARREL' }), "Kael's Charred Rifle is not just a Backbone")
// M150 s6 LIVE: the Charred Rifle is the family's Prototype now (sealed + scorched, M150 s3: soot + stamped plates), no sigil core; the old lit
// charge seam stays on the old model (?guns=old)
ok(modelOf({ id: 'charred-rifle', slot: 'LONGBARREL' }).parts.some(p => p.c === 'soot') && !modelOf({ id: 'charred-rifle', slot: 'LONGBARREL' }).parts.some(p => p.c === 'core'), 'the Charred Rifle is the scorched Prototype, no core')

// ── the etching (canon: lights faintly when mana runs through the gun; no free light) ──
ok(markGlow(false, 1000, 990, 1) === 0, 'stowed: the mark is dark, whatever else is happening')
// FAINT is a claim from both sides (never fitted to MARK_IDLE itself): lit, so not dark, and well short of a firing flare
const idle = markGlow(true, 10000, -Infinity, 0)
ok(idle >= 0.15 && idle <= 0.5, `drawn and quiet: the mark lights FAINTLY, neither dark nor full (${idle})`)
ok(markGlow(true, 1000, 1000, 0) === 1, 'a round leaving: the mark flares full')
ok(near(markGlow(true, 1000 + MARK_FLARE_MS, 1000, 0), idle), 'the flare fades back to faint, not to dark')
ok(markGlow(true, 1000 + MARK_FLARE_MS / 2, 1000, 0) > MARK_IDLE && markGlow(true, 1000 + MARK_FLARE_MS / 2, 1000, 0) < 1, 'mid-flare is between')
ok(markGlow(true, 10000, -Infinity, 1) === 1 && markGlow(true, 10000, -Infinity, 0.5) > MARK_IDLE, 'a building charge (the Charred Rifle) lights it')
ok(markGlow(true, 10000, -Infinity, 9) <= 1, 'never brighter than full')

// ── the cut is the owner's (look only) ──
ok(defaultLook(false).mark === 'dot' && defaultLook(true).mark === 'cross', 'defaults: a dot on a red-dot sight, a cross in a scope')
ok(Object.values(MARKS).every(k => k.strokes.length > 0), 'every cut has something etched')
ok(isLook({ mark: 'ring', tint: 'mana' }) && !isLook({ mark: 'laser', tint: 'mana' }) && !isLook({ mark: 'ring', tint: 'neon' }) && !isLook(null), 'a stored look is checked before it is trusted')
ok(Object.values(TINTS).every(t => /^#[0-9a-f]{6}$/i.test(t.hex)), 'every tint is a colour')

// M265 (meaning MOVED, Alex 11-28 "im done with the gun bench ... except the twins"): every tuned gun's hold ships as his bench saved it
// (open:gun-tune.v2, read from the committed file itself). Replaces the 11-22 Spitter / M195 Backbone / M190 Lance-holds-like-the-Backbone asserts.
{ const tune = JSON.parse(readFileSync(new URL('../../../../../docs/looks/m265-2026-11-28/alex-bench-values.json', import.meta.url), 'utf8'))['open:gun-tune.v2'] as Record<string, Record<string, number>>
  const seven = ['spitter', 'backbone', 'roar', 'charred-rifle', 'repeater', 'lance', 'grinder']
  ok(seven.every(g => tune[g]) && !tune.twins, 'the bench file holds the seven guns, not the Twins')
  for (const g of seven) {
    // Alex 12-09: Backbone hip -1 cm hides the gold trigger ring arc at the bottom edge (the ONE named exception to his bench numbers: HIP_Y -0.175 -> -0.185)
    const want = (k: string) => g === 'backbone' && k === 'HIP_Y' ? -0.185 : tune[g][k]
    ok(g !== 'backbone' || tune[g].HIP_Y === -0.175, 'backbone: the bench file still holds his -0.175 (the exception is named, not edited in)')
    ok(GUN_TUNE_KEYS.every(k => defaultsFor(g)[k] === want(k)), `${g}: every hands key ships as Alex tuned it`)
    selectGunTune(g); ok(GUN_TUNE_KEYS.every(k => VM[k] === want(k)), `${g}: in hand, the live numbers are his`)
  }
  // M266 bake (meaning MOVED: the Twins were on the base until Alex tuned them, 11-28 18:04): their hold ships as his Twins paste (read from the file)
  const tw = JSON.parse(readFileSync(new URL('../../../../../docs/looks/m266-2026-11-28/alex-twins-values.json', import.meta.url), 'utf8')) as Record<string, number>
  ok(GUN_TUNE_KEYS.every(k => typeof tw[k] === 'number' && defaultsFor('twins')[k] === tw[k]), 'the Twins: every hands key ships as Alex tuned it')
  selectGunTune('twins'); ok(GUN_TUNE_KEYS.every(k => VM[k] === tw[k]), 'the Twins: in hand, the live numbers are his')
  ok(GUN_TUNE_KEYS.every(k => defaultsFor('breacher')[k] === GUN_DEFAULTS[k]), 'an untuned gun stays on the base') }

// M152 LIVE (Alex 11-29): the open world draws the Twins as the bench does: the pair kit (two guns: buildModel splits at RIGHT_PARTS),
// placed by TWINS_PLACE_BAKED, the aim offsets one cached model per 1/20 ADS step
{
  const tw = RANGE_GUNS.find(g => g.id === 'twins')!, m0 = twinsModelAt(0), m1 = twinsModelAt(1)
  ok(!!tw && modelOf(tw) === m0, 'the Twins in hand (hip) = the baked pair model')
  ok(!!m0.merge && m0.parts.length > RIGHT_PARTS && !!tw.pair, 'the pair model splits into two guns (merge, parts past RIGHT_PARTS, a pair row)')
  ok(m1 !== m0 && twinsModelAt(1) === m1 && JSON.stringify(m1.parts) !== JSON.stringify(m0.parts), 'aimed: the M268 aim placement moves the guns (cached a step)')
  ok(JSON.stringify(m0.parts) === JSON.stringify(placeTwins(builtModel('twins', null, bakedBuild('twins')), twinsAt(TWINS_PLACE_BAKED, 0), bakedBuild('twins').scale * bakedBuild('twins').width).parts), 'hip = the bench composition (placeTwins on the baked build)')
}
// BETA M513 s7 (Alex 12-09: the Backbone's support fist read as punching the gun): the Backbone CRADLES its fore-end, palm up
// (hand-model 'cradle'); Spitter / Repeater keep the s3 side grip (reported, not changed); a pair (Twins) never cradles
ok(supportRole('backbone', false) === 'cradle', 'M513 s7: the Backbone cradles its fore-end (palm up)')
// M513 s10 (Alex 12-09): the Spitter + Repeater take the same cradle (was: 'keep the s3 side grip'); the rest keep it; a pair never cradles
ok(['spitter', 'repeater'].every(g => supportRole(g, false) === 'cradle'), 'M513 s10: the Spitter + Repeater cradle their fore-end too (the Backbone\'s s8 hand)')
ok(['roar', 'charred-rifle', 'lance'].every(g => supportRole(g, false) === 'support') && supportRole('backbone', true) === 'support', 'M513 s7: the other guns keep the side grip; a pair never cradles')
// M513 s10: each cradle's palm seat (foregrip anchor x S + ML_DZ, back in model units) sits FORWARD of its gun's sigil core (the drum
//   under the receiver), toward the muzzle: frac = (drum z - seat z) / (drum z - muzzle z). Bars per gun = midpoint of the accepted fit
//   and the s3 side fist it replaced (computed here, 12-09): backbone s8 0.575 vs s6 fist (DZ -0.06) 0.446 -> 0.51; spitter s10 0.567 vs
//   s5 fist (DZ -0.05) 0.426 -> 0.50; repeater s10 0.455 vs s4 fist (DZ 0) -0.338 -> 0.06 (its fore anchor is the magazine well, BEHIND
//   the core). Top bar 0.95 = short of the muzzle.
{ const BAR: Record<string, number> = { backbone: 0.51, spitter: 0.50, repeater: 0.06 }
  for (const id of ['backbone', 'spitter', 'repeater']) {
    const g = RANGE_GUNS.find(x => x.id === id)!, m = modelOf(g), t = defaultsFor(id)
    const cores = m.parts.filter(p => p.c === 'core'), drum = cores.reduce((a, p) => a + p.o[2], 0) / cores.length
    const muzzle = Math.min(...m.parts.map(p => p.o[2])), seat = (m.fore[2] * t.S + t.ML_DZ) / t.S, frac = (drum - seat) / (drum - muzzle)
    ok(cores.length > 0 && frac >= BAR[id] && frac <= 0.95, `M513 s10: ${id}: the cradle's palm seat is forward of the core, toward the muzzle (${frac.toFixed(3)}, want >= ${BAR[id]})`)
  } }
// M513 s10: Alex's locked holds + the trigger mitts are untouched (only ML_* move)
ok(GUN_MODEL_FIT.spitter.MR_DY === -0.07 && GUN_MODEL_FIT.spitter.MR_DZ === 0.03 && GUN_MODEL_FIT.spitter.MH === 1.3, 'M513 s10: the Spitter trigger mitt + size untouched (s5)')
ok(GUN_MODEL_FIT.repeater.MR_PITCH === 1.15 && GUN_MODEL_FIT.repeater.MR_YAW === 0.35 && GUN_MODEL_FIT.repeater.MH === 1, 'M513 s10: the Repeater trigger mitt + size untouched (s4)')
ok(['spitter', 'repeater'].every(g => Object.keys(GUN_MODEL_FIT[g]).every(k => MODEL_FIT_KEYS.includes(k as never))), 'M513 s10: the fits only carry model-mitt keys (no hold key)')
// M513 s8 (review FAIL on s7: the cradle sat at the barrel's rear by the brass drum): the Backbone's palm seat goes FORWARD of its
// foregrip anchor (model fore z -0.30 x S 1.2), onto the fore-end: >= 10 cm toward the muzzle, < 25 cm (the muzzle cap is ~0.4 m on)
{ const dz = GUN_MODEL_FIT.backbone.ML_DZ ?? 0; ok(dz <= -0.1 && dz > -0.25, `M513 s8: the Backbone's cradle sits forward on the fore-end (ML_DZ ${dz})`) }
ok(defaultsFor('backbone').HIP_Y === -0.185, 'M513 s7: the Backbone hold is untouched (s6 HIP_Y exception)')
console.log(`fp-gun: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
