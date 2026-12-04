// MANA'NANA feel pass (M416 s2): Endless run length, the idle hint solver, the
// score-popup size, and every new visible label in ONE place (plain placeholders;
// lark writes the final words, Magii #22627). Pure: no DOM, no React.

import { W, H, idx, xy, isSpecial, isPuff, isCollared, swapMakesMatch, type Cell } from './match3'

// ── Endless run length ───────────────────────────────────────────────────────
// Was 20 moves + targets 1200 / 3050 / 5600 (quadratic): a decent run ended at
// 17% of the first bar. Now 25 moves and a gentler curve so a decent run
// (~100 points a move) earns 3-5 refills. Alex tunes the numbers on the look.
export const START_MOVES = 25
export const MOVES_PER_MILESTONE = 4
export const milestoneTarget = (n: number) => Math.round(800 + n * 900 + n * n * 100)

/** Play a run at a flat points-per-move rate; returns the refills earned + moves played. */
export function simulateRun(pointsPerMove: number, cap = 500): { refills: number; moves: number; score: number } {
  let avail = START_MOVES, used = 0, score = 0, refills = 0
  while (used < avail && used < cap) {
    used++
    score += pointsPerMove
    while (score >= milestoneTarget(refills)) { refills++; avail += MOVES_PER_MILESTONE }
  }
  return { refills, moves: used, score }
}

// ── idle hint ────────────────────────────────────────────────────────────────
export const HINT_IDLE_MS = 5000

const swappable = (c: Cell | undefined) => !!c && !isPuff(c) && !isCollared(c)

/** One valid swap [a, b] (a plain match first, else a special to fire), or null. Same rules as anyMove. */
export function findMove(b: Cell[]): [number, number] | null {
  let special: [number, number] | null = null
  for (let i = 0; i < W * H; i++) {
    const { x, y } = xy(i)
    const nbrs: number[] = []
    if (x < W - 1) nbrs.push(idx(x + 1, y))
    if (y < H - 1) nbrs.push(idx(x, y + 1))
    for (const j of nbrs) {
      if (!swappable(b[i]) || !swappable(b[j])) continue
      if (swapMakesMatch(b, i, j)) return [i, j]
      if (!special && (isSpecial(b[i]) || isSpecial(b[j]))) special = [i, j]
    }
  }
  return special
}

/** Hints are off in Daily (keep the shared board pure). */
export const hintsOn = (mode: 'endless' | 'daily' | 'quests') => mode !== 'daily'

// ── score popup ──────────────────────────────────────────────────────────────
/** Font size (px) of the floating "+N" at the match centre: grows with heat and with the gain. */
export function popupSize(gained: number, mult: number): number {
  const base = 18 + Math.min(8, Math.log10(Math.max(1, gained)) * 3)
  return Math.round(Math.min(40, base + (Math.max(1, mult) - 1) * 12))
}

// ── labels: ONE place. lark batch 12-04c MAIN (UNSIGNED, CANON/game/shimmer-lines-batch-
// 2026-12-04c.md Part A); Alex's sign-off (or an ALT) is a swap of these lines only.
export const LABELS = {
  bonusBar: (n: number, at: number) => `+${n} moves at ${at.toLocaleString()}`, // manana.endless.bar
  bonusCallout: (n: number) => `+${n} MOVES`, // manana.endless.callout
  barName: 'Extra Moves', // manana.bar.name
  homeEndless: 'chase a high score, earn more moves as you climb', // manana.home.endless
  heat: (m: number) => `HEAT ×${m.toFixed(1)}`,
  surgeName: 'Ather Surge', // manana.surge.name
  surgeCharging: (pct: number) => `Charging, ${pct}%`, // manana.surge.charging
  surgeReady: 'Ready. Press Space or click.', // manana.surge.ready
  surgeFirstReady: 'ATHER SURGE READY', // manana.surge.firstReady
  surgeCallout: 'ATHER SURGE!',
  storyBest: 'LV BEST',
  // M416 s3 desktop (>= 1024 wide). legend items reuse the phone footer's words; legendTitle is NEW (placeholder, @lark).
  specialsLine: 'drag to a neighbour · 4→Surge · 5→Prism · 7→Star · swap two specials to combo', // phone footer (pre-s3 words)
  legendTitle: 'Specials', // manana.legend.title (NEW, placeholder)
  legend: [
    { icon: 'drag', text: 'drag to a neighbour' },
    { icon: 'surge', text: '4 → Surge' },
    { icon: 'prism', text: '5 → Prism' },
    { icon: 'star', text: '7 → Star' },
    { icon: 'combo', text: 'swap two specials to combo' },
  ],
  // story trail footer: lark 12-04c manana.trail.footer MAIN on desktop; the phone keeps its tap line.
  trailFooterDesk: 'click your glowing pitstop to play', // manana.trail.footer
  trailFooterPhone: 'tap your glowing pitstop to play',
} as const
