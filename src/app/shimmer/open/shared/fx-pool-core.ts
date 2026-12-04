// BETA M290 (play, 2026-11-29): THE SHARED GPU PARTICLE POOL, pure half (no three.js, so tsx can test it).
// Spec: /root/cortex/watch/packets/2026-11-29-fx-pool-move-workbench.md section 1 (Alex yes 11-29).
//
// One pooled buffer per scene, one draw call (fx-pool.ts). This file holds what has no GPU in it:
//  · FX_PARAMS: every knob a preset has, DECLARED with its kind + bounds + step. The M292 Move Workbench builds its sliders
//    from this list, so a new knob is one row here, never a hand-made slider.
//  · FX_PRESETS: the starter families (burst, swirl, ring, puff, sparks, mana motes) + the ported evolve motes, as data.
//  · parsePreset(): untrusted JSON (the workbench's saved moves) -> a preset that is always in bounds; nothing NaN reaches
//    the GPU, unknown keys are dropped, a bad field keeps the base value.
//  · FxRing: the ring allocator. A burst takes the next n slots; when the ring is full the OLDEST slots are reused. Nothing
//    is allocated per burst; the buffers are made once at the cap.
//  · fillBurst(): writes one burst's particles into the typed arrays (start state only; the vertex shader moves them).
//  · capForTier(): the quality-scaled cap.
//
// The motion model (the vertex shader runs it, `k` = age / life, `e` = smoothstep(k)):
//   radius = floor + (spread - floor) * (1 - converge * e) + speed * age      (polar round the burst's axis, y up)
//   angle  = a0 + swirl * age
//   height = rise * (1 - converge * e) + lift * age - gravity * age^2 / 2
//   size   = mix(size0, size1, k) ; colour = mix(c0, c1, k) ; alpha = mix(alpha0, alpha1, e)
// Spatial knobs are in units of the burst's `scale` (the emitter's size), sizes in units of its `sizeScale`.

export type Range = [number, number]
export type FxDist = 'random' | 'even'
export interface FxPreset {
  id: string
  count: number          // particles per burst
  life: Range            // seconds (picked per particle)
  spread: Range          // start radius
  floor: number          // the radius `converge` pulls toward
  converge: number       // 0 = none, 1 = drawn all the way in by the end of life
  speed: Range           // radial speed (out > 0)
  rise: Range            // start height offset
  lift: number           // vertical speed
  gravity: number        // downward acceleration
  swirl: number          // rad / s round the axis
  size: Range            // [at birth, at death] (not sorted)
  color: [string, string]// [at birth, at death] when the emitter gives no tint
  whiten: number         // with a tint (element colour): how far it is lifted toward white
  alpha: Range           // [at birth, at death] (not sorted)
  emissive: number       // brightness multiplier (living glow: spirit / mana effects run > 1)
  hardness: number       // 0 = soft glow disc, 1 = a solid square point (the old PointsMaterial look)
  dist: FxDist           // random, or an even golden-angle spread (the evolve motes' deterministic seed)
}

type NumSpec = { key: keyof FxPreset; kind: 'num' | 'int' | 'range' | 'pair'; min: number; max: number; step: number; label: string }
type OtherSpec = { key: keyof FxPreset; kind: 'colors' | 'enum'; label: string; options?: readonly string[] }
export type FxParamSpec = NumSpec | OtherSpec

/** Every knob, declared. `range` = [min,max] sorted; `pair` = [birth,death] free order. The workbench reads this list. */
export const FX_PARAMS: readonly FxParamSpec[] = [
  { key: 'count', kind: 'int', min: 1, max: 256, step: 1, label: 'count' },
  { key: 'life', kind: 'range', min: 0.05, max: 5, step: 0.05, label: 'life (s)' },
  { key: 'spread', kind: 'range', min: 0, max: 4, step: 0.01, label: 'spread' },
  { key: 'floor', kind: 'num', min: 0, max: 2, step: 0.01, label: 'converge floor' },
  { key: 'converge', kind: 'num', min: 0, max: 1, step: 0.01, label: 'converge' },
  { key: 'speed', kind: 'range', min: -4, max: 8, step: 0.01, label: 'speed' },
  { key: 'rise', kind: 'range', min: -2, max: 2, step: 0.01, label: 'height' },
  { key: 'lift', kind: 'num', min: -4, max: 6, step: 0.01, label: 'lift' },
  { key: 'gravity', kind: 'num', min: -10, max: 20, step: 0.1, label: 'gravity' },
  { key: 'swirl', kind: 'num', min: -12, max: 12, step: 0.05, label: 'swirl' },
  { key: 'size', kind: 'pair', min: 0.05, max: 4, step: 0.01, label: 'size over life' },
  { key: 'color', kind: 'colors', label: 'colour over life' },
  { key: 'whiten', kind: 'num', min: 0, max: 1, step: 0.01, label: 'whiten (tinted)' },
  { key: 'alpha', kind: 'pair', min: 0, max: 1, step: 0.01, label: 'alpha over life' },
  { key: 'emissive', kind: 'num', min: 0, max: 4, step: 0.05, label: 'emissive' },
  { key: 'hardness', kind: 'num', min: 0, max: 1, step: 0.01, label: 'hardness' },
  { key: 'dist', kind: 'enum', label: 'distribution', options: ['random', 'even'] },
]

export const FX_BASE: Readonly<FxPreset> = {
  id: 'base', count: 12, life: [0.4, 0.7], spread: [0, 0.1], floor: 0, converge: 0, speed: [1, 2], rise: [-0.2, 0.2], lift: 0.5,
  gravity: 0, swirl: 0, size: [1, 0.4], color: ['#ffffff', '#ffffff'], whiten: 0.3, alpha: [1, 0], emissive: 1.4, hardness: 0, dist: 'random',
}
const P = (o: Partial<FxPreset> & { id: string }): FxPreset => ({ ...FX_BASE, ...o })

/** The starter families + the ported effect. Small and short-lived on purpose: additive overdraw is the iGPU cost. */
export const FX_PRESETS: Readonly<Record<string, FxPreset>> = {
  // M254's evolve motes, ported (evolve-fx.tsx): drawn in on a spiral to her heart over the build, then thrown out at the peak.
  // Numbers are the old per-frame formula's, exactly (spread = 0.15 + 1.4 r, speed = 2.2 r, r in [0.8, 1.5)).
  'evolve-draw': P({ id: 'evolve-draw', count: 28, life: [1.3, 1.3], spread: [1.27, 2.25], floor: 0.15, converge: 1, speed: [0, 0], rise: [-1, 1],
    lift: 0, swirl: 3.2, size: [1, 1], whiten: 0.5, alpha: [0.35, 0.95], emissive: 1, hardness: 1, dist: 'even' }),
  'evolve-burst': P({ id: 'evolve-burst', count: 28, life: [0.975, 0.975], spread: [0.3, 0.3], speed: [1.76, 3.3], rise: [-0.6, 0.6],
    lift: -0.6, swirl: 0.8, size: [1, 1], whiten: 0.5, alpha: [0.9, 0], emissive: 1, hardness: 1, dist: 'even' }),
  burst: P({ id: 'burst', count: 18, life: [0.35, 0.6], speed: [1.5, 3], rise: [-0.3, 0.3], lift: 0.6, gravity: 2, size: [1, 0.3] }),
  swirl: P({ id: 'swirl', count: 24, life: [0.8, 1.2], spread: [0.6, 1], floor: 0.1, converge: 0.9, speed: [0, 0], rise: [-0.6, 0.6], lift: 0.4, swirl: 4, size: [0.6, 1], alpha: [0.2, 0.9] }),
  ring: P({ id: 'ring', count: 32, life: [0.45, 0.5], spread: [0.2, 0.2], speed: [3, 3], rise: [0, 0], lift: 0, size: [1, 0.5], dist: 'even' }),
  puff: P({ id: 'puff', count: 10, life: [0.5, 0.8], spread: [0, 0.15], speed: [0.3, 0.8], rise: [0, 0.2], lift: 0.8, size: [1, 2], alpha: [0.5, 0], emissive: 0.9, whiten: 0.6 }),
  sparks: P({ id: 'sparks', count: 14, life: [0.15, 0.3], speed: [3, 6], rise: [-0.2, 0.4], lift: 2, gravity: 9, size: [0.6, 0.2], hardness: 0.6, emissive: 1.8 }),
  // M426: a FIRE family (Alex 12-04: "pick family fire"): licks that rise and narrow, gold to ember red, a soft fade. Motion only, like the rest.
  flame: P({ id: 'flame', count: 22, life: [0.5, 0.9], spread: [0.05, 0.5], floor: 0.05, converge: 0.6, speed: [0, 0.2], rise: [0, 0.2], lift: 1.6, gravity: -0.6, swirl: 0.8, size: [1.1, 0.3], color: ['#ffd36a', '#d8401c'], alpha: [0.9, 0], emissive: 2 }),
  'mana-motes': P({ id: 'mana-motes', count: 16, life: [0.9, 1.4], spread: [0.1, 0.5], speed: [0.1, 0.4], rise: [-0.2, 0.2], lift: 0.7, swirl: 1.5, size: [0.5, 1], alpha: [0.9, 0], color: ['#ffe39a', '#ffb84a'], emissive: 1.6 }),
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const HEX = /^#[0-9a-f]{6}$/i

/** Untrusted (saved JSON) -> an in-bounds preset. Each field is checked against its declared spec; a bad one keeps `base`. */
export function parsePreset(raw: unknown, base: FxPreset = FX_BASE): FxPreset {
  const out: FxPreset = { ...base, life: [...base.life], spread: [...base.spread], speed: [...base.speed], rise: [...base.rise], size: [...base.size], color: [...base.color], alpha: [...base.alpha] }
  if (!raw || typeof raw !== 'object') return out
  const r = raw as Record<string, unknown>
  if (typeof r.id === 'string' && /^[a-z0-9-]{1,40}$/.test(r.id)) out.id = r.id
  const o = out as unknown as Record<string, unknown>
  for (const s of FX_PARAMS) {
    const v = r[s.key]
    if (v === undefined) continue
    if (s.kind === 'num' || s.kind === 'int') { if (fin(v)) o[s.key] = clamp(s.kind === 'int' ? Math.round(v) : v, s.min, s.max) }
    else if (s.kind === 'range' || s.kind === 'pair') {
      if (Array.isArray(v) && v.length === 2 && fin(v[0]) && fin(v[1])) {
        const a = clamp(v[0], s.min, s.max), b = clamp(v[1], s.min, s.max)
        o[s.key] = s.kind === 'range' && a > b ? [b, a] : [a, b]
      }
    } else if (s.kind === 'colors') { if (Array.isArray(v) && v.length === 2 && HEX.test(String(v[0])) && HEX.test(String(v[1]))) o[s.key] = [String(v[0]), String(v[1])] }
    else if (s.kind === 'enum') { if (typeof v === 'string' && s.options?.includes(v)) o[s.key] = v }
  }
  return out
}

/** Quality-scaled cap: the whole pool, every burst in the scene shares it. */
export type FxTier = 'low' | 'mid' | 'high'
export const FX_CAP: Readonly<Record<FxTier, number>> = { low: 600, mid: 1200, high: 2000 }
export const capForTier = (t: FxTier): number => FX_CAP[t] ?? FX_CAP.mid

/** Ring allocator over `cap` slots. take(n) hands out the next n (wrapping); full = the oldest are reused. */
export class FxRing {
  readonly cap: number
  head = 0
  /** latest death time handed out (the pool hides itself, zero draw calls, once the clock passes it) */
  deathMax = -Infinity
  /** which burst id owns each slot (kill() only clears slots its burst still owns) */
  readonly owner: Int32Array
  private nextId = 1
  lastStart = 0
  lastN = 0
  constructor(cap: number) { this.cap = Math.max(1, Math.floor(cap)); this.owner = new Int32Array(this.cap) }
  take(n: number): number {
    n = clamp(Math.floor(n), 0, this.cap)
    const id = this.nextId++
    this.lastStart = this.head; this.lastN = n
    for (let i = 0; i < n; i++) this.owner[(this.head + i) % this.cap] = id
    this.head = (this.head + n) % this.cap
    return id
  }
  /** the slots a take(start, n) covers, as at most two contiguous runs [start, count] (for partial GPU uploads) */
  runs(start: number, n: number): [number, number][] {
    if (n <= 0) return []
    const first = Math.min(n, this.cap - start)
    return first === n ? [[start, n]] : [[start, first], [0, n - first]]
  }
}

/** The pool's typed arrays (one per shader attribute). Made once at the cap. */
export interface FxArrays {
  org: Float32Array   // xyz: burst centre (anchor-local, world units)              [3]
  pol: Float32Array   // a0, spread, rise, floor (world units)                       [4]
  mot: Float32Array   // speed, lift, swirl, converge                                [4]
  life: Float32Array  // birth, life, size0, size1                                   [4]
  c0: Float32Array    // rgb at birth, alpha at birth                                [4]
  c1: Float32Array    // rgb at death, alpha at death                                [4]
  ext: Float32Array   // gravity, emissive, hardness, anchor slot                    [4]
}
export function makeArrays(cap: number): FxArrays {
  return { org: new Float32Array(cap * 3), pol: new Float32Array(cap * 4), mot: new Float32Array(cap * 4), life: new Float32Array(cap * 4).fill(-1e9),
    c0: new Float32Array(cap * 4), c1: new Float32Array(cap * 4), ext: new Float32Array(cap * 4) }
}

export const hexRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/** A preset with its colours parsed once (emit never parses a string). */
export interface FxCompiled { p: FxPreset; c0: [number, number, number]; c1: [number, number, number] }
const compiled = new WeakMap<FxPreset, FxCompiled>()
export function compile(p: FxPreset): FxCompiled {
  let c = compiled.get(p)
  if (!c) { c = { p, c0: hexRgb(p.color[0]), c1: hexRgb(p.color[1]) }; compiled.set(p, c) }
  return c
}

export interface FxEmit {
  x: number; y: number; z: number   // burst centre (anchor-local when an anchor is given, else world)
  scale?: number                    // spatial unit (world m), default 1
  sizeScale?: number                // size unit (world m), default = scale * 0.08
  anchor?: number                   // pool anchor slot (0 = world)
  delay?: number                    // seconds from now (negative = already that old)
  density?: number                  // count multiplier (remote players' casts run < 1)
  tint?: readonly [number, number, number] | null   // element colour: replaces the preset colours, lifted by `whiten`
  turn?: number                     // angle offset (rad)
}

const lerp = (r: Range, u: number) => r[0] + (r[1] - r[0]) * u

/** Write a burst of n particles starting at slot `start` (wrapping at cap). Returns the latest death time. */
export function fillBurst(A: FxArrays, cap: number, start: number, n: number, cp: FxCompiled, e: FxEmit, now: number, rnd: () => number): number {
  const p = cp.p, sc = e.scale ?? 1, ss = e.sizeScale ?? sc * 0.08, birth = now + (e.delay ?? 0), turn = e.turn ?? 0
  let c0 = cp.c0, c1 = cp.c1
  if (e.tint) { const w = p.whiten, t = e.tint; const m: [number, number, number] = [t[0] + (1 - t[0]) * w, t[1] + (1 - t[1]) * w, t[2] + (1 - t[2]) * w]; c0 = m; c1 = m }
  const even = p.dist === 'even', anc = e.anchor ?? 0
  let dmax = -Infinity
  for (let i = 0; i < n; i++) {
    const s = (start + i) % cap
    // even: the evolve motes' seed (golden angle; height + radius strata), else random
    const a = even ? i * 2.399 : rnd() * Math.PI * 2, u1 = even ? ((i * 37) % n) / n : rnd(), u2 = even ? ((i * 53) % 7) / 7 : rnd(), u3 = even ? u2 : rnd()
    const life = Math.max(0.01, lerp(p.life, rnd()))
    A.org[s * 3] = e.x; A.org[s * 3 + 1] = e.y; A.org[s * 3 + 2] = e.z
    A.pol[s * 4] = a + turn; A.pol[s * 4 + 1] = lerp(p.spread, u2) * sc; A.pol[s * 4 + 2] = lerp(p.rise, u1) * sc; A.pol[s * 4 + 3] = p.floor * sc
    A.mot[s * 4] = lerp(p.speed, u3) * sc; A.mot[s * 4 + 1] = p.lift * sc; A.mot[s * 4 + 2] = p.swirl; A.mot[s * 4 + 3] = p.converge
    A.life[s * 4] = birth; A.life[s * 4 + 1] = life; A.life[s * 4 + 2] = p.size[0] * ss; A.life[s * 4 + 3] = p.size[1] * ss
    A.c0[s * 4] = c0[0]; A.c0[s * 4 + 1] = c0[1]; A.c0[s * 4 + 2] = c0[2]; A.c0[s * 4 + 3] = p.alpha[0]
    A.c1[s * 4] = c1[0]; A.c1[s * 4 + 1] = c1[1]; A.c1[s * 4 + 2] = c1[2]; A.c1[s * 4 + 3] = p.alpha[1]
    A.ext[s * 4] = p.gravity * sc; A.ext[s * 4 + 1] = p.emissive; A.ext[s * 4 + 2] = p.hardness; A.ext[s * 4 + 3] = anc
    if (birth + life > dmax) dmax = birth + life
  }
  return dmax
}

/** The particle's position at `age` (same formula as the vertex shader; the tests and the workbench cost meter use it). */
export function posAt(A: FxArrays, s: number, age: number): [number, number, number] {
  const life = A.life[s * 4 + 1], k = Math.min(1, Math.max(0, age / life)), e = k * k * (3 - 2 * k)
  const a0 = A.pol[s * 4], r0 = A.pol[s * 4 + 1], y0 = A.pol[s * 4 + 2], fl = A.pol[s * 4 + 3]
  const sp = A.mot[s * 4], lift = A.mot[s * 4 + 1], sw = A.mot[s * 4 + 2], cv = A.mot[s * 4 + 3], g = A.ext[s * 4]
  const conv = 1 - cv * e, r = fl + (r0 - fl) * conv + sp * age, ang = a0 + sw * age
  return [A.org[s * 3] + Math.cos(ang) * r, A.org[s * 3 + 1] + y0 * conv + lift * age - 0.5 * g * age * age, A.org[s * 3 + 2] + Math.sin(ang) * r]
}
