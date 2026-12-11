'use client'

import { useState, useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { DealLayer } from './deal-layer'   // BETA M490
import { publishTable, tableViewOf } from './lib/table3d-store'   // BETA M490 FIX: the 3D table draws the piles
import { Card as CardType, ELEMENTS } from './lib/data'

function useIsMobile() {
  const [mobile, setMobile] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    setMobile(mq.matches)
    const handler = (e: MediaQueryListEvent) => setMobile(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return mobile
}
import { GameState, Player, findBestSets, getAvailableDiscardPiles, canCallMagii } from './lib/engine'
import { getMagiiAudio } from './lib/audio'
import { getSpiritImage, getRuneImage } from './lib/card-art'
import { CardBack2, BACK_DIMS, CardFace2, useCards2 } from './card-face2'
import { PhoneTable } from './phone-table'
import { lastMoves } from './lib/log-view'
import { sortHandIntoSets, layoutHand, spreadHand, choiceSlotIdx, handIdxWithoutChoice } from './lib/hand-groups'
import { tallyAt } from './lib/feel2'

// --- Hand sorting: lib/hand-groups sortHandIntoSets (M387: set stacks, then partial-group stacks (s1b), then true singles) ---

const SET_COLORS = {
  triad: '#d4a843',
  spectrum: '#8b5cf6',
}

// --- Physical Card on Table ---

export function Card({
  card, selected, onClick, size = 'md', faceDown,
}: {
  card?: CardType | null
  selected?: boolean
  onClick?: () => void
  size?: 'sm' | 'md' | 'lg'
  faceDown?: boolean
}) {
  // M359 s2: the new face (DEFAULT ON since Alex 12-03; ?cards2=0 = the old card, unchanged).
  const cards2 = useCards2()
  const dimMap = { sm: 'w-14 h-[76px]', md: 'w-[96px] h-[132px]', lg: 'w-[160px] h-[220px]' }
  const dims = dimMap[size]
  const spiritSize = { sm: 52, md: 80, lg: 140 }[size]
  const runeSize = { sm: 20, md: 30, lg: 44 }[size]
  const runeSizeBtm = { sm: 16, md: 25, lg: 38 }[size]
  const pad = { sm: 'p-1.5', md: 'p-1.5', lg: 'p-2.5' }[size]

  if ((faceDown || !card) && cards2.on) return <CardBack2 {...BACK_DIMS[size]} radius={6} className="card-shadow" />
  if (faceDown || !card) {
    const mSize = { sm: 20, md: 32, lg: 44 }[size]
    const orbSize = { sm: 10, md: 16, lg: 24 }[size]
    const orbRadius = { sm: 16, md: 26, lg: 38 }[size]
    const mFont = { sm: '8px', md: '12px', lg: '16px' }[size]
    const orbs = [
      { element: 'mana', angle: -90 },   // top
      { element: 'storm', angle: 0 },     // right
      { element: 'earth', angle: 90 },    // bottom
      { element: 'water', angle: 180 },   // left
    ]
    return (
      <div className={`${dims} rounded-md card-shadow bg-[#15121e] border border-[#2a2540] flex items-center justify-center`}
        style={{ background: 'radial-gradient(ellipse at center, #1a1628 0%, #0e0c18 70%)' }}>
        <div className="relative flex items-center justify-center"
          style={{ width: `${orbRadius * 2 + orbSize}px`, height: `${orbRadius * 2 + orbSize}px` }}>
          {/* Element orbs circling */}
          {orbs.map(({ element, angle }) => {
            const rad = (angle * Math.PI) / 180
            const x = Math.cos(rad) * orbRadius
            const y = Math.sin(rad) * orbRadius
            return (
              <img
                key={element}
                src={`/magii/elements-sm/${element}.png`}
                alt={element}
                className="absolute rounded-full pointer-events-none"
                style={{
                  width: `${orbSize}px`,
                  height: `${orbSize}px`,
                  left: '50%',
                  top: '50%',
                  transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
                  opacity: 0.5,
                  filter: 'drop-shadow(0 0 3px rgba(139,92,246,0.3))',
                }}
              />
            )
          })}
          {/* Center M */}
          <div className="rounded-full border border-gold/25 flex items-center justify-center"
            style={{ width: `${mSize}px`, height: `${mSize}px`, background: 'radial-gradient(circle, #1e1a30, transparent)' }}>
            <span className="text-gold/40 font-display font-bold" style={{ fontSize: mFont }}>M</span>
          </div>
        </div>
      </div>
    )
  }

  if (cards2.on) return <CardFace2 card={card} selected={selected} onClick={onClick} size={size} coins={cards2.coins} />

  const el = ELEMENTS[card.element]
  const spiritSrc = getSpiritImage(card.spirit, card.element)
  const runeSrc = getRuneImage(card.rune)

  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      onMouseEnter={() => { if (onClick) getMagiiAudio().play('card-hover') }}
      className={`${dims} rounded-lg card-shadow transition-all duration-150 flex flex-col overflow-hidden relative group
        ${selected ? 'scale-105 -translate-y-1' : ''}
        ${onClick ? 'hover:-translate-y-0.5 hover:brightness-110 cursor-pointer' : ''}`}
      style={{
        boxShadow: selected
          ? `0 4px 16px ${el.color}40, 0 0 12px ${el.color}20`
          : `0 2px 8px rgba(0,0,0,0.5), inset 0 0 0 1px ${el.color}18`,
        border: `1.5px solid ${selected ? `${el.color}70` : `${el.color}25`}`,
        background: `linear-gradient(160deg, ${el.color}12 0%, #0c0a16 40%, #0c0a16 100%)`,
      }}
    >
      {/* Element color top edge */}
      <div className="h-[2px] w-full shrink-0" style={{ background: `linear-gradient(90deg, transparent, ${el.color}, transparent)` }} />

      {/* Spirit art — centered */}
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
        <img
          src={spiritSrc}
          alt={card.spirit}
          className="pointer-events-none select-none"
          style={{
            width: `${spiritSize}px`,
            height: `${spiritSize}px`,
            objectFit: 'cover',
            opacity: 0.9,
            maskImage: 'radial-gradient(ellipse 52% 50% at 50% 50%, black 55%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(ellipse 52% 50% at 50% 50%, black 55%, transparent 100%)',
          }}
        />
      </div>

      {/* Corner overlays */}
      <div className={`relative z-10 flex-1 flex flex-col justify-between ${pad}`}>
        {/* Top left: rune */}
        <div className="flex items-start justify-start">
          <img
            src={runeSrc}
            alt={card.rune}
            className="drop-shadow-lg"
            style={{ width: `${runeSize}px`, height: `${runeSize}px` }}
          />
        </div>

        {/* Bottom right: rune (rotated) */}
        <div className="flex items-end justify-end">
          <img
            src={runeSrc}
            alt={card.rune}
            className="drop-shadow-lg"
            style={{
              width: `${runeSizeBtm}px`,
              height: `${runeSizeBtm}px`,
              transform: 'rotate(180deg)',
            }}
          />
        </div>
      </div>

      {/* Bottom edge glow */}
      <div className="h-[2px] w-full shrink-0" style={{ background: `linear-gradient(90deg, transparent, ${el.color}60, transparent)` }} />
    </button>
  )
}

// --- Draw Pile (center of table) ---

const ELEMENT_ORBS = [
  { element: 'mana', angle: -90 },
  { element: 'storm', angle: 0 },
  { element: 'earth', angle: 90 },
  { element: 'water', angle: 180 },
]

function DrawPile({ count, onClick, canDraw }: { count: number; onClick: () => void; canDraw: boolean }) {
  const cards2 = useCards2()
  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        onClick={onClick}
        disabled={!canDraw || count === 0}
        data-testid="magii-draw"
        className="relative group disabled:cursor-default"
      >
        {/* Stacked cards effect */}
        <div className="absolute top-0.5 left-0.5 w-[72px] h-[100px] rounded-md bg-[#0d0b14] border border-[#1e1a2e]" />
        <div className="absolute top-[3px] left-[3px] w-[72px] h-[100px] rounded-md bg-[#100e18] border border-[#1e1a2e]" />
        {cards2.on ? (
          // M359 s3: the cards2 back (cursive M) on the draw pile, the count under the M
          <CardBack2 w={72} h={100} className={canDraw ? 'group-hover:brightness-125 transition' : ''}>
            <span className="absolute inset-x-0 bottom-1.5 text-center text-[10px] text-text-faint">{count}</span>
          </CardBack2>
        ) : (
        <div className={`relative w-[72px] h-[100px] rounded-md border border-[#2a2540] flex flex-col items-center justify-center
          ${canDraw ? 'group-hover:border-gold/40 transition-colors' : ''}`}
          style={{ background: 'radial-gradient(ellipse at center, #1a1628 0%, #0e0c18 70%)' }}>
          {/* Orbs + M */}
          <div className="relative w-[52px] h-[52px] flex items-center justify-center">
            {ELEMENT_ORBS.map(({ element, angle }) => {
              const rad = (angle * Math.PI) / 180
              const x = Math.cos(rad) * 20
              const y = Math.sin(rad) * 20
              return (
                <img
                  key={element}
                  src={`/magii/elements-sm/${element}.png`}
                  alt={element}
                  className="absolute rounded-full pointer-events-none"
                  style={{
                    width: '12px', height: '12px',
                    left: '50%', top: '50%',
                    transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
                    opacity: 0.5,
                    filter: 'drop-shadow(0 0 2px rgba(139,92,246,0.3))',
                  }}
                />
              )
            })}
            <div className="w-7 h-7 rounded-full border border-gold/25 flex items-center justify-center"
              style={{ background: 'radial-gradient(circle, #1e1a30, transparent)' }}>
              <span className="text-gold/40 text-[11px] font-display font-bold">M</span>
            </div>
          </div>
          <span className="text-[10px] text-text-faint mt-0.5">{count}</span>
        </div>
        )}
      </button>
      {canDraw && (
        <span className="text-[9px] text-text-faint/60">Draw</span>
      )}
    </div>
  )
}

// --- Opponent Seat (across the table) ---

function OpponentSeat({
  player, seatIdx, isActive, canTakeDiscard, onTakeDiscard,
}: {
  player: Player
  /** M401 s5: the chair's index, so the tutorial coach can light one regular's pile (same testid as the phone) */
  seatIdx: number
  isActive: boolean
  canTakeDiscard: boolean
  onTakeDiscard: () => void
}) {
  const cards2 = useCards2()
  const discardTop = player.discardPile.length > 0
    ? player.discardPile[player.discardPile.length - 1]
    : null

  return (
    <div className={`flex flex-col items-center gap-2 ${isActive ? 'relative magii-active-opponent' : ''}`}>
      {/* Name plate */}
      <div className={`px-3 py-1 rounded-full text-xs font-display font-semibold transition-all
        ${isActive
          ? 'bg-gold/15 text-gold border border-gold/30'
          : 'bg-black/20 text-text-dim border border-white/5'
        }`}>
        {/* A live person, not a regular. Worth a mark of its own: the whole point of the
            table is knowing which of these chairs holds a friend, and once a drop hands a
            hand back to an NPC mid-game the name alone stops telling you. */}
        {player.isHuman && (
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400/80 mr-1.5 align-middle"
            title="playing with you" />
        )}
        {player.name}
        {player.doubled && <span className="text-gold text-[9px] ml-1.5">2x</span>}
        {isActive && <span className="text-gold/60 text-[9px] ml-1.5 animate-pulse">...</span>}
      </div>

      {/* Hand — face-down cards (desktop); M490 FIX s2: under ?table3d=1 the 3D table draws it and this goes see-through */}
      <div className="hidden md:flex gap-[3px]" data-m490-opp-hand>
        {player.hand.map((_, i) => cards2.on ? <CardBack2 key={i} w={22} h={32} radius={3} /> : (
          <div key={i} className="w-[22px] h-[32px] rounded-[3px] border border-[#2a2540] flex items-center justify-center"
            style={{ background: 'radial-gradient(ellipse at center, #1a1628, #0e0c18)' }}>
            <span className="text-gold/20 text-[6px] font-display font-bold">M</span>
          </div>
        ))}
      </div>
      {/* Hand — card count (mobile) */}
      <span className="md:hidden text-[9px] text-text-faint/40 font-display">{player.hand.length} cards</span>

      {/* Discard pile — clickable during draw phase */}
      <div className="flex flex-col items-center gap-1" data-testid="m376-seat-discard" data-seat={seatIdx}>
        <span className="text-[8px] text-text-faint/40 font-display">Discard</span>
        {discardTop ? (
          <Card
            card={discardTop}
            size="sm"
            onClick={canTakeDiscard ? onTakeDiscard : undefined}
            selected={canTakeDiscard}
          />
        ) : (
          <div className="w-14 h-[76px] rounded-md border border-dashed border-white/5" />
        )}
      </div>
    </div>
  )
}

// --- Player's Hand Area (bottom of table) ---

function PlayerArea({
  player, isDrawPhase, isDiscardPhase,
  onDiscard, onCallMagii, npcProcessing,
}: {
  player: Player
  isDrawPhase: boolean
  isDiscardPhase: boolean
  onDiscard: (idx: number) => void
  onCallMagii: () => void
  npcProcessing: boolean
}) {
  const discardTop = player.discardPile.length > 0
    ? player.discardPile[player.discardPile.length - 1]
    : null
  // M388 (Alex 12-03): the drawn / picked card (the engine pushes it 9th) waits in the CHOICE SLOT, centred between
  // the table pile and the hand; it is not in the hand until you discard a hand card instead of it.
  const pendingIdx = choiceSlotIdx(player.hand.length, isDiscardPhase)
  const handIdx = handIdxWithoutChoice(player.hand.length, pendingIdx)
  const pendCard = pendingIdx !== null ? player.hand[pendingIdx] : null
  const melds = sortHandIntoSets(player.hand, handIdx)
  const activeSetTypes = [...new Set(melds.stacks.map(g => g.set).filter(Boolean))] as ('triad' | 'spectrum')[]
  // M368 s2: phones hold the full-size card too (the 56 px one was too small to read or tap); the fan overlaps more.
  const cardSize = 'md'
  const handComplete = isDiscardPhase && canCallMagii(player)

  // Tap-to-lift, tap-again (or the Discard button) to discard (works on touch + mouse).
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  useEffect(() => { setSelectedIdx(null) }, [player.hand.length, isDiscardPhase])
  const confirmDiscard = (originalIdx: number) => {
    if (!isDiscardPhase) return
    onDiscard(originalIdx)
    setSelectedIdx(null)
  }
  const handleCardClick = (originalIdx: number) => {
    if (isDiscardPhase && selectedIdx === originalIdx) {
      confirmDiscard(originalIdx)
    } else {
      setSelectedIdx(prev => (prev === originalIdx ? null : originalIdx))
    }
  }

  // M387: the hand as melds, each card over the one before (a stack shows a quarter, a quarter, a half of its top
  // card; a loose card a half; the last card whole). Same layout as the phone table, at the full card size.
  const cardW = 96, cardH = 132, STEP_Y = 8
  // M414 (Alex 12-04): at a desktop width (>= 1024) the hand spreads evenly across the free width (gap capped at
  // HAND_MAX_GAP); cards overlap only when they do not fit. Narrower desktop widths keep the M387 meld overlap.
  const handBoxRef = useRef<HTMLDivElement>(null)
  const [handAvail, setHandAvail] = useState(0)
  useEffect(() => {
    const el = handBoxRef.current
    if (!el) return
    const mq = window.matchMedia('(min-width: 1024px)')
    const upd = () => setHandAvail(mq.matches ? el.clientWidth : 0)
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el); mq.addEventListener('change', upd)
    return () => { ro.disconnect(); mq.removeEventListener('change', upd) }
  }, [])
  const stacked = layoutHand(melds, cardW)
  const spread = handAvail > 0 ? spreadHand(stacked, cardW, handAvail, HAND_MAX_GAP) : null
  const lay = spread ?? stacked
  const slotOf = new Map(lay.slots.map((sl, n) => [sl.i, { ...sl, n }]))
  // M401 s5: each card knows its set (the coach lights the Triad's cards; the 3 px bar alone is too thin to ring)
  const meldOf = new Map(melds.stacks.flatMap(g => g.idx.map(i => [i, g.set ?? ''] as const)))

  return (
    <div className="flex flex-col items-center gap-2 md:gap-4 w-full">
      {/* Discard pile + status area */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3 md:gap-6 w-full">
        {/* Your discard pile */}
        <div className="flex flex-col items-center gap-1 justify-self-end" data-testid="magii-my-discard" data-count={player.discardPile.length}>
          <span className="text-[9px] text-text-faint/40 font-display">Discard</span>
          {discardTop ? (
            <Card card={discardTop} size="sm" />
          ) : (
            <div className="w-14 h-[76px] rounded-md border border-dashed border-white/5" />
          )}
        </div>

        {/* M388 choice slot: centred, the space held even when empty so the hand does not jump on a draw */}
        <div className="flex flex-col items-center gap-1" data-testid="m376-pending-slot" style={{ width: cardW, minHeight: cardH + 18 }}>
          <span className="text-[9px] text-gold/60 font-display tracking-wider uppercase">{pendCard ? 'Pending' : '\u00a0'}</span>
          {pendCard ? (
            <div data-testid="magii-pending-card" data-card={pendCard.id}
              className={`relative magii-card-enter transition-all duration-150 ease-out ${selectedIdx === pendingIdx ? '-translate-y-3 scale-[1.08]' : 'hover:-translate-y-1'}`}>
              <Card card={pendCard} size={cardSize} selected={selectedIdx === pendingIdx} onClick={() => handleCardClick(pendingIdx!)} />
              {selectedIdx === pendingIdx && (
                <div className="absolute -top-5 left-1/2 -translate-x-1/2 z-40 pointer-events-none whitespace-nowrap">
                  <span className="text-[9px] font-display text-gold bg-black/70 px-1.5 py-0.5 rounded">tap to discard</span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-white/5" style={{ width: cardW, height: cardH }} />
          )}
        </div>

        {/* Turn prompts + Call Magii (+ M388 Discard) */}
        <div className="flex flex-col items-center gap-1.5 min-w-[80px] md:min-w-[140px] justify-self-start">
          {isDrawPhase && !npcProcessing && (
            <span className="text-[11px] text-gold/60 font-display animate-pulse">Draw a card...</span>
          )}
          {isDiscardPhase && (
            <>
              <button
                data-testid="m376-call"
                onClick={onCallMagii}
                title={handComplete
                  ? 'Bank this hand and end the round'
                  : 'Your hand may be incomplete — calling wrong costs −50'}
                className={`px-5 py-3 md:px-4 md:py-1.5 rounded-lg font-display font-bold text-sm transition-all
                  ${handComplete
                    ? 'bg-gold text-black shadow-lg shadow-gold/30 hover:brightness-110 magii-glow'
                    : 'bg-black/30 border border-white/10 text-text-faint hover:border-gold/30 hover:text-text-dim'}`}
              >
                Call Magi
              </button>
              {selectedIdx !== null && (
                <button data-testid="m388-discard" onClick={() => confirmDiscard(selectedIdx)}
                  className="px-5 py-2 md:px-4 md:py-1.5 rounded-lg font-display font-bold text-sm bg-black/50 border border-gold/50 text-gold hover:brightness-110">
                  Discard
                </button>
              )}
              <span className="text-[10px] text-text-faint/50 font-display">
                {handComplete ? 'complete — or push for more' : 'or discard a card'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Your Hand — fanned, overlapping, lifts on hover/tap */}
      <div ref={handBoxRef} className="flex flex-col items-center gap-1.5 w-full">
        <span className="text-[9px] text-text-faint/30 font-display tracking-widest uppercase">
          Your Hand ({handIdx.length})
        </span>
        <div className="relative" data-testid="m387-hand" data-spread={spread ? spread.step - cardW : ''} style={{ width: lay.width, height: cardH + 2 * STEP_Y, marginTop: 24 }}>
          {/* a set's colour bar; a partial group (M387 s1b, set null) gets the marker but no bar */}
          {melds.stacks.map((g, gi) => (
            <div key={`bar${gi}`} data-testid="m376-group" data-size={g.idx.length} data-set={g.set ?? ''}
              className="absolute h-[3px] rounded-full pointer-events-none"
              style={{ left: slotOf.get(g.idx[0])!.x, width: slotOf.get(g.idx[g.idx.length - 1])!.x - slotOf.get(g.idx[0])!.x + cardW, top: -7, background: g.set ? SET_COLORS[g.set] : 'transparent', opacity: 0.85 }} />
          ))}
          {lay.slots.map(sl => {
            const isSelected = selectedIdx === sl.i
            const card = player.hand[sl.i]
            return (
              <div
                key={card.id}
                data-testid="magii-hand-card"
                data-idx={sl.i}
                data-card={card.id}
                data-depth={sl.depth}
                data-meld={meldOf.get(sl.i) ?? ''}
                className={`absolute magii-card-enter transition-all duration-150 ease-out
                  hover:-translate-y-2 ${isSelected ? '-translate-y-4 scale-[1.12]' : ''}`}
                style={{ left: sl.x, top: spread ? STEP_Y : sl.depth * STEP_Y, zIndex: isSelected ? 40 : 10 + slotOf.get(sl.i)!.n }}
              >
                <Card
                  card={card}
                  size={cardSize}
                  selected={isSelected}
                  onClick={() => handleCardClick(sl.i)}
                />
                {/* Two-step discard hint on the lifted card */}
                {isSelected && isDiscardPhase && (
                  <div className="absolute -top-5 left-1/2 -translate-x-1/2 z-40 pointer-events-none whitespace-nowrap">
                    <span className="text-[9px] font-display text-gold bg-black/70 px-1.5 py-0.5 rounded">
                      tap to discard
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
        {/* Set legend */}
        {activeSetTypes.length > 0 && (
          <div className="flex gap-3 mt-0.5">
            {activeSetTypes.map(t => (
              <div key={t} className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: SET_COLORS[t], opacity: 0.7 }} />
                <span className="text-[8px] text-text-faint/40 font-display">{t}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// --- Game Log (bottom left) ---
// M414 (Alex 12-04): a TURN COUNTER over the last 3 moves, newest brightest, the oldest dullest.

/** M414: the hand's widest gap between cards on desktop (px) */
const HAND_MAX_GAP = 72

function GameLog({ log, turn }: { log: string[]; turn: number }) {
  const recent = lastMoves(log)
  return (
    // sits above the hand row (bottom ~170 px of the table): the M414 spread hand reaches the table's left edge.
    // M543 s3: high enough that a set's colour bar over the hand (7 px above the cards) clears the last line
    <div className="absolute bottom-[214px] left-4 md:left-6 max-w-[300px] pointer-events-none z-10" data-testid="magii-log">
      <p className="text-[13px] font-display font-bold tracking-wider text-gold/80 mb-1" data-testid="magii-log-turn">Turn {turn}</p>
      {recent.map((m, i) => (
        <p key={log.length - recent.length + i} data-testid="magii-log-move" className="text-[11px] leading-snug text-text-dim" style={{ opacity: m.opacity }}>
          {m.msg}
        </p>
      ))}
    </div>
  )
}

// --- Game Over Overlay ---

export function GameOverOverlay({ state, onPlayAgain, marksDelta, walletBalance, seat = 0, unit = 'Marks', countUp = false }: {
  state: GameState; onPlayAgain: () => void; marksDelta?: number; walletBalance?: number; unit?: string
  /** feel2: the scores count up row by row and the winner's row lands last with a pop. */
  countUp?: boolean
  /** Which chair is the reader's. Everyone at a networked table is `isHuman`, so the seat
   *  index is the only thing that can answer "did I win" — asking `isHuman` would show
   *  Victory! to all four players at once. */
  seat?: number
}) {
  const winner = state.winner !== null ? state.players[state.winner] : null
  const playerSets = state.players.map(p => findBestSets(p.hand))
  const caller = state.calledBy !== null ? state.players[state.calledBy] : null
  const falseCallerIdx = state.scores.findIndex(s => s === -50)
  const falseCaller = falseCallerIdx >= 0 ? state.players[falseCallerIdx] : null
  const [t, setT] = useState(countUp ? 0 : 1e9)
  useEffect(() => {
    if (!countUp) return
    const t0 = performance.now()
    let raf = 0
    const step = () => { const e = performance.now() - t0; setT(e); if (e < 2000) raf = requestAnimationFrame(step) }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [countUp])
  const rowStart = (i: number) => 250 + i * 180
  const settled = t >= rowStart(3) + 700

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 px-4 magii-game-over">
      <div className="bg-[#13111d] rounded-xl p-5 md:p-8 max-w-lg w-full border border-[#2a2540] magii-modal-content">
        <p className="font-display text-3xl font-bold text-text text-center mb-1">
          {state.winner === seat ? 'Victory!' : `${winner?.name} wins!`}
        </p>
        <p className="text-text-faint text-xs text-center mb-6">
          {falseCaller
            ? `${falseCallerIdx === seat ? 'You call' : `${falseCaller.name} calls`} Magi too soon. −50!`   /* lark 12-06a :206 MAIN (M528) */
            : caller
            ? `${state.calledBy === seat ? 'You' : caller.name} completed three sets first.`
            : 'The deck ran out — most points wins.'}
        </p>
        <div className="space-y-2">
          {state.players.map((p, i) => (
            <div key={i} data-testid="magi-tally-row" className={`flex items-center justify-between px-4 py-2.5 rounded-lg transition-all duration-300
              ${i === state.winner && settled ? 'bg-gold/10 border border-gold/25' : 'bg-black/20 border border-white/5'}
              ${countUp && i === state.winner && settled ? 'scale-[1.04] shadow-lg shadow-gold/20' : ''}`}>
              <div>
                <span className="font-display font-semibold text-text text-sm">{p.name}</span>
                {p.doubled && <span className="text-gold text-[10px] ml-2">2x</span>}
                {i === state.calledBy && (
                  <span className="text-gold text-[9px] ml-2 font-display uppercase tracking-wide">Magii</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                {playerSets[i] && (
                  <div className="flex gap-1">
                    {playerSets[i]!.map((s, j) => (
                      <span key={j} className="text-[9px] px-1.5 py-0.5 rounded bg-black/30 border border-white/5 text-text-faint">
                        {s.type}
                      </span>
                    ))}
                  </div>
                )}
                <span className="font-display font-bold text-lg" style={{ color: i === state.winner ? '#d4a843' : undefined }}>
                  {countUp ? tallyAt(state.scores[i], t, rowStart(i), 700) : state.scores[i]}
                </span>
              </div>
            </div>
          ))}
        </div>
        {marksDelta !== undefined && (
          <div className="mt-4 text-center">
            <span className={`font-display text-sm ${marksDelta >= 0 ? 'text-[#d4a843]' : 'text-red-400/80'}`}>
              {marksDelta >= 0 ? `+${marksDelta}` : marksDelta} {unit}
            </span>
            {walletBalance !== undefined && (
              <span className="text-text-faint/40 text-[10px] ml-2">⬡ {walletBalance} in purse</span>
            )}
          </div>
        )}
        <button onClick={onPlayAgain}
          className="mt-4 w-full py-3 rounded-lg bg-gold text-white font-display font-semibold hover:bg-gold-dim transition-colors shadow-lg shadow-gold/20">
          Play Again
        </button>
        {/* The table's seed. Quiet on purpose — it means nothing to most players, and
            everything to anyone reporting a hand that went wrong, because this deals the
            exact same table again. */}
        <p className="mt-3 text-center text-text-faint/40 text-[10px] font-mono tracking-wider select-all">
          table {state.seed}
        </p>
      </div>
    </div>
  )
}

// --- Volume Control ---

function VolumeControl() {
  const audio = getMagiiAudio()
  const [open, setOpen] = useState(false)
  useSyncExternalStore(
    (cb) => audio.subscribe(cb),
    () => `${audio.muted}-${JSON.stringify(audio.volumes)}`
  )

  const vols = audio.volumes
  const sliders: { key: 'music' | 'sfx' | 'ambient'; label: string }[] = [
    { key: 'music', label: 'Music' },
    { key: 'sfx', label: 'Effects' },
    { key: 'ambient', label: 'Ambience' },
  ]

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-7 h-7 flex items-center justify-center rounded-md bg-black/30 border border-white/5 text-text-faint hover:text-text-dim hover:border-white/10 transition-colors"
        title={audio.muted ? 'Sound off' : 'Sound on'}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 5L6 9H2v6h4l5 4V5z" />
          {!audio.muted && <path d="M15.54 8.46a5 5 0 010 7.07" />}
          {audio.muted && <><line x1="22" y1="9" x2="16" y2="15" /><line x1="16" y1="9" x2="22" y2="15" /></>}
        </svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1.5 bg-[#13111d]/95 backdrop-blur-sm rounded-lg p-3 border border-white/8 w-40 z-50">
          <button
            onClick={() => audio.toggleMute()}
            className={`w-full text-left text-[10px] font-display font-semibold mb-2.5 transition-colors
              ${audio.muted ? 'text-red-400/70' : 'text-text-dim'}`}
          >
            {audio.muted ? 'Unmute' : 'Mute'}
          </button>
          {sliders.map(({ key, label }) => (
            <div key={key} className="mb-2 last:mb-0">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[9px] text-text-faint">{label}</span>
                <span className="text-[8px] text-text-faint/50">{Math.round(vols[key] * 100)}</span>
              </div>
              <input
                type="range" min="0" max="100" value={Math.round(vols[key] * 100)}
                onChange={e => audio.setVolume(key, parseInt(e.target.value) / 100)}
                className="magii-slider w-full"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// --- Main Game Board (Table Layout) ---

export function GameBoard({
  state, onDrawDeck, onDrawDiscard, onDiscard, onCallMagii,
  npcProcessing, npcAction, turnFlashKey, seat = 0, playerName = 'You', phoneMenu, place,
}: {
  state: GameState
  /** M392 s2: the tavern this table sits in, shown on the phone table (desktop shows it in the page header) */
  place?: { label: string; accent: string; id: string } | null
  onDrawDeck: () => void
  onDrawDiscard: (targetId: number) => void
  onDiscard: (cardIdx: number) => void
  onCallMagii: () => void
  npcProcessing?: boolean
  npcAction?: string
  turnFlashKey?: number
  /** Which chair is yours. A networked table can seat you anywhere, and you always want to
   *  be looking at your own hand — so the table is ROTATED around you rather than the layout
   *  changing. Everything below is expressed relative to this. */
  seat?: number
  /** M376: the phone table shows your name top-left and these items behind its menu button. */
  playerName?: string
  phoneMenu?: ReactNode
}) {
  // M376: phones get their own table (Alex 12-02 doodle); the desktop layout below is unchanged.
  const isMobile = useIsMobile()
  const human = state.players[seat]
  const isPlayerTurn = state.currentPlayer === seat && state.phase === 'playing'
  const isDrawPhase = isPlayerTurn && state.turnPhase === 'draw'
  const isDiscardPhase = isPlayerTurn && state.turnPhase === 'discard'

  // The other three, in seating order starting to your left — so the person on your left is
  // on your left for both of you, which is what makes "took from Bo's discard" legible.
  const opponents = [1, 2, 3].map(k => (seat + k) % 4)

  // Which opponent discard piles can be taken from
  const availableDiscards = isDrawPhase ? getAvailableDiscardPiles(state, seat) : []
  // BETA M490 FIX: the 3D table (?table3d=1, desktop) draws the piles and turns the camera from this (a no-op without it)
  const availKey = availableDiscards.join()
  useEffect(() => { publishTable(tableViewOf(state, seat, availableDiscards)) }, [state, seat, availKey])   // eslint-disable-line react-hooks/exhaustive-deps

  if (isMobile) {
    return (
      <PhoneTable state={state} seat={seat} onDrawDeck={onDrawDeck} onDrawDiscard={onDrawDiscard} onDiscard={onDiscard}
        onCallMagii={onCallMagii} npcProcessing={!!npcProcessing} npcAction={npcAction} turnFlashKey={turnFlashKey}
        playerName={playerName} menu={<>{phoneMenu}<VolumeControl /></>} place={place} />
    )
  }

  return (
    <div className="magii-table relative rounded-2xl overflow-hidden min-h-[calc(100dvh-5rem)] md:min-h-[720px] flex flex-col">
      {/* Table surface layers */}
      <div className="magii-table-circuits" />
      <div className="magii-table-nodes" />
      <div className="magii-table-rune" />
      <div className="magii-table-edge" />

      {/* Volume control */}
      <div className="absolute top-2 left-2 md:top-3 md:left-4 z-20">
        <VolumeControl />
      </div>

      {/* Your turn flash */}
      {turnFlashKey !== undefined && turnFlashKey > 0 && (
        <div key={turnFlashKey} className="absolute inset-0 pointer-events-none rounded-2xl magii-your-turn z-30" />
      )}

      {/* NPC action toast */}
      {npcAction && (
        <div className="absolute top-[38%] left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="magii-toast px-4 py-2 rounded-lg bg-black/60 backdrop-blur-sm border border-white/10">
            <span className="text-[11px] text-text-dim font-display">{npcAction}</span>
          </div>
        </div>
      )}

      {/* --- Table Layout --- */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-between py-3 px-2 md:py-6 md:px-8">

        {/* Opponents across the table */}
        <div data-magi-opps className="flex items-start justify-center gap-3 md:gap-12 w-full">
          {opponents.map(i => (
            <OpponentSeat
              key={i}
              player={state.players[i]}
              seatIdx={i}
              isActive={state.currentPlayer === i && state.phase === 'playing'}
              canTakeDiscard={availableDiscards.includes(i)}
              onTakeDiscard={() => onDrawDiscard(i)}
            />
          ))}
        </div>

        {/* Center of table — Draw Pile */}
        <div data-magi-pile className="my-4">
          <DrawPile
            count={state.deck.length}
            onClick={onDrawDeck}
            canDraw={isDrawPhase}
          />
        </div>

        {/* Player area (bottom of table) */}
        <div className={`w-full ${npcProcessing ? 'magii-waiting' : ''}`}>
          <PlayerArea
            player={human}
            isDrawPhase={isDrawPhase}
            isDiscardPhase={isDiscardPhase}
            onDiscard={onDiscard}
            onCallMagii={onCallMagii}
            npcProcessing={!!npcProcessing}
          />
        </div>
      </div>

      {/* Game log */}
      <GameLog log={state.log} turn={state.turn} />

      {/* BETA M490: the deal at match start (3D table flag only for now) */}
      <DealLayer state={state} seat={seat} />
    </div>
  )
}
