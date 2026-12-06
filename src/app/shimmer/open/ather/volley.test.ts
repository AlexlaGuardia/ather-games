// npx tsx src/app/shimmer/open/ather/volley.test.ts
// BETA M453 FLAME BARRAGE VOLLEY: the cast looses a FAN of real bolts, each picks its own Hollow, curves to it at a capped turn rate,
// and one whose target is gone flies straight on and misses. Canon: "a volley of fire that independently tracks and curves mid-flight".
import { newCombat, spawnHollow, stepCombat, FX, type Terrain, type Hollow } from './combat'
import { M245_HOLLOW_SCALE } from '../shared/gunplay'
import { isShelved, LIVE_KEEPER_MOVES } from '../../play3d/keeper-moves'
import { runCast, stepBolts } from './combat-casts'
import { fanDirs, pickTargets, turnToward, volleyTune, bodyOf, VOLLEY_CODE, type HomingBolt } from './volley'
import { castForMove } from '../../play3d/cast'
import { benchCastSpec, cleanEntry, type MoveFxEntry } from '../shared/move-fx'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('  ✗', m) } }
const T: Terrain = { heightAt: () => 0, walkable: () => true } as unknown as Terrain
const eye = { x: 0, y: 1.6, z: 0 }
const FWD = { x: 0, y: 0, z: -1 }
const deg = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z))))) * 180 / Math.PI
const still = (c: ReturnType<typeof newCombat>, x: number, z: number) => { const h = spawnHollow(c, T, x, z); h.state = 'wander'; return h }
/** run every bolt out; the arrivals */
function flyAll(c: ReturnType<typeof newCombat>, dt = 0.02, each?: (i: number) => void) {
  const out: ReturnType<typeof stepBolts> = []
  for (let i = 0; i < 2000 && c.bolts?.length; i++) { each?.(i); out.push(...stepBolts(c, T, dt)) }
  return out
}
const FB = castForMove('flame-barrage')

// THE SPEC: canon's numbers are what the tune reads
ok(FB.archetype === 'projectile' && FB.volley === 6 && FB.chainRange === 22, `flame-barrage spec moved (${FB.archetype} volley ${FB.volley} hunt ${FB.chainRange})`)
{
  const t = volleyTune(FB)
  ok(t.count === 6 && t.spread === VOLLEY_CODE.spread && t.turn === VOLLEY_CODE.turn, `code tune ${JSON.stringify(t)}`)
  const s = volleyTune({ volley: 6, volleyN: 3, volleySpread: 20, volleyTurn: 400 })
  ok(s.count === 3 && s.spread === 20 && s.turn === 400, `saved tune not read ${JSON.stringify(s)}`)
  ok(volleyTune({ volley: 0 }).count === 1 && volleyTune(castForMove('ice-dart')).count === 1, 'a plain bolt became a volley')
  ok(volleyTune({ volley: 6, volleyN: 99 }).count === 12 && volleyTune({ volley: 6, volleySpread: -5 }).spread === 0, 'tune not clamped')
}

// FAN: N unit directions, evenly spread edge to edge across the aim, symmetric, keeping the pitch
{
  const ds = fanDirs(FWD, 6, 50)
  ok(ds.length === 6 && ds.every(d => Math.abs(Math.hypot(d.x, d.y, d.z) - 1) < 1e-9), 'fan dirs are not 6 unit vectors')
  ok(Math.abs(deg(ds[0], ds[5]) - 50) < 1e-6, `edge to edge ${deg(ds[0], ds[5]).toFixed(2)} deg (want 50)`)
  ok(Math.abs(deg(ds[0], ds[1]) - 10) < 1e-6 && Math.abs(deg(ds[2], ds[3]) - 10) < 1e-6, 'fan not evenly spaced')
  ok(Math.abs(deg(ds[0], FWD) - deg(ds[5], FWD)) < 1e-9 && Math.sign(ds[0].x) === -Math.sign(ds[5].x), 'fan not symmetric about the aim')
  const up = fanDirs({ x: 0, y: 0.3, z: -1 }, 4, 30)
  ok(up.every(d => Math.abs(d.y - up[0].y) < 1e-9 && d.y > 0.25), 'fan lost the aim pitch')
  ok(fanDirs(FWD, 1, 50).length === 1 && deg(fanDirs(FWD, 1, 50)[0], FWD) < 1e-9, 'one bolt is not the aim')
}

// TARGET PICK: each bolt its own (nearest its line, in its cone, in range), a free one before a taken one, nothing outside the cone
{
  const c = newCombat(1)
  const L = still(c, -6, -10), M = still(c, 0, -12), R = still(c, 6, -10), far = still(c, 0, -40), back = still(c, 0, 8)
  const ds = fanDirs(FWD, 6, 50), picks = pickTargets(c.hollows, eye, ds, 22, 60)
  ok(new Set(picks.filter(p => p !== null)).size === 3, `6 bolts on 3 Hollows took ${new Set(picks).size} distinct (${picks})`)
  const [e0, e5] = ds[0].x < 0 ? [L, R] : [R, L]
  ok(picks[0] === e0.id && picks[5] === e5.id, `the edge bolts did not take the Hollow on their side (${picks}; L ${L.id} M ${M.id} R ${R.id})`)
  ok(!picks.includes(far.id) && !picks.includes(back.id), 'a bolt picked a Hollow out of range / behind')
  ok(picks.every(p => p !== null), 'a bolt with Hollows in its cone took nobody')
  // independently: two bolts that would both pick the Hollow on the line split, the second takes the free one in its cone
  const c2 = newCombat(1); const on = still(c2, 0.3, -10), off = still(c2, -3, -10)
  const two = pickTargets(c2.hollows, eye, fanDirs(FWD, 2, 10), 22, 60)
  ok(new Set(two).size === 2 && two.includes(on.id) && two.includes(off.id), `two bolts both hunted one Hollow (${two})`)
  const lone = pickTargets([back], eye, ds, 22, 60)
  ok(lone.every(p => p === null), 'a Hollow behind the caster was picked')
  const dead = newCombat(1); const d0 = still(dead, 0, -10); d0.hp = 0
  ok(pickTargets(dead.hollows, eye, ds, 22, 60).every(p => p === null), 'a dead Hollow was picked')
}

// HOMING TURN: capped per step, exact when within the cap, a unit vector
{
  const t1 = turnToward(FWD, { x: 1, y: 0, z: 0 }, 30 * Math.PI / 180)
  ok(Math.abs(deg(FWD, t1) - 30) < 1e-6 && Math.abs(Math.hypot(t1.x, t1.y, t1.z) - 1) < 1e-9 && t1.x > 0, `turn of 30 deg went ${deg(FWD, t1).toFixed(3)}`)
  const t2 = turnToward(FWD, { x: 0.1, y: 0, z: -1 }, Math.PI / 2)
  ok(deg(t2, { x: 0.1, y: 0, z: -1 }) < 1e-6, 'within the cap it did not land on the want')
  ok(deg(turnToward(FWD, { x: 1, y: 0, z: 0 }, 0), FWD) < 1e-9, 'a 0 turn rate still turned')
  const t3 = turnToward(FWD, { x: 0, y: 0, z: 1 }, 0.5)
  ok(Math.abs(deg(FWD, t3) - 0.5 * 180 / Math.PI) < 1e-6, 'straight behind did not turn by the cap')
}

// THE CAST: one Flame Barrage on three Hollows spread apart strikes more than one, the bolts CURVE (direction changes in flight)
{
  const c = newCombat(1)
  const hs = [still(c, -7, -11), still(c, 0, -13), still(c, 7, -11)]
  const r = runCast(c, T, eye, FWD, FB)
  ok(!!r && r.launched !== undefined && c.bolts?.length === 6, `the cast launched ${c.bolts?.length} bolts (want 6)`)
  const d0 = new Map((c.bolts as HomingBolt[]).map(b => [b.id, { ...b.dir }]))
  ok((c.bolts as HomingBolt[]).every(b => b.home && b.home.target !== null), 'a volley bolt hunts nobody')
  let curved = 0
  const arr = flyAll(c, 0.02, i => { if (i === 10) for (const b of c.bolts as HomingBolt[]) if (deg(b.dir, d0.get(b.id)!) > 3) curved++ })
  const struck = new Set(arr.flatMap(a => a.struck))
  ok(struck.size === 3 && hs.every(h => struck.has(h.id)), `the flock struck ${struck.size} of 3 (${[...struck]})`)
  ok(arr.length === 6 && arr.filter(a => a.hit.hit > 0).length === 6, `${arr.filter(a => a.hit.hit > 0).length} of 6 bolts landed`)
  ok(curved >= 4, `only ${curved} bolts had curved 0.2 s in`)
  ok(hs.every(h => (h.fx?.burning ?? 0) > 0), 'a struck Hollow is not burning (the spec status)')
}

// THE CURVE IS REAL: with turn 0 the same fan flies straight and the edge Hollows (off its lines) are missed
{
  const c = newCombat(1)
  const side = [still(c, -9, -9), still(c, 9, -9)]
  runCast(c, T, eye, FWD, { ...FB, volleyN: 2, volleySpread: 10, volleyTurn: 0 } as typeof FB)
  const a = flyAll(c)
  ok(side.every(h => !a.some(x => x.struck.includes(h.id))), 'a bolt that may not turn still reached a Hollow 45 deg off its line')
  const c2 = newCombat(1); const s2 = [still(c2, -9, -9), still(c2, 9, -9)]
  runCast(c2, T, eye, FWD, { ...FB, volleyN: 2, volleySpread: 10 } as typeof FB)
  const a2 = flyAll(c2)
  ok(s2.every(h => a2.some(x => x.struck.includes(h.id))), 'the homing pair did not curve onto both side Hollows')
}

// MISSES WHEN THE TARGET IS GONE: its target dies in flight -> it flies straight on from there (no re-pick), lands on nobody
{
  const c = newCombat(1)
  const h = still(c, 8, -10)
  runCast(c, T, eye, FWD, { ...FB, volleyN: 2, volleySpread: 4 } as typeof FB)
  const bs = c.bolts as HomingBolt[]
  ok(bs.length === 2 && bs.every(b => b.home?.target === h.id), 'both bolts should hunt the lone Hollow')
  for (let i = 0; i < 5; i++) stepBolts(c, T, 0.02)
  const dirBefore = { ...bs[0].dir }
  h.hp = 0   // gone mid-flight
  const other = still(c, 30, -2)   // a fresh Hollow far off its line: it is not re-picked
  const a = flyAll(c)
  ok(bs.every(b => b.home?.target === null), 'a bolt kept a dead target')
  ok(deg(bs[0].dir, dirBefore) < 1e-6, 'a bolt whose target died kept turning')
  ok(a.length === 2 && a.every(x => x.hit.hit === 0) && !a.some(x => x.struck.includes(other.id)), `a bolt whose target died still struck (${JSON.stringify(a.map(x => x.struck))})`)
}

// A PLAIN BOLT IS UNTOUCHED: one bolt, no homing, straight
{
  const c = newCombat(1); still(c, 6, -10)
  runCast(c, T, eye, FWD, castForMove('ice-dart'))
  ok(c.bolts?.length === 1 && !(c.bolts[0] as HomingBolt).home, 'a plain bolt became a homing one')
}

// THE BENCH: saved count / spread / turn ride benchCastSpec into the cast; cleanEntry keeps them in range
{
  const e = cleanEntry({ ...({} as MoveFxEntry), volleyN: 3, volleySpread: 30, volleyTurn: 300 } as MoveFxEntry)
  const sp = benchCastSpec(FB, k => (k === 'keeper:flame-barrage' ? e : null))
  ok(sp.volleyN === 3 && sp.volleySpread === 30 && sp.volleyTurn === 300, `bench tune not carried (${JSON.stringify({ n: sp.volleyN, s: sp.volleySpread, t: sp.volleyTurn })})`)
  const c = newCombat(1); still(c, 0, -10)
  runCast(c, T, eye, FWD, sp)
  ok(c.bolts?.length === 3, `a saved count of 3 launched ${c.bolts?.length}`)
  const none = benchCastSpec(FB, () => null)
  ok(none.volleyN === undefined && none.volleyTurn === undefined, 'nothing saved still carried a tune')
  const wild = cleanEntry({ ...({} as MoveFxEntry), volleyN: 99, volleySpread: 999, volleyTurn: -3 } as MoveFxEntry)
  ok((wild.volleyN ?? 0) <= 12 && (wild.volleySpread ?? 0) <= 160 && (wild.volleyTurn ?? 0) >= 0, `cleanEntry let ${JSON.stringify(wild)} through`)
}
void bodyOf; void ({} as Hollow)

// M453 s2 (Alex 12-05, athernyx a61ca85): UNSHELVED as built; each bolt HURTS and leaves 3 s Burning; the 5 s through-wall mark is gone
{
  ok(!isShelved('flame-barrage') && LIVE_KEEPER_MOVES.some(m => m.id === 'flame-barrage'), 'Flame Barrage is still on the shelf (not offered)')
  ok(FB.damage > 0 && FB.statuses.join() === 'burning' && FB.areaSecs === 3, `spec: damage ${FB.damage}, statuses ${FB.statuses}, ${FB.areaSecs} s`)
  ok(!('markSecs' in FB && (FB as { markSecs?: number }).markSecs), `the through-wall mark is back (markSecs ${(FB as { markSecs?: number }).markSecs})`)
  ok(FB.damage <= castForMove('volcano-spike').damage / 2, `one bolt (${FB.damage}) outweighs half a Volcano Spike: a full flock on one body would beat two`)
  const c = newCombat(1)
  const h = still(c, 0, -12); h.hp = h.maxHp = 5000   // fat: all six land on it without killing it
  runCast(c, T, eye, FWD, FB)
  let prev = h.hp; const drops: number[] = []
  for (let i = 0; i < 2000 && c.bolts?.length; i++) { const a = stepBolts(c, T, 0.02); const k = a.filter(x => x.struck.includes(h.id)).length; for (let j = 0; j < k; j++) drops.push((prev - h.hp) / k); prev = h.hp }   // bolts that land the same step share it
  const per = FB.damage * M245_HOLLOW_SCALE
  ok(drops.length === 6 && drops.every(d => Math.abs(d - per) < 1e-6), `hp drop per bolt ${drops.map(d => d.toFixed(1))} (want 6 x ${per.toFixed(1)})`)
  ok(Math.abs((h.fx?.burning ?? 0) - 3) < 0.2, `burning ${h.fx?.burning} s after the flock (want 3)`)
  ok(!(h.fx as Record<string, number> | undefined)?.revealed, 'a struck Hollow is marked')
  // Burning TICKS on the combat step: one second of it costs FX.burnDps
  const before = h.hp
  for (let i = 0; i < 50; i++) stepCombat(c, T, { x: 0, y: 0, z: 40 }, 0.02)
  ok(before - h.hp >= FX.burnDps * 0.95 && before - h.hp <= FX.burnDps * 1.05 + 1e-6, `1 s of Burning cost ${(before - h.hp).toFixed(2)} (want ${FX.burnDps.toFixed(2)})`)
}

console.log(`volley: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
