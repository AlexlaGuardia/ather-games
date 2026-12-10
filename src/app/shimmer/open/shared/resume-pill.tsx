'use client'
// BETA M537 (walk 4 #6, 12-10): the paused-game 'Click to resume' pill sat at top 42%, the band where a talking NPC's nameplate
// and face draw ('CLICK VEYRA SUME', over Hollis, over the Glade gate). It now hangs at the top centre UNDER the compass + its XP
// bar (compass top 12, 57 tall; the XP bar at top 74), out of the talk/face band, clear of the bottom-centre quest line + prompt
// stack and of the hotbar (top-left) and minimap (top-right). One pill for both pages (Ather + continent), drawn here once.
export const RESUME_PILL_TOP = 112
export function ResumePill() {
  return (
    <div data-resume-pill style={{ position: 'absolute', left: '50%', top: RESUME_PILL_TOP, transform: 'translateX(-50%)', padding: '7px 16px', borderRadius: 999, background: 'rgba(12,16,20,0.72)', boxShadow: '0 0 0 1px rgba(244,239,226,0.18)', color: '#f4efe2', font: '600 12px system-ui', letterSpacing: '0.16em', textTransform: 'uppercase', whiteSpace: 'nowrap', pointerEvents: 'none' }}>Click to resume</div>
  )
}
