'use client'
// ── THE TUTORIAL DIRECTOR'S LIVE STATE (BETA M251 s2; the script = ather/tutorial-script.ts) ───────────────────────────────
// The Ather page works out the current beat each half-second (it knows the zone, the cutscene and where things stand) and puts
// the ONE guide to draw here. Every guide asks `tutGuide()` before it draws: while `on`, it draws only if it is the beat's kind;
// when the script is over (`on` false) every guide is back on its own rule, exactly as before M251.
// It also holds the journal to the First Steps line while the script runs (journal.ts › holdJournal), and keeps the record of
// which guides actually drew this frame, for the read-only probe `window.__tutBeat()` (scripts/m251-director-check.mts).
import { useSyncExternalStore } from 'react'
import { holdJournal } from './journal'
import { QUEST_T5_TITLE } from './spine-champion-lines'
import type { GuideKind } from '../ather/tutorial-script'
import type { Zone } from './journal'

export interface TutGuideNow {
  on: boolean
  beat: string | null
  n: number
  kind: GuideKind
  /** the beat is a talk / cutscene beat (camera not 'play'): Morel's node hints are held (docs/tutorial-script.md Part C `Mo`) */
  hold?: boolean
  /** the world spot of a 'bang' / 'trail' guide (the trail's head carries the '!') */
  spot: { zone: Zone; x: number; z: number } | null
}
export const TUT_OFF: TutGuideNow = { on: false, beat: null, n: 0, kind: 'none', spot: null }
let now: TutGuideNow = TUT_OFF
const subs = new Set<() => void>()
const same = (a: TutGuideNow, b: TutGuideNow) => a.on === b.on && a.beat === b.beat && a.kind === b.kind && !!a.hold === !!b.hold
  && (a.spot === b.spot || (!!a.spot && !!b.spot && a.spot.zone === b.spot.zone && Math.abs(a.spot.x - b.spot.x) < 0.3 && Math.abs(a.spot.z - b.spot.z) < 0.3))

export function setTutGuide(g: TutGuideNow) {
  if (same(now, g)) return
  now = g
  // M350: the '!' spot (bang / trail beat) is also the compass's one mark
  holdJournal(g.on ? { source: 'first-steps', ...(g.beat?.startsWith('spine:') && g.n === 5 ? { title: QUEST_T5_TITLE } : {}), trail: g.kind === 'trail' ? g.spot : null, mark: g.kind === 'bang' || g.kind === 'trail' ? g.spot : null } : null)
  subs.forEach(f => f())
}
export const tutGuide = () => now
/** May a guide of `kind` draw now? (script over = yes, its own rule decides) */
export const tutAllows = (kind: GuideKind) => !now.on || now.kind === kind
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useTutGuide = () => useSyncExternalStore(subscribe, tutGuide, () => TUT_OFF)

// ── the probe: which guides drew (each guide reports itself; a guide that stops drawing reports false) ──
export type DrawnGuide = 'bang' | 'trail' | 'arrow' | 'dial' | 'diamond' | 'compass' | 'pin'
const drawn = new Set<DrawnGuide>()
export function markDrawn(g: DrawnGuide, on: boolean) { if (on) drawn.add(g); else drawn.delete(g) }
if (typeof window !== 'undefined') (window as unknown as { __tutBeat?: unknown }).__tutBeat = () => ({ on: now.on, beat: now.beat, n: now.n, kind: now.kind, spot: now.spot, guides: [...drawn] })
