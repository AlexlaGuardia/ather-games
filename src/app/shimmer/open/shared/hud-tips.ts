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
  // ── BETA M540 (Alex 12-10): MOMENT tips. The old first-load paragraph of the plot page (gone with M515 s3's Hearth card),
  // split into its sentences and shown once each AT THE MOMENT it matters (momentsOf). Words = the already-shipped sentences
  // verbatim (two dropped clauses had gone false, see below); @lark polishes later.
  gate: "The gate ahead is the fold map: travel to the Wilds, your waymarks, or out through a city's door in Athernyx.",   // lark: M540 gate (at a gate whose E opens the fold map)
  ground: 'Gregory, at Moonwell Glade in the Wilds, sells the ground under the mist.',   // lark: M540 ground (near Gregory)
  hollows: 'In the Wilds the Hollows wander: R draws the Repeater, click to shoot, walk over grey matter to take it.',   // lark: M540 hollows (first step into the Wilds); old '(tap again to reload, hold R to put it away)' dropped: a tap now SWAPS guns (stance.ts tapR), E reloads
  prune: 'Hands free, click a tree to prune it.',   // lark: M540 prune (first tree in reach)
  home: 'H walks home.',   // lark: M540 home (in the Wilds; from 'F plants a waymark, H walks home, I opens your bag.'): 'F plants a waymark' dropped, F is the mana skin now
  bag: 'I opens your bag.',   // lark: M540 bag (the first thing that lands in the bag on the plot page)
} as const
export type HudTipId = keyof typeof HUD_TIPS
export const HUD_TIP_ORDER = Object.keys(HUD_TIPS) as HudTipId[]
export const isTipId = (s: unknown): s is HudTipId => typeof s === 'string' && s in HUD_TIPS

/** How long a tip stays up (ms of it being visible), and the quiet gap before the next one (also after any hold). */
export const TIP_MS = 7000
export const TIP_GAP_MS = 1500

/** M540: the MOMENT tips: no chip of their own; the page reports the moment (momentsOf), the tip sits at the top centre. Once
 *  shown a moment tip stays up its full time even if the moment passes (walking past a gate takes 2 s), and a long one stays up
 *  long enough to read (tipMs). */
export const MOMENT_TIPS: readonly HudTipId[] = ['gate', 'ground', 'hollows', 'prune', 'home', 'bag']
export const isMomentTip = (id: string): boolean => (MOMENT_TIPS as readonly string[]).includes(id)
/** ms a tip stays up: TIP_MS, or ~13 characters a second for a long moment line. */
export const tipMs = (id: HudTipId): number => Math.max(TIP_MS, Math.round(HUD_TIPS[id].length * 75))
/** The moments the plot page (ather/page.tsx) is at right now, as tip ids. Pure: the page passes what it already knows. */
export function momentsOf(o: { zone: 'plot' | 'glade' | 'wilds'; crucible: boolean; near: string | null; prompt: string | null; treePrompt: boolean; bagGrew: boolean }): HudTipId[] {
  const m: HudTipId[] = []
  if (o.near === 'gate' && !!o.prompt?.includes('fold map')) m.push('gate')   // not the tutorial's straight-out gate ('E · the gate')
  if (o.near === 'greg') m.push('ground')
  if (o.zone === 'wilds' && !o.crucible) m.push('hollows', 'home')   // H walks home only from the Wilds (KeyH handler)
  if (o.treePrompt) m.push('prune')
  if (o.bagGrew) m.push('bag')
  return m
}

/** `newborn` = this keeper is owed the tips at all (M517 s2, Alex 12-09: NEWBORNS ONLY). Decided ONCE per keeper, the first
 *  time the continent loads for them (settleTips), and saved: false for every keeper who was not met at the very start of
 *  the opening, so an existing keeper (Alex's live save) never sees a tip, even after a later spine reset. */
export interface TipsState { done: string[]; newborn: boolean }
/** No record / undecided: owed nothing. The safe default: a keeper is never shown a tip unless decided a newborn. */
export const NO_TIPS: TipsState = { done: [], newborn: false }

// ── pure ──
export function parseTips(v: unknown): TipsState {
  const o = v as Partial<TipsState> | null
  return o && typeof o === 'object' && Array.isArray(o.done) ? { done: o.done.filter((s): s is string => typeof s === 'string'), newborn: o.newborn === true } : NO_TIPS
}
export function retire(s: TipsState, id: string): TipsState {
  return s.done.includes(id) ? s : { ...s, done: [...s.done, id] }
}
/** M517 s2: a NEWBORN for the tips = on the spine at act 1 and has not yet heard Veyra (the M432 opening is still ahead of
 *  them), and not the owner's spine sandbox. Anyone past the opening, off the spine (the old flow) or unknown: not a newborn. */
export function isTipsNewborn(spine: { act: number; intro: boolean } | null, sandbox: boolean): boolean {
  return !sandbox && !!spine && spine.act === 1 && !spine.intro
}
/** The one-time decision. `stored` = the raw saved record (null = none yet). A record already saved is never changed (null
 *  returned); with none, a newborn starts owed every tip, anyone else is saved as having seen them all (the migration). */
export function settleTips(stored: string | null, newborn: boolean): TipsState | null {
  if (stored !== null) return null
  return newborn ? { done: [], newborn: true } : { done: [...HUD_TIP_ORDER], newborn: false }
}
/** The next tip owed: the first in queue order whose chip is on screen now and that this keeper has not seen. */
export function nextTip(present: readonly string[], s: TipsState): HudTipId | null {
  if (!s.newborn) return null   // M517 s2: newborns only
  return HUD_TIP_ORDER.find(id => present.includes(id) && !s.done.includes(id)) ?? null
}

/** The runner: which tip is up, how long it has been visible, how long the quiet gap still runs. */
export interface TipRun { id: HudTipId | null; shownMs: number; gapMs: number }
export const START_RUN: TipRun = { id: null, shownMs: 0, gapMs: TIP_GAP_MS }
/** One tick. `hold` = something else has the screen: the tip hides, its clock stops, the gap restarts.
 *  Returns the next run + the id to retire (it ran its full time), if any. */
export function step(run: TipRun, o: { present: readonly string[]; tips: TipsState; hold: boolean; dtMs: number }): { run: TipRun; retire: HudTipId | null } {
  // the shown tip was dismissed (clicked), or its chip left the screen: drop it, wait the gap
  if (run.id && (o.tips.done.includes(run.id) || (!o.present.includes(run.id) && !isMomentTip(run.id)))) run = { id: null, shownMs: 0, gapMs: TIP_GAP_MS }   // M540: a moment tip, once up, outlives its moment
  if (o.hold) return { run: run.id ? run : { ...run, gapMs: TIP_GAP_MS }, retire: null }
  if (run.id) {
    const shownMs = run.shownMs + o.dtMs
    return shownMs >= tipMs(run.id) ? { run: { id: null, shownMs: 0, gapMs: TIP_GAP_MS }, retire: run.id } : { run: { ...run, shownMs }, retire: null }
  }
  const gapMs = Math.max(0, run.gapMs - o.dtMs)
  if (gapMs > 0) return { run: { ...run, gapMs }, retire: null }
  const id = nextTip(o.present, o.tips)
  return { run: { id, shownMs: 0, gapMs: 0 }, retire: null }
}
/** Drawn only when a tip is up and nothing holds the screen. */
export const tipVisible = (run: TipRun, hold: boolean): HudTipId | null => (hold ? null : run.id)
/** Does the live tutorial guide (tut-guide.ts) hold the tips? (M517 s4, Alex 12-10: tips wait out the course-start guide.) A
 *  tutorial-director beat holds; of the spine's beats only act 1's course ones do ('course-start' = the trail to the start line,
 *  'course' = a timed run). The spine's trail is up for the WHOLE main quest on the continent, so holding on every spine beat
 *  meant a newborn never saw a tip (s3 prod: __hudTip.held the whole run under spine:course-start). */
export const guideHoldsTips = (g: { on: boolean; beat: string | null }): boolean =>
  g.on && (!g.beat?.startsWith('spine:') || g.beat === 'spine:course-start' || g.beat === 'spine:course')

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
export const retireTip = (id: HudTipId) => { const s = get(); if (s.newborn) put(retire(s, id)) }   // never writes an undecided record
/** M517 s2: decide this keeper's tips once (continent mount, right after spineEntry). Writes only when no record exists. */
export function settleTipsFor(newborn: boolean) {
  if (typeof window === 'undefined') return
  let stored: string | null = null
  try { stored = localStorage.getItem(keeperKey(HUD_TIPS_KEY)) } catch { return }
  const s = settleTips(stored, newborn)
  if (s) { get(); put(s) }
}
export const getTips = get
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useTips = () => useSyncExternalStore(subscribe, get, () => NO_TIPS)
