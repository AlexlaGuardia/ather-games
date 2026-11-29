// BETA M291 (sprites, 2026-11-29): HIT FEEL, the pure half. Spec: /root/cortex/watch/packets/2026-11-29-fx-pool-move-workbench.md
// section 2 (Alex yes 11-29). Feel only: no damage, range or timing number of any move changes here (power = choice, not damage).
//
// On a landed hit the keeper GIVES (gun round, cast, punch on a Hollow / champion): a hit-stop (the target's sim + pose clock hold
// 30-60 ms; the keeper's input, aim and camera never stop), a small screen shake that decays fast, a short emissive flash on the
// hit body, the hit sound (sfx.ts, already there), a pooled damage number and a puff from the shared FX pool (M290 'puff').
// On a hit the keeper TAKES: the LIGHTER version: no hit-stop at all (a stop on the victim would stall their input, and in PvP
// it would hand the attacker a free beat), a smaller, shorter shake, a damage number low on the screen. Reduce-motion (the
// OS prefers-reduced-motion) zeroes every shake; the rest stays.
//
// Every tunable is one row of HIT_FEEL_PARAMS (declared like fx-pool-core FX_PARAMS / move-fx MOVE_SHARED), so the M292 Move
// Workbench can generate a "hit feel" slider group per move in its next slice. cleanHitFeel() keeps any saved value in bounds.
// ★ PURE (no three, no react, no DOM): hit-feel.test.ts tests it under tsx.

export interface HitFeel {
  stopMs: number; stopKillMs: number
  shakePx: number; shakeMs: number; shakeHz: number
  takeShakePx: number; takeShakeMs: number
  flash: number; flashMs: number
  numLifeMs: number; numRisePx: number; numMax: number
  puffDensity: number; puffScale: number
}
export type HitFeelKey = keyof HitFeel
export type HitSide = 'give' | 'take'
export interface HitFeelParam { key: HitFeelKey; min: number; max: number; step: number; label: string; side: HitSide | 'both' }

/** the declared knobs (bounds = what the bench may set; the defaults are HIT_FEEL below) */
export const HIT_FEEL_PARAMS: readonly HitFeelParam[] = [
  { key: 'stopMs', min: 0, max: 120, step: 5, label: 'hit-stop (ms)', side: 'give' },
  { key: 'stopKillMs', min: 0, max: 150, step: 5, label: 'hit-stop on a kill (ms)', side: 'give' },
  { key: 'shakePx', min: 0, max: 12, step: 0.5, label: 'shake (px)', side: 'give' },
  { key: 'shakeMs', min: 0, max: 400, step: 10, label: 'shake length (ms)', side: 'give' },
  { key: 'shakeHz', min: 5, max: 60, step: 1, label: 'shake speed (Hz)', side: 'both' },
  { key: 'takeShakePx', min: 0, max: 12, step: 0.5, label: 'taken: shake (px)', side: 'take' },
  { key: 'takeShakeMs', min: 0, max: 400, step: 10, label: 'taken: shake length (ms)', side: 'take' },
  { key: 'flash', min: 0, max: 1.5, step: 0.05, label: 'flash strength', side: 'give' },
  { key: 'flashMs', min: 0, max: 250, step: 10, label: 'flash length (ms)', side: 'give' },
  { key: 'numLifeMs', min: 200, max: 1500, step: 50, label: 'damage number life (ms)', side: 'both' },
  { key: 'numRisePx', min: 0, max: 120, step: 5, label: 'damage number rise (px)', side: 'both' },
  { key: 'numMax', min: 0, max: 12, step: 1, label: 'damage numbers at once', side: 'both' },
  { key: 'puffDensity', min: 0, max: 2, step: 0.05, label: 'puff density', side: 'give' },
  { key: 'puffScale', min: 0.1, max: 2, step: 0.05, label: 'puff size (m)', side: 'give' },
]

/** the shipped feel (the giver's numbers inside the spec's 30-60 ms; the taker's shake ~40% amplitude, ~70% length) */
export const HIT_FEEL: Readonly<HitFeel> = Object.freeze({
  stopMs: 45, stopKillMs: 60,
  shakePx: 3, shakeMs: 160, shakeHz: 28,
  takeShakePx: 1.25, takeShakeMs: 110,
  flash: 0.45, flashMs: 90,
  numLifeMs: 700, numRisePx: 42, numMax: 6,
  puffDensity: 0.6, puffScale: 0.35,
})

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** untrusted (saved JSON / a query) -> in-bounds feel; a bad or missing field keeps `base` */
export function cleanHitFeel(raw: unknown, base: Readonly<HitFeel> = HIT_FEEL): HitFeel {
  const r = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>
  const out = { ...base }
  for (const p of HIT_FEEL_PARAMS) {
    const v = r[p.key]
    if (typeof v === 'number' && Number.isFinite(v)) out[p.key] = p.step >= 1 && Number.isInteger(p.step) ? Math.round(clamp(v, p.min, p.max)) : clamp(v, p.min, p.max)
  }
  return out
}

/** `?hitfeel=off` turns the whole layer off (the A/B leg and the escape hatch) */
export const hitFeelOn = (search: string): boolean => new URLSearchParams(search).get('hitfeel') !== 'off'

/** hit-stop length for one landed hit the keeper gave (ms) */
export const stopFor = (f: Readonly<HitFeel>, killed: boolean): number => killed ? f.stopKillMs : f.stopMs

/** The screen shake at `t` ms after it started: amplitude `px` falling as (1 - t/ms)^2, two out-of-phase sines so it is not a
 *  line. EXACTLY {0,0} once t >= ms (the camera hands back untouched). `out` is written and returned: no allocation. */
export function shakeAt(t: number, ms: number, px: number, hz: number, out: { x: number; y: number } = { x: 0, y: 0 }) {
  if (!(t >= 0) || t >= ms || ms <= 0 || px <= 0) { out.x = 0; out.y = 0; return out }
  const k = 1 - t / ms, a = px * k * k, w = 2 * Math.PI * hz * (t / 1000)
  out.x = a * Math.sin(w); out.y = a * Math.cos(w * 1.31 + 0.7)
  return out
}

/** flash level 0..strength at `t` ms after the hit: full at once, linear fade to 0 at ms */
export const flashAt = (t: number, ms: number, strength: number): number => (t >= 0 && t < ms && ms > 0 ? strength * (1 - t / ms) : 0)

/** a damage number at `t` ms: risen px (ease-out) and alpha (holds, then fades over the last 40%); null once dead */
export function numberAt(t: number, life: number, rise: number): { y: number; a: number } | null {
  if (!(t >= 0) || t >= life) return null
  const k = t / life
  return { y: rise * (1 - (1 - k) * (1 - k)), a: k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4 }
}

/** The shake the keeper feels now: the strongest live one wins (a burst of rounds re-starts it, never stacks it up).
 *  ★ Every time here is MILLISECONDS (kick's `now`, read's `now`); the r3f clock is seconds, so the caller multiplies (M291 s1's
 *  first build kicked in seconds and read in ms: the shake never showed; the prod check caught it). */
export class Shaker {
  at = -1e9; ms = 0; px = 0
  kick(now: number, ms: number, px: number) {
    const left = this.at + this.ms - now, live = left > 0 ? this.px * (left / this.ms) ** 2 : 0
    if (px >= live) { this.at = now; this.ms = ms; this.px = px }
  }
  read(now: number, hz: number, out: { x: number; y: number }) { return shakeAt(now - this.at, this.ms, this.px, hz, out) }
}

/** Per-target hit-stop clocks. time(id, now) is `now` minus every millisecond that target has spent stopped, so a pose driven by
 *  it HOLDS still through a stop and resumes where it left off (never jumps). One small record per target id, reused. */
export class StopClocks {
  private m = new Map<number, { from: number; until: number; paused: number }>()
  /** units are the caller's clock (the layer uses seconds: the pose clock) */
  stop(id: number, now: number, len: number) {
    if (!(len > 0)) return
    const e = this.m.get(id)
    if (!e) { this.m.set(id, { from: now, until: now + len, paused: 0 }); return }
    if (now < e.until) { e.until = Math.max(e.until, now + len); return }   // inside a stop: extend it, never restart it
    e.paused += e.until - e.from; e.from = now; e.until = now + len
  }
  stopped(id: number, now: number): boolean { const e = this.m.get(id); return !!e && now >= e.from && now < e.until }
  time(id: number, now: number): number {
    const e = this.m.get(id); if (!e) return now
    return now - e.paused - (now >= e.until ? e.until - e.from : Math.max(0, now - e.from))
  }
  forget(id: number) { this.m.delete(id) }
  get size() { return this.m.size }
}

/** A fixed ring of damage-number slots: next() hands the oldest back (no allocation per hit). */
export class SlotRing {
  private i = 0
  constructor(readonly n: number) {}
  next(): number { if (this.n <= 0) return -1; const k = this.i; this.i = (this.i + 1) % this.n; return k }
}

// ── M292 s2: PER-MOVE hit feel ────────────────────────────────────────────────────────────────────────────────────────────
// A move saved in the Move Workbench with its own hit feel (move-fx.ts entry.hit) owns the hits that land while it plays: the
// cast opens a window of its clip length (entry.dur, at least MOVE_FEEL_MIN s) and every hit the keeper gives inside it uses the
// move's feel; outside it (or a move with no hit feel saved) the global table. A cast's damage lands inside its own clip, so the
// window is the move's; a gun round fired inside it borrows the feel (flagged: the sim does not tag hits with a move yet).
export const MOVE_FEEL_MIN = 0.5
export interface MoveFeel { key: string; f: HitFeel; until: number }
/** the feel a hit given at `now` uses: the move's while its window is open, else `base` */
export const feelAt = (base: Readonly<HitFeel>, mv: MoveFeel | null, now: number): Readonly<HitFeel> => (mv && now < mv.until ? mv.f : base)
/** open a move's window at `now` (s) for `dur` s */
export const moveFeel = (key: string, f: HitFeel, now: number, dur: number): MoveFeel => ({ key, f, until: now + Math.max(MOVE_FEEL_MIN, dur) })
/** the knobs a MOVE may set (the bench's per-move group): the giving side + the number style; the taken side is the keeper's
 *  own (no move of theirs makes a Hollow hit softer) and numMax sizes a pool at mount, so both stay global */
export const MOVE_HIT_PARAMS: readonly HitFeelParam[] = HIT_FEEL_PARAMS.filter(p => p.side !== 'take' && p.key !== 'numMax')
