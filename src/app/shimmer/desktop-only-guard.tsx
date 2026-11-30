'use client'
// M305 layer 3: the one touch-only device the proxy cannot see by UA (iPadOS Safari sends a Mac UA).
// Touch-only here and no bypass -> the card. Phones never reach this (the proxy rewrote them already).
import { useEffect } from 'react'
import { BYPASS_COOKIE, BYPASS_PARAM, CARD_PATH, FINE_COOKIE, hasFinePointer, readCookie } from '@/lib/desktop-only'

export function DesktopOnlyGuard() {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get(BYPASS_PARAM) === '1') return
    if (readCookie(document.cookie, BYPASS_COOKIE) || readCookie(document.cookie, FINE_COOKIE)) return
    if (hasFinePointer((q) => window.matchMedia(q))) return
    if (!(navigator.maxTouchPoints > 0)) return   // no touch and no fine pointer: odd, let it play
    window.location.replace(`${CARD_PATH}?from=${encodeURIComponent(window.location.pathname + window.location.search)}`)
  }, [])
  return null
}
