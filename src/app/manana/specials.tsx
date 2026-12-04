// M416 s4 #6: specials read as CHARGED MANA, not UI badges. Each special carries a living mark
// over its colour rune (the rune stays, so the orb's colour still reads):
//   Surge (H/V) — a glowing stripe with light running along it (the line it clears)
//   Prism       — a slow-spinning prism ring
//   Star        — a pulsing core with a cross of rays (the cross it clears)
//   Burst       — a pulsing core inside a diamond (the 3x3 it clears)
// Cheap: one CSS animation per mark, transform/opacity only (compositor), no per-frame JS.
// prefers-reduced-motion: the marks hold still (static glow, same shapes).
import type { Kind } from './lib/match3'

export type SpecialIcon = 'surge' | 'prism' | 'star' | 'burst'
export const iconOfKind = (k: Kind): SpecialIcon | null =>
  k === 'surgeH' || k === 'surgeV' ? 'surge' : k === 'prism' ? 'prism' : k === 'star' ? 'star' : k === 'burst' ? 'burst' : null

/** the animation each mark runs (the check reads computed animation-name against these) */
export const MARK_ANIM: Record<SpecialIcon, string> = {
  surge: 'manana-mk-flow', prism: 'manana-mk-spin', star: 'manana-mk-pulse', burst: 'manana-mk-pulse',
}

export const SPECIAL_CSS = `
@keyframes manana-mk-flow { 0%{ transform:translateX(-120%) } 100%{ transform:translateX(320%) } }
@keyframes manana-mk-spin { to{ transform:rotate(360deg) } }
@keyframes manana-mk-pulse { 0%,100%{ transform:scale(.72); opacity:.6 } 50%{ transform:scale(1.06); opacity:1 } }
.manana-mk{ position:absolute; pointer-events:none }
.manana-mk-stripe{ left:4%; right:4%; top:50%; height:30%; margin-top:-15%; border-radius:9999px; overflow:hidden;
  /* a gap in the middle keeps the rune clear */
  background:linear-gradient(90deg,transparent,var(--mkc) 14%,var(--mkc) 33%,transparent 39% 61%,var(--mkc) 67%,var(--mkc) 86%,transparent); opacity:.85;
  box-shadow:0 0 7px var(--mkc),0 0 12px var(--mk) }
.manana-mk-flow{ position:absolute; top:0; bottom:0; left:0; width:30%; opacity:.8;
  background:linear-gradient(90deg,transparent,#fff 45%,var(--mk) 55%,transparent); animation:manana-mk-flow 1.25s linear infinite }
.manana-mk-ring{ inset:5%; border-radius:9999px;
  background:conic-gradient(from 0deg,#fff,rgba(255,255,255,0) 22%,#fff 50%,rgba(255,255,255,0) 72%,#fff);
  -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px));
          mask:radial-gradient(farthest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px));
  filter:drop-shadow(0 0 3px #fff); animation:manana-mk-spin 3.6s linear infinite }
.manana-mk-core{ inset:6%; border-radius:9999px;
  background:radial-gradient(circle,rgba(255,255,255,0) 30%,var(--mkc) 42%,var(--mk) 56%,rgba(255,255,255,0) 72%);
  animation:manana-mk-pulse 1.1s ease-in-out infinite }
.manana-mk-rays{ inset:0 }
/* the cross the Star clears, with a gap in the middle so the rune stays clear */
.manana-mk-rays::before,.manana-mk-rays::after{ content:''; position:absolute; left:50%; top:50%; border-radius:9999px; filter:drop-shadow(0 0 3px var(--mkc)) }
.manana-mk-rays::before{ width:94%; height:9%; transform:translate(-50%,-50%); background:linear-gradient(90deg,var(--mkc) 0 27%,transparent 27% 73%,var(--mkc) 73%) }
.manana-mk-rays::after{ width:9%; height:94%; transform:translate(-50%,-50%); background:linear-gradient(180deg,var(--mkc) 0 27%,transparent 27% 73%,var(--mkc) 73%) }
.manana-mk-diamond{ inset:22%; border:2.5px solid var(--mkc); border-radius:4px; transform:rotate(45deg); box-shadow:0 0 7px var(--mkc),inset 0 0 5px var(--mkc) }
@media (prefers-reduced-motion: reduce){ .manana-mk-flow,.manana-mk-ring,.manana-mk-core{ animation:none !important } }
`

/** the living mark for one special (render it UNDER the orb's rune). `light` tints the glow; `ink` is the
 *  mark's own colour (the orb's rune colour: white on the dark orbs, ink on the pale Ather orb, so it shows). */
export function SpecialMark({ icon, vertical = false, light, ink = '#ffffff' }: { icon: SpecialIcon; vertical?: boolean; light: string; ink?: string }) {
  const tint = { ['--mk' as string]: light, ['--mkc' as string]: ink } as React.CSSProperties
  if (icon === 'surge') return (
    <span data-mark="surge" className="manana-mk inset-0" style={{ ...tint, transform: vertical ? 'rotate(90deg)' : undefined }} aria-hidden>
      <span className="manana-mk manana-mk-stripe"><span data-anim className="manana-mk-flow" /></span>
    </span>
  )
  if (icon === 'prism') return <span data-mark="prism" data-anim className="manana-mk manana-mk-ring" style={tint} aria-hidden />
  return (
    <span data-mark={icon} className="manana-mk inset-0" style={tint} aria-hidden>
      <span data-anim className="manana-mk manana-mk-core" />
      {icon === 'star' ? <span className="manana-mk manana-mk-rays" style={{ opacity: 0.85 }} /> : <span className="manana-mk manana-mk-diamond" />}
    </span>
  )
}
