'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Card } from './game-board'
import { ELEMENTS, type Card as CardType } from './lib/data'
import { PACKET, POOL, oddsLine, poolCard, type Finish, type Pulled } from './lib/packets'
import type { FlareKind } from './lib/shine'
import { ShineCard, useShine } from './shine-card'

// MAGI PACKETS (BETA M389 s1). The lobby's packet tile: price + the odds line BEFORE buying, the Open button (the SERVER
// debits the purse and rolls, /api/magi/packet), the reveal, and the collection (owned counts + finish badge).
// Signed out: the tile shows the odds and asks for a sign-in (the collection lives on the server, beside the purse).
// Player-read words here are plain UI labels (placeholders for @lark): "Packet", "Open a packet", "Collection",
// "Gleam" / "Shimmer" are canon (glossary › Packet / Gleam).

interface Owned { id: string; finish: Finish; n: number }
interface CollectionView { cards: Owned[]; total: number; packets: number }

const toCard = (id: string, k: string | number = 0): CardType | null => {
  const p = poolCard(id)
  return p ? { id: `${id}-${k}`, element: p.element, rune: p.rune, spirit: p.spirit, color: ELEMENTS[p.element].color } : null
}

const FINISH_LABEL: Record<Finish, string> = { plain: '', gleam: 'Gleam', shimmer: 'Shimmer' }

/** a card wearing its finish: gleam = a gold light sweep, shimmer = a moving colour sheen */
export function FinishCard({ id, finish, size = 'md', k, flare }: { id: string; finish: Finish; size?: 'sm' | 'md'; k?: string | number
  /** M512 (?shine only): a moment flare; bump n to replay it */ flare?: { kind: FlareKind; n: number } | null }) {
  const card = toCard(id, k)
  const shine = useShine()
  if (shine && card) return <ShineCard card={card} finish={finish} size={size} mode={shine} flare={flare} label={FINISH_LABEL[finish]} />
  return (
    <div className={`relative magi-finish magi-finish-${finish}`} data-finish={finish}>
      <Card card={card} size={size} />
      {finish !== 'plain' && <div className="magi-finish-sheen pointer-events-none" />}
      {finish !== 'plain' && (
        <span className={`absolute -top-1.5 left-1/2 -translate-x-1/2 px-1.5 rounded-full font-display font-semibold whitespace-nowrap ${size === 'sm' ? 'text-[8px]' : 'text-[10px]'} ${finish === 'shimmer' ? 'magi-badge-shimmer text-black' : 'bg-[#d4a843] text-black'}`}
          data-finish-badge={finish}>
          {FINISH_LABEL[finish]}
        </span>
      )}
    </div>
  )
}

export function PacketsPanel({ marks, real, onMarks }: { marks: number; real: boolean; onMarks: (m: number) => void }) {
  const [coll, setColl] = useState<CollectionView | null>(null)
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState(false)
  const [reveal, setReveal] = useState<Pulled[] | null>(null)
  const [shown, setShown] = useState(0)
  const [view, setView] = useState(false)

  useEffect(() => {
    if (!real) return
    let alive = true
    fetch('/api/magi/packet', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
      if (alive && j?.collection) setColl(j.collection as CollectionView)
    }).catch(() => {})
    return () => { alive = false }
  }, [real])

  // M491 s1: a store buy lands a card; the store sends the new collection
  useEffect(() => {
    const on = (e: Event) => { const c = (e as CustomEvent).detail as CollectionView | undefined; if (c?.cards) setColl(c) }
    window.addEventListener('magi:collection', on)
    return () => window.removeEventListener('magi:collection', on)
  }, [])

  // the reveal: one card turns over every 450 ms
  useEffect(() => {
    if (!reveal || shown >= reveal.length) return
    const t = setTimeout(() => setShown(s => s + 1), shown === 0 ? 300 : 450)
    return () => clearTimeout(t)
  }, [reveal, shown])

  const open = useCallback(async () => {
    if (busy || !real) return
    setBusy(true); setRefused(false)
    try {
      const r = await fetch('/api/magi/packet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'open' }) })
      const j = await r.json().catch(() => ({})) as { marks?: number; cards?: Pulled[]; collection?: CollectionView }
      if (typeof j.marks === 'number') onMarks(j.marks)
      if (!r.ok || !j.cards) { setRefused(true); return }
      if (j.collection) setColl(j.collection)
      setShown(0); setReveal(j.cards)
    } finally { setBusy(false) }
  }, [busy, real, onMarks])

  const canAfford = marks >= PACKET.price
  const distinct = useMemo(() => new Set((coll?.cards ?? []).map(c => c.id)).size, [coll])

  return (
    <div className="bg-black/20 rounded-xl p-4 sm:p-5 border border-white/5 mb-4 text-left" data-magi-packets>
      <style>{FINISH_CSS}</style>
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="font-display font-semibold text-text text-sm">Packet</p>
        <span className="text-[11px] font-display text-[#d4a843]" data-packet-price={PACKET.price}>⬡ {PACKET.price} · {PACKET.cards} cards</span>
      </div>
      <p className="text-[10px] text-text-faint leading-snug mb-3" data-magi-odds>{oddsLine()}</p>
      <div className="flex flex-col sm:flex-row gap-2">
        <button onClick={() => { void open() }} disabled={!real || busy || !canAfford} data-magi-packet-open
          className={`flex-1 px-4 py-2.5 rounded-lg font-display font-semibold text-sm border ${real && canAfford ? 'bg-gold/90 text-black border-gold hover:brightness-110' : 'bg-black/30 text-text-faint border-white/10 cursor-not-allowed'}`}>
          {busy ? 'Opening…' : `Open a packet · ⬡ ${PACKET.price}`}
        </button>
        {real && (
          <button onClick={() => setView(v => !v)} data-magi-collection-toggle
            className="px-4 py-2.5 rounded-lg font-display text-sm border border-white/10 text-text-dim hover:border-gold/30">
            Collection · {coll?.total ?? 0}
          </button>
        )}
      </div>
      {!real && <p className="text-[11px] text-text-faint/70 font-display mt-2" data-packet-signin>Sign in to open packets.</p>}
      {real && !canAfford && !refused && <p className="text-[11px] text-text-faint/70 font-display mt-2">Not enough Marks for a packet.</p>}
      {refused && <p className="text-[11px] text-red-400/70 font-display mt-2" data-packet-refused>Not enough Marks for a packet.</p>}

      {view && coll && (
        <div className="mt-4" data-magi-collection data-total={coll.total} data-distinct={distinct}>
          <p className="text-[11px] font-display text-text-faint mb-2">{distinct} of {POOL.length} cards · {coll.total} in all</p>
          {coll.cards.length === 0
            ? <p className="text-[11px] text-text-faint/60">No cards yet. Open a packet.</p>
            : (
              <div className="grid grid-cols-5 sm:grid-cols-8 gap-x-2 gap-y-3 justify-items-center">
                {coll.cards.map(c => (
                  <div key={`${c.id}-${c.finish}`} className="relative" data-owned-card={c.id} data-owned-finish={c.finish} data-owned-n={c.n}>
                    <FinishCard id={c.id} finish={c.finish} size="sm" k={c.finish} />
                    <span className="absolute -bottom-1.5 -right-1 px-1 rounded bg-black/80 text-[9px] font-display text-text">×{c.n}</span>
                  </div>
                ))}
              </div>
            )}
        </div>
      )}

      {reveal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm px-3" data-magi-reveal data-shown={shown}>
          <div className="max-w-xl w-full text-center">
            <p className="font-display text-lg text-text mb-4">Your packet</p>
            <div className="flex flex-wrap justify-center gap-3 mb-6" style={{ perspective: 800 }}>
              {reveal.map((c, i) => (
                <div key={i} className={`magi-flip ${i < shown ? 'magi-flip-on' : ''}`} data-reveal-card={c.id} data-reveal-finish={c.finish} data-revealed={i < shown ? 1 : 0}>
                  <div className="magi-flip-back"><Card faceDown size="md" /></div>
                  <div className="magi-flip-face"><FinishCard id={c.id} finish={c.finish} size="md" k={`r${i}`} flare={i < shown ? { kind: 'draw', n: 1 } : null} /></div>
                </div>
              ))}
            </div>
            <button onClick={() => { if (shown < reveal.length) setShown(reveal.length); else { setReveal(null); setView(true) } }} data-magi-reveal-done
              className="px-8 py-2.5 rounded-lg bg-gold text-black font-display font-semibold">
              {shown < reveal.length ? 'Show all' : 'Done'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export const FINISH_CSS = `
.magi-flip { position: relative; width: 96px; height: 132px; transform-style: preserve-3d; transition: transform 520ms cubic-bezier(.2,.8,.3,1.2); }
.magi-flip-on { transform: rotateY(180deg); }
.magi-flip-back, .magi-flip-face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.magi-flip-face { transform: rotateY(180deg); }
.magi-finish { border-radius: 6px; }
.magi-finish-sheen { position: absolute; inset: 0; border-radius: 6px; overflow: hidden; }
.magi-finish-gleam { box-shadow: 0 0 0 1.5px #d4a843, 0 0 12px rgba(212,168,67,.55); }
.magi-finish-gleam .magi-finish-sheen { background: linear-gradient(115deg, transparent 30%, rgba(255,236,170,.55) 48%, transparent 66%); background-size: 260% 100%; animation: magi-sweep 2.6s linear infinite; mix-blend-mode: screen; }
.magi-finish-shimmer { box-shadow: 0 0 0 1.5px #c4b5fd, 0 0 16px rgba(167,139,250,.7); }
.magi-finish-shimmer .magi-finish-sheen { background: linear-gradient(120deg, rgba(255,120,200,.35), rgba(120,200,255,.35), rgba(160,255,170,.35), rgba(255,230,120,.35), rgba(255,120,200,.35)); background-size: 300% 300%; animation: magi-shift 3.2s linear infinite; mix-blend-mode: screen; }
.magi-badge-shimmer { background: linear-gradient(90deg, #f9a8d4, #93c5fd, #86efac, #fde68a); }
@keyframes magi-sweep { from { background-position: 130% 0 } to { background-position: -130% 0 } }
@keyframes magi-shift { from { background-position: 0% 50% } to { background-position: 100% 50% } }
@media (prefers-reduced-motion: reduce) { .magi-flip { transition: none } .magi-finish-sheen { animation: none !important } }
`
