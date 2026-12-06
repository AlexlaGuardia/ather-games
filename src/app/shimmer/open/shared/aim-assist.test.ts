// aim-assist.ts + the M459 s3 settings (BETA M459 s3 controller aim assist). Run: npx tsx src/app/shimmer/open/shared/aim-assist.test.ts
// Proves: the slowdown falls off with the angle from the reticle to the body and scales with strength; the pull acts ONLY while
// moving, toward the body, never past half the way in a frame (no snap) and never overshoots over a second; nothing for a
// keeper, the mouse, a body behind a wall (not clear), out of range or behind; assist off / strength 0 = the stick as is.
import { readFileSync } from 'fs'
;(globalThis as unknown as { window: object }).window = {}   // settings.ts reads its store only in a browser
let pass = 0
const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) <= e

async function main() {
  const { assistLook, aimFind, slowFactor, pullTurn, AIM } = await import('./aim-assist')
  type T = import('./aim-assist').AimTarget
  const { SETTINGS_DEFAULTS, setSettings, getSettings } = await import('./settings')
  const D = SETTINGS_DEFAULTS
  const DEG = Math.PI / 180
  const ST = { aimAssist: true, aimAssistStrength: 0.5, invertY: false }
  const eye = { x: 0, y: 1.6, z: 0 }, dir = { x: 0, y: 0, z: -1 }
  /** a Hollow `deg` degrees to the right (negative = left), `up` degrees above, `d` metres out */
  const hol = (deg: number, d = 10, up = 0, kind: T['kind'] = 'hollow'): T => ({ x: Math.sin(deg * DEG) * d, y: 1.6 + Math.tan(up * DEG) * d, z: -Math.cos(deg * DEG) * d, r: 0.44, kind })
  const view = (targets: T[], clear: (t: T) => boolean = () => true) => ({ eye, dir, targets, clear })
  const dt = 1 / 60

  ok(D.aimAssist === true && D.aimAssistStrength === 0.5, 'default ON at a moderate 0.5')

  // ── SLOWDOWN vs distance from the reticle ──
  ok(near(slowFactor(0, 0.5), 1 - 0.5 * AIM.slowMax), 'on the body: 1 - strength x slowMax')
  ok(slowFactor(AIM.slowEdge, 0.5) === 1 && slowFactor(AIM.slowEdge * 2, 0.5) === 1, 'past the slow edge: no slowdown')
  let prev = 0, mono = true
  for (let m = 0; m <= AIM.slowEdge; m += AIM.slowEdge / 40) { const f = slowFactor(m, 0.5); if (f < prev - 1e-12) mono = false; prev = f }
  ok(mono, 'the slowdown fades as the reticle moves off the body')
  ok(slowFactor(0, 0) === 1 && near(slowFactor(0, 1), 1 - AIM.slowMax) && slowFactor(0, 1) < slowFactor(0, 0.5), 'strength scales the slowdown (0 = none)')
  const dead = assistLook([0.01, 0.004], 'pad', view([hol(0)]), false, dt, ST)
  ok(near(dead.dx, 0.01 * 0.7) && near(dead.dy, 0.004 * 0.7) && dead.pull[0] === 0, 'a Hollow under the reticle: the stick turns at 0.7x (both axes), no pull standing still')
  const edge = assistLook([0.01, 0], 'pad', view([hol(5)]), false, dt, ST)
  ok(edge.slow > dead.slow && edge.slow < 1, 'a Hollow 5 deg off: a lighter slowdown')
  ok(assistLook([0.01, 0], 'pad', view([hol(12)]), false, dt, ST).dx === 0.01, 'a Hollow 12 deg off: nothing')

  // ── PULL only while moving ──
  const still = assistLook(null, 'pad', view([hol(4)]), false, dt, ST)
  ok(still.dx === 0 && still.dy === 0, 'not moving, stick at rest: no pull')
  const mv = assistLook(null, 'pad', view([hol(4)]), true, dt, ST)
  ok(mv.dx > 0 && Math.abs(mv.dy) < 1e-9, 'moving: pulled toward a Hollow on the right (yaw only, it is level)')
  ok(assistLook(null, 'pad', view([hol(-4)]), true, dt, ST).dx < 0, 'and toward one on the left')
  const upP = assistLook(null, 'pad', view([hol(0, 10, 4)]), true, dt, ST)
  ok(upP.dy < 0, 'a Hollow above: dy < 0 (the pages subtract dy: the view tips up)')
  ok(assistLook(null, 'pad', view([hol(0, 10, 4)]), true, dt, { ...ST, invertY: true }).dy > 0, 'invert Y: the pull is pre-flipped so the page flip cancels')
  ok(assistLook(null, 'pad', view([hol(11)]), true, dt, ST).dx === 0, 'outside the pull cone: no pull')
  const f4 = aimFind(view([hol(4)]))!
  const p1 = pullTurn(f4, true, 1, dt, false)[0], pHalf = pullTurn(f4, true, 0.5, dt, false)[0]
  ok(near(p1, 2 * pHalf) && p1 > 0, 'strength scales the pull')
  const big = pullTurn(f4, true, 1, 5, false)
  ok(near(Math.hypot(big[0], big[1]), AIM.pullCap * Math.hypot(f4.errYaw, f4.errPitch)), 'no snap: at most half the way in one frame')
  // a second of moving: the error shrinks and never flips sign (no overshoot, no lock)
  let yaw = 4 * DEG, flipped = false
  for (let i = 0; i < 60; i++) {
    const f = aimFind({ eye, dir: { x: Math.sin(yaw) * 0, y: 0, z: -1 }, targets: [hol(yaw / DEG)], clear: () => true })
    if (!f) break
    yaw -= pullTurn(f, true, 0.5, dt, false)[0]
    if (yaw < 0) flipped = true
  }
  ok(!flipped && yaw < 4 * DEG && yaw >= 0, 'a second of pull closes on the body and never passes its centre')
  ok(f4.errYaw > 3.9 * DEG && f4.errYaw < 4.1 * DEG, 'errYaw reads the angle to the body (4 deg)')

  // ── ZERO cases ──
  const zero = (o: { dx: number; dy: number }, m: string) => ok(o.dx === 0.01 && o.dy === 0, m)
  zero(assistLook([0.01, 0], 'pad', view([hol(0, 10, 0, 'keeper')]), true, dt, ST), 'a keeper under the reticle: nothing (PvP is a later ruling)')
  zero(assistLook([0.01, 0], 'mouse', view([hol(0)]), true, dt, ST), 'the mouse: nothing')
  zero(assistLook([0.01, 0], 'pad', view([hol(0)], () => false), true, dt, ST), 'behind a wall (not clear): nothing')
  zero(assistLook([0.01, 0], 'pad', view([hol(0, AIM.range + 5)]), true, dt, ST), 'out of range: nothing')
  zero(assistLook([0.01, 0], 'pad', view([{ ...hol(0), z: 10 }]), true, dt, ST), 'behind the keeper: nothing')
  zero(assistLook([0.01, 0], 'pad', view([hol(0)]), true, dt, { ...ST, aimAssist: false }), 'assist off: nothing')
  zero(assistLook([0.01, 0], 'pad', view([hol(0)]), true, dt, { ...ST, aimAssistStrength: 0 }), 'strength 0: nothing')
  zero(assistLook([0.01, 0], 'pad', null, true, dt, ST), 'no fight up (no view): nothing')
  ok(assistLook([0.01, 0], 'pad', view([hol(0, AIM.range - 1)]), false, dt, ST).dx < 0.01, 'just inside range: slowed')
  // nearest wins; a blocked nearest falls back to the next one in sight
  const a = hol(1), b = hol(-5)
  ok(aimFind(view([b, a]))!.t === a, 'the body nearest the reticle wins')
  ok(aimFind(view([b, a], t => t !== a))!.t === b, 'the nearest behind a wall: the next one in sight')
  ok(aimFind(view([hol(0, 10, 0, 'keeper'), b]))!.t === b, 'a keeper in front is skipped, not a target')

  // ── settings ──
  setSettings({ aimAssistStrength: 1.234 }); ok(getSettings().aimAssistStrength === 1, 'strength held to 0..1')
  setSettings({ aimAssistStrength: 0.337 }); ok(getSettings().aimAssistStrength === 0.34, 'strength held to 2 decimals')
  setSettings({ aimAssistStrength: NaN }); ok(getSettings().aimAssistStrength === 0.5, 'junk strength = the default')
  setSettings({ aimAssist: false }); ok(getSettings().aimAssist === false, 'aim assist turns off')
  setSettings({ aimAssist: undefined as unknown as boolean }); ok(getSettings().aimAssist === true, 'unset = on')

  // ── wiring (source): pad only, Hollows only ──
  const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
  ok(/assistLook\(turn, 'pad', aimView\(\), s\.moving, dt, st\)/.test(src('./pad-bridge.tsx')), 'the pad bridge runs the stick through the assist, as the pad, with its moving flag')
  ok(!/aim-assist/.test(src('./mouse-look.ts')) && !/aim-assist/.test(src('../ather/walker.tsx')) && !/aim-assist/.test(src('../continent/page.tsx')), 'no mouse path imports the assist')
  const cl = src('../ather/combat-layer.tsx')
  ok(/c\.current\.hollows\.filter\(h => h\.hp > 0\)\.map\(h => \(\{[^}]*kind: 'hollow' as const \}\)\)/.test(cl) && /clear: t => groundEntry\(T[^)]*\) === null && sees\(T/.test(cl), 'the combat layer hands only live Hollows, and line of sight = ground + structures')

  console.log(`aim-assist.test: ${pass} pass, ${fails.length} fail`)
  for (const f of fails) console.log('  FAIL ' + f)
  if (fails.length) process.exit(1)
}
main()
