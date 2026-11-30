// M305 DESKTOP ONLY (Alex 11-30, scope amend same day): the MAIN GAME (everything under /shimmer) is
// desktop + laptop only. A touch-only device (no fine pointer: phones, keyboardless tablets) opening it
// gets ONE full-screen card (/desktop-only) BEFORE anything heavy loads. The ARCADE (/arcade + every
// cabinet game) stays open on phones, so nothing outside /shimmer is ever gated here.
//
// Two layers, because the best signal (`matchMedia('(pointer: fine)')`) only exists in the browser:
//   1. SERVER (src/proxy.ts): a phone/tablet user agent on a /shimmer page is REWRITTEN to the card,
//      so a phone never downloads the three.js / world bundle. Only the UA is known here.
//   2. CLIENT (the card itself): if the device turns out to have a fine pointer (a tablet with a mouse,
//      a touchscreen laptop with an odd UA) it sets FINE_COOKIE and reloads, and layer 1 lets it through.
//      `DesktopOnlyGuard` in the /shimmer layout catches the one case the UA hides (iPadOS Safari sends a
//      Mac UA): touch-only there -> sent to the card (after the bundle, but the card still shows).
// Bypass for the owner / debugging: `?phone=1` on any /shimmer URL (sets BYPASS_COOKIE for the session).
// Touch-control code stays in the tree (Alex 11-30: no rip-out slice).

export const CARD_PATH = '/desktop-only'
export const BYPASS_PARAM = 'phone'
export const BYPASS_COOKIE = 'ather_phone_ok'
export const FINE_COOKIE = 'ather_fine_ptr'

// Phones + tablets by UA. Desktop UAs (Windows, Mac, Linux, CrOS) never match, so a desktop with a
// touchscreen keeps playing. iPadOS-in-desktop-mode sends a Mac UA and is caught client-side instead.
const TOUCH_UA = /iPhone|iPod|iPad|Android|Mobile|Silk|Kindle|webOS|BlackBerry|BB10|Opera Mini|IEMobile|Windows Phone/i

export function isTouchUa(ua: string | null | undefined): boolean {
  return !!ua && TOUCH_UA.test(ua)
}

// The main-game page routes. Data endpoints the game fetches (world-data, region-data, client-log) and
// the source-mutating tooling (save-*, doctor, deploy: owner-only, 403'd by the proxy first) are not pages
// a phone would land on, so they pass.
export function isMainGamePath(path: string): boolean {
  if (path !== '/shimmer' && !path.startsWith('/shimmer/')) return false
  if (path === '/shimmer/world-data' || path === '/shimmer/region-data' || path === '/shimmer/client-log') return false
  if (path.startsWith('/shimmer/save-') || path.startsWith('/shimmer/doctor') || path.startsWith('/shimmer/deploy')) return false
  return true
}

export type GateInput = {
  path: string
  ua: string | null | undefined
  bypassParam: string | null   // value of ?phone=
  bypassCookie: boolean
  fineCookie: boolean
}

export type GateDecision = 'pass' | 'bypass' | 'card'

export function desktopOnlyGate(i: GateInput): GateDecision {
  if (!isMainGamePath(i.path)) return 'pass'
  if (i.bypassParam === '1') return 'bypass'
  if (i.bypassCookie || i.fineCookie) return 'pass'
  return isTouchUa(i.ua) ? 'card' : 'pass'
}

// Client side: does this device have a fine pointer anywhere (mouse / trackpad)? Desktops with a
// touchscreen answer yes (their primary pointer is the mouse); phones + keyboardless tablets answer no.
export function hasFinePointer(mm: (q: string) => { matches: boolean }): boolean {
  return mm('(pointer: fine)').matches || mm('(any-pointer: fine)').matches
}

export function readCookie(cookie: string, name: string): boolean {
  return cookie.split(';').some((c) => c.trim().startsWith(name + '='))
}
