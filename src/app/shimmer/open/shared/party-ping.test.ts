// BETA M347 s1: party pings, the pure half (party-ping.ts). Run: npx tsx src/app/shimmer/open/shared/party-ping.test.ts
import { encodePing, decodePing, canPing, pingAlpha, livePings, pingLabel, groundHit, putPing, allPings, clearPings, pingRev,
  PING_TTL_S, PING_FADE_S, PING_GAP_S, PING_REACH, PING_KIND, CHORD_COMPASS_RANGE_M, onCompass, chordMates, matesOnCompass, type Ping } from './party-ping'
import { aimPick, raySphereT, pingInSight, AIM_PING_RANGE_M, isSkinTap, SKIN_TAP_MAX_S, setAimSource, aimBallsNear, seenPings, setPingViewer } from './party-ping'
import { ECON } from './vitals-economy'
import { nodeAimBalls, spiritAimBalls } from '../ather/aim-sources'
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
// M364 (28ea853d, 12-02): F's line now reads 'tap: ping for your chord  hold: raise your mana skin', so 'ping' anywhere hit F first;
// the ping key is the action whose line STARTS with ping (exactly one)
const pingKeys = ACTIONS.filter(a => /^ping\b/.test(a.label)), pingKey = pingKeys[0]
ok(pingKeys.length === 1, `one dedicated ping action (${pingKeys.length})`)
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
  // M528: lark 12-06a §6 (SIGNED 12-10) moved the nameless fallback 'A mate' -> 'A keeper' (P4 + P5b's fallback); the rest of the batch stands
  const L6 = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-06a.md', 'utf8').split('\n')
  const r6 = (k: string, nth: number) => L6.filter(l => l.startsWith(`| \`${k}\``))[nth]?.split(' | ')[3]?.match(/`([^`]+)`/g)?.map(s => s.slice(1, -1)) ?? []
  ok(row('P3')[0] === pingLabel(p('x', 1, 0, 0, true), null) && r6('party-ping.ts:75', 1)[0] === pingLabel({ ...p('x', 1), name: '' }, null), `P3/P4 plates "${row('P3')[0]}" / "${r6('party-ping.ts:75', 1)[0]}" (12-06a)`)
  const src = ['./party-ping-map.tsx', './party-ping-view.tsx'].map(f => readFileSync(new URL(f, import.meta.url), 'utf8'))
  const [p5a, p5b, p5bFallback] = [row('P5a')[0], row('P5b')[0], r6('party-ping-map.tsx:42', 1)[1]]
  ok(!!p5a && !!p5b && !!p5bFallback && src.every(s => s.includes(`p.mine ? '${p5a}' : \`\${p.name || '${p5bFallback.replace(/'s ping$/, '')}'}'s ping\``)) && p5b === "${name}'s ping",
    `P5 pin titles '${p5a}' / '${p5b}' (fallback '${p5bFallback}') in the map + the view`)
}

// ── BETA M364 s1: AIM PINGS (a tap of the mana-skin key pings what the crosshair is on; mates within 90 m see it) ──
{
  const enc = encodePing, dec = decodePing, lp = livePings, put = putPing, clr = clearPings
  ok(AIM_PING_RANGE_M === 90, 'aim pings show within 90 m (Alex 12-01)')
  const b = enc(1.04, 2, 'node')
  ok(b.k === 'node' && dec(b)?.kind === 'node', 'the kind rides the relay body (k) and comes back')
  ok(dec({ x: 1, z: 2, k: 'bogus' })?.kind === undefined && dec({ x: 1, z: 2, k: 'bogus' })?.x === 1, 'an unknown kind = a plain ping')
  ok(!('k' in enc(1, 2)), 'an M347 ping carries no k (old pages unchanged)')
  // the 90 m rule: a mate's aim ping hides past 90 m; your own always shows; an M347 ping keeps its rule (no range)
  const ap = (from: string, x: number, mine = false): Ping => ({ from, name: from, x, z: 0, at: 0, mine, kind: 'node' })
  const all = [ap('near', 89), ap('far', 91), ap('mine', 500, true), p('plain', 0, 500, 0)]
  const seen = lp(all, 1, { x: 0, z: 0 }).map(q => q.from)
  ok(seen.includes('near') && !seen.includes('far'), 'a mate 89 m off sees the aim ping, 91 m off does not')
  ok(seen.includes('mine') && seen.includes('plain'), 'your own aim ping and an M347 ping show at any range')
  ok(lp(all, 1).length === 4, 'no viewer given = every live ping (the probe + the old callers)')
  ok(!pingInSight(ap('a', 0), null), 'no pose = no mate aim pings')
  // tap vs hold: the skin only fills past skinStall, so a tap never buys skin and the tap window ends long before
  ok(isSkinTap(0.05) && isSkinTap(SKIN_TAP_MAX_S) && !isSkinTap(SKIN_TAP_MAX_S + 0.01) && !isSkinTap(1.5), `a tap = released within ${SKIN_TAP_MAX_S} s; a hold never pings`)
  ok(SKIN_TAP_MAX_S < ECON.skinStall / 2, `the tap window (${SKIN_TAP_MAX_S} s) sits well inside the skin's stall (${ECON.skinStall} s)`)
  // the pick: nearest of spheres + ground; the ground hides what stands behind it
  const flat = () => 0
  ok(Math.abs(raySphereT({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 10, 1, 0, 1) - 9) < 1e-9, 'ray meets a sphere at its near side')
  ok(raySphereT({ x: 0, y: 1, z: 0 }, { x: -1, y: 0, z: 0 }, 10, 1, 0, 1) === Infinity, 'a sphere behind = a miss')
  const eye = { x: 0, y: 3, z: 0 }, fwd = { x: 1, y: -0.05, z: 0 }
  const node = { kind: 'node' as const, x: 20, y: 2, z: 0.3, r: 1 }, hol = { kind: 'hollow' as const, x: 30, y: 1.5, z: 0, r: 0.9 }
  const h1 = aimPick(eye, fwd, [hol, node], flat)
  ok(h1?.kind === 'node' && h1.x === 20 && h1.z === 0.3, `the nearer target wins, landing on its own x/z (${JSON.stringify(h1)})`)
  const ridge = (x: number) => (x >= 30 && x <= 40 ? 5 : 0), behind = { ...node, x: 50, y: 0.5, z: 0 }
  ok(aimPick(eye, fwd, [behind], flat)?.kind === 'node', 'control: with no ridge the target behind is hit')
  const h2 = aimPick(eye, fwd, [behind], ridge)
  ok(h2?.kind === 'ground' && Math.abs(h2.x - 30) < 0.2, `a ridge before a target hides it (${h2?.kind} at ${h2?.x.toFixed(1)})`)
  ok(aimPick(eye, { x: 1, y: 0.2, z: 0 }, [], flat) === null, 'aiming at the sky with nothing in reach = no ping')
  ok(aimPick(eye, fwd, [{ ...node, x: 20, z: 5 }], flat)?.kind === 'ground', 'a target off the ray is missed')
  // sources: keyed, a remount replaces, null removes
  setAimSource('t', () => [node]); setAimSource('t', () => [hol])
  ok(aimBallsNear(0, 0, 100).length === 1 && aimBallsNear(0, 0, 100)[0].kind === 'hollow', 'a source re-set replaces, never stacks')
  setAimSource('t', null); ok(aimBallsNear(0, 0, 100).length === 0, 'a source set null is gone')
  // the store's seen view follows the registered viewer
  clr(); put(ap('m1', 50)); setPingViewer(() => ({ x: 0, z: 0 }))
  const t0 = 0.5
  ok(seenPings(t0).length === 1, 'seenPings: a mate 50 m off is seen')
  setPingViewer(() => ({ x: 141, z: 0 })); ok(seenPings(t0).length === 0, 'seenPings: 91 m off, gone')
  setPingViewer(null); clr()
  // nodes: a crystal + a tree become aim spheres standing on the node
  const nb = nodeAimBalls([{ x: 5, z: 6, y: 1, kind: 'quartz' as never, s: 1, rot: 0, id: 'c' }], [{ x: 9, z: 9, y: 0, tall: 8, r: 2, kind: 'goldwood', id: 't' }])
  ok(nb.length === 3 && nb.every(q => q.kind === 'node') && nb[0].x === 5 && nb[1].x === 9 && nb[2].z === 9, 'a crystal = 1 sphere, a tree = crown + trunk, all on the node')
  ok(spiritAimBalls([{ x: 0, y: 0, z: 0, h: 1 }, { x: 50, y: 0, z: 0, h: 1 }], 0, 0, 10).length === 1, 'spirits: only those near')
}

if (fails) { console.log(`\n${fails} FAILED`); process.exit(1) }
console.log('\nall party-ping checks pass')
