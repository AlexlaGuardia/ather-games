// Run: npx tsx src/app/shimmer/open/continent/station-open-m516.test.ts   (BETA M516: open-1 holds until the scene settles)
import { freshOpen, stepOpen, held, calmAfter, SETTLE_S, STEADY_DT, STEADY_N, SETTLE_MAX_S, type OpenState, type OpenInput } from './station-open'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }
const frame = (dt: number, raw = dt): OpenInput => ({ dt: Math.min(dt, 0.25), raw, moved: 0, turn: 0, o: false, home: false })
const run = (s: OpenState, n: number, raw: number) => { for (let k = 0; k < n; k++) s = stepOpen(s, frame(raw)); return s }

// a smooth arrival (60 fps): released once SETTLE_S has passed (the steady run is long done by then)
let s = run(freshOpen(), Math.floor(SETTLE_S * 60) - 2, 1 / 60)
ok(s.step === 'open-1' && held(s), 'smooth: still held just before SETTLE_S')
s = run(s, 4, 1 / 60)
ok(s.step === 'open-1' && !held(s) && s.t > 0, `smooth: open-1 up just after SETTLE_S (hold ${s.hold})`)

// a stuttering load: 0.3 s hitches use up SETTLE_S of capped time, but the scene is not steady: still held
s = run(freshOpen(), 7, 0.3)   // 7 x 0.25 capped = 1.75 s > SETTLE_S; 2.1 s real < SETTLE_MAX_S
ok(held(s) && s.step === 'open-1', `hitches: still held after ${7 * 0.25} s of capped time`)
s = run(s, STEADY_N - 1, 1 / 30)
ok(held(s), `hitches then ${STEADY_N - 1} steady frames: still held`)
s = run(s, 1, 1 / 30)
ok(!held(s), `hitches then ${STEADY_N} steady frames: released`)

// one hitch inside the steady run starts the run over
s = run(freshOpen(), 8, 0.3); s = run(s, STEADY_N - 2, 1 / 30); s = run(s, 1, 0.4); s = run(s, STEADY_N - 1, 1 / 30)
ok(held(s), 'a hitch mid-run resets the steady count')
s = run(s, 1, 1 / 30)
ok(!held(s), '...and a full run after it releases')

// a box that never runs steady (the EliteDesk at 2-4 fps) is not held past SETTLE_MAX_S real seconds
s = run(freshOpen(), Math.floor(SETTLE_MAX_S / 0.4) - 1, 0.4)
ok(held(s), 'slow box: held under the cap')
s = run(s, 2, 0.4)
ok(!held(s) && s.step === 'open-1', 'slow box: released at the cap, open-1 up')

// the line ages normally after the release (the settle is gone, later holds are the old menu beat)
ok(s.settle === undefined, 'the settle is cleared once released')
ok(calmAfter(3, STEADY_DT) === 4 && calmAfter(3, STEADY_DT + 0.01) === 0, 'calmAfter: at most STEADY_DT counts, over resets')

console.log(`station-open-m516: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
