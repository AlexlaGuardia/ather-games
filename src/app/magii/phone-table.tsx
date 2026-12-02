'use client'

// M376 (Alex 12-02 doodle, docs/looks/m376-2026-12-02/alex-doodle.jpg): the Magi match on a PHONE.
// Presentation + input flow only; the engine's rules and the hand it holds are untouched.
//   - your name + an avatar card top-left, a menu button top-right
//   - the three other discards around the table: across at the top, the two sides drawn landscape
//   - your discard in the middle, low
//   - the PENDING slot lower-left: the card you drew / picked waits there (engine-wise it is the
//     9th card, which the engine always pushes last), not in your hand. Tap a hand card or the
//     pending card twice to discard it; Call Magi tallies all nine. Before you draw, the slot is
//     the deck (tap to draw).
//   - your hand along the bottom in groups of three (lib/hand-groups, the game's own set rule),
//     each group stepped so the front card shows whole and the two behind show a strip each,
//     running off the bottom edge.

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import type { GameState, Player } from './lib/engine'
import { canCallMagii, getAvailableDiscardPiles } from './lib/engine'
import { groupHandInThrees } from './lib/hand-groups'
import { Card } from './game-board'
import { CardBack2, useCards2 } from './card-face2'

const MD_W = 96, MD_H = 132
const SET_COLORS = { triad: '#d4a843', spectrum: '#8b5cf6' }

/** An md card face drawn at `w` px wide (keeps the card's own art + layout, just scaled). */
function ScaledCard({ w, children }: { w: number; children: ReactNode }) {
  const k = w / MD_W
  return (
    <div style={{ width: w, height: Math.round(MD_H * k), position: 'relative' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, transform: `scale(${k})`, transformOrigin: '0 0' }}>{children}</div>
    </div>
  )
}

function DeckBack({ w }: { w: number }) {
  const cards2 = useCards2()
  const h = Math.round(MD_H * w / MD_W)
  if (cards2.on) return <CardBack2 w={w} h={h} radius={6} />
  return (
    <div className="rounded-md border border-[#2a2540] flex items-center justify-center"
      style={{ width: w, height: h, background: 'radial-gradient(ellipse at center, #1a1628 0%, #0e0c18 70%)' }}>
      <div className="w-8 h-8 rounded-full border border-gold/25 flex items-center justify-center"
        style={{ background: 'radial-gradient(circle, #1e1a30, transparent)' }}>
        <span className="text-gold/40 text-[13px] font-display font-bold">M</span>
      </div>
    </div>
  )
}

/** One other player's discard spot. `turn` = degrees (the side seats lie landscape). */
function SeatDiscard({ player, seatIdx, active, canTake, onTake, turn, w, style, where }: {
  player: Player; seatIdx: number; active: boolean; canTake: boolean; onTake: () => void
  turn: number; w: number; style: CSSProperties; where: 'left' | 'top' | 'right'
}) {
  const top = player.discardPile.at(-1) ?? null
  const h = Math.round(MD_H * w / MD_W)
  // a rotated card's footprint is h x w; the box below is that footprint so layout + hit-tests agree
  const boxW = turn ? h : w, boxH = turn ? w : h
  return (
    <div className="absolute flex flex-col items-center gap-1" style={style} data-testid="m376-seat-discard" data-where={where} data-seat={seatIdx}>
      <div className={`px-2 py-0.5 rounded-full text-[10px] font-display font-semibold whitespace-nowrap
        ${active ? 'bg-gold/15 text-gold border border-gold/30' : 'bg-black/30 text-text-dim border border-white/5'}`}>
        {player.isHuman && <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400/80 mr-1 align-middle" />}
        {player.name}
        {player.doubled && <span className="text-gold text-[9px] ml-1">2x</span>}
        <span className="text-text-faint/50 ml-1">{player.hand.length}</span>
      </div>
      <div style={{ width: boxW, height: boxH, position: 'relative' }}
        className={canTake ? 'rounded-md ring-2 ring-gold/60 magii-glow' : ''}>
        <div style={{ position: 'absolute', left: (boxW - w) / 2, top: (boxH - h) / 2, transform: turn ? `rotate(${turn}deg)` : undefined }}>
          {top ? (
            <ScaledCard w={w}><Card card={top} size="md" onClick={canTake ? onTake : undefined} selected={canTake} /></ScaledCard>
          ) : (
            <div className="rounded-md border border-dashed border-white/10" style={{ width: w, height: h }} />
          )}
        </div>
      </div>
    </div>
  )
}

export function PhoneTable({
  state, seat, onDrawDeck, onDrawDiscard, onDiscard, onCallMagii, npcProcessing, npcAction, turnFlashKey,
  playerName, menu,
}: {
  state: GameState; seat: number
  onDrawDeck: () => void; onDrawDiscard: (targetId: number) => void; onDiscard: (cardIdx: number) => void; onCallMagii: () => void
  npcProcessing: boolean; npcAction?: string; turnFlashKey?: number
  playerName: string; menu?: ReactNode
}) {
  const me = state.players[seat]
  const isPlayerTurn = state.currentPlayer === seat && state.phase === 'playing'
  const isDrawPhase = isPlayerTurn && state.turnPhase === 'draw'
  const isDiscardPhase = isPlayerTurn && state.turnPhase === 'discard'
  const availableDiscards = isDrawPhase ? getAvailableDiscardPiles(state, seat) : []
  const handComplete = isDiscardPhase && canCallMagii(me)
  // seating order from your left, as on desktop: left = next to play, across, right
  const [leftS, acrossS, rightS] = [1, 2, 3].map(k => (seat + k) % 4)

  // the drawn / picked card is the 9th, which the engine always pushes last
  const pendingIdx = isDiscardPhase && me.hand.length === 9 ? 8 : null
  const handIdx = useMemo(() => me.hand.map((_, i) => i).filter(i => i !== pendingIdx), [me.hand, pendingIdx])
  const groups = useMemo(() => groupHandInThrees(me.hand, handIdx), [me.hand, handIdx])

  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => { setSel(null) }, [me.hand.length, isDiscardPhase])
  const tapCard = (i: number) => {
    if (isDiscardPhase && sel === i) { onDiscard(i); setSel(null) } else setSel(p => (p === i ? null : i))
  }

  const [menuOpen, setMenuOpen] = useState(false)
  const [vw, setVw] = useState(390)
  useEffect(() => {
    const up = () => setVw(window.innerWidth)
    up(); window.addEventListener('resize', up)
    return () => window.removeEventListener('resize', up)
  }, [])

  // hand geometry: every group = a front card + a strip of each card behind it
  const CARD_W = 82
  const PAD = 8, GAP = 8
  const behind = groups.reduce((s, g) => s + g.idx.length - 1, 0)
  const free = vw - 2 * PAD - groups.length * CARD_W - (groups.length - 1) * GAP
  const strip = Math.max(12, Math.min(Math.round(CARD_W * 0.32), behind ? Math.floor(free / behind) : 0))
  const STEP_Y = 9  // each card behind sits a little lower, like the doodle
  const handW = groups.reduce((s, g) => s + CARD_W + (g.idx.length - 1) * strip, 0) + (groups.length - 1) * GAP
  let x0 = Math.round((vw - handW) / 2)
  const HAND_H = 104 // visible height of the hand band; the cards run ~20 px off the bottom

  const DISC_W = 64, PEND_W = 74
  const pendCard = pendingIdx !== null ? me.hand[pendingIdx] : null

  return (
    <div className="magii-table fixed inset-0 z-40 overflow-hidden" data-testid="m376-phone-table">
      <div className="magii-table-circuits" />
      <div className="magii-table-nodes" />
      <div className="magii-table-rune" />
      <div className="magii-table-edge" />
      {turnFlashKey !== undefined && turnFlashKey > 0 && (
        <div key={turnFlashKey} className="absolute inset-0 pointer-events-none magii-your-turn z-30" />
      )}

      {/* top-left: you */}
      <div className="absolute left-3 top-2 z-20 flex flex-col items-start gap-1" data-testid="m376-me">
        <span className="font-display text-[12px] text-text-dim max-w-[150px] truncate">{playerName}</span>
        <div className="w-[48px] h-[62px] rounded-md border border-gold/40 bg-[#15121e] flex items-center justify-center card-shadow">
          <div className="w-9 h-9 rounded-full border border-gold/50 flex items-center justify-center"
            style={{ background: 'radial-gradient(circle, #2a2240, #0e0c18)' }}>
            <span className="font-display font-bold text-gold/80 text-sm">{(playerName.trim()[0] ?? '?').toUpperCase()}</span>
          </div>
        </div>
      </div>

      {/* top-right: menu */}
      <div className="absolute right-3 top-3 z-50 flex flex-col items-end gap-1">
        <button onClick={() => setMenuOpen(o => !o)} aria-label="Menu" data-testid="m376-menu"
          className="w-10 h-10 rounded-md bg-black/40 border border-white/10 flex flex-col items-center justify-center gap-[4px]">
          <span className="block w-5 h-[2px] bg-text-dim rounded" /><span className="block w-5 h-[2px] bg-text-dim rounded" /><span className="block w-5 h-[2px] bg-text-dim rounded" />
        </button>
        <span className="text-[10px] text-text-faint/50 font-display">Turn {state.turn}</span>
        {menuOpen && (
          <div className="mt-1 min-w-[180px] rounded-lg bg-[#13111d]/95 backdrop-blur-sm border border-white/10 p-3 text-[12px] flex flex-col gap-2"
            onClick={e => { if ((e.target as HTMLElement).closest('a,button[data-closes]')) setMenuOpen(false) }}>
            {menu}
          </div>
        )}
      </div>

      {npcAction && (
        <div className="absolute top-[30%] left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="magii-toast px-4 py-2 rounded-lg bg-black/60 backdrop-blur-sm border border-white/10 whitespace-nowrap">
            <span className="text-[11px] text-text-dim font-display">{npcAction}</span>
          </div>
        </div>
      )}

      {/* the other three discards */}
      {[
        { s: acrossS, turn: 0, where: 'top' as const, style: { left: '50%', top: 64, transform: 'translateX(-50%)' } },
        { s: leftS, turn: 90, where: 'left' as const, style: { left: 8, top: 'calc(38% - 20px)' } },
        { s: rightS, turn: -90, where: 'right' as const, style: { right: 8, top: 'calc(38% - 20px)' } },
      ].map(o => (
        <SeatDiscard key={o.s} player={state.players[o.s]} seatIdx={o.s} where={o.where} turn={o.turn} w={DISC_W} style={o.style}
          active={state.currentPlayer === o.s && state.phase === 'playing'}
          canTake={availableDiscards.includes(o.s)} onTake={() => onDrawDiscard(o.s)} />
      ))}

      {/* your discard, centre-low */}
      <div className="absolute flex flex-col items-center gap-1" data-testid="magii-my-discard" data-count={me.discardPile.length}
        style={{ left: '50%', transform: 'translateX(-50%)', bottom: HAND_H + 150 }}>
        <span className="text-[9px] text-text-faint/50 font-display">Your discard</span>
        {me.discardPile.length ? (
          <ScaledCard w={DISC_W}><Card card={me.discardPile.at(-1)!} size="md" /></ScaledCard>
        ) : (
          <div className="rounded-md border border-dashed border-white/10" style={{ width: DISC_W, height: Math.round(MD_H * DISC_W / MD_W) }} />
        )}
      </div>

      {/* PENDING: the drawn card waits here; before you draw it is the deck */}
      <div className="absolute flex flex-col items-start gap-1 z-10" data-testid="m376-pending-slot" style={{ left: 14, bottom: HAND_H + 22 }}>
        <span className="text-[9px] text-text-faint/60 font-display tracking-wider uppercase">
          {pendCard ? 'Pending' : isDrawPhase ? 'Draw' : 'Deck'}
        </span>
        {pendCard ? (
          <div data-testid="magii-pending-card" data-card={pendCard.id}
            className={`relative transition-transform duration-150 ${sel === pendingIdx ? '-translate-y-3' : ''}`}>
            <ScaledCard w={PEND_W}><Card card={pendCard} size="md" selected={sel === pendingIdx} onClick={() => tapCard(pendingIdx!)} /></ScaledCard>
            {sel === pendingIdx && (
              <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-display text-gold bg-black/70 px-1.5 py-0.5 rounded whitespace-nowrap pointer-events-none">tap to discard</span>
            )}
          </div>
        ) : (
          <button data-testid="magii-draw" onClick={onDrawDeck} disabled={!isDrawPhase || state.deck.length === 0}
            className={`relative rounded-md ${isDrawPhase ? 'ring-2 ring-gold/60 magii-glow' : 'opacity-60'}`}>
            <DeckBack w={PEND_W} />
            <span className="absolute inset-x-0 bottom-1 text-center text-[10px] text-text-faint">{state.deck.length}</span>
          </button>
        )}
      </div>

      {/* prompts + Call Magi, right of the pending slot */}
      <div className="absolute right-3 z-10 flex flex-col items-end gap-1" style={{ bottom: HAND_H + 34 }}>
        {isDrawPhase && !npcProcessing && (
          <span className="text-[12px] text-gold/70 font-display animate-pulse">Draw, or take a lit discard</span>
        )}
        {isDiscardPhase && (
          <>
            <button onClick={onCallMagii} data-testid="m376-call"
              className={`px-5 py-3 rounded-lg font-display font-bold text-sm
                ${handComplete ? 'bg-gold text-black shadow-lg shadow-gold/30 magii-glow' : 'bg-black/40 border border-white/10 text-text-faint'}`}>
              Call Magi
            </button>
            <span className="text-[10px] text-text-faint/60 font-display">
              {handComplete ? 'complete, or push for more' : 'or discard a card'}
            </span>
          </>
        )}
        {npcProcessing && <span className="text-[11px] text-text-faint/50 font-display">waiting…</span>}
      </div>

      {/* your hand, groups of three along the bottom */}
      <div className="absolute inset-x-0 bottom-0 z-20" style={{ height: HAND_H }} data-testid="m376-hand">
        {groups.map((g, gi) => {
          const left0 = x0
          x0 += CARD_W + (g.idx.length - 1) * strip + GAP
          return (
            <div key={gi} data-testid="m376-group" data-size={g.idx.length} data-set={g.set ?? ''}>
              {g.set && (
                <div className="absolute h-[3px] rounded-full pointer-events-none"
                  style={{ left: left0, width: CARD_W + (g.idx.length - 1) * strip, top: -6, background: SET_COLORS[g.set], opacity: 0.85 }} />
              )}
              {g.idx.map((i, k) => {
                const isSel = sel === i
                const back = g.idx.length - 1 - k // 0 = front card
                return (
                  <div key={me.hand[i].id} data-testid="magii-hand-card" data-idx={i} data-card={me.hand[i].id}
                    className="absolute transition-transform duration-150"
                    style={{ left: left0 + k * strip, top: back * STEP_Y, zIndex: isSel ? 40 : 10 + k, transform: isSel ? 'translateY(-26px)' : undefined }}>
                    <ScaledCard w={CARD_W}><Card card={me.hand[i]} size="md" selected={isSel} onClick={() => tapCard(i)} /></ScaledCard>
                    {isSel && isDiscardPhase && (
                      <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-display text-gold bg-black/70 px-1.5 py-0.5 rounded whitespace-nowrap pointer-events-none">tap to discard</span>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
