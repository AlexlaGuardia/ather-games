'use client'

// BETA M512: the shiny finish (see lib/shine.ts), the default for every Shimmer / Gleam FinishCard since s3: variant A glint
// (frame band + plate) + the Filigree border (lib/shine-frames.ts). Plain cards never come here (the old plain card).
// No per-frame React work: the glint is CSS on the card's own period/phase (CSS vars), and a moment re-keys one flare layer.

import { useEffect, useState, type CSSProperties } from 'react'
import { Card } from './game-board'
import type { Card as CardType } from './lib/data'
import { SHINE_CSS, glintTimer, type FlareKind } from './lib/shine'
import { FRAME_CSS, frameUrls } from './lib/shine-frames'

export function ShineCard({ card, finish, size, flare, label }: {
  card: CardType; finish: 'shimmer' | 'gleam'; size: 'sm' | 'md'
  flare?: { kind: FlareKind; n: number } | null; label: string
}) {
  // the card's own timer, fixed for its life (a hand never pulses in sync)
  const [t] = useState(() => glintTimer(Math.random(), Math.random()))
  useEffect(() => {   // one <style> for the page, whichever surface (cards tab, deck, store, packets) shows a card first
    if (document.getElementById('m512-shine-css')) return
    const el = document.createElement('style'); el.id = 'm512-shine-css'; el.textContent = SHINE_CSS + FRAME_CSS; document.head.appendChild(el)
  }, [])
  // the Filigree border: a static groove + a lit-metal mask the card's own sweep runs through
  const fr = frameUrls(finish, card.element)
  const style = {
    '--el': card.color, '--per': `${t.periodS}s`, '--del': `${t.delayS}s`, '--band': size === 'sm' ? '4px' : '6px',
    '--mf-groove': fr.groove, '--mf-lit': fr.lit, '--mo': size === 'sm' ? '2.33px' : '4px',
  } as CSSProperties
  return (
    <div className={`mshine mshine-${finish}`} data-finish={finish} data-moment={flare?.kind ?? ''}
      data-glint-period={t.periodS} key={flare && (flare.kind === 'play' || flare.kind === 'win') ? `m${flare.n}` : 'm'} style={style}>
      <Card card={card} size={size} />
      <div className="ms-layer ms-edge ms-ring" />
      <div className="ms-layer ms-sweep ms-ring" data-ms-sweep />
      <div className="mframe mframe-groove" />
      <div className="mframe mframe-lit" data-mframe={`${finish}-${card.element}`} />
      {finish === 'gleam' && <span className="ms-spark" data-ms-spark />}
      <div className="ms-layer ms-flare ms-hover" />
      {flare && <div key={flare.n} className="ms-layer ms-flare" data-flare={flare.kind} />}
      <span className={`absolute z-[5] -top-1.5 left-1/2 -translate-x-1/2 px-1.5 rounded-full font-display font-semibold whitespace-nowrap text-black ms-plate ms-plate-${finish} ${size === 'sm' ? 'text-[8px]' : 'text-[10px]'}`}
        data-finish-badge={finish}>
        {label}
      </span>
    </div>
  )
}
