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

// ── M416 s8: the score meter + combo heat ────────────────────────────────────
/** the meter's counter: 950 · 1.2k · 12k · 1.2M (rounds DOWN so it never shows a score not yet reached) */
export function abbrev(n: number): string {
  const v = Math.max(0, Math.floor(n))
  const cut = (x: number) => { const t = Math.floor(x * 10) / 10; return t >= 10 ? String(Math.floor(t)) : String(t).replace(/\.0$/, '') }
  if (v < 1000) return String(v)
  if (v < 1_000_000) return `${cut(v / 1000)}k`
  return `${cut(v / 1_000_000)}M`
}
/** meter fill, 0..100: score between `from` and `to` */
export const meterPct = (score: number, from: number, to: number): number =>
  to > from ? Math.max(0, Math.min(100, ((score - from) / (to - from)) * 100)) : 100

// Combo heat (replaces the s2/s3 Surge bar): every orb a match or cascade clears adds 1 heat (same rate the old
// Surge charge filled at, so the s7 bot curve holds). The meter glows more purple in HEAT_STEPS visible steps;
// full = the Surge fires on its own and special orbs rain in. No new match for HEAT_HOLD_MS and the heat fades.
export const HEAT_MAX = 48
export const HEAT_STEPS = 4
export const HEAT_HOLD_MS = 4000
export const HEAT_FADE_PER_S = 12 // one visible step a second once it starts fading
/** visible glow step 0..HEAT_STEPS */
export const heatStep = (h: number): number => Math.max(0, Math.min(HEAT_STEPS, Math.floor((h / HEAT_MAX) * HEAT_STEPS + 1e-9)))
/** heat after one tick: holds for HEAT_HOLD_MS after the last match, then fades */
export function decayHeat(h: number, sinceMatchMs: number, dtMs: number): number {
  if (sinceMatchMs < HEAT_HOLD_MS || h <= 0) return h
  return Math.max(0, h - (HEAT_FADE_PER_S * dtMs) / 1000)
}
/** heat gained from one resolve step (orbs cleared); full heat = the Surge */
export const heatGain = (step: { colorCounts: number[] }): number => step.colorCounts.reduce((a, c) => a + c, 0)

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

// ── run stats (M416 s5 #11): shown on the end screen ─────────────────────────
export type RunStats = { biggestCascade: number; specialsForged: number; puffsCleared: number }
export const emptyRunStats = (): RunStats => ({ biggestCascade: 0, specialsForged: 0, puffsCleared: 0 })
/** Fold one move's resolve into the run: cascade = links in this move's chain. */
export function addMove(s: RunStats, steps: { spawned: unknown[]; puffs: number }[]): RunStats {
  return {
    biggestCascade: Math.max(s.biggestCascade, steps.length),
    specialsForged: s.specialsForged + steps.reduce((a, st) => a + st.spawned.length, 0),
    puffsCleared: s.puffsCleared + steps.reduce((a, st) => a + st.puffs, 0),
  }
}
/** Points short of the best, or null when this run tied/beat it (or there is no best yet). */
export const fromBest = (score: number, best: number): number | null => (best > 0 && score < best ? best - score : null)

// ── desktop keys (M416 s5 #8) ────────────────────────────────────────────────
export type KeyAct = 'pause' | 'restart' | 'mute' | null
/** Map a keydown to a board action. Over: no pause. Modifier chords (Ctrl+R reload) are never ours.
 *  M416 s8: Space no longer fires the Surge (it fires itself when the meter's heat is full). */
export function keyAction(e: { code: string; key: string; repeat?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
  st: { paused: boolean; over: boolean }): KeyAct {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return null
  if (e.key === 'Escape') return st.over ? null : 'pause'
  if (e.code === 'KeyR') return 'restart'
  if (e.code === 'KeyM') return 'mute'
  return null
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
  // RETIRED M416 s8 (the Surge bar + button went; the meter's heat fires the Surge itself; its ready lines retired in lark 12-05a A1). Kept for @lark:
  // surgeCharging: (pct: number) => `Charging, ${pct}%`, // manana.surge.charging
  // surgeFirstReady: 'ATHER SURGE READY', // manana.surge.firstReady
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
  // M416 s5 polish: ALL NEW placeholders (@lark): pause menu, key hint, end-screen stats + nudge.
  pauseTitle: 'Paused', // manana.pause.title (NEW)
  pauseResume: 'Resume', // manana.pause.resume (NEW)
  pauseRestart: 'Restart', // manana.pause.restart (NEW)
  pauseHome: 'Home', // manana.pause.home (NEW)
  keysHint: 'Esc pause · R restart · M mute', // manana.keys.hint (lark 12-05a A1 MAIN, signed 12-05)
  statCascade: 'Biggest cascade', // manana.end.cascade (NEW)
  statSpecials: 'Specials forged', // manana.end.specials (NEW)
  statPuffs: 'Puffs cleared', // manana.end.puffs (NEW)
  fromBest: (n: number) => `${n.toLocaleString()} from your best`, // manana.end.fromBest (NEW)
  // M416 s8 score meter + stars: ALL NEW placeholders (@lark)
  meterName: 'Score', // manana.meter.name (NEW)
  meterNextMoves: (n: number) => `+${n} moves`, // manana.meter.endlessEnd (NEW): the Endless meter's end mark
  // UNUSED since M430 (the score no longer gates a clear; it is the ★2 condition, words in quests.ts starLabels);
  // kept because lines-12-04de.test pins lark's lines. @lark: retire or reuse.
  scoreNeeded: (n: number) => `Score needed ${n.toLocaleString()}`, // manana.goal.scoreNeeded
  scoreShort: (n: number) => `${n.toLocaleString()} short of the score needed`, // manana.end.scoreShort
  starsEarned: (n: number) => (n === 1 ? '1 star' : `${n} stars`), // manana.clear.stars (NEW, aria + end line)
} as const
