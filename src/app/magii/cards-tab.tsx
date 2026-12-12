'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ELEMENTS } from './lib/data'
import type { Finish } from './lib/packets'
import type { DeckLine } from './lib/deck'
import {
  DECK_LINES, ELEMENT_ORDER, GRID, GRID_LINES, cardName, clearSlot, filled, gridErrors, rowRune, rowSlots, ownsFrom,
  type Grid, type GridSlot,
} from './lib/deck-grid'
import { groupCollection, playDeck, targetsFor, type Target } from './lib/cards-tab'
import { chipSrc } from './lib/card-face2'
import { SLEEVES, sleeveOf } from './lib/store'
import { setEquippedSleeve, useSleeve } from './lib/sleeve-client'
import { HOME_COPY, fill } from './lib/home'
import { FinishCard } from './packets-panel'
import type { ChosenDeck } from './deck-builder'

// BETA M511 s1 (magi lane, Alex 12-08): the CARDS tab of hub b (?home=b). A FULL tab, not a sheet:
//   • SEVERAL SAVED DECKS (server: lib/accounts/magi-decks.ts magi_deck_list): name them, pick the ACTIVE one (what your
//     tables deal; the Play tab shows its name).
//   • the M390 deck GRID exactly (4 elements x 2 rows of 3, a row locks to one state rune, 24 cards x4 = 96), validated by the
//     SERVER on every save (/api/magi/deck).
//   • under it, the COLLECTION grouped element -> rune (with "n / 3" of the set) -> card (stacked, with a count). Tap a card ->
//     the slots it may go in light up (lib/cards-tab.ts targetsFor) -> tap one -> replaced and saved. No slot -> a warning
//     with the reason (GRID_LINES, signed, where they fit; HOME_COPY.needSet otherwise).
//   • the SLEEVE button: a dropdown of the sleeves you own (/api/magi/store, equip), the shipped M491 store data.
// Words: HOME_COPY (placeholders for @lark) + signed DECK/GRID lines + "Deck", "Save deck", "Starter deck".

interface MineDeck { ref: string | null; cards: DeckLine[]; grid: Grid | null; starter: boolean }
export interface DeckEntry { n: number; name: string; ref: string | null; active: boolean; grid: Grid; starter: boolean }
interface DeckApi { deck?: MineDeck; decks?: DeckEntry[]; owned?: GridSlot[]; collection?: { id: string; finish: Finish; n: number }[]; errors?: string[]; error?: string }

/** the account's decks + collection, loaded once per session; tells the page which deck Play deals (the active one) */
export function useMyDecks(enabled: boolean, onDeck?: (d: ChosenDeck | null) => void) {
  const [decks, setDecks] = useState<DeckEntry[] | null>(null)
  const [owned, setOwned] = useState<GridSlot[]>([])
  const [coll, setColl] = useState<{ id: string; finish: Finish; n: number }[]>([])
  const [active, setActive] = useState<MineDeck | null>(null)
  const take = useCallback((j: DeckApi | null) => {
    if (!j) return
    if (j.decks) setDecks(j.decks)
    if (j.owned) setOwned(j.owned)
    if (j.collection) setColl(j.collection)
    if (j.deck) setActive(j.deck)
  }, [])
  const load = useCallback(async () => {
    const j = await fetch('/api/magi/deck', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null) as DeckApi | null
    take(j)
  }, [take])
  useEffect(() => { if (enabled) void load() }, [enabled, load])
  useEffect(() => {
    if (!enabled) return
    const on = () => { void load() }
    window.addEventListener('magi:collection', on)
    return () => window.removeEventListener('magi:collection', on)
  }, [enabled, load])
  const activeDeck = decks?.find(d => d.active) ?? null
  // M511 s2: ONE answer for "what Play deals" (label + deal both read it): the active deck; a starter one = the house deck
  const play = useMemo(() => playDeck(activeDeck, active), [activeDeck, active])
  useEffect(() => {
    if (!enabled || !onDeck) return
    onDeck(play ? { ref: play.ref, list: { name: 'Your deck', cards: play.cards } } : null)
  }, [enabled, play, onDeck])
  const post = useCallback(async (body: Record<string, unknown>): Promise<{ ok: boolean; j: DeckApi }> => {
    const r = await fetch('/api/magi/deck', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
    const j = (r ? await r.json().catch(() => ({})) : {}) as DeckApi
    if (r?.ok) take(j)
    return { ok: !!r?.ok, j }
  }, [take])
  return { decks, owned, coll, activeDeck, play, post, load }
}
export type MyDecks = ReturnType<typeof useMyDecks>

const SLOT = 'relative shrink-0 w-[48px] h-[65px]'

function SleeveMenu({ real }: { real: boolean }) {
  const eq = useSleeve()
  const [open, setOpen] = useState(false)
  const [mine, setMine] = useState<string[]>(['classic'])
  useEffect(() => {
    if (!real || !open) return
    fetch('/api/magi/store', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(j => {
      if (j?.sleeves) setMine((j.sleeves as { id: string; owned: boolean }[]).filter(s => s.owned).map(s => s.id))
    }).catch(() => {})
  }, [real, open])
  const equip = async (id: string) => {
    const r = await fetch('/api/magi/store', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'equip', id }) }).catch(() => null)
    if (r?.ok) setEquippedSleeve(id)
    setOpen(false)
  }
  const cur = sleeveOf(eq)
  return (
    <div className="relative" data-cards-sleeve={eq}>
      <button onClick={() => setOpen(o => !o)} aria-label={HOME_COPY.sleeve} aria-expanded={open} data-cards-sleeve-btn
        className="shrink-0 h-10 pl-1.5 pr-2 rounded-lg border-2 border-[#1b0f06] flex items-center gap-1.5" style={{ background: 'linear-gradient(#3b2a4f,#24183a)' }}>
        <span className="w-5 h-7 rounded-[4px] border" aria-hidden style={{ borderColor: cur.edge, background: `radial-gradient(ellipse at center, ${cur.inner} 0%, ${cur.outer} 75%)`, boxShadow: `inset 0 0 0 2px ${cur.ink}55` }} />
        <span className="mh-out text-white text-[11px] font-extrabold">{HOME_COPY.sleeve}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 mh-panel p-1.5 min-w-[170px] shadow-[0_8px_20px_rgba(0,0,0,.55)]" style={{ background: 'linear-gradient(180deg,#46305f,#26163a)' }} role="menu" data-cards-sleeve-menu>
          {SLEEVES.filter(s => mine.includes(s.id)).map(s => (
            <button key={s.id} role="menuitem" onClick={() => { void equip(s.id) }} data-cards-sleeve-item={s.id} data-on={s.id === eq ? 1 : 0}
              className={`w-full h-11 flex items-center gap-2.5 px-2 rounded-md text-left ${s.id === eq ? 'bg-[#f2b632]/25' : ''}`}>
              <span className="shrink-0 w-5 h-7 rounded-[3px] border" aria-hidden style={{ borderColor: s.edge, background: `radial-gradient(ellipse at center, ${s.inner} 0%, ${s.outer} 75%)` }} />
              <span className="text-white text-[13px] font-bold">{s.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function CardsTab({ real, my, collectionsPicker, signIn }: { real: boolean; my: MyDecks; collectionsPicker: React.ReactNode
  /** M571: the signed-out panel's Sign in button (hub b passes the hub's own Google sign-in) */ signIn?: React.ReactNode }) {
  const { decks, owned, coll, post } = my
  const [view, setView] = useState<number | null>(null)
  const viewed = decks?.find(d => d.n === view) ?? decks?.find(d => d.active) ?? decks?.[0] ?? null
  const [draft, setDraft] = useState<Grid | null>(null)
  const [pick, setPick] = useState<GridSlot | null>(null)
  const [warn, setWarn] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [naming, setNaming] = useState<string | null>(null)
  const [delAsk, setDelAsk] = useState<number | null>(null)   // M511 s2: the in-UI confirm step (no browser dialog)
  // M511 s3: the floating copy of a warning shows only for a COLLECTION tap (the grid's own line is off screen then), and
  // fades after a few seconds; a warning from the deck bar (last deck) or the grid sits next to its own line already
  const [toast, setToast] = useState(0)
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(0), 3500); return () => clearTimeout(t) }, [toast])
  const gridRef = useRef<HTMLDivElement>(null)
  // the draft follows the viewed deck whenever the server's copy of it changes
  const serverKey = viewed ? `${viewed.n}|${viewed.ref ?? ''}` : ''
  useEffect(() => { setDraft(viewed ? viewed.grid.slice() : null); setPick(null); setWarn(null) }, [serverKey])   // eslint-disable-line react-hooks/exhaustive-deps

  const owns = useMemo(() => ownsFrom([...owned.map(o => ({ ...o, n: 1 }))]), [owned])
  const groups = useMemo(() => groupCollection(owned, coll), [owned, coll])
  const targets = useMemo(() => (pick && draft ? targetsFor(draft, pick, owns) : null), [pick, draft, owns])
  const tset = useMemo(() => new Map((targets?.targets ?? []).map(t => [t.slot, t])), [targets])
  const legal = draft ? gridErrors(draft, owns).length === 0 : false
  const dirty = !!(draft && viewed && JSON.stringify(draft) !== JSON.stringify(viewed.grid))

  const save = useCallback(async (g: Grid) => {
    if (!viewed) return
    setBusy(true)
    try {
      const r = await post({ grid: g, n: viewed.n })
      if (!r.ok) setWarn(r.j.errors?.[0] ?? DECK_LINES.notSaved)
    } finally { setBusy(false) }
  }, [viewed, post])

  const tapCard = (c: GridSlot) => {
    if (pick && pick.id === c.id && pick.finish === c.finish) { setPick(null); setWarn(null); return }
    setPick(c)
    const t = draft ? targetsFor(draft, c, owns) : null
    setWarn(t && !t.targets.length ? t.why : null)
    setToast(t && !t.targets.length ? Date.now() : 0)
    if (t?.targets.length) gridRef.current?.scrollIntoView({ block: 'start' })
  }
  const tapSlot = (i: number) => {
    if (!draft) return
    const t: Target | undefined = tset.get(i)
    if (pick && t) {
      setDraft(t.grid); setPick(null); setWarn(null)
      if (gridErrors(t.grid, owns).length === 0) void save(t.grid)   // a full legal deck saves at once
      return
    }
    if (pick) { setWarn(targets?.why ?? null); return }
    if (draft[i]) setDraft(clearSlot(draft, i))
  }

  if (!real) {
    return (
      <div className="flex flex-col gap-3" data-cards-tab="signed-out">
        <div className="mh-panel px-3 py-2.5 flex items-center gap-3">
          <p className="flex-1 mh-out text-white text-[15px] font-extrabold leading-tight" data-cards-signin>{HOME_COPY.signInDecks}</p>
          {signIn}
        </div>
        {collectionsPicker}
      </div>
    )
  }
  if (!decks || !viewed || !draft) return <div className="text-center text-white/70 py-8" data-cards-tab="loading">…</div>

  const count = filled(draft)
  return (
    <div className="flex flex-col gap-2" data-cards-tab="ready" data-cards-view={viewed.n} data-cards-active={decks.find(d => d.active)?.n ?? 0}>
      {/* the deck list: tap to view, + for a new one; the sleeve menu on the right */}
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0 flex flex-wrap gap-1.5" data-cards-decks>
          {decks.map(d => (
            <button key={d.n} onClick={() => { setView(d.n); setNaming(null) }} data-cards-deck={d.n} data-cards-deck-active={d.active ? 1 : 0} data-cards-deck-name={d.name}
              className={`shrink-0 h-10 max-w-full px-3 rounded-lg border-2 flex items-center gap-1.5 ${d.n === viewed.n ? 'bg-[#f2b632]/35 border-[#f2b632]/80' : 'bg-[#3b2a4f] border-[#1b0f06]'}`}>
              {d.active && <span className="w-2 h-2 rounded-full bg-[#7fe0d2]" aria-hidden />}
              <span className="mh-out text-white text-[12px] font-extrabold whitespace-nowrap truncate">{d.name}</span>
            </button>
          ))}
          {decks.length < 8 && (
            <button onClick={() => { void post({ op: 'new' }).then(r => { const l = r.j.decks; if (l?.length) setView(l[l.length - 1].n) }) }} data-cards-new aria-label={HOME_COPY.newDeck}
              className="shrink-0 h-10 px-3 rounded-lg border-2 border-dashed border-white/40 text-white text-[12px] font-extrabold whitespace-nowrap">+ {HOME_COPY.newDeck}</button>
          )}
        </div>
        <SleeveMenu real={real} />
      </div>

      {/* the viewed deck: name (rename), active (or make it active), count */}
      <div className="mh-panel px-3 py-2 flex items-center gap-2" data-cards-deckbar>
        {naming !== null ? (
          <form className="flex-1 flex gap-1.5" onSubmit={e => { e.preventDefault(); void post({ op: 'name', n: viewed.n, name: naming }).then(r => { if (r.ok) setNaming(null) }) }}>
            <input value={naming} onChange={e => setNaming(e.target.value)} maxLength={20} autoFocus placeholder={HOME_COPY.deckNamePh} data-cards-name-input
              className="flex-1 min-w-0 h-10 px-2 rounded-md bg-black/40 border border-white/20 text-white text-[14px] font-bold" />
            <button type="submit" data-cards-name-save className="mh-btn mh-btn--teal h-10 px-3 text-[13px] shrink-0"><span className="mh-t">{HOME_COPY.saveName}</span></button>
          </form>
        ) : (
          <button onClick={() => setNaming(viewed.name)} className="flex-1 min-w-0 min-h-[40px] text-left" data-cards-rename aria-label={HOME_COPY.rename}>
            <p className="mh-out text-white text-[17px] font-extrabold truncate" data-cards-viewed-name>{viewed.name} <span className="inline-flex items-center justify-center align-middle w-6 h-6 ml-0.5 rounded-md bg-white/10 text-white/70 text-[13px]" aria-hidden>✎</span></p>
            <p className="text-[11px] text-white/70 font-bold">
              <span className={count === GRID.slots ? 'text-emerald-300' : 'text-[#ffe08a]'} data-cards-count={count}>{count} / {GRID.slots}</span>
              {' · '}{GRID_LINES.copies(count * GRID.copies)}
            </p>
          </button>
        )}
        {viewed.active
          ? <span className="mh-chip !h-7 !px-2.5 shrink-0" data-cards-is-active><span className="text-[#9fe7dc]">{HOME_COPY.activeDeck}</span></span>
          : <button onClick={() => { void post({ op: 'active', n: viewed.n }) }} disabled={busy || dirty} data-cards-set-active className="mh-btn mh-btn--teal h-10 px-3 text-[13px] shrink-0 whitespace-nowrap"><span className="mh-t">{HOME_COPY.setActive}</span></button>}
        {naming === null && (
          <button onClick={() => { if (decks.length <= 1) { setWarn(HOME_COPY.lastDeck); return } setWarn(null); setDelAsk(viewed.n) }} disabled={busy}
            aria-label={HOME_COPY.deleteDeck} data-cards-delete={viewed.n} data-cards-delete-last={decks.length <= 1 ? 1 : 0}
            className={`shrink-0 w-10 h-10 rounded-lg border-2 border-[#1b0f06] flex items-center justify-center ${decks.length <= 1 ? 'bg-white/10 opacity-50' : 'bg-[#5a1f26]'}`}>
            <svg viewBox="0 0 16 16" className="w-4 h-4" aria-hidden><path d="M3 4h10M6.5 4V2.5h3V4M4.5 4l.7 9.5h5.6l.7-9.5M7 6.5v5M9 6.5v5" fill="none" stroke="#ffd2cc" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
      </div>

      {/* M511 s2: delete = an in-UI confirm (never a browser dialog); the server refuses the last deck too */}
      {delAsk === viewed.n && (
        <div className="mh-panel !bg-[#3a1218] px-3 py-2 flex items-center gap-2" role="alertdialog" aria-label={HOME_COPY.deleteDeck} data-cards-delete-ask={viewed.n}>
          <p className="flex-1 min-w-0 mh-out text-white text-[14px] font-extrabold truncate" title={fill(HOME_COPY.deleteAsk, { name: viewed.name })}>{fill(HOME_COPY.deleteAsk, { name: viewed.name })}</p>
          <button onClick={() => setDelAsk(null)} data-cards-delete-keep className="mh-btn mh-btn--slate h-10 px-3.5 text-[13px] shrink-0"><span className="mh-t">{HOME_COPY.keepDeck}</span></button>
          <button disabled={busy} data-cards-delete-yes className="mh-btn h-10 px-3.5 text-[13px] shrink-0" style={{ background: 'linear-gradient(#ff8a7a 0%,#d2463f 48%,#b0322c 52%,#8a2420 100%)' }}
            onClick={() => {
              setBusy(true)
              void post({ op: 'delete', n: viewed.n }).then(r => {
                if (r.ok) { setDelAsk(null); setView(null) } else setWarn(r.j.error === 'last deck' ? HOME_COPY.lastDeck : (r.j.error ?? DECK_LINES.notSaved))
              }).finally(() => setBusy(false))
            }}><span className="mh-out text-white">{HOME_COPY.deleteDeck}</span></button>
        </div>
      )}

      {/* the M390 grid, 2 x 2 element panels; lit slots = where the picked collection card may go */}
      <div ref={gridRef} className="grid grid-cols-2 gap-1.5 scroll-mt-2" data-cards-grid data-cards-filled={count} data-cards-legal={legal ? 1 : 0}>
        {ELEMENT_ORDER.map((el, e) => (
          <div key={el} className="rounded-lg p-1.5 border-2" style={{ borderColor: `${ELEMENTS[el].color}66`, background: `${ELEMENTS[el].color}14` }} data-cards-panel={el}>
            <p className="text-[9px] font-extrabold uppercase tracking-wider leading-none mb-1" style={{ color: ELEMENTS[el].color }}>{el}</p>
            {[0, 1].map(r => {
              const row = e * GRID.rows + r
              const rune = rowRune(draft, row)
              return (
                <div key={r} className="flex gap-1 justify-center mb-1 last:mb-0" data-cards-row={row} data-row-rune={rune ?? ''}>
                  {rowSlots(row).map(i => {
                    const s = draft[i]
                    const t = tset.get(i)
                    return (
                      <div key={i} className={SLOT} data-cards-slot={i} data-slot-filled={s ? 1 : 0} data-slot-id={s?.id ?? ''} data-slot-finish={s?.finish ?? ''}
                        data-slot-target={t ? t.kind : ''}>
                        {s
                          ? <span className="absolute left-0 top-0 origin-top-left scale-[0.857] pointer-events-none"><FinishCard id={s.id} finish={s.finish} size="sm" k={`g${s.finish}`} /></span>
                          : <span className="absolute inset-0 rounded-md border border-dashed flex items-center justify-center" style={{ borderColor: `${ELEMENTS[el].color}77`, background: 'rgba(0,0,0,.25)' }}>
                              {rune ? <img src={chipSrc(rune)} alt="" aria-hidden className="w-5 h-5 opacity-30" draggable={false} /> : <span className="text-white/40">+</span>}
                            </span>}
                        {t && <span className={`absolute -inset-[3px] rounded-lg border-[3px] pointer-events-none animate-pulse ${t.kind === 'row' ? 'border-[#c7a2f0]' : 'border-[#ffe08a]'}`} aria-hidden />}
                        {pick && !t && <span className="absolute inset-0 rounded-md bg-black/45 pointer-events-none" aria-hidden />}
                        {/* a card face is itself a <button>: the tap target is a sibling overlay, never a wrapper (M503 s1 lesson) */}
                        <button onClick={() => tapSlot(i)} aria-label={s ? cardName(s.id) : `${i + 1}`} className="absolute inset-0 z-[1] rounded-md" data-cards-slot-tap />
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        ))}
      </div>

      {/* the line under the grid: the warning, the pick hint, or save state */}
      <div className="min-h-[22px] flex items-center justify-between gap-2">
        {warn
          ? <p className="text-[12px] font-bold text-[#ff9a8f]" data-cards-warn>{warn}</p>
          : pick && targets?.targets.length
            ? <p className="text-[12px] font-bold text-[#ffe08a]" data-cards-hint>{HOME_COPY.pickSlot}{targets.targets.some(t => t.kind === 'row') ? ` · ${HOME_COPY.rowSwap}` : ''}</p>
            : <p className="text-[11px] font-bold text-white/60" data-cards-state={dirty ? 'dirty' : 'saved'}>{dirty ? HOME_COPY.unsaved : `${HOME_COPY.saved} · ${GRID_LINES.hint}`}</p>}
        {dirty && <button onClick={() => { void save(draft) }} disabled={busy || !legal} data-cards-save className="mh-btn h-10 px-3.5 text-[13px] shrink-0"><span className="mh-out text-white">Save deck</span></button>}
      </div>

      {/* the warning also floats over the tab bar: the tapped card is usually far below the grid's own line */}
      {warn && toast > 0 && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-[80px] z-20 max-w-[92vw] mh-panel !bg-[#3a1218] px-3 py-2 pointer-events-none" role="status" data-cards-warn-toast>
          <p className="text-[13px] font-bold text-[#ffd2cc] text-center">{warn}</p>
        </div>
      )}

      {/* the COLLECTION: element -> rune (n / 3 of the set) -> each card stacked with its count */}
      <div className="mh-panel p-2" data-cards-collection>
        <p className="mh-out text-white text-[15px] font-extrabold mb-1">{HOME_COPY.collection}</p>
        {groups.map(g => (
          <div key={g.element} className="mb-3 last:mb-0" data-coll-element={g.element}>
            <p className="text-[10px] font-extrabold uppercase tracking-wider mb-1" style={{ color: ELEMENTS[g.element].color }}>{g.element}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
            {g.runes.map(r => (
              <div key={r.rune} data-coll-rune={r.rune} data-coll-have={r.have}>
                <p className="flex items-center gap-1 text-[11px] font-bold text-white/85 mb-1 whitespace-nowrap">
                  <img src={chipSrc(r.rune)} alt="" aria-hidden className="w-4 h-4" draggable={false} />{r.rune}
                  <span className={`ml-1 px-1.5 rounded-full text-[10px] ${r.have === 3 ? 'bg-emerald-500/30 text-emerald-200' : 'bg-white/10 text-white/70'}`}>{fill(HOME_COPY.setOf, { n: r.have })}</span>
                </p>
                <div className="flex gap-1.5">
                  {r.items.map(c => {
                    const on = pick?.id === c.id && pick.finish === c.finish
                    const inDeck = draft.some(s => s?.id === c.id && s.finish === c.finish)
                    return (
                      <div key={`${c.id}|${c.finish}`} className={`relative rounded-md ${on ? 'ring-[3px] ring-[#ffe08a]' : ''}`}
                        data-coll-card={c.id} data-coll-finish={c.finish} data-coll-n={c.n} data-coll-indeck={inDeck ? 1 : 0}>
                        <span className="pointer-events-none block"><FinishCard id={c.id} finish={c.finish} size="sm" k={`c${c.finish}`} flare={on ? { kind: 'pick', n: 1 } : null} /></span>
                        {c.n > 1 && <span className="mh-badge !top-auto !-bottom-1.5 !-right-1.5 !bg-none !bg-[#24183a]" data-coll-count={c.n}>x{c.n}</span>}
                        {inDeck && <span className="absolute -top-1 -right-1 z-[2] w-3 h-3 rounded-full bg-[#7fe0d2] border border-[#1b0f06]" aria-hidden />}
                        <button onClick={() => tapCard({ id: c.id, finish: c.finish })} aria-label={`${cardName(c.id)} ${c.finish}`} className="absolute inset-0 z-[3] rounded-md" data-coll-tap />
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
