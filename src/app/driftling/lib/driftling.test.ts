// DRIFTLING sim sanity — run with: npx tsx src/app/driftling/lib/driftling.test.ts
import { readFileSync } from 'node:fs'
import {
  makeWorld,
  setHeading,
  tick,
  addCreature,
  apexName, // ensure exports resolve
  tierLabel,
  APEX_BY_ELEMENT,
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
  EQUAL_BAND,
  MATCH_TIME,
  BASE_MAXV as MAXV0,
  TIER_SLOW,
  MIN_MAXV_FRAC,
  ELDER_SCALE,
  ELDER_SPEED,
  elderChance,
  DEPTH_PER_TIER,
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

// ── M469 s2: climb pace (audit #8) + apex stakes (audit #5), sim-tested on many seeds ──
// the naive bot from the audit: flee anything bigger within 220, chase the nearest smaller, else swim right
function naiveRun(seed: number) {
  const w = makeWorld(seed); setHeading(w, 1, 0)
  let apexT = -1, firstEvoT = -1, apexThreat = 0
  for (let i = 0; i < MATCH_TIME * 60 + 5 && w.state === 'playing'; i++) {
    let fx = 0, fy = 0, threat = false, best = Infinity, tx = 0, ty = 0
    for (const c of w.creatures) {
      const dx = c.x - w.x, dy = c.y - w.y, d = Math.hypot(dx, dy) || 1
      if (c.size > w.size * (1 + EQUAL_BAND)) { if (d < 220) { threat = true; fx -= dx / d / d; fy -= dy / d / d } }
      else if (c.size < w.size * (1 - EQUAL_BAND) && d < best) { best = d; tx = dx; ty = dy }
    }
    if (threat) setHeading(w, fx * 1e3, fy * 1e3)
    else if (best < 400) setHeading(w, tx, ty)
    else setHeading(w, 1, 0)
    if (w.tier === APEX_TIER && threat) apexThreat++
    const t0 = w.tier
    tick(w, 1 / 60)
    if (t0 === START_TIER && w.tier > t0) firstEvoT = w.t
    if (t0 < APEX_TIER && w.tier === APEX_TIER) apexT = w.t
  }
  return { apexT, firstEvoT, apexThreat, diedAtApex: w.endReason === 'eaten' && w.tier === APEX_TIER }
}
{
  const runs = Array.from({ length: 16 }, (_, i) => naiveRun(i + 1))
  const apex = runs.filter(r => r.apexT >= 0).map(r => r.apexT).sort((a, b) => a - b)
  const med = apex[Math.floor(apex.length / 2)]
  const evo = runs.map(r => r.firstEvoT).filter(t => t >= 0).sort((a, b) => a - b)
  console.log(`  · pace: ${apex.length}/16 reach apex, median ${med?.toFixed(0)} s (was ~101 s), first evolve median ${evo[Math.floor(evo.length / 2)]?.toFixed(1)} s`)
  ok('climb pace: a good run reaches the apex late in the match (median >= 125 s, was ~101)', apex.length >= 6 && med >= 125 && med <= 170)
  ok('climb pace: not every good run makes the apex (the climb is the run)', apex.length < 16)
  ok('climb pace: the first evolve still lands early (median <= 12 s)', evo.length >= 12 && evo[Math.floor(evo.length / 2)] <= 12)
  const apexRuns = runs.filter(r => r.apexT >= 0)
  ok('apex stakes: every run that reaches the apex is hunted (>= 1 s fleeing a bigger body)', apexRuns.every(r => r.apexThreat >= 60))
  ok('apex stakes: the apex can still die (>= 1 apex run eaten before the clock)', runs.some(r => r.diedAtApex))
}
// elders: only at the apex, bigger than the apex beyond the equal band, they hunt, they can swallow you, and a clean flee works
{
  const apexSize = LADDER[APEX_TIER].size
  ok('elder outsizes an apex beyond the equal band', apexSize * ELDER_SCALE > apexSize * (1 + EQUAL_BAND))
  const apexMaxV = MAXV0 * Math.max(MIN_MAXV_FRAC, 1 - APEX_TIER * TIER_SLOW)
  ok('an apex out-swims an elder (fleeable)', ELDER_SPEED < apexMaxV)
  ok('elders get more common with depth', elderChance(DEPTH_PER_TIER * 6) > elderChance(0) && elderChance(0) > 0)
  // pre-apex: no elder ever spawns
  const pre = makeWorld(9); pre.state = 'playing'; pre.tier = APEX_TIER - 1; pre.size = LADDER[APEX_TIER - 1].size
  let preElders = 0
  for (let i = 0; i < 2000; i++) { pre.creatures = pre.creatures.filter((_, k) => k % 3 !== 0); tick(pre, 1 / 60); pre.x = 260 + i; preElders += pre.creatures.filter(c => c.elder).length; if (pre.state !== 'playing') break }
  ok('no elder spawns before the apex', preElders === 0)
  // at the apex: elders show up in the spawn mix
  const ap = makeWorld(9); ap.state = 'playing'; ap.tier = APEX_TIER; ap.size = apexSize
  let seen = 0
  for (let i = 0; i < 2000 && ap.state === 'playing'; i++) { ap.creatures = ap.creatures.filter((_, k) => k % 3 !== 0); tick(ap, 1 / 60); seen += ap.creatures.filter(c => c.elder).length }
  ok('elders spawn once you are the apex', seen > 0)
  // an elder closes on a coasting apex, and touching it ends the run
  const h = makeWorld(10); h.state = 'playing'; solo(h); h.tier = APEX_TIER; h.size = apexSize
  const e = addCreature(h, h.x + 400, h.y, APEX_TIER, 'storm'); e.size = apexSize * ELDER_SCALE; e.elder = true
  const d0 = Math.hypot(e.x - h.x, e.y - h.y)
  for (let i = 0; i < 60; i++) { setHeading(h, 0, 0); tick(h, 1 / 60) }
  ok('an elder hunts you (closes distance on a coasting apex)', Math.hypot(e.x - h.x, e.y - h.y) < d0 - 50)
  let ended = false
  for (let i = 0; i < 600 && !ended; i++) { setHeading(h, 0, 0); const ev = tick(h, 1 / 60); ended = ev.eaten }
  ok('an elder swallows a coasting apex', ended && h.endReason === 'eaten')
}

// M485 b3: the apex tier shows the branch's Rinn-kin (canon), every other tier its ladder name
{
  const canon = readFileSync('/root/athernyx/CANON/game/driftling.md', 'utf8')
  for (const [el, kin] of Object.entries(APEX_BY_ELEMENT)) {
    const want = new RegExp(`\\*\\*${el.charAt(0).toUpperCase() + el.slice(1)} → ${kin}\\*\\*`)
    ok(`canon pairs ${el} → ${kin} (game/driftling.md)`, want.test(canon))
    ok(`apex tier on the ${el} branch reads ${kin}`, tierLabel(APEX_TIER, el as keyof typeof APEX_BY_ELEMENT) === kin)
  }
  ok('the apex tier never reads the slot word Apex with a branch', tierLabel(APEX_TIER, 'storm') !== 'Apex')
  ok('a below-apex tier reads its ladder name', tierLabel(START_TIER, 'mana') === 'Driftling')
  ok('the tier under the apex is unchanged by branch', tierLabel(APEX_TIER - 1, 'water') === LADDER[APEX_TIER - 1].key.charAt(0).toUpperCase() + LADDER[APEX_TIER - 1].key.slice(1))
}

console.log(`\nDRIFTLING sim: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
