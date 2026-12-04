'use client'
// BETA M402: on the front door, a click on any game link (/shimmer/...) carries ?spine / ?spinejump along (spine-carry.ts).
// Capture phase, so it runs before next/link's own client navigation; with no spine param in the URL it does nothing.
import { useEffect } from 'react'
import { carrySpine } from './spine-carry'

export default function SpineCarry() {
  useEffect(() => {
    const on = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      const href = a?.getAttribute('href') ?? '', to = carrySpine(href, window.location.search)
      if (!a || to === href || a.target === '_blank') return
      e.preventDefault(); e.stopPropagation(); window.location.assign(to)
    }
    document.addEventListener('click', on, true)
    return () => document.removeEventListener('click', on, true)
  }, [])
  return null
}
