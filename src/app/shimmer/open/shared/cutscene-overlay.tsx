'use client'
// ── CUTSCENE OVERLAY (BETA M251 s3a) ───────────────────────────────────────────────────────────────────────────────────────────
// The HUD half of a cutscene (cutscene.ts holds the rules). <GameHud cutscene={...}> draws it; a page passes DATA only: its
// panels (id -> how to draw that panel's props), the button words, and the hook's view / next / skip.
//   - over everything (the world, the HUD, the phone's thumbs): a full-screen panel when the step has one, else see-through
//   - the line in the game's own talk box (npc-talk.tsx TalkBox) and its answer button (TalkChoices), no new look; a TIMED
//     line (cutscene.ts `ms`) has no answer button, it moves on by itself
//   - SKIP top-right; Esc (and pad B, which the pad bridge turns into Esc while a menu holds the pad) skips too
//   - while it is up, no key press / click / wheel reaches the game's own listeners (the walker, the hotbar, E): only the
//     overlay's buttons and TalkChoices hear them. Key RELEASES pass, so a key held into the cutscene is let go of cleanly.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createCutsceneRunner, createResumeGuard, type CameraPose, type Cutscene, type CutsceneView } from './cutscene'
import { TalkBox, TalkChoices, type TalkNode } from './npc-talk'

export interface CutsceneHudProps {
  view: CutsceneView | null
  /** panel id -> its drawing (the page's own components, e.g. Greg's map) */
  panels: Readonly<Record<string, (props: Readonly<Record<string, unknown>>) => ReactNode>>
  next: () => void
  skip: () => void
  /** the button words: past a line, past the last line, and skip */
  words: { more: string; done: string; skip: string }
  phone: boolean
}

/** The page's handle on its cutscenes. `hold(true)` must freeze the keeper (walker, camera, hotbar, pad); `camera(pose)` eases
 *  the camera (null = back as it was). Returns the props GameHud draws (null while none runs) and `start`. */
export function useCutscene(o: { hold: (on: boolean) => void; camera?: (pose: CameraPose | null) => void }) {
  const [view, setView] = useState<CutsceneView | null>(null)
  const opts = useRef(o); opts.current = o
  const guard = useMemo(() => createResumeGuard(() => Date.now()), [])
  const runner = useMemo(() => createCutsceneRunner({
    hold: on => {
      if (on && typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock?.()   // the mouse is the overlay's now
      if (!on) guard.ended()
      opts.current.hold(on)
    },
    camera: p => opts.current.camera?.(p),
    show: setView,
    setTimer: (f, ms) => window.setTimeout(f, ms),
    clearTimer: h => window.clearTimeout(h as number),
  }), [])
  useEffect(() => () => { if (runner.active()) runner.skip() }, [runner])   // a page leaving mid-cutscene never strands the keeper
  // M251 tidy: a late Esc (the map ran out a beat before the keeper's skip) is swallowed here, so the talk it resumes stays open
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (guard.swallow(e.code)) { e.preventDefault(); e.stopImmediatePropagation() } }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [guard])
  return { view, start: (c: Cutscene) => runner.start(c), next: runner.next, skip: runner.skip, active: () => runner.active() }
}

export function CutsceneOverlay({ view, panels, next, skip, words, phone }: CutsceneHudProps) {
  const root = useRef<HTMLDivElement>(null)
  const skipRef = useRef(skip); skipRef.current = skip
  useEffect(() => {
    if (!view) return
    const inside = (e: Event) => !!root.current && e.target instanceof Node && root.current.contains(e.target)
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); skipRef.current(); return }
      e.stopPropagation()   // the window's own (bubble) listeners never hear it; TalkChoices (capture, on window) still does
    }
    const block = (e: Event) => { if (!inside(e)) { e.stopPropagation(); if (e.cancelable && e.type !== 'wheel') e.preventDefault() } }
    // a press ON the overlay reaches its buttons, then stops at the overlay: the window's own listeners (the hotbar's mousedown,
    // the gun) never hear it. (Click is left alone: React hears it at its root, above this element.)
    const el = root.current, stop = (e: Event) => e.stopPropagation()
    const PRESS = ['mousedown', 'pointerdown', 'wheel', 'contextmenu'] as const
    window.addEventListener('keydown', key, true)
    for (const t of PRESS) { window.addEventListener(t, block, { capture: true, passive: false }); el?.addEventListener(t, stop) }
    return () => {
      window.removeEventListener('keydown', key, true)
      for (const t of PRESS) { window.removeEventListener(t, block, true); el?.removeEventListener(t, stop) }
    }
  }, [!!view])   // eslint-disable-line react-hooks/exhaustive-deps
  const line = view?.line ?? null
  const node = useMemo<TalkNode | null>(() => (line && line.ms === undefined ? { line: line.text, options: [{ label: view!.last ? words.done : words.more, pick: next }] } : null),
    [line, view?.last, words.done, words.more, next])   // eslint-disable-line react-hooks/exhaustive-deps
  if (!view) return null
  const draw = view.panel ? panels[view.panel.id] : undefined
  return (
    <div ref={root} data-cutscene={view.id} data-cutscene-timed={line?.ms !== undefined ? '1' : undefined} data-cutscene-at={view.at} data-cutscene-panel={view.panel?.id ?? ''}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, pointerEvents: 'auto', background: view.panel ? 'rgba(10,11,14,.94)' : 'transparent' }}>
      {view.panel && draw && (
        <div data-cutscene-panel-view style={{ position: 'absolute', left: 0, right: 0, top: phone ? 56 : 48, bottom: phone ? 300 : 230,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 16px' }}>
          {draw(view.panel.props)}
        </div>
      )}
      {line && (
        <div data-cutscene-line={line.key} style={{ position: 'absolute', left: 0, right: 0, bottom: phone ? 230 : 160, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ transform: 'translateY(50%)' }}><TalkBox name={line.speaker} line={line.text} scene={line.scene} /></div>
        </div>
      )}
      {node && <TalkChoices node={node} phone={phone} />}
      <button type="button" data-cutscene-skip onClick={skip}
        style={{ position: 'absolute', top: 'max(12px, env(safe-area-inset-top))', right: 'max(16px, env(safe-area-inset-right))', border: 0, borderRadius: 10,
          padding: phone ? '10px 16px' : '7px 14px', cursor: 'pointer', font: '700 11px system-ui', letterSpacing: '0.16em', textTransform: 'uppercase',
          color: '#f3e3c3', background: 'rgba(20,22,26,.78)', boxShadow: '0 0 0 1.5px rgba(243,227,195,.35)' }}>
        {words.skip}{!phone && <span style={{ opacity: 0.6, marginLeft: 8 }}>ESC</span>}
      </button>
    </div>
  )
}
