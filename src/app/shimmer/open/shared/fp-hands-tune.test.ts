// M562 s2 (Alex 12-11 eve): the rinnstick's own sliders + one open/close per finger, both in the ONE hands tune JSON.
// Run: npx tsx src/app/shimmer/open/shared/fp-hands-tune.test.ts
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { FP, FP_DEFAULTS, FP_TUNE_KEY, ROD_LEGACY_KEY, loadFpTune, setFpTune, resetFpTune } from './fp-hands-pose'
import { HAND_POSES, curledPose, curlsZero, bakeHand, bakeHandPose, fpFrame, tipOf } from './hand-model'

const store = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) }, removeItem: (k: string) => { store.delete(k) },
  clear: () => store.clear(), key: () => null, length: 0,
}
let fails = 0
const check = (name: string, ok: boolean, detail = '') => { if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', name, detail) }
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) <= e

// 1. the shipped tune is untouched: every key of Alex's 12-11 JSON still holds its value
const tune = JSON.parse(readFileSync('docs/handoff/hands-tune-2026-12-11.json', 'utf8')) as Record<string, number>
const drift = Object.entries(tune).filter(([k, v]) => !near((FP_DEFAULTS as unknown as Record<string, number>)[k], v, 1e-4)).map(([k]) => k)
check('FP_DEFAULTS still = Alex 12-11 tune (all 28 keys)', Object.keys(tune).length === 28 && drift.length === 0, drift.join(','))
// 2. the new keys default to today's look: the 11-22 grip, fingers as modelled
// M562 s4: the rod = Alex's 12-12 tune (was the 11-22 grip, s2); his finger curls are the GRIP set ("only when gripping")
const t12 = JSON.parse(readFileSync('docs/handoff/hands-tune-2026-12-12.json', 'utf8')) as Record<string, number>
const D = FP_DEFAULTS as unknown as Record<string, number>
const drift12 = Object.entries(t12).filter(([k, v]) => !k.startsWith('CURL_') && !near(D[k], v, 1e-9)).map(([k]) => k)
check('FP_DEFAULTS = Alex 12-12 tune (every key but the curls)', drift12.length === 0 && Object.keys(t12).length === 39, drift12.join(','))
check('rod defaults = his 12-12 grip', near(D.ROD_X, 0.066) && near(D.ROD_LEN, 0.64) && near(D.ROD_ROLL, 1.13840734641021))
check('his curls are the GRIP set', ['INDEX', 'MIDDLE', 'FLIPPER', 'THUMB'].every(k => D[`GRIP_CURL_${k}`] === t12[`CURL_${k}`]), ['INDEX', 'MIDDLE', 'FLIPPER', 'THUMB'].map(k => D[`GRIP_CURL_${k}`]).join(','))
check('curl defaults = 0 (the open, modelled hand off the rod)', FP_DEFAULTS.CURL_INDEX === 0 && FP_DEFAULTS.CURL_MIDDLE === 0 && FP_DEFAULTS.CURL_FLIPPER === 0 && FP_DEFAULTS.CURL_THUMB === 0)
check('REST_YAW (s4 new axis) = 0', FP_DEFAULTS.REST_YAW === 0)

// 3. load: an old tune (no ROD_*) + the old grip key -> the old grip; a tune with ROD_* wins; neither -> defaults
store.clear(); loadFpTune()
check('no tune: defaults', FP.ROD_TILT === FP_DEFAULTS.ROD_TILT && FP.CURL_INDEX === 0 && FP.X === FP_DEFAULTS.X)
store.set(FP_TUNE_KEY, JSON.stringify({ X: 0.3 })); store.set(ROD_LEGACY_KEY, JSON.stringify({ x: 0.05, tilt: 0.9, len: 0.5 })); loadFpTune()
check('old tune + old grip key: the grip reads through', FP.X === 0.3 && FP.ROD_X === 0.05 && FP.ROD_TILT === 0.9 && FP.ROD_LEN === 0.5 && FP.ROD_Y === FP_DEFAULTS.ROD_Y)
store.set(FP_TUNE_KEY, JSON.stringify({ ROD_TILT: -0.4, CURL_THUMB: 0.7 })); loadFpTune()
check('tune with ROD_* wins over the old key', FP.ROD_TILT === -0.4 && FP.ROD_X === 0.05 && FP.CURL_THUMB === 0.7)
// 4. save: the rod + the curls land in the ONE tune JSON (Copy values / reload)
store.clear(); loadFpTune(); setFpTune({ ROD_Z: 0.11, CURL_INDEX: 1 })
const saved = JSON.parse(store.get(FP_TUNE_KEY)!)
check('save writes ROD_* + CURL_* into open:hands-tune.v1', saved.ROD_Z === 0.11 && saved.CURL_INDEX === 1 && saved.ROD_TILT === FP_DEFAULTS.ROD_TILT && saved.X === FP_DEFAULTS.X)
loadFpTune(); check('reload keeps them', FP.ROD_Z === 0.11 && FP.CURL_INDEX === 1)
store.set(ROD_LEGACY_KEY, '{}'); resetFpTune()
check('reset: defaults, both keys gone', FP.ROD_Z === FP_DEFAULTS.ROD_Z && FP.CURL_INDEX === 0 && !store.has(FP_TUNE_KEY) && !store.has(ROD_LEGACY_KEY))

// 5. the curls: 0 = rest exactly; +1 = the grip's angles; -1 = open flat; the index tip moves toward the palm (-Y) when closed
const zero = { index: 0, middle: 0, flipper: 0, thumb: 0 }
check('curls 0 = the rest pose, exactly', JSON.stringify(curledPose(HAND_POSES.rest, zero)) === JSON.stringify(HAND_POSES.rest) && curlsZero(zero))
const shut = curledPose(HAND_POSES.rest, { index: 1, middle: 1, flipper: 1, thumb: 1 })
check('curls +1 = the grip pose', (['index', 'middle', 'flipper', 'thumb'] as const).every(d => JSON.stringify(shut[d]) === JSON.stringify(HAND_POSES.grip[d])))
const open = curledPose(HAND_POSES.rest, { ...zero, index: -1 })
check('index -1 = flat, spread kept', open.index[0] === 0 && open.index[1] === 0 && open.index[2] === HAND_POSES.rest.index[2] && JSON.stringify(open.middle) === JSON.stringify(HAND_POSES.rest.middle))
const half = curledPose(HAND_POSES.rest, { ...zero, middle: 0.5 })
check('middle 0.5 = half way to the grip', near(half.middle[0], (6 + 95) / 2) && near(half.middle[1], (6 + 100) / 2))
const t0 = tipOf(HAND_POSES.rest, 'index'), t1 = tipOf(curledPose(HAND_POSES.rest, { ...zero, index: 0.8 }), 'index'), tm = tipOf(curledPose(HAND_POSES.rest, { ...zero, index: -1 }), 'index')
check('closing the index brings its tip toward the palm', t1.y < t0.y - 0.1 && t1.z < t0.z, `y ${t0.y.toFixed(2)} -> ${t1.y.toFixed(2)}`)
check('opening it lifts the tip off the palm side', tm.y > t0.y, `y ${t0.y.toFixed(2)} -> ${tm.y.toFixed(2)}`)
check('only the slid finger moves', tipOf(curledPose(HAND_POSES.rest, { ...zero, index: 1 }), 'middle').distanceTo(tipOf(HAND_POSES.rest, 'middle')) < 1e-9)
// 6. the bake: zero curls bake the same hand as today's cached rest; a curl changes the glove
const f = fpFrame(1, 0.075), a = bakeHand('rest', f, 'test-r'), b = bakeHandPose(curledPose(HAND_POSES.rest, zero), f), c = bakeHandPose(shut, f)
const pos = (g: THREE.BufferGeometry) => Array.from(g.attributes.position.array as Float32Array)
const same = (x: number[], y: number[]) => x.length === y.length && x.every((v, i) => near(v, y[i], 1e-6))
check('zero-curl bake = the rest bake', same(pos(a.glove), pos(b.glove)) && a.tris === b.tris)
check('a closed bake moves the glove, not the cuff', !same(pos(a.glove), pos(c.glove)) && same(pos(a.cuff), pos(c.cuff)))

console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
