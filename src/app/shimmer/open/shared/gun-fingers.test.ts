/** BETA M567 s1: the gun tuner's per-finger moves (gun-fingers.ts). npx tsx src/app/shimmer/open/shared/gun-fingers.test.ts */
import { HAND_POSES, tipOf, DIGITS, type Digit } from './hand-model'
import { FINGER_KEYS, fingersOf, fingeredPose, curlKey, swingKey, backKey } from './gun-fingers'
import { GUN_DEFAULTS } from './fp-gun'

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.error('FAIL', m) } }
const zero = Object.fromEntries(FINGER_KEYS.map(k => [k, 0]))
const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9)

ok(FINGER_KEYS.length === 18 && new Set(FINGER_KEYS).size === 18, '18 distinct finger keys')
ok(FINGER_KEYS.every(k => (GUN_DEFAULTS as unknown as Record<string, number>)[k] === 0), 'every finger key defaults to 0 in the gun tune')
for (const base of ['grip', 'cradle'] as const) {
  ok(fingeredPose(HAND_POSES[base], fingersOf(zero, 'MR')) === HAND_POSES[base], `${base}: all zero = the base pose itself (today's grip)`)
  ok(fingeredPose(HAND_POSES[base], fingersOf({ ...GUN_DEFAULTS } as unknown as Record<string, number>, 'ML')) === HAND_POSES[base], `${base}: the shipped defaults = the base pose`)
}
// each slider moves its own digit only
const g = HAND_POSES.grip
for (const d of DIGITS) for (const kind of ['curl', 'swing'] as const) for (const v of [-0.5, 0.5]) {
  const k = kind === 'curl' ? curlKey('MR', d) : swingKey('MR', d)
  const p = fingeredPose(g, fingersOf({ ...zero, [k]: v }, 'MR'))
  const moved = DIGITS.filter((e: Digit) => !same(p[e], g[e]))
  // +curl on a digit already at the fist moves nothing; every other move must move exactly that digit
  ok(moved.length === 1 && moved[0] === d, `MR ${kind} ${d} ${v}: only ${d} moves (moved: ${moved.join(',') || 'none'})`)
  ok(!same(fingeredPose(g, fingersOf({ ...zero, [k]: v }, 'ML')).thumb, [999]) && same(fingeredPose(g, fingersOf({ ...zero, [k]: v }, 'ML'))[d], g[d]), `the ML side ignores MR's ${k}`)
}
// curl direction: + closes (the root bends further), - opens
ok(fingeredPose(g, fingersOf({ ...zero, MR_CURL_INDEX: 1 }, 'MR')).index[0] > g.index[0], '+1 index curl closes the trigger finger')
ok(fingeredPose(g, fingersOf({ ...zero, MR_CURL_INDEX: -1 }, 'MR')).index[0] === 0, '-1 index curl opens it flat')
// the thumb's back: the tip goes toward the wrist (-Z) and off the index
const gap = (p: typeof g) => tipOf(p, 'thumb').distanceTo(tipOf(p, 'index'))
const back = fingeredPose(g, fingersOf({ ...zero, [backKey('MR')]: 0.3 }, 'MR'))
ok(tipOf(back, 'thumb').z < tipOf(g, 'thumb').z - 0.05, `thumb back: the tip goes toward the wrist (z ${tipOf(g, 'thumb').z.toFixed(3)} -> ${tipOf(back, 'thumb').z.toFixed(3)})`)
ok(gap(back) > gap(g) + 0.05, `thumb back: the tip moves off the index (${gap(g).toFixed(3)} -> ${gap(back).toFixed(3)})`)
ok(same(back.index, g.index) && same(back.middle, g.middle) && same(back.flipper, g.flipper), 'thumb back moves the thumb only')
console.log(`gun-fingers: ${pass} pass, ${fail} fail`); if (fail) process.exit(1)
