// M278 (Alex 11-29): the lost zone's black light is a ONE-SHOT beam: it erupts as the zone falls (or at the keeper's first look
// back within a game day), fades over BEAM.fadeS, and never draws again for that zone (the play is stamped in its Lost record).
// Run: npx tsx src/app/shimmer/open/ather/black-light.test.ts
import { BEAM, BEAM_MS, PILLAR_MS, beamAt, pickPillar } from './black-light'
import { parseMap } from './spread-map'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── the beam's curve ──
ok(beamAt(0).rise < 0.01 && beamAt(0).fade === 1, 'erupts from nothing at full strength')
ok(beamAt(BEAM.riseS).rise === 1 && beamAt(BEAM.riseS).fade === 1, 'at full height after the rise')
ok(beamAt(BEAM.riseS + BEAM.holdS).fade === 1, 'holds through the hold')
const mid = beamAt(BEAM.riseS + BEAM.holdS + BEAM.fadeS / 2).fade
ok(mid > 0.3 && mid < 0.7, `half faded half way through the fade (${mid.toFixed(2)})`)
ok(beamAt(BEAM.riseS + BEAM.holdS + BEAM.fadeS).fade === 0, 'gone at the end of the fade')
ok(beamAt(BEAM_MS / 1000 + 60).fade === 0, 'and stays gone')
let mono = true
for (let t = BEAM.riseS + BEAM.holdS; t < BEAM_MS / 1000; t += 0.05) if (beamAt(t + 0.05).fade > beamAt(t).fade) mono = false
ok(mono, 'the fade never comes back up')
ok(BEAM.fadeS >= 3 && BEAM.fadeS <= 6 && BEAM_MS <= 10000, `a few seconds, not a game day (fade ${BEAM.fadeS} s, all ${BEAM_MS} ms)`)

// ── which zone's beam ──
const at = (id: string) => (id === 'gone' ? null : { x: id.length, z: 0 })
const T = 1_000_000_000
ok(pickPillar({}, at, T) === null, 'no lost zone: no beam')
ok(pickPillar({ a: { at: T - 1000 } }, at, T)?.id === 'a' && pickPillar({ a: { at: T - 1000 } }, at, T)?.beam === null, 'a fresh fall, unplayed: its beam erupts (start null = now)')
ok(pickPillar({ a: { at: T - PILLAR_MS - 1 } }, at, T) === null, 'a fall older than a game day: never a beam, only the void')
ok(pickPillar({ a: { at: T - 5000, beam: T - 2000 } }, at, T)?.beam === T - 2000, 'mid-fade (a reload): it carries on from its stamp')
ok(pickPillar({ a: { at: T - 20000, beam: T - BEAM_MS } }, at, T) === null, '★ played and faded: never drawn again')
ok(pickPillar({ a: { at: T - 9000, beam: T - 60000 }, b: { at: T - 1000 } }, at, T)?.id === 'b', 'a second fall still gets its own beam')
ok(pickPillar({ a: { at: T - 9000 }, b: { at: T - 1000 } }, at, T)?.id === 'b', 'two unplayed: the newest fall')
ok(pickPillar({ gone: { at: T - 1000 } }, at, T) === null, 'a zone off the node list: none')

// ── the stamp survives the save ──
const m = parseMap({ v: 1, seen: {}, first: false, grey: {}, lost: { a: { at: 5, season: 2, beam: 9 }, b: { at: 6, season: 2 }, c: { at: 7, season: 2, beam: 'x' } } })
ok(m.lost?.a.beam === 9, 'parseMap keeps the beam stamp')
ok(!!m.lost?.b && !('beam' in m.lost.b), 'an unplayed zone has no stamp')
ok(!!m.lost?.c && !('beam' in m.lost.c) && m.lost.c.at === 7, 'a junk stamp is dropped, the loss kept')

console.log(fails.length ? `FAIL ${fails.length}/${pass + fails.length}\n  ${fails.join('\n  ')}` : `black-light: ${pass} PASS`)
process.exit(fails.length ? 1 : 0)
