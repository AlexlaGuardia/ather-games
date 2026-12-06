// SQUALL headless bots (M466 s2): read the difficulty curve off the real sim, no canvas.
// idle = START then never touch a key. lookahead = each frame tries 9 headings, predicts the mote
// and every bullet linearly 0.6 s ahead, and takes the safest (a decent but beatable player).
import { makeWorld, setHeading, tick, VW, VH, PLAYER_SPEED, type World } from './squall'

const DT = 1 / 60
const HEADINGS: [number, number][] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71]]

function lookahead(w: World): [number, number] {
  let best: [number, number] = [0, 0], bestCost = Infinity
  for (const [hx, hy] of HEADINGS) {
    let cost = 0
    for (let s = 1; s <= 12; s++) {
      const t = s * 0.05
      const px = Math.max(5, Math.min(VW - 5, w.x + hx * PLAYER_SPEED * t))
      const py = Math.max(5, Math.min(VH - 5, w.y + hy * PLAYER_SPEED * t))
      for (const b of w.bullets) {
        const d = Math.hypot(b.x + b.vx * t - px, b.y + b.vy * t - py)
        if (d < 34) cost += (34 - d) * (34 - d) * (1.6 - t)
      }
      if (s === 12) cost += Math.hypot(px - VW / 2, py - VH * 0.6) * 0.15 // drift home when it is calm
    }
    if (cost < bestCost) { bestCost = cost; best = [hx, hy] }
  }
  return best
}

/** One run to death (or `cap` s). Returns survival seconds. */
export function runBot(seed: number, bot: 'idle' | 'lookahead', cap = 300): number {
  const w = makeWorld(seed)
  w.state = 'playing' // START (the page flips this; no heading committed)
  for (let i = 0; i < cap * 60; i++) {
    if (bot === 'lookahead') { const [hx, hy] = lookahead(w); setHeading(w, hx, hy) }
    if (tick(w, DT).dead) break
  }
  return w.time
}

/** M466 s3 warp: a lookahead run that STARTS at `from` s (director live, ramp already there).
 *  Returns seconds survived after `from`. Reads the late curve without needing a bot that
 *  lives 115 s on its own (1000 seeds: only 37 get there). */
export function runBotFrom(seed: number, from: number, cap = 240): number {
  const w = makeWorld(seed)
  w.state = 'playing'
  w.time = from
  w.waves = 1 // past the opening comb
  w.nextPattern = from + 0.5
  for (let i = 0; i < cap * 60; i++) {
    const [hx, hy] = lookahead(w); setHeading(w, hx, hy)
    if (tick(w, DT).dead) break
  }
  return w.time - from
}

/** M466 s3 god mode: the lookahead bot never dies; each hit is counted, the bullet removed and
 *  the run goes on. Returns hits per minute in each [a, b) window: the difficulty curve itself. */
export function hitsPerMin(seed: number, windows: [number, number][]): number[] {
  const w = makeWorld(seed)
  w.state = 'playing'
  const end = Math.max(...windows.map((x) => x[1]))
  const hits = windows.map(() => 0)
  while (w.time < end) {
    const [hx, hy] = lookahead(w); setHeading(w, hx, hy)
    if (tick(w, DT).dead) {
      windows.forEach(([a, b], i) => { if (w.time >= a && w.time < b) hits[i]++ })
      w.state = 'playing'
      w.bullets = w.bullets.filter((b) => Math.hypot(b.x - w.x, b.y - w.y) > b.r + 5 + 4)
    }
  }
  return hits.map((h, i) => (h * 60) / (windows[i][1] - windows[i][0]))
}

export function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]
}
