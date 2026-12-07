'use client'
// BETA M393 s1: register Magi's offline worker (/magi/sw.js, scope /magi; src/lib/magi-sw-source.ts) on production
// builds only. Once it is active, hand it what this page already loaded before it took over (the JS chunks and card
// art), so one online visit is enough to deal a solo table offline. The message goes to THIS registration's worker,
// not navigator.serviceWorker.controller: on a first visit the site worker (scope "/") may be the one controlling.
import { useEffect } from 'react'

export default function MagiSwBoot() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    let gone = false
    const warm = (w: ServiceWorker | null | undefined) => {
      if (gone || !w) return
      const urls = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.includes('/_next/static/') || u.includes('/magii/') || u.includes('/icon-'))
      w.postMessage({ type: 'magi-sw-warm', urls })
    }
    navigator.serviceWorker.register('/magi/sw.js', { scope: '/magi' }).then(reg => {
      reg.update().catch(() => {})
      if (reg.active) { setTimeout(() => warm(reg.active), 3000); return }
      const w = reg.installing ?? reg.waiting
      w?.addEventListener('statechange', () => { if (w.state === 'activated') warm(w) })
    }).catch(() => {})
    return () => { gone = true }
  }, [])
  return null
}
