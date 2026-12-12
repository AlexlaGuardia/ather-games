// M544 s6a: the life game's portrait touch HUD (plan §5), pure parts. Behind ?lives=1 on a touch screen only:
//   steer = a FLOATING stick: a thumb down anywhere on the left 60% of the screen is the stick's centre, the drag
//           from there is the heading (dead zone 10 px; the sim's eased turn does the rest)
//   boost = hold a 72 px thumb button, bottom-right
//   Loop  = a chip top-right (today's afk serpentine); any stick touch past the dead zone ends it
//   Return = the existing chip, bottom-left, from 60 s
// Desktop (mouse) never shows it: the arcade deck + mouse steering stay exactly as they were.

export const STICK_FRAC = 0.6   // the stick zone: the left 60% of the screen
export const STICK_DEAD = 10    // px: a drag shorter than this steers nothing
export const STICK_R = 44       // px: the knob's travel (drawn only; the heading never needs a full pull)
export const BOOST_PX = 72      // px: the boost thumb button
export const PORTRAIT_H = 1.5   // the touch screen is 1.5x as tall as wide (portrait), vs the arcade's square
export const TOUCH_ZOOM = 0.87  // the camera eased out ~15% so ~1 rival ahead is in view (plan §5)

/** a touch at x (px from the screen's left edge) on a screen w px wide starts the stick */
export function inStickZone(x: number, w: number): boolean {
  return w > 0 && x >= 0 && x < w * STICK_FRAC
}

/** the stick's read: heading (radians, screen = world axes; null inside the dead zone) + the knob offset, clamped to STICK_R */
export function stickRead(ox: number, oy: number, x: number, y: number): { heading: number | null; kx: number; ky: number } {
  const dx = x - ox, dy = y - oy, d = Math.hypot(dx, dy)
  const k = d > STICK_R ? STICK_R / d : 1
  return { heading: d < STICK_DEAD ? null : Math.atan2(dy, dx), kx: dx * k, ky: dy * k }
}

/** the touch HUD shows: the life game (?lives=1) and a touch screen (a coarse pointer, a touch seen, or ?touch=1) */
export function touchHudOn(lives: boolean, coarse: boolean, touchSeen: boolean, forced: boolean): boolean {
  return lives && (coarse || touchSeen || forced)
}

// s6b: the portrait screen FILLS the phone's height (s6a left ~146 px empty under the housing at 390x844). The cabinet
// is centred, so growing the screen by d moves each gap by d/2: the housing is grown until the gap above it is FILL_GAP
// (clears the site's ☰ button), never shorter than PORTRAIT_H and never taller than PORTRAIT_MAX x the width.
export const FILL_GAP = 56      // px kept above (and so below) the housing
export const PORTRAIT_MAX = 2.2 // h/w cap, a very tall phone keeps a sane screen

/** the screen height (px) that fills the view: viewH = window height, housingH / screenH / screenW = their rects now */
export function fillScreenH(viewH: number, housingH: number, screenH: number, screenW: number): number {
  if (!(screenW > 0)) return screenH
  const want = screenH + (viewH - 2 * FILL_GAP - housingH)
  return Math.round(Math.max(screenW * PORTRAIT_H, Math.min(screenW * PORTRAIT_MAX, want)))
}

// s6b: a first-run hint over the stick zone (the stick only appears under a thumb, so nothing else says "drag").
// SIGNED words (lark 12-12b MAIN 'drag to steer' keep, CANON/game/shimmer-lines-batch-2026-12-12b.md; touch-hud.test reads
// it). Shown on touch runs until the first real steer (or STEER_HINT_S on screen), then never again on this device.
export const STEER_HINT_KEY = 'voranyx.hint.steer'
export const STEER_HINT_TEXT = 'drag to steer' // SIGNED 12-12b
export const STEER_HINT_S = 8

type Store = Pick<Storage, 'getItem' | 'setItem'>
/** the hint is still owed on this device */
export function steerHintDue(s: Store | null): boolean {
  try { return !!s && s.getItem(STEER_HINT_KEY) !== '1' } catch { return false }
}
/** the player has seen (or used) it: never again */
export function markSteerHint(s: Store | null): void {
  try { s?.setItem(STEER_HINT_KEY, '1') } catch { /* storage unavailable */ }
}
