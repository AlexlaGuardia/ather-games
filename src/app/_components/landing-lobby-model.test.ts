// M411 s1 landing lobby model. Run: npx tsx src/app/_components/landing-lobby-model.test.ts
import { chordMates, showLobby, lobbyKeepers, stageSeats, spotSlot, spotX, stageFigures, trioPlace, trioScale, trioScreenClear, fitDistance, CHORD_CAP, STAGE_SLOT_X, STAGE_ORDER, STAGE_FIT, STAGE_FLOOR, TRIO_MAX_H, type StageMember } from './landing-lobby-model'
import type { Roster } from '@/lib/keeper-roster'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// gate: signed-in AND owner, nothing else
ok(showLobby('u_a', true) === true, 'signed-in owner sees the lobby')
ok(showLobby(null, true) === false, 'signed-out owner cookie alone does not')
ok(showLobby('u_a', false) === false, 'signed-in non-owner does not')
ok(showLobby(null, false) === false, 'signed-out visitor does not')
ok(showLobby('', true) === false, 'empty owner id does not')

const roster: Roster = { v: 1, keepers: [{ id: 'k1', created_at: 1 }, { id: 'k2', created_at: 2 }, { id: 'k3', created_at: 3 }], active: 'k2' }
const names: Record<string, string> = { k1: 'Bram' }
const runes: Record<string, string> = { k1: 'Manalic', k2: 'Tidal' }
const cards = lobbyKeepers(roster, id => names[id] ?? null, id => runes[id] ?? null)
ok(cards.length === 3, 'one card per keeper')
ok(cards[0].id === 'k2' && cards[0].active, 'the active keeper comes first (the default card)')
ok(cards.filter(c => c.active).length === 1, 'exactly one active')
ok(cards.find(c => c.id === 'k1')!.label === 'Bram', 'given name wins')
ok(cards.find(c => c.id === 'k2')!.label === 'Tidal', 'rune name when unnamed')
ok(cards.find(c => c.id === 'k3')!.label === 'not yet born' && cards.find(c => c.id === 'k3')!.rune === null, 'unborn fallback')
ok(cards.slice(1).map(c => c.id).join() === 'k1,k3', 'the rest keep roster order')

// M411 fix: the stage. A chord holds FOUR, yours included (Alex 12-06), so 1..4 present = that many standing, the rest open.
ok(CHORD_CAP === 4 && STAGE_SLOT_X.length === 4, 'four places, no more')
ok([...STAGE_ORDER].sort().join() === '0,1,2,3', 'screen order covers every place once')
ok(STAGE_ORDER.map(i => STAGE_SLOT_X[i]).every((x, i, a) => i === 0 || x > a[i - 1]), 'screen order runs left to right')
const mem = (id: string, trio: string[] = []): StageMember<string, string> => ({ id, name: id, look: 'lk', trio, you: false })
const me = mem('me', ['a', 'b', 'c'])
for (let n = 1; n <= 4; n++) {
  const seats = stageSeats(me, Array.from({ length: n - 1 }, (_, i) => mem(`m${i}`)))
  ok(seats.length === 4, `chord of ${n}: always four places`)
  ok(seats.filter(s => s.member).length === n, `chord of ${n}: exactly ${n} standing`)
  ok(seats[0].member?.id === 'me' && seats[0].member.you, `chord of ${n}: you stand in slot 0`)
  ok(seats.filter(s => s.member?.you).length === 1, `chord of ${n}: one you`)
}
const five = stageSeats(me, ['a', 'b', 'c', 'd'].map(x => mem(x)))
ok(five.filter(s => s.member).length === 4 && !five.some(s => s.member?.id === 'd'), 'a fifth is never stood (cap 4)')
const dup = stageSeats(me, [mem('me'), mem('a'), mem('a')])
ok(dup.filter(s => s.member).length === 2, 'your own other tab and a repeated mate are not extra keepers')
ok(stageSeats(me, [{ ...mem('x'), you: true }])[1].member?.you === false, 'a mate never counts as you')
ok(stageSeats(me, [])[0].member?.trio.length === 3, 'your trio rides with you')
const s3 = stageSeats(me, [mem('a'), mem('b')])
ok(spotSlot(s3, null) === 0, 'spotlight defaults to you')
ok(spotSlot(s3, 'b') === 2, 'spotlight follows the pick')
ok(spotSlot(s3, 'gone') === 0, 'a pick who left: back to you')
const row = [0, 1, 2].map(i => trioPlace(i, 3))
ok(row.every(p => p.z < 0), 'the trio stands BEHIND the keeper')
ok(row[0].x < row[1].x && row[1].x < row[2].x && Math.abs(row[0].x + row[2].x) < 1e-9, 'three in a row, centred')
ok(trioPlace(0, 1).x === 0, 'one spirit stands right behind')
ok(Math.max(...row.map(p => Math.abs(p.x))) < (STAGE_SLOT_X[2] - STAGE_SLOT_X[0]) / 2 + 0.01, 'a trio stays inside its own place')
ok(trioScale(0.5) === 1 && Math.abs(trioScale(2.1) * 2.1 - TRIO_MAX_H) < 1e-9, 'only a tall form is scaled down')

// M411 s2: the real chord's mates, from the party lobby roster
const L = (k: unknown) => (typeof k === 'string' && k.length === 3 ? k : null)
const T = (t: unknown) => (Array.isArray(t) && t.length <= 3 ? (t as string[]) : undefined)
const roll = [
  { id: 'u_me', name: 'Me', look: 'b_me', dress: { k: 'aaa', t: ['x'] } },
  { id: 'u_b', name: 'Bo', look: 'b_b', dress: { k: 'bbb', t: ['s1', 's2'] } },
  { id: 'b_c', name: 'Guest', look: 'b_c' },
  { id: 'u_d', name: 'Di', look: 'b_d', dress: { k: 'toolong', t: ['a', 'b', 'c', 'd'] } },
]
const cm = chordMates(roll, { id: 'u_me', browser: 'b_me' }, L, T)
ok(cm.map(m => m.id).join() === 'u_b,b_c,u_d', 'every mate but you, in roster order')
ok(cm[0].look === 'bbb' && cm[0].trio.length === 2 && !cm[0].you, 'a mate stands in her own look with her own trio')
ok(cm[1].look === null && cm[1].trio.length === 0, 'no dress yet: no borrowed body, no spirits')
ok(cm[2].look === null && cm[2].trio.length === 0, 'a dress that fails the client decoders draws nothing')
ok(chordMates(roll, { id: 'b_me', browser: 'b_me' }, L, T).every(m => m.id !== 'u_me'), 'a guest (browser id) is matched by look too')
ok(chordMates(roll, { id: null, browser: null }, L, T).length === 4, 'no identity yet: nobody is filtered as you')
ok(stageSeats({ id: 'u_me', name: 'Me', look: 'aaa', trio: [], you: true }, cm).filter(s => s.member).length === 4, 'you + 3 real mates fill the stage')

// M411 s3 (Alex 12-08 "too CRAMPED"): the layout at FULL CHORD, every trio full: inside the stage, nobody overlaps, spot on the pick
{
  const full = stageSeats(me, ['a', 'b', 'c'].map(x => mem(x, ['f', 'o', 'r'])))
  const figs = stageFigures(full)
  ok(figs.filter(f => f.kind === 'keeper').length === 4 && figs.filter(f => f.kind === 'spirit').length === 12, `full chord: 4 keepers + 12 spirits (${figs.length})`)
  const offFloor = figs.filter(f => Math.hypot(f.x, f.z - STAGE_FLOOR.z) + f.r > STAGE_FLOOR.r)
  ok(offFloor.length === 0, `every figure stands inside the floor disc (${offFloor.map(f => `${f.kind}@${f.slot} ${f.x.toFixed(2)},${f.z.toFixed(2)}`).join(' ')})`)
  const offFrame = figs.filter(f => Math.abs(f.x) + f.r > STAGE_FIT.halfW)
  ok(offFrame.length === 0, `every figure inside the camera's kept width (${offFrame.length} out)`)
  const hits: string[] = []
  for (let i = 0; i < figs.length; i++) for (let j = i + 1; j < figs.length; j++) {
    const a = figs[i], b = figs[j]
    if (Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r) hits.push(`${a.kind}@${a.slot}/${b.kind}@${b.slot}`)
  }
  ok(hits.length === 0, `no two figures overlap at full chord (${hits.join(' ')})`)
  // room to breathe between teams: 0.4 m of floor between one team's outer figure and the next (12-06 layout: -0.11, overlapping)
  const gap = Math.min(...[0, 1, 2].map(k => {
    const xs = (slot: number) => figs.filter(f => f.slot === slot)
    const L = xs(STAGE_ORDER[k]), R = xs(STAGE_ORDER[k + 1])
    return Math.min(...R.map(f => f.x - f.r)) - Math.max(...L.map(f => f.x + f.r))
  }))
  ok(gap >= 0.4, `teams stand apart (closest gap ${gap.toFixed(2)} m >= 0.4 m)`)
  // spirits stand well behind (not at the feet) and smaller
  ok(figs.filter(f => f.kind === 'spirit').every(f => f.z <= -1.5 + (f.slot === 0 ? 0.3 : 0)), 'the trio stands well back of the keeper (>= 1.5 m)')
  ok(TRIO_MAX_H <= 0.5, 'a spirit draws no taller than 0.5 m on the stage')
  for (const pick of [null, 'me', 'a', 'b', 'c']) {
    const want = STAGE_SLOT_X[full.find(s => s.member?.id === (pick ?? 'me'))!.slot]
    ok(spotX(full, pick) === want, `spotlight target = the picked place (${pick} -> ${spotX(full, pick)})`)
  }
  ok(spotX(full, 'gone') === STAGE_SLOT_X[0], 'spotlight on a pick who left: back to your place')
}


// M411 s4 (review 12-09 "side spirit trios still graze their keeper's body"): on SCREEN, at both desktop canvases (the stage box is
// the window minus the 140 px Ready strip), a side spirit's inner edge stands clear of her keeper's torso. Before (spread 0.42): -0.08 m.
for (const [w, h] of [[1280, 800], [1920, 1080], [1440, 900]]) {
  const c = trioScreenClear(w / (h - 140))
  ok(c >= 0.02, `${w}x${h}: side spirits clear their keeper's torso on screen (${c.toFixed(3)} m >= 0.02)`)
}
ok(fitDistance(1280 / 660) >= fitDistance(1920 / 940), 'a narrower canvas never brings the camera closer')

if (fails.length) { console.error(`FAIL ${fails.length}:\n  ${fails.join('\n  ')}`); process.exit(1) }
console.log(`landing-lobby-model: ${pass}/0`)
