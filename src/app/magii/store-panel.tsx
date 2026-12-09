'use client'

import { useCallback, useEffect, useState } from 'react'
import { CURSIVE_M } from './lib/card-face2'
import { CardBack2 } from './card-face2'
import { FinishCard, FINISH_CSS, PacketReveal, usePacketOpen, type CollectionView } from './packets-panel'
import { PACKET, oddsLine, type Finish } from './lib/packets'
import { SHELF_COPY, SLEEVES, STORE_PRICES, dayKey, sleeveOf, storeCardLabel } from './lib/store'
import { HOME_COPY, fill, hms, msToNextDay } from './lib/home'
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

/** the store's state + the one POST (single / sleeve / equip): shared by the lobby sheet (StorePanel) and the Shelf (M491 s3) */
function useMagiStore(real: boolean, onMarks: (m: number) => void, active: boolean) {
  const [store, setStore] = useState<StoreView | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const load = useCallback(async () => {
    const j = await fetch('/api/magi/store', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null) as StoreView | null
    if (j?.singles) { setStore(j); if (j.signedIn !== false) setEquippedSleeve(j.equipped) }
  }, [])
  useEffect(() => { if (active) void load() }, [active, load])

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
  return { store, busy, note, post, load }
}

export function StorePanel({ marks, real, onMarks }: { marks: number; real: boolean; onMarks: (m: number) => void }) {
  const [open, setOpen] = useState(false)
  const { store, busy, note, post } = useMagiStore(real, onMarks, open)
  const equipped = useSleeve()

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
                  const name = storeCardLabel(s.id)?.title ?? s.id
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
            <SleeveGrid store={store} equipped={equipped} real={real} marks={marks} busy={busy} post={post} />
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

type Post = (key: string, body: Record<string, unknown>) => Promise<void>

/** the sleeves (buy once, equip one): the same grid in the lobby sheet and on the Shelf */
function SleeveGrid({ store, equipped, real, marks, busy, post, coin }: { store: StoreView | null; equipped: string; real: boolean; marks: number; busy: string | null; post: Post; coin?: boolean }) {
  return (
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
                {busy === `b${sl.id}` ? '…' : coin ? <span className="inline-flex items-center gap-1">Buy · <ShelfCoin size={13} />{sl.price}</span> : `Buy · ⬡ ${sl.price}`}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── M491 s3: the SHELF (Alex 12-09 picked mock A, /magi/store-mock?v=a) ─────────────────────────────────────────────────
// The hub's Store sheet. HERO = the day's singles as a shelf in one panel (3 across on a phone, 5 across wider; the live
// daily set, live prices, the same buy). Below: PACKETS as panel rows, one big packet per row, its price under it and
// what it holds beside it (only the one Marks packet exists: the token machines wait on the Mug token, M393, so they are
// not shown). Then the SLEEVES, unchanged. Words reused: HOME_COPY (Today's cards, New in {t}, Packets) + the shipped
// store/packet labels; nothing new.
const SHELF_CSS = `
.pk{position:relative;border:3px solid #1b0f06;border-radius:10px;overflow:hidden;
  box-shadow:inset 0 3px 0 rgba(255,255,255,.45),inset 0 -6px 0 rgba(0,0,0,.25),0 6px 0 #1b0f06,0 12px 20px rgba(0,0,0,.5)}
.pk::before,.pk::after{content:'';position:absolute;left:0;right:0;height:9px;z-index:3;
  background:repeating-linear-gradient(90deg,rgba(0,0,0,.35) 0 4px,rgba(255,255,255,.25) 4px 8px)}
.pk::before{top:0}.pk::after{bottom:0}
.pk-sheen{position:absolute;inset:0;z-index:2;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.35) 45%,transparent 60%)}
.ms-shelf>*:last-child:nth-child(3n+1){grid-column-start:2}
@media (min-width:640px){.ms-shelf>*:last-child:nth-child(3n+1){grid-column-start:auto}}
.ms-buy{height:30px;min-width:86px;padding:0 8px;font-size:13px;border-width:2px;border-radius:10px;box-shadow:inset 0 2px 0 rgba(255,255,255,.6),inset 0 -3px 0 rgba(0,0,0,.22),0 3px 0 #1b0f06}
`

function ShelfCoin({ size = 16 }: { size?: number }) {
  return <span aria-hidden className="inline-flex items-center justify-center rounded-full border-2 border-[#1b0f06] shrink-0"
    style={{ width: size, height: size, background: 'linear-gradient(#ffe08a,#d88f14)', color: '#2b1704', fontSize: size * 0.6, fontWeight: 900 }}>⬡</span>
}

/** a big packet: a crimped foil pouch, a card back peeking out (the equipped sleeve) */
function PacketIcon({ w = 104 }: { w?: number }) {
  const h = Math.round(w * 1.36)
  return (
    <div className="pk shrink-0" style={{ width: w, height: h, background: 'linear-gradient(160deg, #ffcf5a 0%, #b0620a 85%)' }} data-packet-icon>
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: h * 0.14, zIndex: 1, opacity: 0.92 }}>
        <CardBack2 w={Math.round(w * 0.62)} h={Math.round(w * 0.85)} />
      </div>
      <div className="pk-sheen" />
    </div>
  )
}

export function StoreShelf({ marks, real, onMarks }: { marks: number; real: boolean; onMarks: (m: number) => void }) {
  const { store, busy, note, post, load } = useMagiStore(real, onMarks, true)
  const equipped = useSleeve()
  const toCollection = useCallback((c: CollectionView) => { window.dispatchEvent(new CustomEvent('magi:collection', { detail: c })) }, [])
  const pk = usePacketOpen(real, onMarks, toCollection)
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    let day = dayKey()
    const tick = () => { setLeft(msToNextDay()); const d = dayKey(); if (d !== day) { day = d; void load() } }
    tick()
    const t = setInterval(tick, 20_000)
    return () => clearInterval(t)
  }, [load])
  const canPacket = real && marks >= PACKET.price && !pk.busy

  return (
    <div className="text-left" data-magi-store data-store-layout="shelf" data-day={store?.day ?? ''}>
      <style>{SHELF_CSS + FINISH_CSS}</style>
      <div className="flex items-center justify-end mb-2">
        <span className="mh-chip" data-store-marks={marks}><ShelfCoin size={20} /><span className="mh-out text-[12px] text-[#ffe08a]">{HOME_COPY.marks}</span>{marks}</span>
      </div>
      {!real && <p className="text-[12px] text-white/70 font-bold mb-2" data-store-signin>Sign in to buy with Marks.</p>}
      {note && <p className="text-[12px] text-red-300 font-bold mb-2" data-store-refused>{note}</p>}

      {/* HERO: the day's singles on one shelf */}
      <section className="mh-panel px-3 pt-3 pb-4" data-store-hero>
        <div className="flex items-center justify-between gap-2 mb-1">
          <p className="mh-out text-white text-[19px] font-black">{HOME_COPY.todayCards}</p>
          {left !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#1b0f06] px-2.5 h-7 text-[12px] font-extrabold text-white shrink-0"
              style={{ background: 'linear-gradient(#5a3a7a,#2c1a44)' }} data-store-timer>
              <span aria-hidden>⏱</span><span className="mh-out">{fill(HOME_COPY.newIn, { t: hms(left) })}</span>
            </span>
          )}
        </div>
        <p className="text-[11px] font-bold text-white/60">New cards at midnight, New York time. One of each.</p>
        <p className="text-[12px] font-bold text-[#ffe08a] mt-1" data-store-shiny-line>{SHELF_COPY.shinyLine}</p>
        <p className="text-[11px] font-bold text-white/60 mt-0.5 mb-3" data-store-finish-explain>{SHELF_COPY.finishExplain}</p>
        {!store ? <p className="text-[12px] text-white/60" data-store-loading>Loading…</p> : (
          <div className="ms-shelf grid grid-cols-3 sm:grid-cols-5 gap-x-2 gap-y-4 justify-items-center" data-store-singles>
            {store.singles.map(s => {
              const lab = storeCardLabel(s.id)
              const can = real && !s.bought && marks >= s.price && !busy
              return (
                <div key={s.slot} className="flex flex-col items-center gap-1.5 min-w-0" data-store-single={s.id} data-store-slot={s.slot}
                  data-store-finish={s.finish} data-store-price={s.price} data-store-bought={s.bought ? 1 : 0}>
                  <div className={s.bought ? 'opacity-50' : ''}><FinishCard id={s.id} finish={s.finish} size="md" k={`s${s.slot}`} /></div>
                  <span className="flex flex-col items-center leading-tight max-w-[100px] min-w-0" data-store-label={lab?.title ?? s.id}>
                    <span className="mh-out text-[13px] text-white font-black truncate max-w-full">{lab?.title ?? s.id}</span>
                    <span className={`text-[10px] font-bold truncate max-w-full ${s.finish === 'plain' ? 'text-white/60' : 'text-[#ffe08a]'}`}>{lab?.element}{FINISH_WORD[s.finish] ? ` · ${FINISH_WORD[s.finish]}` : ''}</span>
                  </span>
                  <button disabled={!can} onClick={() => { void post(`s${s.slot}`, { op: 'single', day: store.day, slot: s.slot }) }} data-store-buy={s.slot}
                    className={`mh-btn ms-buy ${s.bought ? 'mh-btn--slate' : ''}`}>
                    {s.bought ? <span className="mh-t">Bought</span> : busy === `s${s.slot}` ? '…' : <><ShelfCoin size={15} />{s.price}</>}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* PACKETS: one row per packet kind (one exists) */}
      <div className="mt-6 mb-3 flex items-center gap-3" data-store-packets>
        <p className="mh-out text-white text-[22px] font-black">{HOME_COPY.packets}</p>
        <div className="flex-1 h-[3px] rounded bg-[#1b0f06]/60" />
      </div>
      <div className="mh-panel flex items-center gap-4 px-4 py-4" data-packet-row="marks">
        <div className="flex flex-col items-center gap-2">
          <PacketIcon />
          <span className="mh-chip" style={{ height: 32, fontSize: 16 }} data-packet-price={PACKET.price}><ShelfCoin size={22} />{PACKET.price}</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="mh-out text-white text-[18px] font-black leading-tight">Packet · {PACKET.cards} cards</p>
          <p className="mt-2 text-[13px] font-bold text-white/90 leading-snug" data-packet-inside>{SHELF_COPY.packetInside.replace('{n}', String(PACKET.cards))}</p>
          <p className="mt-1.5 text-[10px] font-bold text-white/55 leading-snug" data-magi-odds>{oddsLine()}</p>
          <button onClick={() => { void pk.open() }} disabled={!canPacket} data-magi-packet-open className="mh-btn mt-3 h-10 px-4 text-[15px]">
            <span className="mh-t">{pk.busy ? 'Opening…' : 'Open a packet'}</span>
          </button>
          {!real && <p className="text-[12px] text-white/60 font-bold mt-2" data-packet-signin>Sign in to open packets.</p>}
          {(pk.refused || (real && marks < PACKET.price)) && <p className={`text-[12px] font-bold mt-2 ${pk.refused ? 'text-red-300' : 'text-white/60'}`} data-packet-refused={pk.refused ? 1 : 0}>Not enough Marks for a packet.</p>}
        </div>
      </div>

      {/* SLEEVES: unchanged, below the packets */}
      <div className="mt-6 mb-1 flex items-center gap-3">
        <p className="mh-out text-white text-[22px] font-black">Sleeves</p>
        <div className="flex-1 h-[3px] rounded bg-[#1b0f06]/60" />
      </div>
      <p className="text-[12px] font-bold text-white/60 mb-3 flex items-center flex-wrap gap-1">The back of your cards at the table. <ShelfCoin size={15} />{STORE_PRICES.sleeve} each, yours to keep.</p>
      <div className="mh-panel px-3 py-4 mb-2">
        <SleeveGrid store={store} equipped={equipped} real={real} marks={marks} busy={busy} post={post} coin />
      </div>

      {pk.reveal && <PacketReveal cards={pk.reveal} onDone={pk.clearReveal} />}
    </div>
  )
}
