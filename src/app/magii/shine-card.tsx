'use client'

// BETA M512 s1: the ?shine=a|b finish (see lib/shine.ts). Only reached when the param is set; the default FinishCard is
// the old one, unchanged. No per-frame React work: the glint is CSS on the card's own period/phase (CSS vars), and a
// moment re-keys one flare layer.

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { Card } from './game-board'
import type { Card as CardType } from './lib/data'
import type { Finish } from './lib/packets'
import { SHINE_CSS, glintTimer, parseShine, shineBase, type FlareKind, type ShineMode } from './lib/shine'
import { FRAME_CSS, frameUrls } from './lib/shine-frames'

let cached: { search: string; mode: ShineMode | null } | null = null
function snapshot(): ShineMode | null {
  const s = window.location.search
  if (!cached || cached.search !== s) cached = { search: s, mode: parseShine(s) }
  return cached.mode
}
const noSubscribe = () => () => {}

/** ?shine=a|b on the client; null during SSR and by default (= the old finish) */
export function useShine(): ShineMode | null {
  return useSyncExternalStore(noSubscribe, snapshot, () => null)
}

export function ShineCard({ card, finish, size, mode, flare, label }: {
  card: CardType; finish: Finish; size: 'sm' | 'md'; mode: ShineMode
  flare?: { kind: FlareKind; n: number } | null; label: string
}) {
  // the card's own timer, fixed for its life (a hand never pulses in sync)
  const [t] = useState(() => glintTimer(Math.random(), Math.random()))
  useEffect(() => {   // one <style> for the page, whichever surface (cards tab, deck, store, packets) shows a card first
    if (document.getElementById('m512-shine-css')) return
    const el = document.createElement('style'); el.id = 'm512-shine-css'; el.textContent = SHINE_CSS + FRAME_CSS; document.head.appendChild(el)
  }, [])
  const shiny = finish !== 'plain'
  const { where, pitch } = shineBase(mode)
  // s2: the border pitch (a1 / a2): a static groove + a lit-metal mask the card's own sweep runs through
  const fr = shiny && pitch ? frameUrls(pitch, finish as 'shimmer' | 'gleam', card.element) : null
  const style = {
    '--el': card.color, '--per': `${t.periodS}s`, '--del': `${t.delayS}s`, '--band': size === 'sm' ? '4px' : '6px',
    ...(fr ? { '--mf-groove': fr.groove, '--mf-lit': fr.lit, '--mo': size === 'sm' ? '2.33px' : '4px' } : {}),
  } as CSSProperties
  return (
    <div className={`mshine mshine-${finish}`} data-finish={finish} data-shine={where} data-pitch={pitch ?? undefined} data-moment={flare?.kind ?? ''}
      data-glint-period={t.periodS} key={flare && (flare.kind === 'play' || flare.kind === 'win') ? `m${flare.n}` : 'm'} style={style}>
      <Card card={card} size={size} />
      {shiny && <>
        <div className={`ms-layer ms-edge ${where === 'a' ? 'ms-ring' : ''}`} />
        <div className={`ms-layer ms-sweep ${where === 'a' ? 'ms-ring' : ''}`} data-ms-sweep />
        {fr && <><div className="mframe mframe-groove" /><div className="mframe mframe-lit" data-mframe={`${pitch}-${finish}-${card.element}`} /></>}
        {finish === 'gleam' && <span className="ms-spark" data-ms-spark />}
        <div className="ms-layer ms-flare ms-hover" />
        {flare && <div key={flare.n} className="ms-layer ms-flare" data-flare={flare.kind} />}
        <span className={`absolute z-[5] -top-1.5 left-1/2 -translate-x-1/2 px-1.5 rounded-full font-display font-semibold whitespace-nowrap text-black ms-plate ms-plate-${finish} ${size === 'sm' ? 'text-[8px]' : 'text-[10px]'}`}
          data-finish-badge={finish}>
          {label}
        </span>
      </>}
    </div>
  )
}
