// M266: the Twins' per-gun placement (twins-place.ts). Run: npx tsx src/app/shimmer/open/shared/twins-place.test.ts
import * as THREE from 'three'
import { TWIN_DIALS, TWIN_ZERO, twinsAt, twinsAimBlend, TWINS_PLACE_KEY, TWINS_PLACE_BAKED, RIGHT_PARTS, cleanTwinsPlace, loadTwinsPlace, saveTwinsPlace, placeTwins, twinCentres, twinMuzzles, twinPivots, xfPoint, isPlaceZero, type TwinsPlace } from './twins-place'
import { builtModel, bakedBuild } from './gun-build'
import { TWINS } from './gun-kit-twins'
import { readFileSync } from 'node:fs'
import { partGeometry } from './gun-kit-geo'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, l: string) => { if (c) pass++; else fails.push(l) }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e

// the dials: both twins, x / y / z + yaw / pitch / roll, zero inside every range
ok(TWIN_DIALS.map(d => d.k).join() === 'x,y,z,yaw,pitch,roll', 'six dials a twin: x y z yaw pitch roll')
for (const d of TWIN_DIALS) ok(d.min < 0 && d.max > 0 && d.step > 0, `${d.k}: zero sits inside its range`)
// M266 bake (meaning MOVED: baked was zero until Alex tuned): baked = his TWINS_PLACE (alex-twins-values.json, read from the file), word for word
const AX = JSON.parse(readFileSync(new URL('../../../../../docs/looks/m266-2026-11-28/alex-twins-values.json', import.meta.url), 'utf8')) as { TWINS_PLACE: TwinsPlace }
const BAKED = JSON.stringify(TWINS_PLACE_BAKED), isBaked = (p: unknown) => JSON.stringify(p) === BAKED
const ZERO: TwinsPlace = { left: { ...TWIN_ZERO }, right: { ...TWIN_ZERO }, aim: { left: { ...TWIN_ZERO }, right: { ...TWIN_ZERO } } }
for (const s of ['left', 'right'] as const) for (const d of TWIN_DIALS) {
  ok(TWINS_PLACE_BAKED[s][d.k] === AX.TWINS_PLACE[s][d.k], `baked ${s}.${d.k} ${TWINS_PLACE_BAKED[s][d.k]} = Alex's ${AX.TWINS_PLACE[s][d.k]}`)
  ok(TWINS_PLACE_BAKED.aim[s][d.k] === AX.TWINS_PLACE.aim[s][d.k], `baked aim.${s}.${d.k} ${TWINS_PLACE_BAKED.aim[s][d.k]} = Alex's ${AX.TWINS_PLACE.aim[s][d.k]}`) }
ok(isBaked(cleanTwinsPlace(AX.TWINS_PLACE)) && !isPlaceZero(TWINS_PLACE_BAKED) && !isPlaceZero(TWINS_PLACE_BAKED.aim), 'baked placement = Alex\'s (inside every dial range: cleaning it changes nothing)')

// cleaning: junk -> baked; out of range -> clamped; a missing side or dial -> baked
const c0 = cleanTwinsPlace('nonsense')
ok(isBaked(c0) && Object.keys(c0).join() === 'left,right,aim' && Object.keys(c0.aim).join() === 'left,right', 'junk cleans to both twins baked, aim too (M268: + aim)')
const c1 = cleanTwinsPlace({ left: { x: 9, yaw: 'a' }, right: { roll: -99, z: 0.05 } })
ok(c1.left.x === 0.6 && c1.left.yaw === TWINS_PLACE_BAKED.left.yaw && c1.right.roll === -3.1 && c1.right.z === 0.05 && c1.right.x === TWINS_PLACE_BAKED.right.x, 'clamped and filled (a missing dial = baked)')

// save / load round trip through a DEVICE key, and reset removes it
const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: k => void mem.delete(k), clear: () => mem.clear(), key: () => null, length: 0 }
ok(TWINS_PLACE_KEY === 'open:twins-place.v1', 'the key')
ok(isBaked(loadTwinsPlace()), 'nothing saved = baked')
const want: TwinsPlace = { left: { ...TWIN_ZERO, x: -0.04, yaw: 0.2 }, right: { ...TWIN_ZERO, x: 0.03, roll: -0.3, y: 0.01 }, aim: { left: { ...TWIN_ZERO, x: 0.12, pitch: -0.2 }, right: { ...TWIN_ZERO, y: 0.03, z: -0.05 } } }
const back = saveTwinsPlace(want)
ok(JSON.stringify(back) === JSON.stringify(want), 'save returns what was saved')
ok(JSON.stringify(loadTwinsPlace()) === JSON.stringify(want), 'load reads it back, both twins')
ok(JSON.parse(mem.get(TWINS_PLACE_KEY)!).left.x === -0.04, 'stored as {left, right} under the key')
saveTwinsPlace(null)
ok(!mem.has(TWINS_PLACE_KEY) && isBaked(loadTwinsPlace()), 'reset removes the key (back to baked)')
mem.set(TWINS_PLACE_KEY, '{broken'); ok(isBaked(loadTwinsPlace()), 'a broken save loads as baked')

// the Copy values shape: TWINS_PLACE = { left: {x,y,z,yaw,pitch,roll}, right: {...} }, numbers only, a paste cleans to itself
const copy = JSON.parse(JSON.stringify({ gun: 'twins', TWINS_PLACE: want }))
ok(Object.keys(copy.TWINS_PLACE).join() === 'left,right,aim', 'Copy carries both twins + their aim (M268)')
ok(Object.keys(copy.TWINS_PLACE.aim).join() === 'left,right' && copy.TWINS_PLACE.aim.left.x === 0.12 && copy.TWINS_PLACE.aim.right.z === -0.05, 'Copy: TWINS_PLACE.aim = {left, right} with the aim numbers')
for (const s of ['left', 'right'] as const) ok(Object.keys(copy.TWINS_PLACE.aim[s]).join() === 'x,y,z,yaw,pitch,roll', `Copy: the ${s} twin's six aim numbers`)
for (const s of ['left', 'right'] as const) ok(Object.keys(copy.TWINS_PLACE[s]).join() === 'x,y,z,yaw,pitch,roll' && Object.values(copy.TWINS_PLACE[s]).every(v => typeof v === 'number'), `Copy: the ${s} twin's six numbers`)
ok(JSON.stringify(cleanTwinsPlace(copy.TWINS_PLACE)) === JSON.stringify(want), 'a pasted Copy cleans to the same placement')

// M268 aim: saved, reloaded, and a v1 save from before M268 (no aim) loads with aim = zero and its hip placement intact
mem.delete(TWINS_PLACE_KEY)
saveTwinsPlace(want)
ok(JSON.parse(mem.get(TWINS_PLACE_KEY)!).aim.left.x === 0.12 && loadTwinsPlace().aim.right.z === -0.05 && loadTwinsPlace().aim.left.pitch === -0.2, 'aim saved under the same key and loads back')
mem.set(TWINS_PLACE_KEY, JSON.stringify({ left: { ...TWIN_ZERO, x: -0.1 }, right: { ...TWIN_ZERO, roll: 0.4 } }))
const old = loadTwinsPlace()
ok(old.left.x === -0.1 && old.right.roll === 0.4 && JSON.stringify(old.aim) === JSON.stringify(TWINS_PLACE_BAKED.aim), 'an old v1 save (no aim) keeps its placement, aim = baked')
ok(cleanTwinsPlace({ aim: { left: { x: 5 }, right: 'junk' } }).aim.left.x === 0.6 && JSON.stringify(cleanTwinsPlace({ aim: { right: 'junk' } }).aim.right) === JSON.stringify(TWINS_PLACE_BAKED.aim.right), 'aim dials clamp like the hip dials; junk = baked')
saveTwinsPlace(null)
// twinsAt: hip at 0, hip + aim at 1, halfway between; all-zero aim = the hip placement at every blend (today's aim)
const h0 = twinsAt(want, 0), h1 = twinsAt(want, 1), hh = twinsAt(want, 0.5)
ok(JSON.stringify(h0) === JSON.stringify({ left: want.left, right: want.right }), 'blend 0 = the hip placement')
ok(near(h1.left.x, -0.04 + 0.12) && near(h1.left.pitch, -0.2) && near(h1.right.z, -0.05) && near(h1.right.y, 0.04) && near(h1.left.yaw, 0.2), 'blend 1 = hip + aim, per twin')
ok(near(hh.left.x, -0.04 + 0.06) && near(hh.right.z, -0.025), 'halfway = half the aim')
ok(near(twinsAt(want, 3).left.x, h1.left.x) && near(twinsAt(want, -1).left.x, h0.left.x), 'blend clamps to 0..1')
const noAim = { ...want, aim: { left: { ...TWIN_ZERO }, right: { ...TWIN_ZERO } } }
ok([0, 0.3, 1].every(e => JSON.stringify(twinsAt(noAim, e)) === JSON.stringify({ left: want.left, right: want.right })), 'all-zero aim = today\'s aim (hip placement in the sights)')
// the bench's blend: the rig's smoothstep in 1/20 steps, 0 and 1 exact
ok(twinsAimBlend(0) === 0 && twinsAimBlend(1) === 1 && twinsAimBlend(0.5) === 0.5 && twinsAimBlend(-2) === 0 && twinsAimBlend(9) === 1, 'aim blend ends at 0 and 1')
ok(twinsAimBlend(0.2) === Math.round(0.2 * 0.2 * (3 - 0.4) * 20) / 20 && twinsAimBlend(0.2) < 0.2, 'aim blend eases like the rig (smoothstep), in 1/20 steps')

// placing: zero = the very model; the right gun's parts come first in the built Twins
const m = builtModel('twins', null, bakedBuild('twins'))
ok(RIGHT_PARTS === TWINS.right.parts.length && m.parts.length === TWINS.right.parts.length + TWINS.left.parts.length, 'built Twins = right parts then left parts')
ok(placeTwins(m, twinsAt(ZERO, 1)) === m && placeTwins(m, twinsAt(cleanTwinsPlace(null), 1)) !== m, 'zero placement = the very model (no visual change); the baked one moves it')
const base = twinCentres(m)
ok(base.left[0] < base.right[0] - TWINS.gap / 2, `before: the left gun sits left of the right (${base.left[0]} vs ${base.right[0]})`)

// a LEFT dial moves only the left gun (and the left glove anchor); a RIGHT dial only the right gun (and the grip)
const L = placeTwins(m, { left: { ...TWIN_ZERO, x: -0.05, y: 0.02 }, right: { ...TWIN_ZERO } })
const cl = twinCentres(L)
ok(near(cl.left[0], base.left[0] - 0.05, 1e-3) && near(cl.left[1], base.left[1] + 0.02, 1e-3), 'left x/y moves the left gun')
ok(JSON.stringify(cl.right) === JSON.stringify(base.right), 'left dials leave the right gun')
ok(L.parts.slice(0, RIGHT_PARTS).every((p, i) => p === m.parts[i]), 'right parts untouched (same objects)')
ok(L.grip.every((v, i) => v === m.grip[i]) && near(L.fore[0], m.fore[0] - 0.05), 'grip stays, the left glove anchor follows the left gun')
const R = placeTwins(m, { left: { ...TWIN_ZERO }, right: { ...TWIN_ZERO, z: 0.03, yaw: 0.3 } })
const cr = twinCentres(R)
ok(JSON.stringify(cr.left) === JSON.stringify(base.left), 'right dials leave the left gun')
ok(!near(cr.right[2], base.right[2], 1e-3) && near(R.grip[2], m.grip[2] + 0.03), 'right z/yaw moves the right gun, and the grip with it')
// a turn about the twin's own grip: the grip point itself does not move under a pure turn
const piv = twinPivots(m)
ok(xfPoint(piv.left, { pivot: piv.left, offset: [0, 0, 0], yaw: 0.7, pitch: -0.4, roll: 1.1 }).every((v, i) => near(v, piv.left[i])), 'a turn pivots on the gun\'s grip')

// xfPoint = what three draws (partGeometry applies roll z, pitch x, yaw y about the pivot, then the offset)
const part = { ...m.parts[0], o: [0.01, 0.02, -0.03] as [number, number, number], s: [0.01, 0.01, 0.01] as [number, number, number], c: 'iron' as const, shape: 'box' as const }
const xf = { pivot: [0.02, -0.05, 0.08] as [number, number, number], offset: [0.03, -0.01, 0.02] as [number, number, number], yaw: 0.6, pitch: -0.35, roll: 1.2 }
const g = partGeometry({ ...part, xf }); g.computeBoundingBox(); const ctr = g.boundingBox!.getCenter(new THREE.Vector3())
const pt = xfPoint(part.o, xf)
ok(near(ctr.x, pt[0], 1e-4) && near(ctr.y, pt[1], 1e-4) && near(ctr.z, pt[2], 1e-4), `the drawn part sits where xfPoint says (${ctr.toArray().map(v => v.toFixed(4))} vs ${pt.map(v => v.toFixed(4))})`)
const g0 = partGeometry(part); g0.computeBoundingBox(); const c00 = g0.boundingBox!.getCenter(new THREE.Vector3())
ok(near(c00.x, 0.01) && near(c00.y, 0.02) && near(c00.z, -0.03), 'no xf = drawn as before')

// M268: in the sights each twin goes to ITS aim spot (left aim moves only the left gun), and back at the hip
const A = placeTwins(m, twinsAt({ left: { ...TWIN_ZERO }, right: { ...TWIN_ZERO }, aim: { left: { ...TWIN_ZERO, x: 0.1 }, right: { ...TWIN_ZERO } } }, 1))
ok(near(twinCentres(A).left[0], base.left[0] + 0.1, 1e-3) && JSON.stringify(twinCentres(A).right) === JSON.stringify(base.right), 'aim: the left aim dial moves only the left gun in the sights')
ok(placeTwins(m, twinsAt({ left: { ...TWIN_ZERO }, right: { ...TWIN_ZERO }, aim: { left: { ...TWIN_ZERO, x: 0.1 }, right: { ...TWIN_ZERO } } }, 0)) === m, 'aim: at the hip the aim dials do nothing')

// M269: each gun's muzzle (its flash on its own shot): the left one left of the right one, both at the barrels' front, and a dial
// that moves ONE gun moves only that gun's muzzle
{ const mz = twinMuzzles(m), zs = m.parts.map(q => q.o[2] - q.s[2] / 2)
  ok(mz.left[0] < mz.right[0] - 0.05 && Math.abs(mz.left[2] - Math.min(...zs)) < 0.03 && Math.abs(mz.left[2] - mz.right[2]) < 1e-6, `muzzles: left x ${mz.left[0].toFixed(3)} < right x ${mz.right[0].toFixed(3)}, at the front (z ${mz.left[2].toFixed(3)})`)
  const moved = twinMuzzles(placeTwins(m, { left: { ...TWIN_ZERO, x: -0.1 }, right: { ...TWIN_ZERO } }))
  ok(Math.abs(moved.left[0] - (mz.left[0] - 0.1)) < 1e-6 && JSON.stringify(moved.right) === JSON.stringify(mz.right), 'muzzles: the left gun moved, only its muzzle moved') }

console.log(`twins-place: ${pass} passed, ${fails.length} failed`)
if (fails.length) { for (const f of fails) console.log('  FAIL ' + f); process.exit(1) }
