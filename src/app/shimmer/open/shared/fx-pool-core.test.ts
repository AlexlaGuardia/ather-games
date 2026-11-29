// M290: the shared particle pool's pure half: ring reuse + cap, preset parsing against the declared params, and the ported
// evolve motes reproducing the old per-frame formula (evolve-fx.tsx before M290) exactly.
// Run: npx tsx src/app/shimmer/open/shared/fx-pool-core.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { capForTier, compile, fillBurst, FX_BASE, FX_CAP, FX_PARAMS, FX_PRESETS, FxRing, makeArrays, parsePreset, posAt } from './fx-pool-core'
import { EVOLVE_PEAK, evolveLook } from '../ather/evolve-moment'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log('FAIL ' + m) } }
const near = (a: number, b: number, e = 1e-4) => Math.abs(a - b) < e

// ── the ring: next n slots, wraps, full = oldest reused, never more than the cap ──
{
  const r = new FxRing(10)
  const a = r.take(4); ok(r.lastStart === 0 && r.lastN === 4 && r.head === 4, 'first burst takes slots 0..3')
  const b = r.take(4); ok(r.lastStart === 4 && r.head === 8 && a !== b, 'second burst takes the next 4, new id')
  r.take(4); ok(r.lastStart === 8 && r.head === 2, 'third wraps round (8,9,0,1)')
  ok(r.owner[0] !== a && r.owner[1] !== a && r.owner[2] === a && r.owner[3] === a, 'wrapping reuses the OLDEST slots (burst a lost 0,1, kept 2,3)')
  ok(JSON.stringify(r.runs(8, 4)) === '[[8,2],[0,2]]' && JSON.stringify(r.runs(2, 3)) === '[[2,3]]' && r.runs(0, 0).length === 0, 'runs split a wrapped burst into two uploads')
  r.take(50); ok(r.lastN === 10, 'a burst bigger than the cap is clipped to the cap')
  ok(new FxRing(0).cap === 1 && new FxRing(7.9).cap === 7, 'cap floors, at least 1')
}
// ── quality-scaled cap ──
ok(capForTier('low') < capForTier('mid') && capForTier('mid') < capForTier('high') && capForTier('high') <= 2000, 'cap scales low < mid < high <= 2000')
ok(capForTier('bogus' as never) === FX_CAP.mid, 'an unknown tier gets mid')

// ── presets: declared params cover every field, and every shipped preset is in bounds ──
const keys = Object.keys(FX_BASE).filter(k => k !== 'id').sort()
ok(JSON.stringify(FX_PARAMS.map(p => p.key).sort()) === JSON.stringify(keys), 'every preset field has a declared param (the workbench slider list)')
for (const p of Object.values(FX_PRESETS)) {
  const back = parsePreset(p)
  ok(JSON.stringify(back) === JSON.stringify(p), `preset ${p.id} is already in its declared bounds (parse is identity)`)
}
for (const fam of ['burst', 'swirl', 'ring', 'puff', 'sparks']) ok(!!FX_PRESETS[fam], `starter family ${fam}`)

// ── parsing untrusted JSON ──
{
  const p = parsePreset({ id: 'my-move', count: 9999, life: [3, 0.5], speed: [NaN, 2], size: [2, 0.1], alpha: [0, 1.5], color: ['#ff0000', 'red'], dist: 'spiral', gravity: '9', junk: 1, swirl: -1 })
  ok(p.id === 'my-move', 'a valid id is kept')
  ok(p.count === 256, 'count clamps to its max')
  ok(p.life[0] === 0.5 && p.life[1] === 3, 'a range is sorted')
  ok(JSON.stringify(p.speed) === JSON.stringify(FX_BASE.speed), 'a NaN in a range keeps the base')
  ok(p.size[0] === 2 && p.size[1] === 0.1, 'a pair keeps its order (size shrinks over life)')
  ok(p.alpha[1] === 1, 'a pair clamps each end')
  ok(JSON.stringify(p.color) === JSON.stringify(FX_BASE.color), 'a bad colour keeps the base colours')
  ok(p.dist === FX_BASE.dist, 'an unknown enum keeps the base')
  ok(p.gravity === FX_BASE.gravity, 'a string number is refused')
  ok(!('junk' in p), 'unknown keys are dropped')
  ok(p.swirl === -1, 'a good number passes')
  ok(parsePreset({ id: 'BAD ID!' }).id === FX_BASE.id && parsePreset(null).count === FX_BASE.count, 'bad id / non-object fall back')
  const q = parsePreset({ count: 3.6 }); ok(q.count === 4, 'int knobs round')
  const base = FX_PRESETS.sparks, r = parsePreset({ swirl: 2 }, base); ok(r.swirl === 2 && r.gravity === base.gravity, 'parse on a base preset overlays only the given knobs')
  ok(base.life !== r.life, 'the result never aliases the base arrays')
}

// ── fillBurst: writes n slots from start (wrapping), tint + whiten, delay, anchor, death time ──
{
  const A = makeArrays(8), cp = compile(FX_PRESETS.burst)
  const d = fillBurst(A, 8, 6, 4, cp, { x: 1, y: 2, z: 3, anchor: 3, delay: 0.5, tint: [1, 0, 0] }, 10, () => 0.5)
  ok(A.org[6 * 3] === 1 && A.org[1 * 3 + 2] === 3 && A.org[2 * 3] === 0, 'slots 6,7,0,1 written, 2 untouched')
  ok(A.life[6 * 4] === 10.5, 'birth = now + delay')
  ok(A.ext[0 * 4 + 3] === 3, 'anchor slot stored')
  const w = FX_PRESETS.burst.whiten; ok(near(A.c0[6 * 4], 1) && near(A.c0[6 * 4 + 1], w) && near(A.c1[6 * 4 + 1], w), 'tint replaces the colours, lifted toward white by whiten')
  const life = FX_PRESETS.burst.life[0] + (FX_PRESETS.burst.life[1] - FX_PRESETS.burst.life[0]) * 0.5
  ok(near(d, 10.5 + life), `death time returned (${d})`)
  const B = makeArrays(4); fillBurst(B, 4, 0, 2, cp, { x: 0, y: 0, z: 0, scale: 2 }, 0, () => 0.5)
  ok(near(B.mot[0], (FX_PRESETS.burst.speed[0] + FX_PRESETS.burst.speed[1]) / 2 * 2), 'spatial knobs scale with the emitter')
}

// ── THE PORT: the pool's 'evolve-draw' + 'evolve-burst' put each mote where the old per-frame loop did ──
{
  // the old code (evolve-fx.tsx before M290), verbatim in its maths
  const MOTES = 28, h = 1.7, R = h * 0.62, cy = 0.9
  const seed = Array.from({ length: MOTES }, (_, i) => ({ a: i * 2.399, y: ((i * 37) % MOTES) / MOTES, r: 0.8 + ((i * 53) % 7) / 7 * 0.7 }))
  const oldAt = (i: number, t: number) => {
    const L = evolveLook(t), s = seed[i]
    const out = L.building ? 0.15 + L.motes * s.r * 1.4 : 0.3 + (t - EVOLVE_PEAK) * 2.2 * s.r
    const ang = s.a + t * (L.building ? 3.2 : 0.8), y = L.building ? (s.y - 0.5) * 2 * L.motes : (s.y - 0.5) * 1.2 - (t - EVOLVE_PEAK) * 0.6
    return [Math.cos(ang) * out * R, cy + y * R, Math.sin(ang) * out * R]
  }
  const oldOpacity = (t: number) => { const L = evolveLook(t); return L.building ? 0.35 + 0.6 * (1 - L.motes) : L.ringO }
  const A = makeArrays(64), base = { x: 0, y: cy, z: 0, scale: R }
  fillBurst(A, 64, 0, 28, compile(FX_PRESETS['evolve-draw']), { ...base, delay: 0 }, 0, Math.random)
  fillBurst(A, 64, 28, 28, compile(FX_PRESETS['evolve-burst']), { ...base, delay: EVOLVE_PEAK, turn: EVOLVE_PEAK * 0.8 }, 0, Math.random)
  let worst = 0, worstA = 0
  for (const t of [0, 0.2, 0.5, 0.9, 1.25, 1.31, 1.5, 1.9, 2.2]) for (let i = 0; i < MOTES; i++) {
    const s = t < EVOLVE_PEAK ? i : 28 + i, age = t - A.life[s * 4], p = posAt(A, s, age), o = oldAt(i, t)
    worst = Math.max(worst, Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]))
    const k = Math.min(1, age / A.life[s * 4 + 1]), e = k * k * (3 - 2 * k), al = A.c0[s * 4 + 3] + (A.c1[s * 4 + 3] - A.c0[s * 4 + 3]) * e
    worstA = Math.max(worstA, Math.abs(al - oldOpacity(t)))
  }
  ok(worst < 1e-4, `every evolve mote sits where the old loop put it (worst ${worst.toExponential(2)} m)`)
  ok(worstA < 0.06, `mote opacity tracks the old curve (worst ${worstA.toFixed(3)})`)
  ok(near(A.life[28 * 4] + A.life[28 * 4 + 1], 2.275, 1e-3), 'the thrown motes are gone when the old ring fade reaches 0 (2.275 s)')
}

// ── the port is wired: evolve-fx draws its motes through the pool, no Points of its own ──
{
  const src = readFileSync(join(__dirname, '../ather/evolve-fx.tsx'), 'utf8')
  ok(/fxPoolFor\(scene\)/.test(src) && /'evolve-draw'/.test(src) && /'evolve-burst'/.test(src), 'evolve-fx fires the two pool bursts')
  ok(!/<points/.test(src) && !/PointsMaterial/.test(src), 'evolve-fx has no Points of its own (one shared call)')
  ok(/pool\.kill\(/.test(src) && /freeAnchor\(/.test(src), 'evolve-fx ends its bursts + frees its anchor on unmount')
  const pool = readFileSync(join(__dirname, 'fx-pool.ts'), 'utf8')
  ok(/addUpdateRange/.test(pool) && !/new Float32Array/.test(pool.split('emit(')[1] ?? ''), 'emit uploads only its range and allocates no buffers')
  ok(/pts\.visible = false/.test(pool), 'the pool hides itself (0 calls) when nothing is alive')
}

console.log(`fx-pool-core: ${n - fails}/${n} passed`)
if (fails) process.exit(1)
