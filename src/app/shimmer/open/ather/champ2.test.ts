// npx tsx src/app/shimmer/open/ather/champ2.test.ts
// BETA M357 s1: the reworked champion behind ?champ2=1 (champ2.ts + champion.ts): rooted until roused, tears free, sheds crawlers
// (50% die off, a cap), re-gathers; and the sim gates the rework is tuned to (docs/combat/m357-champion-rework.md).
import { newCombat, stepCombat, type Combat } from './combat'
import { wakeChampion, hurtChampion, shedChunk, tellOf, champDims, barHpOf, CHAMP, type Champion } from './champion'
import { CHAMP2, shedTakes, chunksOff, rouses, inStrip } from './champ2'
import { FLAT, SIM, championDuel, championFight, summarise } from './wilds-sim'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const DT = 1 / 60
const NODE = { id: 'n:1', tile: 't', biome: 0, x: 0, z: 0, i: 0, j: 0 } as Parameters<typeof wakeChampion>[2]
const up = (flag = true, seed = 5) => { const c = newCombat(seed); if (flag) c.champ2 = true; const ch = wakeChampion(c, FLAT, NODE); return { c, ch } }
const step = (c: Combat, secs: number, feet: { x: number; y: number; z: number }) => { for (let t = 0; t < secs; t += DT) { stepCombat(c, FLAT, feet, DT); c.keeper.hp = c.keeper.maxHp } }
const stand = (ch: Champion) => { ch.state = 'idle'; ch.t = 5; ch.sink = 0 }   // past its rise, holding its next attack

// (1) the flag: off = the old champion exactly (no column fields, the old bar, the old body); on = rooted, the big body
{
  const off = up(false), on = up(true)
  ok(off.ch.root === undefined && off.ch.hp === CHAMP.barHp && champDims(off.c) === CHAMP && barHpOf(off.c) === CHAMP.barHp, 'flag off: no root, 500 bar, old body')
  ok(on.ch.root === 1 && on.ch.hp === CHAMP2.barHp && champDims(on.c).height / 1.75 >= 2.5 && champDims(on.c).height / 1.75 <= 3, `flag on: rooted, ${CHAMP2.barHp} bar, ${(CHAMP2.height / 1.75).toFixed(2)}x keeper (Alex 2.5-3x)`)
}
// (2) ROOTED: it does not walk to a keeper, whatever the range; it reaches (a strip from the column)
{
  const { c, ch } = up(); stand(ch); ch.t = 999
  step(c, 4, { x: 0, y: 0, z: 30 })
  ok(Math.hypot(ch.x, ch.z) < 0.01 && ch.root === 1, `rooted: stood in its column (moved ${Math.hypot(ch.x, ch.z).toFixed(2)} m)`)
  ok(inStrip(0, 0, 0, 1, 10, 2, 0.5, 6) && !inStrip(0, 0, 0, 1, 10, 2, 1.5, 6) && !inStrip(0, 0, 0, 1, 10, 2, 0, 11) && !inStrip(0, 0, 0, 1, 10, 2, 0, -1), 'the reach strip: inside, beside, past its end, behind')
  const r = up(); stand(r.ch); r.ch.t = 0
  step(r.c, 0.1, { x: 0, y: 0, z: 9 })
  const tl = tellOf(r.ch)
  ok(r.ch.attack === 'lunge' && tl?.len === CHAMP2.reach.len && tl?.width === CHAMP2.reach.width, `9 m off, rooted: it reaches (the strip's tell is the arm's ${CHAMP2.reach.len} m)`)
  const hp0 = r.c.keeper.hp; for (let t = 0; t < 1.2; t += DT) stepCombat(r.c, FLAT, { x: 0, y: 0, z: 9 }, DT)
  ok(r.c.keeper.hp < hp0 && Math.hypot(r.ch.x, r.ch.z) < 0.01, `the arm landed on a keeper standing in its strip (${hp0} -> ${r.c.keeper.hp}) and the body never left the column`)
}
// (3) ROUSE: by damage taken rooted, or by a keeper close long enough; then the TEAR (a slam's tell), then free + a burst of chunks
{
  ok(!rouses(CHAMP2.rouseDmg - 1, 0) && rouses(CHAMP2.rouseDmg, 0) && rouses(0, CHAMP2.rouseNearS) && !rouses(0, CHAMP2.rouseNearS - 0.01), 'rouses(): the damage line and the near line')
  const { c, ch } = up(); stand(ch); ch.t = 999
  hurtChampion(c, FLAT, ch, CHAMP2.rouseDmg - 10)
  step(c, 0.2, { x: 0, y: 0, z: 30 })
  ok(!ch.tearing && ch.root === 1, 'just under the rouse damage: still rooted')
  hurtChampion(c, FLAT, ch, 20); step(c, 0.1, { x: 0, y: 0, z: 30 })
  ok(!!ch.tearing && ch.state === 'windup' && ch.attack === 'slam' && tellOf(ch)?.r === CHAMP2.tear.r, 'over it: the TEAR winds up (a slam tell, the tear ring)')
  let free = false; for (let t = 0; t < CHAMP2.tear.windup + 0.5 && !free; t += DT) { stepCombat(c, FLAT, { x: 0, y: 0, z: 30 }, DT); free = c.events.some(e => e.kind === 'champ-free') }
  ok(free && ch.root === 0 && !ch.tearing, 'the tear lands: champ-free, root 0')
  const x0 = ch.z; ch.state = 'idle'; ch.t = 999; step(c, 2, { x: 0, y: 0, z: 30 })
  ok(ch.z - x0 > 2 * CHAMP2.walk * 0.6, `torn free it comes (${(ch.z - x0).toFixed(1)} m in 2 s, walk ${CHAMP2.walk})`)
  const n = up(); stand(n.ch); n.ch.t = 999; step(n.c, CHAMP2.rouseNearS + 0.3, { x: 0, y: 0, z: 4 })
  ok(!!n.ch.tearing, `a keeper ${CHAMP2.rouseNearS} s inside ${CHAMP2.rouseNear} m rouses it`)
  const far = up(); stand(far.ch); far.ch.t = 999; step(far.c, 10, { x: 0, y: 0, z: 9 })
  ok(!far.ch.tearing && far.ch.root === 1, 'a keeper outside the rouse ring for 10 s does not')
  const b = up(); stand(b.ch); b.ch.t = 999; b.ch.roused = -1e9   // a break rouses it whatever the rouse count
  hurtChampion(b.c, FLAT, b.ch, CHAMP2.barHp + 1)
  ok(b.ch.bar === 1 && !!b.ch.tearing && b.ch.hp === CHAMP2.barHp, 'a bar broken while rooted: next bar, and it tears free')
}
// (4) SHEDS: chunks by damage; half take (seeded), a cap; a crawler is a small walker marked with its node
{
  ok(chunksOff(0, CHAMP2.shedEvery - 1)[0] === 0 && chunksOff(CHAMP2.shedEvery - 1, 1)[0] === 1 && chunksOff(0, CHAMP2.shedEvery * 3 + 5).join() === `3,5`, 'chunksOff: banks the rest')
  ok(shedTakes(0.49, 0) && !shedTakes(0.5, 0) && !shedTakes(0, CHAMP2.cap) && shedTakes(0, CHAMP2.cap - 1), 'shedTakes: the 50% line and the cap')
  const { c, ch } = up(true, 1234)
  let took = 0, died = 0
  for (let k = 0; k < 400; k++) { shedChunk(c, FLAT, ch); const e = c.events[c.events.length - 1]; if (e.kind === 'champ-shed') { if (e.crawler) took++; else died++ } ; c.hollows = [] }
  ok(took + died === 400 && took >= 170 && took <= 230, `seeded: ${took}/400 took (Alex: about half die off)`)
  const s2 = up(true, 99); s2.ch.root = 0
  for (let k = 0; k < 40; k++) shedChunk(s2.c, FLAT, s2.ch)
  const mine = s2.c.hollows.filter(h => h.shed === NODE.id)
  ok(mine.length === CHAMP2.cap, `the cap: ${mine.length} crawlers up after 40 chunks (cap ${CHAMP2.cap})`)
  ok(mine.every(h => h.kind === 'shambler' && h.hp === CHAMP2.crawler.hp && h.state === 'chase'), 'a crawler: the walker placeholder, its own hp, already on the keeper')
  const d = up(true, 7); stand(d.ch); d.ch.root = 0; const before = d.c.hollows.length
  hurtChampion(d.c, FLAT, d.ch, CHAMP2.shedEvery * 4)
  const shed = d.c.events.filter(e => e.kind === 'champ-shed').length
  ok(shed === 4 && d.c.hollows.length - before <= 4, `hurt by 4 chunks' worth: ${shed} chunks came off`)
  const off = up(false); hurtChampion(off.c, FLAT, off.ch, 0); stand(off.ch); hurtChampion(off.c, FLAT, off.ch, CHAMP2.shedEvery * 3)
  ok(!off.c.events.some(e => e.kind === 'champ-shed') && off.c.hollows.length === 0, 'flag off: nothing sheds')
}
// (5) RE-GATHER: torn free and left alone it heals; a crawler of its own that reaches it is pulled back in
{
  const { c, ch } = up(); stand(ch); ch.root = 0; ch.t = 999; ch.hp = 500; ch.quietT = 0
  step(c, CHAMP2.regatherWait - 0.3, { x: 0, y: 0, z: 30 }); const mid = ch.hp
  step(c, 2, { x: 0, y: 0, z: 30 })
  ok(Math.abs(mid - 500) < 1 && ch.hp > 500 + CHAMP2.regather, `re-gather waits ${CHAMP2.regatherWait} s, then ${(ch.hp - 500).toFixed(0)} hp back`)
  const a = up(true, 3); stand(a.ch); a.ch.root = 0; a.ch.t = 999; a.ch.hp = 300; a.ch.quietT = 0
  shedChunk(a.c, FLAT, a.ch); shedChunk(a.c, FLAT, a.ch); shedChunk(a.c, FLAT, a.ch); shedChunk(a.c, FLAT, a.ch)
  const cr = a.c.hollows.filter(h => h.shed === NODE.id)
  ok(cr.length > 0, 'some chunks took')
  for (const h of cr) { h.x = a.ch.x + 0.5; h.z = a.ch.z; h.hp = 40 }
  stepCombat(a.c, FLAT, { x: 0, y: 0, z: 40 }, DT)
  ok(a.c.hollows.filter(h => h.shed === NODE.id).length === 0 && a.ch.hp >= 300 + 40 * cr.length - 1, `its crawlers pulled back in: +${(a.ch.hp - 300).toFixed(0)} hp`)
}
// (6) home: it walks back and roots again (the bar it reached stays)
{
  const { c, ch } = up(); stand(ch); ch.root = 0; ch.bar = 1; ch.x = 20; ch.state = 'home'
  step(c, 10, { x: 0, y: 0, z: 30 })
  ok((ch.root as number) === 1 && ch.bar === 1, 'home: rooted again, still on bar 2')
}
if (process.env.QUICK) { console.log(`champ2: ${pass} pass, ${fail} fail (QUICK: no sim)`); process.exit(fail ? 1 : 0) }
// (7) THE SIM GATES (doc: docs/combat/m357-champion-rework.md). Flag off stays gated in spirit-fight.test (10) / wilds-merge.test,
// untouched: the champ2 numbers are their own gates. Bounds read off seed sets 7001+13i (n=40, three re-runs of the tuning).
{
  const seeds = Array.from({ length: 40 }, (_, i) => 7001 + i * 13)
  const run = (style: 'newborn' | 'kite', duo: boolean) => { SIM.style = style; const r = seeds.map(s => championDuel(s, { champ2: true, duo })); SIM.style = undefined; return r }
  const med = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0 }
  const report = (n: string, rs: ReturnType<typeof run>) => { const won = rs.filter(r => r.cleared); const m = med(won.map(r => r.secs)); console.log(`  ${n}: won ${won.length}/${rs.length} died ${rs.filter(r => r.died).length}, win median ${m.toFixed(0)} s, taken ${(rs.reduce((a, r) => a + r.taken, 0) / rs.length).toFixed(0)}, crawlers ${(rs.reduce((a, r) => a + (r.crawlers ?? 0), 0) / rs.length).toFixed(1)}`); return { won: won.length, died: rs.filter(r => r.died).length, m, taken: rs.reduce((a, r) => a + r.taken, 0) / rs.length } }
  const ks = report('kite solo', run('kite', false)), kd = report('kite duo', run('kite', true))
  const ns = report('newborn solo', run('newborn', false)), nd = report('newborn duo', run('newborn', true))
  ok(ks.m >= 120 && ks.m <= 240 && ks.won >= 36, `kite solo (the tester): ${ks.m.toFixed(0)} s in 120..240 (was 36 s flag off), won ${ks.won}/40 >= 36`)
  ok(ks.taken >= 12, `kite solo: it lands on a keeper who kites (${ks.taken.toFixed(0)} hp a fight, >= 12; flag off 4)`)
  ok(ns.m >= 120 && ns.m <= 240 && ns.won >= 10 && ns.died >= 8 && ns.died <= 30, `newborn solo: ${ns.m.toFixed(0)} s, won ${ns.won} >= 10, died ${ns.died} in 8..30 (deaths possible, not certain)`)
  ok(kd.m >= 55 && kd.m <= 0.7 * ks.m && kd.died <= 4 && nd.died < ns.died, `duo: ${kd.m.toFixed(0)} s (<= 0.7 x solo ${ks.m.toFixed(0)}), kite duo died ${kd.died} <= 4, newborn duo ${nd.died} < solo ${ns.died}`)
  // the old one is still the old one (the flag-off gate lives in spirit-fight.test; this is a cheap echo of it)
  const old = summarise(seeds.slice(0, 10).map(s => championFight(s)))
  ok(old.secs < 60, `flag off: the old fight is untouched (${old.secs} s, 10 seeds)`)
}
console.log(`champ2: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
