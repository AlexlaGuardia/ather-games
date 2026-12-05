// Run: npx tsx src/app/shimmer/open/shared/lance-dash.test.ts
// BETA M441 (Alex 12-05, Move Bench): (1) PRESSURE LANCE IS A DASH: a fixed distance along the aim, stopped short by the first wall,
// tunable on the Workbench (Distance / Speed, saved to move-fx.json). (2) the in-game set: Static Burst in, Forked Bolt to the shelf.
import { readFileSync } from 'node:fs'
import { startDash, dashStep, DASH_SUBSTEP, DASH_STEP_UP, type DashWorld } from './lance-dash'
import { castForMove } from '../../play3d/cast'
import { press, freshClock, castsHere } from './casting'
import { cleanEntry, benchCastSpec, isDashKeeper, dashOf, copySettings, DASH_DIST, DASH_SPEED, type MoveFxEntry } from './move-fx'
import { isShelved, LIVE_KEEPER_MOVES } from '../../play3d/keeper-moves'
import { DEMO_POOL, creationOptions } from '../../play3d/birth-pick'
import { liveMoveKeys, benchMoves } from '../../dev/editors/moves-bench/move-list'

let pass = 0
const fails: string[] = []
const ok = (c: unknown, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e

// an open field at y=0, with an optional wall: the body (radius 0.3) is blocked once its centre is within 0.3 of the plane z = wallZ
const field = (wallZ: number | null, step?: { z: number; h: number }): DashWorld => ({
  bodyFree: (_x, z, feetY) => {
    if (wallZ !== null && z <= wallZ + 0.3) return false
    if (step && z <= step.z && feetY < step.h - 1e-9) return false
    return true
  },
  floorAt: (_x, z, feetY, cap) => { const top = step && z <= step.z ? step.h : 0; return top <= feetY + cap ? top : null },
})
const run = (w: DashWorld, dist: number, speed: number, yaw = 0, dt = 1 / 60) => {
  const b = { px: 0, py: 0, pz: 0 }, d = startDash(yaw, dist, speed)!
  let frames = 0
  while (dashStep(d, b, dt, w) && frames < 10000) frames++
  return { b, d, frames: frames + 1 }
}

console.log('── A. the spec: Pressure Lance is a Hydro dash with a short cooldown ──')
const pl = castForMove('pressure-lance')
ok(pl.archetype === 'impulse' && pl.motion === 'dash', 'pressure-lance is an impulse dash')
ok(pl.dashDist > 0 && pl.dashSpeed > 0 && pl.cooldownMs > 0 && pl.cooldownMs <= 4000, `distance, speed and a short cooldown (${pl.dashDist} m, ${pl.dashSpeed} m/s, ${pl.cooldownMs} ms)`)
ok(!pl.ampCover && !pl.ampShield && pl.surgeSecs === 0, 'it no longer amps the rounds')
ok(castsHere(pl), 'the open world carries a dash out (keeper side)')
ok(press('tactical', 'pressure-lance', freshClock(pl), 1e12, 1e9).ok, 'Q casts it')

console.log('── B. the dash math: distance, direction, speed ──')
{
  const r = run(field(null), 8, 32)
  ok(near(Math.hypot(r.b.px, r.b.pz), 8, 1e-6), `an open dash goes exactly its distance (${Math.hypot(r.b.px, r.b.pz)})`)
  ok(near(r.b.pz, -8, 1e-6) && near(r.b.px, 0, 1e-6), 'yaw 0 = straight down -z (the walker\'s forward)')
  ok(r.frames === Math.ceil(8 / (32 / 60)) , `it takes distance / speed (${r.frames} frames at 60 fps)`)
  ok(!r.d.blocked && near(r.d.went, 8), 'not blocked, went = distance')
  const r2 = run(field(null), 8, 32, Math.PI / 2)
  ok(near(r2.b.px, -8, 1e-6) && near(r2.b.pz, 0, 1e-6), 'yaw 90 = down -x (the aim turns it)')
  const slow = run(field(null), 8, 16), fast = run(field(null), 8, 48)
  ok(slow.frames > r.frames && fast.frames < r.frames && near(Math.hypot(slow.b.px, slow.b.pz), 8) && near(Math.hypot(fast.b.px, fast.b.pz), 8), 'speed changes the time, never the distance')
  const big = run(field(null), 8, 32, 0, 0.5)
  ok(near(Math.hypot(big.b.px, big.b.pz), 8), 'a slow frame (0.5 s) still stops at the distance, not past it')
  ok(startDash(0, 0, 32) === null && startDash(0, 8, 0) === null && startDash(NaN, 8, 32) === null, 'no distance / speed / aim = no dash')
}

console.log('── C. a wall stops it SHORT, never through ──')
{
  const r = run(field(-5), 8, 32)
  ok(r.d.blocked, 'the wall ends the dash')
  ok(r.b.pz > -5 - 1e-9 + 0.3 - 1e-9 && r.b.pz <= -5 + 0.3 + DASH_SUBSTEP + 1e-9, `it stops within one sub-step of the wall, on the near side (pz ${r.b.pz.toFixed(3)})`)
  ok(r.d.went < 8, 'it went less than its distance')
  const thin = { bodyFree: (_x: number, z: number) => !(z < -3 && z > -3.25), floorAt: () => 0 } as DashWorld
  const t = run(thin, 8, 60, 0, 0.5)
  ok(t.d.blocked && t.b.pz >= -3, `★ a thin wall (0.25 m) is never skipped, even at top speed on a slow frame (pz ${t.b.pz.toFixed(2)})`)
  const r0 = run(field(-0.25), 8, 32)
  ok(r0.d.blocked && r0.b.pz === 0 && r0.d.went === 0, 'face to a wall: it does not move at all')
}

console.log('── D. a half-step rise is climbed like the walker climbs it; a full block is a wall ──')
{
  const s = run(field(null, { z: -3, h: 0.5 }), 8, 32)
  ok(!s.d.blocked && near(s.b.py, 0.5) && near(s.b.pz, -8), 'a 0.5 rise: up and on, full distance')
  const w = run(field(null, { z: -3, h: 1 }), 8, 32)
  ok(w.d.blocked && w.b.py === 0 && w.b.pz > -3, 'a 1.0 rise: a wall, stopped short')
  ok(DASH_STEP_UP >= 0.5 && DASH_STEP_UP < 1, 'step-up = the walker\'s half block')
}

console.log('── E. the Workbench knobs: Distance + Speed, saved, read by the game ──')
ok(isDashKeeper('keeper:pressure-lance') && !isDashKeeper('keeper:quickform') && !isDashKeeper('spirit:mana_pulse'), 'only a keeper dash carries the knobs')
const raw = { status: 'tuned', note: '', base: 'burst', fx: {}, dashDist: 12.26, dashSpeed: 999 }
const e = cleanEntry(raw, 'keeper:pressure-lance')
ok(e.dashDist === 12.5 && e.dashSpeed === DASH_SPEED.max, `saved in bounds, to their step (${e.dashDist}, ${e.dashSpeed})`)
ok(cleanEntry({ ...raw, dashDist: -4 }, 'keeper:pressure-lance').dashDist === DASH_DIST.min, 'a low distance clamps up')
ok(cleanEntry(raw, 'spirit:mana_pulse').dashDist === undefined, 'a spirit move never keeps a dash')
ok(cleanEntry({ status: 'tuned', note: '', base: 'burst', fx: {} }, 'keeper:pressure-lance').dashDist === undefined, 'unsaved = absent')
const saved = (k: string): MoveFxEntry | null => (k === 'keeper:pressure-lance' ? e : null)
const sp = benchCastSpec(castForMove('pressure-lance'), saved)
ok(sp.dashDist === 12.5 && sp.dashSpeed === DASH_SPEED.max, '★ the game runs the saved distance / speed (benchCastSpec)')
const own = benchCastSpec(castForMove('pressure-lance'), () => null)
ok(own.dashDist === pl.dashDist && own.dashSpeed === pl.dashSpeed, 'nothing saved = the move\'s own')
const half = cleanEntry({ ...raw, dashSpeed: undefined }, 'keeper:pressure-lance')
ok(benchCastSpec(castForMove('pressure-lance'), () => half).dashSpeed === pl.dashSpeed && dashOf('keeper:pressure-lance', half).dist === 12.5, 'one knob saved = that one, the other the code\'s')
const cp = copySettings({ ...e, dashDist: undefined, dashSpeed: undefined } as MoveFxEntry, e, 'keeper:pressure-lance')
ok(cp.dashDist === undefined && cp.dashSpeed === undefined, 'copy-from a move with no dash drops the dash knobs')

console.log('── F. the page wiring (source): the Wilds and the continent run the dash; the bench declares the knobs ──')
const ather = readFileSync(new URL('../ather/page.tsx', import.meta.url), 'utf8')
const cont = readFileSync(new URL('../continent/page.tsx', import.meta.url), 'utf8')
const bench = readFileSync(new URL('../../dev/editors/moves-bench/MoveBench.tsx', import.meta.url), 'utf8')
ok(ather.includes("if (sp.motion === 'dash') {") && ather.includes('dashStep(d, lc, dt, dashWorld.current)') && ather.includes('dashWorld.current = world'), 'the Wilds walker steps the dash against its own world (walls included)')
ok(cont.includes("if (sp.motion === 'dash') lanceDash.current = startDash(") && cont.includes('dashStep(d, lc, Math.min(frameDt, 0.05), fw.world)'), 'the continent walker too')
ok(bench.includes('data-knob="dashDist"') && bench.includes('data-knob="dashSpeed"') && bench.includes('isDashKeeper(moveKey) && <DashKnobs'), 'the Workbench shows Distance + Speed on a dash move')

console.log('── G. the in-game set: Static Burst in, Forked Bolt on the shelf ──')
ok(!isShelved('static-burst') && isShelved('forked-bolt'), 'the shelf swap')
ok(DEMO_POOL.has('static-burst') && !DEMO_POOL.has('forked-bolt'), 'the creation pool swap')
ok(LIVE_KEEPER_MOVES.some(m => m.id === 'static-burst') && !LIVE_KEEPER_MOVES.some(m => m.id === 'forked-bolt'), 'live moves')
ok(['lightning', 'tempest', 'breeze', 'illuminate'].every(r => creationOptions(r, 'tactical').some(m => m.id === 'static-burst')), 'every storm-born keeper may pick Static Burst at creation')
const live = liveMoveKeys()
ok(live.has('keeper:static-burst') && !live.has('keeper:forked-bolt'), '★ the Move Bench files Static Burst In game and Forked Bolt On the shelf')
const bm = benchMoves(live)
ok(bm.find(m => m.key === 'keeper:static-burst')?.inGame === true && bm.find(m => m.key === 'keeper:forked-bolt')?.inGame === false, 'bench rows agree')
ok(castsHere(castForMove('static-burst')) && press('tactical', 'static-burst', freshClock(castForMove('static-burst')), 1e12, 1e9).ok, 'Static Burst casts in the open world (a surge)')
ok(live.has('keeper:pressure-lance'), 'Pressure Lance stays in game (a Hydro creation word)')

console.log(`lance-dash: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
