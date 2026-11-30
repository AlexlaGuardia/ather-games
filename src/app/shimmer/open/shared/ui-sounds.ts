// M339 (Alex 11-30 night: 27 UI sounds picked + yay'd on /shimmer/dev/sounds): where the UI's OWN sounds replace the
// generic ones. The garden page plays ui-panel-open / ui-panel-close on every panel; a panel that sounds for itself (the
// bag, a shop, the map: played where it mounts, so the Wilds page gets them too) is skipped there. Buttons inside
// [data-sfx-own] skip the generic ui-tap (ather/page.tsx) because their handler plays its own sound.
import { useEffect } from 'react'
import { play as sfx } from './sfx'

/** Panel kinds (ather/page.tsx `Panel`) whose component plays its own open sound / its own close sound. */
export const OWN_OPEN: ReadonlySet<string> = new Set(['pack', 'shop', 'map'])
export const OWN_CLOSE: ReadonlySet<string> = new Set(['pack', 'map'])   // no shop-close row: a shop closes with the generic one

/** The generic sound for a panel change (null kind = no panel), or null when there is none or the panel sounds for itself. Pure. */
export function genericPanelSound(now: string | null, was: string | null): 'ui-panel-open' | 'ui-panel-close' | null {
  if (now && !was) return OWN_OPEN.has(now) ? null : 'ui-panel-open'
  if (!now && was) return OWN_CLOSE.has(was) ? null : 'ui-panel-close'
  return null
}

/** Play `open` when the component mounts and `close` when it unmounts. */
export function useMountSound(open: string, close?: string) {
  useEffect(() => { sfx(open); return () => { if (close) sfx(close) } }, [open, close])
}

/** A Buy / Sell press at the one shop grid: the shop's own rule ran; it either moved Marks or the bag (or the loadout,
 *  through the purse) = the trade sound, or it refused (the shop's message says why) = shop-deny. Pure. */
export const tradeSound = (kind: 'buy' | 'sell', changed: boolean): 'shop-buy' | 'shop-sell' | 'shop-deny' =>
  !changed ? 'shop-deny' : kind === 'buy' ? 'shop-buy' : 'shop-sell'

/** The map's wheel fires many ticks per notch: one map-zoom per MAP_ZOOM_GAP seconds at most. Pure. */
export const MAP_ZOOM_GAP = 0.12
export const zoomSounds = (now: number, last: number) => now - last >= MAP_ZOOM_GAP
