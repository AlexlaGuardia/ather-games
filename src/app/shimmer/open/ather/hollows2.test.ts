// npx tsx src/app/shimmer/open/ather/hollows2.test.ts
// BETA M358 s1 (?hollows2=1): the Hollows pass. Behaviour asserts (surge, flank, rise, reach + readable tell, lead, pack) and
// the newborn's pack fight in the offline sim (wilds-sim.ts) against the targets in docs/combat/m358-hollows-pass.md.
import { newCombat, spawnHollow, spawnCrawler, stepCombat, groupPack, populate, walkerOf, asHollowKind, SHAMBLER, FLOATER, POOLER, type Combat, type Hollow, type HollowKind } from './combat'
const walkerOfMass = (m: number) => walkerOf({ kind: 'pooler', mass: m } as Hollow)
import { H2, HOLLOWS2_DEFAULT, hollows2On, h2Walker, h2Stray, h2EaseSink, sinkOf } from './hollows2'
import { CHAMP2 } from './champ2'
import { encodeSnap, applySnap, type NetHollow } from '../shared/fight-share'
import { encodeRows, decodeRows, applyRows, type ZHollow } from '../shared/zone-fight'
import { FLAT, packFight, broodFight } from './wilds-sim'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const DT = 1 / 60
const on = (c: Combat) => { c.hollows2 = true; return c }

// (1) the flag: ON by default since 12-02 (Alex: on for every player); ?hollows2=0 turns it off for one page
ok(HOLLOWS2_DEFAULT === true && hollows2On('') && hollows2On('?champ2=1') && hollows2On('?hollows2=2'), 'M358 flip 12-02: the shipped default is ON (bare url = the pass)')
ok(hollows2On('?hollows2=1') && !hollows2On('?hollows2=0') && !hollows2On('', false) && hollows2On('?hollows2=1', false), '?hollows2=1 / =0 force it either way')

// (2) THE SURGE: inside surgeR a chasing walker closes faster than the flag-off one (same seed, same start, 12 m out)
{
  const run = (flag: boolean) => { const c = newCombat(5); if (flag) on(c); const h = spawnHollow(c, FLAT, 0, 12); h.state = 'chase'; for (let i = 0; i < 60; i++) stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT); return 12 - Math.hypot(h.x, h.z) }
  const off = run(false), onn = run(true)
  ok(onn > off * 1.35, `the surge: 1 s at 12 m closes ${onn.toFixed(2)} m flag on vs ${off.toFixed(2)} m off`)
}

// (3) THE FLANK: a roused pack of four, 22 m out, comes UP round the keeper on spread bearings (the rise puts each on its own
// flank), not down one line
const spread = (flag: boolean) => {
  const c = newCombat(9); if (flag) on(c)
  const ids = [0, 1, 2, 3].map(i => { const h = spawnHollow(c, FLAT, 22 + (i % 2), (i - 1.5) * 1.2); h.state = 'chase'; return h.id })
  groupPack(c, ids)
  for (let i = 0; i < 120; i++) stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT)
  const b = c.hollows.map(h => Math.atan2(h.x, h.z)).sort((a, b) => a - b)
  return ((b[b.length - 1] - b[0]) * 180) / Math.PI
}
{
  const off = spread(false), onn = spread(true)
  ok(onn > 120, `the flank: a pack of four spans ${onn.toFixed(0)} deg round the keeper (> 120)`)
  ok(off < 30, `control: flag off it comes down one line (${off.toFixed(0)} deg)`)
}

// (4) THE RISE: a walker on the keeper but 30 m out sinks (its tell), then comes up inside riseR, harmless while it rises
{
  const c = on(newCombat(3)), h = spawnHollow(c, FLAT, 0, 30); h.state = 'chase'
  const mate = spawnHollow(c, FLAT, 60, 60); mate.state = 'wander'; groupPack(c, [h.id, mate.id])   // s2: a pack member (a stray rises its own way, (9))
  let sank = false, t = 0
  for (; t < H2.sinkT + H2.riseT + 0.2; t += DT) { stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT); if (h.y < -1) sank = true }
  const d = Math.hypot(h.x, h.z)
  ok(sank, 'the rise: it went down into the ground first')
  ok(d >= H2.riseR[0] - 0.5 && d <= H2.riseR[1] + 0.5 && h.y === 0, `and came up ${d.toFixed(1)} m from the keeper, standing (y ${h.y.toFixed(2)})`)
  ok(h.rose === true, 'it rises once (rose set)')
  const u = newCombat(3), g = spawnHollow(u, FLAT, 0, 30); g.state = 'chase'
  for (let i = 0; i < 100; i++) stepCombat(u, FLAT, { x: 0, y: 0, z: 0 }, DT)
  ok(Math.hypot(g.x, g.z) > 24, 'control: flag off it walks in from 30 m')
  // a pooler never rises (it pools on drained ground; the rise is a walker's)
  const p = on(newCombat(3)), q = spawnHollow(p, FLAT, 0, 30, 'pooler'); q.state = 'chase'
  for (let i = 0; i < 100; i++) stepCombat(p, FLAT, { x: 0, y: 0, z: 0 }, DT)
  ok(q.rise === undefined && !q.rose && Math.hypot(q.x, q.z) > 20, 'a pooler does not rise')
}

// (5) THE REACH + THE TELL: longer lunge, LONGER windup (readable), and never more than maxWinding at once
{
  const W = h2Walker(SHAMBLER)
  ok(W.lungeRange > SHAMBLER.lungeRange && W.lungeSpeed * W.lungeTime > SHAMBLER.lungeSpeed * SHAMBLER.lungeTime, 'the lunge reaches further')
  ok(W.windup > SHAMBLER.windup, `and its windup is longer (${W.windup.toFixed(2)} s vs ${SHAMBLER.windup}): the tell reads`)
  ok(W.damage === SHAMBLER.damage && W.hp === SHAMBLER.hp, 'hp and damage untouched (guns = damage)')
  const c = on(newCombat(4)); c.keeper.hp = 1e6; c.keeper.maxHp = 1e6
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, h = spawnHollow(c, FLAT, Math.sin(a) * 2.4, Math.cos(a) * 2.4); h.state = 'chase' }
  let most = 0
  for (let i = 0; i < 600; i++) { stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT); most = Math.max(most, c.hollows.filter(h => h.state === 'windup' || h.state === 'lunge').length) }
  ok(most <= 2 && most >= 1, `five round the keeper: at most ${most} wind up at once (<= 2, the design number)`)
  const u = newCombat(4); u.keeper.hp = 1e6; u.keeper.maxHp = 1e6
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, h = spawnHollow(u, FLAT, Math.sin(a) * 2.4, Math.cos(a) * 2.4); h.state = 'chase' }
  let uMost = 0
  for (let i = 0; i < 120; i++) { stepCombat(u, FLAT, { x: 0, y: 0, z: 0 }, DT); uMost = Math.max(uMost, u.hollows.filter(h => h.state === 'windup' || h.state === 'lunge').length) }
  ok(uMost >= 4, `control: flag off all of them wind up together (${uMost})`)
}

// (6) THE LEAD: a flit's spit at a keeper walking sideways is aimed ahead of them, flag off at where they stand
const spitAim = (flag: boolean) => {
  const c = newCombat(2); if (flag) on(c)
  const h = spawnHollow(c, FLAT, 0, 12, 'floater'); h.state = 'charge'; h.t = 0.2; h.shots = 1
  const feet = { x: 0, y: 0, z: 0 }
  for (let i = 0; i < 30 && !c.spits.length; i++) { feet.x += 4 * DT; stepCombat(c, FLAT, feet, DT) }
  const p = c.spits[0]
  return p ? Math.atan2(p.vx, -p.vz) - Math.atan2(feet.x - h.x, -(feet.z - h.z)) : NaN
}
{
  const off = spitAim(false), onn = spitAim(true)
  ok(Math.abs(off) < 0.02, `control: flag off it spits at where the keeper is (${off.toFixed(3)} rad off)`)
  ok(onn > 0.1, `the lead: flag on it spits ahead of a keeper walking +x (${onn.toFixed(3)} rad ahead)`)
}

// (7) THE PACK: populate makes 4-6 to a pack, up to two flits (flag off: PACK's 3-5, one)
{
  const c = on(newCombat(41)); populate(c, FLAT, 0, 0, 40)
  const packs = new Map<number, { n: number; f: number }>()
  for (const h of c.hollows) if (h.pack) { const p = packs.get(h.pack) ?? { n: 0, f: 0 }; p.n++; if (h.kind === 'floater') p.f++; packs.set(h.pack, p) }
  const vs = [...packs.values()]
  ok(vs.length >= 3 && vs.every(p => p.n <= H2.pack.max && p.f <= H2.pack.floaters), `packs of <= ${H2.pack.max}, <= ${H2.pack.floaters} flits (${vs.map(p => `${p.n}/${p.f}`).join(' ')})`)
  ok(vs.some(p => p.n >= 5), 'and some are bigger than flag-off packs allow (5+)')
}

// (8) THE NEWBORN'S PACK FIGHT (wilds-sim's newcomer bot, default Repeater): the M358 target band
const fight = (flag: boolean, kinds: HollowKind[], n: number) => {
  let taken = 0, died = 0, hit = 0
  for (let s = 1; s <= n; s++) {
    let k = 0
    const r = packFight(s, kinds, (c, ids) => { if (flag) c.hollows2 = true; groupPack(c, ids); let hp = c.keeper.hp
      Object.defineProperty(c.keeper, 'hp', { get: () => hp, set: (v: number) => { if (v < hp) k++; hp = v }, configurable: true }) })
    taken += r.taken; if (r.died) died++; if (k) hit++
  }
  return { taken: taken / n, died, hit }
}
{
  const P: HollowKind[] = ['shambler', 'shambler', 'shambler', 'shambler', 'floater'], N = 60
  const off = fight(false, P, N), onn = fight(true, P, N)
  console.log(`  pack 4 walkers + 1 flit, ${N} fights: off taken ${off.taken.toFixed(1)} died ${off.died} hit ${off.hit} | on taken ${onn.taken.toFixed(1)} died ${onn.died} hit ${onn.hit}`)
  ok(off.taken < 3 && off.died === 0, `before (flag off): a pack costs the newborn ${off.taken.toFixed(1)} hp (the easy fight the testers found)`)
  ok(onn.taken >= 25 && onn.taken <= 50, `after: a pack costs ${onn.taken.toFixed(1)} hp of 100 (target 25-50)`)
  ok(onn.died <= N * 0.1, `deaths rare: ${onn.died}/${N} (<= 10%)`)
  ok(onn.hit >= N * 0.75, `something lands in most fights: ${onn.hit}/${N}`)
}
// (9) BETA M358 s2, THE STRAY: a walker alone in fact sinks from nearer (riseFar 9, not 15), comes up CLOSE (stray.riseR) and springs
{
  const c = on(newCombat(3)), h = spawnHollow(c, FLAT, 0, 12); h.state = 'chase'
  ok(h2Stray(c, h), 'a lone walker is a stray')
  const two = on(newCombat(3)), a = spawnHollow(two, FLAT, 0, 12), b = spawnHollow(two, FLAT, 3, 12); a.state = b.state = 'chase'
  ok(!h2Stray(two, a), 'two loose walkers on the keeper together are not strays')
  let sank = false, minD = 99
  for (let t = 0; t < H2.sinkT + H2.stray.riseT + 0.6; t += DT) { stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT); if (h.y < -1) sank = true; if (h.rise === undefined && h.rises) minD = Math.min(minD, Math.hypot(h.x, h.z)) }
  ok(sank && h.rises === 1, `a stray 12 m out sinks (rises ${h.rises})`)
  ok(minD <= H2.stray.riseR[1] + 0.3, `and comes up close: ${minD.toFixed(1)} m (<= ${H2.stray.riseR[1]})`)
  const u = on(newCombat(3)), g = spawnHollow(u, FLAT, 0, 12); g.state = 'chase'; const m2 = spawnHollow(u, FLAT, 60, 60); m2.state = 'wander'; groupPack(u, [g.id, m2.id])
  for (let i = 0; i < 60; i++) stepCombat(u, FLAT, { x: 0, y: 0, z: 0 }, DT)
  ok(!g.rises, 'control: a pack member at 12 m does not sink (riseFar 15)')
}
// (10) the newborn's lone-walker fight: a stray is a nuisance, not free (flag off: nothing lands)
const strayFight = (flag: boolean, kinds: HollowKind[], n: number) => fight(flag, kinds, n)
{
  const N = 60, off = strayFight(false, ['shambler'], N), onn = strayFight(true, ['shambler'], N)
  console.log(`  lone walker, ${N} fights: off taken ${off.taken.toFixed(1)} hit ${off.hit} | on taken ${onn.taken.toFixed(1)} died ${onn.died} hit ${onn.hit}`)
  ok(off.hit === 0, 'before: a lone walker never lands')
  ok(onn.hit >= N * 0.25 && onn.taken >= 3 && onn.taken <= 15 && onn.died === 0, `after: it lands in ${onn.hit}/${N} fights for ${onn.taken.toFixed(1)} hp (25%+, 3-15 hp, no deaths)`)
}
// (11) THE BROOD: a pooler hit back to stagger keeps on the keeper (flag off it goes back to wandering past its notice range)
{
  const keep = (flag: boolean) => { const c = newCombat(6); if (flag) on(c); const h = spawnHollow(c, FLAT, 0, 25, 'pooler'); h.state = 'stagger'; h.t = 0.01; stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT); return h.state as string }
  ok(keep(true) === 'chase' && keep(false) === 'wander', `a pooler at 25 m after a stagger: on ${keep(true)}, off ${keep(false)}`)
  const wake = (flag: boolean) => { const c = newCombat(6); if (flag) on(c); const a = spawnHollow(c, FLAT, 0, 22, 'pooler'), b = spawnHollow(c, FLAT, 4, 26, 'pooler'); a.state = 'chase'; b.state = 'wander'; stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT); return b.state as string }
  ok(wake(true) === 'chase' && wake(false) === 'wander', `a brood wakes together (on ${wake(true)}, off ${wake(false)})`)
  const W1 = h2Walker(walkerOfMass(1), 1), W3 = h2Walker(walkerOfMass(3), 3)
  ok(W3.chaseSpeed >= W1.chaseSpeed * 0.99, `a pooled body keeps its pace (${W3.chaseSpeed.toFixed(2)} vs ${W1.chaseSpeed.toFixed(2)})`)
}
// (12) THE RISE ON THE WIRE: the host's sink depth rides the snapshot (and the zone row); a guest's copy goes under and comes up
{
  const host = on(newCombat(3)), h = spawnHollow(host, FLAT, 0, 30); h.state = 'chase'
  for (let i = 0; i < 30; i++) stepCombat(host, FLAT, { x: 0, y: 0, z: 0 }, DT)   // half a second into its sink
  ok(sinkOf(h) > 0.5, `the host's Hollow is ${sinkOf(h)} m under`)
  const snap = encodeSnap(host, { x: 0, z: 0 }), row = snap.h.find(r => r[0] === h.id)!
  ok(row.length === 10 && row[9] === sinkOf(h), `its snapshot row carries the depth (${JSON.stringify(row)})`)
  const guest = newCombat(4); guest.remote = true
  applySnap(guest, FLAT, snap)
  const g = guest.hollows.find(q => q.id === h.id) as NetHollow
  for (let i = 0; i < 30; i++) stepCombat(guest, FLAT, { x: 0, y: 0, z: 0 }, DT)
  ok(g.y < -0.4, `the guest's copy is drawn under its ground (y ${g.y.toFixed(2)})`)
  const plain = newCombat(3), p = spawnHollow(plain, FLAT, 0, 5); p.state = 'chase'
  ok(encodeSnap(plain, { x: 0, z: 0 }).h[0].length === 8, 'control: a standing walker\'s row is the M28 row (8 long)')
  // the deep spot jump: under SINK_SNAP the guest moves it at once, no slide
  const n = { ...g, nx: 40, nz: 40, nsink: 1.9, sink: 1.9 } as NetHollow; h2EaseSink(n, DT)
  ok(n.x === 40 && n.z === 40, 'a guest copy deep under takes its rise spot at once')
  for (let i = 0; i < 200; i++) stepCombat(host, FLAT, { x: 0, y: 0, z: 0 }, DT)
  applySnap(guest, FLAT, encodeSnap(host, { x: 0, z: 0 }))
  for (let i = 0; i < 60; i++) stepCombat(guest, FLAT, { x: 0, y: 0, z: 0 }, DT)
  ok(Math.abs(g.y) < 0.05 && g.sink === undefined, `after the rise the guest's copy stands (y ${g.y.toFixed(2)})`)
  // zone rows (?bubbles=1): an 11-long row unless sinking; a 12-long one decodes, a bad depth does not
  const zr = encodeRows([h as ZHollow]), zs = encodeRows([p as ZHollow])
  ok(zs[0].length === 11, 'control: a standing Hollow\'s zone row is the M348 row')
  const deep = { ...h, sink: 1.2 } as ZHollow, dr = encodeRows([deep])
  ok(dr[0].length === 12 && decodeRows({ h: dr }).length === 1 && decodeRows({ h: [[...dr[0].slice(0, 11), 9]] }).length === 0, 'a sinking zone row carries its depth; a wild depth is refused')
  const zg = newCombat(5); zg.bubbles = true
  applyRows(zg, FLAT, 'host', decodeRows({ h: dr }), false, 0)
  ok((zg.hollows[0] as ZHollow).nsink === 1.2, 'the zone guest takes the runner\'s depth')
  void zr
}
// (13) M358 s3/s4 THE RENAME: the pooler's code kind was 'crawler'. In code 'crawler' now means ONLY the champion's shed (s4 dropped the
// s3 alias): no kind string reads as one. The wire sends the kind's INDEX, so an older peer's row (index 2, a mass) still decodes as
// a pooler of that mass on both paths (party snapshot + zone rows)
{
  ok(asHollowKind('crawler') === 'shambler' && asHollowKind('pooler') === 'pooler' && asHollowKind('floater') === 'floater' && asHollowKind('nope') === 'shambler', `no alias: 'crawler' is no kind (${asHollowKind('crawler')}), unknown -> walker`)
  const c = newCombat(9), h = spawnHollow(c, FLAT, 0, 10, 'crawler' as HollowKind)
  ok(h.kind === 'shambler' && !h.shed && h.mass === undefined, `a 'crawler' kind string spawns a plain walker, never a pooler (${h.kind})`)
  const p = spawnHollow(c, FLAT, 0, 12, 'pooler')
  const old = [7, 2, 1, 2, 0, 240, 240, 1, 2] as Parameters<typeof applySnap>[2]['h'][number]   // an older host's row: id 7, kind 2, mass 2
  const g = newCombat(4); g.remote = true; applySnap(g, FLAT, { h: [old] })
  ok(g.hollows[0]?.kind === 'pooler' && g.hollows[0]?.mass === 2, `an older peer's party row (kind index 2) decodes as a pooler (${g.hollows[0]?.kind}, mass ${g.hollows[0]?.mass})`)
  const zr = encodeRows([{ ...p, mass: 3 } as ZHollow])
  ok(zr[0][1] === 2, `the zone row still sends index 2 for a pooler (${zr[0][1]})`)
  const zg = newCombat(5); zg.bubbles = true; applyRows(zg, FLAT, 'host', decodeRows({ h: zr }), false, 0)
  ok(zg.hollows[0]?.kind === 'pooler' && zg.hollows[0]?.mass === 3, `a zone row decodes as a pooler of its mass (${zg.hollows[0]?.kind}, ${zg.hollows[0]?.mass})`)
}
// (14) M358 s4 (Magii f4c3c2f CORRECTED: the brood is the CRAWLERS'): POOLERS NEVER FUSE under the pass. Two that bump off drained ground
// stay two; on drained ground they pool as M120 made them, and never take a form
{
  const two = (flag: boolean) => { const c = newCombat(21); if (flag) c.hollows2 = true; spawnHollow(c, FLAT, 0, 30, 'pooler'); spawnHollow(c, FLAT, 0.3, 30, 'pooler'); stepCombat(c, FLAT, { x: 0, y: 0, z: -60 }, DT); return c.hollows }
  ok(two(true).length === 2 && two(false).length === 2, `poolers that bump off drained ground stay two (pass on ${two(true).length}, off ${two(false).length})`)
  const c = on(newCombat(22)); c.drained = () => true
  for (let i = 0; i < 3; i++) spawnHollow(c, FLAT, i * 0.05, 30, 'pooler')
  for (let i = 0; i < 6; i++) stepCombat(c, FLAT, { x: 0, y: 0, z: -60 }, DT)
  ok(c.hollows.length === 1 && c.hollows[0].mass === 3 && !c.hollows[0].form && !c.hollows[0].lurch, `on drained ground 3 poolers pool (M120) and never form (mass ${c.hollows[0]?.mass}, form ${c.hollows[0]?.form})`)
  const sees = (d: number) => { const c = on(newCombat(23)); const h = spawnHollow(c, FLAT, 0, d, 'pooler'); for (let i = 0; i < 3; i++) stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT); return h.state }
  ok(sees(5) === 'chase', `a pooler is no near-sighted bit any more: at 5 m it is on the keeper (${sees(5)})`)
}
// (15) M358 s4 THE CRAWLERS FUSE: near-sighted bits, an aimless roam, a bump = one body (hp summed), 3 = it evolves (stalker), 6 = the
// FINAL FORM (warden), which fuses no further
{
  const mk = (flag: boolean, node2 = 'n1') => { const c = newCombat(21); if (flag) c.hollows2 = true; spawnCrawler(c, FLAT, 0, 30, 'n1'); spawnCrawler(c, FLAT, 0.3, 30, node2); stepCombat(c, FLAT, { x: 0, y: 0, z: -60 }, DT); return c }
  const F = mk(true), O = mk(false), X = mk(true, 'n2')
  ok(F.hollows.length === 1 && F.hollows[0].mass === 2 && F.hollows[0].hp === 2 * CHAMP2.crawler.hp && F.hollows[0].shed === 'n1', `two crawlers bump and fuse: ${F.hollows.length} body, mass ${F.hollows[0]?.mass}, hp ${F.hollows[0]?.hp}`)
  ok(O.hollows.length === 2, `control: flag off (champ2 alone) they stay two (${O.hollows.length})`)
  ok(X.hollows.length === 2, `two champions' crawlers do not fuse (${X.hollows.length})`)
  ok((F.hollows[0].lurch ?? 0) > 0 && F.hollows[0].state === 'stagger', `the fuse lurches (${F.hollows[0].lurch?.toFixed(2)} s, ${F.hollows[0].state})`)
  const at = (m: number) => { const c = on(newCombat(22)); for (let i = 0; i < m; i++) spawnCrawler(c, FLAT, i * 0.05, 30, 'n1'); for (let i = 0; i < 8; i++) stepCombat(c, FLAT, { x: 0, y: 0, z: -60 }, DT); return c.hollows }
  const h2s = at(2), h3 = at(3), h6 = at(6), h7 = at(7)
  ok(h2s.length === 1 && !h2s[0].form, `2 fused: still a bit (${h2s[0]?.form})`)
  ok(h3.length === 1 && h3[0].mass === 3 && h3[0].form === 'stalker', `3 fused = it evolves, the stalker (mass ${h3[0]?.mass}, ${h3[0]?.form})`)
  ok(h6.length === 1 && h6[0].mass === 6 && h6[0].form === 'warden', `6 fused = the final form, the warden (mass ${h6[0]?.mass}, ${h6[0]?.form})`)
  ok(Math.max(...h7.map(h => h.mass ?? 1)) === 6 && h7.length === 2, `the final form fuses no further: 7 -> ${h7.map(h => h.mass ?? 1).join('+')}`)
  const Ws = walkerOf(h3[0]), Ww = walkerOf(h6[0])
  ok(Ws.notice === SHAMBLER.notice && Ws.damage > SHAMBLER.damage && Ws.chaseSpeed > SHAMBLER.chaseSpeed, `a stalker walks as a walker, taut (dmg ${Ws.damage}, pace ${Ws.chaseSpeed.toFixed(2)})`)
  ok(Ww.damage > Ws.damage && Ww.chaseSpeed < SHAMBLER.chaseSpeed && Ww.hitReach > SHAMBLER.hitReach, `a final form sags and hits hard (dmg ${Ww.damage}, pace ${Ww.chaseSpeed.toFixed(2)}, reach ${Ww.hitReach.toFixed(2)})`)
  // near-sighted: a lone crawler bit at 5 m keeps wandering, at 3.5 m it commits; flag off (champ2 alone) it lands on the keeper
  const sees = (flag: boolean, d: number) => { const c = newCombat(23); if (flag) c.hollows2 = true; const h = spawnCrawler(c, FLAT, 0, d, 'n1'); for (let i = 0; i < 3; i++) stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT); return h.state }
  ok(sees(true, 5) === 'wander' && sees(true, 3.5) === 'chase', `near-sight: a crawler at 5 m ${sees(true, 5)}, at 3.5 m ${sees(true, 3.5)}`)
  ok(sees(false, 15) === 'chase', `control: flag off a crawler lands on the keeper (${sees(false, 15)})`)
  { const c = on(newCombat(24)), h = spawnCrawler(c, FLAT, 0, 3, 'n1'); stepCombat(c, FLAT, { x: 0, y: 0, z: 0 }, DT)
    for (let i = 0; i < 400; i++) stepCombat(c, FLAT, { x: 0, y: 0, z: -30 - i * 0.02 }, DT)
    ok(h.state !== 'wander', `a crawler that saw you commits (30 m off: ${h.state})`) }
  // the roam: unaware crawlers mill about one spot, and in time bump and fuse
  { const c = on(newCombat(25)); for (let i = 0; i < 4; i++) spawnCrawler(c, FLAT, 40 + (i % 2) * 3, 40 + (i >> 1) * 3, 'n1')
    for (let i = 0; i < 600; i++) stepCombat(c, FLAT, { x: 0, y: 0, z: -60 }, DT)
    const far = Math.max(...c.hollows.map(h => Math.hypot(h.x - 41.5, h.z - 41.5)))
    ok(c.hollows.every(h => h.state === 'wander') && far < 8 && c.hollows.length < 4 && c.hollows.reduce((a, h) => a + (h.mass ?? 1), 0) === 4, `unaware crawlers mill about and bump together (furthest ${far.toFixed(1)} m out, 4 -> ${c.hollows.length} bodies)`) }
  // on the wire: a guest under the pass takes the host's mass on a walker-kind row as a form; flag off mass only; an unfused row carries none
  const row = (hp: number, m?: number) => [7, 0, 1, 2, 0, hp, hp, 1, ...(m ? [m] : [])] as Parameters<typeof applySnap>[2]['h'][number]
  const guest = (flag: boolean) => { const g = newCombat(4); g.remote = true; if (flag) g.hollows2 = true
    applySnap(g, FLAT, { h: [row(60)] }); applySnap(g, FLAT, { h: [row(360, 6)] }); return g.hollows[0] }
  const gw = guest(true), go = guest(false)
  ok(gw.form === 'warden' && (gw.lurch ?? 0) > 0 && go.form === undefined && go.mass === 6, `guest: a walker row of mass 6 = the final form + a lurch (${gw.form}, ${gw.lurch}); flag off mass only (${go.form})`)
  { const hc = on(newCombat(6)), a = spawnCrawler(hc, FLAT, 0, 0, 'n1'); const snap = encodeSnap(hc, { x: 0, y: 0, z: 0 } as Parameters<typeof encodeSnap>[1])
    ok(snap.h[0].length === 8, `an unfused crawler's party row carries no mass (${snap.h[0].length} cols)`)
    a.mass = 3; const z = on(newCombat(5)); z.bubbles = true; const r = encodeRows([{ ...a } as ZHollow])
    applyRows(z, FLAT, 'host', decodeRows({ h: r }), false, 0); ok(z.hollows[0]?.form === 'stalker', `zone row: a crawler of mass 3 = the stalker (${z.hollows[0]?.form})`) }
}
// (16) M358 s4 THE FINAL FORM DROPS: a crawler every fuse.dropEvery s while it moves (none standing still), under the cap
{
  const walk = (secs: number, moving: boolean, extra = 0) => {
    const c = on(newCombat(31)); for (let i = 0; i < 6; i++) spawnCrawler(c, FLAT, i * 0.05, 0, 'n1')
    for (let i = 0; i < 4; i++) stepCombat(c, FLAT, { x: 0, y: 0, z: -90 }, DT)
    const w = c.hollows.find(h => h.form === 'warden')!
    for (let i = 0; i < extra; i++) spawnCrawler(c, FLAT, 60 + i * 5, 60, 'n1')   // far off, never bumping
    let drops = 0
    for (let t = 0; t < secs; t += DT) {
      if (moving) { w.state = 'chase' } else { w.state = 'stagger'; w.t = 10 }
      stepCombat(c, FLAT, { x: w.x, y: 0, z: w.z + 10 }, DT)   // the keeper walks off ahead of it at its own pace: it keeps coming
      for (const e of c.events) if (e.kind === 'champ-shed' && e.crawler) drops++
    }
    return { drops, w, c }
  }
  const mv = walk(20, true), still = walk(20, false), capped = walk(20, true, 4)
  ok(mv.drops >= 3 && mv.drops <= 4, `moving 20 s it drops ${mv.drops} crawlers (one every ${H2.fuse.dropEvery} s)`)
  ok(mv.c.hollows.filter(h => h.shed === 'n1' && h !== mv.w).every(h => !h.form || h.mass! < 6), 'its drops never fuse back into it (the final form is full)')
  ok(still.drops === 0, `standing still it drops none (${still.drops})`)
  ok(capped.drops === 0, `at the cap (its node's crawlers ${H2.fuse.dropCap} by mass) it drops none (${capped.drops})`)
  const long = walk(120, true)
  const nodeMass = long.c.hollows.filter(h => h.shed === 'n1').reduce((a, h) => a + (h.mass ?? 1), 0)
  ok(nodeMass <= H2.fuse.dropCap && long.drops <= H2.fuse.dropCap - 6, `a 2 min walk: ${long.drops} drops, its field ${nodeMass} by mass (cap ${H2.fuse.dropCap})`)
  const off = (() => { const c = newCombat(31); for (let i = 0; i < 6; i++) spawnCrawler(c, FLAT, i * 2, 0, 'n1'); let n = 0
    for (let t = 0; t < 20; t += DT) { stepCombat(c, FLAT, { x: 0, y: 0, z: 30 }, DT); for (const e of c.events) if (e.kind === 'champ-shed') n++ } return { n, c } })()
  ok(off.n === 0 && off.c.hollows.every(h => !h.form), `control: flag off nothing fuses or drops (${off.n})`)
}
// (17) the choice, in the sim (n = 12): clear a crawler brood early, or leave it 60 s and meet what it became
{
  const early = Array.from({ length: 12 }, (_, i) => broodFight(i + 1, 6, 0, true)), late = Array.from({ length: 12 }, (_, i) => broodFight(i + 1, 6, 60, true))
  const tk = (rs: typeof early) => rs.reduce((a, r) => a + r.taken, 0) / rs.length
  console.log(`  sim: early ${tk(early).toFixed(1)} hp, ${early.filter(r => r.died).length} died; left 60 s ${tk(late).toFixed(1)} hp, ${late.filter(r => r.died).length} died, forms ${late.map(r => r.form[0]).join('')}, drops ${late.map(r => r.drops).join(',')}`)
  // s4: crawlers are 60 hp (a pooler bit was 120), so a crawler final form is 360 hp and the newborn still clears it (how hard it hits is
  // the next dial, Alex's feel): this holds the BEHAVIOUR, a brood left alone becomes the final form and it drops crawlers
  ok(early.every(r => r.form !== 'warden') && late.filter(r => r.form === 'warden').length >= 10, `the choice: cleared early no final form; left 60 s ${late.filter(r => r.form === 'warden').length}/12 met the final form (${tk(early).toFixed(1)} / ${tk(late).toFixed(1)} hp)`)
  ok(late.some(r => r.drops > 0), 'a final form dropped crawlers in the sim')
}
void FLOATER
console.log(`hollows2.test: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
