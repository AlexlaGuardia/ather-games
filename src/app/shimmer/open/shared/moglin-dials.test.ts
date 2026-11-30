// BETA M303 s1: npx tsx src/app/shimmer/open/shared/moglin-dials.test.ts
// The Moglin Bench's dials: clean / store, today's body at the defaults, every shape dial moves vertices and never density,
// joint dials keep the feet on the ground, the save route is owner-gated and listed, and the plush / chibi pair is gone.
import * as THREE from 'three'
import { readFileSync, existsSync } from 'fs'
import { MOGLIN_DIALS, DEFAULT_MOGLIN_DIALS, cleanMoglinDials, changedMoglinDials, setMoglinDials, moglinDials, moglinDialGen,
  legLift, earTurn, moglinHeight, LEG_REACH, NECK_Y, CROWN_REACH, type MoglinDials } from './moglin-dials'
import { moglinFigure, plainMoglinFigure, MOGLIN_LOOKS } from './moglin-figure'
import { moglinSkinned } from './figure-skin'
import { FUR_TONES } from './moglin-model'

let n = 0, bad = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { bad++; console.error('✗ ' + m) } }
const D = DEFAULT_MOGLIN_DIALS
setMoglinDials(D)

// ── clean / store ──────────────────────────────────────────────────────────────────────────────────────────────────────────
ok(JSON.stringify(cleanMoglinDials({})) === JSON.stringify(D), 'empty = today\'s body')
for (const raw of [null, undefined, 3, 'x', [1, 2], true]) ok(JSON.stringify(cleanMoglinDials(raw)) === JSON.stringify(D), `junk ${JSON.stringify(raw)} = defaults`)
{ const c = cleanMoglinDials({ head: 9, eye: -4, muzzle: NaN, ink: '2', zzz: 1, earAngle: Infinity })
  ok(c.head === 1.4 && c.eye === 0.6, 'clamped to the dial\'s range')
  ok(c.muzzle === 1 && c.ink === 1 && c.earAngle === 0, 'a bad field takes the default')
  ok(!('zzz' in c) && Object.keys(c).length === MOGLIN_DIALS.length, 'unknown keys dropped, every dial present') }
ok(MOGLIN_DIALS.every(d => d.min <= d.def && d.def <= d.max && d.step > 0), 'every default sits in its range')
ok(new Set(MOGLIN_DIALS.map(d => d.key)).size === MOGLIN_DIALS.length, 'dial keys unique')
ok(JSON.stringify(changedMoglinDials(D)) === '{}', 'today\'s body stores nothing')
ok(JSON.stringify(changedMoglinDials({ ...D, head: 1.1, ink: 1 })) === '{"head":1.1}', 'only the moved dials are stored')
ok(JSON.stringify(cleanMoglinDials(changedMoglinDials({ ...D, head: 1.1, legLen: 0.8 }))) === JSON.stringify({ ...D, head: 1.1, legLen: 0.8 }), 'store -> clean round-trips')

// ── shape dials: vertices move, triangles never ────────────────────────────────────────────────────────────────────────────
const tris = (f: ReturnType<typeof moglinFigure>) => { const s = moglinSkinned(f); return [s.toon, s.ink, s.flat].map(g => g.index!.count / 3).join('/') }
const posOf = (f: ReturnType<typeof moglinFigure>) => { const s = moglinSkinned(f); return [s.toon, s.ink, s.flat].map(g => [...g.attributes.position.array].map(v => v.toFixed(5)).join()).join('|') }
const tone = FUR_TONES[0]
const base = { plain: plainMoglinFigure(tone), mallow: moglinFigure('mallow') }
const baseTris = { plain: tris(base.plain), mallow: tris(base.mallow) }, basePos = { plain: posOf(base.plain), mallow: posOf(base.mallow) }
const lookTris = MOGLIN_LOOKS.map(id => tris(moglinFigure(id)))
for (const d of MOGLIN_DIALS.filter(k => k.kind === 'shape')) for (const v of [d.min, d.max]) {
  ok(setMoglinDials({ ...D, [d.key]: v }), `${d.key}=${v}: a shape dial asks for a rebuild`)
  const f = plainMoglinFigure(tone), m = moglinFigure('mallow')
  ok(f !== base.plain, `${d.key}=${v}: a new figure`)
  ok(tris(f) === baseTris.plain && tris(m) === baseTris.mallow, `${d.key}=${v}: the same triangle count (${tris(f)})`)
  // belly is the plain coat's own patch; every other shape dial moves both
  ok(posOf(f) !== basePos.plain, `${d.key}=${v}: the plain Moglin's vertices move`)
  if (d.key !== 'belly') ok(posOf(m) !== basePos.mallow, `${d.key}=${v}: Mallow's vertices move`)
}
{ setMoglinDials({ ...D, head: 0.7, girth: 1.3, eye: 1.4, muzzle: 3, ink: 2.5, legLen: 1.8, eyeGap: 0.2 })
  ok(MOGLIN_LOOKS.every((id, k) => tris(moglinFigure(id)) === lookTris[k]), 'every look keeps its triangle count at extreme dials') }
setMoglinDials(D)
ok(posOf(plainMoglinFigure(tone)) === basePos.plain && posOf(moglinFigure('mallow')) === basePos.mallow, 'back at the defaults = today\'s body, vertex for vertex')
{ const g = moglinDialGen(), f = plainMoglinFigure(tone)
  ok(!setMoglinDials({ ...D, head: 1.3, armLen: 1.4, earAngle: 0.4 }), 'a joint dial never asks for a rebuild')
  ok(moglinDialGen() === g && plainMoglinFigure(tone) === f, 'joint dials keep the built figure')
  ok(moglinDials().head === 1.3, 'the live set holds the joint dial')
  setMoglinDials(D) }

// ── joint dials: the rig ───────────────────────────────────────────────────────────────────────────────────────────────────
ok(legLift(D) === 0 && earTurn(D, -1, 0) === 0.78 && earTurn(D, 1, 0) === -0.78, 'today\'s body: no lift, the ears at 0.78')
ok(Math.abs(earTurn(D, -1, 0.5) - (0.78 + 0.3)) < 1e-12 && Math.abs(earTurn(D, 1, 0.5) + (0.78 + 0.3)) < 1e-12, 'the droop as before (0.6 a unit)')
ok(earTurn({ ...D, earAngle: 0.3 }, -1, 0) > earTurn(D, -1, 0) && earTurn({ ...D, earAngle: 0.3 }, 1, 0) < earTurn(D, 1, 0), 'ear spread turns both ears out')
ok(Math.abs(NECK_Y + CROWN_REACH - 0.9092) < 1e-9 && Math.abs(moglinHeight(D) - 0.9092) < 1e-9, 'height at today\'s body = 0.9092 (as before)')
ok(moglinHeight({ ...D, head: 1.2 }) > moglinHeight(D) && moglinHeight({ ...D, legLen: 0.8 }) < moglinHeight(D), 'height follows head + legs')
// the feet stay on the ground: the real leg geometry, scaled at its hip under a lifted body, never leaves its rest sole height
{ const f = plainMoglinFigure(tone), leg = f.joints.legL; leg.toon.computeBoundingBox()
  const reach = -leg.toon.boundingBox!.min.y
  ok(Math.abs(reach - LEG_REACH) < 1e-3, `LEG_REACH ${LEG_REACH} is the leg's sole (${reach.toFixed(4)})`)
  const sole = (d: MoglinDials) => {
    const body = new THREE.Group(), j = new THREE.Group(), m = new THREE.Mesh(leg.toon)
    body.position.y = legLift(d); j.position.set(...leg.at); j.scale.set(d.legW, d.legLen, d.legW); body.add(j); j.add(m); body.updateMatrixWorld(true)
    return new THREE.Box3().setFromObject(m).min.y }
  const rest = sole(D)
  for (const L of [0.6, 0.85, 1.3, 1.8]) ok(Math.abs(sole({ ...D, legLen: L, legW: 1.4 }) - rest) < 2e-3, `legLen ${L}: the sole stays at ${rest.toFixed(4)} (${sole({ ...D, legLen: L }).toFixed(4)})`) }

// ── wiring: the model applies the joint dials; the route; the stale pair is gone ───────────────────────────────────────────
const src = (p: string) => readFileSync(p, 'utf8')
const model = src('src/app/shimmer/open/shared/moglin-model.tsx'), fig = src('src/app/shimmer/open/shared/moglin-figure.ts')
ok(/position\.y = p\.bob \+ legLift\(D\)/.test(model) && /o\.head\.scale\.setScalar\(D\.head\)/.test(model) && /earTurn\(D, -1/.test(model) && /scale\.set\(D\.armW, D\.armLen, D\.armW\)/.test(model) && /scale\.set\(D\.legW, D\.legLen, D\.legW\)/.test(model), 'MoglinModel applies every joint dial')
ok(/MOGLIN_HEIGHT = moglinHeight\(moglinDials\(\)\)/.test(model), 'MOGLIN_HEIGHT is the saved dials\' height')
ok(/dz = moglinDials\(\)/.test(fig) && /0\.06 \* dz\.muzzle/.test(fig) && /inkT = \(\) => npcInkT\(dz\)/.test(fig) && /npcInkT = \(d: MoglinDials = current\) => 0\.0075 \* d\.ink/.test(src('src/app/shimmer/open/shared/moglin-dials.ts')) && /L\.wide \* dz\.girth/.test(fig), 'the figure bakes the shape dials')
const route = 'src/app/shimmer/save-moglin-dials/route.ts'
ok(existsSync(route) && /isOwner\(req\)\) return err\('Owner only', 403\)/.test(src(route)) && /sameOriginPost\(req\)/.test(src(route)) && (src(route).match(/isOwner\(req\)\)/g) ?? []).length === 2, 'the save route: owner-gated GET + POST, same-origin POST')
ok(/^data\s+src\/app\/shimmer\/save-moglin-dials\/route\.ts\s+src\/app\/shimmer\/open\/shared\/moglin-dials\.json\s*$/m.test(src('tools/dev-written.txt')), 'the JSON is listed in tools/dev-written.txt')
const bench = src('src/app/shimmer/dev/moglins/page.tsx'), look = src('src/app/shimmer/open/shared/moglin-look-model.tsx')
for (const [name, s] of [['moglin-model.tsx', model], ['dev/moglins bench', bench], ['moglin-look-model.tsx', look]] as const) {
  const code = s.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*\*)/.test(l)).join('\n')
  ok(!/plush|chibi/i.test(code), `${name}: no plush / chibi left in the code`) }
ok(!/\bBUILD\b|MOGLIN_BUILD|MoglinBuild|_TAU/.test(model), 'the build table and its exports are gone')
for (const p of ['src/app/shimmer/open/ather/network-scene.tsx', 'src/app/shimmer/open/ather/page.tsx', 'src/app/shimmer/open/ather/workshop.tsx', 'src/app/shimmer/open/ather/lingston-hall.tsx', 'src/app/shimmer/open/ather/moglins-idle-view.tsx'])
  ok(!/<MoglinModel[^>]*\bbuild=/.test(src(p)) && !/MOGLIN_HEIGHT\.\w/.test(src(p)), `${p.split('/').pop()}: no build prop, one height`)
ok(/setMoglinDials/.test(bench) && /save-moglin-dials/.test(bench) && /MoglinLookModel/.test(bench) && /data-dial=/.test(bench), 'the bench: every look, live dials, save')

console.log(`moglin-dials: ${n - bad}/${n} ok`)
if (bad) process.exit(1)
