// BETA M440 Tidal Arms grapple: the pure reel (anchor pick, stop short of a face, the ledge hop, cancel, a foe-less miss).
//   npx tsx src/app/shimmer/open/shared/grapple.test.ts
import { GRAPPLE, GRAPPLE_TUNE, pickAnchor, startReel, stepReel, releaseReel, reelTarget, hopSpeed, LIP_OVER, type Reel, type ReelEnd } from './grapple'
import { cleanEntry, copySettings, grappleOf, isGrappleMove } from './move-fx'
import { GRAPPLE_REACH, GRAPPLE_PULL } from './grapple'
import { terrainWorld, type Box, type Shape } from '../terrain-world'
import { createLoco, tickLocomotion, BODY_R, type LocoState, type LocoWorld } from './locomotion'
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('✗ ' + m) } }

/** flat land at y 0 plus boxes */
const world = (boxes: Box[], ground = (_x: number, _z: number) => 0): LocoWorld => {
  const shape: Shape = {
    ground,
    solids: (x0, y0, z0, x1, y1, z1) => boxes.filter(b => b.x0 <= x1 && b.x1 >= x0 && b.y0 <= y1 && b.y1 >= y0 && b.z0 <= z1 && b.z1 >= z0),
    water: () => [],
  }
  return terrainWorld(shape)
}
/** run a reel to its end; the frames and the end */
function reelOut(r: Reel, b: LocoState, W: LocoWorld, jumpAt = -1): { end: ReelEnd; frames: number; path: { x: number; y: number; z: number }[] } {
  const path = []
  for (let f = 0; f < 600; f++) {
    const e = stepReel(r, b, 1 / 60, W, f === jumpAt)
    path.push({ x: b.px, y: b.py, z: b.pz })
    if (e) return { end: e, frames: f, path }
  }
  return { end: 'timeout', frames: 600, path }
}
/** the walker's own step after the line lets go, no input, for `secs` */
function fly(b: LocoState, W: LocoWorld, secs: number) {
  for (let t = 0; t < secs; t += 1 / 60) tickLocomotion(b, { mvX: 0, mvZ: 0, fwdX: 1, fwdZ: 0, rightX: 0, rightZ: 1, jumpKey: false, crouchKey: false, dt: 1 / 60 }, W)
}

// ── 1. ANCHOR PICK ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const WALL: Box = { x0: 10, y0: 0, z0: -5, x1: 11, y1: 8, z1: 5 }           // a tall wall 10 m east (no lip in reach)
const LEDGE: Box = { x0: 10, y0: 0, z0: -5, x1: 16, y1: 2.5, z1: 5 }       // a 2.5 m ledge 10 m east
const Wt = world([WALL]), Wl = world([LEDGE]), Wflat = world([])
const eye = { x: 0, y: 1.6, z: 0 }
{
  const a = pickAnchor(eye, { x: 1, y: 0, z: 0 }, 14, Wt)
  ok(!!a && Math.abs(a.x - 10) < 0.03 && a.face && a.lip === null, `aim at a tall wall: latches its face at x 10 (${a?.x.toFixed(3)}), no lip`)
  ok(!!a && Math.abs(a.y - 1.6) < 1e-9, 'level aim: the latch is at eye height')
  ok(pickAnchor(eye, { x: 1, y: 0, z: 0 }, 9, Wt) === null, 'the wall past reach: nothing latched')
  ok(pickAnchor(eye, { x: -1, y: 0.05, z: 0 }, 14, Wt) === null, 'aim at open sky: nothing latched')
  const g = pickAnchor(eye, { x: 1, y: -0.3, z: 0 }, 14, Wflat)
  ok(!!g && !g.face && Math.abs(g.y) < 0.03 && g.lip === g.y, `aim down at land: a TOP at y 0 (${g?.y.toFixed(3)})`)
  ok(!!g && Math.abs(g.x - 1.6 / 0.3) < 0.05, `the land hit is where the ray meets it (${g?.x.toFixed(2)} vs ${(1.6 / 0.3).toFixed(2)})`)
  const l = pickAnchor(eye, { x: 1, y: 0, z: 0 }, 14, Wl)
  ok(!!l && l.face && l.lip !== null && Math.abs(l.lip - 2.5) < 0.03, `aim at a 2.5 m ledge's face: latched with its lip at 2.5 (${l?.lip?.toFixed(3)})`)
  const top = pickAnchor({ x: 0, y: 4, z: 0 }, { x: 1, y: -0.1, z: 0 }, 20, Wl)
  ok(!!top && !top.face && Math.abs(top.y - 2.5) < 0.03 && top.x > 10, `aim down onto the ledge: a TOP on it (${top?.x.toFixed(2)}, ${top?.y.toFixed(2)})`)
  ok(pickAnchor(eye, { x: 1, y: 0, z: 0 }, 14, { bodyFree: () => true }) === null, 'a world with no pointSolid latches nothing')
  ok(pickAnchor({ x: 10.5, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 14, Wt) === null, 'an eye inside a solid latches nothing')
  // a tree trunk (a thin box) is latched too: it is in the walker's world like any box
  const Wtree = world([{ x0: 6, y0: 0, z0: -0.3, x1: 6.6, y1: 6, z1: 0.3 }])
  const tr = pickAnchor(eye, { x: 1, y: 0, z: 0 }, 14, Wtree)
  ok(!!tr && tr.face && Math.abs(tr.x - 6) < 0.03, `a trunk is latched (${tr?.x.toFixed(3)})`)
}

// ── 2. STOP SHORT OF A FACE ────────────────────────────────────────────────────────────────────────────────────────────────
{
  const a = pickAnchor(eye, { x: 1, y: 0, z: 0 }, 14, Wt)!
  const b = createLoco(0, 0, 0); b.airborne = false
  const r = startReel({ x: b.px, y: b.py, z: b.pz }, a)!
  ok(!!r, 'a reel starts to a wall 10 m off')
  const t = reelTarget(a)
  ok(Math.abs(t.x - (10 - BODY_R - GRAPPLE.stopShort)) < 0.03, `the target stands off the face by BODY_R + stopShort (${t.x.toFixed(3)})`)
  const o = reelOut(r, b, Wt)
  ok(o.end === 'arrived', `it arrives (${o.end})`)
  ok(o.path.every(p => p.x + BODY_R <= 10 + 1e-6), `never into the wall: max body edge ${Math.max(...o.path.map(p => p.x + BODY_R)).toFixed(3)}`)
  ok(o.path.every(p => Wt.bodyFree(p.x, p.z, p.y)), 'every reel position is a free body')
  const secs = o.frames / 60
  ok(secs > 0.35 && secs < 1.2, `a ~10 m reel takes ${secs.toFixed(2)} s (pull ${GRAPPLE.pull} m/s with its ramp)`)
  ok(r.v === GRAPPLE.pull, `it reaches the pull speed (${r.v})`)
  ok(o.path.some((p, i) => i > 0 && p.x - o.path[i - 1].x > 0.25), 'it moves fast (> 15 m/s at its peak)')
  const lip = releaseReel(r, b, 'arrived')
  ok(lip === null && b.airborne && b.vy >= GRAPPLE.launch - 1e-9, `a tall face: no hop, the little launch up (${b.vy.toFixed(2)})`)
  // a reel pointed straight THROUGH a wall (an anchor past it) stops at the face: blocked, never through
  const far = { ...pickAnchor(eye, { x: 1, y: 0, z: 0 }, 14, Wflat ? Wt : Wt)!, x: 13, face: false, lip: 0 }
  const b2 = createLoco(0, 0, 0), r2 = startReel({ x: 0, y: 0, z: 0 }, { ...far, y: 0 })!
  const o2 = reelOut(r2, b2, world([{ x0: 10, y0: 0, z0: -5, x1: 11, y1: 30, z1: 5 }]))
  ok(o2.end === 'blocked', `a wall between: the reel ends blocked (${o2.end})`)
  ok(b2.px + BODY_R <= 10 + 1e-6 && b2.px > 9, `stopped at the face, not through (${b2.px.toFixed(3)})`)
}

// ── 3. LEDGE HOP ───────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const a = pickAnchor(eye, { x: 1, y: 0, z: 0 }, 14, Wl)!
  const b = createLoco(0, 0, 0); b.airborne = false
  const r = startReel({ x: 0, y: 0, z: 0 }, a)!
  ok(Math.abs(r.ty - (2.5 + LIP_OVER)) < 0.05, `a ledge reel aims the feet just over its lip (${r.ty.toFixed(3)})`)
  const o = reelOut(r, b, Wl)
  ok(o.end === 'arrived' || o.end === 'blocked', `the ledge reel ends (${o.end})`)
  ok(b.py >= 2.5 - 0.25, `the feet are up at the lip (${b.py.toFixed(2)})`)
  const lip = releaseReel(r, b, o.end)
  ok(lip !== null && Math.abs(lip - 2.5) < 0.05, `the release hops the ledge (${lip})`)
  ok(b.hvx > 0 && b.vy >= hopSpeed(2.5 - b.py) - 1e-9, `forward over it and up (${b.hvx.toFixed(2)}, ${b.vy.toFixed(2)})`)
  fly(b, Wl, 1.5)
  ok(b.px > 10 + BODY_R && Math.abs(b.py - 2.5) < 0.05 && !b.airborne, `the walker lands it ON the ledge (${b.px.toFixed(2)}, ${b.py.toFixed(2)}, air ${b.airborne})`)
  // without the hop (the plain release), the same body is not on top: the hop is what carries it over
  const c = createLoco(0, 0, 0), rc = startReel({ x: 0, y: 0, z: 0 }, { ...a, lip: null })!
  reelOut(rc, c, Wl); releaseReel(rc, c, 'arrived'); fly(c, Wl, 1.5)
  ok(!(c.px > 10 + BODY_R && c.py > 2), `no lip known: it does not end on the ledge (${c.px.toFixed(2)}, ${c.py.toFixed(2)})`)
}

// ── 4. CANCEL ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const a = pickAnchor(eye, { x: 1, y: 0, z: 0 }, 14, Wt)!
  const b = createLoco(0, 0, 0), r = startReel({ x: 0, y: 0, z: 0 }, a)!
  const o = reelOut(r, b, Wt, 10)
  ok(o.end === 'cancel' && o.frames === 10, `a jump press lets go at once (${o.end} @${o.frames})`)
  const x = b.px
  releaseReel(r, b, 'cancel')
  ok(b.px === x && b.hvx > 0 && b.hvx <= r.v * GRAPPLE.carry + 1e-9 && b.airborne, `cancel keeps a share of the momentum, no launch (${b.hvx.toFixed(2)}, vy ${b.vy.toFixed(2)})`)
  ok(b.vy < GRAPPLE.launch, 'no end launch on a cancel')
  // jump HELD through the cast is not a cancel; a fresh press after a release is
  const b2 = createLoco(0, 0, 0), r2 = startReel({ x: 0, y: 0, z: 0 }, a, GRAPPLE_TUNE, true)!
  ok(stepReel(r2, b2, 1 / 60, Wt, true) === null, 'jump already held at the cast: still reeling')
  ok(stepReel(r2, b2, 1 / 60, Wt, false) === null && stepReel(r2, b2, 1 / 60, Wt, true) === 'cancel', 'released then pressed: let go')
}

// ── 5. TUNE + MIN DISTANCE + TIMEOUT ───────────────────────────────────────────────────────────────────────────────────────
{
  const a = pickAnchor(eye, { x: 1, y: 0, z: 0 }, 14, Wt)!
  ok(startReel({ x: 9.2, y: 0.3, z: 0 }, a) === null, 'an anchor right beside the keeper: no reel')
  const slow = startReel({ x: 0, y: 0, z: 0 }, a, { reach: 14, pull: 8, launch: 0 })!, fast = startReel({ x: 0, y: 0, z: 0 }, a, { reach: 14, pull: 30, launch: 0 })!
  const os = reelOut(slow, createLoco(0, 0, 0), Wt), of = reelOut(fast, createLoco(0, 0, 0), Wt)
  ok(os.end === 'arrived' && of.end === 'arrived' && of.frames < os.frames * 0.5, `the pull knob sets the speed (${of.frames} vs ${os.frames} frames)`)
  const bl = createLoco(0, 0, 0); reelOut(slow, bl, Wt)
  const hi = startReel({ x: 0, y: 0, z: 0 }, a, { reach: 14, pull: 20, launch: 9 })!, bh = createLoco(0, 0, 0)
  reelOut(hi, bh, Wt); releaseReel(hi, bh, 'arrived')
  ok(Math.abs(bh.vy - 9) < 0.5, `the launch knob sets the end launch (${bh.vy.toFixed(2)})`)
  const stuck: Reel = { ...startReel({ x: 0, y: 0, z: 0 }, a)! }
  ok(reelOut(stuck, createLoco(0, 0, 0), { bodyFree: (x: number) => x < 3 } as unknown as LocoWorld).end === 'blocked', 'a body that cannot move on: blocked, never a hang')
  const t0 = startReel({ x: 0, y: 0, z: 0 }, a)!; t0.maxT = 0.05
  ok(reelOut(t0, createLoco(0, 0, 0), Wt).end === 'timeout', 'a reel past its time lets go')
}

// ── 6. THE WORKBENCH KNOBS (move-fx.ts): kept in bounds on the grapple move only, read back as the tune ───────────────────
{
  const e = cleanEntry({ grappleReach: 99, grapplePull: 3, grappleLaunch: 2.3 }, 'keeper:tidal-arms')
  ok(e.grappleReach === GRAPPLE_REACH.max && e.grapplePull === GRAPPLE_PULL.min && e.grappleLaunch === 2.25, `clamped + snapped (${e.grappleReach}, ${e.grapplePull}, ${e.grappleLaunch})`)
  ok(cleanEntry({ grappleReach: 20 }, 'keeper:firewall').grappleReach === undefined, 'a move that is no grapple keeps no grapple knob')
  ok(isGrappleMove('keeper:tidal-arms') && !isGrappleMove('keeper:firewall') && !isGrappleMove('spirit:tidal-arms'), 'Tidal Arms is the grapple move')
  const t = grappleOf(cleanEntry({ grapplePull: 30 }, 'keeper:tidal-arms'))
  ok(t.pull === 30 && t.reach === GRAPPLE.reach && t.launch === GRAPPLE.launch, 'a saved pull, the code reach / launch')
  ok(JSON.stringify(grappleOf(null)) === JSON.stringify(GRAPPLE_TUNE), 'nothing saved = the code tune')
  const c = copySettings(cleanEntry({}, 'keeper:tidal-arms'), cleanEntry({ grappleReach: 20 }, 'keeper:tidal-arms'), 'keeper:tidal-arms')
  ok(c.grappleReach === undefined, 'copy settings from an entry without knobs drops them')
}

console.log(`grapple.test: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
