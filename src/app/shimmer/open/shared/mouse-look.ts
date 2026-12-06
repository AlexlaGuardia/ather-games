// BETA M459 s1 ADVANCED MOUSE (Alex 12-05: Apex/COD aim feel). The ONE place a mouse delta becomes a turn, for every
// open-world page (ather/walker.tsx, continent/page.tsx), and the ONE pointer-lock request.
//
// mouseLook: yaw/pitch per pixel = base (the page's SENS 0.0022) x mouseSens (2 decimals) x the axis split (mouseSensX /
// mouseSensY) x, while aiming, zoom x adsMouseSens. `zoom` is what the page measured before this row (the optic's
// adsLookScale / the range's rangeLookScale: 1 at the hip, the 1/zoom slow-down in the sights), so with every new lever
// at its default (1) the numbers are today's, bit for bit (mouse-look.test.ts proves it, hip and ADS).
//
// lockPointer: asks for RAW input (unadjustedMovement: the OS pointer acceleration is skipped, the mouse's own counts
// arrive) when Options says so; a browser that refuses it (NotSupportedError: Firefox, Safari, some Linux builds) gets
// the plain request at once, inside the same click, so the lock never fails because of the option.

import { getSettings, type OpenSettings } from './settings'

type LookSettings = Pick<OpenSettings, 'mouseSens' | 'mouseSensX' | 'mouseSensY' | 'adsMouseSens' | 'invertY'>

/** [dYaw, dPitch] for one mousemove: subtract both from yaw / pitch (the pages' convention). `zoom` = 1 at the hip. */
export function mouseLook(dx: number, dy: number, base: number, zoom: number, st: LookSettings): [number, number] {
  const k = base * st.mouseSens * (zoom !== 1 ? zoom * st.adsMouseSens : 1)
  return [dx * k * st.mouseSensX, dy * k * st.mouseSensY * (st.invertY ? -1 : 1)]
}

/** What the last lock request asked for and got (read by m459-mouse-check on prod). */
export const lockLog: { raw: boolean; fellBack: boolean; at: number } = { raw: false, fellBack: false, at: 0 }

/** Lock the pointer on `el` (a canvas), raw when Options asks for it, falling back cleanly when the browser refuses. */
export function lockPointer(el: HTMLElement | null | undefined, raw = getSettings().rawMouse): void {
  if (!el || typeof document === 'undefined' || document.pointerLockElement === el) return
  const plain = () => { try { const r = el.requestPointerLock?.() as unknown as Promise<void> | undefined; r?.catch?.(() => {}) } catch { /* no gesture: a click relocks */ } }
  lockLog.raw = raw; lockLog.fellBack = false; lockLog.at = Date.now()
  if (!raw) { plain(); return }
  try {
    const r = (el.requestPointerLock as (o?: { unadjustedMovement?: boolean }) => Promise<void> | undefined)?.call(el, { unadjustedMovement: true })
    r?.catch?.((e: unknown) => {
      // only the option was refused: ask again without it. Any other refusal (no gesture, the Esc cooldown) is the usual
      // "click to resume" case and asking again would fail the same way.
      if ((e as { name?: string } | null)?.name === 'NotSupportedError') { lockLog.fellBack = true; plain() }
    })
  } catch (e) {
    // an old engine that throws synchronously on the dictionary: the plain request
    if ((e as { name?: string } | null)?.name !== 'SecurityError') { lockLog.fellBack = true; plain() }
  }
}

if (typeof window !== 'undefined') (window as unknown as { __mouseLock?: typeof lockLog }).__mouseLock = lockLog
