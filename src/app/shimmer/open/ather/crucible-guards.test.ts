// BETA M493 s13: the Throne: the Three Puppet Guards, their turn, the last squad, the wooden door. Run:
//   npx tsx src/app/shimmer/open/ather/crucible-guards.test.ts
// Mutations: scripts/mutate.mts on crucible-guards.ts (no turn / hold radius / no winner / one-squad win / guards on after the end /
// any floor / door not in the map): each turns this red.
import { buildCrucible, walkGrid, climbRoute, CRUCIBLE_SEED, type WalkGrid } from './crucible-map'
import { seatMatch, type CrucibleBot } from './crucible-squads'
import { newArena, type Arena } from './crucible-pvp'
import { airlockAt } from './crucible-airlock'
import { DEFAULT_TUNE } from '../../play3d/crucible-phases'
import { newThrone, stepThrone, guardPosts, quarry, squadsStanding, myResult, openDoor, vaultDoor, throneSpent, setThroneLive, liveResultLine,
  HOLD_R, GUARD_STOP, GUARD_RANGE, THRONE, RESULT_WORDS, liveShots, turnCueOn, SHOT_FX_S, SHOT_FX_KEEP, TURN_CUE_S, MUZZLE, type Throne } from './crucible-guards'
import { readFileSync } from 'node:fs'
import { constructHit, constructGun, suitStands, liveChips, THREE_GUNS, SUIT_GUNS, SUIT_WAKES, WAKE_MIN, WAKE_WINDOW, WAKE_S, SUIT_HP, FLAKE_STEP, FLAKE_MAX, ROUND_COL, AIM_UP, AIM_HOLD } from './crucible-guards'
import { RANGE_GUNS } from '../shared/gunplay'
import { drawOnArrival, STOWED } from '../shared/stance'
import { liveClockLine, setAirlockLive } from './crucible-airlock'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const AT = { x: -300, z: 300, y: 140 }
const c = buildCrucible(CRUCIBLE_SEED, AT)
const grids: WalkGrid[] = [0, 1, 2, 3].map(l => walkGrid(c, l))
const climb = (pad: number) => climbRoute(c, grids, c.pads[pad])
const TY = c.floors[THRONE].y
const fresh = () => {
  const m = seatMatch(c, grids, climb, 4, [{ id: 'keeper', name: 'Keeper' }], 0)
  const a = newArena(m, c.floors)
  for (const b of m.bots) if (b.bot) { b.mode = 'wait'; b.wait = 1e9 }
  const t = newThrone(c)
  return { m, a, t, me: a.me! }
}
const put = (b: CrucibleBot, x: number, z: number, level = THRONE) => { b.x = x; b.z = z; b.level = level; b.y = c.floors[level].y }
const hp = (a: Arena, b: CrucibleBot) => a.vit.get(b.id)!.hp + a.vit.get(b.id)!.skin   // skin soaks first: count both
const run = (t: Throne, a: Arena, secs: number, st: ReturnType<typeof airlockAt> | null, mine?: (b: CrucibleBot) => boolean) => { for (let i = 0; i < secs * 10; i++) { a.m.t += 0.1; stepThrone(t, a, 0.1, st, mine) } }
const early = airlockAt(10), late = airlockAt(DEFAULT_TUNE.glyphSec + 3 * DEFAULT_TUNE.floorSec + 5)

// ── the three on their plinths (canon names, formation: Seren centre, Cade + Wren the flanks) ──
{
  const posts = guardPosts(c)
  ok(posts.length === 3, 'three guards, one per plinth')
  ok(posts.map(p => p.id).join() === 'cade,seren,wren', 'west to east: Cade, Seren, Wren (Seren holds the centre)')
  const { t } = fresh()
  ok(t.guards.map(g => g.name).join() === 'Cade,Seren,Wren', 'canon names from puppet-guards.ts')
  ok(t.guards.every(g => g.y > TY && Math.abs(g.post.x - c.cx) <= 20 && g.post.z > c.cz), 'they stand ON the plinths before the throne')
  ok(t.mode === 'hold' && t.winner === -1 && !t.doorOpen, 'a new Throne: holding, no winner, the door shut')
  ok(!throneSpent(early) && throneSpent(late), 'the Throne\'s time: not spent early, spent after 3 floor windows')
}

// ── holding: only a body near a plinth, on the Throne, is fired on; nobody moves ──
{
  const { a, t, m, me } = fresh()
  const foe = m.bots.find(b => b.bot && b.squad === 1)!, far = m.bots.find(b => b.bot && b.squad === 2)!
  const g = t.guards[1]
  put(foe, g.post.x, g.post.z - (HOLD_R - 4))          // inside the hold ring
  put(far, g.post.x + 50, g.post.z - 60)                // on the Throne but far from every plinth
  put(me, g.post.x, g.post.z - (HOLD_R - 4), 1)         // under the Throne (the Dawn): never a guard's quarry
  ok(quarry(t, g, m.bots) === foe, 'a holding guard\'s quarry = the body inside its ring')
  const f0 = hp(a, foe), r0 = hp(a, far)
  run(t, a, 20, early)
  ok(hp(a, foe) < f0, 'a body inside the ring is worn down')
  ok(hp(a, far) === r0, 'a body far from the plinths is untouched while the guards hold')
  ok(a.keeperBlows.length === 0, 'a keeper on another floor is never fired on')
  ok(t.guards.every(q => q.x === q.post.x && q.z === q.post.z), 'holding guards never leave their plinths')
  ok(t.mode === 'hold', 'no turn while the Throne\'s time runs')
}

// ── the turn: time spent + 2 or more squads standing -> they hunt the nearest body on the Throne ──
{
  const { a, t, m } = fresh()
  const far = m.bots.find(b => b.bot && b.squad === 2)!
  put(far, t.guards[0].post.x - 40, t.guards[0].post.z - 60)
  const r0 = hp(a, far), d0 = Math.hypot(far.x - t.guards[0].x, far.z - t.guards[0].z)
  run(t, a, 1, late)
  ok(t.mode === 'turned' && t.turnedAt !== null, 'the Throne\'s time spent with 4 squads standing: the guards turn')
  run(t, a, 30, late)
  const d1 = Math.hypot(far.x - t.guards[0].x, far.z - t.guards[0].z)
  ok(d1 < d0 && d1 >= t.guards[0].gun.stop - 0.01 && t.guards[0].gun.stop <= GUARD_STOP, `a turned guard walks at its quarry and stops short, at its gun's stop (${d0.toFixed(1)} -> ${d1.toFixed(1)} m, stop ${t.guards[0].gun.stop.toFixed(1)})`)
  ok(t.guards.every(g => g.y === TY), 'off the plinth, on the Throne\'s floor')
  ok(hp(a, far) < r0, 'the far body, safe while they held, is now worn down')
  ok(GUARD_RANGE > GUARD_STOP, 'range past the stop distance')
}

// ── no clock = no turn (the Guards hold forever); one squad left = the end ──
{
  const { a, t, m, me } = fresh()
  run(t, a, 5, null)
  ok(t.mode === 'hold', 'no clock: the guards never turn')
  for (const b of m.bots) if (b.squad !== me.squad) b.down = true
  ok(squadsStanding(m.bots).join() === String(me.squad), 'only my squad standing')
  run(t, a, 0.1, null)
  ok(t.winner === me.squad && t.mode === 'stood' && t.doorOpen, 'one squad left: it wins, the guards stand down, the door opens')
  ok(myResult(t, me) === 'won', 'my result: won')
  me.down = true
  ok(myResult(t, me) === 'won', 'won stands even if I fall after (my squad was the last)')
  const sh = t.shots; put(m.bots.find(b => b.bot && b.squad === me.squad)!, t.guards[1].post.x, t.guards[1].post.z - 3)
  run(t, a, 5, late)
  ok(t.shots === sh, 'stood down guards fire no more')
}
{
  const { a, t, m, me } = fresh()
  run(t, a, 0.1, null)   // the field as it starts (4 squads)
  me.down = true
  ok(myResult(t, me) === 'out', 'I am down, nothing decided: out')
  for (const b of m.bots) if (b.squad !== 2) b.down = true
  run(t, a, 0.1, null)
  ok(t.winner === 2 && myResult(t, me) === 'out', 'another squad wins: out')
}
{
  // a one-squad page (squads=1) is never "won" at the start
  const m = seatMatch(c, grids, climb, 1, [{ id: 'keeper', name: 'Keeper' }], 0)
  const a = newArena(m, c.floors), t = newThrone(c)
  run(t, a, 1, late)
  ok(t.winner === -1 && !t.doorOpen, 'a match of one squad never ends at once')
}

// ── the door: opened in the map (solids skip it), once ──
{
  const { t } = fresh()
  const d = vaultDoor(c)!
  const mid = { x: (d.x0 + d.x1) / 2, y: (d.y0 + d.y1) / 2, z: (d.z0 + d.z1) / 2 }
  const at = () => c.solids(mid.x - 0.1, mid.y - 0.1, mid.z - 0.1, mid.x + 0.1, mid.y + 0.1, mid.z + 0.1).map(p => p.kind)
  ok(at().includes('vaultdoor'), 'the wooden door is solid while shut')
  ok(openDoor(c) && !openDoor(c), 'openDoor opens once')
  ok(!at().includes('vaultdoor'), 'an open door is not solid')
  c.opened.clear()
  ok(at().includes('vaultdoor'), 'cleared (the squads unmount): solid again')
  void t
}

// ── a match room: a guard's round lands only on a body this client holds (no relay words) ──
{
  const { a, t, m } = fresh()
  const foe = m.bots.find(b => b.bot && b.squad === 1)!
  put(foe, t.guards[1].post.x, t.guards[1].post.z - 5)
  const f0 = hp(a, foe)
  run(t, a, 10, early, () => false)
  ok(hp(a, foe) === f0 && a.out.length === 0 && t.shots > 0, 'a body another client holds: fired at, not hurt here, nothing relayed')
}

// ── the status line: the result word stands in place of the clock once decided ──
{
  const { a, t, m, me } = fresh()
  setAirlockLive({ st: early, tune: DEFAULT_TUNE }); setThroneLive({ t, me: () => me })
  run(t, a, 0.1, null)
  ok(liveResultLine() === '' && liveClockLine(0) !== '', 'match on: the clock words')
  for (const b of m.bots) if (b.squad !== me.squad) b.down = true
  run(t, a, 0.1, null)
  ok(liveClockLine(0) === RESULT_WORDS.won && liveClockLine(2) === RESULT_WORDS.won, `won: '${RESULT_WORDS.won}' on every floor`)
  setThroneLive(null); setAirlockLive(null)
  ok(liveClockLine(0) === '', 'unmounted: nothing')
}

// ── s13c: every round is drawn (gun -> body), the turn's cue stands TURN_CUE_S game s, the result word is the signed line ──
{
  const { a, t, m } = fresh()
  const foe = m.bots.find(b => b.bot && b.squad === 1)!, g = t.guards[1]
  put(foe, g.post.x, g.post.z - 6)
  run(t, a, 3, early)
  ok(t.fx.length === t.shots && t.shots >= 2, `each round leaves a drawn shot (${t.fx.length} for ${t.shots} rounds)`)
  // s14c: a Guard that fires aims at its quarry's chest and faces it; a holding one drops its aim AIM_HOLD after its last round
  { const ls = t.fx[t.fx.length - 1], sg = t.guards[ls.gi], ya = Math.atan2(ls.x1 - sg.x, ls.z1 - sg.z)
    ok(!!sg.aim && Math.abs(sg.aim.x - ls.x1) < 1e-9 && Math.abs(sg.aim.y - ls.y1) < 1e-9 && Math.abs(sg.aim.z - ls.z1) < 1e-9 && sg.firedAt === ls.at, `a firing Guard aims at its quarry (the view raises its gun there) ${JSON.stringify(sg.aim)}`)
    ok(Math.abs(Math.atan2(Math.sin(sg.yaw - ya), Math.cos(sg.yaw - ya))) < 1e-6, 'a firing Guard faces its quarry')
  }
  const s0 = t.fx[t.fx.length - 1]
  ok(Math.abs(s0.x1 - foe.x) < 1e-9 && Math.abs(s0.z1 - foe.z) < 1e-9 && Math.abs(s0.y1 - (foe.y + 1.2)) < 1e-9, 'the shot ends on the body it was fired at')
  { const sg = t.guards[s0.gi]; ok(Math.abs(Math.hypot(s0.x0 - sg.x, s0.z0 - sg.z) - MUZZLE.out) < 1e-6 && Math.abs(s0.y0 - (sg.y + MUZZLE.up)) < 1e-9, 'the shot starts at the guard\'s gun') }
  ok(t.fx.filter(f => f.hit).length === t.hits, 'a landed round is marked hit (its flash), a miss is not')
  ok(liveShots(t, s0.at).includes(s0) && !liveShots(t, s0.at + SHOT_FX_S + 0.01).includes(s0), 'a shot is drawn SHOT_FX_S game s, then gone')
  run(t, a, 60, early)
  ok(t.fx.length <= SHOT_FX_KEEP && t.shots > SHOT_FX_KEEP, `the drawn rounds are capped (${t.fx.length} kept of ${t.shots})`)
  ok(!turnCueOn(t), 'holding: no turn cue')
  {
    put(foe, c.cx, g.post.z - 200); run(t, a, AIM_HOLD + 1, early)
    ok(t.guards.every(q => q.aim === null), 'holding, no one near: the Guards lower their guns (canon stance) after AIM_HOLD') }
}
{
  const { a, t, m } = fresh()
  const far = m.bots.find(b => b.bot && b.squad === 2)!
  put(far, t.guards[1].post.x - 10, t.guards[1].post.z - 20)   // s14: within Seren's Backbone reach (each gun its own reach)
  run(t, a, 0.2, late)
  ok(t.mode === 'turned' && turnCueOn(t), 'the guards turn: the cue is up')
  const tt = t.turnedAt!
  run(t, a, TURN_CUE_S - 0.5, late)
  ok(turnCueOn(t), 'the cue holds through its time')
  ok(t.fx.some(f => f.at >= tt && f.at - tt < 3), 'a turned guard fires within 3 game s of the turn (a drawn round)')
  run(t, a, 1, late)
  ok(!turnCueOn(t), `the cue fades after TURN_CUE_S (${TURN_CUE_S} s)`)
  for (const b of m.bots) if (b.squad !== far.squad) b.down = true
  run(t, a, 0.2, late)
  ok(t.mode === 'stood' && !turnCueOn(t), 'decided: no cue')
}

// ── s14: the suits of grey armour, their random wake AFTER the final round starts, player guns without sigils, the flake ──
{
  const { t } = fresh()
  const stands = suitStands(c)
  ok(t.suits.length === stands.length && stands.length === 14, `14 suits line the hall (${stands.length})`)
  ok(t.suits.every(u => u.phase === 'asleep' && u.y === TY), 'every suit asleep on its stand on the Throne floor')
  const wakers = t.suits.filter(u => u.wakeIn !== null)
  ok(wakers.length === SUIT_WAKES && t.suits.length - wakers.length === 14 - SUIT_WAKES, `${SUIT_WAKES} suits will wake, the rest stay empty`)
  ok(wakers.every(u => u.wakeIn! >= WAKE_MIN && u.wakeIn! <= WAKE_WINDOW), 'wake times inside the window after the turn')
  ok(new Set(wakers.map(u => u.wakeIn!.toFixed(3))).size === wakers.length, 'each suit its own (random) wake time')
  const t2 = newThrone(c)
  ok(t2.suits.map(u => u.wakeIn).join() === t.suits.map(u => u.wakeIn).join(), 'seeded: every client of a room picks the same suits + times')
  ok(t.suits.every(u => Math.abs(u.x - c.cx) > 25), 'the suits line the colonnade (off the centre lane)')
  // weapons: the player's guns, no sigils
  const ids = new Set(RANGE_GUNS.map(g => g.id))
  ok(t.guards.every(g => ids.has(g.gun.id) && g.gun.sigils === null), 'the Three carry player guns, sigil-free')
  ok(t.guards.map(g => `${g.id}:${g.gun.id}`).join() === `cade:${THREE_GUNS.cade},seren:${THREE_GUNS.seren},wren:${THREE_GUNS.wren}` && new Set(t.guards.map(g => g.gun.id)).size === 3, 'three different guns for the Three')
  ok(t.suits.every(u => ids.has(u.gun.id) && u.gun.sigils === null) && new Set(t.suits.map(u => u.gun.id)).size === SUIT_GUNS.length, 'the suits: a range of the player guns, sigil-free')
  ok(constructGun('roar').reach < constructGun('lance').reach, 'each gun its own reach (the Roar close, the Lance far)')
  { const h = ROUND_COL.suit, r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16)
    // s14c: the assert's meaning moved (review s14b: dead grey #a7a7a7 was invisible in the grey hall): no colour = no hue, and bright enough to read
    ok(r === g && g === b && r >= 0xd0, `a suit round: no colour (neutral) and pale enough to see (${h})`) }
  { const h = ROUND_COL.three, r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16); ok(r > g && g > b && r - b > 120, 'the Three\'s round: amber (placeholder for the unpinned frequency)') }
}
{
  // holding: no suit moves; the turn: suits wake AFTER it, one by one, then step off and fire
  const { a, t, m } = fresh()
  const far = m.bots.find(b => b.bot && b.squad === 2)!
  put(far, c.cx, t.guards[1].post.z - 40)
  run(t, a, 30, early)
  ok(t.suits.every(u => u.phase === 'asleep' && u.x === u.stand.x), 'the guards hold: every suit stays asleep')
  run(t, a, 0.2, late)
  ok(t.mode === 'turned', 'turned')
  const tt = t.turnedAt!
  ok(t.suits.every(u => u.phase === 'asleep'), 'at the turn itself no suit has woken yet')
  run(t, a, WAKE_MIN + 1, late)
  const firstWake = Math.min(...t.suits.filter(u => u.wakeIn !== null).map(u => u.wakeIn!))
  run(t, a, Math.max(0, firstWake - (t.now - tt)) + WAKE_S + 0.3, late)
  const woke = t.suits.filter(u => u.wokeAt !== null)
  ok(woke.length >= 1 && woke.every(u => u.wokeAt! - tt >= WAKE_MIN - 1e-6), `suits wake after the final round starts (${woke.length} woke, first +${firstWake.toFixed(1)} s)`)
  ok(woke.length < SUIT_WAKES, 'not all at once')
  ok(woke.some(u => u.phase === 'awake' && Math.hypot(u.x - u.stand.x, u.z - u.stand.z) > 1), 'an awake suit has stepped off its stand')
  ok(woke.every(u => !!u.aim && Math.abs(u.aim.y - (far.y + AIM_UP)) < 1e-9), 's14c: a woken suit aims at its quarry (lifts its gun as it wakes)')
  run(t, a, WAKE_WINDOW + 5, late)
  ok(t.suits.filter(u => u.phase !== 'asleep').length === SUIT_WAKES, `all ${SUIT_WAKES} wakers awake by the window's end, the rest still empty`)
  ok(t.fx.some(f => f.si >= 0), 'a woken suit fires (a drawn round from a suit)')
  ok(t.fx.every(f => (f.si >= 0) === (f.gi < 0)), 'each round is a Guard\'s or a suit\'s')
  for (const b of m.bots) if (b.squad !== far.squad) b.down = true
  run(t, a, 0.2, late)
  const sh = t.shots; run(t, a, 5, late)
  ok(t.shots === sh, 'decided: the suits stop firing too')
}
{
  // the hit tell: a keeper round on one of the Three flakes its colour to grey; on a woken suit it hurts (SUIT_HP), on an asleep one it stops
  const { a, t } = fresh()
  const g = t.guards[1]
  const shoot = (x: number, y: number, z: number, dmg = 5) => constructHit(t, x, y + 1.2, z - 20, x, y + 1.2, z + 20, dmg)
  const across = (x: number, y: number, z: number, dmg = 5) => constructHit(t, x - 4, y + 1.2, z, x + 4, y + 1.2, z, dmg)   // the suits stand in a line along z: shoot across
  ok(shoot(g.x, g.y, g.z) !== null && g.flake === FLAKE_STEP && g.hitsTaken === 1, 'a round on Seren: hit, her colour flakes one step')
  ok(liveChips(t).length === 1 && liveChips(t)[0].three, 'a hit throws grey chips')
  for (let i = 0; i < 20; i++) shoot(g.x, g.y, g.z)
  ok(g.flake === FLAKE_MAX, 'the flake caps (never all grey)')
  ok(constructHit(t, g.x + 5, g.y + 1.2, g.z - 20, g.x + 5, g.y + 1.2, g.z + 20, 5) === null, 'a round that passes by: no hit')
  const u = t.suits[0]
  ok(across(u.x, u.y + 0.35, u.z) !== null && u.hp === SUIT_HP && u.phase === 'asleep', 'an asleep suit: the round stops on the armour, nothing more')
  u.phase = 'awake'
  for (let i = 0; i < 10; i++) across(u.x, u.y, u.z, 5)
  ok((u.phase as string) === 'down' && u.hp === 0, 'a woken suit can be put down by keeper rounds')
  ok(across(u.x, u.y, u.z) === null, 'a downed suit no longer stops rounds')
  // via the arena: my keeper's round meets a construct before a body behind it
  a.construct = (ax, ay, az, bx, by, bz, d) => constructHit(t, ax, ay, az, bx, by, bz, d)
  void a
}
// auto-draw on entering the Crucible (stance.ts drawOnArrival): stowed -> the primary; a drawn gun stays; R hold still stows (holdR)
{
  const inv = { slots: [] } as unknown as Parameters<typeof drawOnArrival>[1]
  const r = drawOnArrival(STOWED, inv)
  ok(r.kind === 'weapon' || r.kind === 'stowed', 'drawOnArrival returns a stance')
  ok(drawOnArrival({ kind: 'weapon', which: 1 }, inv).kind === 'weapon', 'a drawn gun stays drawn')
}
// lark 12-12b SIGNED (Magii 2fb708c) rows 1 + 2, word for word from the canon file
{ const batch = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-12b.md', 'utf8')
  ok(/SIGNED by Alex 2026-12-12 in the Magii seat: ALL MAIN/.test(batch), 'batch 12-12b not signed ALL MAIN')
  const main = (row: number) => { const m = batch.match(new RegExp('^\\| ' + row + ' \\|(?:[^|]*\\|){3} `([^`]+)`[^|]*\\|', 'm')); return m ? m[1] : '?' }
  ok(RESULT_WORDS.won === main(1) && main(1) === 'last team standing', `won not canon "${main(1)}"`)
  ok(RESULT_WORDS.out === main(2) && main(2) === 'out', `out not canon "${main(2)}"`) }

console.log(`crucible-guards.test: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  ✗ ' + f)
if (fails.length) process.exit(1)
