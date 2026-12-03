'use client'
// M401 s3: the Magi tutorial's coach layer (phone table). A dim veil with a lit cut-out on the step's target, one plain
// hint bubble, a Skip pill on every step, and the end card. Taps outside the target (and outside the coach itself) are
// swallowed in the capture phase, so a wrong tap does nothing at all (never punished, never a move).
// Words: lib/tutorial.ts TUTORIAL_HINTS + TUTORIAL_COPY (signed 12-03, lark batch 12-03e, pinned by tutorial.test.ts).

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { TUTORIAL_COPY, TUTORIAL_DESKTOP_MIN, tutorialHint, type TutorialStep } from './lib/tutorial'

type Rect = { left: number; top: number; right: number; bottom: number }

/** The box a target covers on screen. A hand stack's wrapper has no size of its own (its cards are absolute), so a
 *  flat box is replaced by the union of what it holds. */
function boxOf(el: Element, depth = 0): Rect | null {
  const b = el.getBoundingClientRect()
  if (b.width >= 2 && b.height >= 2) return { left: b.left, top: b.top, right: b.right, bottom: b.bottom }
  if (depth > 3) return null
  let r: Rect | null = null
  for (const c of Array.from(el.children)) r = join(r, boxOf(c, depth + 1))
  return r
}
const join = (a: Rect | null, b: Rect | null): Rect | null => !a ? b : !b ? a
  : { left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) }

function unionRect(selectors: readonly string[]): Rect | null {
  let r: Rect | null = null
  for (const sel of selectors) document.querySelectorAll(sel).forEach(el => { r = join(r, boxOf(el)) })
  return r
}

const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b || (!!a && !!b && Math.abs(a.left - b.left) < 1 && Math.abs(a.top - b.top) < 1 && Math.abs(a.right - b.right) < 1 && Math.abs(a.bottom - b.bottom) < 1)

export function TutorialCoach({ step, onTargetTap, onNext, onDone, onSkip }: {
  /** the current step; null = between steps (nothing lit, every table tap swallowed) */
  step: TutorialStep | null
  /** an allowed tap landed on the step's target (the page turns it into the step's action where the table cannot) */
  onTargetTap: () => void
  onNext: () => void
  onDone: () => void
  onSkip: () => void
}) {
  const [rect, setRect] = useState<Rect | null>(null)
  // the desktop board (>= 768 px) shows a step's signed desktop line where it has one (hint.1.desktop)
  const [desktop, setDesktop] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${TUTORIAL_DESKTOP_MIN}px)`)
    const on = () => setDesktop(mq.matches)
    on(); mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const stepRef = useRef(step)
  stepRef.current = step
  const tapRef = useRef(onTargetTap)
  tapRef.current = onTargetTap

  // follow the target (cards fly, fans spread, the tally slides in): a light poll, not a layout observer per element
  useEffect(() => {
    let raf = 0, last = 0, lastId: string | null = null
    let cur: Rect | null = null
    const tick = (t: number) => {
      const s = stepRef.current
      if (t - last > 120 || (s?.id ?? null) !== lastId) {   // a new step re-aims at once (no stale ring for a beat)
        last = t
        lastId = s?.id ?? null
        const r = s ? unionRect(s.targets) : null
        if (!sameRect(r, cur)) { cur = r; setRect(r) }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  // input gating: only the lit target and the coach's own buttons take a tap
  useEffect(() => {
    const gate = (e: Event) => {
      const el = e.target as Element | null
      if (!el || !(el instanceof Element)) return
      if (el.closest('[data-magi-coach]')) return
      const s = stepRef.current
      if (s && s.expect.type !== 'next' && s.expect.type !== 'finish' && s.targets.some(sel => el.closest(sel))) {
        if (e.type === 'click') tapRef.current()
        return
      }
      e.stopPropagation()
      e.preventDefault()
    }
    document.addEventListener('click', gate, true)
    return () => document.removeEventListener('click', gate, true)
  }, [])

  const PAD = 6
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const bubbleAbove = !!rect && rect.top > vh * 0.45
  const bubblePos = rect
    ? (bubbleAbove ? { bottom: Math.round(vh - rect.top + PAD + 10) } : { top: Math.round(rect.bottom + PAD + 10) })
    : { top: Math.round(vh * 0.4) }

  // portalled to <body>: the page's wrappers may transform, which would make `fixed` relative to them
  if (typeof document === 'undefined') return null
  return createPortal(
    <>
      {rect ? (
        <div data-testid="magi-coach-ring" className="fixed pointer-events-none z-[60] rounded-xl border-2 border-gold/80 transition-all duration-150"
          style={{
            left: rect.left - PAD, top: rect.top - PAD, width: rect.right - rect.left + 2 * PAD, height: rect.bottom - rect.top + 2 * PAD,
            boxShadow: '0 0 0 200vmax rgba(0,0,0,0.5), 0 0 18px rgba(212,168,67,0.45)',
          }} />
      ) : (
        <div className="fixed inset-0 pointer-events-none z-[60] bg-black/40" />
      )}

      <div data-magi-coach className="fixed z-[61]" style={{ right: 60, top: 14 }}>
        <button data-testid="magi-coach-skip" onClick={onSkip}
          className="px-3 py-1.5 rounded-full bg-black/70 border border-white/20 text-text-dim font-display text-[12px]">
          {TUTORIAL_COPY['offer.skip']}
        </button>
      </div>

      {step && rect && (
        <div data-magi-coach data-testid="magi-coach-hint" data-step={step.id}
          className="fixed z-[61] left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[340px] rounded-xl bg-[#13111d]/95 border border-gold/40 px-4 py-3 shadow-lg shadow-black/50"
          style={bubblePos}>
          <p className="text-[13px] leading-snug text-text font-display">{tutorialHint(step.hint, desktop)}</p>
          {step.expect.type === 'next' && (
            <button data-testid="magi-coach-next" onClick={onNext}
              className="mt-2 px-4 py-1.5 rounded-lg bg-gold text-black font-display font-semibold text-[13px]">
              {TUTORIAL_COPY['hint.next']}
            </button>
          )}
          {step.expect.type === 'finish' && (
            <button data-testid="magi-coach-done" onClick={onDone}
              className="mt-2 px-4 py-1.5 rounded-lg bg-gold text-black font-display font-semibold text-[13px]">
              {TUTORIAL_COPY['hint.done']}
            </button>
          )}
        </div>
      )}
    </>,
    document.body,
  )
}

/** After step 8: one card, back to the lobby with Free picked. */
export function TutorialEndCard({ onPlay }: { onPlay: () => void }) {
  return (
    <div data-magi-coach data-testid="magi-tut-end" className="fixed inset-0 z-[62] bg-black/70 flex items-center justify-center px-6">
      <div className="max-w-sm w-full rounded-xl bg-[#13111d] border border-gold/40 p-6 text-center">
        <p className="font-display text-xl font-bold text-text mb-2">{TUTORIAL_COPY['end.title']}</p>
        <p className="text-[13px] text-text-dim mb-5">{TUTORIAL_COPY['end.body']}</p>
        <button data-testid="magi-tut-end-play" onClick={onPlay}
          className="w-full py-3 rounded-lg bg-gold text-black font-display font-semibold">
          {TUTORIAL_COPY['end.button']}
        </button>
      </div>
    </div>
  )
}

/** The first-visit offer, over the lobby. */
export function TutorialOfferCard({ onLearn, onSkip }: { onLearn: () => void; onSkip: () => void }) {
  return (
    <div data-testid="magi-tut-offer" className="fixed inset-0 z-[62] bg-black/70 flex items-center justify-center px-6">
      <div className="max-w-sm w-full rounded-xl bg-[#13111d] border border-gold/40 p-6 text-center">
        <p className="font-display text-xl font-bold text-text mb-2">{TUTORIAL_COPY['offer.title']}</p>
        <p className="text-[13px] text-text-dim mb-5">{TUTORIAL_COPY['offer.body']}</p>
        <div className="flex gap-2">
          <button data-testid="magi-tut-offer-skip" onClick={onSkip}
            className="flex-1 py-3 rounded-lg border border-white/15 text-text-dim font-display">
            {TUTORIAL_COPY['offer.skip']}
          </button>
          <button data-testid="magi-tut-offer-learn" onClick={onLearn}
            className="flex-1 py-3 rounded-lg bg-gold text-black font-display font-semibold">
            {TUTORIAL_COPY['offer.learn']}
          </button>
        </div>
      </div>
    </div>
  )
}
