// Mana'nana UI icons (M416 s5 #12c): inline SVG instead of OS emoji, so they render the same on a
// machine with no emoji font (the EliteDesk drew the speaker as an empty box). Same 24x24 grid and
// filled-silhouette style as runes.tsx; colour follows currentColor.

import type { ReactNode } from 'react'

type P = { size?: number; className?: string }
const svg = (size: number, className: string | undefined, children: ReactNode, label?: string) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" className={className}
    style={{ display: 'inline-block', verticalAlign: 'middle' }} aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label}>
    {children}
  </svg>
)

/** speaker; muted = a cross beside it, on = two sound arcs */
export function SpeakerIcon({ muted, size = 18, className }: P & { muted: boolean }) {
  return svg(size, className, <>
    <path d="M3 9 H7 L12 4.5 V19.5 L7 15 H3 Z" />
    {muted
      ? <path d="M15.5 9 L21 14.5 M21 9 L15.5 14.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
      : <path d="M15.5 8.5 A5 5 0 0 1 15.5 15.5 M18 5.5 A9 9 0 0 1 18 18.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />}
  </>)
}

export function LockIcon({ size = 12, className }: P) {
  return svg(size, className, <>
    <path d="M7.5 10.5 V7.5 A4.5 4.5 0 0 1 16.5 7.5 V10.5" stroke="currentColor" strokeWidth="2.4" fill="none" />
    <rect x="5" y="10" width="14" height="11" rx="2.2" />
  </>, 'locked')
}

/** finish flag (the trail's gate) */
export function FlagIcon({ size = 24, className }: P) {
  return svg(size, className, <>
    <rect x="4.5" y="2.5" width="2" height="19" rx="1" />
    <path d="M6.5 3.5 H19.5 L16.5 8 L19.5 12.5 H6.5 Z" />
  </>)
}

/** the trail's game-piece token (a paw print) */
export function PawIcon({ size = 24, className }: P) {
  return svg(size, className, <>
    <ellipse cx="12" cy="16" rx="5.2" ry="4.4" />
    <ellipse cx="5.2" cy="10.4" rx="2.1" ry="2.7" />
    <ellipse cx="9.3" cy="6.2" rx="2.1" ry="2.8" />
    <ellipse cx="14.7" cy="6.2" rx="2.1" ry="2.8" />
    <ellipse cx="18.8" cy="10.4" rx="2.1" ry="2.7" />
  </>)
}
