// hud/phase-icon.tsx — the day phase's mark on the clock, drawn as SVG.
//
// ★ BETA M538 (m510-walk4 #7 / N12): the clock chip read "▯ 18:20 · dusk". The phase marks were text
// (🌅 🌇 ☀ ✦), and a glyph the font stack lacks draws as a missing-glyph box: the HUD's display face
// has none of them, so each one leaned on whatever emoji/symbol font the player's machine happened to
// carry. Drawn as SVG they depend on no font at all, and all four read in one hand.
// ✦ at night, never a crescent: the Ather has NO MOON (Alex ruling 2026-08-08).

import React from 'react'
import type { DayPhase } from '../engine/day-cycle'

/** The four marks' colours: the same set the mortal side's dial uses (play3d/scene-palette `dayGlyph`). */
export const PHASE_ICON_COLOR: Record<DayPhase, string> = {
  dawn: '#ffc48a', day: '#ffe08a', dusk: '#e0a0d0', night: '#a9c8ff',
}

export function PhaseIcon({ phase, size = 12, className, style }: {
  phase: DayPhase; size?: number; className?: string; style?: React.CSSProperties
}) {
  const c = PHASE_ICON_COLOR[phase]
  return (
    <svg data-phase-icon={phase} aria-hidden width={size} height={size} viewBox="0 0 16 16"
      className={className} style={{ display: 'inline-block', verticalAlign: '-0.15em', overflow: 'visible', ...style }}
      fill="none" stroke={c} strokeWidth={1.6} strokeLinecap="round">
      {phase === 'day' && <>
        <circle cx={8} cy={8} r={3.2} fill={c} stroke="none" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map(a => (
          <line key={a} x1={8} y1={2} x2={8} y2={3.4} transform={`rotate(${a} 8 8)`} />
        ))}
      </>}
      {phase === 'dawn' && <>
        {/* the sun half up over the line, its rays climbing */}
        <path d="M4.2 11 A3.8 3.8 0 0 1 11.8 11 Z" fill={c} stroke="none" />
        <line x1={1.5} y1={11} x2={14.5} y2={11} />
        <line x1={8} y1={3} x2={8} y2={4.8} />
        <line x1={3.3} y1={5.3} x2={4.4} y2={6.4} />
        <line x1={12.7} y1={5.3} x2={11.6} y2={6.4} />
      </>}
      {phase === 'dusk' && <>
        {/* the sun half down behind the line, no rays, the light lying in bands under it */}
        <path d="M4.2 10 A3.8 3.8 0 0 1 11.8 10 Z" fill={c} stroke="none" />
        <line x1={1.5} y1={10} x2={14.5} y2={10} />
        <line x1={4} y1={12.6} x2={12} y2={12.6} strokeOpacity={0.7} />
        <line x1={6} y1={15} x2={10} y2={15} strokeOpacity={0.45} />
      </>}
      {phase === 'night' && (
        <path d="M8 1.5 L9.4 6.6 L14.5 8 L9.4 9.4 L8 14.5 L6.6 9.4 L1.5 8 L6.6 6.6 Z" fill={c} stroke="none" />
      )}
    </svg>
  )
}
