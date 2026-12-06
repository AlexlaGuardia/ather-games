'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ELEMENTS, getCollectionEntry, type Collection } from './lib/data'
import { poolCard, type Finish } from './lib/packets'
import { DECK, isDeckRef, type DeckLine, type DeckList } from './lib/deck'
import {
  DECK_LINES, ELEMENT_ORDER, GRID, GRID_LINES, cardName, STARTER_GRID, clearSlot, filled, gridErrors, place, placeError, rowRune, rowSlots, slotElement, slotRow,
  type Grid, type GridSlot,
} from './lib/deck-grid'
import { chipSrc } from './lib/card-face2'
import { FinishCard, FINISH_CSS } from './packets-panel'
import type { GameState } from './lib/engine'

// MAGI DECK BUILDER (BETA M390 s1, plan s5; s2 = Alex's SLOT GRID 12-03). The lobby's deck tile: which deck you bring
// (the STARTER = the house deck, or the one you built), and the builder: one panel per element, 2 rows x 3 slots showing
// the card art. The first card in a row locks it to that card's rune; tap an empty slot to pick a card (refused ones are
// dimmed and say why), tap a filled slot to clear it. 24 cards; play deck = each x4 = 96, automatically.
// The SERVER validates every save against the grid rule and your own collection (/api/magi/deck, lib/deck-grid.ts).
// The deck you bring is what a table deals when you HOST it (you sit first) and what a solo table deals; at someone
// else's table you play theirs (shimmer-server table.py: the first to sit brings the cards).
// Words: SIGNED (athernyx 0b505e0, batch 12-03g MAIN): "Deck", "Starter deck", "Your deck", "Host's deck", "Build a deck",
// "Building…", "Play this deck", "Save deck", "Back to starter", "{n} cards", the sign-in line, DECK_LINES. The grid's
// words (counter, picker, hint, refusals) = GRID_LINES, SIGNED (athernyx f1240c9, batch 12-03h MAIN).

export interface ChosenDeck { ref: string; list: DeckList }

interface Mine { ref: string | null; cards: DeckLine[]; grid: Grid | null; starter: boolean }

/** the name a table's deck goes by: a collection's name, or "Your deck" / "Host's deck" for a built one */
export function deckName(field: string | null | undefined, mineRef?: string | null): string {
  if (isDeckRef(field)) return field === mineRef ? 'Your deck' : "Host's deck"
  return getCollectionEntry(field ?? 'tavern').collection.name
}

/** what a table deals from: a collection id resolves at once; a deck ref is fetched (one immutable snapshot per ref) */
const REF_CACHE = new Map<string, DeckList>()
export function useTableDeck(field: string | null): Collection | DeckList | null {
  const [, bump] = useState(0)
  const ref = isDeckRef(field) ? field : null
  useEffect(() => {
    if (!ref || REF_CACHE.has(ref)) return
    let alive = true
    fetch(`/api/magi/deck?ref=${ref}`).then(r => r.ok ? r.json() : null).then(j => {
      if (j?.cards) { REF_CACHE.set(ref, { name: "Host's deck", cards: j.cards as DeckLine[] }); if (alive) bump(n => n + 1) }
    }).catch(() => {})
    return () => { alive = false }
  }, [ref])
  if (!field) return null
  if (ref) return REF_CACHE.get(ref) ?? null
  return getCollectionEntry(field).collection
}

/** a probe for checks: what the last deal was dealt from (window.__magiDeal) */
export function markDeal(state: GameState, from: string) {
  if (typeof window === 'undefined') return
  const cards = [...state.players.flatMap(p => p.hand), ...state.deck]
  const counts: Record<string, number> = {}
  for (const c of cards) { const id = c.id.replace(/-\d+$/, ''); counts[id] = (counts[id] ?? 0) + 1 }
  ;(window as unknown as { __magiDeal?: unknown }).__magiDeal = { from, size: cards.length, counts, seed: state.seed }
}

/** a md card face scaled down to fit a slot (phone 0.7, wider 0.9) */
function SlotCard({ slot }: { slot: GridSlot }) {
  return (
    <div className="absolute left-0 top-0 origin-top-left scale-[0.7] sm:scale-90 pointer-events-none">
      <FinishCard id={slot.id} finish={slot.finish} size="md" k={slot.finish} />
    </div>
  )
}
const SLOT_BOX = 'relative shrink-0 w-[67px] h-[92px] sm:w-[86px] sm:h-[119px]'

export function DeckBuilder({ real, onDeck }: { real: boolean; onDeck: (d: ChosenDeck | null) => void }) {
  const [mine, setMine] = useState<Mine | null>(null)
  const [owned, setOwned] = useState<GridSlot[]>([])
  const [use, setUse] = useState(true)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Grid>(STARTER_GRID)
  const [picking, setPicking] = useState<number | null>(null)
  const [refused, setRefused] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  const load = useCallback(async () => {
    const j = await fetch('/api/magi/deck', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null) as
      { deck?: Mine; owned?: GridSlot[] } | null
    if (!j?.deck) return null
    setMine(j.deck); setOwned(j.owned ?? [])
    return j.deck
  }, [])

  useEffect(() => { if (real) void load() }, [real, load])
  // M491 s1: a store buy lands a card: reload what you own
  useEffect(() => {
    const on = () => { if (real) void load() }
    window.addEventListener('magi:collection', on)
    return () => window.removeEventListener('magi:collection', on)
  }, [real, load])

  // the deck you bring: your saved one while "Play this deck" is on; otherwise the picker's collection
  useEffect(() => {
    onDeck(mine && !mine.starter && mine.ref && use ? { ref: mine.ref, list: { name: 'Your deck', cards: mine.cards } } : null)
  }, [mine, use, onDeck])

  const startBuild = useCallback(async () => {
    const d = (await load()) ?? mine
    setDraft((d?.grid ?? STARTER_GRID).slice())
    setErrors([]); setPicking(null); setRefused(null); setOpen(true)
  }, [load, mine])

  const ownsSet = useMemo(() => new Set(owned.map(o => `${o.id}|${o.finish}`)), [owned])
  const owns = useCallback((id: string, f: Finish) => ownsSet.has(`${id}|${f}`), [ownsSet])
  const count = filled(draft)
  const localErrors = useMemo(() => gridErrors(draft, owns), [draft, owns])

  const tapSlot = (i: number) => {
    setRefused(null)
    if (draft[i]) { setDraft(g => clearSlot(g, i)); setPicking(null); return }
    setPicking(i)
  }
  const pick = (c: GridSlot) => {
    if (picking === null) return
    const why = placeError(draft, picking, c, owns)
    if (why) { setRefused(why); return }
    setDraft(g => place(g, picking, c)); setPicking(null); setRefused(null)
  }

  const save = useCallback(async () => {
    setBusy(true); setErrors([])
    try {
      const r = await fetch('/api/magi/deck', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ grid: draft }) })
      const j = await r.json().catch(() => ({})) as { deck?: Mine; errors?: string[]; error?: string }
      if (!r.ok || !j.deck) { setErrors(j.errors ?? [DECK_LINES.notSaved]); return }
      setMine(j.deck); setUse(true); setOpen(false)
    } finally { setBusy(false) }
  }, [draft])

  const toStarter = useCallback(async () => {
    setBusy(true)
    try {
      const r = await fetch('/api/magi/deck', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'starter' }) })
      const j = await r.json().catch(() => ({})) as { deck?: Mine }
      if (j.deck) { setMine(j.deck); setDraft(STARTER_GRID.slice()); setPicking(null); setRefused(null) }
    } finally { setBusy(false) }
  }, [])

  // the picker's candidates: every owned (card, finish) of the slot's element, grouped by rune
  const candidates = useMemo(() => {
    if (picking === null) return []
    const el = slotElement(picking)
    const byRune = new Map<string, GridSlot[]>()
    for (const o of owned) {
      const p = poolCard(o.id)
      if (!p || p.element !== el) continue
      byRune.set(p.rune, [...(byRune.get(p.rune) ?? []), o])
    }
    return [...byRune].map(([rune, cards]) => ({ rune, cards: cards.sort((a, b) => (a.id + a.finish).localeCompare(b.id + b.finish)) }))
  }, [picking, owned])

  const status = !mine || mine.starter ? 'starter' : 'built'
  return (
    <div className="bg-black/20 rounded-xl p-4 sm:p-5 border border-white/5 mb-4 text-left" data-magi-deck
      data-deck-status={real ? status : 'signed-out'} data-deck-ref={mine?.ref ?? ''} data-deck-use={use ? 1 : 0}>
      <style>{FINISH_CSS}</style>
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="font-display font-semibold text-text text-sm">Deck</p>
        <span className="text-[11px] font-display text-text-dim" data-deck-name>
          {status === 'starter' ? 'Starter deck' : 'Your deck'} · {DECK.size} cards
        </span>
      </div>
      {!real && <p className="text-[11px] text-text-faint/70 font-display" data-deck-signin>Sign in to build a deck. Tables deal the starter deck.</p>}
      {real && (
        <div className="flex flex-col sm:flex-row gap-2">
          <button onClick={() => { void startBuild() }} data-deck-build
            className="flex-1 px-4 py-2.5 rounded-lg font-display text-sm border border-white/10 text-text-dim hover:border-gold/30">
            {open ? 'Building…' : 'Build a deck'}
          </button>
          {status === 'built' && (
            <label className="flex items-center gap-2 px-3 py-2 text-[12px] font-display text-text-dim">
              <input type="checkbox" checked={use} onChange={e => setUse(e.target.checked)} data-deck-use-toggle />
              Play this deck
            </label>
          )}
        </div>
      )}

      {open && (
        <div className="mt-4" data-deck-editor data-deck-grid data-deck-filled={count} data-deck-legal={localErrors.length ? 0 : 1}>
          <div className="sticky top-0 z-10 bg-[#120d08]/95 py-2 flex items-center justify-between gap-2">
            <span className="font-display text-sm" data-deck-count>
              <span className={count === GRID.slots ? 'text-emerald-400' : 'text-[#d4a843]'}>{count} / {GRID.slots}</span>
              <span className="text-[10px] text-text-faint ml-1.5" data-deck-copies>{GRID_LINES.copies(count * GRID.copies)}</span>
            </span>
            <div className="flex gap-2">
              <button onClick={() => { void toStarter() }} disabled={busy} data-deck-starter
                className="px-3 py-1.5 rounded font-display text-[11px] border border-white/10 text-text-faint">Back to starter</button>
              <button onClick={() => { void save() }} disabled={busy || localErrors.length > 0} data-deck-save
                className={`px-3 py-1.5 rounded font-display text-[11px] font-semibold border ${localErrors.length ? 'border-white/10 text-text-faint cursor-not-allowed' : 'bg-gold text-black border-gold'}`}>Save deck</button>
            </div>
          </div>
          {errors.length > 0 && <p className="text-[11px] text-red-400/70 font-display mb-2" data-deck-error>{errors[0]}</p>}
          <p className="text-[10px] text-text-faint/70 font-display mb-2">{GRID_LINES.hint}</p>
          {ELEMENT_ORDER.map((el, e) => (
            <div key={el} className="mb-3 rounded-lg p-2 border" style={{ borderColor: `${ELEMENTS[el].color}40`, background: `${ELEMENTS[el].color}0d` }}
              data-deck-panel={el}>
              <p className="text-[10px] font-display uppercase tracking-wider mb-1.5" style={{ color: ELEMENTS[el].color }}>{el}</p>
              {[0, 1].map(r => {
                const row = e * GRID.rows + r
                const rune = rowRune(draft, row)
                return (
                  <div key={r} className="flex items-center gap-1 sm:gap-1.5 mb-1.5 last:mb-0" data-deck-gridrow={row} data-row-rune={rune ?? ''}>
                    <div className="w-[44px] sm:w-[60px] shrink-0 flex flex-col items-center gap-0.5">
                      {rune
                        ? <><img src={chipSrc(rune)} alt="" aria-hidden className="w-5 h-5 sm:w-6 sm:h-6" draggable={false} />
                          <span className="text-[9px] sm:text-[10px] font-display text-text-dim text-center leading-tight break-all">{rune}</span></>
                        : <span className="text-[9px] font-display text-text-faint/50">·</span>}
                    </div>
                    {rowSlots(row).map(i => {
                      const s = draft[i]
                      const on = picking === i
                      return (
                        <div key={i} className={SLOT_BOX} data-deck-slot={i} data-slot-filled={s ? 1 : 0} data-slot-id={s?.id ?? ''} data-slot-finish={s?.finish ?? ''}>
                          {s
                            ? <SlotCard slot={s} />
                            : <div className="absolute inset-0 rounded-md border border-dashed flex items-center justify-center"
                                style={{ borderColor: on ? '#d4a843' : `${ELEMENTS[el].color}66`, background: on ? 'rgba(212,168,67,0.12)' : 'rgba(0,0,0,0.25)' }}>
                                {rune
                                  ? <img src={chipSrc(rune)} alt="" aria-hidden className="w-6 h-6 opacity-30" draggable={false} />
                                  : <span className="text-lg text-text-faint/50">+</span>}
                              </div>}
                          <button onClick={() => tapSlot(i)} aria-label={s ? `Clear ${cardName(s.id)}` : `Pick a card for slot ${i + 1}`}
                            className="absolute inset-0 z-[1] rounded-md" data-deck-slot-tap />
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}

      {open && picking !== null && (
        <div className="fixed inset-x-0 bottom-0 z-50 max-h-[62vh] overflow-y-auto bg-[#120d08] border-t border-gold/30 p-3 sm:p-4 shadow-2xl"
          data-deck-picker data-picker-slot={picking} data-picker-element={slotElement(picking)}>
          <div className="max-w-xl mx-auto">
            <div className="flex items-center justify-between mb-2">
              <p className="font-display text-sm text-text">{GRID_LINES.pick} <span className="text-text-faint text-[11px]">· {slotElement(picking)}{rowRune(draft, slotRow(picking)) ? ` · ${rowRune(draft, slotRow(picking))}` : ''}</span></p>
              <button onClick={() => { setPicking(null); setRefused(null) }} data-deck-picker-close
                className="px-3 py-1 rounded border border-white/10 text-[11px] font-display text-text-dim">{GRID_LINES.close}</button>
            </div>
            {refused && <p className="text-[11px] text-red-400/80 font-display mb-2" data-deck-refused>{refused}</p>}
            {candidates.map(({ rune, cards }) => (
              <div key={rune} className="mb-2">
                <p className="text-[10px] font-display text-text-dim mb-1 flex items-center gap-1">
                  <img src={chipSrc(rune)} alt="" aria-hidden className="w-4 h-4" draggable={false} />{rune}
                </p>
                <div className="flex flex-wrap gap-2">
                  {cards.map(c => {
                    const why = placeError(draft, picking, c, owns)
                    return (
                      <div key={`${c.id}|${c.finish}`} className={`relative ${why ? 'opacity-30' : ''}`}
                        data-deck-cand={c.id} data-cand-finish={c.finish} data-cand-ok={why ? 0 : 1} data-cand-why={why ?? ''}>
                        <FinishCard id={c.id} finish={c.finish} size="sm" k={`p${c.finish}`} />
                        <button onClick={() => pick(c)} aria-label={`${cardName(c.id)} ${c.finish}`} className="absolute inset-0 z-[1] rounded-md" data-deck-cand-tap />
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
