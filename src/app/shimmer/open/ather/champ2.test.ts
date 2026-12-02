// npx tsx src/app/shimmer/open/ather/champ2.test.ts
// BETA M357 s1: the reworked champion behind ?champ2=1 (champ2.ts + champion.ts): rooted until roused, tears free, sheds crawlers
// (50% die off, a cap), re-gathers; and the sim gates the rework is tuned to (docs/combat/m357-champion-rework.md).
import { newCombat, stepCombat, type Combat } from './combat'
import { wakeChampion, hurtChampion, shedChunk, tellOf, champDims, barHpOf, barOf, partyUp, engagedOf, windupOf, CHAMP, PANIC_MIN_WINDUP, type Champion } from './champion'
import { CHAMP2, CHAMP2_DEFAULT, champ2On, shedTakes, chunksOff, rouses, inStrip, partyBar, partyCap, partyN, rouseFrac, tremorM, lungeFlash } from './champ2'
import { encodeChamp, decodeChamp, rowInto, encodeSnap, applySnap, type ChampRow } from '../shared/fight-share'
import { champRows } from '../shared/zone-champ'
import { FLAT, SIM, championDuel, championFight, summarise } from './wilds-sim'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
// M357 flip 12-02 (Alex: on for every player): the shipped default is ON; ?champ2=0 = the old champion for one page
ok(CHAMP2_DEFAULT === true && champ2On('') && champ2On('?hollows2=0') && champ2On('?champ2=yes'), 'bare url = the reworked champion')
ok(champ2On('?champ2=1') && !champ2On('?champ2=0') && !champ2On('', false) && champ2On('?champ2=1', false), '?champ2=1 / =0 force it either way')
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
  // M357 s2 (prod duo check 12-01: a burst broke bars through the tear's tell, each break restarted it, and it died rooted)
  b.ch.t = 0.3; hurtChampion(b.c, FLAT, b.ch, CHAMP2.barHp + 1)
  ok(b.ch.bar === 2 && !!b.ch.tearing && b.ch.state === 'windup' && b.ch.t === 0.3, `a break during the tear's tell: the tell runs on (t ${b.ch.t}, not reset to ${CHAMP2.tear.windup})`)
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
// (8) M357 s2 THE WIRE: a reworked champion's row carries root / tearing / party / rouse / its crawlers; a guest (flag OFF on its page)
// draws the column, the tear's ring, the big body, the party's bar and its crawlers small. A flag-off row is the old 13 exactly.
{
  const old = up(false); ok(encodeChamp(old.ch).length === 13 && decodeChamp(encodeChamp(old.ch)) !== null, 'flag off: the old 13-field row, still decoded')
  const { c, ch } = up(true, 21); stand(ch); ch.root = 0; ch.party = 2; ch.hp = partyBar(2) - 10; ch.rouseP = 0.4; ch.tearing = true
  for (let k = 0; k < 12; k++) shedChunk(c, FLAT, ch)
  step(c, DT, { x: 0, y: 0, z: 40 })   // the runner's step counts its crawlers (kids)
  const kids = c.hollows.filter(h => h.shed === NODE.id).map(h => h.id)
  ok(kids.length > 0 && (ch.kids ?? []).join() === kids.join(), `the runner lists its ${kids.length} crawlers`)
  const row = encodeChamp(ch)
  ok(row.length === 13 + 4 + kids.length && decodeChamp(row) !== null, `a reworked row: 13 + 4 + ${kids.length} ids, decoded`)
  ok(decodeChamp(JSON.parse(JSON.stringify(row))) !== null, 'it survives JSON (the relay)')
  // a guest: its page has no flag; the host's Hollows arrive first (one-host snap), then the champion row
  const g = newCombat(3); g.remote = true
  applySnap(g, FLAT, encodeSnap(c, { x: 0, z: 0 }))
  const gc = rowInto(g, FLAT, decodeChamp(JSON.parse(JSON.stringify(row)))!, undefined, [])
  ok(gc.root === 0 && gc.tearing === true && gc.party === 2 && Math.abs((gc.rouseP ?? 0) - 0.4) < 0.01, 'guest: root / tearing / party / rouse came over')
  ok(champDims(g, gc) === CHAMP2 && barOf(g, gc) === partyBar(2) && champDims(g, old.ch) === CHAMP, 'guest (flag off on its page): the big body and the party bar for the reworked one, the old body for an old one')
  const gs = g.hollows.filter(h => kids.includes(h.id))
  ok(gs.length === kids.length && gs.every(h => h.shed === NODE.id) && g.hollows.filter(h => !kids.includes(h.id)).every(h => !h.shed), `guest: its ${gs.length} crawlers are marked (drawn small), nothing else is`)
  ok(tellOf(gc)?.r === undefined || gc.state !== 'windup', 'guest tell sane')
  ch.state = 'windup'; ch.attack = 'slam'; ch.t = 1; const tr = rowInto(g, FLAT, decodeChamp(encodeChamp(ch))!, gc, [])
  ok(tellOf(tr)?.r === CHAMP2.tear.r, "guest: the tear's ring is the tear's (6 m), not a slam's")
  ch.tearing = false; ch.root = 1; ch.attack = 'lunge'; ch.t = 0.5; const rr = rowInto(g, FLAT, decodeChamp(encodeChamp(ch))!, gc, [])
  ok(tellOf(rr)?.len === CHAMP2.reach.len && rr.root === 1, "guest: rooted, the arm's strip")
  // bubbles: zone.snap's champion list goes through the same decoder
  ok(champRows([row, encodeChamp(old.ch)]).length === 2 && champRows(row).length === 1, 'zone.snap: a list of reworked + old rows, and one row')
  // junk refused
  const bad = (f: (r: ChampRow) => void) => { const r = [...row] as ChampRow; f(r); return decodeChamp(r) === null }
  ok(bad(r => { r[13] = 2 }) && bad(r => { r[14] = 0.5 }) && bad(r => { r[15] = 0 }) && bad(r => { r[15] = CHAMP2.party.max + 1 }) && bad(r => { r[15] = 1.5 }) && bad(r => { r[16] = 1.5 }) && bad(r => { r[16] = NaN }),
    'junk refused: root 2, tearing 0.5, party 0 / max+1 / 1.5, rouse 1.5 / NaN')
  ok(bad(r => { r[15] = 1; r[7] = partyBar(1) + 50 }) && !bad(r => { r[15] = 2; r[7] = partyBar(2) - 1 }), "hp past the row's own party bar refused; inside it taken")
  ok(decodeChamp([...row.slice(0, 15)]) === null && decodeChamp([...row.slice(0, 17), ...Array(partyCap(CHAMP2.party.max) + 1).fill(1)]) === null, 'a cut tail, or too many crawler ids, refused')
}
// (9) M357 s2 PARTY SCALING: each more keeper engaged = a bigger bar (the fraction kept) and more crawlers allowed; never shrinks mid-fight;
// home and rooted again it starts over
{
  ok(partyBar(1) === CHAMP2.barHp && partyBar(2) === Math.round(CHAMP2.barHp * (1 + CHAMP2.party.hp)) && partyBar(9) === partyBar(CHAMP2.party.max) && partyBar(NaN) === partyBar(1) && partyBar(0) === partyBar(1), 'partyBar: solo = the s1 bar; clamps; junk = solo')
  ok(partyCap(1) === CHAMP2.cap && partyCap(2) === CHAMP2.cap + CHAMP2.party.cap && partyN(2.7) === 2, 'partyCap; partyN floors')
  const { c, ch } = up(); stand(ch); ch.t = 999; ch.hp = CHAMP2.barHp / 2
  partyUp(ch, 2); ok(ch.party === 2 && Math.abs(ch.hp - partyBar(2) / 2) < 1, `a mate joins: bar ${partyBar(2)}, still half (${ch.hp.toFixed(0)})`)
  partyUp(ch, 1); ok(ch.party === 2, 'a mate leaves: it does not shrink mid-fight')
  c.others = [{ id: 'm', x: 0, y: 0, z: 12, hp: 100 } as never]
  ok(engagedOf(c, ch, { x: 0, z: 10 }) === 2 && engagedOf(c, ch, { x: 0, z: CHAMP2.party.r + 5 }) === 1, 'engagedOf: me + a mate near; me far = just the mate')
  const s3 = up(); stand(s3.ch); s3.ch.t = 999; s3.c.others = [{ id: 'm', x: 3, y: 0, z: 9, hp: 100 } as never, { id: 'n', x: -3, y: 0, z: 9, hp: 100 } as never]
  step(s3.c, 0.1, { x: 0, y: 0, z: 9 })
  ok(s3.ch.party === 3 && s3.ch.hp > partyBar(2), `a trio stepping beside it: party 3, bar ${s3.ch.hp.toFixed(0)}`)
  const solo = up(); stand(solo.ch); solo.ch.t = 999; step(solo.c, 0.1, { x: 0, y: 0, z: 9 })
  ok(solo.ch.party === 1 && solo.ch.hp === CHAMP2.barHp, 'solo: party 1, the s1 bar (a solo newborn is not given a bigger one)')
  const cp = up(true, 99); cp.ch.root = 0; cp.ch.party = 2
  for (let k = 0; k < 60; k++) shedChunk(cp.c, FLAT, cp.ch)
  ok(cp.c.hollows.filter(h => h.shed === NODE.id).length === partyCap(2), `duo cap: ${partyCap(2)} crawlers up`)
  const hm = up(); stand(hm.ch); hm.ch.root = 0; hm.ch.party = 2; hm.ch.hp = partyBar(2); hm.ch.x = 20; hm.ch.state = 'home'
  step(hm.c, 10, { x: 0, y: 0, z: 30 })
  ok((hm.ch.root as number) === 1 && hm.ch.party === 1 && hm.ch.hp <= partyBar(1), `home: rooted, party back to 1, bar ${hm.ch.hp.toFixed(0)} <= ${partyBar(1)}`)
  // the rouse damage is half a bar whatever its size: a duo's champion needs proportionally more
  const rd = up(); stand(rd.ch); rd.ch.t = 999; rd.ch.party = 2; rd.ch.hp = partyBar(2)
  hurtChampion(rd.c, FLAT, rd.ch, CHAMP2.rouseDmg + 10); step(rd.c, 0.1, { x: 0, y: 0, z: 30 })
  ok(!rd.ch.tearing, `a duo's champion: ${CHAMP2.rouseDmg + 10} damage does not rouse it (its line is ${(CHAMP2.rouseDmg * partyBar(2) / CHAMP2.barHp).toFixed(0)})`)
}
// (10) M357 s2 FAIRNESS + TELLS: torn free, the lunge keeps its full tell on every bar; rooted reach and flag off as they were; the drawn tells
{
  const f = up(); f.ch.root = 0; f.ch.bar = 2
  ok(windupOf(f.ch, 'lunge') === CHAMP2.lungeMin && CHAMP2.lungeMin > PANIC_MIN_WINDUP, `free, panic bar: lunge tell ${windupOf(f.ch, 'lunge')} s (s1: ${PANIC_MIN_WINDUP})`)
  f.ch.bar = 0; ok(windupOf(f.ch, 'lunge') === CHAMP2.lungeWindup, 'free, bar 1: the lunge tell')
  const o = up(false); o.ch.bar = 2; ok(windupOf(o.ch, 'lunge') === Math.max(PANIC_MIN_WINDUP, CHAMP.lunge.windup * CHAMP.panicWindupScale), 'flag off: the panic lunge as it was')
  const r = up(); r.ch.bar = 0; ok(windupOf(r.ch, 'lunge') === CHAMP2.reach.windup, 'rooted: the reach tell as it was')
  ok(rouseFrac(0, 0) === 0 && rouseFrac(CHAMP2.rouseDmg / 2, 0) === 0.5 && rouseFrac(0, CHAMP2.rouseNearS) === 1 && rouseFrac(5e9, 0) === 1, 'rouseFrac: the nearer line, clamped')
  ok(tremorM(0, false) === 0 && tremorM(0.2, false) === 0 && tremorM(0.8, false) > 0 && tremorM(0, true) > tremorM(1, false), 'tremor: none at rest, grows near the rouse, hardest in the tear')
  ok(!lungeFlash(0.5) && lungeFlash(0.75), 'the strip flashes in the last stretch')
  const rp = up(); stand(rp.ch); rp.ch.t = 999; hurtChampion(rp.c, FLAT, rp.ch, CHAMP2.rouseDmg / 2); step(rp.c, 0.1, { x: 0, y: 0, z: 30 })
  ok(Math.abs((rp.ch.rouseP ?? 0) - 0.5) < 0.02, `the runner's rouse progress: ${rp.ch.rouseP?.toFixed(2)}`)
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
  // M357 s2: was >= 12; the fair lunge tell (s2) is read by a kiter too: it still lands, about twice flag off's 3-4
  ok(ks.taken >= 6, `kite solo: it lands on a keeper who kites (${ks.taken.toFixed(0)} hp a fight, >= 6; flag off 3-4)`)
  // M357 s2 (hub + Alex: a default newborn keeps pace): was died 8..30 (s1 measured 22 = 54%); target 15-25%, gate 5..12 of 40
  ok(ns.m >= 120 && ns.m <= 240 && ns.won >= 28 && ns.died >= 5 && ns.died <= 12, `newborn solo: ${ns.m.toFixed(0)} s, won ${ns.won} >= 28, died ${ns.died} in 5..12 (12-30%: possible, not likely)`)
  // M357 s2 PARTY SCALING: was kd <= 0.7 x solo (s1 had no scaling: a duo took 0.55x). Now a duo is clearly faster but not trivial: 0.6-0.85x
  ok(kd.m >= 0.6 * ks.m && kd.m <= 0.85 * ks.m && kd.died <= 4 && nd.died < ns.died, `duo: ${kd.m.toFixed(0)} s (0.6-0.85 x solo ${ks.m.toFixed(0)}), kite duo died ${kd.died} <= 4, newborn duo ${nd.died} < solo ${ns.died}`)
  // the old one is still the old one (the flag-off gate lives in spirit-fight.test; this is a cheap echo of it)
  const old = summarise(seeds.slice(0, 10).map(s => championFight(s)))
  ok(old.secs < 60, `flag off: the old fight is untouched (${old.secs} s, 10 seeds)`)
}
console.log(`champ2: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
