// SQUALL sim sanity — run with: npx tsx src/app/squall/lib/squall.test.ts
import {
  makeWorld,
  setHeading,
  tick,
  addBullet,
  loadBest,
  saveBest,
  diffAt, // ensure exports resolve
  VW,
  VH,
  PLAYER_R,
  GRAZE_R,
  RAMP_T, // ensure exports resolve
  START_GRACE,
  lateAt,
  paceAt,
  LATE_CAP,
  EYE_EVERY,
  EYE_LEN,
  type World,
} from './squall'
import { runBot, quantile } from './sim'

let pass = 0
let fail = 0
function ok(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`  ✓ ${name}`) }
  else { fail++; console.error(`  ✗ ${name}`) }
}
// freeze the director so hand-placed bullets aren't crowded by waves
function solo(w: World) { w.bullets = []; w.warnings = []; w.emitters = []; w.spawnPaused = true }

// 1. ready → playing on first heading; zero heading doesn't launch
{
  const w = makeWorld(1)
  ok('starts ready', w.state === 'ready')
  ok('tick no-op while ready', tick(w, 0.1).dead === false && w.state === 'ready')
  setHeading(w, 0, 0)
  ok('zero heading stays ready', w.state === 'ready')
  setHeading(w, 1, 0)
  ok('a real heading launches', w.state === 'playing')
}

// 2. movement — the mote eases toward the heading, clamps to the arena
{
  const w = makeWorld(1); w.state = 'playing'; solo(w)
  setHeading(w, 1, 0); for (let i = 0; i < 10; i++) tick(w, 1 / 60)
  ok('heading right moves +x', w.x > VW / 2)
  setHeading(w, -1, 0); for (let i = 0; i < 600; i++) tick(w, 1 / 60)
  ok('clamps to the left wall', w.x >= PLAYER_R - 0.001 && w.x < 30)
}

// 3. a bullet on the mote ends the run; a far one doesn't
{
  const w = makeWorld(2); w.state = 'playing'; solo(w)
  addBullet(w, w.x, w.y - 30, 0, 600, 6) // dead-on, fast, from just above
  let dead = false
  for (let i = 0; i < 30 && w.state === 'playing'; i++) if (tick(w, 1 / 60).dead) dead = true
  ok('a bullet to the hitbox kills', dead && (w.state as string) === 'dead')
  ok('death scores survival time', w.score >= 0)

  const w2 = makeWorld(2); w2.state = 'playing'; solo(w2)
  addBullet(w2, 10, 10, 0, 0, 6) // parked in the corner, far from the mote
  for (let i = 0; i < 30; i++) tick(w2, 1 / 60)
  ok('a far bullet is harmless', w2.state === 'playing')
}

// 4. graze — a near pass banks graze once, never kills
{
  const w = makeWorld(3); w.state = 'playing'; solo(w)
  // a bullet sliding past at graze distance (outside the hitbox, inside GRAZE_R)
  const gy = w.y - (PLAYER_R + GRAZE_R - 4)
  addBullet(w, w.x - 60, gy, 400, 0, 6) // crosses horizontally just above the mote
  let grazes = 0
  for (let i = 0; i < 60 && w.state === 'playing'; i++) if (tick(w, 1 / 60).grazed) grazes++
  ok('a near pass banks a graze', w.graze >= 1 && w.state === 'playing')
  ok('one bullet grazes at most once', grazes === 1 && w.graze === 1)
  ok('graze feeds the score', w.score >= 5)
}

// 5. survival score grows with time
{
  const w = makeWorld(4); w.state = 'playing'; solo(w)
  for (let i = 0; i < 120; i++) tick(w, 1 / 60)
  const s1 = w.score
  for (let i = 0; i < 120; i++) tick(w, 1 / 60)
  ok('surviving grows the score', w.score > s1 && s1 > 0)
}

// 6. the director spawns waves, telegraphs resolve into bullets, difficulty escalates
{
  const w = makeWorld(5); w.state = 'playing' // director LIVE
  let everSpawned = false, everFired = false
  for (let i = 0; i < 60 * 12; i++) { const ev = tick(w, 1 / 60); if (ev.spawned) everSpawned = true; if (ev.fired) everFired = true }
  ok('the director fires patterns', everSpawned)
  ok('telegraphs resolve into bullets (some pattern aimed/burst/spiral)', everFired || w.bullets.length > 0)

  // escalation: bullet speed at high difficulty beats low
  ok('difficulty ramps 0→1 over the run', diffAt(0) < 0.05 && diffAt(RAMP_T) > 0.95 && diffAt(RAMP_T / 2) > diffAt(RAMP_T / 4))
}

// 7. bullets despawn once they leave the arena
{
  const w = makeWorld(6); w.state = 'playing'; solo(w)
  addBullet(w, VW / 2, VH - 4, 0, 400, 6) // heading down off the bottom
  for (let i = 0; i < 60; i++) tick(w, 1 / 60)
  ok('off-arena bullets are recycled', w.bullets.length === 0)
}

// 8. determinism — same seed, same storm
{
  const a = makeWorld(2024), b = makeWorld(2024), c = makeWorld(2025)
  a.state = b.state = c.state = 'playing'
  for (let i = 0; i < 60 * 8; i++) { setHeading(a, 0, -1); setHeading(b, 0, -1); setHeading(c, 0, -1); tick(a, 1 / 60); tick(b, 1 / 60); tick(c, 1 / 60) }
  ok('same seed → same bullet count', a.bullets.length === b.bullets.length)
  ok('same seed → same mote position', a.x === b.x && a.y === b.y)
  const diff = a.bullets.length !== c.bullets.length || a.warnings.length !== c.warnings.length
  ok('different seed → different storm', diff || a.x !== c.x)
}

// 9. best-score helpers survive a no-storage env (headless / SSR)
{
  let threw = false, b = -1
  try { b = saveBest(200); loadBest() } catch { threw = true }
  ok('best-score helpers survive no-storage', !threw && b >= 0)
}

// 10. M466 s2 start grace: nothing falls before START_GRACE, the opening comb parts around a
// mote that has not moved (wherever it stands), and an idle start lives clearly longer
{
  ok('the grace is a real breath (>= 2 s)', START_GRACE >= 2)
  let early = 0, combKills = 0
  for (let seed = 1; seed <= 30; seed++) {
    for (const x0 of [VW / 2, 12, VW - 12, 37 + seed * 11]) {
      const w = makeWorld(seed); w.state = 'playing'; w.x = x0
      while (w.time < START_GRACE - 0.05) tick(w, 1 / 60)
      if (w.bullets.length || w.warnings.length || w.emitters.length) early++
      while (w.waves === 0 && w.state === 'playing') tick(w, 1 / 60)
      w.spawnPaused = true // only the opening comb now
      for (let i = 0; i < 60 * 8 && w.state === 'playing'; i++) tick(w, 1 / 60)
      if ((w.state as string) === 'dead') combKills++
    }
  }
  ok(`no pattern before the grace ends (${early} early)`, early === 0)
  ok(`the opening comb never kills a mote that has not moved (${combKills}/120 killed)`, combKills === 0)
  const idle = Array.from({ length: 40 }, (_, i) => runBot(1000 + i * 7919, 'idle', 60))
  const med = quantile(idle, 0.5)
  ok(`idle start median survival >= 8 s (was 4.9 before the grace; now ${med.toFixed(1)})`, med >= 8)
}

// 11. M466 s3 late tier: nothing moves before RAMP_T (the early storm is identical), then the
// storm keeps climbing (lateAt / pace / combo), with an eye of calm every EYE_EVERY s
{
  ok('late tier is off through the ramp', lateAt(0) === 0 && lateAt(RAMP_T) === 0 && paceAt(RAMP_T - 1) === 1)
  ok('late tier climbs past the ramp', lateAt(RAMP_T + 30) > 0.2 && lateAt(RAMP_T + 120) > lateAt(RAMP_T + 60) && paceAt(RAMP_T + 120) > 1.15)
  ok('late tier caps', lateAt(RAMP_T + 1e4) === LATE_CAP && paceAt(RAMP_T + 1e4) <= 1.31)

  // the early storm is the same storm: a frozen copy of the s2 director's draw count up to RAMP_T
  // (an idle-proof mote parked off-field so it never dies, every pattern fires on schedule)
  const fp = (seed: number, until: number) => {
    const w = makeWorld(seed); w.state = 'playing'
    const sig: number[] = []
    while (w.time < until) {
      w.x = VW / 2; w.y = VH * 0.62; w.bullets = w.bullets.filter((b) => Math.hypot(b.x - w.x, b.y - w.y) > 40)
      const ev = tick(w, 1 / 60)
      if (ev.dead) w.state = 'playing' // a spiral seeded on the mote: shrug it off, keep timing
      if (ev.spawned) sig.push(Math.round(w.time * 60), w.bullets.length, w.warnings.length)
    }
    return sig
  }
  // S2_EARLY = the same hash off the s2 build (90c492b5e's squall.ts), computed before s3 landed
  const S2_EARLY = -101226389
  let h = 0
  for (const x of [...fp(77, RAMP_T - 0.5), ...fp(78, RAMP_T - 0.5)]) h = (Math.imul(h, 31) + x) | 0
  ok(`the early storm is s2's storm up to RAMP_T (hash ${h})`, h === S2_EARLY)

  // past the ramp: bullets fly faster than the same pattern at RAMP_T
  const speedAt = (t: number) => {
    const w = makeWorld(9); w.state = 'playing'; w.time = t; w.waves = 1; w.nextPattern = t
    for (let i = 0; i < 180 && !w.bullets.length; i++) tick(w, 1 / 60)
    return Math.max(...w.bullets.map((b) => Math.hypot(b.vx, b.vy)))
  }
  ok(`late bullets are faster (${speedAt(RAMP_T).toFixed(0)} -> ${speedAt(RAMP_T + 120).toFixed(0)} px/s)`, speedAt(RAMP_T + 120) > speedAt(RAMP_T) * 1.15)

  // waves per minute climb past the ramp, and the eye leaves a gap of at least EYE_LEN
  let combos = 0
  const waves = (from: number, secs: number) => {
    const w = makeWorld(31); w.state = 'playing'; w.time = from; w.waves = 1; w.nextPattern = from
    const at: number[] = []
    combos = 0
    while (w.time < from + secs) {
      w.bullets = []; w.warnings = []; w.emitters = [] // never die; count director fires only
      const ev = tick(w, 1 / 60)
      if (ev.dead) w.state = 'playing'
      if (ev.spawned) at.push(w.time)
      // a combo = one director fire that both drops a comb/column AND telegraphs an aimed fan
      if (ev.spawned && w.bullets.length && w.warnings.some((x) => x.kind === 'aim')) combos++
    }
    return at
  }
  // mean wave gap: 0.75 s at RAMP_T (1.95 - 1.2), 0.6 s at the cap (- LATE_GAP * LATE_CAP); 45 s
  // windows clear of any eye (RAMP_T + 185..230 sits between the 235 s eye and the 175 s one)
  const meanGap = (at: number[]) => (at[at.length - 1] - at[0]) / (at.length - 1)
  const gEnd = meanGap(waves(RAMP_T - 1, 45).filter((t) => t >= RAMP_T && t < RAMP_T + 44))
  const gCap = meanGap(waves(RAMP_T + 185, 45))
  ok(`waves come closer past the ramp (mean gap ${gEnd.toFixed(3)} s at RAMP_T -> ${gCap.toFixed(3)} s at the cap)`, gCap < 0.65 && gCap < gEnd - 0.1)
  const eye = RAMP_T + EYE_EVERY
  const round = waves(eye - 10, 20)
  const longest = Math.max(...round.slice(1).map((t, i) => t - round[i]))
  waves(RAMP_T - 60, 55)
  const combosEarly = combos
  waves(RAMP_T + 185, 45)
  ok(`the late director pairs aimed fans with its combs (${combosEarly} before RAMP_T, ${combos} at the cap)`, combosEarly === 0 && combos >= 10)
  ok(`an eye of calm near ${eye} s (${longest.toFixed(2)} s, wants >= ${EYE_LEN})`, longest >= EYE_LEN)
}

console.log(`\nSQUALL sim: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
