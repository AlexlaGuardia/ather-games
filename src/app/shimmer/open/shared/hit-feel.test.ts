// M291: hit feel's pure half: the knob table + its bounds, the shake/flash/number decays, the hit-stop clocks, the slot ring.
// Run: npx tsx src/app/shimmer/open/shared/hit-feel.test.ts
import { cleanHitFeel, feelAt, flashAt, HIT_FEEL, HIT_FEEL_PARAMS, hitFeelOn, moveFeel, MOVE_FEEL_MIN, MOVE_HIT_PARAMS, numberAt, Shaker, shakeAt, SlotRing, StopClocks, stopFor } from './hit-feel'

let fails = 0, n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) { fails++; console.log('FAIL ' + m) } }

// ── the knob table: every field declared once, every default inside its bounds, the spec's numbers ──
{
  const keys = HIT_FEEL_PARAMS.map(p => p.key)
  ok(new Set(keys).size === keys.length, 'no knob declared twice')
  ok(Object.keys(HIT_FEEL).sort().join() === [...keys].sort().join(), 'every HitFeel field has exactly one declared knob')
  for (const p of HIT_FEEL_PARAMS) ok(HIT_FEEL[p.key] >= p.min && HIT_FEEL[p.key] <= p.max && p.min < p.max && p.step > 0, `${p.key} default in bounds`)
  ok(HIT_FEEL.stopMs >= 30 && HIT_FEEL.stopMs <= 60 && HIT_FEEL.stopKillMs >= 30 && HIT_FEEL.stopKillMs <= 60, 'hit-stop inside the spec 30-60 ms')
  ok(HIT_FEEL.shakeMs <= 200, 'shake back to 0 within ~200 ms')
  // PvP: the receiving side is lighter (smaller AND shorter); there is no taken hit-stop knob at all
  ok(HIT_FEEL.takeShakePx < HIT_FEEL.shakePx && HIT_FEEL.takeShakeMs < HIT_FEEL.shakeMs, 'taken shake lighter than given')
  ok(!keys.some(k => /^take.*stop/i.test(k)), 'no hit-stop on the keeper taking a hit (input never stalls)')
  ok(HIT_FEEL_PARAMS.filter(p => p.side === 'take').every(p => p.key.startsWith('take')), 'take-side knobs are the take* ones')
  ok(Object.isFrozen(HIT_FEEL), 'defaults frozen')
}

// ── cleanHitFeel: clamps, keeps base on junk, rounds integer knobs ──
{
  const c = cleanHitFeel({ stopMs: 9999, shakePx: -3, flash: 'x', numMax: 3.7, bogus: 1 })
  ok(c.stopMs === 120 && c.shakePx === 0 && c.flash === HIT_FEEL.flash && c.numMax === 4, 'clamped / kept / rounded')
  ok(!('bogus' in c), 'unknown keys dropped')
  ok(JSON.stringify(cleanHitFeel(null)) === JSON.stringify(HIT_FEEL) && JSON.stringify(cleanHitFeel([1])) === JSON.stringify(HIT_FEEL), 'junk -> defaults')
  ok(cleanHitFeel({ stopMs: NaN }).stopMs === HIT_FEEL.stopMs, 'NaN keeps base')
  ok(stopFor(HIT_FEEL, true) === HIT_FEEL.stopKillMs && stopFor(HIT_FEEL, false) === HIT_FEEL.stopMs, 'stopFor picks kill vs hit')
  ok(hitFeelOn('') && hitFeelOn('?x=1') && !hitFeelOn('?hitfeel=off'), '?hitfeel=off')
}

// ── shake decay: nonzero early, monotone envelope, EXACTLY 0 at and after the end, 0 for bad input ──
{
  const o = { x: 0, y: 0 }, mag = (t: number) => { shakeAt(t, 160, 3, 28, o); return Math.hypot(o.x, o.y) }
  ok(mag(5) > 0.5, 'shake nonzero just after the hit')
  ok(mag(5) <= 3 * Math.SQRT2 + 1e-9, 'never past its amplitude')
  ok(mag(160) === 0 && mag(161) === 0 && mag(1000) === 0, 'exactly 0 at/after its length')
  ok(mag(-1) === 0, '0 before it starts')
  shakeAt(10, 0, 3, 28, o); ok(o.x === 0 && o.y === 0, 'zero length = no shake')
  shakeAt(10, 160, 0, 28, o); ok(o.x === 0 && o.y === 0, 'reduce-motion (px 0) = no shake')
  // envelope: max |offset| over windows shrinks
  const peak = (a: number, b: number) => { let m = 0; for (let t = a; t < b; t += 0.5) m = Math.max(m, mag(t)); return m }
  ok(peak(0, 40) > peak(40, 80) && peak(40, 80) > peak(80, 120) && peak(80, 120) > peak(120, 160), 'decays window over window')
  ok(peak(140, 160) < 0.1, 'nearly still by the end')
  ok(shakeAt(5, 160, 3, 28, o) === o, 'writes into out (no allocation)')
}

// ── Shaker: a bigger kick takes over, a smaller one under a live big one does not ──
{
  const s = new Shaker(), o = { x: 0, y: 0 }
  s.kick(0, 160, 3); s.kick(10, 110, 1.25)
  ok(s.px === 3 && s.at === 0, 'a lighter kick under a live strong one is ignored')
  s.kick(150, 110, 1.25); ok(s.px === 1.25 && s.at === 150, 'a lighter kick once the strong one has faded takes over')
  s.read(1000, 28, o); ok(o.x === 0 && o.y === 0, 'reads 0 long after')
}

// ── flash + numbers ──
{
  ok(flashAt(0, 90, 0.45) === 0.45 && flashAt(45, 90, 0.45) > 0 && flashAt(90, 90, 0.45) === 0 && flashAt(-1, 90, 0.45) === 0, 'flash full -> 0 at its length')
  ok(flashAt(30, 90, 0.45) > flashAt(60, 90, 0.45), 'flash fades')
  const a = numberAt(0, 700, 42)!, b = numberAt(350, 700, 42)!, z = numberAt(690, 700, 42)!
  ok(a.y === 0 && a.a === 1 && b.y > 20 && b.a === 1 && z.y < 42 && z.a < 0.1, 'number rises and fades')
  ok(numberAt(700, 700, 42) === null && numberAt(-5, 700, 42) === null, 'number dead outside its life')
}

// ── StopClocks: the target's clock HOLDS through a stop, resumes without a jump, a stop inside a stop extends ──
{
  const c = new StopClocks()
  ok(c.time(1, 5) === 5, 'unknown target = the real clock')
  c.stop(1, 10, 0.045)
  ok(c.time(1, 10) === 10 && Math.abs(c.time(1, 10.03) - 10) < 1e-9, 'held through the stop')
  ok(c.stopped(1, 10.02) && !c.stopped(1, 10.05) && !c.stopped(2, 10.02), 'stopped() window, per target')
  ok(Math.abs(c.time(1, 10.045) - 10) < 1e-9 && Math.abs(c.time(1, 11) - (11 - 0.045)) < 1e-9, 'resumes from where it held (no jump)')
  ok(c.time(2, 10.03) === 10.03, 'another target untouched')
  c.stop(1, 12, 0.045); c.stop(1, 12.02, 0.045)   // a second round mid-stop extends to 12.065
  ok(c.stopped(1, 12.06) && !c.stopped(1, 12.07), 'a stop inside a stop extends it')
  ok(Math.abs(c.time(1, 13) - (13 - 0.045 - 0.065)) < 1e-9, 'total paused = both stops')
  // monotone, never runs backwards
  let prev = -1, mono = true
  for (let t = 9; t < 14; t += 0.001) { const v = c.time(1, t); if (v < prev - 1e-12) mono = false; prev = v }
  ok(mono, 'never runs backwards')
  c.stop(1, 20, 0); ok(!c.stopped(1, 20), 'zero-length stop does nothing')
  c.forget(1); ok(c.size === 0, 'forget drops the record')
}

// ── SlotRing ──
{
  const r = new SlotRing(3)
  ok([r.next(), r.next(), r.next(), r.next()].join() === '0,1,2,0', 'ring wraps (oldest reused)')
  ok(new SlotRing(0).next() === -1, 'zero slots = none')
}

// M292 s2: per-move feel window
{
  const mv = moveFeel('keeper:x', { ...HIT_FEEL, stopMs: 100 }, 10, 1.5)
  ok(feelAt(HIT_FEEL, mv, 10).stopMs === 100 && feelAt(HIT_FEEL, mv, 11.49).stopMs === 100, 'inside the move window: the move feel')
  ok(feelAt(HIT_FEEL, mv, 11.5) === HIT_FEEL && feelAt(HIT_FEEL, null, 10) === HIT_FEEL, 'after it / no move: the global table')
  ok(moveFeel('k', HIT_FEEL, 0, 0.1).until === MOVE_FEEL_MIN, 'a short clip still opens MOVE_FEEL_MIN')
  ok(MOVE_HIT_PARAMS.every(p => p.side !== 'take' && p.key !== 'numMax') && MOVE_HIT_PARAMS.some(p => p.key === 'stopMs') && MOVE_HIT_PARAMS.some(p => p.key === 'flash'), 'per-move knobs = giving side, no numMax')
}

console.log(`hit-feel: ${n - fails}/${n} pass`)
if (fails) process.exit(1)
