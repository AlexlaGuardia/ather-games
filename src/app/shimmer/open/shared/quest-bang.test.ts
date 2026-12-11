// Run: npx tsx src/app/shimmer/open/shared/quest-bang.test.ts
// BETA M212: the tutorial '!' stands over the CURRENT First Steps target in this zone, one at a time, moves with the step, none after.
import { readFileSync } from 'fs'
import { bangSpot, bangScale, bangAlpha, bangTalkHides, BANG_TALK_R, BANG_MAX_SCALE, BANG_SHOW, BANG_FADE, bangBaseY, setBangClear, bangClears, BANG_Y, BANG_CLEAR_GAP, BANG_DOT_RIM, BANG_BOB } from './quest-bang'
import { firstStepsEntries, type FirstStepsWorld } from '../ather/first-steps'
import { freshTut, legacyTut } from '../ather/glade-tutorial'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

const W: FirstStepsWorld = { greg: { x: 10, z: 20 }, gate: { x: -30, z: 5 }, stone: { x: 1, z: 2 }, bigone: { x: 50, z: 60 },
  stops: new Proxy({}, { get: () => ({ x: 7, z: 7 }) }) as FirstStepsWorld['stops'] }
const t0 = freshTut()
const e0 = firstStepsEntries(t0, W)
ok(e0.length === 1, 'a fresh keeper has the First Steps line')
ok(JSON.stringify(bangSpot(e0, 'glade')) === JSON.stringify({ x: 10, z: 20 }), 'step 1: the "!" is over Greg in the Glade')
ok(JSON.stringify(bangSpot(e0, 'wilds')) === JSON.stringify({ x: 1, z: 2 }), 'in the Wilds it is over the way back (the stone)')
ok(bangSpot(e0, 'continent') === null, 'no target in a zone the step does not reach: none')
// it MOVES on step complete: Greg heard -> the tour's first stop
const t1 = { ...t0, greg: { ...t0.greg, wilds: true } }
const s1 = bangSpot(firstStepsEntries(t1, W), 'glade')
ok(s1 !== null && JSON.stringify(s1) !== JSON.stringify({ x: 10, z: 20 }), `step 2: the "!" left Greg (now ${JSON.stringify(s1)})`)
// never two at once: one spot per zone, whatever the line points at
ok(!Array.isArray(bangSpot(e0, 'glade')), 'one spot, not a list')
// none after the tutorial (a veteran / done keeper has no First Steps line), and a struck line wears none
ok(bangSpot(firstStepsEntries(legacyTut(), W), 'glade') === null, 'a veteran: none')
ok(bangSpot(e0.map(e => ({ ...e, struck: true })), 'glade') === null, 'a struck line: none')
ok(bangSpot([{ id: 'errand', title: 'x', note: '', where: { zone: 'glade', x: 1, z: 1 }, hand: 'keeper' }], 'glade') === null, 'another quest never wears it')
// size reads far off, bounded both sides
ok(bangScale(0) === 1 && bangScale(10) === 1, 'near: scale 1')
ok(bangScale(28) > 1.9 && bangScale(28) < 2.1, 'mid: grows with distance')
ok(bangScale(1e4) === BANG_MAX_SCALE, 'far: capped')
// M350 s3 (Alex 12-01 21:57): the '!' shows only within 50 m of the keeper, fading in at the edge; from further off only the compass points
ok(BANG_MAX_SCALE === 3, `s2's far-grow undone: cap 3 (${BANG_MAX_SCALE})`)
ok(bangAlpha(224) === 0 && bangAlpha(60) === 0 && bangAlpha(50) === 0, "far (the next garden, ~224 m; 60 m; 50 m): hidden")
ok(bangAlpha(0) === 1 && bangAlpha(30) === 1 && bangAlpha(42) === 1, 'within 42 m: full')
ok(bangAlpha(46) > 0.4 && bangAlpha(46) < 0.6, `fades in over the last ${BANG_FADE} m, no pop (46 m: ${bangAlpha(46)})`)
{ let mono = true; for (let d = 0; d < 80; d += 0.5) if (bangAlpha(d + 0.5) > bangAlpha(d)) mono = false
  ok(mono && BANG_SHOW === 50, 'never brighter further off; edge at 50 m') }
const qb = readFileSync(new URL('../quest-bang.tsx', import.meta.url), 'utf8')
ok(!qb.includes('fog: false') && (qb.match(/transparent: true/g) ?? []).length === 2, 'fog as ever (s2 fog-off undone); both materials can fade')
ok(/o\.visible = a > 0/.test(qb) && /mats\.face\.opacity = a; mats\.rim\.opacity = a/.test(qb), 'the world "!" draws only while bangAlpha > 0, at that opacity')
// it sits WITH the glare + trail: QuestGuide draws it, and keeps its own trail
const qg = readFileSync(new URL('../quest-guide.tsx', import.meta.url), 'utf8')
ok(qg.includes('<QuestBang zone={zone} ground={ground} />') && qg.includes('<instancedMesh ref={dots}'), 'QuestGuide draws the "!" next to the trail')
// M535 s6: a talk bubble up over who the '!' points at (within BANG_TALK_R m) = the '!' steps aside; a talk elsewhere = it stays
ok(bangTalkHides({ x: 10, z: 20 }, { x: 10, z: 20 }) && bangTalkHides({ x: 10, z: 20 }, { x: 12, z: 21 }), "a talk at the '!' spot (or 2.2 m off, his head over the counter): hidden")
ok(!bangTalkHides({ x: 10, z: 20 }, null) && !bangTalkHides({ x: 10, z: 20 }, { x: 10 + BANG_TALK_R, z: 20 }) && !bangTalkHides({ x: 10, z: 20 }, { x: 40, z: 20 }), "no talk, or a talk 3 m+ away: the '!' stays")
ok(/const talk = bangTalkHides\(at, talkAt\(\)\)/.test(qb) && /a = talk \? 0 : bangAlpha\(dist\)/.test(qb), "QuestBang reads the live talk and draws nothing while it hides")
// M535 s7 (Alex look 12-11: the '!' stood on MANATECH from the street): a registered sign's top lifts a '!' at it clear of the words
const sg = { x: 10, z: 20, r: 2.3, top: 6.2 }, low = (y: number, sc: number) => y - BANG_BOB - BANG_DOT_RIM * sc
ok(bangBaseY(3, { x: 10, z: 20 }, 1, []) === 3 + BANG_Y, "no sign: the '!' at BANG_Y over the ground as ever")
for (const sc of [1, 1.8, BANG_MAX_SCALE]) ok(low(bangBaseY(3, { x: 10.6, z: 20 }, sc, [sg]), sc) >= sg.top + BANG_CLEAR_GAP - 1e-9, `at the sign (scale ${sc}): its lowest point (dot rim, bob) clears the board's top by ${BANG_CLEAR_GAP} m`)
ok(bangBaseY(3, { x: 10 + 2.4, z: 20 }, 1, [sg]) === 3 + BANG_Y, "a '!' outside the sign's reach: untouched")
ok(bangBaseY(3, { x: 10, z: 20 }, 1, [{ ...sg, top: 4 }]) === 3 + BANG_Y, "a sign lower than BANG_Y: never pulls the '!' down")
setBangClear('t', sg); ok(bangClears().length === 1 && bangBaseY(3, { x: 10, z: 20 }, 1) > 3 + BANG_Y, 'the registry feeds the default'); setBangClear('t', null); ok(bangClears().length === 0, 'and unregisters')
ok(/const y = bangBaseY\(ground\(at\.x, at\.z\), at, s\)/.test(qb), "QuestBang stands the '!' at bangBaseY (registered signs)")
console.log(`quest-bang: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
