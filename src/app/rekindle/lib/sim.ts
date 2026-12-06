// REKINDLE — play sim (M464). A bot that restores the authored solution, making a
// wrong turn with probability `slip`, then has to undo it. Used to check that
// counter-clockwise turns did not make the charge budget soft: the clear rate of a
// slipping player with ccw at the re-derived charge should match a clockwise-only
// player at the old charge.

import { cloneLevel, restoreTaps, restoreTapsDir, turn, type Level, type Turn } from './puzzle'

export interface SimOpts {
  ccw: boolean // may the bot turn counter-clockwise?
  slip: number // chance a tap goes to a random wire / random direction
  charge: number // budget the clear is judged against
}

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** taps the bot spends restoring the board (capped at 4x the board's cell count) */
export function botTaps(level: Level, ccw: boolean, slip: number, seed: number): number {
  const lv = cloneLevel(level)
  const wires = lv.grid.flat().filter((c) => !c.fixed)
  const rnd = rng(seed)
  const cap = wires.length * 16
  let taps = 0
  for (;;) {
    const wrong = wires.filter((c) => restoreTaps(c) > 0)
    if (!wrong.length || taps >= cap) return taps
    taps++
    if (rnd() < slip) {
      const c = wires[Math.floor(rnd() * wires.length)]
      turn(c, ccw && rnd() < 0.5 ? -1 : 1)
      continue
    }
    const c = wrong[Math.floor(rnd() * wrong.length)]
    const dir: Turn = ccw && restoreTapsDir(c, -1) < restoreTapsDir(c, 1) ? -1 : 1
    turn(c, dir)
  }
}

/** share of runs (n seeds) that clear within `charge` */
export function clearRate(level: Level, o: SimOpts, n = 200): number {
  let ok = 0
  for (let i = 0; i < n; i++) if (botTaps(level, o.ccw, o.slip, (i + 1) * 7919) <= o.charge) ok++
  return ok / n
}
