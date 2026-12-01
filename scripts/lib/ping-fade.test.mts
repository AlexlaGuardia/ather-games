// npx tsx scripts/lib/ping-fade.test.mts : the M347 leg 5 judge (ping-fade.mts)
import { judgeFade, type FadeSample } from './ping-fade.mts'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
// a continuous 200 ms sampler from age 0.1, the ping held while age < 8
const run = (dropAt: number, rev = (_t: number) => 7): FadeSample[] => { const o: FadeSample[] = []; for (let t = 0; t < 12; t += 0.2) { const age = t + 0.1; o.push({ t, n: age < dropAt ? 1 : 0, age: age < dropAt ? age : -1, rev: rev(t) }) } return o }
ok(judgeFade(run(8)).ok, 'a ping that fades at 8 s on a live sampler passes')
ok(!judgeFade(run(2)).ok, 'a ping gone at 2 s on a live sampler fails (an early drop)')
ok(!judgeFade(run(2, t => (t < 1.9 ? 7 : 8))).ok, 'an early clear (rev moved) fails')
// the 12-01 edesk shape: held at 0.5 s, then the page stalls 49 s, then gone
const stall: FadeSample[] = [{ t: 0.26, n: 1, age: 0.11, rev: 7 }, { t: 0.66, n: 1, age: 0.51, rev: 7 }, { t: 49.83, n: 0, age: -1, rev: 7 }, { t: 50.06, n: 0, age: -1, rev: 7 }]
ok(judgeFade(stall).ok, 'a stall across the fade (no rev move) is not a drop')
ok(!judgeFade(stall.map((x, i) => (i >= 2 ? { ...x, rev: 8 } : x))).ok, 'the same stall with a clear inside it (rev moved) fails')
ok(!judgeFade(run(8).map(x => ({ ...x, age: x.n ? x.age + 1 : -1 }))).ok, 'a ping held past its TTL (age > 8) fails')
ok(!judgeFade([{ t: 0, n: 0, age: -1 }]).ok && !judgeFade([{ t: 0, n: 1, age: 0.1 }]).ok, 'never held / never let go fail')
ok(judgeFade(run(8, () => -1)).ok && /no rev probe/.test(judgeFade(run(8, () => -1)).why), 'an old build (no rev probe) is judged by age and says so')
console.log(fails ? `\n${fails} FAIL` : '\nall pass'); process.exit(fails ? 1 : 0)
