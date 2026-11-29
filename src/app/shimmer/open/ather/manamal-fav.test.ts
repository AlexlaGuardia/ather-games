// BETA M273 s2: the fav on the Green (manamal-fav.ts). Run: npx tsx src/app/shimmer/open/ather/manamal-fav.test.ts
import { FAV, GREEN_DISCS, favClear, pickSpot, startFav, stepFav, walkClear, type Disc } from './manamal-fav'
import { GATE, CHORDSTONE } from './plot'
import { GREEN_KEEP_OUTS } from '../../world/green-builder'
import { QUARTER_SPOTS, FREE_SPOTS } from './green-landing'

let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }

// the keep-outs are world-M272's list, read whole (gate, trunks, Chordstone, lamps, landing spots)
ok(GREEN_DISCS.length === GREEN_KEEP_OUTS.length && GREEN_DISCS.length >= 10, `keep-outs not read whole (${GREEN_DISCS.length})`)
ok(!favClear(GATE.x, GATE.z), 'the gate is clear ground')
ok(!favClear(CHORDSTONE.x, CHORDSTONE.z), 'the Chordstone is clear ground')
for (const s of [...Object.values(QUARTER_SPOTS), ...FREE_SPOTS]) ok(!favClear(s.x, s.z), `a landing spot (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) is clear ground`)
ok(!favClear(GATE.x + 12, GATE.z), 'outside the kerb is clear ground')
const tree: Disc = { x: GATE.x + 7, z: GATE.z, r: 1.2 }
ok(!favClear(GATE.x + 7, GATE.z, [tree]), "a published piece's footprint is clear ground")

// it starts clear, every frame stays clear, it moves, it stands, it keeps to the ring (10 min of frames, with a tree placed)
const m0 = startFav(rand, [tree]); ok(!!m0 && favClear(m0.x, m0.z, [tree]), 'starts in a keep-out')
let m = m0!, bad = 0, moved = 0, stood = 0, minD = 99, maxD = 0
const seen = new Set<string>()
for (let i = 0; i < 20 * 60 * 10; i++) {
  const n = stepFav(m, 0.05, rand, [tree]); if (Math.hypot(n.x - m.x, n.z - m.z) > 0.001) moved++; else stood++
  m = n; if (!favClear(m.x, m.z, [tree])) bad++
  const d = Math.hypot(m.x - GATE.x, m.z - GATE.z); minD = Math.min(minD, d); maxD = Math.max(maxD, d)
  seen.add(`${Math.round(m.x / 3)},${Math.round(m.z / 3)}`)
}
ok(bad === 0, `${bad} frames in a keep-out`)
ok(moved > 1000 && stood > 1000, `it does not both stroll and stand (moved ${moved}, stood ${stood})`)
ok(seen.size >= 5, `it does not wander (${seen.size} cells)`)
ok(minD >= FAV.rMin && maxD <= FAV.rMax, `left the ring (${minD.toFixed(2)}..${maxD.toFixed(2)})`)
// a piece published where it stands: it is elsewhere next frame, never stuck inside
{ const here: Disc = { x: m.x, z: m.z, r: 1 }, n = stepFav(m, 0.05, rand, [tree, here]); ok(favClear(n.x, n.z, [tree, here]), 'stuck inside a newly published piece') }
// a spot from where it stands is a short stroll with a clear walk
{ const s = pickSpot(rand, [tree], m); ok(!!s && Math.hypot(s.x - m.x, s.z - m.z) <= FAV.hop && walkClear(m.x, m.z, s.x, s.z, [tree]), 'a next spot is far or walled') }

console.log(`manamal-fav: ${pass} pass, ${fails.length} fail`)
if (fails.length) { fails.forEach(f => console.log('  ✗ ' + f)); process.exit(1) }
