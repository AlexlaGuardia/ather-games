'use client'
// M305 layer 2: the proxy only knows the UA. If this device has a fine pointer after all (a tablet with a
// mouse, a touchscreen laptop with a phone-ish UA), remember it and go to the game it asked for.
import { useEffect } from 'react'
import { CARD_PATH, FINE_COOKIE, hasFinePointer } from '@/lib/desktop-only'

export function FinePointerProbe() {
  useEffect(() => {
    if (!hasFinePointer((q) => window.matchMedia(q))) return
    document.cookie = `${FINE_COOKIE}=1; path=/; max-age=31536000; samesite=lax`
    if (window.location.pathname === CARD_PATH) {
      const from = new URLSearchParams(window.location.search).get('from') || '/shimmer'
      window.location.replace(from.startsWith('/shimmer') ? from : '/shimmer')
    } else {
      window.location.reload()   // rewritten in place by the proxy: same URL now passes
    }
  }, [])
  return null
}
