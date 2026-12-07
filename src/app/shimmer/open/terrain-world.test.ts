// Terrain world oracle. Run: npx tsx src/app/shimmer/open/terrain-world.test.ts
//
// The voxel feel oracle already runs against these queries (`LOCO_WORLD=terrain` on
// voxel3d/locomotion.test.ts) — but its worlds are cells, so they never touch the LAND. This file
// is the land: slopes you walk, slopes that stop you, a rock you vault, a cliff you climb, a pond.

import { createLoco, tickLocomotion, RUN_SPEED, type LocoInput } from './shared/locomotion'
import { terrainWorld, MAX_WALK_GRADIENT, type Box, type Shape } from './terrain-world'

let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

const DT = 1 / 60
const input = (o: Partial<LocoInput> = {}): LocoInput => ({
  mvX: 0, mvZ: 0, fwdX: 1, fwdZ: 0, rightX: 0, rightZ: 1,
  jumpKey: false, crouchKey: false, dt: DT, ...o,
})
const shape = (ground: (x: number, z: number) => number, solids: Box[] = [], water: Box[] = []): Shape =>
  ({ ground, solids: () => solids, water: () => water })
const run = (w: ReturnType<typeof terrainWorld>, s: ReturnType<typeof createLoco>, frames: number, o: Partial<LocoInput> = {}) => {
  let air = 0
  for (let i = 0; i < frames; i++) { tickLocomotion(s, input(o), w); if (s.airborne) air++ }
  return air
}

// ── flat land: you stand on it and the sprint ramp still earns its top ───────────────────────────
{
  const w = terrainWorld(shape(() => 5))
  const s = createLoco(0, 7, 0)
  run(w, s, 90)
  ok(Math.abs(s.py - 5) < 1e-6 && !s.airborne, `falls onto flat land and stands (feet ${s.py.toFixed(3)})`)
  run(w, s, 150, { mvX: 1 })
  ok(Math.abs(s.hvx - RUN_SPEED) < 0.05, `the ramp tops out at RUN_SPEED on land (${s.hvx.toFixed(2)})`)
}

// ── a gentle hill (20°): up and down it without leaving the ground ──────────────────────────────
{
  const k = Math.tan(20 * Math.PI / 180)
  const w = terrainWorld(shape((x) => 5 + Math.max(0, x) * k))
  const s = createLoco(-3, 5, 0)
  run(w, s, 10)
  const air = run(w, s, 180, { mvX: 1 })
  ok(s.px > 8 && s.py > 5 + (s.px - 0.5) * k - 0.05, `walks up a 20° hill (x ${s.px.toFixed(1)}, feet ${s.py.toFixed(2)})`)
  ok(air <= 2, `uphill stays grounded (${air} airborne frames)`)
  const air2 = run(w, s, 120, { mvX: -1, fwdX: -1 })
  ok(air2 <= 3, `★ downhill stays grounded — no stair-step hopping (${air2} airborne frames)`)
}

// ── a steep bank (60°): it is a wall, not a hill ────────────────────────────────────────────────
{
  const k = Math.tan(60 * Math.PI / 180)
  ok(k > MAX_WALK_GRADIENT, 'the test bank really is past the walk limit')
  const w = terrainWorld(shape((x) => 5 + Math.max(0, x) * k))
  const s = createLoco(-3, 5, 0)
  run(w, s, 10)
  run(w, s, 180, { mvX: 1 })
  ok(s.py < 5.6, `★ running at a 60° bank does not walk up it (feet ${s.py.toFixed(2)})`)
  ok(s.px < 0.1, `the bank stops the body at its foot (x ${s.px.toFixed(2)})`)
}

// ── a waist-high rock on land: jump into it = vault, not a ballistic hop ─────────────────────────
{
  const rock: Box = { x0: 2, y0: 4, z0: -2, x1: 4, y1: 6, z1: 2 }   // top 1.0 above the land at 5
  const w = terrainWorld(shape(() => 5, [rock]))
  const s = createLoco(0, 5, 0)
  run(w, s, 10)
  let vaulted = false
  for (let i = 0; i < 60; i++) {
    tickLocomotion(s, input({ mvX: 1, jumpKey: s.px > 1.3 }), w)
    if (s.vaulting) vaulted = true
  }
  ok(vaulted, '★ jumping at a 1m rock vaults it')
  ok(Math.abs(s.py - 6) < 0.05 || s.px > 4, `and the keeper ends up on (or over) it (x ${s.px.toFixed(2)}, feet ${s.py.toFixed(2)})`)
}

// ── a 3m cliff: hold into it + jump = climb, and the climb tops out onto the land above ─────────
{
  const w = terrainWorld(shape((x) => (x >= 3 ? 8 : 5)))
  const s = createLoco(2.0, 5, 0)
  run(w, s, 10)
  run(w, s, 40, { mvX: 1 })
  let climbed = 0
  for (let i = 0; i < 150; i++) { tickLocomotion(s, input({ mvX: 1, jumpKey: true }), w); if (s.climbing || s.hanging) climbed++ }
  ok(climbed > 0, '★ a 3m land cliff is climb country')
  ok(s.py >= 7.95, `★ the climb tops out onto the plateau (feet ${s.py.toFixed(2)})`)
}

// ── a pond: a water box over a dip in the land ──────────────────────────────────────────────────
{
  const pond: Box = { x0: -10, y0: 0, z0: -10, x1: 10, y1: 5, z1: 10 }
  const w = terrainWorld(shape(() => 1, [], [pond]))
  const s = createLoco(0, 6, 0)
  run(w, s, 120)
  ok(s.swimming, 'deep water swims')
  run(w, s, 120, { jumpKey: true })
  ok(s.py > 3.4, `Space swims up toward the surface (feet ${s.py.toFixed(2)})`)
}

// ── M446 s8 (12-07, m273s4 leg A on the v2 Wilds): a swimmer who sank onto a SLOPING sea floor swims off it. The v2 sea bed
// shelves (relief off, -6 m a few metres out); her footprint's uphill corners stood above her feet, so bodyFree refused every
// step (out, in, along the shore) and she lay frozen on the bottom with W held, 0 m/s. Flat beds (v1: -1.2) never showed it.
{
  const k = Math.tan(15 * Math.PI / 180)
  const sea: Box = { x0: -40, y0: -20, z0: -40, x1: 40, y1: 0, z1: 40 }
  const bed = (x: number) => -1 - Math.max(0, x) * k   // deeper going +x (out to sea)
  for (const [dir, mv] of [['out (downhill)', { mvX: 1 }], ['back (uphill)', { mvX: -1 }], ['along the shore', { mvZ: 1 }]] as const) {
    const w = terrainWorld(shape(bed, [], [sea]))
    const s = createLoco(12, bed(12), 0)   // set down on the bed, the way a tp (or a long sink) leaves her
    run(w, s, 30)
    const x0 = s.px, z0 = s.pz
    run(w, s, 120, mv)
    const moved = Math.hypot(s.px - x0, s.pz - z0)
    ok(s.swimming && moved > 3, `★ a swimmer on a sloping bed swims ${dir} (${moved.toFixed(2)} m in 2 s, swimming ${s.swimming})`)
    ok(s.py >= bed(s.px) - 0.02, `  and never sinks into the bed going ${dir} (feet ${s.py.toFixed(2)}, bed ${bed(s.px).toFixed(2)})`)
  }
  // the glide is over a bed, not through a wall: a sheer 3 m underwater step still stops her at its foot
  const w = terrainWorld(shape(x => x < 15 ? -6 : -3, [], [sea]))
  const s = createLoco(12, -6, 0)
  run(w, s, 120, { mvX: 1 })
  ok(s.px < 15 - 0.29 && s.py < -5, `  an underwater wall still stops a swimmer (x ${s.px.toFixed(2)}, feet ${s.py.toFixed(2)})`)
}

// ── a fast hop that comes down on an UPHILL slope keeps its speed (Alex 11-18 after the Wilds relief:
// "when I try to slide jump it seems like I'm catching something on the jump and it's canceling out the
// momentum"). Airborne and falling, the rising land ahead reaches the feet a frame before the vertical
// step lands them; that used to read as a WALL: the axis zeroed and the air bank collapsed to the sliver.
{
  // the same hop onto FLAT land is the yardstick: landing uphill must cost no more speed than landing on the flat
  const k = Math.tan(20 * Math.PI / 180)
  const hop = (g: (x: number, z: number) => number) => {
    const w = terrainWorld(shape(g)), s = createLoco(-2, 5.6, 0)
    s.airborne = true; s.hvx = 11; s.vy = -2; s.airSpeed = 11
    const sp: number[] = []
    for (let i = 0; i < 15; i++) { tickLocomotion(s, input({ mvX: 1 }), w); sp.push(Math.hypot(s.hvx, s.hvz)) }
    return { sp, x: s.px }
  }
  const flat = hop(() => 5), up = hop((x) => 5 + Math.max(0, x) * k)
  const worst = Math.max(...up.sp.map((v, i) => flat.sp[i] - v))
  ok(worst < 0.5, `a hop landing uphill keeps the speed it keeps on the flat (worst gap ${worst.toFixed(2)} m/s, slowest uphill ${Math.min(...up.sp).toFixed(2)})`)
  ok(up.x > flat.x - 0.3, `and covers the ground it covers on the flat (x ${up.x.toFixed(2)} vs ${flat.x.toFixed(2)})`)
}
// ── but a steep face caught in the air is still a wall (no climbing a cliff by hopping at it) ──────
{
  const w = terrainWorld(shape((x) => (x > 0 ? 5 + x * 3 : 5)))
  const s = createLoco(-1, 5.3, 0)
  s.airborne = true; s.hvx = 11; s.vy = -1; s.airSpeed = 11
  run(w, s, 20, { mvX: 1 })
  ok(s.px < 0.6, `a steep rise still stops a hop (x ${s.px.toFixed(2)})`)
}

console.log(`\nterrain-world: ${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log('  ✗ ' + f)
if (fails.length) process.exit(1)
console.log('✅ the walker stands on land')
