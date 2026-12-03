'use client'
// ── BETA M316: THE ONE SHOP PANEL (Alex 11-30, "Build it, all shops") ──
// "the shop itself I'd like to rework with a menu that shows the shops inventory with icons as the items with prices under it".
// One component for every counter: the Nyx storefronts (business/shop-panel.tsx), the suppliers (business/supplier-panel.tsx),
// the gun racks, and the Burrfolk camp stalls (ather/use-folk-talk.tsx, drawn bare inside the talk bubble).
//   · an icon grid of the stock, the price under each tile, a count badge on the corner;
//   · click a tile → the side card: big icon, name, its existing line, what it does, Buy 1 / Buy 5;
//   · a tile the purse cannot reach greys and reads "N short" (no toast);
//   · BUY / SELL tabs, Sell only where the shop already buys back (no new economy);
//   · the purse in the header; the keeper's name + line across the top when the shop has one.
// Every buy still runs the shop's own rule (its cart engine's step), so prices, bags and saves are exactly the old ones. Rules: shop-grid-model.ts.
// New labels (Buy, Sell, "N short", Buy ×5...) are placeholders owed to @lark (SHOP_LABEL).
// BETA M381 (Alex 12-03): Buy 1 / Buy 5 / Sell all are gone. The card holds ONE counter (◀ n ▶, typed, Max) and Add to cart; the
// cart under the grid lists its lines (qty editable, remove), the total in the shop's currency, and one Checkout that is all or
// nothing (shop-grid-model.ts checkoutCart: every unit through the shop's own step on one state; a refusal moves nothing). A Sell
// tab uses the same counter, then Sell n. Labels Add to basket / Pay / Max / Basket / Total / Put back: SIGNED lark 12-03b (CART_LABEL).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { play as sfx } from './sfx'
import { tradeSound } from './ui-sounds'   // M339: shop-buy / shop-sell / shop-deny
import { getInv } from './bag'
import { HearthFrame, H, hearthDisplay, HearthButton, HearthTabs, Well, HearthBadge } from '../../ui/hearth'
import { itemDef } from './inventory'
import { shortBy, needLabel, SHOP_LABEL, CART_LABEL, affordable, maxQty, roomFor, clampQty, addToCart, setLineQty, removeLine, cartTotal, checkoutCart, WHY_LABEL, whyToast, coinWord, type CartEngine, type CartLine, QTY_CAP } from './shop-grid-model'
import { QtyCounter } from './qty-counter'
import { isAlcPotion, effectOf } from '../ather/alchemy-set'

/** what an item does, from its own data (the bag card's existing wording, inventory.ts alcDef); none = undefined */
export function effectLine(itemId: string): string | undefined {
  const e = isAlcPotion(itemId) ? effectOf(itemId) : null
  if (!e) return undefined
  return 'heal' in e ? `Heals ${e.heal}.` : 'mana' in e ? `Restores ${e.mana} mana.` : 'regen' in e ? `Mana comes back ×${e.regen} as fast for ${Math.round(e.ms / 60_000)} min.` : `Gathering XP +${Math.round(e.xp * 100)}% for ${Math.round(e.ms / 60_000)} min.`
}

export interface ShopItem {
  /** the tile's key (unique in its tab) */
  id: string
  /** the bag item it is (icon fallback + the card's line) */
  itemId?: string
  /** an explicit icon src (guns); else the item's own icon */
  icon?: string
  name: string
  /** the item's existing description (its signed line where it has one) */
  line?: string
  /** what it does, read from the item's own data (heals / mana / slot), never invented */
  effect?: string
  /** per unit (Buy) or paid each (Sell) */
  price: number
  /** the corner badge: a bundle size, or (Sell) how many you carry */
  badge?: number
  /** 1 = a one-of-a-kind (a gun, a sight): no ×5 */
  max?: number
  /** replaces the buy (e.g. 'Yours'): the tile is not for sale to you now */
  status?: string
  /** data-* attributes carried on the tile (checks + old hooks) */
  attrs?: Record<string, string>
  /** extra card actions (the gun rack's Fit / Take off) */
  extra?: ReactNode
}

export function ShopGrid<S>({ title, dataPanel, dataShop, keeper, intro, money, purse, buy, cart: engine, sell, onSell, msg: shopMsg, after, onClose, startTab }: {
  title?: string; dataPanel?: string; dataShop?: string
  keeper?: { name: string; line: string } | null
  intro?: ReactNode
  /** the shop's own currency formatter (Marks on Nyx, dewls at a Burrfolk stall) */
  money: (n: number) => string
  purse: number
  buy?: ShopItem[]
  /** M381: the shop's checkout engine (its state, its own one-unit buy step, its commit). Every buy goes through the cart. */
  cart?: CartEngine<S>
  /** undefined = this shop buys nothing back: no Sell tab */
  sell?: ShopItem[]
  onSell?: (id: string, n: number) => void
  msg?: string | null
  /** under the grid (a supplier's season contracts) */
  after?: ReactNode
  /** omitted = drawn bare, inside another frame (the camp stall's talk bubble) */
  onClose?: () => void
  startTab?: 'buy' | 'sell'
}) {
  const tabs = [...(buy ? [{ id: 'buy', label: SHOP_LABEL.buy }] : []), ...(sell ? [{ id: 'sell', label: SHOP_LABEL.sell }] : [])]
  const [tab, setTab] = useState<string>(startTab && tabs.some(t => t.id === startTab) ? startTab : tabs[0]?.id ?? 'buy')
  const list = (tab === 'sell' ? sell : buy) ?? []
  const [pick, setPick] = useState<string | null>(list[0]?.id ?? null)
  useEffect(() => { if (!list.some(i => i.id === pick)) setPick(list[0]?.id ?? null) }, [tab, list.map(i => i.id).join('|')])   // eslint-disable-line react-hooks/exhaustive-deps
  const it = list.find(i => i.id === pick) ?? null
  // M339: a press remembers the purse + bag, the shop's rule runs, and the render after it says whether anything moved
  const trade = useRef<{ kind: 'buy' | 'sell'; purse: number; inv: unknown } | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => { const t = trade.current; if (!t) return; trade.current = null; sfx(tradeSound(t.kind, t.purse !== purse || t.inv !== getInv())) }, [tick])   // eslint-disable-line react-hooks/exhaustive-deps
  const press = (kind: 'buy' | 'sell', f?: (id: string, n: number) => void) => f && ((id: string, n: number) => { trade.current = { kind, purse, inv: getInv() }; f(id, n); setTick(x => x + 1) })
  // M381: the cart, the counter, MAX
  const [lines, setLines] = useState<CartLine[]>([])
  const [qty, setQty] = useState(1)
  const [cartMsg, setCartMsg] = useState<string | null>(null)
  useEffect(() => { setQty(1) }, [pick, tab])
  const priceOf = (id: string) => buy?.find(i => i.id === id)?.price ?? 0
  const total = cartTotal(lines, priceOf)
  const invNow = getInv()
  // MAX for the picked tile = what MORE fits on top of the cart: the purse left, the bag room left (the shop's own step), the stock left
  const maxOf = (x: ShopItem | null): number => {
    if (!x || x.status || !engine) return 0
    const inCart = lines.find(l => l.id === x.id)?.n ?? 0
    return maxQty(affordable(x.price, purse - total, Infinity), roomFor(engine.start(), lines, x.id, engine.step), (x.max ?? Infinity) - inCart)
  }
  const buyMax = useMemo(() => (tab === 'buy' ? maxOf(it) : 0), [tab, it?.id, lines, purse, invNow])   // eslint-disable-line react-hooks/exhaustive-deps
  const add = () => { if (!it || buyMax < 1) return; setLines(addToCart(lines, it.id, clampQty(qty, buyMax))); setCartMsg(null); setQty(1) }
  const checkout = () => {
    if (!engine) return
    if (!lines.length) { setCartMsg(CART_LABEL.nothing(WHY_LABEL.empty)); return }
    trade.current = { kind: 'buy', purse, inv: getInv() }
    const r = checkoutCart(engine.start(), lines, engine.step)
    if (r.ok) { engine.commit(r.s, lines); setLines([]); setCartMsg(null) }
    else {
      const name = buy?.find(i => i.id === r.at)?.name ?? ''
      const upto = lines.slice(0, lines.findIndex(l => l.id === r.at) + 1)
      setCartMsg(CART_LABEL.nothing(whyToast(r.why, { coin: coinWord(money), name, over: cartTotal(upto, priceOf) > purse })))
    }
    setTick(x => x + 1)
  }
  const msg = cartMsg ?? shopMsg
  const bare = !onClose
  const purseText = money(Math.floor(purse))
  const body = (
    <div className={bare ? '' : 'px-4 pt-4 pb-4'} style={{ color: H.ink }} data-shop={dataShop} data-shop-grid={dataShop ?? ''} data-shop-tab-now={tab}>
      {(keeper || !bare) && (
        <div className="flex items-start gap-3 mb-2">
          <div className="min-w-0 flex-1 text-[14px] leading-snug" data-shop-keeper={keeper?.name ?? ''}>
            {keeper && <><span className="font-bold" style={{ ...hearthDisplay, color: H.ink }}>{keeper.name}</span>{keeper.line && <span style={{ ...hearthDisplay, color: H.inkSoft }}>{`  ${keeper.line}`}</span>}</>}
          </div>
          <span className="shrink-0 tabular-nums text-[13px] font-bold rounded-full px-3 h-7 grid place-items-center" data-purse={Math.floor(purse)}
                style={{ background: H.paperLo, boxShadow: 'inset 0 1px 3px rgba(58,39,22,.3)', color: H.ink }}>Purse · {purseText}</span>
        </div>
      )}
      {bare && !keeper && <div className="flex justify-end mb-1"><span className="tabular-nums text-[12.5px] font-bold" data-purse={Math.floor(purse)} style={{ color: H.ink }}>{purseText}</span></div>}
      {intro && <div className="text-[12.5px] mb-2" style={{ color: H.inkSoft }}>{intro}</div>}
      {tabs.length > 1 && <div className="mb-2" data-shop-tabs={tabs.map(t => t.id).join(',')}>{/* checks pick a tab by its button text */}
        <HearthTabs tabs={tabs} active={tab} onPick={setTab} />
      </div>}
      <div className={`flex gap-3 ${bare ? 'flex-col' : 'items-start'}`}>
        <div className="min-w-0 flex-1 grid gap-1.5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${bare ? 74 : 82}px, 1fr))` }} data-shop-tiles={tab}>
          {!list.length && <div className="col-span-full text-[13px] py-3" style={{ color: H.inkSoft }} data-shop-empty>{tab === 'sell' ? SHOP_LABEL.empty : ''}</div>}
          {list.map((x, i) => {
            const short = tab === 'buy' && !x.status ? shortBy(x.price, purse) : 0
            const on = x.id === pick, dim = !!x.status || short > 0
            return (
              <button key={x.id} type="button" onClick={() => setPick(x.id)} title={x.name} {...attrsOf(x.attrs)}
                      data-shop-tile={x.id} data-short={short} data-status={x.status ?? undefined}
                      className="hearth-tile group relative flex flex-col items-center gap-0.5 pt-1.5 pb-1 rounded-[12px] transition-all"
                      style={{ animationDelay: `${Math.min(i, 14) * 18}ms`, background: on ? 'rgba(200,100,42,.13)' : 'transparent', boxShadow: on ? `inset 0 0 0 2px ${H.ember}` : undefined }}>
                <span className="transition-transform group-hover:-translate-y-0.5"><ItemWell x={x} size={bare ? 50 : 56} dim={dim} /></span>
                <span className="text-[11.5px] leading-[13px] text-center line-clamp-2 px-0.5 font-semibold" style={{ color: dim ? H.inkFaint : H.ink }}>{x.name}</span>
                <span className="text-[11.5px] tabular-nums font-bold leading-[14px] text-center px-0.5" data-tile-price={x.price}
                      style={{ color: short ? H.rust : x.status ? H.inkFaint : H.emberLo }}>
                  {x.status ?? (short ? needLabel(short, money) : money(x.price))}
                </span>
                {!!x.badge && x.badge > 1 && <HearthBadge n={x.badge} />}
              </button>
            )
          })}
        </div>
        <div className={bare ? '' : 'w-[200px] shrink-0'} data-shop-card={it?.id ?? ''}>
          {it ? <Card x={it} tab={tab} purse={purse - (tab === 'buy' ? total : 0)} money={money} qty={qty} setQty={setQty} max={tab === 'buy' ? buyMax : (it.badge ?? 0)} onAdd={add} onSell={press('sell', onSell)} />
            : <div className="rounded-[12px] px-3 py-6 text-[13px] italic text-center" style={{ border: '1.5px dashed rgba(58,39,22,.25)', color: H.inkFaint }}>{SHOP_LABEL.pick}</div>}
        </div>
      </div>
      {tab === 'buy' && engine && <Cart lines={lines} items={buy ?? []} money={money} total={total} purse={purse} bare={bare}
        onQty={(id, n) => { setLines(setLineQty(lines, id, n)); setCartMsg(null) }} onRemove={id => { setLines(removeLine(lines, id)); setCartMsg(null) }} onCheckout={checkout} />}
      {after}
      <div className="mt-2 min-h-[18px] text-[12.5px]" style={{ color: H.inkSoft }} data-shop-msg>{msg ?? ''}</div>
    </div>
  )
  if (bare) return body
  return <HearthFrame title={title} maxWidth={600} onClose={onClose} fixed dataPanel={dataPanel}>{body}</HearthFrame>
}

const attrsOf = (a?: Record<string, string>) => Object.fromEntries(Object.entries(a ?? {}).map(([k, v]) => [k.startsWith('data-') ? k : `data-${k}`, v]))

function ItemWell({ x, size, dim }: { x: ShopItem; size: number; dim?: boolean }) {
  const src = x.icon || (x.itemId ? itemDef(x.itemId).icon : '')
  if (src) return <Well size={size} dim={dim}><img src={src} alt="" width={Math.round(size * 0.72)} height={Math.round(size * 0.72)} draggable={false} onError={e => { e.currentTarget.style.visibility = 'hidden' }} /></Well>
  return <Well itemId={x.itemId ?? x.id} size={size} dim={dim} />
}

function Card({ x, tab, purse, money, qty, setQty, max, onAdd, onSell }: { x: ShopItem; tab: string; purse: number; money: (n: number) => string; qty: number; setQty: (n: number) => void; max: number; onAdd: () => void; onSell?: (id: string, n: number) => void }) {
  const short1 = shortBy(x.price, purse), have = x.badge ?? 0, n = clampQty(qty, max)
  return (
    <div key={x.id} className="hearth-card rounded-[12px] px-3 py-3 flex flex-col items-center gap-1.5 text-center"
         style={{ background: 'linear-gradient(180deg, #fffaf0, #f6ead2)', boxShadow: '0 6px 14px rgba(58,39,22,.22), 0 1px 2px rgba(58,39,22,.25)' }}>
      <ItemWell x={x} size={84} />
      <div className="text-[16px] font-semibold leading-tight" style={{ ...hearthDisplay, color: H.ink }} data-card-name>{x.name}</div>
      {x.line && <div className="text-[12.5px] leading-snug" style={{ color: H.inkSoft }} data-card-line>{x.line}</div>}
      {x.effect && <div className="text-[12.5px] font-semibold" style={{ color: H.moss }} data-card-effect>{x.effect}</div>}
      <div className="text-[13px] tabular-nums font-bold" style={{ color: H.emberLo }}>{money(x.price)}{tab === 'sell' ? ` · ${SHOP_LABEL.inBag(have)}` : ''}</div>
      {tab === 'buy' && (x.status
        ? <span data-shop-status={x.id} data-buy={x.id}><HearthButton small disabled onClick={() => {}}>{x.status}</HearthButton></span>
        : <div className="flex flex-col items-center gap-1.5 mt-0.5" data-buy={x.id} data-price={x.price}>
            {x.max !== 1 && <QtyCounter n={n} max={max} onChange={setQty} withMax data="buy" />}
            <span data-cart-add={x.id} data-sfx-own><HearthButton small primary disabled={max < 1} onClick={onAdd}>{`${CART_LABEL.add}${n > 1 ? ` · ${money(x.price * n)}` : ''}`}</HearthButton></span>
          </div>)}
      {tab === 'buy' && !x.status && max < 1 && short1 > 0 && <div className="text-[12px] font-semibold" style={{ color: H.rust }} data-card-short={short1}>{needLabel(short1, money)}</div>}
      {tab === 'sell' && <div className="flex flex-col items-center gap-1.5 mt-0.5">
        {have > 1 && <QtyCounter n={n} max={have} onChange={setQty} withMax data="sell" />}
        <span data-shop-sell={n} data-sfx-own><HearthButton small primary disabled={have < 1} onClick={() => onSell?.(x.id, Math.max(1, n))}>{`${SHOP_LABEL.sellN(Math.max(1, n))} · ${money(x.price * Math.max(1, n))}`}</HearthButton></span>
      </div>}
      {x.extra}
    </div>
  )
}

/** M381: the cart under the grid: a line per item (its counter + its total + remove), the cart total, one Checkout (all or nothing) */
function Cart({ lines, items, money, total, purse, bare, onQty, onRemove, onCheckout }: {
  lines: CartLine[]; items: ShopItem[]; money: (n: number) => string; total: number; purse: number; bare: boolean
  onQty: (id: string, n: number) => void; onRemove: (id: string) => void; onCheckout: () => void
}) {
  if (!lines.length) return <div className="mt-2 text-[12px] italic" style={{ color: H.inkFaint }} data-cart="0">{`${CART_LABEL.cart} · 0`}</div>
  const over = shortBy(total, purse)
  return (
    <div className="mt-2 rounded-[12px] px-2.5 py-2" data-cart={lines.length} data-cart-total={total}
         style={{ background: 'rgba(58,39,22,.06)', boxShadow: 'inset 0 0 0 1.5px rgba(58,39,22,.15)' }}>
      <div className="text-[12px] font-bold mb-1" style={{ ...hearthDisplay, color: H.ink }}>{CART_LABEL.cart}</div>
      {lines.map(l => { const x = items.find(i => i.id === l.id); if (!x) return null
        return (
          <div key={l.id} className="flex items-center gap-2 py-0.5" data-cart-line={l.id} data-cart-n={l.n}>
            <ItemWell x={x} size={bare ? 26 : 30} />
            <span className="min-w-0 flex-1 text-[12.5px] font-semibold truncate text-left" style={{ color: H.ink }}>{x.name}</span>
            {x.max === 1 ? <span className="text-[12.5px] tabular-nums" style={{ color: H.ink }}>1</span>
              : <QtyCounter n={l.n} max={x.max ?? QTY_CAP} onChange={n => onQty(l.id, n)} data="line" />}
            <span className="w-[74px] text-right text-[12.5px] tabular-nums font-bold" style={{ color: H.emberLo }}>{money(x.price * l.n)}</span>
            <button type="button" aria-label={CART_LABEL.remove} title={CART_LABEL.remove} data-cart-remove={l.id} onClick={() => onRemove(l.id)}
                    style={{ border: 0, background: 'none', cursor: 'pointer', color: H.rust, font: '700 14px system-ui', width: 20 }}>×</button>
          </div>
        ) })}
      <div className="flex items-center gap-2 mt-1.5 pt-1.5" style={{ borderTop: '1px solid rgba(58,39,22,.15)' }}>
        <span className="flex-1 text-[13px] font-bold tabular-nums" style={{ color: over ? H.rust : H.ink }} data-cart-sum={total}>{`${CART_LABEL.total} · ${money(total)}`}{over ? ` · ${needLabel(over, money)}` : ''}</span>
        <span data-checkout data-sfx-own><HearthButton small primary onClick={onCheckout}>{CART_LABEL.checkout}</HearthButton></span>
      </div>
    </div>
  )
}
