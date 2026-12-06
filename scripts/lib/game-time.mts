// M487 (hub 12-06): CHECKS COUNT GAME TIME. On the EliteDesk (1-3 fps under llvmpipe) a wait or walk timed by the WALL clock
// gives the game a tenth of the time it gives it on a fast box: the frame loops cap a frame at 0.1 s of game time, so 9 s of wall
// clock is ~1 s of walk (M448 s6 "stops 2-3 m short", the M459 N leg, m448-nyx's 150 s Passage cap). A wait that GATES AN ASSERT
// counts game time here; a pure UI-settle sleep may stay a sleep.
//
// The clock: a READ-ONLY page probe (installGameClock) that runs its own requestAnimationFrame loop beside the game's (r3f draws on
// the same rAF) and adds min(frame dt, 0.1 s) per frame = the game time the walker / timers see. Nothing in the game reads it.
// A navigation restarts the page clock; the readers here count it on across the restart (deltas, never the absolute).
//
// Every deadline is the LONGER of the two clocks (game AND real both past it), so on a fast box a wait is what it was, and on a
// slow one it is longer, never shorter: converting a check can never loosen it. capRealS ends it anyway (a hung page, a hidden tab:
// no rAF, no game time) so a wait always ends.
import type { Page } from 'puppeteer-core'

export const FRAME_CAP_S = 0.1   // the game's own per-frame cap (walker, keeper-doll, fp-gun: Math.min(dt, 0.1))

/** One frame of the page clock, pure (the unit test drives it): a raw dt in ms -> game seconds added. A stall/NaN/negative adds 0. */
export function frameGameS(rawMs: number, cap = FRAME_CAP_S): number {
  if (!Number.isFinite(rawMs) || rawMs <= 0) return 0
  return Math.min(rawMs / 1000, cap)
}

/** The page side, as SOURCE TEXT (not a function): tsx compiles with keepNames, so a serialised function's inner named arrows
 *  call esbuild's __name(), which the page does not have (ReferenceError: no clock, every wait would run to its real cap).
 *  Idempotent: a second install keeps the running clock. */
export const PAGE_GAME_CLOCK = `(function (cap) {
  var w = window; if (w.__gameClock) return
  var c = { t: 0, frames: 0 }, prev = 0
  w.__gameClock = function () { return { t: c.t, frames: c.frames } }
  function tick(now) {
    if (prev) { var d = now - prev; if (isFinite(d) && d > 0) c.t += Math.min(d / 1000, cap) }
    prev = now; c.frames++; requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})(${FRAME_CAP_S})`

/** What the waits below need: game-clock reads, a real clock and a sleep. Real: pageClock(p). The unit test: a fake. */
export interface Clock {
  game(): Promise<{ t: number; frames: number } | null>   // null = no probe readable (mid-navigation): that poll counts real time
  realMs(): number
  sleep(ms: number): Promise<void>
}

/** Install the probe on this page and every page it navigates to; returns the Clock the waits read. */
export async function installGameClock(p: Page): Promise<Clock> {
  await p.evaluateOnNewDocument(PAGE_GAME_CLOCK)
  await p.evaluate(PAGE_GAME_CLOCK).catch(() => {})
  return pageClock(p)
}
export function pageClock(p: Page): Clock {
  return {
    game: () => p.evaluate(() => (window as any).__gameClock?.() ?? null).catch(() => null) as Promise<{ t: number; frames: number } | null>,
    realMs: () => Date.now(),
    sleep: (ms: number) => new Promise(r => setTimeout(r, ms)),
  }
}

/** Game seconds elapsed since it was made, counted across a page clock restart (a navigation). */
export function gameStopwatch(c: Clock) {
  let last: number | null = null, acc = 0, r0 = c.realMs(), rLast = r0, started = false
  const read = async () => {
    const g = await c.game(), r = c.realMs()
    if (g && Number.isFinite(g.t)) {
      if (!started) started = true
      else if (last !== null) acc += g.t >= last ? g.t - last : g.t   // a restart: the new page's whole count is new time
      last = g.t
    }
    // no probe readable (mid-navigation, or a page the probe never reached): that stretch counts REAL time, as the old wall-clock
    // check did, so a missing probe degrades to the old behaviour instead of every wait running to its real cap
    else acc += (r - rLast) / 1000
    rLast = r
    return { gameS: acc, realS: (rLast - r0) / 1000 }
  }
  return { read, start: read }
}

export interface WaitOpts { gameS: number; minRealS?: number; capRealS?: number; pollMs?: number }
const capOf = (o: WaitOpts) => o.capRealS ?? Math.max(60, o.gameS * 15)

/** Wait n seconds of GAME time (and at least minRealS, default n, of real time: never shorter than the old sleep(n)). */
export async function waitGameSeconds(c: Clock, n: number, o: Partial<WaitOpts> = {}) {
  const sw = gameStopwatch(c); await sw.start()
  const minReal = o.minRealS ?? n, cap = o.capRealS ?? Math.max(60, n * 15), step = o.pollMs ?? 250
  for (;;) {
    const e = await sw.read()
    if ((e.gameS >= n && e.realS >= minReal) || e.realS >= cap) return { ...e, ok: e.gameS >= n }
    await c.sleep(step)
  }
}

/** Poll pred until true; give up when BOTH gameS of game time and minRealS (default gameS) of real time have passed, or at capRealS. */
export async function waitFor(c: Clock, pred: () => Promise<boolean> | boolean, o: WaitOpts) {
  const sw = gameStopwatch(c); await sw.start()
  const minReal = o.minRealS ?? o.gameS, cap = capOf(o), step = o.pollMs ?? 500
  for (;;) {
    let hit = false
    try { hit = !!(await pred()) } catch { hit = false }
    const e = await sw.read()
    if (hit) return { ok: true, ...e }
    if ((e.gameS >= o.gameS && e.realS >= minReal) || e.realS >= cap) return { ok: false, ...e }
    await c.sleep(step)
  }
}

export interface WalkOpts {
  dist: () => Promise<number>        // how far from the target now (anything that falls as the walk goes on)
  done: () => Promise<boolean>       // arrived (in reach, inside, ...)
  stallGameS?: number                // no progress for this much GAME time = stuck (default 15)
  minRealStallS?: number             // ... and at least this much real time (default stallGameS)
  capRealS?: number                  // the absolute end, wall clock (default 600)
  minGain?: number                   // what counts as progress (default 0.05)
  pollMs?: number
}
/** Walk (the caller holds the key) until done, or until the walker STALLS: no gain of minGain for stallGameS of game time. */
export async function walkUntilNoProgress(c: Clock, o: WalkOpts) {
  const stall = o.stallGameS ?? 15, minRealStall = o.minRealStallS ?? stall, cap = o.capRealS ?? 600, gain = o.minGain ?? 0.05, step = o.pollMs ?? 500
  const sw = gameStopwatch(c); await sw.start()
  let best = Infinity, bestGame = 0, bestReal = 0
  for (;;) {
    const d = await o.dist().catch(() => Infinity)
    const arrived = await o.done().catch(() => false)
    const e = await sw.read()
    if (arrived) return { ok: true, why: 'done' as const, best: Math.min(best, d), ...e }
    if (d < best - gain) { best = d; bestGame = e.gameS; bestReal = e.realS }
    else if (e.gameS - bestGame >= stall && e.realS - bestReal >= minRealStall) return { ok: false, why: 'stall' as const, best, ...e }
    if (e.realS >= cap) return { ok: false, why: 'cap' as const, best, ...e }
    await c.sleep(step)
  }
}
