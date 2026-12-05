// M427 s1: headless bot runs of the Voranyx sim (lib/voranyx.ts) for numbers: run length, deaths by
// cause, growth curve, kills, power-up uptime. Pure sim, no browser. `npx tsx scripts/m427-voranyx-sim.mts [runs]`
// M427 s4: VX_LIB=<path> runs the same bots against another copy of the lib (the before/after decay numbers)
const L = await import(process.env.VX_LIB ?? '../src/app/voranyx/lib/voranyx')
const { makeWorld, player, steer, setBoost, tick, bodyRadius } = L
type World = import('../src/app/voranyx/lib/voranyx').World
type Wyrm = import('../src/app/voranyx/lib/voranyx').Wyrm

const RUNS = +(process.argv[2] ?? 120)
const CAP = 600 // s of game time per run
const DT = 1 / 60

type Policy = 'idle' | 'grazer' | 'hunter'
// grazer = a careful player: food, edge, body avoidance (roughly the rivals' own brain, with a wider look)
// hunter = grazer + boosts across a rival's head when one is close and smaller (cut-off attempts)
const EDGE = 160 // u: the bot turns home this far inside the void ring (was 260; food out there was a trap)
const TURN_R = 40 // u: the eased turn's tightest circle at cruise (SPEED / TURN_RATE ~28, padded for the ease)
function think(w: World, p: Wyrm, pol: Policy) {
  if (pol === 'idle') return
  const dC = Math.hypot(p.x, p.y)
  if (dC > w.radius - EDGE) { steer(w, Math.atan2(-p.y, -p.x)); setBoost(w, false); return }
  const look = 70 + bodyRadius(p.grown) * 4
  for (const sgn of [0, 1, -1, 2, -2, 3, -3]) {
    const a = p.angle + sgn * 0.5
    const lx = p.x + Math.cos(a) * look, ly = p.y + Math.sin(a) * look
    let hit = false
    for (const o of w.wyrms) {
      if (o === p || !o.alive) continue
      const rr = (bodyRadius(o.grown) + bodyRadius(p.grown) + 18) ** 2
      for (let i = 0; i < o.trail.length; i += 4) { const dx = o.trail[i] - lx, dy = o.trail[i + 1] - ly; if (dx * dx + dy * dy < rr) { hit = true; break } }
      if (hit) break
    }
    if (!hit) { if (sgn !== 0) { steer(w, a); setBoost(w, false); return } break }
  }
  if (pol === 'hunter' && p.boost > 30) {
    for (const o of w.wyrms) {
      if (o.isPlayer || !o.alive) continue
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy)
      if (d < 260 && d > 40) {
        // aim ahead of the rival's head, across its path
        const ax = o.x + Math.cos(o.angle) * 120, ay = o.y + Math.sin(o.angle) * 120
        steer(w, Math.atan2(ay - p.y, ax - p.x)); setBoost(w, true); return
      }
    }
  }
  let best = -1, bd = 900 * 900
  for (let i = 0; i < w.food.length; i++) {
    const f = w.food[i]; const dx = f.x - p.x, dy = f.y - p.y; let d = dx * dx + dy * dy
    // M427 s4: skip food inside the turning circle (an eased turn can't reach it; the bot used to orbit it, starving)
    // and food past the edge band (the bot turns home there, so it used to dither at the band, starving by the hour)
    if (Math.hypot(f.x, f.y) > w.radius - EDGE - 30) continue
    if (Math.sqrt(d) < 2 * TURN_R * Math.abs(Math.sin(Math.atan2(dy, dx) - p.angle)) && d > (bodyRadius(p.grown) + 9) ** 2) continue
    if (f.kind === 'seed' || f.kind === 'magnet' || f.kind === 'stasis') d *= 0.4
    if (d < bd) { bd = d; best = i }
  }
  if (best >= 0) steer(w, Math.atan2(w.food[best].y - p.y, w.food[best].x - p.x))
  setBoost(w, false)
}

function run(seed: number, pol: Policy) {
  const w = makeWorld(seed)
  const curve: Record<number, number> = {}
  let seen = 0, frames = 0, kills = 0, peak = 0, cause = 'alive', t = 0, ate = 0, nearMisses = 0, magnetT = 0, stasisT = 0, boostT = 0
  while (t < CAP) {
    const p = player(w)!
    think(w, p, pol)
    const ev = tick(w, DT); t += DT
    kills += ev.killed; ate += ev.ate
    if (p.magnetT > 0) magnetT += DT; if (p.stasisT > 0) stasisT += DT; if (p.surging) boostT += DT
    peak = Math.max(peak, p.mass)
    // is any rival's body on the player's screen? (desktop 483x644 px at the game's own zoom)
    frames++; { const z = Math.max(0.5, Math.min(0.95, 1.0 - p.mass * 0.0052)), hw = 483 / 2 / z, hh = 644 / 2 / z
      if (w.wyrms.some(o => !o.isPlayer && o.alive && o.trail.some((v, i) => i % 2 === 0 && Math.abs(v - p.x) < hw && Math.abs(o.trail[i + 1] - p.y) < hh))) seen++ }
    for (const m of [30, 60, 120, 180, 300, 600]) if (curve[m] === undefined && t >= m) curve[m] = Math.round(p.mass)
    if (ev.died) { cause = Math.hypot(p.x, p.y) > w.radius ? 'void' : 'body'; break }
  }
  const p = player(w)!
  return { seen: seen / frames, t, cause, peak, end: p.mass, kills, ate, curve, magnetT, stasisT, boostT, rivals: w.wyrms.filter(s => !s.isPlayer && s.alive).map(s => Math.round(s.mass)) }
}

const pct = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0 }
const t0 = Date.now()
for (const pol of ['idle', 'grazer', 'hunter'] as Policy[]) {
  const rs = Array.from({ length: RUNS }, (_, i) => run(0x9e37 + i * 7919, pol))
  const causes: Record<string, number> = {}; for (const r of rs) causes[r.cause] = (causes[r.cause] ?? 0) + 1
  const ts = rs.map(r => r.t), peaks = rs.map(r => r.peak)
  const at = (m: number) => { const xs = rs.map(r => r.curve[m]).filter(x => x !== undefined); return xs.length ? `${pct(xs, 0.5)} (n=${xs.length})` : '-' }
  console.log(`\n== ${pol} x${RUNS} (cap ${CAP}s)`)
  console.log(`run s: p10 ${pct(ts, 0.1).toFixed(0)} p50 ${pct(ts, 0.5).toFixed(0)} p90 ${pct(ts, 0.9).toFixed(0)} | deaths ${JSON.stringify(causes)}`)
  console.log(`peak mass p10/p50/p90/max ${pct(peaks, 0.1).toFixed(0)}/${pct(peaks, 0.5).toFixed(0)}/${pct(peaks, 0.9).toFixed(0)}/${Math.max(...peaks).toFixed(0)} | end p50 ${pct(rs.map(r => r.end), 0.5).toFixed(0)}`)
  const kept = rs.filter(r => r.cause === 'alive').map(r => r.end / r.peak)
  console.log(`alive at ${CAP}s: ${kept.length} | their final/peak p10/p50/p90 ${[0.1, 0.5, 0.9].map(q => pct(kept, q).toFixed(2)).join('/')} (M427 s4: how much of its size a careful run holds)`)
  console.log(`mass at 30/60/120/180/300/600 s: ${[30, 60, 120, 180, 300, 600].map(at).join(' / ')}`)
  console.log(`kills/run mean ${(rs.reduce((a, r) => a + r.kills, 0) / RUNS).toFixed(2)} | runs w/ a kill ${rs.filter(r => r.kills).length} | food/min p50 ${pct(rs.map(r => r.ate / (r.t / 60)), 0.5).toFixed(0)}`)
  console.log(`uptime s/run: magnet ${(rs.reduce((a, r) => a + r.magnetT, 0) / RUNS).toFixed(1)} stasis ${(rs.reduce((a, r) => a + r.stasisT, 0) / RUNS).toFixed(1)} boost ${(rs.reduce((a, r) => a + r.boostT, 0) / RUNS).toFixed(1)}`)
  console.log(`share of frames with a rival on screen: p50 ${pct(rs.map(r => r.seen), 0.5).toFixed(2)}`)
  console.log(`rival masses at end (run 0): ${JSON.stringify(rs[0].rivals)}`)
}
console.log('\nwall s', Math.round((Date.now() - t0) / 1000))
