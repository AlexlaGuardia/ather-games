'use client'

// M376 (Alex 12-02 doodle, docs/looks/m376-2026-12-02/alex-doodle.jpg): the Magi match on a PHONE.
// Presentation + input flow only; the engine's rules and the hand it holds are untouched.
//   - your name + an avatar card top-left, a menu button top-right
//   - the three other discards around the table: across at the top and the two sides, every card upright (M543 s1;
//     the sides were drawn landscape before, Alex 12-10: "a good idea in theory")
//   - your discard in the middle, low
//   - the CHOICE (pending) slot, M388: centred above the hand, below your pile: the card you drew / picked
//     waits there (engine-wise it is the 9th card, which the engine always pushes last), not in your hand.
//     One tap lifts a card; a second tap or the Discard button discards it; Call Magi tallies all nine.
//     The deck sits lower-left (tap to draw).
//   - your hand along the bottom as melds (M387, lib/hand-groups sortHandIntoSets): every complete set
//     (the game's own set rule) is a stack of three, half its top card and a quarter of each card under it
//     showing; then (s1b) every partial group (2+ cards of one element + rune, not a set yet) stacks the same
//     way; the true singles follow, half of each showing; the last card shows whole. Runs off the bottom edge.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import type { GameState, Player } from './lib/engine'
import { canCallMagii, getAvailableDiscardPiles } from './lib/engine'
import { sortHandIntoSets, layoutHand, fitHandCardW, choiceSlotIdx, handIdxWithoutChoice } from './lib/hand-groups'
import { Card } from './game-board'
import { CardBack2, useCards2 } from './card-face2'
import { parseFeel2, pendingSource, buzz, MAGI_PACE } from './lib/feel2'

// ── FEEL2 (Alex 12-03, DEFAULT ON since M376; ?feel2=0 = the table exactly as before) ─────────────────────────────
// card motion (draw flips into PENDING, a taken discard flies in from its seat, discards fly to the pile and land,
// the pending card slides into the hand), spring lift on pick, a your-turn pop, the acting seat lit, a short buzz on
// Android, and the Magi call landing as a moment before the tally.
let f2Cache: { search: string; on: boolean } | null = null
const f2Snap = () => {
  const s = window.location.search
  if (!f2Cache || f2Cache.search !== s) f2Cache = { search: s, on: parseFeel2(s) }
  return f2Cache.on
}
const noSub = () => () => {}
/** feel2 once on the client (on unless ?feel2=0) (OFF during SSR so hydration matches). */
export function useFeel2(): boolean { return useSyncExternalStore(noSub, f2Snap, () => false) }

type Pt = { x: number; y: number }
const centre = (el: Element | null): Pt | null => {
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}
const EASE_OUT = 'cubic-bezier(.2,.8,.2,1)'

/** Plays one entrance when `k` changes (or on mount): flies from `from` (a screen point), or flips over, or drops in
 *  by a fixed offset. Off (`on` false) it is a plain wrapper. WAAPI on an inner div so it never fights the parent's
 *  own transform (selection lift, the active seat's scale). */
function FlyIn({ on, k, from, flip, drop, ms, children }: {
  on: boolean; k: string; from?: Pt | null; flip?: boolean; drop?: Pt; ms?: number; children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!on || !el || typeof el.animate !== 'function') return
    const me = centre(el)
    let frames: Keyframe[] | null = null
    if (from && me) {
      const dx = from.x - me.x, dy = from.y - me.y
      frames = [
        { transform: `translate(${dx}px,${dy}px) scale(.92) rotate(${dx > 0 ? 8 : -8}deg)`, opacity: 0.85 },
        { transform: 'translate(0,0) scale(1.1) rotate(0deg)', opacity: 1, offset: 0.72 },
        { transform: 'none', opacity: 1 },
      ]
    } else if (flip) {
      frames = [
        { transform: 'perspective(500px) rotateY(90deg) scale(.86)', filter: 'brightness(1.8)' },
        { transform: 'perspective(500px) rotateY(0deg) scale(1.1)', filter: 'brightness(1.25)', offset: 0.65 },
        { transform: 'none', filter: 'none' },
      ]
    } else if (drop) {
      frames = [
        { transform: `translate(${drop.x}px,${drop.y}px) scale(1.15)`, opacity: 0 },
        { transform: 'translate(0,0) scale(1.06)', opacity: 1, offset: 0.7 },
        { transform: 'none', opacity: 1 },
      ]
    }
    if (frames) el.animate(frames, { duration: ms ?? (from ? 340 : 300), easing: EASE_OUT })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, k])
  return <div ref={ref} data-f2-k={on ? k : undefined}>{children}</div>
}

const MD_W = 96, MD_H = 132
const SET_COLORS = { triad: '#d4a843', spectrum: '#8b5cf6' }

/** An md card face drawn at `w` px wide (keeps the card's own art + layout, just scaled). */
function ScaledCard({ w, children, solid }: { w: number; children: ReactNode; solid?: boolean }) {
  const k = w / MD_W
  return (
    <div className={solid ? 'f2-solid' : undefined} style={{ width: w, height: Math.round(MD_H * k), position: 'relative' }}>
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

/** One other player's discard spot, the card upright (M543 s1). `drop` = where a thrown card comes in from (that
 *  player's side of the table). While the seat holds a drawn card (its discard phase), a card back sits by its name. */
function SeatDiscard({ player, seatIdx, active, holding, canTake, onTake, drop, drawFrom, w, style, where, feel2 }: {
  player: Player; seatIdx: number; active: boolean; holding: boolean; canTake: boolean; onTake: () => void
  drop: Pt; drawFrom: Pt | null; w: number; style: CSSProperties; where: 'left' | 'top' | 'right'; feel2: boolean
}) {
  const top = player.discardPile.at(-1) ?? null
  const h = Math.round(MD_H * w / MD_W)
  return (
    <div className="absolute flex flex-col items-center gap-1" style={style} data-testid="m376-seat-discard" data-where={where} data-seat={seatIdx}>
      <div className={`relative px-2 py-0.5 rounded-full text-[10px] font-display font-semibold whitespace-nowrap
        ${active ? 'bg-gold/15 text-gold border border-gold/30' : 'bg-black/30 text-text-dim border border-white/5'}
        ${feel2 ? 'transition-all duration-200' : ''} ${feel2 && active ? 'f2-seat-active scale-110' : ''}`}>
        {player.isHuman && <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400/80 mr-1 align-middle" />}
        {player.name}
        {player.doubled && <span className="text-gold text-[9px] ml-1">2x</span>}
        <span className="text-text-faint/50 ml-1">{player.hand.length}</span>
        {feel2 && active && !holding && <span className="f2-dots ml-1" data-testid="f2-thinking"><i /><i /><i /></span>}
        {feel2 && active && holding && (
          // M543: the card this seat just drew travels to it and waits by its name until the discard
          <span className="absolute -right-4 -top-2" data-testid="m543-seat-drawn">
            <FlyIn on k={`${seatIdx}-${player.hand.length}-${top?.id ?? ''}`} from={drawFrom} ms={MAGI_PACE.drawFlyMs}>
              <DeckBack w={18} />
            </FlyIn>
          </span>
        )}
      </div>
      <div style={{ width: w, height: h, position: 'relative' }} data-testid="m543-seat-card"
        className={canTake ? 'rounded-md ring-2 ring-gold/60 magii-glow' : ''}>
        {top ? (
          <FlyIn on={feel2} k={top.id} drop={drop} ms={MAGI_PACE.landMs}>
            <div key={feel2 ? top.id : undefined} className={feel2 ? 'f2-land rounded-md' : undefined}>
              <ScaledCard w={w} solid={feel2}><Card card={top} size="md" onClick={canTake ? onTake : undefined} selected={canTake} /></ScaledCard>
            </div>
          </FlyIn>
        ) : (
          <div className="rounded-md border border-dashed border-white/10" style={{ width: w, height: h }} />
        )}
      </div>
    </div>
  )
}

export function PhoneTable({
  state, seat, onDrawDeck, onDrawDiscard, onDiscard, onCallMagii, npcProcessing, npcAction, turnFlashKey,
  playerName, menu, place,
}: {
  state: GameState; seat: number
  onDrawDeck: () => void; onDrawDiscard: (targetId: number) => void; onDiscard: (cardIdx: number) => void; onCallMagii: () => void
  npcProcessing: boolean; npcAction?: string; turnFlashKey?: number
  playerName: string; menu?: ReactNode
  place?: { label: string; accent: string; id: string } | null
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
  const pendingIdx = choiceSlotIdx(me.hand.length, isDiscardPhase)
  const handIdx = useMemo(() => handIdxWithoutChoice(me.hand.length, pendingIdx), [me.hand.length, pendingIdx])
  const melds = useMemo(() => sortHandIntoSets(me.hand, handIdx), [me.hand, handIdx])
  const groups = melds.stacks

  const feel2 = useFeel2()
  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => { setSel(null) }, [me.hand.length, isDiscardPhase])
  // feel2 (Alex 12-03 M376 verdict): tapping a group FANS its cards out so all of them show; tapping away reverts,
  // tapping another group moves the fan there. Held as a card id (group indices shift as the hand changes).
  const [fanId, setFanId] = useState<string | null>(null)
  useEffect(() => { setFanId(null) }, [me.hand.length])
  // feel2: where the discarded card left from (it flies to your pile), and the pending card that joins the hand
  const discardFrom = useRef<Pt | null>(null)
  const joinFrom = useRef<{ id: string; pt: Pt | null } | null>(null)
  // M388 (Alex 12-03): one tap only SELECTS (lifts); the second tap on the same card, or the Discard button, confirms.
  const confirmDiscard = (i: number) => {
    if (!isDiscardPhase) return
    if (feel2) {
      const q = (x: string) => document.querySelector(x)
      discardFrom.current = centre(i === pendingIdx ? q('[data-testid="magii-pending-card"]') : q(`[data-testid="magii-hand-card"][data-idx="${i}"]`))
      joinFrom.current = i !== pendingIdx && pendCard ? { id: pendCard.id, pt: centre(q('[data-testid="magii-pending-card"]')) } : null
      buzz(14)
    }
    onDiscard(i); setSel(null)
  }
  const tapCard = (i: number) => {
    if (isDiscardPhase && sel === i) confirmDiscard(i)
    else {
      if (feel2) {
        buzz(6)
        setFanId(i === pendingIdx ? null : me.hand[i].id)
      }
      setSel(p => (p === i ? null : i))
    }
  }
  // feel2: each seat's discard top as of the last render, so a card that just reached PENDING knows which seat it left
  const tops = state.players.map(p => p.discardPile.at(-1)?.id ?? null)
  const prevTops = useRef<(string | null)[]>(tops)
  useEffect(() => { prevTops.current = tops })
  useEffect(() => { if (feel2 && turnFlashKey) buzz(10) }, [feel2, turnFlashKey])
  // the fly-from points are one-shot: spent by the entrance they were taken for, so a later change (a regular taking
  // your discard back off the pile) does not fly from a stale spot
  useEffect(() => { discardFrom.current = null }, [me.discardPile.length])
  useEffect(() => { joinFrom.current = null }, [me.hand.length, pendingIdx])

  const [menuOpen, setMenuOpen] = useState(false)
  const [vw, setVw] = useState(390)
  useEffect(() => {
    const up = () => setVw(window.innerWidth)
    up(); window.addEventListener('resize', up)
    return () => window.removeEventListener('resize', up)
  }, [])

  // hand geometry (M387): stacks then loose cards, each card over the one before; sized to fit the width
  const PAD = 8
  // M543 s3: no card shows less than MIN_STRIP px (a buried stack card was a ~20 px sliver), and the whole hand sits on
  // screen: the band is as tall as a card plus the deepest stack offset, so every card's bottom (its rune) shows
  const MIN_STRIP = 38
  const CARD_W = fitHandCardW(melds, vw - 2 * PAD, 82, MIN_STRIP)
  const STEP_Y = 7  // each card under a stack's top sits a little lower, so a stack reads as a stack
  const lay = layoutHand(melds, CARD_W, MIN_STRIP)
  const x0 = Math.round((vw - lay.width) / 2)
  const slotOf = new Map(lay.slots.map((sl, n) => [sl.i, { ...sl, n }]))
  const HAND_H = Math.round(MD_H * CARD_W / MD_W) + Math.max(3, ...lay.slots.map(sl => sl.depth)) * STEP_Y + 8 // a card + the deepest stack's drop (room for 3 always, so nothing jumps) + a margin

  const DISC_W = 64, PEND_W = 74, DECK_W = 64
  const PEND_LIFT = 34 // the choice slot's gap above the hand band: clears a lifted hand card's top half
  const pendCard = pendingIdx !== null ? me.hand[pendingIdx] : null
  // feel2: a taken discard flies in from its seat; a deck draw flips over in place
  const pendSrc = feel2 && pendCard ? pendingSource(prevTops.current, pendCard.id, seat) : null
  const pendFrom = pendSrc !== null && typeof document !== 'undefined'
    ? centre(document.querySelector(`[data-testid="m376-seat-discard"][data-seat="${pendSrc}"] > div:last-child`)) : null

  // M543: where a regular's drawn card came from (its newest card, which the engine pushes last): a discard it took
  // (yours or a seat's, from last render's tops), else the deck
  const seatDrawFrom = (s: number): Pt | null => {
    if (typeof document === 'undefined') return null
    const c = state.players[s].hand.at(-1)
    const src = c ? pendingSource(prevTops.current, c.id, s) : null
    const sel = src === null ? '[data-testid="magii-draw"]'
      : src === seat ? '[data-testid="magii-my-discard"]' : `[data-testid="m376-seat-discard"][data-seat="${src}"] [data-testid="m543-seat-card"]`
    return centre(document.querySelector(sel))
  }

  // one hand card: at its meld slot, or at the fan position the group gives it
  const handCard = (i: number, fan: CSSProperties | null) => {
    const isSel = sel === i
    const sl = slotOf.get(i)!
    return (
      <div key={me.hand[i].id} data-testid="magii-hand-card" data-idx={i} data-card={me.hand[i].id} data-depth={sl.depth}
        className={feel2 ? 'absolute f2-spring f2-slide' : 'absolute transition-transform duration-150'}
        style={fan ?? { left: x0 + sl.x, top: sl.depth * STEP_Y, zIndex: isSel ? 40 : 10 + sl.n,
          transform: isSel ? (feel2 ? 'translateY(-32px) scale(1.07)' : 'translateY(-26px)') : undefined }}>
        <FlyIn on={feel2} k={me.hand[i].id} from={joinFrom.current?.id === me.hand[i].id ? joinFrom.current.pt : null}>
          <ScaledCard w={CARD_W} solid={feel2}><Card card={me.hand[i]} size="md" selected={isSel} onClick={() => tapCard(i)} /></ScaledCard>
        </FlyIn>
        {isSel && isDiscardPhase && (
          <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-display text-gold bg-black/70 px-1.5 py-0.5 rounded whitespace-nowrap pointer-events-none">tap to discard</span>
        )}
      </div>
    )
  }

  return (
    <div className="magii-table fixed inset-0 z-40 overflow-hidden" data-testid="m376-phone-table" data-feel2={feel2 ? '1' : undefined}
      onClick={feel2 ? e => {
        // tap away from the cards = the fan folds back and nothing stays picked
        if ((e.target as HTMLElement).closest('[data-testid="magii-hand-card"],[data-testid="magii-pending-card"],[data-testid="m388-discard"]')) return
        setFanId(null); setSel(null)
      } : undefined}>
      {feel2 && <style>{F2_CSS}</style>}
      <div className="magii-table-circuits" />
      <div className="magii-table-nodes" />
      <div className="magii-table-rune" />
      <div className="magii-table-edge" />
      {turnFlashKey !== undefined && turnFlashKey > 0 && (
        <div key={turnFlashKey} className="absolute inset-0 pointer-events-none magii-your-turn z-30" />
      )}
      {feel2 && turnFlashKey !== undefined && turnFlashKey > 0 && state.phase === 'playing' && (
        <div key={`yt${turnFlashKey}`} className="absolute left-1/2 top-[46%] z-30 pointer-events-none f2-your-turn" data-testid="f2-your-turn">
          <span className="px-5 py-2 rounded-full bg-black/70 border border-gold/50 text-gold font-display font-bold text-base whitespace-nowrap">Your turn</span>
        </div>
      )}
      {feel2 && state.phase === 'game-over' && <MagiMoment state={state} seat={seat} />}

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
        {place && <span className="text-[10px] font-display" style={{ color: place.accent }} data-magi-phone-tavern={place.id}>{place.label}</span>}
        <span className="text-[11px] text-text-dim font-display px-1.5 py-0.5 rounded bg-[#13111d]" data-testid="m543-turn">Turn {state.turn}</span>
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
        { s: acrossS, drop: { x: 0, y: -46 }, where: 'top' as const, style: { left: '50%', top: 64, transform: 'translateX(-50%)' } },
        { s: leftS, drop: { x: -46, y: 0 }, where: 'left' as const, style: { left: 8, top: 'calc(38% - 20px)' } },
        { s: rightS, drop: { x: 46, y: 0 }, where: 'right' as const, style: { right: 8, top: 'calc(38% - 20px)' } },
      ].map(o => (
        <SeatDiscard key={o.s} player={state.players[o.s]} seatIdx={o.s} where={o.where} drop={o.drop} w={DISC_W} style={o.style}
          active={state.currentPlayer === o.s && state.phase === 'playing'}
          holding={state.currentPlayer === o.s && state.phase === 'playing' && state.turnPhase === 'discard'}
          drawFrom={feel2 ? seatDrawFrom(o.s) : null}
          canTake={availableDiscards.includes(o.s)} onTake={() => { if (feel2) buzz(8); onDrawDiscard(o.s) }} feel2={feel2} />
      ))}

      {/* your discard, centre-low */}
      <div className="absolute flex flex-col items-center gap-1" data-testid="magii-my-discard" data-count={me.discardPile.length}
        style={{ left: '50%', transform: 'translateX(-50%)', bottom: HAND_H + PEND_LIFT + 136 }}>
        <span className="text-[9px] text-text-faint/50 font-display">Your discard</span>
        {me.discardPile.length ? (
          <FlyIn on={feel2} k={me.discardPile.at(-1)!.id} from={discardFrom.current}>
            <div key={feel2 ? me.discardPile.at(-1)!.id : undefined} className={feel2 ? 'f2-land rounded-md' : undefined}>
              <ScaledCard w={DISC_W} solid={feel2}><Card card={me.discardPile.at(-1)!} size="md" /></ScaledCard>
            </div>
          </FlyIn>
        ) : (
          <div className="rounded-md border border-dashed border-white/10" style={{ width: DISC_W, height: Math.round(MD_H * DISC_W / MD_W) }} />
        )}
      </div>

      {/* the deck, lower-left: tap to draw */}
      <div className="absolute flex flex-col items-start gap-1 z-10" data-testid="m388-deck" style={{ left: 14, bottom: HAND_H + 22 }}>
        <span className="text-[9px] text-text-faint/60 font-display tracking-wider uppercase">{isDrawPhase ? 'Draw' : 'Deck'}</span>
        <button data-testid="magii-draw" onClick={onDrawDeck} disabled={!isDrawPhase || state.deck.length === 0}
          className={`relative rounded-md ${isDrawPhase ? 'ring-2 ring-gold/60 magii-glow' : 'opacity-60'}`}>
          <DeckBack w={DECK_W} />
          <span className="absolute inset-x-0 bottom-1 text-center text-[10px] text-text-faint">{state.deck.length}</span>
        </button>
      </div>

      {/* M388 CHOICE SLOT (Alex 12-03): the drawn / picked card waits here, floating above the hand, centred between the
          hand and your pile; it is not in the hand until you discard a hand card instead of it */}
      {pendCard && (
        <div className="absolute flex flex-col items-center gap-1 z-10" data-testid="m376-pending-slot"
          style={{ left: '50%', transform: 'translateX(-50%)', bottom: HAND_H + PEND_LIFT }}>
          <span className="text-[9px] text-gold/70 font-display tracking-wider uppercase">Pending</span>
          <div data-testid="magii-pending-card" data-card={pendCard.id}
            className={`relative ${feel2 ? 'f2-spring' : 'transition-transform duration-150'} ${sel === pendingIdx ? (feel2 ? '-translate-y-3 scale-105' : '-translate-y-2') : ''}`}>
            <FlyIn on={feel2} k={pendCard.id} flip={pendFrom === null} from={pendFrom}>
              <ScaledCard w={PEND_W} solid={feel2}><Card card={pendCard} size="md" selected={sel === pendingIdx} onClick={() => tapCard(pendingIdx!)} /></ScaledCard>
            </FlyIn>
            {sel === pendingIdx && (
              <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-display text-gold bg-black/70 px-1.5 py-0.5 rounded whitespace-nowrap pointer-events-none">tap to discard</span>
            )}
          </div>
        </div>
      )}

      {/* prompts + Call Magi + Discard, lower-right */}
      <div className="absolute right-3 z-10 flex flex-col items-end gap-1" style={{ bottom: HAND_H + 34 }}>
        {isDrawPhase && !npcProcessing && (
          <span className="text-[12px] text-gold/70 font-display animate-pulse">Draw, or take a lit discard</span>
        )}
        {isDiscardPhase && (
          <>
            <button onClick={() => { if (feel2) buzz([20, 30, 20]); onCallMagii() }} data-testid="m376-call"
              className={`px-5 py-3 rounded-lg font-display font-bold text-sm
                ${handComplete ? 'bg-gold text-black shadow-lg shadow-gold/30 magii-glow' : 'bg-black/40 border border-white/10 text-text-faint'}`}>
              Call Magi
            </button>
            {sel !== null && (
              <button data-testid="m388-discard" onClick={() => confirmDiscard(sel)}
                className="px-5 py-2 rounded-lg font-display font-bold text-sm bg-black/60 border border-gold/50 text-gold">
                Discard
              </button>
            )}
            <span className="text-[10px] text-text-faint/60 font-display">
              {handComplete ? 'complete, or push for more' : 'or discard a card'}
            </span>
          </>
        )}
        {npcProcessing && <span className="text-[11px] text-text-faint/50 font-display">waiting…</span>}
      </div>

      {/* your hand: set stacks, then the loose cards (M387) */}
      <div className="absolute inset-x-0 bottom-0 z-20" style={{ height: HAND_H }} data-testid="m376-hand">
        {groups.map((g, gi) => {
          const first = slotOf.get(g.idx[0])!, last = slotOf.get(g.idx[g.idx.length - 1])!
          const left0 = x0 + first.x
          const gw = last.x - first.x + CARD_W
          // the fanned group: spread so ~3/4 of every card shows (art + both runes), over the group's centre (kept on
          // screen), raised + a slight arc. Not fully apart on purpose: a wider fan would cover the next group, and
          // tapping another group must still reach it.
          const fanned = feel2 && fanId !== null && g.idx.some(i => me.hand[i].id === fanId)
          const FAN_STEP = Math.round(CARD_W * 0.74), fanW = CARD_W + (g.idx.length - 1) * FAN_STEP
          const fan0 = Math.max(4, Math.min(vw - 4 - fanW, Math.round(left0 + gw / 2 - fanW / 2)))
          return (
            <div key={gi} data-testid="m376-group" data-size={g.idx.length} data-set={g.set ?? ''} data-fanned={fanned ? '1' : undefined}>
              {g.set && (
                <div className="absolute h-[3px] rounded-full pointer-events-none"
                  style={{ left: left0, width: gw, top: -6, background: SET_COLORS[g.set], opacity: 0.85 }} />
              )}
              {g.idx.map((i, k) => handCard(i, fanned ? {
                left: fan0 + k * FAN_STEP, top: -40, zIndex: 50 + k,
                transform: `translateY(${sel === i ? -18 : 0}px) rotate(${(k - (g.idx.length - 1) / 2) * 4}deg) scale(${sel === i ? 1.07 : 1})`,
              } : null))}
            </div>
          )
        })}
        {melds.loose.length > 0 && (
          <div data-testid="m387-loose">{melds.loose.map(i => handCard(i, null))}</div>
        )}
      </div>
    </div>
  )
}

// feel2 keyframes, scoped to the phone table (mounted only with ?feel2=1)
const F2_CSS = `
.f2-solid > div > * { background-color: #0c0a16 !important; }
.f2-solid img { opacity: 1 !important; }
.f2-spring { transition: transform 240ms cubic-bezier(.34,1.56,.64,1); }
.f2-slide { transition: transform 240ms cubic-bezier(.34,1.56,.64,1), left 260ms cubic-bezier(.2,.8,.2,1), top 260ms cubic-bezier(.2,.8,.2,1); }
[data-feel2] [data-testid="magii-hand-card"] button:active, [data-feel2] [data-testid="magii-pending-card"] button:active { transform: scale(.96); }
.f2-land { animation: f2-ring 620ms ease-out 260ms both; }
@keyframes f2-ring { 0% { box-shadow: 0 0 0 0 rgba(212,168,67,.0); } 25% { box-shadow: 0 0 0 3px rgba(212,168,67,.75), 0 0 22px rgba(212,168,67,.45); } 100% { box-shadow: 0 0 0 0 rgba(212,168,67,0); } }
.f2-seat-active { box-shadow: 0 0 14px rgba(212,168,67,.45); }
.f2-dots { display: inline-flex; gap: 2px; vertical-align: middle; }
.f2-dots i { width: 3px; height: 3px; border-radius: 50%; background: currentColor; animation: f2-dot 900ms ease-in-out infinite; }
.f2-dots i:nth-child(2) { animation-delay: 150ms; } .f2-dots i:nth-child(3) { animation-delay: 300ms; }
@keyframes f2-dot { 0%, 100% { opacity: .25; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-2px); } }
.f2-your-turn { animation: f2-yt 1100ms cubic-bezier(.2,.8,.2,1) both; }
@keyframes f2-yt { 0% { opacity: 0; transform: translate(-50%, 10px) scale(.7); } 18% { opacity: 1; transform: translate(-50%, 0) scale(1.08); } 30% { transform: translate(-50%, 0) scale(1); } 75% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -12px) scale(1); } }
.f2-magi { animation: f2-magi-bg 1500ms ease-out both; }
@keyframes f2-magi-bg { 0% { background: rgba(0,0,0,0); } 20% { background: radial-gradient(circle at 50% 45%, rgba(212,168,67,.35), rgba(0,0,0,.55) 60%); } 100% { background: radial-gradient(circle at 50% 45%, rgba(212,168,67,.12), rgba(0,0,0,.7) 60%); } }
.f2-magi-word { animation: f2-magi-word 1500ms cubic-bezier(.2,.8,.2,1) both; }
@keyframes f2-magi-word { 0% { opacity: 0; transform: scale(2.2); letter-spacing: .4em; } 22% { opacity: 1; transform: scale(.95); letter-spacing: .08em; } 32% { transform: scale(1.04); } 42%, 100% { opacity: 1; transform: scale(1); letter-spacing: .08em; } }
.f2-magi-ring { animation: f2-magi-ring 1100ms ease-out both; }
@keyframes f2-magi-ring { 0% { opacity: .9; transform: translate(-50%,-50%) scale(.2); } 100% { opacity: 0; transform: translate(-50%,-50%) scale(2.4); } }
`

/** feel2: the match ends as a moment (who called, or the deck ran out) before the tally comes up. Uses the overlay's
 *  own words ("called Magi!" is the toast's, "The deck ran out" the tally's). */
function MagiMoment({ state, seat }: { state: GameState; seat: number }) {
  useEffect(() => { buzz([25, 40, 25]) }, [])
  const falseIdx = state.scores.findIndex(s => s === -50)
  const who = state.calledBy ?? (falseIdx >= 0 ? falseIdx : null)
  const name = who === null ? null : who === seat ? 'You' : state.players[who].name
  return (
    <div className="absolute inset-0 z-40 pointer-events-none f2-magi flex flex-col items-center justify-center" data-testid="f2-magi-moment">
      <div className="absolute left-1/2 top-1/2 w-[260px] h-[260px] rounded-full border-2 border-gold/70 f2-magi-ring" />
      {name ? (
        <>
          <span className="font-display font-bold text-gold text-6xl f2-magi-word" style={{ textShadow: '0 0 24px rgba(212,168,67,.6)' }}>Magi!</span>
          <span className="mt-3 font-display text-text text-base f2-magi-word">{name} called Magi!</span>
        </>
      ) : (
        <span className="font-display font-bold text-text text-2xl f2-magi-word">The deck ran out</span>
      )}
    </div>
  )
}
