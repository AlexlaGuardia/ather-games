// node test: npx tsx src/app/shimmer/open/shared/zone-champ.test.ts (BETA M348 s4: one champion per zone, outcomes to the world host, casts routed)
import { hearChamp, stepChamps, wakeInMyZones, takeOutcome, champZone, newTomb, outcomeOf, CHAMP_TAKE_MS, OUT_MEMO_MS, type Champs } from './zone-champ'
import { encodeChamp, encodeSnap, offFight, CHAMP_ID, encodeHits, decodeHits, champNetHit } from './fight-share'
import { zoneAt, type Owners } from './zone-owner'
import { newCombat, populate, stepCombat, type Combat, type Terrain } from '../ather/combat'
import { CHAMP, wakeChampion, hitChampion, hurtChampion, stepChampion, wakeBeside, allChamps, dropChamp } from '../ather/champion'
import { stepFields } from '../ather/combat-casts'
import type { WildsNode } from '../ather/nodes'
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const T: Terrain = { heightAt: () => 0, walkable: () => true }
const bub = (seed: number) => { const c = newCombat(seed); c.bubbles = true; return c }
// zone 2,2 = x,z -100..100; zone 5,2 = x 500..700. Node K1 at (0,0) in 2,2 (A's), node K2 at (600,0) in 5,2 (B's), 600 m apart.
const K1 = { id: 'k1', x: 0, z: 0 } as WildsNode, K2 = { id: 'k2', x: 600, z: 0 } as WildsNode
const owners: Owners = { '2,2': 'A', '5,2': 'B' }
ok(zoneAt(K1.x, K1.z).id === '2,2' && zoneAt(K2.x, K2.z).id === '5,2', 'test setup: K1 in 2,2, K2 in 5,2')
const no = () => false, ALL = new Set(['A', 'B', 'C'])

{ // TWO CHAMPIONS IN TWO ZONES AT ONCE: each owner raises the node of its own zone; a node of another's zone is never mine to raise
  const wa = wakeInMyZones([K1, K2], no, owners, 'A', { x: 5, z: 0 }, [{ x: 605, z: 0 }], 30)
  const wb = wakeInMyZones([K1, K2], no, owners, 'B', { x: 605, z: 0 }, [{ x: 5, z: 0 }], 30)
  ok(wa === K1 && wb === K2, `A raises K1, B raises K2 (A ${wa?.id}, B ${wb?.id})`)
  ok(wakeInMyZones([K2], no, owners, 'A', { x: 5, z: 0 }, [{ x: 605, z: 0 }], 30) === undefined, 'A never raises K2 though its mate B stands at it (B\'s zone, B\'s champion)')
  ok(wakeInMyZones([K1], no, { '2,2': 'A' }, 'A', { x: 300, z: 0 }, [{ x: 5, z: 0 }], 30) === K1, 'a mate at a node of MY zone raises it in my sim')
  const A = bub(1), B = bub(2); wakeChampion(A, T, K1); wakeChampion(B, T, K2)
  const cA: Champs = new Map(), cB: Champs = new Map()
  hearChamp(cA, 'B', encodeChamp(B.champ!), 0, false); hearChamp(cB, 'A', encodeChamp(A.champ!), 0, false)
  for (let i = 0; i < 5; i++) { stepChamps(A, T, cA, owners, 'A', ALL, { x: 5, z: 0 }, 100, no); stepChamps(B, T, cB, owners, 'B', ALL, { x: 605, z: 0 }, 100, no) }
  ok(A.champ?.nodeId === 'k1' && A.champ.by === undefined && B.champ?.nodeId === 'k2' && B.champ.by === undefined, `both run their own, at once (A ${A.champ?.nodeId}/${A.champ?.by}, B ${B.champ?.nodeId}/${B.champ?.by})`)
  // a third member C in A's zone draws A's, not B's (the zone it stands in first, B's is out of sight)
  const C = bub(3), cC: Champs = new Map()
  hearChamp(cC, 'A', encodeChamp(A.champ!), 0, false); hearChamp(cC, 'B', encodeChamp(B.champ!), 0, false)
  stepChamps(C, T, cC, owners, 'C', ALL, { x: 40, z: 0 }, 100, no)
  ok(C.champ?.nodeId === 'k1' && C.champ.by === 'A', `C (in A's zone) draws A's champion as A's (${C.champ?.nodeId} by ${C.champ?.by})`)
  // a snap without a champion lets go of it
  hearChamp(cC, 'A', undefined, 200, false); stepChamps(C, T, cC, owners, 'C', ALL, { x: 40, z: 0 }, 200, no)
  ok(!cC.has('A') && C.champ === undefined, 'A\'s snap without a champion: C stops drawing it')
}

{ // HANDOVER KEEPS THE CHAMPION'S HP AND PHASE: A runs it hurt, mid-windup on bar 1; the book gives the zone to C; A hands; C takes it as it stood
  const A = bub(4), C = bub(5); wakeChampion(A, T, K1)
  const ch = A.champ!; ch.bar = 1; ch.hp = 300; ch.state = 'windup'; ch.t = 0.4; ch.attack = 'slam'; ch.x = 12; ch.z = -7
  const cC: Champs = new Map(); hearChamp(cC, 'A', encodeChamp(ch), 0, false)
  stepChamps(C, T, cC, owners, 'C', ALL, { x: 40, z: 0 }, 50, no)
  ok(C.champ?.by === 'A', 'before: C draws A\'s champion')
  const moved: Owners = { '2,2': 'C', '5,2': 'B' }
  // C's book moves first; A still runs it and has not handed: C waits (no double run)
  stepChamps(C, T, cC, moved, 'C', ALL, { x: 40, z: 0 }, 80, no)
  ok(C.champ?.by === 'A', 'C\'s book moved first, A is here and has not handed: C does not take it yet')
  const r = stepChamps(A, T, new Map(), moved, 'A', ALL, { x: 300, z: 0 }, 100, no)
  ok(r.hand?.to === 'C' && A.champ?.by === 'C', `A's book moves: A hands it to C and draws it from then on (${JSON.stringify(r.hand?.to)}, by ${A.champ?.by})`)
  hearChamp(cC, 'A', r.hand!.row, 110, true)
  const t = stepChamps(C, T, cC, moved, 'C', ALL, { x: 40, z: 0 }, 120, no)
  const c2 = C.champ
  ok(t.took === 'k1' && c2?.by === undefined, `C takes it over (${t.took}, by ${c2?.by})`)
  ok(c2?.hp === 300 && c2.bar === 1 && c2.state === 'windup' && c2.attack === 'slam' && Math.abs(c2.t - 0.4) < 0.01, `C keeps its hp, bar and phase (hp ${c2?.hp} bar ${c2?.bar} ${c2?.state} ${c2?.attack} t ${c2?.t})`)
  ok(c2?.x === 12 && c2.z === -7 && c2.nX === undefined, 'C runs it from where it stood (no ease target left)')
  // C runs it now: its own sim steps it (not an ease), A's rounds on it go to C
  const before = c2!.hp; stepChampion(C, T, { x: 13, y: 0, z: -7 }, 0.05); hurtChampion(C, T, c2!, 10)
  ok(c2!.hp === before - 10, 'C\'s sim hurts it (C runs it)')
  A.netHits = []; A.champ!.state = 'idle'; hitChampion(A, T, A.champ!, false, 40, 60)
  ok(A.netHits?.[0]?.id === CHAMP_ID && A.champ!.hp === 300, 'A\'s round on it is sent (to C, its runner), not applied on A')
}

{ // THE RUNNER VANISHES (3 members: the take-over, not the solo path): C takes it from A's last word, A off the roster, no hand
  const A = bub(6), C = bub(7); wakeChampion(A, T, K1); A.champ!.hp = 420; A.champ!.bar = 2; A.champ!.state = 'recover'
  const cC: Champs = new Map(); hearChamp(cC, 'A', encodeChamp(A.champ!), 0, false)
  const t = stepChamps(C, T, cC, { '2,2': 'C' }, 'C', new Set(['B', 'C']), { x: 40, z: 0 }, 3500, no)
  ok(t.took === 'k1' && C.champ?.hp === 420 && C.champ.bar === 2 && C.champ.state === 'recover' && C.champ.by === undefined, `A gone: C took it, hp ${C.champ?.hp} bar ${C.champ?.bar} ${C.champ?.state}`)
  const D = bub(8), cD: Champs = new Map(); hearChamp(cD, 'A', encodeChamp(A.champ!), 0, false)
  stepChamps(D, T, cD, { '2,2': 'D' }, 'D', new Set(['D']), { x: 40, z: 0 }, CHAMP_TAKE_MS + 1, no)
  ok(D.champ === undefined, 'a word older than CHAMP_TAKE_MS is not taken (it went home long ago)')
  const E = bub(9), cE: Champs = new Map(); hearChamp(cE, 'A', encodeChamp(A.champ!), 0, false)
  stepChamps(E, T, cE, { '2,2': 'E' }, 'E', new Set(['E']), { x: 40, z: 0 }, 3500, id => id === 'k1')
  ok(E.champ === undefined, 'a champion whose node is already clear (spent) is not taken')
  const F = bub(10), cF: Champs = new Map(); hearChamp(cF, 'A', encodeChamp(A.champ!), 0, false)
  stepChamps(F, T, cF, { '2,2': 'B' }, 'F', new Set(['B', 'F']), { x: 40, z: 0 }, 3500, no)
  ok(F.champ === undefined || F.champ.by !== undefined, 'a member whose book gave the zone to SOMEONE ELSE does not take it')
}

{ // THE OUTCOME, WRITTEN ONCE: the world host clears a node on a mate's word once, however often the word is repeated
  const done = new Map<string, number>(), isNode = (id: string) => id === 'k1' || id === 'k2'
  const got = [0, 1000, 2500].map(d => takeOutcome(done, 'B', { n: 'k2', k: 77 }, ALL, isNode, 5000 + d))
  ok(got[0] === 'k2' && got[1] === null && got[2] === null, `B's outcome and its two repeats: cleared once (${JSON.stringify(got)})`)
  ok(takeOutcome(done, 'C', { n: 'k2', k: 9 }, ALL, isNode, 9000) === null, 'a second mate THERE saying the same: still once')
  ok(takeOutcome(done, 'Z', { n: 'k1' }, ALL, isNode, 9000) === null, 'not from a live member: refused')
  ok(takeOutcome(done, 'B', { n: 'nope' }, ALL, isNode, 9000) === null && takeOutcome(done, 'B', null, ALL, isNode, 9000) === null, 'not a node / no word: refused')
  ok(takeOutcome(done, 'B', { n: 'k2' }, ALL, isNode, 5000 + OUT_MEMO_MS + 1) === 'k2', 'past OUT_MEMO_MS the node may be cleared again (a node that went grey again)')
}

{ // GATE 21: a cast on a Hollow someone else runs is sent to its runner (not local-only); on my own Hollow it lands here
  const c = bub(11)
  const mk = (id: number, by?: string) => ({ id, kind: 'shambler', x: 0, y: 0, z: 0, yaw: 0, hp: 100, maxHp: 100, state: 'wander', t: 0, wx: 0, wz: 0, lx: 0, lz: 0, hitFlash: 0, hitThisLunge: false, ...(by ? { by } : {}) })
  c.hollows = [mk(1, 'B'), mk(2)] as unknown as Combat['hollows']
  c.clock = 10; c.fields = [{ x: 0, z: 0, r: 5, dps: 3, hps: 0, nextTick: 0, until: 20 }] as unknown as Combat['fields']
  c.netHits = []; stepFields(c, T, { x: 50, z: 50 })
  const theirs = c.hollows.find(h => h.id === 1)!, mine = c.hollows.find(h => h.id === 2)!
  ok(theirs.hp === 100 && c.netHits.some(x => x.id === 1 && x.dmg > 0), `B's Hollow: untouched here, its damage queued for B (${JSON.stringify(c.netHits)})`)
  ok(mine.hp < 100 && !c.netHits.some(x => x.id === 2), `my own Hollow takes it here (${mine.hp})`)
  const off = newCombat(12); off.hollows = [mk(1, 'B')] as unknown as Combat['hollows']; off.clock = 10
  off.fields = [{ x: 0, z: 0, r: 5, dps: 3, hps: 0, nextTick: 0, until: 20 }] as unknown as Combat['fields']; off.netHits = []; stepFields(off, T, { x: 50, z: 50 })
  ok(off.hollows[0].hp < 100 && !off.netHits.length, 'flag off (no bubbles): the cast lands locally, as before')
}

{ // champRemote: flag off = the old `remote` exactly
  const g = newCombat(13); g.remote = true; wakeChampion(g, T, K1); g.champ!.state = 'idle'; g.netHits = []
  hitChampion(g, T, g.champ!, false, 40, 60)
  ok(g.champ!.hp === CHAMP.barHp && g.netHits[0]?.id === CHAMP_ID, 'flag off, a guest: its round goes to the host (old path)')
  const h = newCombat(14); wakeChampion(h, T, K1); h.champ!.state = 'idle'; h.champ!.by = 'X'
  hitChampion(h, T, h.champ!, false, 40, 60)
  ok(h.champ!.hp === CHAMP.barHp - 40, 'flag off: a stray `by` changes nothing (the host hurts it)')
  ok(champZone({ nx: K2.x, nz: K2.z }) === '5,2', 'champZone = its node\'s zone')
}

{ // s5 THE ECHO NEVER RE-RAISES: A hands K1 to C and repeats the hand; C takes it; it walks home on C; the repeat lands inside 12 s: nothing rises
  const A = bub(20), C = bub(21), tC = newTomb(), moved: Owners = { '2,2': 'C' }
  wakeChampion(A, T, K1); A.champ!.hp = 250
  const r = stepChamps(A, T, new Map(), moved, 'A', ALL, { x: 300, z: 0 }, 0, no, newTomb())
  const cC: Champs = new Map(); hearChamp(cC, 'A', r.hand!.row, 10, true)
  const t = stepChamps(C, T, cC, moved, 'C', ALL, { x: 40, z: 0 }, 20, no, tC)
  ok(t.took === 'k1' && C.champ?.by === undefined && tC.ran === 'k1', `C took the hand (${t.took}, ran ${tC.ran})`)
  // the repeated hand arrives while C runs it: nothing changes
  hearChamp(cC, 'A', r.hand!.row, 400, true)
  const t2 = stepChamps(C, T, cC, moved, 'C', ALL, { x: 40, z: 0 }, 420, no, tC)
  ok(!t2.took && C.champ?.hp === 250, 'the repeat while C runs it: no second take')
  // it walks home on C (stepChampion's sink clears c.champ)
  C.champ = undefined
  stepChamps(C, T, cC, moved, 'C', ALL, { x: 40, z: 0 }, 3000, no, tC)
  hearChamp(cC, 'A', r.hand!.row, 3100, true)   // a late repeat (dropped-relay resend), well inside CHAMP_TAKE_MS
  const t3 = stepChamps(C, T, cC, moved, 'C', ALL, { x: 40, z: 0 }, 3200, no, tC)
  ok(!t3.took && C.champ === undefined && !cC.has('A'), `gone home: the echo is not taken over nor drawn (took ${t3.took}, champ ${(C.champ as { nodeId?: string } | undefined)?.nodeId})`)
  // past CHAMP_TAKE_MS the tombstone lapses: a fresh word for k1 may be taken again
  hearChamp(cC, 'A', r.hand!.row, 3000 + CHAMP_TAKE_MS + 5, true)
  const t4 = stepChamps(C, T, cC, moved, 'C', ALL, { x: 40, z: 0 }, 3000 + CHAMP_TAKE_MS + 10, no, tC)
  ok(t4.took === 'k1', 'the tombstone lapses after CHAMP_TAKE_MS')
}

{ // s5 A HAND BACK IS A NEW WORD: C took K1 from A, C walks out (book gives it back to A), A hands it back to C again within 12 s: C takes it
  const A = bub(22), C = bub(23), tA = newTomb(), tC = newTomb()
  wakeChampion(A, T, K1); A.champ!.hp = 222
  const toC: Owners = { '2,2': 'C' }, toA: Owners = { '2,2': 'A' }
  const r1 = stepChamps(A, T, new Map(), toC, 'A', ALL, { x: 300, z: 0 }, 0, no, tA)
  const cC: Champs = new Map(); hearChamp(cC, 'C', undefined, 0, false); hearChamp(cC, 'A', r1.hand!.row, 10, true)
  ok(stepChamps(C, T, cC, toC, 'C', ALL, { x: 40, z: 0 }, 20, no, tC).took === 'k1', 'C took it')
  const r2 = stepChamps(C, T, cC, toA, 'C', ALL, { x: 300, z: 0 }, 1000, no, tC)
  ok(r2.hand?.to === 'A' && tC.ran === undefined && !tC.gone.has('k1'), `C hands it back to A: handed, not done (gone ${[...tC.gone.keys()]})`)
  const cA: Champs = new Map(); hearChamp(cA, 'C', r2.hand!.row, 1010, true)
  ok(stepChamps(A, T, cA, toA, 'A', ALL, { x: 40, z: 0 }, 1020, no, tA).took === 'k1', 'A takes it back (its own earlier hand is no tomb)')
  const r3 = stepChamps(A, T, cA, toC, 'A', ALL, { x: 300, z: 0 }, 2000, no, tA)
  hearChamp(cC, 'A', r3.hand!.row, 2010, true)
  const t = stepChamps(C, T, cC, toC, 'C', ALL, { x: 40, z: 0 }, 2020, no, tC)
  ok(t.took === 'k1' && !!C.champ && C.champ.by === undefined && C.champ.hp === 222, `the second hand to C inside 12 s is taken (${t.took}, hp ${C.champ?.hp})`)
}

{ // s5 THE OUTCOME OF A SETTLEMENT'S INFECTION: the world host writes it into its infection, not the spread's ledger
  ok(outcomeOf('infect:moonwell') === 'infection' && outcomeOf('k1') === 'spread', `outcomeOf: infect:* -> infection, a node -> spread`)
  const done = new Map<string, number>()
  ok(takeOutcome(done, 'B', { n: 'infect:moonwell', k: 3 }, ALL, id => id.startsWith('infect:') || id === 'k1', 100) === 'infect:moonwell', 'the world host takes a mate\'s infection outcome (once)')
}

{ // s5 THE OLD ONE-HOST RADIUS PATHS ARE DEAD UNDER BUBBLES (guarded, not deleted): flag off they run exactly as before
  const mk = (bubbles: boolean) => { const c = newCombat(30); c.bubbles = bubbles; c.others = [{ id: 'B', x: 600, y: 0, z: 0 }]; wakeChampion(c, T, K2); return c }
  const off = mk(false), on = mk(true)
  ok(offFight(off, { x: 0, z: 0 }) && !offFight(on, { x: 0, z: 0 }), 'offFight: a host 600 m from a mate\'s champion is off it (flag off); never under bubbles')
  const h = { id: 1, kind: 'shambler', x: 590, y: 0, z: 0, yaw: 0, hp: 100, maxHp: 100, state: 'wander', t: 0, wx: 0, wz: 0, lx: 0, lz: 0, hitFlash: 0, hitThisLunge: false }
  off.hollows = [{ ...h }] as unknown as Combat['hollows']; on.hollows = [{ ...h }] as unknown as Combat['hollows']
  const so = encodeSnap(off, { x: 0, z: 0 }, [{ x: 600, z: 0 }]), sn = encodeSnap(on, { x: 0, z: 0 }, [{ x: 600, z: 0 }])
  ok(so.h.length === 1 && !!so.c && sn.h.length === 0 && !sn.c, `encodeSnap (SNAP_R round host + mates): carries the mate's Hollow flag off (${so.h.length}), nothing under bubbles (${sn.h.length})`)
  const near = (c: Combat) => c.hollows.filter(x => x.x > 300).length   // round the mate (600 m off me), not round me
  const po = newCombat(31), pn = newCombat(31); pn.bubbles = true
  populate(po, T, 0, 0, 7, undefined, undefined, [{ x: 600, z: 0, target: 7 }]); populate(pn, T, 0, 0, 7, undefined, undefined, [{ x: 600, z: 0, target: 7 }])
  ok(near(po) > 0 && near(pn) === 0, `populate's mates (strays round each mate): flag off ${near(po)} round the mate, under bubbles ${near(pn)}`)
}

// ── M348 s6: SEVERAL CHAMPIONS ON ONE PAGE (a member owning two zones runs one in each, at once) ──────────────────────────────────
// zone 3,2 = x 100..300. Two nodes either side of the seam, 50 m apart: K1s (75,0) in 2,2, K3 (125,0) in 3,2. A owns both zones and
// stands at the seam (100,0), inside both leashes (55 m).
const K1s = { id: 'k1', x: 75, z: 0 } as WildsNode, K3 = { id: 'k3', x: 125, z: 0 } as WildsNode
const own2: Owners = { '2,2': 'A', '3,2': 'A', '5,2': 'B' }
const two = (seed: number) => { const A = bub(seed); wakeBeside(A, T, K1s); wakeBeside(A, T, K3); for (const ch of allChamps(A)) { ch.state = 'idle'; ch.t = 5; ch.sink = 0 } return A }
const rnd = (c: Combat, ch: { x: number; z: number }) => c.rounds.push({ x: ch.x + 3, y: CHAMP.bodyY, z: ch.z, vx: -100, vy: 0, vz: 0, life: 1, dmg: 9, crit: 18 } as Combat['rounds'][0])
{ // TWO OWNED ZONES -> TWO CHAMPIONS UP AT ONCE, both mine, both on the wire
  ok(zoneAt(K3.x, K3.z).id === '3,2', 'test setup: K3 in 3,2')
  const A = two(41)
  ok(allChamps(A).length === 2 && A.champ?.nodeId === 'k1' && A.champs?.[0]?.nodeId === 'k3', `A raised both, K1 stays c.champ, K3 beside it (${allChamps(A).map(x => x.nodeId)})`)
  ok(wakeInMyZones([K1s, K3], k => allChamps(A).some(x => x.nodeId === k.id), own2, 'A', { x: 80, z: 0 }, undefined, 100) === undefined, 'a node already up is never raised twice')
  const r = stepChamps(A, T, new Map(), own2, 'A', ALL, { x: 80, z: 0 }, 100, no, newTomb())
  ok(r.hands.length === 0 && allChamps(A).every(x => x.by === undefined) && allChamps(A).length === 2, 'A keeps running both while both zones are hers')
  // B between them hears A's snap (cs = both) and draws both, each as A's
  const B = bub(42), cB: Champs = new Map()
  hearChamp(cB, 'A', allChamps(A).map(encodeChamp), 0, false)
  ok(cB.get('A')?.rows.length === 2, 'a snap with `cs` is heard as both rows')
  stepChamps(B, T, cB, own2, 'B', ALL, { x: 80, z: 0 }, 100, no)
  ok(allChamps(B).length === 2 && allChamps(B).every(x => x.by === 'A'), `B draws both of A's (${allChamps(B).map(x => x.nodeId + '/' + x.by)})`)
  // one row only next: B lets go of the other
  hearChamp(cB, 'A', encodeChamp(A.champ!), 50, false); stepChamps(B, T, cB, own2, 'B', ALL, { x: 80, z: 0 }, 150, no)
  ok(allChamps(B).length === 1 && B.champ?.nodeId === 'k1' && !B.champs?.length, 'A says only K1 now: B stops drawing K3')
}
{ // HITS ROUTE TO THE RIGHT ONE: a round on K3 (in c.champs) hurts K3 only; a drawn one's hit names its node on the wire
  const A = two(43), k1 = A.champ!, k3 = A.champs![0], h1 = k1.hp, h3 = k3.hp
  rnd(A, k3); stepCombat(A, T, { x: 100, y: 0, z: 5 }, 0.05)
  ok(k3.hp < h3 && k1.hp === h1, `A's round on K3 hurts K3 (${h3} -> ${k3.hp}), K1 untouched (${k1.hp})`)
  const B = bub(44), cB: Champs = new Map(); hearChamp(cB, 'A', allChamps(A).map(encodeChamp), 0, false); stepChamps(B, T, cB, own2, 'B', ALL, { x: 80, z: 0 }, 10, no)
  const d3 = allChamps(B).find(x => x.nodeId === 'k3')!; d3.state = 'idle'
  B.netHits = []; rnd(B, d3); stepCombat(B, T, { x: 100, y: 0, z: 5 }, 0.05)
  const hit = B.netHits?.find(x => x.id === CHAMP_ID)
  ok(hit?.n === 'k3', `B's round on the drawn K3 is a net hit naming k3 (${JSON.stringify(hit)})`)
  const wire = decodeHits(JSON.parse(JSON.stringify(encodeHits(B.netHits!))))
  ok(wire.some(w => w[0] === CHAMP_ID && w[2] === 'k3'), 'the node rides the wire')
  ok(decodeHits({ h: [[CHAMP_ID, 5, 7], [CHAMP_ID, 5, 'x'.repeat(65)]] }).length === 0, 'a bad node on the wire is refused')
  const k3hp = k3.hp; champNetHit(A, T, { id: 'B', x: 125, z: 5 }, 40, new Map(), 0, k3)
  ok(k3.hp === k3hp - 40 && k1.hp === h1, `the runner applies B's hit to the champion it names (K3 ${k3hp} -> ${k3.hp}, K1 ${k1.hp})`)
}
{ // ONE FALLS, THE OTHER KEEPS ITS HP (and moves up to c.champ)
  const A = two(45), k1 = A.champ!, k3 = A.champs![0]
  k3.hp = 222; k1.bar = 2; k1.hp = 1
  hurtChampion(A, T, k1, 50)
  ok(A.champ === k3 && !A.champs?.length && k3.hp === 222, `K1 fell: K3 is c.champ now with hp ${k3.hp} (${A.champ?.nodeId})`)
  const B = two(46), b1 = B.champ!, b3 = B.champs![0]; b3.bar = 2; b3.hp = 1; b1.hp = 333
  hurtChampion(B, T, b3, 50)
  ok(B.champ === b1 && !B.champs?.length && b1.hp === 333, 'the one in c.champs falls: c.champ is untouched')
  ok(B.events.some(e => e.kind === 'champ-down' && e.nodeId === 'k3'), 'its fall is told for its own node')
  const D = two(47); D.champs![0].state = 'home'; D.champs![0].x = K3.x; D.champs![0].z = K3.z
  stepCombat(D, T, { x: -400, y: 0, z: 0 }, 0.05)   // nobody near K3 (nor K1): both sink home, each its own
  ok(allChamps(D).length === 0, `K1 walks home and K3 at home with nobody near sinks (${allChamps(D).map(x => x.nodeId)})`)
}
{ // HANDOVER OF ONE OF TWO: the book gives 3,2 to C; A hands K3 alone and keeps K1; C takes K3 as it stood
  const A = two(48), tA = newTomb(); A.champs![0].hp = 210
  stepChamps(A, T, new Map(), own2, 'A', ALL, { x: 80, z: 0 }, 0, no, tA)
  const moved: Owners = { '2,2': 'A', '3,2': 'C', '5,2': 'B' }
  const r = stepChamps(A, T, new Map(), moved, 'A', ALL, { x: 80, z: 0 }, 100, no, tA)
  ok(r.hands.length === 1 && r.hands[0].to === 'C' && r.hands[0].row[0] === 'k3', `A hands K3 alone to C (${r.hands.map(h => h.row[0] + '>' + h.to)})`)
  ok(A.champ?.nodeId === 'k1' && A.champ.by === undefined && A.champs?.[0]?.by === 'C', 'A still runs K1 and draws K3 as C\'s')
  ok(tA.runs?.join() === 'k1' && !tA.gone.has('k3'), `A's tomb: runs K1, K3 handed (not done) (${tA.runs})`)
  const C = bub(49), cC: Champs = new Map(), tC = newTomb()
  hearChamp(cC, 'A', encodeChamp(A.champ!), 100, false); hearChamp(cC, 'A', r.hands[0].row, 110, true)
  const t = stepChamps(C, T, cC, moved, 'C', ALL, { x: 160, z: 0 }, 120, no, tC)
  const c3 = allChamps(C).find(x => x.nodeId === 'k3')
  ok(t.took === 'k3' && !!c3 && c3.by === undefined && c3.hp === 210, `C takes K3 over with its hp (${t.took}, hp ${c3?.hp})`)
  // two zones to the SAME new owner: both hands kept (the second does not wipe the first)
  const cD: Champs = new Map(); hearChamp(cD, 'A', encodeChamp(A.champ!), 0, true); hearChamp(cD, 'A', r.hands[0].row, 1, true)
  ok(cD.get('A')?.rows.length === 2, 'two hands from one runner: both rows kept')
}
{ // FLAG OFF: the one-champion path as before (no c.champs; a net hit carries no node; dropChamp = c.champ = undefined)
  const c = newCombat(50); wakeChampion(c, T, K1); wakeChampion(c, T, K3)
  ok(c.champ?.nodeId === 'k3' && c.champs === undefined, 'flag off: a second wake replaces c.champ, as ever (no list)')
  const g = newCombat(51); g.remote = true; wakeChampion(g, T, K1); g.champ!.state = 'idle'; rnd(g, g.champ!); stepCombat(g, T, { x: 0, y: 0, z: 30 }, 0.05)
  ok(g.netHits?.length === 1 && !('n' in g.netHits[0]) && encodeHits(g.netHits).h[0].length === 2, `flag off: a guest's champion hit is [id, dmg] (${JSON.stringify(encodeHits(g.netHits ?? []))})`)
  const o = newCombat(52); wakeChampion(o, T, K1); const other = { ...o.champ! }; dropChamp(o, other)
  ok(o.champ === undefined, 'flag off: dropChamp clears c.champ whatever it was handed (the old `c.champ = undefined`)')
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
