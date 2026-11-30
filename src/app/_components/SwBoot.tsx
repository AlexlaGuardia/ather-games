'use client'
// BETA M313 s1: register the asset-cache service worker (/sw.js, src/lib/sw-source.ts) on production builds only:
// dev servers and devwin satellites never get one, so a lane's preview is never served a cached asset.
// Once a worker controls the page, hand it the asset URLs this page already fetched before it took over, so the
// first visit's models and textures are in the cache for the second one (a revalidating fetch: 304s, not re-downloads).
import { useEffect } from 'react'

export default function SwBoot() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    const sw = navigator.serviceWorker
    const warm = () => {
      const urls = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.includes('/open/') || u.includes('/icon-'))
      sw.controller?.postMessage({ type: 'ather-sw-warm', urls })
    }
    const onCtl = () => warm()
    sw.addEventListener('controllerchange', onCtl)
    // register() alone does not re-check an existing worker, and the worker's own update() on a build mismatch was seen
    // NOT to take on prod (11-30 --swap run: old cache kept). So every page load asks for the update itself.
    sw.register('/sw.js', { scope: '/' }).then(reg => { reg.update().catch(() => {}); if (sw.controller) setTimeout(warm, 30000) }).catch(() => {})
    return () => sw.removeEventListener('controllerchange', onCtl)
  }, [])
  return null
}
