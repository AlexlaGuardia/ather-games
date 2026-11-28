// BETA M253 (Alex 11-28): the keeper turns to face her following spirits (the check-out / feed mode) -> they LOOK AT HER.
// Run: npx tsx src/app/shimmer/open/shared/face-keeper.test.ts
// 1. facesCompany (the look-at decision): faced only stood still, within FACE.enter of the spirits' middle, kept until
//    FACE.leave (hysteresis), never for spirits out of reach.  2. the live formation turns the SPIRITS' slots (not the
//    Mana'mal's) to the keeper while faced.  3. every spirit look's real trot meets her eye within 15 deg in 0.5 s of her
//    turn (the slowest turner too), and looks away again (her slot's outward face) once she turns back.
import { facesCompany, lookAtKeeper, makeFormation, headingTo, FACE, type Member, type Keeper, type Vec } from './follow-formation'
import { makeTrot, type SpiritNav } from '../ather/spirit-trot'
import { SPIRIT_MODELS, SPIRIT_RIGS } from '../ather/spirit-models'
import { bodyRadius } from '../ather/obstacles'
import { GROWN } from '../../sprites/creature-size'
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const deg = (r: number) => r * 180 / Math.PI
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// ── 1. the decision. Keeper at the origin; yaw 0 looks down -z (forward = (-sin yaw, -cos yaw)); the trio behind, at +z
const K0: Keeper = { x: 0, z: 0, yaw: 0 }, trio: Vec[] = [{ x: -1.5, z: 1.8 }, { x: 0, z: 2.3 }, { x: 1.5, z: 1.8 }]
ok(!facesCompany(K0, trio, false), 'back to them (yaw 0): not faced')
ok(facesCompany({ ...K0, yaw: Math.PI }, trio, false), 'turned round (yaw pi): faced')
ok(!facesCompany({ ...K0, yaw: Math.PI }, trio, true), 'turned round but WALKING: not faced')
ok(!facesCompany({ ...K0, yaw: Math.PI }, [], false), 'no spirits: not faced')
ok(!facesCompany({ ...K0, yaw: Math.PI }, trio.map(p => ({ x: p.x, z: p.z + FACE.near + 1 })), false), 'spirits out of reach: not faced')
const off = (d: number): Keeper => ({ ...K0, yaw: Math.PI + d * Math.PI / 180 })   // the trio's middle is straight down +z
ok(facesCompany(off(45), trio, false) && !facesCompany(off(55), trio, false), `enters at ${deg(FACE.enter)} deg (45 in, 55 out)`)
ok(facesCompany(off(65), trio, false, true) && !facesCompany(off(75), trio, false, true), `once faced, leaves past ${deg(FACE.leave)} deg (65 kept, 75 gone)`)
ok(facesCompany(off(-45), trio, false) && !facesCompany(off(-55), trio, false), 'both sides alike')
ok(FACE.enter < FACE.leave, 'enter < leave (the hysteresis has a gap)')

// lookAtKeeper: spirits face the keeper from their slot, the Mana'mal keeps its own
const ms: Member[] = [{ id: 'a', kind: 'spirit', r: 0.3 }, { id: 'mm', kind: 'manamal', r: 0.3 }]
const la = lookAtKeeper({ layout: 'arc', slots: { a: { x: 2, z: 2, face: 0.5 }, mm: { x: -3, z: 3, face: 0.5 } } }, { x: 0, z: 0 }, ms)
ok(la.slots.a.look === true && Math.abs(wrap(la.slots.a.face - headingTo({ x: 2, z: 2 }, { x: 0, z: 0 }))) < 1e-9, 'lookAtKeeper: the spirit faces the keeper')
ok(!la.slots.mm.look && la.slots.mm.face === 0.5, "lookAtKeeper: the Mana'mal keeps its slot's face")

// ── 2. the live formation
{ const r = bodyRadius(GROWN.fox), team: Member[] = [{ id: 's1', kind: 'spirit', r }, { id: 's2', kind: 'spirit', r }, { id: 's3', kind: 'spirit', r }, { id: 'mm', kind: 'manamal', r: 0.3 }]
  const f = makeFormation(() => team), k: Keeper = { x: 0, z: 0, yaw: 0 }
  for (let n = 0; n < 120; n++) f.tick(k, 1 / 60)
  ok(!f.state().facing && !Object.values(f.last().slots).some(s => s.look), 'formation: back to them, no one looks')
  k.yaw = Math.PI; f.tick(k, 1 / 60)
  ok(f.state().facing, 'formation: turned round in place = faced at once')
  ok(['s1', 's2', 's3'].every(id => f.last().slots[id].look && Math.abs(wrap(f.last().slots[id].face - headingTo(f.last().slots[id], k))) < 1e-9), 'formation: the three spirit slots face the keeper')
  ok(!f.last().slots.mm.look, "formation: the Mana'mal's does not")
  for (let n = 0; n < 60; n++) f.tick(k, 1 / 60)
  ok(f.state().facing, 'formation: held while she keeps facing them (the arc does not swing round on a turn in place)')
  k.yaw = 0; f.tick(k, 1 / 60)
  ok(!f.state().facing && !Object.values(f.last().slots).some(s => s.look), 'formation: turned away = back to normal')
  k.yaw = Math.PI; f.tick(k, 1 / 60); k.z -= 0.2; f.tick(k, 1 / 60); k.z -= 0.2; f.tick(k, 1 / 60)
  ok(!f.state().facing, 'formation: walking (12 m/s step) = not the check-out mode') }

// ── 3. the real trot, every spirit look (the slowest turner included)
const looks = [...Object.entries(SPIRIT_MODELS), ...Object.entries(SPIRIT_RIGS).map(([s, L]) => [`${s} (rig)`, L] as const)].filter(([, L]) => !!L)
let slowest = Infinity
for (const [tag, L] of looks) {
  const sp = tag.split(' ')[0] as keyof typeof GROWN, r = bodyRadius(GROWN[sp] ?? { height: 0.5 })
  const team: Member[] = [{ id: 'a', kind: 'spirit', r }, { id: 'b', kind: 'spirit', r }, { id: 'c', kind: 'spirit', r }]
  const where = new Map<string, Vec>(), f = makeFormation(() => team, id => where.get(id)), k: Keeper = { x: 0, z: 0, yaw: 0 }
  const nav: SpiritNav = { home: { x: 0, z: 0 }, rMin: 0.9, rMax: 1.5, blocked: () => false, roam: { maxLeg: 4, away: 2 }, perch: { y: 0.5 } }
  const trots = team.map((m, i) => { const t = makeTrot(nav, 3 + i * 5, L!.trot); t.follow(() => ({ ...k, slot: f.last().slots[m.id] })); return t })
  slowest = Math.min(slowest, L!.trot?.turnK ?? 11)
  const step = (n: number) => { for (let i = 0; i < n; i++) { f.tick(k, 1 / 60); trots.forEach((t, j) => { const p = t.step(1 / 60); where.set(team[j].id, { x: p.x, z: p.z }) }) } }
  const offEye = () => trots.map(t => { const p = t.pose(); return Math.abs(deg(wrap(p.yaw - Math.atan2(k.x - p.x, k.z - p.z)))) })
  step(60 * 10)                                    // they come to their places behind her, stopped (each faces out)
  const before = offEye()
  k.yaw = Math.PI; step(30)                        // she turns round to them: 0.5 s
  const at = offEye()
  ok(at.every(a => a < 15), `${tag}: all three look at her within 15 deg 0.5 s after she turns (${at.map(a => a.toFixed(1)).join(', ')}; before ${before.map(a => a.toFixed(0)).join(', ')})`)
  step(60 * 2); const held = offEye()
  ok(held.every(a => a < 15), `${tag}: and hold it while faced (${held.map(a => a.toFixed(1)).join(', ')})`)
  k.yaw = 0; step(60 * 2)                          // she turns away: her slot's outward face again
  const away = offEye()
  ok(!f.state().facing && away.every(a => a > 60), `${tag}: turned away -> back to following (out-facing ${away.map(a => a.toFixed(0)).join(', ')})`)
}
ok(slowest <= 4, `the sweep includes a slow turner (turnK ${slowest})`)

console.log(`face-keeper: ${pass} pass, ${fails.length} fail`)
for (const m of fails) console.log('  FAIL ' + m)
if (fails.length) process.exit(1)
