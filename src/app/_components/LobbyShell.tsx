'use client'
// M520 s1 (Alex 12-09): THE UNIVERSAL CHORD LOBBY's frame. The M411 landing lobby's full-screen overlay, lifted out so every queued
// event opens the SAME scaffold and only DRESSES it (lobby-dressing.ts): backdrop + glow, the × , an optional title band, the stage
// (the caller's <LandingStage/>), then the caller's controls under it. With LANDING_DRESSING the DOM is the landing lobby's as it was
// at a6adead8c (same classes, same order; no title band).
import type { ReactNode } from 'react'
import type { LobbyDressing } from './lobby-dressing'

export function LobbyShell({ dressing: d, onClose, link, stage, title, children, testid = 'lobby' }: {
  dressing: LobbyDressing; onClose: () => void
  /** non-visual children mounted first (the chord socket) */
  link?: ReactNode
  /** the stage (a <LandingStage/>) */
  stage: ReactNode
  /** the title band's art beside the title (the Crucible's pyramid), only drawn when the dressing has a title */
  title?: ReactNode
  children: ReactNode
  testid?: string
}) {
  return (
    <div data-testid={testid} data-dressing={d.id === 'landing' ? undefined : d.id} role="dialog" aria-modal="true" aria-label="Lobby"
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden ${d.backdrop} backdrop-blur-md`}>
      <div className={`absolute inset-0 ${d.glow}`} />
      <button type="button" data-testid="lobby-close" aria-label="Close lobby" onClick={onClose}
        className="absolute top-5 right-6 z-10 text-3xl leading-none text-text/50 transition hover:text-text">×</button>

      {link}
      {d.title && (
        <div data-testid="lobby-title" className="absolute top-6 left-8 z-10 flex items-center gap-4">
          {title}
          <span className="font-[family-name:var(--font-game)] text-2xl font-bold tracking-[0.22em] uppercase" style={{ color: '#f1e6d2' }}>{d.title}</span>
        </div>
      )}
      {/* M411 s2: × sits ABOVE the stage (z-10): the stage's box is later in the DOM and covered it, so the × never took a click */}
      {/* M411 fix: the chord on one stage (four places, the picked keeper in the spotlight), no cards */}
      <div className="absolute inset-x-0 top-0 bottom-[140px] [mask-image:linear-gradient(to_bottom,black_78%,transparent)]">
        {stage}
      </div>
      <div className="flex-1" />
      {children}
    </div>
  )
}
