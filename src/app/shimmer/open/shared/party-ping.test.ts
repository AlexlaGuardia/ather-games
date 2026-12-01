// BETA M347 s1: party pings, the pure half (party-ping.ts). Run: npx tsx src/app/shimmer/open/shared/party-ping.test.ts
import { encodePing, decodePing, canPing, pingAlpha, livePings, pingLabel, groundHit, putPing, allPings, clearPings, pingRev,
  PING_TTL_S, PING_FADE_S, PING_GAP_S, PING_REACH, PING_KIND, CHORD_COMPASS_RANGE_M, onCompass, chordMates, matesOnCompass, type Ping } from './party-ping'
import { PING_MAP_HINT } from './party-ping-map'
import { ACTIONS, RESERVED } from './keymap'
import { existsSync, readFileSync } from 'node:fs'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

ok(PING_KIND === 'chord.ping', 'rides the relay as chord.ping')
const e = encodePing(12.345, -7.06)
ok(e.x === 12.3 && e.z === -7.1, 'encode rounds to a decimetre')
ok(JSON.stringify(decodePing(e)) === JSON.stringify(e), 'decode reads what encode wrote')
ok(decodePing(null) === undefined && decodePing({ x: 'a', z: 1 }) === undefined && decodePing({ x: NaN, z: 1 }) === undefined, 'decode refuses junk')
ok(decodePing({ x: PING_REACH + 1, z: 0 }) === undefined, 'decode refuses a point out of reach')

ok(canPing(-Infinity, 0), 'a first ping goes')
ok(!canPing(10, 10 + PING_GAP_S - 0.01), `a second ping inside ${PING_GAP_S} s is refused`)
ok(canPing(10, 10 + PING_GAP_S), `after ${PING_GAP_S} s it goes`)

ok(pingAlpha(0, 0) === 1 && pingAlpha(0, PING_TTL_S - PING_FADE_S) === 1, 'full until the fade starts')
ok(Math.abs(pingAlpha(0, PING_TTL_S - PING_FADE_S / 2) - 0.5) < 1e-9, 'half way through the fade = half')
ok(pingAlpha(0, PING_TTL_S) === 0, `gone at ${PING_TTL_S} s`)
ok(PING_TTL_S >= 6 && PING_TTL_S <= 10, 'stands about 8 s (the brief)')

const p = (from: string, at: number, x = 0, z = 0, mine = false): Ping => ({ from, name: from.toUpperCase(), x, z, at, mine })
const live = livePings([p('a', 0), p('b', 5), p('c', -20)], 6)
ok(live.map(q => q.from).join() === 'b,a', 'live = still standing, newest first')

ok(pingLabel(p('b', 0, 30, 40), { x: 0, z: 0 }) === 'B · 50 m', 'plate = name · whole metres')
ok(pingLabel(p('me', 0, 3, 4, true), { x: 0, z: 0 }) === 'You · 5 m', 'your own ping reads You')

// the crosshair ray: flat ground at y=0, eye at 2 m looking 45° down along +x -> meets the ground 2 m ahead
const flat = () => 0
const h = groundHit({ x: 0, y: 2, z: 0 }, { x: 1, y: -1, z: 0 }, flat)
ok(!!h && Math.abs(h.x - 2) < 0.02 && Math.abs(h.z) < 1e-9, 'a ray down at 45° meets flat ground where it should')
ok(groundHit({ x: 0, y: 2, z: 0 }, { x: 1, y: 0.2, z: 0 }, flat) === null, 'a ray at the sky meets nothing')
const hill = (x: number) => (x > 10 ? 5 : 0)
const hh = groundHit({ x: 0, y: 2, z: 0 }, { x: 1, y: 0, z: 0 }, hill)
ok(!!hh && hh.x > 10 && hh.x < 10.1, 'a level ray stops at a wall of ground')

// the store: one ping per keeper
clearPings(); const r0 = pingRev()
putPing(p('a', 1, 1, 1)); putPing(p('a', 2, 9, 9)); putPing(p('b', 2))
ok([...allPings()].length === 2 && [...allPings()].find(q => q.from === 'a')!.x === 9, 'a new ping replaces that keeper\'s old one')
ok(pingRev() > r0, 'the store bumps its rev')

// the key: on the keymap (Options lists it), on a key no other open-world action holds
const pingKey = ACTIONS.find(a => /ping/.test(a.label))
ok(!!pingKey && pingKey.code === 'KeyZ', 'the ping key is on the keymap: Z')
ok(ACTIONS.filter(a => a.code === pingKey?.code).length === 1 && !RESERVED.has(pingKey!.code), 'no other action defaults to it')

// M347 s2: the compass points only at chord points within CHORD_COMPASS_RANGE_M (Alex 12-01 "~70-80 m"); the map shows all
ok(CHORD_COMPASS_RANGE_M >= 70 && CHORD_COMPASS_RANGE_M <= 80, `the compass range sits in Alex's 70-80 m (${CHORD_COMPASS_RANGE_M})`)
const me0 = { x: 100, z: -50 }
ok(onCompass(100 + 40, -50, me0), 'a ping 40 m off earns a compass pip')
ok(onCompass(100, -50 + CHORD_COMPASS_RANGE_M, me0), 'one right at the range still does')
ok(!onCompass(100, -50 + CHORD_COMPASS_RANGE_M + 0.5, me0), 'just past the range does not')
ok(!onCompass(100 + 120 * Math.SQRT1_2, -50 - 120 * Math.SQRT1_2, me0), 'a ping 120 m off (diagonal) gets none')
ok(!onCompass(0, 0, null), 'no pose, no pip')
ok(onCompass(0, 0, { x: 0, z: 0 }), 'standing on it, a pip')
// M347 s3: chord MATES ride the compass too, same range as pings
const peersX = [{ id: 'me', name: 'Me', x: 100, z: -50 }, { id: 'near', name: 'Near', x: 140, z: -50 }, { id: 'far', name: 'Far', x: 100, z: 70 },
  { id: 'ghost', name: 'Ghost', x: 101, z: -50 }, { id: 'nan', name: 'Nan', x: NaN, z: 0 }]
const mates = chordMates(peersX, ['me', 'near', 'far', 'nan'], 'me', true)
ok(mates.map(m => m.id).join() === 'near,far', `mates = live peers, never me, never stale, never unplaced (${mates.map(m => m.id)})`)
ok(chordMates(peersX, ['near', 'far'], 'me', false).length === 0, 'out of a chord: no mates (the open Wilds are strangers)')
const onC = matesOnCompass(mates, me0).map(m => m.id)
ok(onC.includes('near'), 'a mate 40 m off earns a compass pip')
ok(!onC.includes('far'), 'a mate 120 m off gets none (the map still has them)')
ok(matesOnCompass(mates, null).length === 0, 'no pose, no mate pips')

// M347 s2 words (Alex 12-01, athernyx c33c2c9): the players' group is the CHORD; 'party' is the spirits' word, never for players
ok(PING_MAP_HINT === 'Click the map to ping your chord · ', `the fold map line says chord ("${PING_MAP_HINT}")`)
ok(pingKey?.label === 'ping a spot for your chord', `the Options key list says chord ("${pingKey?.label}")`)
ok(!/party/i.test(PING_MAP_HINT + pingKey?.label + pingLabel(p('x', 1), null)), "no player-facing ping text says 'party'")

// SIGNED, WORD FOR WORD: athernyx CANON/game/shimmer-lines-batch-2026-12-01a.md (Alex 12-01, athernyx 9263724) FINAL column, P1-P5
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-01a.md'
if (!existsSync(BATCH)) console.log('SKIP signed 12-01a: athernyx canon not on this machine')
else {
  const row = (id: string) => readFileSync(BATCH, 'utf8').split('\n').find(l => l.startsWith(`| ${id} |`))?.split(' | ')[3]?.match(/`([^`]+)`/g)?.map(s => s.slice(1, -1)) ?? []
  ok(row('P1')[0] === PING_MAP_HINT, `P1 signed map hint ("${row('P1')[0]}")`)
  ok(row('P2')[0] === pingKey?.label, `P2 signed key-list line ("${row('P2')[0]}")`)
  ok(row('P3')[0] === pingLabel(p('x', 1, 0, 0, true), null) && row('P4')[0] === pingLabel({ ...p('x', 1), name: '' }, null), `P3/P4 plates "${row('P3')[0]}" / "${row('P4')[0]}"`)
  const src = ['./party-ping-map.tsx', './party-ping-view.tsx'].map(f => readFileSync(new URL(f, import.meta.url), 'utf8'))
  const [p5a, p5b, p5bFallback] = [row('P5a')[0], row('P5b')[0], row('P5b')[1]]
  ok(!!p5a && !!p5b && !!p5bFallback && src.every(s => s.includes(`p.mine ? '${p5a}' : \`\${p.name || '${p5bFallback.replace(/'s ping$/, '')}'}'s ping\``)) && p5b === "${name}'s ping",
    `P5 pin titles '${p5a}' / '${p5b}' (fallback '${p5bFallback}') in the map + the view`)
}

if (fails) { console.log(`\n${fails} FAILED`); process.exit(1) }
console.log('\nall party-ping checks pass')
