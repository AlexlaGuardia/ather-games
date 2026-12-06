// DRIFTLING sim sanity — run with: npx tsx src/app/driftling/lib/driftling.test.ts
import {
  makeWorld,
  setHeading,
  tick,
  addCreature,
  apexName, // ensure exports resolve
  loadBest,
  saveBest,
  LADDER,
  START_TIER,
  APEX_TIER,
  ELEMENTS, // ensure exports resolve
  TARGET_CREATURES,
  current,
  CURRENT_STRENGTH,
  BASE_MAXV,
  WORLD_H,
  mouseHeading,
  MOUSE_DEAD,
  MOUSE_FULL,
  type World,
} from './driftling'

let pass = 0
let fail = 0
function ok(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`  ✓ ${name}`) }
  else { fail++; console.error(`  ✗ ${name}`) }
}
// freeze the field so hand-placed creatures aren't crowded by the spawner
function solo(w: World) { w.creatures = []; w.spawnPaused = true }

// 1. ready → playing on first heading; a zero heading doesn't launch
{
  const w = makeWorld(1)
  ok('starts ready', w.state === 'ready')
  ok('tick no-op while ready', tick(w, 0.1).ate === false && w.state === 'ready')
  setHeading(w, 0, 0)
  ok('zero heading stays ready', w.state === 'ready')
  setHeading(w, 1, 0)
  ok('a real heading launches the drift', w.state === 'playing')
  ok('ocean is seeded with life', makeWorld(1).creatures.length === TARGET_CREATURES)
}

// 2. drift physics — heading eases the body that way, drag bleeds a coast
{
  const w = makeWorld(1); w.state = 'playing'; solo(w)
  setHeading(w, 1, 0); tick(w, 0.1)
  ok('heading right builds +vx', w.vx > 0)
  setHeading(w, 0, 1); const beforeVy = w.vy; tick(w, 0.1)
  ok('heading down builds +vy', w.vy > beforeVy)
  setHeading(w, 0, 0); const coast = Math.hypot(w.vx, w.vy); tick(w, 0.2)
  ok('coasting bleeds speed (drag)', Math.hypot(w.vx, w.vy) < coast)
}

// 3. eat-smaller-grows — overlap a smaller creature → consume + mass up
{
  const w = makeWorld(2); w.state = 'playing'; solo(w)
  addCreature(w, w.x, w.y, 0, 'water') // a mote, well below the start tier
  const ev = tick(w, 1 / 60)
  ok('smaller creature is eaten', ev.ate && w.creatures.length === 0)
  ok('eating adds mass', w.mass > 0 && w.eaten === 1)
}

// 4. eaten-by-bigger-ends — overlap a bigger creature → run ends
{
  const w = makeWorld(2); w.state = 'playing'; solo(w)
  addCreature(w, w.x, w.y, START_TIER + 2, 'storm') // two tiers up = clearly bigger
  const ev = tick(w, 1 / 60)
  ok('bigger creature ends the run', ev.eaten && (w.state as string) === 'dead')
  ok('death scores', w.score > 0)
}

// 5. equal-bumps — overlap a same-size creature → neither eats, they push apart
{
  const w = makeWorld(2); w.state = 'playing'; solo(w)
  const c = addCreature(w, w.x + 1, w.y, START_TIER, 'earth') // same tier = same size
  const ev = tick(w, 1 / 60)
  ok('equal sizes bump, no eat', ev.bumped && !ev.ate && w.state === 'playing')
  ok('bump survives the creature', w.creatures.length === 1)
  ok('bump pushes them apart', Math.hypot(c.x - w.x, c.y - w.y) > 1)
}

// 6. first-eat-locks-fork — the first consumed element locks the branch; later eats don't move it
{
  const w = makeWorld(3); w.state = 'playing'; solo(w)
  ok('branch starts unlocked', w.branch === null && apexName(w) === null)
  addCreature(w, w.x, w.y, 0, 'storm')
  const ev = tick(w, 1 / 60)
  ok('first eat locks the fork', ev.forkLocked === 'storm' && w.branch === 'storm')
  ok('apex resolves from the branch', typeof apexName(w) === 'string')
  addCreature(w, w.x, w.y, 0, 'water')
  const ev2 = tick(w, 1 / 60)
  ok('a later eat does not relock', ev2.ate && ev2.forkLocked === null && w.branch === 'storm')
}

// 7. mass-crosses-threshold-evolves — clearing a tier's mass bar jumps you up a station
{
  const w = makeWorld(4); w.state = 'playing'; solo(w)
  const startSize = w.size
  w.mass = LADDER[START_TIER].evolveAt - 0.01 // one bite shy of evolving
  addCreature(w, w.x, w.y, 0, 'mana')
  const ev = tick(w, 1 / 60)
  ok('crossing the threshold evolves', ev.grew && w.tier === START_TIER + 1)
  ok('evolving grows the body', w.size > startSize && w.size === LADDER[START_TIER + 1].size)
}

// 8. branch-biases-spawn — once locked, the spawn mix leans toward your element
{
  const w = makeWorld(5); w.state = 'playing'
  w.branch = 'mana'
  w.creatures = [] // clear the unbiased seed
  let manaSeen = 0, totalSeen = 0
  // repeatedly drain a third of the field + tick so the spawner refills with biased life,
  // sampling every fresh spawn's element over many top-ups
  for (let i = 0; i < 3000; i++) {
    w.creatures = w.creatures.filter((_, idx) => idx % 3 !== 0)
    const before = w.nextId
    tick(w, 1 / 60)
    for (const c of w.creatures) {
      if (c.id >= before) { totalSeen++; if (c.element === 'mana') manaSeen++ }
    }
  }
  const frac = manaSeen / Math.max(1, totalSeen)
  ok('branch element is over-represented in spawns', totalSeen > 500 && frac > 0.4) // vs 0.25 unbiased
}

// 9. determinism — same seed, same world; different seed differs
{
  const a = makeWorld(2024), b = makeWorld(2024), c = makeWorld(2025)
  ok('same seed → same first creature', a.creatures[0].x === b.creatures[0].x && a.creatures[0].element === b.creatures[0].element)
  const differs = a.creatures.some((cr, i) => cr.x !== c.creatures[i].x)
  ok('different seed → different field', differs)
  // run both a + b identically → identical state
  a.state = b.state = 'playing'
  for (let i = 0; i < 120; i++) { setHeading(a, 1, 0.5); setHeading(b, 1, 0.5); tick(a, 1 / 60); tick(b, 1 / 60) }
  ok('identical runs stay identical', a.x === b.x && a.mass === b.mass && a.creatures.length === b.creatures.length)
}

// 10. apex tier caps — mass cannot evolve past the apex station
{
  const w = makeWorld(6); w.state = 'playing'; solo(w)
  w.tier = APEX_TIER; w.size = LADDER[APEX_TIER].size; w.mass = 99999
  addCreature(w, w.x, w.y, 0, 'earth')
  tick(w, 1 / 60)
  ok('apex is the ceiling', w.tier === APEX_TIER)
}

// 11. best-score helpers don't throw without localStorage (headless / SSR safety)
{
  let threw = false
  let b = -1
  try { b = saveBest(123); loadBest() } catch { threw = true }
  ok('best-score helpers survive a no-storage env', !threw && b >= 0)
}

// 12. the drift current — bounded (agency), it actually pushes, and it stays deterministic
{
  // agency: the current can NEVER exceed a fraction of the player's top speed, anywhere/anytime.
  // sample a wide net of positions + times and assert the magnitude ceiling holds.
  let peak = 0
  for (let x = 0; x < 12000; x += 137) {
    for (let y = 0; y < WORLD_H; y += 90) {
      for (let ti = 0; ti < 40; ti += 3) {
        const [cx, cy] = current(x, y, ti)
        peak = Math.max(peak, Math.hypot(cx, cy))
      }
    }
  }
  ok('current stays well under player top speed (fightable)', peak < BASE_MAXV * 0.4)
  ok('current is a felt push, not zero', peak > CURRENT_STRENGTH * 0.5)

  // it carries a still, non-swimming body downstream (advection): a coasting player drifts
  const w = makeWorld(7); w.state = 'playing'; solo(w)
  setHeading(w, 0, 0) // coast — no self-propulsion
  const x0 = w.x, y0 = w.y
  for (let i = 0; i < 120; i++) tick(w, 1 / 60)
  ok('current drifts a coasting body', Math.hypot(w.x - x0, w.y - y0) > 1)

  // pure: same (x,y,t) → same vector; determinism preserved end-to-end
  const [ax, ay] = current(500, 400, 3)
  const [bx, by] = current(500, 400, 3)
  ok('current is pure (same input → same output)', ax === bx && ay === by)
}

// 13. soft edges — driving hard into the surface/floor never leaves the band (cushion + backstop)
{
  const w = makeWorld(11); w.state = 'playing'; solo(w)
  // slam upward into the surface for 3s
  let maxOver = 0
  for (let i = 0; i < 180; i++) { setHeading(w, 0, -1); tick(w, 1 / 60); maxOver = Math.max(maxOver, -Math.min(0, w.y)) }
  ok('driving into the surface never leaves the band (top)', w.y >= 0 && maxOver === 0)
  // now slam downward into the floor
  for (let i = 0; i < 240; i++) { setHeading(w, 0, 1); tick(w, 1 / 60) }
  ok('driving into the floor never leaves the band (bottom)', w.y <= WORLD_H)
}

// ── M469 mouse steering: the cursor's offset from the screen centre (the fish) is the heading ──
{
  const parked = mouseHeading(MOUSE_DEAD * 0.5, 0)
  ok('a cursor parked on the fish coasts', !parked.active && parked.x === 0 && parked.y === 0)
  const far = mouseHeading(MOUSE_FULL * 2, 0)
  ok('a far cursor pulls at full tilt toward it', far.active && Math.abs(far.x - 1) < 1e-9 && far.y === 0)
  const mid = mouseHeading(0, -(MOUSE_DEAD + MOUSE_FULL) / 2)
  ok('a mid cursor pulls at part tilt, in its direction', mid.active && mid.y < -0.3 && mid.y > -0.7 && mid.x === 0)
  const diag = mouseHeading(300, 300)
  ok('the pull never exceeds 1', Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-9)
  // and it really swims the fish there: 2 s with the cursor to the right moves it right, fast
  const w = makeWorld(5); w.spawnPaused = true; w.creatures = []; w.state = 'playing'
  const x0 = w.x
  for (let i = 0; i < 120; i++) { const m = mouseHeading(200, 0); setHeading(w, m.x, m.y); tick(w, 1 / 60) }
  ok('mouse to the right swims the fish right (>250 u in 2 s)', w.x - x0 > 250)
}

console.log(`\nDRIFTLING sim: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
