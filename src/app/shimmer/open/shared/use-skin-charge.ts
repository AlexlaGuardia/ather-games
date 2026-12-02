'use client'
// M80 (Alex 11-22): HOLD F (both worlds) charges the keeper's own Mana Skin. The phone's SHIELD hold sends KeyF into
// touch.held. The numbers are shared/vitals-economy.ts › ECON.skin*; the page owns the pool ({ cur }) so combat
// (ather/combat.ts › Combat.skin) drains it with every blow and pops it at 0 like the M59 field skin.
// BETA M364 s1 (Alex 12-01): a TAP of the same key (released within party-ping.ts › SKIN_TAP_MAX_S) pings what you aim at for
// your chord (party-ping.ts › aimPing); a hold is the skin, unchanged (the skin only fills past ECON.skinStall = 1 s).
import { useEffect, useRef, type MutableRefObject } from 'react'
import { skinCapFor, skinStep, type SkinCharge } from './vitals-economy'
import { getBirth } from '../birth-gate'
import { touch } from './touch'
import { aimPing, isSkinTap } from './party-ping'
import { play as sfx } from './sfx'

export const SKIN_CODE = 'KeyF'
/** M351 (Alex 12-02): the window event sent ONCE when a hold brings the skin to FULL (vitals-economy.ts skinStep's true tick).
 *  It plays `mana-skin-full` (silent until Alex yays a take) and the walkthrough's F card (walk-layer.tsx) completes on it. */
export const SKIN_FULL_EVENT = 'ather:skin-full'
/** the one 'fully charged' moment: the cue + the event (pure of React, so a test can drive it) */
export function skinFull(w: { dispatchEvent(e: Event): boolean } = window, cue: (id: string) => void = sfx) { cue('mana-skin-full'); w.dispatchEvent(new Event(SKIN_FULL_EVENT)) }
/** `cap` = this keeper's skin cap (skinCapFor(birth rune)), kept fresh by the hook; combat reads it for the bar's size */
export type SkinPool = { cur: number; cap?: number }
type Vit = { shield: number; shieldMax: number }

/** `active()` false = F does nothing (a menu is open, driving, the birth ritual). `vitals` + `drawn()` true = this hook
 *  draws the skin on the health bar (the Wilds' combat layer draws it itself while it runs). */
export function useSkinCharge(o: {
  mana: MutableRefObject<{ cur: number }>
  skin: MutableRefObject<SkinPool>
  active: () => boolean
  vitals?: MutableRefObject<Vit>
  drawn?: () => boolean
}) {
  const oRef = useRef(o); oRef.current = o
  const key = useRef(false), scripted = useRef<boolean | null>(null)
  useEffect(() => {
    const ch: SkinCharge = { heldFor: 0 }
    let downAt = -1, padDownAt = -1
    const tap = (from: number) => { if (from >= 0 && isSkinTap((performance.now() - from) / 1000) && oRef.current.active()) aimPing() }
    const down = (e: KeyboardEvent) => { if (e.code !== SKIN_CODE) return; if (!key.current && !e.repeat) downAt = performance.now(); key.current = true }
    const up = (e: KeyboardEvent) => { if (e.code !== SKIN_CODE) return; key.current = false; tap(downAt); downAt = -1 }
    const blur = () => { key.current = false; downAt = -1 }
    let raf = 0, last = performance.now()
    const tick = () => {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now
      const O = oRef.current
      const pad = touch.held.has(SKIN_CODE)   // M364: the pad's RB taps too (edge-read here; it never sends key events)
      if (pad && padDownAt < 0) padDownAt = now
      else if (!pad && padDownAt >= 0) { tap(padDownAt); padDownAt = -1 }
      const held = (scripted.current ?? (key.current || touch.held.has(SKIN_CODE))) && O.active()
      const cap = skinCapFor(getBirth()); O.skin.current.cap = cap
      if (skinStep(ch, held, dt, O.mana.current, O.skin.current, cap)) skinFull()
      if (O.vitals && (O.drawn?.() ?? true)) { const v = O.vitals.current, s = O.skin.current.cur; v.shield = s; v.shieldMax = s > 0 ? cap : 0 }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    // harness handle (scripts/mana-skin-check.mts): read the pool, hold F without a keyboard (null = back to the keys)
    ;(window as unknown as { __skin?: unknown }).__skin = { cur: () => oRef.current.skin.current.cur, held: () => key.current || touch.held.has(SKIN_CODE), hold: (h: boolean | null) => { scripted.current = h } }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur) }
  }, [])
}
