// node test: npx tsx src/app/shimmer/open/shared/party-spawn.test.ts (BETA M156 s5, Alex 12-01: "let them get spawns as well")
// A mate alone at a grey node raises its champion (the host's sim, the host far off); the strays well up round each of us; two of us
// together never get two lots; what is near a mate travels to them; the host far off is not shown a mate's fight.
import { encodeSnap, nodeToWake, offFight, settledMates, CHAMP_SEEN_R, MATE_SETTLE_MS } from './fight-share'
import { newCombat, stepCombat, populate, weightOf, type Combat, type CombatEvent, type Terrain } from '../ather/combat'
import { wakeChampion } from '../ather/champion'
import { WAKE_R, type WildsNode } from '../ather/nodes'
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const T: Terrain = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
const at = (x: number, z = 0) => ({ x, y: 0, z })
const near = (c: Combat, x: number, z: number, r = 130) => c.hollows.filter(h => Math.hypot(h.x - x, h.z - z) < r)
const weight = (c: Combat, x: number, z: number) => near(c, x, z).reduce((a, h) => a + weightOf(h), 0)
const run = (c: Combat, feet: { x: number; y: number; z: number }, s: number) => { const ev: CombatEvent[] = []; for (let t = 0; t < s; t += 0.05) { stepCombat(c, T, feet, 0.05); ev.push(...c.events) } return ev }

// 1. which node rises: mine, or a mate's, the host need not be there (s3 wanted the host within 90 m)
const K = { id: 'k', x: 400, z: 0 } as WildsNode, J = { id: 'j', x: 0, z: 10 } as WildsNode, none = () => false
ok(nodeToWake([K], none, at(0), [{ x: 405, z: 3 }], WAKE_R) === K, 'a mate alone at K, the host 400 m off: K rises')
ok(nodeToWake([K], none, at(0), undefined, WAKE_R) === undefined && nodeToWake([K], none, at(0), [{ x: 300, z: 0 }], WAKE_R) === undefined, 'nobody at K: nothing')
ok(nodeToWake([K], n => n.id === 'k', at(0), [{ x: 400, z: 0 }], WAKE_R) === undefined, 'a spent / quiet node never rises')
ok(nodeToWake([K, J], none, at(0), [{ x: 400, z: 0 }], WAKE_R) === K && nodeToWake([J, K], none, at(0), [{ x: 400, z: 0 }], WAKE_R) === J, 'one at a time: the first in the list (c.champ is single)')
ok(nodeToWake([J], none, at(0, 5), undefined, WAKE_R) === J, 'alone: as ever, mine')

// 2. the fight a mate raised holds without the host: it fights the mate, does not go home
{ const c = newCombat(3); c.others = [{ id: 'g', x: 408, y: 0, z: 0 }]; wakeChampion(c, T, K); run(c, at(0), 6)
  ok(c.champ?.nodeId === 'k' && c.champ.state !== 'home' && c.champ.state !== 'submerge', `it stays up for the mate there (${c.champ?.state})`)
  ok(offFight(c, at(0)), 'the host 400 m off is off the fight (no bar, no rising / breaking line)')
  ok(!offFight(c, at(400 - CHAMP_SEEN_R + 5)), 'the host near it: on the fight')
  const solo = newCombat(3); wakeChampion(solo, T, K); ok(!offFight(solo, at(0)), 'alone: never off (as ever)')
  const g = newCombat(3); g.remote = true; g.others = []; g.champ = c.champ; ok(!offFight(g, at(0)), 'a guest: never (applyChamp decides what it is shown)') }

// 3. strays round each of us (the host's sim): a mate 400 m off gets their own; solo they would get none
{ const solo = newCombat(5); populate(solo, T, 0, 0, 7)
  ok(near(solo, 400, 0).length === 0, 'control: without mates nothing wells up 400 m off')
  const c = newCombat(5); populate(c, T, 0, 0, 7, undefined, undefined, [{ x: 400, z: 0, target: 7 }])
  ok(weight(c, 0, 0) >= 7 && weight(c, 400, 0) >= 7, `host and mate both peopled (host ${weight(c, 0, 0)}, mate ${weight(c, 400, 0)})`)
  run(c, at(0), 0.1); const ids = near(c, 400, 0).map(h => h.id).join(); populate(c, T, 0, 0, 7, undefined, undefined, [{ x: 400, z: 0, target: 7 }])
  ok(ids && near(c, 400, 0).map(h => h.id).join() === ids, 'the mate\'s are kept (the same bodies), not culled for being far from the host')
  populate(c, T, 0, 0, 7); ok(near(c, 400, 0).length === 0, 'the mate gone: theirs culled, as ever')
  const z = newCombat(5); populate(z, T, 0, 0, 7, undefined, undefined, [{ x: 400, z: 0, target: 0 }]); ok(near(z, 400, 0).length === 0, 'a mate in a champion fight (target 0): none') }

// 4. two of us together: one lot, never two
{ const c = newCombat(8); for (let k = 0; k < 5; k++) populate(c, T, 0, 0, 11, undefined, undefined, [{ x: 6, z: 2, target: 11 }])
  const s = newCombat(8); for (let k = 0; k < 5; k++) populate(s, T, 0, 0, 11)
  ok(weight(c, 0, 0) <= 11 + 3 && weight(c, 0, 0) <= weight(s, 0, 0) + 3, `together: ${weight(c, 0, 0)} (alone ${weight(s, 0, 0)}), not double`) }

// 5. what is near a mate travels to them
{ const c = newCombat(5); populate(c, T, 0, 0, 0, undefined, undefined, [{ x: 400, z: 0, target: 7 }])
  ok(encodeSnap(c, { x: 0, z: 0 }).h.length === 0, 'control: the s3 snapshot (host\'s spot only) carries none of the mate\'s')
  const m = encodeSnap(c, { x: 0, z: 0 }, [{ x: 400, z: 0 }]).h, inR = c.hollows.filter(h => Math.hypot(h.x - 400, h.z) < 90).length
  ok(m.length > 0 && m.length === inR, `with the mates' spots: the ${inR} within 90 m of the mate travel (${m.length})`) }

// 6. a mate counts only once settled in the Wilds (prod 12-01: a mate's first synced spot (0,0) woke the centre node)
{ const J2 = new Map<string, number>(), g = [{ id: 'g', x: 0, y: 0, z: 0 }]
  ok(settledMates(g, J2, 1000)!.length === 0 && settledMates(g, J2, 1000 + MATE_SETTLE_MS - 1)!.length === 0, 'just arrived: not counted')
  ok(settledMates(g, J2, 1000 + MATE_SETTLE_MS)!.length === 1, `after ${MATE_SETTLE_MS} ms: counted`)
  settledMates([], J2, 9000); ok(settledMates(g, J2, 9001)!.length === 0, 'left and came back: waits again')
  ok(settledMates(undefined, J2, 9002) === undefined && J2.size === 0, 'no party: none, forgotten') }

if (fails) { console.error(`${fails} FAILED`); process.exit(1) }
console.log('party-spawn: all pass')
