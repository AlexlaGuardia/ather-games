'use client'

// M359 s2: the new Magii card face, DEFAULT ON since Alex 12-03 (?cards2=0 = the old faces; &cardcoins=1 adds element coins).
// Full-bleed C (Living Light) art, R1 rune chips top-left + bottom-right, optional B element coins top-right + bottom-left.
// s3 (Alex 12-02): NO words on the face (the ELEMENT nameplate came off: the chips already say it, and the centred word
// was clipped in the overlapped hand). CardBack2 = the back: the old back's colours + a big cursive M.

import { useSyncExternalStore } from 'react'
import { Card as CardType, ELEMENTS } from './lib/data'
import { cardArt, chipSrc, emblemSrc, parseCards2, CURSIVE_M, type Cards2Flags } from './lib/card-face2'
import { getMagiiAudio } from './lib/audio'
import { useSleeve } from './lib/sleeve-client'
import { sleeveOf } from './lib/store'

// SSR + hydration render the default (new face, no coins), so a plain visitor never flashes the old card.
const DEFAULT: Cards2Flags = { on: true, coins: false }
let cached: { search: string; flags: Cards2Flags } | null = null
function snapshot(): Cards2Flags {
  const s = window.location.search
  if (!cached || cached.search !== s) cached = { search: s, flags: parseCards2(s) }
  return cached.flags
}
const noSubscribe = () => () => {}

/** Reads ?cards2 / &cardcoins once the page is on the client (the default during SSR, so hydration matches). */
export function useCards2(): Cards2Flags {
  return useSyncExternalStore(noSubscribe, snapshot, () => DEFAULT)
}

type Size = 'sm' | 'md' | 'lg'
const DIMS: Record<Size, { w: number; h: number; chip: number; coin: number; inset: number }> = {
  sm: { w: 56, h: 76, chip: 15, coin: 11, inset: 2.5 },
  md: { w: 96, h: 132, chip: 24, coin: 17, inset: 4 },
  lg: { w: 160, h: 220, chip: 38, coin: 28, inset: 6 },
}

export function CardFace2({ card, selected, onClick, size = 'md', coins }: {
  card: CardType
  selected?: boolean
  onClick?: () => void
  size?: Size
  coins: boolean
}) {
  const d = DIMS[size]
  const color = ELEMENTS[card.element].color
  const art = cardArt(card.spirit, card.element)
  const chip = chipSrc(card.rune)
  const coin = emblemSrc(card.element)
  const corner = (src: string, px: number, pos: React.CSSProperties, kind: 'chip' | 'coin') => (
    <img src={src} alt="" aria-hidden data-m359={kind} draggable={false}
      className="absolute pointer-events-none select-none"
      style={{ width: px, height: px, filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.85))', ...pos }} />
  )
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      onMouseEnter={() => { if (onClick) getMagiiAudio().play('card-hover') }}
      data-cards2={card.element}
      data-rune={card.rune}
      aria-label={`${card.element} ${card.rune} ${card.spirit}`}
      className={`rounded-lg card-shadow transition-all duration-150 overflow-hidden relative shrink-0
        ${selected ? 'scale-105 -translate-y-1' : ''}
        ${onClick ? 'hover:-translate-y-0.5 hover:brightness-110 cursor-pointer' : ''}`}
      style={{
        width: d.w, height: d.h,
        background: '#07060c',
        border: `1.5px solid ${selected ? color : `${color}66`}`,
        boxShadow: selected ? `0 4px 16px ${color}55, 0 0 12px ${color}30` : '0 2px 8px rgba(0,0,0,0.55)',
      }}
    >
      {art ? (
        <img src={art} alt="" aria-hidden draggable={false}
          className="absolute inset-0 w-full h-full pointer-events-none select-none"
          style={{ objectFit: 'cover' }} />
      ) : (
        // Placeholder until this creature's C art is made: the element's light + its seal, no creature.
        <div aria-hidden data-m359="placeholder" className="absolute inset-0 flex items-center justify-center"
          style={{ background: `radial-gradient(ellipse 70% 55% at 50% 42%, ${color}55 0%, ${color}18 45%, #07060c 80%)` }}>
          <img src={coin} alt="" draggable={false} className="pointer-events-none select-none"
            style={{ width: d.w * 0.46, height: d.w * 0.46, opacity: 0.4, marginTop: -d.h * 0.12 }} />
        </div>
      )}
      {/* gold hairline frame */}
      <div aria-hidden className="absolute pointer-events-none rounded-md"
        style={{ inset: d.inset * 0.6, border: '1px solid rgba(212,168,67,0.55)' }} />
      {corner(chip, d.chip, { left: d.inset, top: d.inset }, 'chip')}
      {corner(chip, d.chip, { right: d.inset, bottom: d.inset }, 'chip')}
      {coins && corner(coin, d.coin, { right: d.inset + 1, top: d.inset + 1 }, 'coin')}
      {coins && corner(coin, d.coin, { left: d.inset + 1, bottom: d.inset + 1 }, 'coin')}
    </button>
  )
}

export const BACK_DIMS: Record<Size, { w: number; h: number }> = { sm: { w: 56, h: 76 }, md: { w: 96, h: 132 }, lg: { w: 160, h: 220 } }

/** The cards2 BACK at any size (hand card, draw pile, an opponent's mini cards): the old back's colours (#1a1628 -> #0e0c18,
 *  #2a2540 rim), a gold hairline frame once it is big enough to hold one, and a big gold cursive M (CURSIVE_M) centred.
 *  No old flux-dev element orbs. children = overlays (the draw pile's count). */
export function CardBack2({ w, h, radius = 6, children, className = '' }: {
  w: number; h: number; radius?: number; children?: React.ReactNode; className?: string
}) {
  const mw = w * 0.8
  const glow = Math.max(1, w / 40)
  // M491 s1: the equipped SLEEVE colours the back (classic = the M359 back, unchanged)
  const sl = sleeveOf(useSleeve())
  return (
    <div data-m359="back" data-sleeve={sl.id} className={`relative overflow-hidden shrink-0 ${className}`}
      style={{ width: w, height: h, borderRadius: radius, border: `1px solid ${sl.edge}`,
        background: `radial-gradient(ellipse at center, ${sl.inner} 0%, ${sl.outer} 70%)` }}>
      {w >= 40 && (
        <div aria-hidden className="absolute pointer-events-none"
          style={{ inset: Math.max(2, w * 0.045), borderRadius: Math.max(2, radius - 2), border: `1px solid ${sl.ink}59` }} />
      )}
      <svg aria-hidden data-m359="cursive-m" viewBox={CURSIVE_M.viewBox} width={mw} height={mw * 992 / 1500}
        className="absolute pointer-events-none" style={{ left: (w - mw) / 2, top: (h - mw * 992 / 1500) / 2,
          filter: `drop-shadow(0 0 ${glow * 2}px ${sl.ink}73)` }}>
        <path transform="scale(1,-1)" d={CURSIVE_M.d} fill={sl.ink} />
      </svg>
      {children}
    </div>
  )
}
