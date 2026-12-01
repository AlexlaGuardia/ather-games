// node test: npx tsx src/app/shimmer/open/shared/zone-champ.test.ts (BETA M348 s4: one champion per zone, outcomes to the world host, casts routed)
import { hearChamp, stepChamps, wakeInMyZones, takeOutcome, champZone, CHAMP_TAKE_MS, OUT_MEMO_MS, type Champs } from './zone-champ'
import { encodeChamp, CHAMP_ID } from './fight-share'
import { zoneAt, type Owners } from './zone-owner'
import { newCombat, type Combat, type Terrain } from '../ather/combat'
import { CHAMP, wakeChampion, hitChampion, hurtChampion, stepChampion } from '../ather/champion'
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

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
