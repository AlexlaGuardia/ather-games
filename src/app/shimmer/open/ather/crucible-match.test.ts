// BETA M493 s6: the match room, by numbers. Run: npx tsx src/app/shimmer/open/ather/crucible-match.test.ts
import { buildCrucible, walkGrid, climbRoute, CRUCIBLE_SEED, type WalkGrid } from './crucible-map'
import { seatMatch, stepSquads, type CrucibleBot } from './crucible-squads'
import { newArena, arenaRound, hurtBody, stepArena, takeKeeperBlows, BODY_HP, type Arena } from './crucible-pvp'
import { matchCode, matchParty, squadWish, matchOrder, seatKeepers, matchHost, takeSeats, slotOf, sectionOf, sectionOutside, stepSections,
  botRunner, adoptBot, encodeBots, applyBots, encodeHits, decodeHits, takeNetHit, newLedger, noteFall, tallyLedger, decodeLedger, decodeMe,
  MATCH_CAP, NET_HIT_MAX, type MatchKeeper } from './crucible-match'
import { ZONE_MARGIN } from '../shared/zone-owner'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const AT = { x: -300, z: 300, y: 140 }
const c = buildCrucible(CRUCIBLE_SEED, AT)
const grids: WalkGrid[] = [0, 1, 2, 3].map(l => walkGrid(c, l))
const climb = (pad: number) => climbRoute(c, grids, c.pads[pad])
const F = { cx: c.cx, cz: c.cz, floors: c.floors }
const K = (id: string, since: number, wish: number): MatchKeeper => ({ id, since, wish })

// ── the URL ──
ok(matchCode('?match=abcd') === 'ABCD', 'match code upper-cased')
ok(matchCode('?match=ab') === null && matchCode('') === null && matchCode('?match=') === null, 'a short / missing code = no room')
ok(matchCode('?match=a-b_c!d') === 'ABCD', 'junk dropped')
ok(matchCode('?match=abcdefghijklmnop') === 'ABCDEFGHI', 'a long code keeps 9')
ok(matchParty('ABCDEFGHI').length <= 12 && /^[A-Z0-9]+$/.test(matchParty('ABCD')), 'the party code survives the server (12 alnum)')
ok(matchParty('ABCD') !== 'ABCD', 'a match room is never the chord of the same letters')
ok(squadWish('?sq=2', 4) === 2 && squadWish('?sq=4', 4) === null && squadWish('', 4) === null && squadWish('?sq=x', 4) === null, '&sq wish')

// ── seats ──
{
  const s = seatKeepers([K('b', 2, 1), K('a', 1, 0)], 4)
  ok(s.get('a')!.squad === 0 && s.get('b')!.squad === 1, 'two keepers, two wishes: two squads')
  const t = seatKeepers([K('a', 1, 0), K('b', 2, 0)], 4)
  ok(t.get('a')!.squad === 0 && t.get('b')!.squad === 0 && t.get('a')!.member === 0 && t.get('b')!.member === 1, 'friends share a squad by the same wish')
  const five = seatKeepers([0, 1, 2, 3, 4].map(i => K('k' + i, i, 0)), 4)
  ok(five.get('k4')!.squad === 1 && [0, 1, 2, 3].every(i => five.get('k' + i)!.squad === 0), 'a full squad: the fifth goes to the next squad round')
  // stability: an earlier keeper never moves when a later one joins
  const before = seatKeepers([K('z', 1, 2)], 4), after = seatKeepers([K('z', 1, 2), K('a', 5, 2), K('m', 3, 1)], 4)
  ok(JSON.stringify(before.get('z')) === JSON.stringify(after.get('z')), 'a later keeper never moves an earlier one (even with a lower id)')
  ok(matchOrder([K('z', 1, 0), K('a', 5, 0), K('m', 1, 0)]).join() === 'm,z,a', 'rank: since, then id')
  const full = seatKeepers(Array.from({ length: 17 }, (_, i) => K('k' + String(i).padStart(2, '0'), i, i % 4)), 4)
  ok(full.size === 16 && !full.has('k16'), 'sixteen seats; a seventeenth keeper has none')
  ok(MATCH_CAP <= 16, 'the relay cap is within the seats')
  // every client seats the same list the same way (order of arrival does not matter)
  const L = [K('p', 3, 1), K('q', 1, 1), K('r', 2, 3)]
  ok(JSON.stringify([...seatKeepers(L, 4)].sort()) === JSON.stringify([...seatKeepers([...L].reverse(), 4)].sort()), 'same list, same seats on every client')
}
ok(matchHost(['a', 'b', 'c'], new Set(['b', 'c', 'a'])) === 'a', 'host = rank 1')
ok(matchHost(['a', 'b', 'c'], new Set(['c', 'b'])) === 'b', 'host leaves: the next rank hosts')
ok(matchHost(['a'], new Set()) === null, 'empty room: no host')

// ── a two-keeper match on two clients ──
function client(meId: string) {
  const m = seatMatch(c, grids, climb, 4, [], 0)
  const base = m.bots.map(b => ({ ...b }))
  const a = newArena(m, c.floors, meId)
  return { m, a, base }
}
const names = new Map([['A', 'Ann'], ['B', 'Bo']])
{
  const { m, a, base } = client('A')
  ok(a.me === null && m.bots.every(b => b.bot) && m.bots.length === 16, 'before any seat: 16 bots, no keeper body')
  const seats = seatKeepers([K('A', 1, 0), K('B', 2, 1)], 4)
  const ch = takeSeats(a, base, seats, names, 'A')
  ok(ch.length === 2 && a.me?.id === 'A' && !a.me.bot && a.me.squad === 0, 'my seat: the slot is my keeper body (squad 0)')
  const B = m.bots[slotOf(seats.get('B')!)]
  ok(!B.bot && B.id === 'B' && B.squad === 1 && B.name === 'Bo', 'a peer keeper takes a seat too')
  ok(!a.vit.has(base[slotOf(seats.get('B')!)].id) && a.vit.size === 14, 'the bots that stepped aside have no vitals')
  ok(takeSeats(a, base, seats, names, 'A').length === 0, 'the same seats again: nothing changes')
  // B leaves: its seat is its bot again, fresh, where B last stood
  B.x += 3
  const back = takeSeats(a, base, seatKeepers([K('A', 1, 0)], 4), names, 'A')
  const nb = m.bots[slotOf(seats.get('B')!)]
  ok(back.length === 1 && nb.bot && nb.id === base[slotOf(seats.get('B')!)].id && a.vit.get(nb.id)!.hp === BODY_HP && nb.x === B.x, 'a keeper leaves: its bot is back where it stood')
}

// ── sections ──
{
  const y1 = c.floors[0].y, y2 = c.floors[1].y
  ok(sectionOf(F, c.cx - 10, y1, c.cz - 10) === 'L1.NW' && sectionOf(F, c.cx + 10, y1, c.cz + 10) === 'L1.SE' && sectionOf(F, c.cx + 10, y1, c.cz - 10) === 'L1.NE', 'City quarters')
  ok(sectionOf(F, c.cx - 10, y2, c.cz + 10) === 'L2.SW', 'Dawn quarters')
  ok(sectionOf(F, c.cx, c.floors[2].y, c.cz) === 'L3' && sectionOf(F, c.cx, c.floors[3].y, c.cz) === 'V', 'the Throne and the Vault are one section each')
  ok(sectionOutside(F, c.cx + 5, y1, c.cz - 10, 'L1.NW') === 5 && sectionOutside(F, c.cx - 5, y1, c.cz - 5, 'L1.NW') === 0, 'outside: metres past the quarter line')
  ok(sectionOutside(F, c.cx - 5, y2, c.cz - 5, 'L1.NW') > 1e6, 'another floor is far')
  const order = ['A', 'B']
  let o = stepSections({}, [{ id: 'A', x: c.cx - 50, y: y1, z: c.cz - 50 }, { id: 'B', x: c.cx + 50, y: y1, z: c.cz + 50 }], order, F)
  ok(o.owners['L1.NW'] === 'A' && o.owners['L1.SE'] === 'B', 'each keeper owns the section it stands in')
  // B walks into A's section: first in keeps it
  o = stepSections(o.owners, [{ id: 'A', x: c.cx - 50, y: y1, z: c.cz - 50 }, { id: 'B', x: c.cx - 10, y: y1, z: c.cz - 10 }], order, F)
  ok(o.owners['L1.NW'] === 'A', 'first in keeps a section')
  ok(o.owners['L1.SE'] === 'B', 'just over the line: B still holds the SE (the margin)')
  // A goes up the stairs (another floor): handover to B, still in it
  o = stepSections(o.owners, [{ id: 'A', x: c.cx - 50, y: y2, z: c.cz - 50 }, { id: 'B', x: c.cx - 40, y: y1, z: c.cz - 40 }], order, F)
  ok(o.owners['L1.NW'] === 'B' && o.handovers.some(h => h.zone === 'L1.NW' && h.from === 'A' && h.to === 'B' && h.why === 'left'), 'owner leaves: handover to the keeper still in it')
  ok(o.owners['L2.NW'] === 'A', 'and A owns where it went')
  // A drops off the roster: gone
  o = stepSections(o.owners, [{ id: 'B', x: c.cx - 40, y: y1, z: c.cz - 40 }], ['B'], F)
  ok(!('L2.NW' in o.owners) && o.handovers.some(h => h.zone === 'L2.NW' && h.why === 'gone' && h.to === null), 'an owner who leaves the match: its section empties')
  ok(botRunner(F, o.owners, 'H', { x: c.cx - 40, y: y1, z: c.cz - 40 }) === 'B' && botRunner(F, o.owners, 'H', { x: c.cx + 40, y: y1, z: c.cz + 40 }) === 'H', 'a bot: its section owner runs it, else the host')
  ok(ZONE_MARGIN > 0, 'margin')
}

// ── the wire: bots ──
{
  const A = client('A'), B = client('B')
  const seats = seatKeepers([K('A', 1, 0), K('B', 2, 1)], 4)
  takeSeats(A.a, A.base, seats, names, 'A'); takeSeats(B.a, B.base, seats, names, 'B')
  const aRuns = (b: CrucibleBot) => b.bot, bRuns = () => false   // A runs every bot (host); B none
  for (let i = 0; i < 300; i++) { stepSquads(A.m, 0.1, aRuns); stepSquads(B.m, 0.1, bRuns) }
  const moved = A.m.bots.filter(b => b.bot && b.walked > 1).length
  ok(moved > 5 && B.m.bots.every(b => b.walked === 0), 'the runner steps its bots; the other client steps none')
  const bot = A.m.bots.find(b => b.bot && b.walked > 1)!; A.a.vit.get(bot.id)!.hp = 61.5
  const wire = JSON.parse(JSON.stringify({ b: encodeBots(A.a, aRuns) }))
  ok(wire.b.length === 14 && JSON.stringify(wire).length < 2048, `a snapshot of 14 bots fits the relay's 2 KB (${JSON.stringify(wire).length} B)`)
  ok(applyBots(B.a, wire.b, bRuns) === 14, 'the other client applies all 14')
  const twin = B.m.bots.find(b => b.id === bot.id)!
  ok(Math.abs(twin.x - bot.x) < 0.01 && Math.abs(twin.z - bot.z) < 0.01 && B.a.vit.get(bot.id)!.hp === 61.5 && twin.mode === bot.mode && twin.ri === bot.ri, 'position, hp, mode, route index carried')
  ok(applyBots(A.a, wire.b, aRuns) === 0, 'a runner never takes another word for its own bots')
  ok(applyBots(B.a, [[0, 'x']], bRuns) === 0 && applyBots(B.a, 'junk', bRuns) === 0, 'junk rows dropped')
  // handover: B adopts a roaming bot and steps it from there
  const r = B.m.bots.find(b => b.bot && b.mode === 'roam')
  if (r) { r.leg = [{ x: 1e6, y: 0, z: 1e6 }]; r.li = 0; adoptBot(r); ok(r.leg.length === 0 && r.legsLeft >= 1, 'adopted roam: a fresh leg from where it stands') } else ok(true, 'no roamer to adopt')
  const x0 = B.m.bots.filter(b => b.bot).map(b => b.walked)
  for (let i = 0; i < 100; i++) stepSquads(B.m, 0.1, b => b.bot)
  ok(B.m.bots.filter(b => b.bot).some((b, i) => b.walked > x0[i] + 1), 'the new runner moves them on')
}

// ── the wire: blows between keepers ──
function duel(wishB: number) {
  const A = client('A'), B = client('B')
  const seats = seatKeepers([K('A', 1, 0), K('B', 2, wishB)], 4)
  takeSeats(A.a, A.base, seats, names, 'A'); takeSeats(B.a, B.base, seats, names, 'B')
  const y = c.floors[0].y
  for (const cl of [A, B]) {
    const a = cl.m.bots.find(b => b.id === 'A')!, b = cl.m.bots.find(b => b.id === 'B')!
    a.x = c.cx; a.y = y; a.z = c.cz; b.x = c.cx + 10; b.y = y; b.z = c.cz; a.level = b.level = 0
    for (const o of cl.m.bots) if (o.bot) { o.x += 500; o.z += 500 }   // bots out of the line
  }
  return { A, B }
}
const relay = (from: Arena, to: Arena, fromId: string, toRuns: (b: CrucibleBot) => boolean) => {
  const hs = decodeHits(JSON.parse(JSON.stringify(encodeHits(from.out)))); from.out = []
  return hs.map(h => takeNetHit(to, h, fromId, toRuns))
}
{
  const { A, B } = duel(1)
  A.a.runs = b => b.bot; B.a.runs = () => false
  const hit = arenaRound(A.a, c.cx + 0.5, c.floors[0].y + 1, c.cz, c.cx + 11, c.floors[0].y + 1, c.cz, 18, 36, 'repeater')
  ok(hit && A.a.out.length === 1 && A.a.out[0].on === 'B' && A.a.keeperBlows.length === 0, "A's round at B: a blow goes OUT (not into A's own keeper)")
  const got = relay(A.a, B.a, 'A', () => false)
  const blows = takeKeeperBlows(B.a)
  ok(got[0] === 'me' && blows.length === 1 && blows[0].by === 'A' && blows[0].raw > 0 && B.a.lastBy === 'A', "B takes A's blow into its own keeper path (hurtKeeper)")
  // spoof: C says it is A's blow
  arenaRound(A.a, c.cx + 0.5, c.floors[0].y + 1, c.cz, c.cx + 11, c.floors[0].y + 1, c.cz, 18, 36, 'repeater')
  ok(relay(A.a, B.a, 'C', () => false)[0] === null && takeKeeperBlows(B.a).length === 0, "a client never speaks for another keeper's blow")
  // a blow at a down keeper is not taken
  B.a.me!.down = true
  ok(takeNetHit(B.a, { on: 'B', by: 'A', raw: 5, src: { kind: 'gun', id: 'repeater' } }, 'A', () => false) === null, 'a down keeper takes nothing')
  B.a.me!.down = false
  ok(decodeHits({ h: [['B', 'A', NET_HIT_MAX + 1, 'g', 'repeater'], ['B', 'A', -1, 'g', 'x'], ['B', 'A', 3, 'z', 'x'], 'junk'] }).length === 0, 'junk / huge / negative blows dropped')
}
{
  const { A, B } = duel(0)   // same squad
  A.a.runs = b => b.bot; B.a.runs = () => false
  const hit = arenaRound(A.a, c.cx + 0.5, c.floors[0].y + 1, c.cz, c.cx + 11, c.floors[0].y + 1, c.cz, 18, 36, 'repeater')
  ok(!hit && A.a.out.length === 0, 'same squad: my round passes through my mate (no friendly fire)')
  ok(takeNetHit(B.a, { on: 'B', by: 'A', raw: 5, src: { kind: 'gun', id: 'repeater' } }, 'A', () => false) === null && takeKeeperBlows(B.a).length === 0, 'same squad: a blow off the wire is refused too')
}
{
  // a bot another client runs: my round goes out to it; its runner takes it (hurtBot), a bot I do not run is never hurt here
  const { A, B } = duel(1)
  A.a.runs = () => false; B.a.runs = b => b.bot
  const foeA = A.m.bots.find(b => b.bot && b.squad === 2)!, foeB = B.m.bots.find(b => b.id === foeA.id)!
  for (const f of [foeA, foeB]) { f.x = c.cx - 4; f.y = c.floors[0].y; f.z = c.cz + 1; f.level = 0 }
  hurtBody(A.a, A.a.me!, foeA, 9, { kind: 'gun', id: 'repeater' })
  ok(A.a.vit.get(foeA.id)!.hp === BODY_HP && A.a.vit.get(foeA.id)!.skin === 40 && A.a.out.length === 1, 'a bot I do not run: not hurt here, the blow goes out')
  const got = relay(A.a, B.a, 'A', b => b.bot)
  const v = B.a.vit.get(foeA.id)!
  ok(got[0] === 'bot' && v.skin < 40, "its runner takes it through hurtBot (the skin first)")
  ok(takeNetHit(A.a, { on: foeA.id, by: 'B', raw: 5, src: { kind: 'gun', id: 'repeater' } }, 'B', () => false) === null, 'a client that does not run the bot ignores a blow on it')
  // the runner's bots shoot remote keepers through the wire too
  for (let i = 0; i < 400 && !B.a.out.some(h => h.on === 'A'); i++) stepArena(B.a, 0.1)
  ok(B.a.out.some(h => h.on === 'A' && h.by === foeA.id), "a runner's bot shooting a peer keeper: the blow goes out to that keeper")
  ok(relay(B.a, A.a, 'B', () => false).includes('me'), 'and that keeper takes a bot blow its runner sent')
}

// ── the ledger ──
{
  const { m } = client('A')
  const l = newLedger(4)
  tallyLedger(l, m, 4)
  ok(l.alive.join() === '4,4,4,4' && l.winner === -1, 'all standing: no winner')
  for (const b of m.bots) if (b.squad !== 2) b.down = true
  tallyLedger(l, m, 4)
  ok(l.alive.join() === '0,0,4,0' && l.winner === 2, 'one squad left: it wins')
  noteFall(l, 'x', 'A'); noteFall(l, 'x', 'B'); noteFall(l, 'y', 'A')
  ok(l.fell.x === 'A' && l.kills.A === 2 && !l.kills.B, 'a fall counts once, to the first word')
  const d = decodeLedger(JSON.parse(JSON.stringify(l)))
  ok(!!d && d.winner === 2 && d.kills.A === 2, 'the ledger crosses the wire')
  ok(decodeLedger({}) === null && decodeMe({ s: 'x' }) === null, 'junk ledger / word dropped')
  const one = newLedger(1); tallyLedger(one, client('A').m, 1)
  ok(one.winner === -1, 'a one-squad match never has a winner')
  ok(decodeMe({ s: 5, w: 1, hp: 40, d: 1, by: 'A' })?.down === true, "a keeper's word")
}

console.log(`crucible-match: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  ✗', f)
if (fails.length) process.exit(1)
