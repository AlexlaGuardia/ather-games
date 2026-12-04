// THE TUTORIAL SPINE's ACT 7 (BETA M402 s7): act 6 -> 7 order, the map opens friends + Lingston (strict M403 order), Wend's
// greeting, trade introduced, the spine FINISHED (marker off), and the signed 12-03k act-7 lines word for word.
// (A sibling of spine.test.ts: that file is co-edited by the act-4 slice tonight.)   npx tsx src/app/shimmer/open/shared/spine-atc.test.ts
import { existsSync, readFileSync } from 'node:fs'
import { PIECES, advance, spineAt, spineTarget, reachPiece, type Spine } from './spine'
import { freshTut, type Tut } from '../ather/glade-tutorial'
import { placesOpen } from '../ather/map-unlock'
import { inAtc, openAtcMap, wendT7Start, wendT7Node, hallHello, finishAtc, atcLanding, WEND_FRONT } from '../ather/spine-atc'
import { MAP_LINGSTON, ATC_QUEST, WEND_SCENE, WEND_LINES, GREET_SCRIPT } from './spine-atc-lines'
import { HALL_TALK } from '../ather/exchange-hall-lines'
import { ANSWERS } from '../ather/greg-talk'
import { BENJI, WEND, attendantAt, attendantSpots, inATC } from '../ather/lingston'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log(`✗ ${m}`) } }

// ── the order: act 6 closes on its third piece into act 7; act 7 closes = done ─────────────────────────────────────────
const act6Told: Spine = { ...spineAt(6), gifted: true, told: true }
let s6 = act6Told
for (const p of PIECES) s6 = advance(reachPiece(s6, p), 6)
ok(s6.act === 7 && !s6.done, 'S7 act 6 walked to its third piece opens act 7')
ok(spineTarget(s6) === 'atc', 'S7 act 7 marker target = atc (Wend)')
ok(inAtc(s6) && !inAtc(act6Told) && !inAtc(null), 'S7 inAtc only in act 7')
const done = finishAtc(s6)
ok(done.done && done.act === 7, 'S7 trade introduced: the spine is finished')
ok(spineTarget(done) === null, 'S7 finished spine: no marker')
ok(!inAtc(done) && finishAtc(done) === done, 'S7 finished spine stays finished (idempotent)')
ok(finishAtc(act6Told) === act6Told, 'S7 finishAtc ignored before act 7 (no skipping)')
ok(advance(spineAt(6), 7) === spineAt(6) || !advance(spineAt(6), 7).done, 'S7 act 7 cannot close from act 6')

// ── the map: friends + Lingston open together, strict order holds ───────────────────────────────────────────────────
const spineTut: Tut = { ...freshTut(), greg: { ...freshTut().greg, welcome: true }, folded: true, garden: 'done', mapOpen: { brightstead: 'open' } }
const before = placesOpen(spineTut)
ok(before.has('garden') && !before.has('friends') && !before.has('lingston'), 'S7 before act 7: garden listed, no friends, no Lingston')
const after = openAtcMap(spineTut), pl = placesOpen(after)
ok(pl.has('friends') && pl.has('lingston'), 'S7 act 7 opens friends + Lingston on the places list')
ok(openAtcMap(after) === after, 'S7 openAtcMap idempotent (the HUD prompt says it once)')
ok(!placesOpen(openAtcMap({ ...spineTut, folded: false })).has('lingston'), 'S7 strict order: no garden = no Lingston even when its flag is set')
const tourOpenedFriends: Tut = { ...spineTut, mapOpen: { brightstead: 'open', friends: 'open' } }
ok(openAtcMap(tourOpenedFriends).mapOpen?.friends === 'open' && openAtcMap(tourOpenedFriends).mapOpen?.lingston === 'open', 'S7 friends opened earlier (act 4 tour) keeps, Lingston added')

// ── Wend: greeting only in act 7, only at Wend; three lines, the last answer = trade ─────────────────────────────────
ok(wendT7Start(s6, WEND) === 0 && wendT7Start(s6, BENJI) === null && wendT7Start(s6, 0) === null, 'S7 the greeting is Wend\'s (Benji speaks no line)')
ok(wendT7Start(done, WEND) === null && wendT7Start(null, WEND) === null && wendT7Start(act6Told, WEND) === null, 'S7 no greeting off the spine, before act 7, or after it')
let traded = 0, at: number | null = 0
const acts = { go: (k: number | null) => { at = k }, trade: () => { traded++ } }
const n0 = wendT7Node(0, acts, 'Ash')
ok(n0.line === WEND_LINES['wend.t7.greet.1'] && n0.scene === WEND_SCENE && n0.options.length === 1 && n0.options[0].label === ANSWERS.more, 'S7 greet.1 with the scene box, "And then?"')
n0.options[0].pick(); ok(at === 1, 'S7 greet.1 -> greet.2')
const n1 = wendT7Node(1, acts); ok(n1.line === WEND_LINES['wend.t7.greet.2'] && !n1.scene, 'S7 greet.2, no scene')
n1.options[0].pick(); ok(at === 2 && traded === 0, 'S7 greet.2 -> greet.3, no trade yet')
const n2 = wendT7Node(2, acts)
ok(n2.line === WEND_LINES['wend.t7.greet.3'] && n2.options.length === 1 && n2.options[0].label === HALL_TALK.offers, 'S7 greet.3 answers into the Exchange')
n2.options[0].pick(); ok(traded === 1, 'S7 the last answer opens trade (once per pick)')
ok(wendT7Node(9, acts).line === WEND_LINES['wend.t7.greet.3'], 'S7 cursor clamped')
ok(hallHello(done, WEND) === WEND_LINES['wend.t7.bark'] && hallHello(done, BENJI) === HALL_TALK.hello && hallHello(s6, WEND) === HALL_TALK.hello && hallHello(null, WEND) === HALL_TALK.hello, 'S7 Wend\'s repeat bark only after the spine is finished; the hall unchanged otherwise')

// ── the spots: the marker in front of Wend is a spot where E speaks to Wend; the landing stands on Lingston's ground ────
ok(attendantAt(WEND_FRONT.x, WEND_FRONT.z) === WEND, 'S7 the marker spot is where E at the counter reaches Wend')
const l = atcLanding(), w = attendantSpots()[WEND]
ok(inATC(l.x, l.z) && Math.hypot(l.x - w.x, l.z - w.z) > 20, 'S7 the Lingston stop lands on the ATC Green, a walk from the counter')
const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw), dx = WEND_FRONT.x - l.x, dz = WEND_FRONT.z - l.z, d = Math.hypot(dx, dz)
ok((fx * dx + fz * dz) / d > 0.99, 'S7 the landing faces the counter')

// ── canon: 12-03k act 7 word for word, MAIN ───────────────────────────────────────────────────────────────────────────
const CANON_K = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-03k.md'
if (existsSync(CANON_K)) {
  const md = readFileSync(CANON_K, 'utf8'), act7 = md.slice(md.indexOf('## ACT 7'), md.indexOf('## Counts'))
  ok(/^\*\*SIGNED by Alex 2026-12-03/m.test(md) && /all else MAIN/.test(md), 'S7 12-03k SIGNED, MAIN')
  for (const [id, text] of Object.entries(WEND_LINES)) {
    const m = act7.match(new RegExp('`' + id.replace(/\./g, '\\.') + '` WEND: (.+?) \\*\\('))
    ok(!!m && m[1] === text, `S7 ${id} word for word`)
  }
  ok(GREET_SCRIPT.every(id => id in WEND_LINES), 'S7 greet script ids exist')
  ok(act7.includes(`[SCENE: ${WEND_SCENE}]`), 'S7 Wend scene word for word')
  ok(act7.includes(`PROMPT: ${MAP_LINGSTON} *(`), 'S7 map.lingston word for word')
  ok(act7.includes(`QUEST: ${ATC_QUEST} *(`), 'S7 quest.t7.step word for word')
  ok(!Object.values(WEND_LINES).some(t => /ATC garden/i.test(t)), 'S7 never "ATC garden"')
} else console.log('SKIP (S7 canon): athernyx canon not on this machine')

console.log(fails ? `FAIL ${fails}/${n}` : `ALL PASS ${n}/0`)
if (fails) process.exit(1)
