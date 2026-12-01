// npx tsx scripts/lib/m132-judge.test.mts : the M132 check's judges against made-up traces shaped like the prod readings
import { seatedMoving, steadyMask, median, type JRow } from './m132-judge.mts'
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
// steady: catch-up at 5.6 behind 4.2 is never steady; 4.2 +-10% held 1 s of game time (frames capped at 0.25) is
const catchUp = Array.from({ length: 20 }, (_, i) => row(i * 200, i, 'run', 5.6)), m1 = steadyMask(catchUp, 4.2)
ok(m1.every(x => !x), 'catch-up at 5.6 m/s behind 4.2 is never steady')
const held = Array.from({ length: 10 }, (_, i) => row(i * 200, i, 'run', 4.0 + (i % 2) * 0.4)), m2 = steadyMask(held, 4.2)
ok(!m2[4] && m2[5] && m2[9], `steady from 1.0 s in band on (${m2.map(x => +x).join('')})`)
const slow = Array.from({ length: 10 }, (_, i) => row(i * 1000, i, 'run', 4.2)), m3 = steadyMask(slow, 4.2)
ok(!m3[3] && m3[4], `at 1 fps a frame counts 0.25 s game (the trot cap): steady from the 5th frame (${m3.map(x => +x).join('')})`)
const broken = [...held.slice(0, 7), row(1400, 7, 'run', 3.0), ...held.slice(0, 2).map((r, i) => ({ ...r, t: 1600 + i * 200 }))], m4 = steadyMask(broken, 4.2)
ok(m4[6] && !m4[7] && !m4[8] && !m4[9], 'one frame out of band starts the hold again')
ok(median([1.607, 1.38, 1.39, 1.385]) === 1.3875 && median([3, 1, 2]) === 2, 'median')
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
