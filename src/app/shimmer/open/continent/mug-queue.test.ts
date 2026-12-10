// M345 s2 / M359: the Kindled Mug queue logic. npx tsx src/app/shimmer/open/continent/mug-queue.test.ts
import { readFileSync, existsSync } from 'node:fs'
import { MUG_LABELS, MUG_SEATS, BUYIN_MIN, BUYIN_MAX, FILL_MS, clampBuyIn, fmtClock, fillsLine, emptyQueue, joinQueue, leaveQueue, remainingMs, queueStarts, pulseAt, mugRoomOn } from './mug-queue'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

ok(mugRoomOn('?mugroom=1') && !mugRoomOn('') && !mugRoomOn('?mugroom=0'), 'the room is behind ?mugroom=1, default off')
ok(clampBuyIn(10) === BUYIN_MIN && clampBuyIn(9e9) === BUYIN_MAX && clampBuyIn(NaN) === 50 && clampBuyIn(123.6) === 124 && BUYIN_MIN === 50 && BUYIN_MAX === 50000, 'buy-in stays whole in 50-50,000')
ok(fmtClock(FILL_MS) === '5:00' && fmtClock(299_001) === '5:00' && fmtClock(299_000) === '4:59' && fmtClock(42_000) === '0:42' && fmtClock(1) === '0:01' && fmtClock(0) === '0:00' && fmtClock(-5) === '0:00', 'm:ss rounds up and never goes negative')
ok(fillsLine(42_000) === 'Table fills in 0:42', 'the fill line reads lark\'s L8 with the clock in')

const q0 = emptyQueue(), t = 1_000_000
ok(q0.seats.length === MUG_SEATS && MUG_SEATS === 4 && q0.me === null && remainingMs(q0, t) === null && !queueStarts(q0, t), 'four empty chairs, no clock')
const q1 = joinQueue(q0, 'me', t)
ok(q1.me === 0 && q1.seats[0] === 'me' && remainingMs(q1, t) === FILL_MS && remainingMs(q1, t + 60_000) === FILL_MS - 60_000, 'JOIN takes a chair and starts the 5:00 clock')
ok(joinQueue(q1, 'me', t + 5) === q1, 'JOIN twice is one seat')
ok(!queueStarts(q1, t + FILL_MS - 1) && queueStarts(q1, t + FILL_MS), 'the table starts when the clock runs out')
const full = { ...q1, seats: ['me', 'a', 'b', 'c'] }
ok(queueStarts(full, t + 1), 'a full table starts at once')
ok(joinQueue({ seats: ['a', 'b', 'c', 'd'], me: null, sitAt: null }, 'me', t).me === null, 'a full table has no chair to JOIN')
const q2 = leaveQueue(q1)
ok(q2.me === null && q2.seats.every(s => s === null) && remainingMs(q2, t) === null && !queueStarts(q2, t + FILL_MS * 2), 'LEAVE gives the chair back and stops the clock')
const p0 = pulseAt(0), p1 = pulseAt(0.3), pb = pulseAt(60 / 96)
ok(Math.abs(p0 - 1) < 1e-9 && p1 < p0 && Math.abs(pb - 1) < 1e-6, `the pulse beats on the tempo (${p0.toFixed(2)} ${p1.toFixed(2)} ${pb.toFixed(2)})`)

// source pins: the table branches on the flag; the room has the four parts Alex picked
{ const v = readFileSync(new URL('./card-table-view.tsx', import.meta.url), 'utf8'), r = readFileSync(new URL('./mug-room.tsx', import.meta.url), 'utf8')
  ok(/mugRoomOn\(window\.location\.search\)/.test(v) && /mug \? <MugTable onClose=\{onClose\} \/> : <MagiiFrame onClose=\{onClose\} \/>/.test(v), 'card table: ?mugroom=1 -> the queue panel, off -> Magii in a frame')
  ok(/emissive: MANA/.test(r) && /rimMats\.push/.test(r) && /condMats\.push/.test(r) && /pulseAt\(t\)/.test(r) && /dealMugMatch\(buyIn\)/.test(r) && !/<iframe/.test(r), 'room: emissive top, seat rims, conduits, pulse; s4: the table deals its own match at the buy-in, no /magi frame (same engine, not the phone interface)')
  ok(/L\.join/.test(r) && /L\.leave/.test(r) && /L\.rules/.test(r) && /L\.play\b/.test(r) && /L\.playSub/.test(r) && /fillsLine\(left\)/.test(r), 'panel: JOIN/LEAVE, HOW TO PLAY, PLAY + subline, the fill clock') }

// the labels are lark's MAIN column, word for word
const CANON = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-02a.md'
if (existsSync(CANON)) {
  const raw = readFileSync(CANON, 'utf8')
  const main = new Map([...raw.matchAll(/^\| (L\d) \| [^|]+\| `([^`]+)` \|/gm)].map(m => [m[1], m[2]]))
  const want: [string, string][] = [['L1', MUG_LABELS.title], ['L2', MUG_LABELS.buyIn], ['L3', MUG_LABELS.marks], ['L4', MUG_LABELS.payout], ['L5', MUG_LABELS.join], ['L6', MUG_LABELS.leave], ['L7', MUG_LABELS.rules], ['L8', MUG_LABELS.fills], ['L9', MUG_LABELS.play]]
  for (const [id, s] of want) ok(main.get(id) === s, `${id} is lark's MAIN: ${s} (canon ${main.get(id)})`)
  ok(raw.includes(`\`${MUG_LABELS.playSub}\` (MAIN)`), 'the PLAY sub-caption is lark\'s MAIN')
} else console.log('skip: canon file not on this box')

if (fails) { console.log(`\n${fails} FAILED`); process.exit(1) }
console.log('\nALL PASS')
