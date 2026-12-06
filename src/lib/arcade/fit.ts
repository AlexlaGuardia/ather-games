// ARCADE TOOLKIT — one shared rule for sizing a game SCREEN so it always fits a phone.
//
// Every cabinet stacks header → screen → control deck, and useNoScroll pins the page
// (you can't scroll to reach anything that overflows). So the screen must never grow so
// tall that the deck falls off the bottom. This returns the screen's max width, clamped
// by BOTH the game's native width and the height left over after the chrome:
//
//   width = min(nativeWidthPx, (100dvh - reserve) * nativeAspect)
//
// - dvh (not vh) so the phone's URL bar is subtracted — the classic "controls cut off on
//   mobile" bug is vh counting space that isn't actually visible.
// - reserve = vertical budget for everything that is NOT the screen: header, score row,
//   the control deck, footer hint, and cabinet padding. Tune per game only if its header
//   is unusually tall/short; the default fits the standard header + a compact deck.
//
// Use the SAME value for the header/score/deck maxWidth so the whole cabinet stays aligned.
//
//   <ArcadeCabinet maxWidth={screenMaxW(VW, VH)}> ... maxWidth={screenMaxW(VW, VH)} ...
//
// Landscape games (VW > VH) are rarely height-bound; the min() just falls through to VW.

export const DECK_RESERVE = 222 // header + control deck + footer + padding, in px. Deck heights
                                // are normalized (stick gate sized to the button deck), so one
                                // reserve fits all games without clipping. 1.5x thumb deck.

export const DPAD_RESERVE = 342 // a 4-way D-pad is 3 rows tall (~2x a stick/button deck), so
                                // D-pad games (dewdrop) pass this instead — the screen shrinks
                                // to make room for the taller deck. screenMaxW(VW, VH, DPAD_RESERVE).

// DESKTOP MODE (added 2026-07-12): the cabinet is mobile-native — on a monitor the same
// portrait cabinet just floated small in the middle with big dead margins, and the touch
// deck stayed the only input. `ArcadeCabinet` sets three CSS vars on `:root`, overridden
// under `@media (hover:hover) and (pointer:fine)`:
//   --ac-reserve : deck-height budget. Desktop drops the touch deck for a slim keybind
//                  plate, so far less vertical chrome to subtract → the screen grows.
//   --ac-wscale  : native-width multiplier. 1 on mobile (never upscale a phone); >1 on
//                  desktop so a small-native game fills more of the monitor.
//   --ac-vwcap   : hard viewport-width clamp so a wide/landscape game can't overflow.
// Mobile leaves every var UNSET, so the `var(…, fallback)` fallbacks reproduce the old
// expression byte-for-byte — zero behaviour change on phones, and no hydration flash
// (pure CSS, the media query resolves at paint).

export function screenMaxW(vw: number, vh: number, reserve: number = DECK_RESERVE): string {
  return (
    `min(` +
    `calc(${vw}px * var(--ac-wscale, 1)), ` +
    `calc((100dvh - var(--ac-reserve, ${reserve}px)) * ${vw} / ${vh}), ` +
    `var(--ac-vwcap, 100vw)` +
    `)`
  )
}

// The control deck is thumb-sized and must stay comfortable regardless of the game's
// aspect — a tall portrait screen is gutter-clamped narrow, but the deck should still use
// the full phone width (up to a cap) so the big buttons never overflow. Decoupled from
// screenMaxW on purpose.
export const deckMaxW = 'min(460px, 94vw)'

// The cabinet housing wraps BOTH the screen and the deck, so it must be as wide as the
// wider of the two: deck-width for tall portrait games (the screen sits centered inside
// with a dark bezel), screen-width for wide landscape games (the deck fits within).
export function cabinetMaxW(vw: number, vh: number, reserve: number = DECK_RESERVE): string {
  return `max(${screenMaxW(vw, vh, reserve)}, ${deckMaxW})`
}

// Desktop tuning — the values the `@media (hover:hover) and (pointer:fine)` block writes
// onto `:root`. ArcadeCabinet builds its <style> FROM these, so the two cannot drift.
// M473 (2026-12-06): 116 was a guess that undercounted the real column chrome (page padding 32 + marquee 29 +
// header/score rows + keybind plate 51 + housing padding ~ 160 px at 1280x800); a screen sized against 116 only
// fit because flexbox shrank it. 160 is the measured stack, and WSCALE 3 lets the one landscape cabinet (Vault,
// 480x270) grow to the height budget instead of stopping at 2.2x (1056 px).
export const DESKTOP_RESERVE = 160 // column cabinet: page pad + marquee + header + score row + keybind plate + padding
export const DESKTOP_WSCALE = 3    // let a small-native game grow toward the monitor (height budget is the real cap)
// M473: was 94vw. A wide (landscape) cabinet must also clear SiteNav's fixed MENU button at the top right (it starts
// ~106 px in from the right edge): the housing (max-width = this cap, screen 30 px narrower inside it) is centred,
// so its right edge sits at 50vw + cap/2; 224 px = 2 x 106 + a 12 px margin (housing right 1168, MENU 1174 at 1280).
// Landscape only in practice: the portrait / square cabinets are height-bound long before this cap.
export const DESKTOP_VWCAP = 'calc(100vw - 224px)'

// M473 SIDE PANEL (desktop, >= SIDE_MIN_W wide): a portrait or square cabinet (vw <= vh) is height-bound, so
// every px of header / score / keybind plate stacked above and below the screen was taken out of the screen.
// On a monitor there is room beside it: the housing becomes a 2-column grid, the screen spans the right column
// at nearly the full height, and the page's own header / score / plate rows stack in a left side panel. Pure
// CSS (same media block, no hydration flash); 390 and touch devices never see it. Only the cabinet chrome moves:
// every game still draws in its own VW x VH space, the screen keeps its aspect ratio and is only scaled.
export const SIDE_MIN_W = 1000      // narrower desktop windows keep the column cabinet
export const SIDE_PANEL_W = 236     // side panel width, px (fits a 4-key dense keybind plate on 2 rows)
export const SIDE_GAP = 18          // gap between the side panel and the screen, px
export const SIDE_RESERVE = 84      // page pad 32 + marquee 29 + housing bottom pad 12 + borders/rounding ~11

/** The screen size a page passed to `cabinetMaxW(vw, vh, reserve)` / `screenMaxW`, read back out of its CSS string
 *  (ArcadeCabinet only receives the string). null for a plain number or an unrecognised value. */
export function parseFitDims(maxWidth: number | string | undefined): { vw: number; vh: number; reserve: number } | null {
  if (typeof maxWidth !== 'string') return null
  const m = /calc\(\(100dvh - var\(--ac-reserve, ([\d.]+)px\)\) \* ([\d.]+) \/ ([\d.]+)\)/.exec(maxWidth)
  if (!m) return null
  const reserve = Number(m[1]), vw = Number(m[2]), vh = Number(m[3])
  return vw > 0 && vh > 0 ? { vw, vh, reserve } : null
}

/** A side-panel cabinet is a portrait or square screen: landscape screens are width-bound and keep the column. */
export const isSideCabinet = (d: { vw: number; vh: number } | null): boolean => !!d && d.vw <= d.vh

/** Canvas backing-store scale for a game drawing in its own VW-wide space, so a screen the desktop cabinet scaled
 *  up past VW CSS px stays crisp. Never BELOW the old `min(2, devicePixelRatio)`, and exactly that value whenever the screen is
 *  not wider than VW CSS px (every phone), so nothing on a phone changes. The upscale is quantised to 0.5 steps (so
 *  VW*dpr and VH*dpr stay whole numbers for every arcade size: the pages re-size the canvas when they differ,
 *  and a fraction would re-size it every frame) and capped at 3 (backing-store fill cost). */
export function canvasDpr(cssWidth: number, vw: number, devicePixelRatio: number): number {
  const base = Math.min(2, devicePixelRatio || 1)
  if (!(cssWidth > vw) || !(vw > 0)) return base // not scaled up past native (every phone): the old value, exactly
  const want = Math.min(3, Math.ceil(((devicePixelRatio || 1) * cssWidth / vw) * 2) / 2)
  return Math.max(base, want)
}
