// BETA M273 s4: THE SWIMMER. Run: npx tsx src/app/shimmer/open/shared/swimmer.test.ts
import { SWIMMERS, swimmerOptions, activeSwimmer, swimmerPose, swimmerDef, swimHeading } from './swimmer'
import { createLoco, tickLocomotion, SWIM_SPEED, type LocoInput } from './locomotion'
import { terrainWorld, type Box, type Shape } from '../terrain-world'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// ── the list: only owned water-able ones ─────────────────────────────────────────────────────────
ok(SWIMMERS.map(s => s.id).join() === 'wakepup,deepsail,stillwyrm', 'the swimmers are canon\'s three: Wakepup, Deepsail, Stillwyrm')
ok(swimmerOptions([], { owner: false }).length === 0, 'a keeper owning none: an empty Swimmer list')
ok(swimmerOptions(['drifthorn', 'sporeling', 'glowmite'], { owner: false }).length === 0, 'land Mana\'mals never list as swimmers')
ok(swimmerOptions(['wakepup', 'drifthorn'], { owner: false }).map(s => s.id).join() === 'wakepup', 'Wakepup owned: only Wakepup lists')
ok(swimmerOptions(['wakepup', 'deepsail'], { owner: false }).map(s => s.id).join() === 'wakepup,deepsail', 'both Rinning ones owned: both list')
ok(swimmerOptions([], { owner: true }).map(s => s.id).join() === 'stillwyrm', 'the Stillwyrm lists for its keeper only')
ok(!swimmerOptions(['wakepup'], { owner: false }).some(s => s.id === 'stillwyrm'), 'never for anyone else')
// ── the active one ──
ok(activeSwimmer('wakepup', ['wakepup'], { owner: false }, 15)?.how === 'tow', 'Wakepup picked, owned, Rinning 15: it tows')
ok(activeSwimmer('wakepup', ['wakepup'], { owner: false }, 14) === null, 'under Rinning 15: no swimmer, she bobs')
ok(activeSwimmer('wakepup', [], { owner: false }, 50) === null, 'a pick she no longer owns: none')
ok(activeSwimmer('drifthorn', ['drifthorn'], { owner: false }, 99) === null, 'a land Mana\'mal is never a swimmer')
ok(activeSwimmer(null, ['wakepup'], { owner: false }, 99) === null, 'no pick: none')
ok(activeSwimmer('deepsail', ['deepsail'], { owner: false }, 100)?.how === 'ride', 'Deepsail: she rides')
ok(activeSwimmer('stillwyrm', [], { owner: true }, 1)?.how === 'carry', 'the Stillwyrm carries its keeper at any level')
ok(activeSwimmer('stillwyrm', [], { owner: false }, 99) === null, 'the Stillwyrm for nobody else')
ok(SWIMMERS.every(s => s.mult > 1), 'every swimmer is faster than the bob')
// ── the pose ──
{
  const w = swimmerDef('wakepup'), p = swimmerPose(w, { x: 0, y: -1, z: 0, heading: 0, top: 0 })
  ok(Math.abs(p.z + w.ahead) < 1e-9 && Math.abs(p.x) < 1e-9 && p.y < 0 && p.y > -0.4, `tow: it swims ahead (-z at heading 0) at the top (${JSON.stringify(p)})`)
  const d = swimmerDef('deepsail'), q = swimmerPose(d, { x: 3, y: 0.08, z: 4, heading: 1, top: 0 })
  ok(q.x === 3 && q.z === 4 && Math.abs(q.y - (0.08 - d.under)) < 1e-9, 'ride: it is under her, its deck at her feet')
  ok(Math.abs(swimHeading(1, 0, 0) - Math.atan2(-1, 0)) < 1e-9 && swimHeading(0, 0, 0.7) === 0.7, 'heading: along motion, else where she looks')
}

// ── the physics (locomotion): a pond 4 m deep ──
const DT = 1 / 60
const input = (o: Partial<LocoInput> = {}): LocoInput => ({ mvX: 0, mvZ: 0, fwdX: 1, fwdZ: 0, rightX: 0, rightZ: 1, jumpKey: false, crouchKey: false, dt: DT, ...o })
const pond: Box = { x0: -40, y0: 0, z0: -40, x1: 40, y1: 5, z1: 40 }
const shape: Shape = { ground: () => 1, solids: () => [], water: () => [pond] }
const world = terrainWorld(shape)
const swimRun = (hold: number | null, mult: number) => {
  const s = createLoco(0, 3, 0); s.swimHold = hold; s.swimMult = mult
  for (let i = 0; i < 120; i++) tickLocomotion(s, input(), world)
  const x0 = s.px
  for (let i = 0; i < 180; i++) tickLocomotion(s, input({ mvX: 1 }), world)
  return { s, v: (s.px - x0) / (180 * DT) }
}
{
  const bob = swimRun(null, 1)
  ok(bob.s.swimming && bob.v <= SWIM_SPEED + 0.01, `no swimmer: she bobs at the swim pace (${bob.v.toFixed(2)} m/s)`)
  const tow = swimRun(swimmerDef('wakepup').hold, swimmerDef('wakepup').mult)
  ok(tow.s.swimming && tow.v > bob.v * 1.3, `the tow is faster than the bob (${tow.v.toFixed(2)} vs ${bob.v.toFixed(2)} m/s)`)
  ok(Math.abs(tow.s.py - (5 - 1.0)) < 0.25, `tow: her feet are held ~1 m under the top (feet ${tow.s.py.toFixed(2)})`)
  const ride = swimRun(swimmerDef('deepsail').hold, swimmerDef('deepsail').mult)
  ok(ride.s.swimming && ride.v > tow.v, `the ride is faster still (${ride.v.toFixed(2)} m/s)`)
  ok(Math.abs(ride.s.py - (5 + 0.08)) < 0.25, `ride: she sits up on its back, feet at the top (feet ${ride.s.py.toFixed(2)})`)
  // Space lets go with a jump
  const s = ride.s
  tickLocomotion(s, input({ jumpKey: true }), world)
  ok(s.vy > 5 && !s.swimHeld, `Space: a jump off its back (vy ${s.vy.toFixed(2)})`)
}
// on land the swimmer changes nothing
{
  const land: Shape = { ground: () => 1, solids: () => [], water: () => [] }, lw = terrainWorld(land)
  const a = createLoco(0, 1, 0), b = createLoco(0, 1, 0); b.swimHold = -1; b.swimMult = 2
  for (let i = 0; i < 120; i++) { tickLocomotion(a, input({ mvX: 1 }), lw); tickLocomotion(b, input({ mvX: 1 }), lw) }
  ok(a.px === b.px && a.py === b.py && !b.swimming, 'on land a picked swimmer changes nothing')
}
// the bank: pushing into it lets go, the walk takes her out
{
  const bankShape: Shape = { ground: (x: number) => (x > 6 ? 5.4 : 1), solids: () => [], water: () => [{ x0: -40, y0: 0, z0: -40, x1: 6, y1: 5, z1: 40 }] }
  const bw = terrainWorld(bankShape), s = createLoco(0, 3, 0); s.swimHold = swimmerDef('wakepup').hold; s.swimMult = 1.6
  let out = false
  for (let i = 0; i < 900 && !out; i++) { tickLocomotion(s, input({ mvX: 1, jumpKey: i % 30 < 3 }), bw); if (s.px > 6.5 && !s.airborne) out = true }
  ok(out, `towed to the bank, she gets out onto land (x ${s.px.toFixed(2)}, feet ${s.py.toFixed(2)})`)
}

console.log(fails.length ? `❌ swimmer: ${pass} pass, ${fails.length} FAIL\n  ${fails.join('\n  ')}` : `✅ swimmer: ${pass} asserts pass`)
process.exit(fails.length ? 1 : 0)
