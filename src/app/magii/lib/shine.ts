// BETA M512 s1 (magi lane, 2026-12-09): the SHINIES REWORK mock behind ?shine=a|b. Default (no param) = the old finish
// CSS, unchanged. Alex 12-09 picks, combined: GLINT SWEEP (a soft diagonal sweep every few seconds, each card on its own
// randomised timer so a hand never pulses in sync; gleam = brighter + a tiny sparkle at its end), SHINE ON MOMENTS (calm at
// rest, a flare on draw / hover-pick-up / play / win), ELEMENT-TINTED (shimmer = the card's element colour; gleam = a warm
// gold-to-rainbow edge). WHERE: a = frame band + the finish plate only (the art stays clean), b = the whole card.
// Cost: pure CSS (transform/opacity keyframes, one per layer), per-card animation-delay + duration as CSS vars; React only
// re-renders on a moment (a key bump restarts the one-shot flare).

// s2: a1 / a2 = variant A with Pitch 1 (Filigree) / Pitch 2 (Minted) border, see shine-frames.ts
export type ShineMode = 'a' | 'b' | 'a1' | 'a2'
export type FlareKind = 'draw' | 'pick' | 'play' | 'win'

/** ?shine=a|b|a1|a2 (any case); anything else = null = the old finish, unchanged */
export function parseShine(search: string): ShineMode | null {
  const v = new URLSearchParams(search).get('shine')?.toLowerCase()
  return v === 'a' || v === 'b' || v === 'a1' || v === 'a2' ? v : null
}

/** the WHERE variant a mode draws (a1 / a2 are variant A plus a border pitch) and its pitch, if any */
export function shineBase(m: ShineMode): { where: 'a' | 'b'; pitch: 1 | 2 | null } {
  return { where: m === 'b' ? 'b' : 'a', pitch: m === 'a1' ? 1 : m === 'a2' ? 2 : null }
}

/** a card's own sweep timer: period 4.6..7.4 s, phase 0..period. r1/r2 in [0,1). Two cards almost never share both. */
export function glintTimer(r1: number, r2: number): { periodS: number; delayS: number } {
  const periodS = Math.round((4.6 + 2.8 * r1) * 100) / 100
  // a NEGATIVE delay starts the card mid-cycle, so a freshly dealt hand is already out of phase
  const delayS = -Math.round(periodS * r2 * 100) / 100
  return { periodS, delayS }
}

/** each moment's one-shot flare length (ms); the win flare is the longest (three pulses) */
export const FLARE_MS: Record<FlareKind, number> = { draw: 900, pick: 600, play: 750, win: 1800 }

export const SHINE_CSS = `
.mshine { position: relative; border-radius: 6px; }
/* the card face is an inline button: block it so the wrapper (and its edge ring) is exactly the card, no baseline gap */
.mshine > button { display: block; }
.mshine > .ms-layer { position: absolute; inset: 0; border-radius: 6px; overflow: hidden; pointer-events: none; z-index: 2; }
/* A = only the frame band: a ring mask (content-box excluded) */
.mshine[data-shine="a"] > .ms-ring { padding: var(--band, 5px);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
/* the at-rest edge: shimmer = element colour, gleam = warm gold running to a rainbow tip */
.mshine-shimmer { box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--el) 85%, white), 0 0 9px color-mix(in srgb, var(--el) 45%, transparent); }
.mshine-gleam { box-shadow: 0 0 0 1px #d4a843, 0 0 10px rgba(240,190,90,.38); }
.mshine-gleam > .ms-edge { background: linear-gradient(135deg, #f3c24e 0%, #ffe39a 38%, #f6b96b 52%, #f9a8d4 66%, #a5b4fc 78%, #86efac 90%, #fde68a 100%); opacity: .9; }
.mshine-shimmer > .ms-edge { background: linear-gradient(135deg, color-mix(in srgb, var(--el) 70%, white), var(--el) 50%, color-mix(in srgb, var(--el) 60%, white)); opacity: .75; }
.mshine[data-shine="b"] > .ms-edge { --band: 2.5px; }
.mshine[data-shine="b"] > .ms-edge { padding: var(--band); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
/* the GLINT: one diagonal band, off-card most of the cycle, crossing in ~0.9 s, on the card's own period + phase */
.ms-sweep::before { content: ''; position: absolute; top: -30%; bottom: -30%; left: 0; width: 55%;
  transform: translateX(-160%) skewX(-22deg); will-change: transform;
  animation: ms-glint var(--per, 6s) cubic-bezier(.45,.05,.55,.95) var(--del, 0s) infinite; }
.mshine-shimmer > .ms-sweep::before { background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--el) 40%, white) 50%, transparent); opacity: .55; mix-blend-mode: screen; }
.mshine-gleam > .ms-sweep::before { background: linear-gradient(90deg, transparent, rgba(255,246,214,.95) 45%, rgba(255,226,150,.9) 55%, transparent); opacity: .85; mix-blend-mode: screen; }
.mshine[data-shine="b"].mshine-shimmer > .ms-sweep::before { opacity: .38; }
.mshine[data-shine="b"].mshine-gleam > .ms-sweep::before { opacity: .6; }
@keyframes ms-glint { 0%, 80% { transform: translateX(-160%) skewX(-22deg) } 96%, 100% { transform: translateX(260%) skewX(-22deg) } }
/* gleam's tiny sparkle where the sweep leaves the card (top-right), same timer */
.ms-spark { position: absolute; right: 9%; top: 7%; width: 11px; height: 11px; z-index: 3; pointer-events: none; opacity: 0;
  background: radial-gradient(circle, #fff 0 18%, rgba(255,236,170,.9) 30%, transparent 62%);
  clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%);
  animation: ms-spark var(--per, 6s) linear var(--del, 0s) infinite; }
@keyframes ms-spark { 0%, 93% { opacity: 0; transform: scale(.2) rotate(0) } 96% { opacity: 1; transform: scale(1.15) rotate(45deg) } 100% { opacity: 0; transform: scale(.4) rotate(90deg) } }
/* the finish plate (badge) glints on the same timer */
.ms-plate { overflow: hidden; }
.ms-plate::after { content: ''; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 35%, rgba(255,255,255,.85) 50%, transparent 65%);
  transform: translateX(-120%); animation: ms-plate var(--per, 6s) linear var(--del, 0s) infinite; }
@keyframes ms-plate { 0%, 84% { transform: translateX(-120%) } 94%, 100% { transform: translateX(120%) } }
.ms-plate-shimmer { background: color-mix(in srgb, var(--el) 75%, white); }
.ms-plate-gleam { background: linear-gradient(90deg, #f3c24e, #ffe39a 55%, #f9a8d4 80%, #93c5fd); }
/* MOMENTS: one-shot flares (the layer is re-keyed per moment, so the animation restarts) */
.ms-flare { opacity: 0; z-index: 4; }
.mshine-shimmer > .ms-flare { background: radial-gradient(ellipse at 50% 45%, color-mix(in srgb, var(--el) 55%, white) 0%, transparent 70%); mix-blend-mode: screen; }
.mshine-gleam > .ms-flare { background: radial-gradient(ellipse at 50% 45%, rgba(255,240,190,.95) 0%, rgba(249,168,212,.4) 45%, transparent 72%); mix-blend-mode: screen; }
.mshine[data-shine="a"] > .ms-flare { padding: 6px; -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); background: var(--flare-edge); opacity: 0; }
.mshine-shimmer { --flare-edge: color-mix(in srgb, var(--el) 50%, white); }
.mshine-gleam { --flare-edge: linear-gradient(135deg, #fff3c4, #ffd36b 40%, #f9a8d4 70%, #a5f3fc); }
.ms-flare[data-flare="draw"] { animation: ms-flare-draw 900ms ease-out 1 both; }
.ms-flare[data-flare="pick"] { animation: ms-flare-pick 600ms ease-out 1 both; }
.ms-flare[data-flare="play"] { animation: ms-flare-play 750ms ease-out 1 both; }
.ms-flare[data-flare="win"]  { animation: ms-flare-win 1800ms ease-in-out 1 both; }
.mshine:hover > .ms-hover { animation: ms-flare-pick 600ms ease-out 1 both; }
@keyframes ms-flare-draw { 0% { opacity: 0 } 25% { opacity: .95 } 100% { opacity: 0 } }
@keyframes ms-flare-pick { 0% { opacity: 0 } 30% { opacity: .7 } 100% { opacity: 0 } }
@keyframes ms-flare-play { 0% { opacity: 0; transform: scale(1) } 20% { opacity: 1; transform: scale(1.04) } 100% { opacity: 0; transform: scale(1) } }
@keyframes ms-flare-win { 0% { opacity: 0 } 15% { opacity: .9 } 33% { opacity: .2 } 50% { opacity: .9 } 66% { opacity: .2 } 82% { opacity: .9 } 100% { opacity: 0 } }
/* the sweep sprints once at a moment: the whole card brightens a touch with the flare */
.mshine[data-moment="play"], .mshine[data-moment="win"] { animation: ms-lift 750ms ease-out 1; }
@keyframes ms-lift { 0% { transform: translateY(0) } 30% { transform: translateY(-4px) } 100% { transform: translateY(0) } }
@media (prefers-reduced-motion: reduce) { .ms-sweep::before, .ms-spark, .ms-plate::after { animation: none !important; opacity: 0 } }
`
