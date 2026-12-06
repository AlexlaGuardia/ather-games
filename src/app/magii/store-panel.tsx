'use client'

import { useCallback, useEffect, useState } from 'react'
import { CURSIVE_M } from './lib/card-face2'
import { FinishCard, FINISH_CSS } from './packets-panel'
import { poolCard, type Finish } from './lib/packets'
import { SLEEVES, STORE_PRICES, sleeveOf } from './lib/store'
import { setEquippedSleeve, useSleeve } from './lib/sleeve-client'

// MAGI STORE, the Marks half (BETA M491 s1, Alex 12-06). The lobby's Store tile opens a sheet: today's 10 singles (the same
// for everyone, rotating at midnight New York; the SERVER debits the one Marks purse and grants the card, /api/magi/store)
// and the SLEEVES (card backs: buy once, equip one; the table's backs redraw at once through lib/sleeve-client).
// Bought singles land in the collection, so the packet panel's Collection and the deck builder see them
// (a 'magi:collection' window event tells both).
// Words: ALL placeholders for @lark ("Store", "Today's cards", "Sleeves", "Buy", "Bought", "Equip", "Equipped", the
// refusal + sign-in lines, the sleeve colour names). "Sleeve" cleared by Magii 12-06 (d8f1de7). Tokens: NOT in this slice.

interface SingleView { slot: number; id: string; finish: Finish; price: number; bought: boolean }
interface SleeveView { id: string; price: number; owned: boolean }
interface StoreView { signedIn?: boolean; day: string; singles: SingleView[]; sleeves: SleeveView[]; equipped: string; marks: number }

const FINISH_WORD: Record<Finish, string> = { plain: '', gleam: 'Gleam', shimmer: 'Shimmer' }

export function StorePanel({ marks, real, onMarks }: { marks: number; real: boolean; onMarks: (m: number) => void }) {
  const [open, setOpen] = useState(false)
  const [store, setStore] = useState<StoreView | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const equipped = useSleeve()

  const load = useCallback(async () => {
    const j = await fetch('/api/magi/store', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null) as StoreView | null
    if (j?.singles) { setStore(j); if (j.signedIn !== false) setEquippedSleeve(j.equipped) }
  }, [])
  useEffect(() => { if (open) void load() }, [open, load])

  const post = useCallback(async (key: string, body: Record<string, unknown>) => {
    if (busy || !real) return
    setBusy(key); setNote(null)
    try {
      const r = await fetch('/api/magi/store', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({})) as { marks?: number; store?: StoreView; collection?: unknown; error?: string }
      if (typeof j.marks === 'number') onMarks(j.marks)
      if (!r.ok) { setNote(j.error ?? 'That did not go through. Try again.'); if (r.status === 409) void load(); return }
      if (j.store) { setStore(j.store); setEquippedSleeve(j.store.equipped) }
      if (j.collection) window.dispatchEvent(new CustomEvent('magi:collection', { detail: j.collection }))
    } finally { setBusy(null) }
  }, [busy, real, onMarks, load])

  return (
    <div className="bg-black/20 rounded-xl p-4 sm:p-5 border border-white/5 mb-4 text-left" data-magi-store-tile>
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-display font-semibold text-text text-sm">Store</p>
          <p className="text-[10px] text-text-faint leading-snug">Today&apos;s cards and sleeves, for Marks.</p>
        </div>
        <button onClick={() => setOpen(true)} data-magi-store-open
          className="px-4 py-2.5 rounded-lg font-display font-semibold text-sm border bg-gold/90 text-black border-gold hover:brightness-110">
          Open store
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm overflow-y-auto px-3 py-6" data-magi-store
          data-day={store?.day ?? ''} onClick={e => { if (e.target === e.currentTarget) setOpen(false) }}>
          <style>{FINISH_CSS}</style>
          <div className="max-w-2xl mx-auto bg-[#110e1a] border border-white/10 rounded-xl p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="font-display text-lg text-text">Store</p>
              <div className="flex items-center gap-3">
                <span className="font-display text-xs text-[#d4a843]" data-store-marks={marks}>⬡ {marks} Marks</span>
                <button onClick={() => setOpen(false)} data-magi-store-close className="px-3 py-1.5 rounded-md border border-white/10 text-text-dim text-sm font-display">Close</button>
              </div>
            </div>
            {!real && <p className="text-[11px] text-text-faint/80 font-display mb-3" data-store-signin>Sign in to buy with Marks.</p>}
            {note && <p className="text-[11px] text-red-400/80 font-display mb-3" data-store-refused>{note}</p>}

            <p className="font-display text-sm text-text mb-1">Today&apos;s cards</p>
            <p className="text-[10px] text-text-faint mb-3">New cards at midnight, New York time. One of each.</p>
            {!store ? <p className="text-[11px] text-text-faint" data-store-loading>Loading…</p> : (
              <div className="grid grid-cols-2 min-[400px]:grid-cols-3 sm:grid-cols-5 gap-x-2 gap-y-4 justify-items-center mb-6" data-store-singles>
                {store.singles.map(s => {
                  const name = poolCard(s.id)?.spirit ?? s.id
                  const can = real && !s.bought && marks >= s.price && !busy
                  return (
                    <div key={s.slot} className="flex flex-col items-center gap-1.5" data-store-single={s.id} data-store-slot={s.slot}
                      data-store-finish={s.finish} data-store-price={s.price} data-store-bought={s.bought ? 1 : 0}>
                      <FinishCard id={s.id} finish={s.finish} size="md" k={`s${s.slot}`} />
                      <span className="text-[10px] text-text-dim font-display text-center leading-tight max-w-[96px] truncate">{name}{FINISH_WORD[s.finish] ? ` · ${FINISH_WORD[s.finish]}` : ''}</span>
                      <button disabled={!can} onClick={() => { void post(`s${s.slot}`, { op: 'single', day: store.day, slot: s.slot }) }} data-store-buy={s.slot}
                        className={`w-[96px] py-1.5 rounded-md font-display text-xs border ${s.bought ? 'border-white/10 text-text-faint' : can ? 'bg-gold/90 text-black border-gold' : 'border-white/10 text-text-faint cursor-not-allowed'}`}>
                        {s.bought ? 'Bought' : busy === `s${s.slot}` ? '…' : `Buy · ⬡ ${s.price}`}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            <p className="font-display text-sm text-text mb-1">Sleeves</p>
            <p className="text-[10px] text-text-faint mb-3">The back of your cards at the table. ⬡ {STORE_PRICES.sleeve} each, yours to keep.</p>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 justify-items-center" data-store-sleeves>
              {SLEEVES.map(sl => {
                const v = store?.sleeves.find(x => x.id === sl.id)
                const owned = !!v?.owned
                const on = equipped === sl.id
                const canBuy = real && !owned && marks >= sl.price && !busy
                return (
                  <div key={sl.id} className="flex flex-col items-center gap-1.5" data-store-sleeve={sl.id} data-store-owned={owned ? 1 : 0} data-store-equipped={on ? 1 : 0}>
                    <div className={`rounded-md ${on ? 'ring-2 ring-gold' : ''}`}><SleevePreview id={sl.id} /></div>
                    <span className="text-[10px] text-text-dim font-display">{sl.label}</span>
                    {owned ? (
                      <button disabled={on || !real || !!busy} onClick={() => { void post(`e${sl.id}`, { op: 'equip', id: sl.id }) }} data-store-equip={sl.id}
                        className={`w-[72px] py-1.5 rounded-md font-display text-xs border ${on ? 'border-gold/60 text-gold' : 'border-white/20 text-text'}`}>
                        {on ? 'Equipped' : 'Equip'}
                      </button>
                    ) : (
                      <button disabled={!canBuy} onClick={() => { void post(`b${sl.id}`, { op: 'sleeve', id: sl.id }) }} data-store-sleeve-buy={sl.id}
                        className={`w-[72px] py-1.5 rounded-md font-display text-xs border ${canBuy ? 'bg-gold/90 text-black border-gold' : 'border-white/10 text-text-faint cursor-not-allowed'}`}>
                        {busy === `b${sl.id}` ? '…' : `Buy · ⬡ ${sl.price}`}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** a back drawn in one sleeve's colours (the live CardBack2 follows the EQUIPPED sleeve, so the preview draws its own) */
function SleevePreview({ id }: { id: string }) {
  const sl = sleeveOf(id)
  return (
    <div className="relative" style={{ width: 72, height: 100, borderRadius: 6, border: `1px solid ${sl.edge}`,
      background: `radial-gradient(ellipse at center, ${sl.inner} 0%, ${sl.outer} 70%)` }} data-sleeve-preview={id}>
      <div className="absolute" style={{ inset: 4, borderRadius: 4, border: `1px solid ${sl.ink}59` }} />
      <svg aria-hidden viewBox={CURSIVE_M.viewBox} width={58} height={58 * 992 / 1500} className="absolute" style={{ left: 7, top: (100 - 58 * 992 / 1500) / 2 }}>
        <path transform="scale(1,-1)" d={CURSIVE_M.d} fill={sl.ink} />
      </svg>
    </div>
  )
}
