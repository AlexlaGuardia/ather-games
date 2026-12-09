// ── THE CARNIVAL'S WEEKLY ROTATION (BETA M384 s2, world / Jin, 12-09; behind ?carnival=1) ─────────────────────────────────────
// Alex 12-08: the carnival's ground is fine; the roving Fair retires (under the flag) and the carnival runs a WEEKLY ROTATION.
// Design: docs/looks/m384-2026-12-03/design.md › B2 (a week = 7 REAL days rolling Monday 00:00 UTC; 1 to 3 event plots live a
// week, the rest fenced "coming"; a hand-kept calendar FAIR_EVENTS overrides a week, else a fallback cycle, so a week is never
// empty). Canon: the troupe runs the weekly specials (Magii 9310c0c); a "fair week" is an out-of-world schedule (no in-world name).
// The rotation also picks THIS WEEK'S CLASH BRACKET at the centre's Clash tent (s1 opened bracket 1 only): every open bracket of
// the season's plan comes round in turn. The rides (wheel, carousel) are not rotated: both turn every week (design B2 rotates
// event plots only). The variants' play is s3+ (the tougher Dash first); in s2 a live plot is dressed and its board names it.
// PURE and deterministic from the UTC week number: every client agrees with no server call. Labels = plain placeholders (@lark).
import { TENT_PLAN, type Contest, type ClashLevel } from './network'
import { CLASH_OPEN } from './fair-clash-rules'

export const DAY_MS = 86_400_000, WEEK_MS = 7 * DAY_MS
/** 1970-01-01 was a Thursday: the first Monday 00:00 UTC is 4 days in. Week 0 starts there. */
export const WEEK_EPOCH = 4 * DAY_MS
export const weekOf = (ms: number) => Math.floor((ms - WEEK_EPOCH) / WEEK_MS)
export const weekStart = (w: number) => WEEK_EPOCH + w * WEEK_MS

/** the special events a plot can hold (design B2 (a): a tougher variant of a default contest). Labels: placeholders for @lark. */
export type FairVariant = 'dash-hard' | 'clash-gauntlet' | 'smash-hard'
export const FAIR_VARIANTS: readonly { id: FairVariant; contest: Contest; label: string; tint: string }[] = [
  { id: 'dash-hard', contest: 'dash', label: 'Dash · harder course', tint: '#b8874f' },
  { id: 'clash-gauntlet', contest: 'clash', label: 'Clash · gauntlet', tint: '#5f7a92' },
  { id: 'smash-hard', contest: 'smash', label: 'Smash · moving mark', tint: '#86699a' },
]
export const variantOf = (id: FairVariant) => FAIR_VARIANTS.find(v => v.id === id)!
/** the carnival's reserved plots (carnival.ts CARNIVAL_PLOTS reserved: true), in order */
export const EVENT_PLOTS = ['event-1', 'event-2', 'event-3'] as const
export type EventPlot = (typeof EVENT_PLOTS)[number]

/** THE CALENDAR (hand-kept): a week listed here runs exactly these plots; any other week falls back to the cycle. Empty for now. */
export interface FairEvent { week: number; plot: EventPlot; variant: FairVariant }
export const FAIR_EVENTS: readonly FairEvent[] = []

/** the Clash brackets of the season's plan (network.ts TENT_PLAN, the 5 Clash tents in order), each with its tent number (the
 *  number the Clash prize is paid once per season against) and level. Only OPEN tiers rotate (fair-clash-rules CLASH_OPEN). */
export function clashBrackets(open: Readonly<Record<ClashLevel, boolean>> = CLASH_OPEN) {
  return TENT_PLAN.filter(t => t.contest === 'clash').map((t, tent) => ({ tent, level: t.level! })).filter(b => open[b.level])
}

export interface FairWeek {
  week: number; start: number; end: number
  /** the centre's Clash tent this week */
  clash: { tent: number; level: ClashLevel }
  /** the live event plots, each with its variant */
  live: { plot: EventPlot; variant: FairVariant }[]
  /** the reserved plots fenced "coming" this week */
  coming: EventPlot[]
  /** the rides that turn this week (all of them: not rotated) */
  rides: readonly ('wheel' | 'carousel')[]
}
/** what the carnival runs in week `w` (the fallback cycle, unless the calendar lists the week):
 *  - live count cycles 1, 2, 3; the first live plot steps one plot a week; each live plot's variant steps one a cycle of 3 weeks,
 *    so every (plot, variant) pair comes round within 9 weeks and no two live plots share a variant in a week.
 *  - the Clash bracket steps one open bracket a week. */
export function fairWeek(w: number, calendar: readonly FairEvent[] = FAIR_EVENTS, open: Readonly<Record<ClashLevel, boolean>> = CLASH_OPEN): FairWeek {
  const m = (a: number, n: number) => ((a % n) + n) % n
  const listed = calendar.filter(e => e.week === w)
  let live: FairWeek['live']
  if (listed.length) live = EVENT_PLOTS.flatMap(p => { const e = listed.find(q => q.plot === p); return e ? [{ plot: p, variant: e.variant }] : [] })
  else {
    const n = 1 + m(w, 3), cyc = Math.floor(w / 3)
    live = Array.from({ length: n }, (_, i) => ({ plot: EVENT_PLOTS[m(w + i, 3)], variant: FAIR_VARIANTS[m(cyc + w + i, 3)].id }))
    live.sort((a, b) => EVENT_PLOTS.indexOf(a.plot) - EVENT_PLOTS.indexOf(b.plot))
  }
  const br = clashBrackets(open)
  const clash = br.length ? br[m(w, br.length)] : { tent: 0, level: 'easy' as ClashLevel }
  return { week: w, start: weekStart(w), end: weekStart(w + 1), clash, live, coming: EVENT_PLOTS.filter(p => !live.some(l => l.plot === p)), rides: ['wheel', 'carousel'] }
}
/** this week, by the client's clock (UTC) */
export const fairWeekNow = (now = Date.now()) => fairWeek(weekOf(now))

/** placeholder words (plain functional labels, @lark rewrites): the event board on a live plot, the board on a "coming" plot */
export const FAIR_WEEK_UI = {
  liveBoard: (label: string) => `This week: ${label} · opens soon`,
  comingBoard: (next: string | null) => next ? `Coming · next: ${next}` : 'Coming',
  pin: (label: string) => `This week · ${label}`,
} as const
/** the next week (within `ahead` weeks) this plot runs, for its "coming" board */
export function nextOnPlot(plot: EventPlot, w: number, ahead = 9): { week: number; variant: FairVariant } | null {
  for (let k = 1; k <= ahead; k++) { const l = fairWeek(w + k).live.find(q => q.plot === plot); if (l) return { week: w + k, variant: l.variant } }
  return null
}
