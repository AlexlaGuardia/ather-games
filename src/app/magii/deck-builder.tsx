'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ELEMENTS, getCollectionEntry, type Collection, type Element } from './lib/data'
import { poolCard } from './lib/packets'
import { DECK, STARTER, canonical, deckErrors, deckSize, isDeckRef, type DeckLine, type DeckList } from './lib/deck'
import type { GameState } from './lib/engine'

// MAGI DECK BUILDER (BETA M390 s1, plan s5). The lobby's deck tile: which deck you bring (the STARTER = the house deck,
// or the one you built), and the builder: every card you may use with − / + up to what you own, the count to 96, Save.
// The SERVER validates every save against your own collection (/api/magi/deck); this screen only mirrors the rule.
// The deck you bring is what a table deals when you HOST it (you sit first) and what a solo table deals; at someone
// else's table you play theirs (shimmer-server table.py: the first to sit brings the cards).
// Player-read words here are plain UI labels (placeholders for @lark): "Deck", "Starter deck", "Your deck", "Build",
// "Play this deck", "Save deck", "Back to starter", "cards".

export interface ChosenDeck { ref: string; list: DeckList }

interface Allowed { id: string; max: number }
interface Mine { ref: string | null; cards: DeckLine[]; starter: boolean }

const ELEMENT_ORDER: Element[] = ['Mana', 'Storm', 'Earth', 'Water']
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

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

export function DeckBuilder({ real, onDeck }: { real: boolean; onDeck: (d: ChosenDeck | null) => void }) {
  const [mine, setMine] = useState<Mine | null>(null)
  const [allowed, setAllowed] = useState<Allowed[]>([])
  const [use, setUse] = useState(true)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Map<string, number>>(new Map())
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  const load = useCallback(async () => {
    const j = await fetch('/api/magi/deck', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null) as
      { deck?: Mine; allowed?: Allowed[] } | null
    if (!j?.deck) return null
    setMine(j.deck); setAllowed(j.allowed ?? [])
    return j.deck
  }, [])

  useEffect(() => { if (real) void load() }, [real, load])

  // the deck you bring: your saved one while "Play this deck" is on; otherwise the picker's collection
  useEffect(() => {
    onDeck(mine && !mine.starter && mine.ref && use ? { ref: mine.ref, list: { name: 'Your deck', cards: mine.cards } } : null)
  }, [mine, use, onDeck])

  const startBuild = useCallback(async () => {
    const d = (await load()) ?? mine
    setDraft(new Map((d?.cards ?? STARTER).map(c => [c.id, c.n])))
    setErrors([]); setOpen(true)
  }, [load, mine])

  const lines = useMemo(() => canonical([...draft].filter(([, n]) => n > 0).map(([id, n]) => ({ id, n }))), [draft])
  const total = deckSize(lines)
  const maxOf = useMemo(() => new Map(allowed.map(a => [a.id, a.max])), [allowed])
  const localErrors = useMemo(() => deckErrors(lines, maxOf), [lines, maxOf])
  const set = (id: string, n: number) => setDraft(m => { const x = new Map(m); x.set(id, Math.max(0, Math.min(maxOf.get(id) ?? 0, n))); return x })

  const save = useCallback(async () => {
    setBusy(true); setErrors([])
    try {
      const r = await fetch('/api/magi/deck', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cards: lines }) })
      const j = await r.json().catch(() => ({})) as { deck?: Mine; errors?: string[]; error?: string }
      if (!r.ok || !j.deck) { setErrors(j.errors ?? [j.error ?? 'Not saved.']); return }
      setMine(j.deck); setUse(true); setOpen(false)
    } finally { setBusy(false) }
  }, [lines])

  const toStarter = useCallback(async () => {
    setBusy(true)
    try {
      const r = await fetch('/api/magi/deck', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'starter' }) })
      const j = await r.json().catch(() => ({})) as { deck?: Mine }
      if (j.deck) { setMine(j.deck); setDraft(new Map(STARTER.map(c => [c.id, c.n]))) }
    } finally { setBusy(false) }
  }, [])

  const byElement = useMemo(() => ELEMENT_ORDER.map(el => ({
    el, rows: allowed.filter(a => poolCard(a.id)?.element === el),
  })), [allowed])

  const status = !mine || mine.starter ? 'starter' : 'built'
  return (
    <div className="bg-black/20 rounded-xl p-4 sm:p-5 border border-white/5 mb-4 text-left" data-magi-deck
      data-deck-status={real ? status : 'signed-out'} data-deck-ref={mine?.ref ?? ''} data-deck-use={use ? 1 : 0}>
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
            {open ? 'Building…' : 'Build'}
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
        <div className="mt-4" data-deck-editor data-deck-total={total} data-deck-legal={localErrors.length ? 0 : 1}>
          <div className="sticky top-0 z-10 bg-[#120d08]/95 py-2 flex items-center justify-between gap-2">
            <span className={`font-display text-sm ${total === DECK.size ? 'text-emerald-400' : 'text-[#d4a843]'}`} data-deck-count>{total} / {DECK.size}</span>
            <div className="flex gap-2">
              <button onClick={() => { void toStarter() }} disabled={busy} data-deck-starter
                className="px-3 py-1.5 rounded font-display text-[11px] border border-white/10 text-text-faint">Back to starter</button>
              <button onClick={() => { void save() }} disabled={busy || localErrors.length > 0} data-deck-save
                className={`px-3 py-1.5 rounded font-display text-[11px] font-semibold border ${localErrors.length ? 'border-white/10 text-text-faint cursor-not-allowed' : 'bg-gold text-black border-gold'}`}>Save deck</button>
            </div>
          </div>
          {errors.length > 0 && <p className="text-[11px] text-red-400/70 font-display mb-2" data-deck-error>{errors[0]}</p>}
          {byElement.map(({ el, rows }) => rows.length > 0 && (
            <div key={el} className="mb-3">
              <p className="text-[10px] font-display uppercase tracking-wider mb-1" style={{ color: ELEMENTS[el].color }}>{el}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {rows.map(a => {
                  const p = poolCard(a.id)!
                  const n = draft.get(a.id) ?? 0
                  return (
                    <div key={a.id} className="flex items-center gap-2 rounded bg-black/25 px-2 py-1" data-deck-row={a.id} data-n={n} data-max={a.max}>
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: ELEMENTS[p.element].color }} />
                      <span className="flex-1 text-[12px] text-text truncate">{p.rune} · {cap(p.spirit)}</span>
                      <button onClick={() => set(a.id, n - 1)} disabled={n <= 0} data-deck-minus
                        className="w-8 h-8 rounded border border-white/10 text-text-dim disabled:opacity-30">−</button>
                      <span className="w-10 text-center text-[12px] font-display text-text">{n}/{a.max}</span>
                      <button onClick={() => set(a.id, n + 1)} disabled={n >= a.max} data-deck-plus
                        className="w-8 h-8 rounded border border-white/10 text-text-dim disabled:opacity-30">+</button>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
