// npx tsx src/app/shimmer/open/ather/champ-crumble.test.ts
// M252: the champion's infected ground crumbles when it falls; the Hollows inside it crumble (not pop) and each leaves grey matter.
import { newCombat, spawnHollow, stepCombat, type Terrain, type Combat } from './combat'
import { wakeChampion, hurtChampion, CHAMP } from './champion'
import { INFECT_R, CRUMBLE, WAVE_K, waveAt, maskProg, crumblePhase, startCrumble } from './champ-crumble'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  x', m) } }
const T: Terrain = { heightAt: () => 0, walkable: () => true }
const far = { x: 400, y: 0, z: 400 }   // the keeper, nowhere near (no Hollow notices, nobody is hurt)

function felled(seed: number) {
  const c = newCombat(seed), node = { id: 'k', x: 0, z: 0 } as never
  const ch = wakeChampion(c, T, node)
  // Hollows at 5, 15, 29 m (inside) and 31, 45 m (outside)
  const at = [5, 15, 29, 31, 45].map((d, i) => { const h = spawnHollow(c, T, d, 0, i % 2 ? 'floater' : 'shambler'); h.x = d; h.z = 0; return h })
  ch.state = 'idle'; ch.bar = 2; ch.hp = 1
  hurtChampion(c, T, ch, 50)
  return { c, at }
}

// the fall starts one crumble and marks exactly the Hollows inside INFECT_R
{
  const { c, at } = felled(3)
  ok(!c.champ, 'the champion is down')
  ok(c.events.some(e => e.kind === 'champ-down'), 'champ-down fired')
  ok(c.crumbles?.length === 1 && c.crumbles[0].nodeId === 'k' && c.crumbles[0].n === 3, `one crumble, 3 Hollows taken (${JSON.stringify(c.crumbles)})`)
  ok(at.slice(0, 3).every(h => h.crumble !== undefined), 'the three inside are marked')
  ok(at.slice(3).every(h => h.crumble === undefined), 'the two outside are not')
  ok(at[0].crumble! > at[1].crumble! && at[1].crumble! > at[2].crumble!, 'the front reaches the near ones first')
  ok(maskProg(c.crumbles![0]) === 0, 'mask whole at the fall')
  // a second call for the same node does nothing
  ok(startCrumble(c, 'k', 0, 0) === 0 && c.crumbles!.length === 1, 'once per node')

  // step it: a dissolve in between (not a pop), the mask's progress climbs, then the drops
  const drops0 = c.drops.length, dt = 1 / 20
  let sawMid = false, lastProg = 0, mono = true, outsideHurt = false
  const ids = new Set(at.slice(0, 3).map(h => h.id))
  for (let t = 0; t < 8; t += dt) {
    stepCombat(c, T, far, dt)
    for (const h of c.hollows) { const p = crumblePhase(h); if (p !== null && p > 0.2 && p < 0.8) sawMid = true }
    const cr = c.crumbles?.[0]; if (cr) { const p = maskProg(cr); if (p < lastProg) mono = false; lastProg = p }
    for (const h of at.slice(3)) if (h.crumble !== undefined) outsideHurt = true
    // still standing in the middle of their dissolve
    if (Math.abs(t - (waveAt(5) + CRUMBLE.hollowT / 2)) < dt / 2) ok(c.hollows.some(h => h.id === at[0].id), 'the near one is still there mid-dissolve')
  }
  ok(sawMid, 'a Hollow was seen part-way through its dissolve')
  ok(mono && lastProg === 1, `the mask's progress climbs to 1 (${lastProg})`)
  ok(!c.crumbles?.length, 'the crumble is done and dropped')
  ok(!c.hollows.some(h => ids.has(h.id)), 'the three inside are gone')
  ok(at.slice(3).every(h => c.hollows.includes(h)), 'the two outside are still there')
  ok(!outsideHurt, 'the outside two were never marked')
  ok(c.crumbleDrops === 3, `3 crumble drops (${c.crumbleDrops})`)
  const crumbleDrops = c.drops.slice(drops0).filter(d => d.amount === CRUMBLE.grey)
  ok(crumbleDrops.length === 3, `3 grey-matter drops of CRUMBLE.grey (${c.drops.slice(drops0).map(d => d.amount)})`)
}

// a crumbling Hollow is no target and does no harm, and stands still
{
  const { c, at } = felled(5)
  const h = at[0], x0 = h.x
  const me = { x: h.x + 1, y: 0, z: h.z }   // right on top of it
  const hp0 = c.keeper.hp
  for (let i = 0; i < 10; i++) stepCombat(c, T, me, 1 / 20)
  ok(c.keeper.hp >= hp0, 'a crumbling Hollow does not hurt the keeper at arm\'s reach')
  ok(Math.abs(h.x - x0) < 0.6, 'it does not walk at the keeper')
  // a round straight through it passes
  c.rounds.push({ x: h.x - 3, y: 1, z: h.z, vx: 60, vy: 0, vz: 0, life: 1, dmg: 1000, crit: 1000 } as never)
  const n0 = c.events.length; stepCombat(c, T, far, 1 / 20)
  ok(!c.events.some(e => e.kind === 'hit' && e.id === h.id), 'a round passes through a crumbling Hollow')
  void n0
}

// the timings line up with the mask's front
ok(Math.abs(waveAt(INFECT_R) - CRUMBLE.maskT / WAVE_K) < 1e-9, 'the front reaches the rim at maskT / WAVE_K')
ok(waveAt(0) === 0 && waveAt(INFECT_R * 3) === waveAt(INFECT_R), 'the front starts at the node and stops at the rim')
ok(CRUMBLE.grey > 0 && CRUMBLE.hollowT > 0.5, 'a crumble is a dissolve (> 0.5 s), not a pop, and pays')
// a guest draws the mask only: its Hollows are the host's
{
  const c: Combat = newCombat(9); const h = spawnHollow(c, T, 3, 0, 'shambler'); h.x = 3; h.z = 0
  ok(startCrumble(c, 'g', 0, 0, false) === 0 && h.crumble === undefined && c.crumbles?.length === 1, 'a guest: mask only, no Hollow marked')
}
void CHAMP
console.log(`champ-crumble: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
