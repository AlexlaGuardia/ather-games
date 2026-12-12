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
