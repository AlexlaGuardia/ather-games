// npx tsx scripts/lib/m132-judge.test.mts : the M132 check's judges against made-up traces shaped like the prod readings
import { seatedMoving, steadyMask, windowSpeeds, median, type JRow } from './m132-judge.mts'
let fails = 0; const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const row = (t: number, x: number, clip: string, v: number, sit = 0, mode = 'follow'): JRow => ({ t, x, z: 0, v, mode, clip, w: { idle: 1 - sit, walk: 0, run: 0, sit, lie: 0 } })
// ee35c1fc's prod red: she steps, then the sit clip comes on while the SMOOTHED speed still carries her last step (0.20), feet still
const sitDown = [row(0, 0, 'walk', 0.9), row(200, 0.18, 'walk', 0.6), row(400, 0.18, 'sit', 0.20, 0.09), row(600, 0.18, 'sit', 0.08, 0.3), row(800, 0.18, 'sit', 0.02, 0.6)]
const a = seatedMoving({ p0: sitDown }); ok(a.judged === 3 && a.bad.length === 0, `sit-DOWN with a decaying smoothed 0.20 m/s and no displacement passes (${a.judged} judged, ${a.bad.length} bad)`)
// the pre-fix bug (play-sitslide's atHer@60 = 1.116 / 0.336 m/s): fully seated and sliding
const slide = [row(0, 0, 'sit', 0.3, 1), row(200, 0.07, 'sit', 0.33, 1), row(400, 0.14, 'sit', 0.34, 1), row(600, 0.36, 'sit', 1.1, 1)]
const b = seatedMoving({ p0: slide }); ok(b.bad.length === 3 && Math.abs(b.bad[2].v - 1.1) < 1e-9, `a seated slide fails on every sliding frame (${b.bad.length} bad, ${b.bad.map(x => x.v.toFixed(2))} m/s)`)
// walking frames are never judged by this leg, however fast
ok(seatedMoving({ p0: [row(0, 0, 'run', 5), row(200, 1, 'run', 5)] }).judged === 0, 'walk / run frames are not judged')
// steady = ground covered over the trailing 1 s of game time (frames capped at 0.25 s) within 10% of the keeper's
const run = (n: number, ms: number, step: (i: number) => number) => { let x = 0; return Array.from({ length: n }, (_, i) => { x += i ? step(i) : 0; return row(i * ms, x, 'run', 0) }) }
ok(steadyMask(run(20, 200, () => 5.6 * 0.2), 4.2).every(x => !x), 'catch-up at 5.6 m/s behind 4.2 is never steady')
const m2 = steadyMask(run(10, 200, () => 4.2 * 0.2), 4.2); ok(!m2[4] && m2[5] && m2[9], `steady from 1.0 s on (${m2.map(x => +x).join('')})`)
// SwiftShader jitter: frames alternate 0.1 / 0.3 m (2.1 / 6.3 m/s each) but she covers 4.2 m/s over the window: steady
const m5 = steadyMask(run(12, 200, i => (i % 2 ? 0.1 : 0.3) * 4.2 / 1), 4.2); ok(m5.slice(6).every(Boolean), `uneven frames, even ground over 1 s: steady (${m5.map(x => +x).join('')})`)
const m3 = steadyMask(run(10, 1000, () => 4.2 * 0.25), 4.2); ok(!m3[3] && m3[4], `at 1 fps a frame counts 0.25 s game (the trot cap): steady from the 5th frame (${m3.map(x => +x).join('')})`)
const brk = run(14, 200, i => (i === 7 ? 0 : 4.2 * 0.2)), m4 = steadyMask(brk, 4.2); ok(m4[6] && !m4[8] && !m4[11] && m4[13], `a stop in the window drops it until 1 s has passed (${m4.map(x => +x).join('')})`)
const off = run(10, 200, () => 4.2 * 0.2); off[3] = { ...off[3], mode: 'trot' }; ok(steadyMask(off, 4.2).slice(0, 9).every(x => !x), 'a non-follow frame in the window is never steady')
ok(Math.abs(median(windowSpeeds(run(20, 200, () => 4.2 * 0.2))) - 4.2) < 1e-9, 'windowSpeeds reads the same speed')
// the judge reads the trot position when the row has it: a root that swings while she turns sat is not a slide
const turn = [row(0, 0, 'sit', 0, 1), { ...row(200, 0.12, 'sit', 0, 1), px: 0, pz: 0 }, { ...row(400, 0.02, 'sit', 0, 1), px: 0, pz: 0 }].map(r => ({ px: 0, pz: 0, ...r }))
ok(seatedMoving({ p0: turn }).bad.length === 0, 'a root swinging round her pivot while the trot stands still is not a slide')
ok(seatedMoving({ p0: slide.map(r => ({ ...r, px: r.x, pz: 0 })) }).bad.length === 3, 'a trot that slides sat still fails')
ok(median([1.607, 1.38, 1.39, 1.385]) === 1.3875 && median([3, 1, 2]) === 2, 'median')
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
