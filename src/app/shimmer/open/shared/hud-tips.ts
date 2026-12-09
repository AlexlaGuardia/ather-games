'use client'
// ── HUD FIRST-VIEW TIPS (BETA M517, Alex 12-09, M510 walk 1 #12) ─────────────────────────────────────────────────────
// The right-side HUD chips a newborn sees (the clock, the place/year chip, Marks, Deeds, the held gun's chip) each get ONE
// short callout beside the chip, the first time it shows: one line of what it is, gone on a click or after TIP_MS, and never
// again for that keeper. Drawn by <GameHud> (shared/game-hud.tsx › HudTip); a page only tags its chips (`Status.tip`).
// ★ Saved per keeper (HUD_TIPS_KEY in KEEPER_KEY_SPECS), the same way as the first-time arrows (shared/first-arrow.ts).
// ★ One at a time, queued in chip order, a short gap between them; held (hidden, the clock frozen, nothing retired) while
//   the page says so: the opening (Veyra's lines, M432), the creator / birth ritual (M516), the Click-to-play card (M515), a
//   talk box, a narrator box, a panel, the tutorial director's own beat. A tip only retires once it was actually SEEN.
import { useSyncExternalStore } from 'react'
import { keeperKey } from '@/lib/keeper-local'

export const HUD_TIPS_KEY = 'open.hudTips.v1'

/** Every tip, in queue order. Words = PLACEHOLDERS (functional, from the code + canon: Year 1672, Marks = the coin), @lark owes them. */
export const HUD_TIPS = {
  clock: 'The time of day. Day turns to night and back.',
  where: 'Where you are, and the year: 1672.',
  marks: 'Marks: your money. Spend them at shop counters.',
  deeds: 'Deeds: the businesses you own.',
  gun: 'Your gun: rounds in the clip / a full clip.',
} as const
export type HudTipId = keyof typeof HUD_TIPS
export const HUD_TIP_ORDER = Object.keys(HUD_TIPS) as HudTipId[]
export const isTipId = (s: unknown): s is HudTipId => typeof s === 'string' && s in HUD_TIPS

/** How long a tip stays up (ms of it being visible), and the quiet gap before the next one (also after any hold). */
export const TIP_MS = 7000
export const TIP_GAP_MS = 1500

export interface TipsState { done: string[] }
export const NO_TIPS: TipsState = { done: [] }

// ── pure ──
export function parseTips(v: unknown): TipsState {
  const o = v as Partial<TipsState> | null
  return o && typeof o === 'object' && Array.isArray(o.done) ? { done: o.done.filter((s): s is string => typeof s === 'string') } : NO_TIPS
}
export function retire(s: TipsState, id: string): TipsState {
  return s.done.includes(id) ? s : { done: [...s.done, id] }
}
/** The next tip owed: the first in queue order whose chip is on screen now and that this keeper has not seen. */
export function nextTip(present: readonly string[], s: TipsState): HudTipId | null {
  return HUD_TIP_ORDER.find(id => present.includes(id) && !s.done.includes(id)) ?? null
}

/** The runner: which tip is up, how long it has been visible, how long the quiet gap still runs. */
export interface TipRun { id: HudTipId | null; shownMs: number; gapMs: number }
export const START_RUN: TipRun = { id: null, shownMs: 0, gapMs: TIP_GAP_MS }
/** One tick. `hold` = something else has the screen: the tip hides, its clock stops, the gap restarts.
 *  Returns the next run + the id to retire (it ran its full time), if any. */
export function step(run: TipRun, o: { present: readonly string[]; tips: TipsState; hold: boolean; dtMs: number }): { run: TipRun; retire: HudTipId | null } {
  // the shown tip was dismissed (clicked), or its chip left the screen: drop it, wait the gap
  if (run.id && (o.tips.done.includes(run.id) || !o.present.includes(run.id))) run = { id: null, shownMs: 0, gapMs: TIP_GAP_MS }
  if (o.hold) return { run: run.id ? run : { ...run, gapMs: TIP_GAP_MS }, retire: null }
  if (run.id) {
    const shownMs = run.shownMs + o.dtMs
    return shownMs >= TIP_MS ? { run: { id: null, shownMs: 0, gapMs: TIP_GAP_MS }, retire: run.id } : { run: { ...run, shownMs }, retire: null }
  }
  const gapMs = Math.max(0, run.gapMs - o.dtMs)
  if (gapMs > 0) return { run: { ...run, gapMs }, retire: null }
  const id = nextTip(o.present, o.tips)
  return { run: { id, shownMs: 0, gapMs: 0 }, retire: null }
}
/** Drawn only when a tip is up and nothing holds the screen. */
export const tipVisible = (run: TipRun, hold: boolean): HudTipId | null => (hold ? null : run.id)

// ── store (per keeper) ──
let cur: TipsState | null = null
let curKey: string | null = null
const subs = new Set<() => void>()
function get(): TipsState {
  if (typeof window === 'undefined') return NO_TIPS
  const k = keeperKey(HUD_TIPS_KEY)
  if (!cur || curKey !== k) {   // a keeper swap (or the account landing late) re-reads under the new key
    curKey = k
    try { cur = parseTips(JSON.parse(localStorage.getItem(k) ?? 'null')) } catch { cur = NO_TIPS }
  }
  return cur
}
function put(s: TipsState) {
  if (s === cur) return
  cur = s
  try { localStorage.setItem(keeperKey(HUD_TIPS_KEY), JSON.stringify(s)) } catch { /* private window: this page only */ }
  subs.forEach(f => f())
}
export const retireTip = (id: HudTipId) => put(retire(get(), id))
export const getTips = get
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useTips = () => useSyncExternalStore(subscribe, get, () => NO_TIPS)
