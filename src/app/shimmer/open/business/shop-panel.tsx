'use client'
// THE SHOP DOORS' PANELS (play lane, 2026-11-16). Alex 11-16: no interiors for now; "interact with a door and it opens a
// panel for that shop". One panel per canon storefront on the continent (the town kit's `b.front` ids).
//
// ★ WHAT IS BEHIND EACH DOOR (Alex 11-16):
//   · Eyuun's Bookstore → the house of tales (the live /bookstore audiobook player, opened beside the game).
//   · The Travelers Station → THE STARFORGE only (a ticket in Marks, then /nolmir/starforge). Since M498 (Alex 12-07) the
//     rest of the 11-17 ship menu (Expedition, Season Crucible) sits on the player's ship beside it (ShipMenu, at Franky).
//   · The Spirit Corner → a panel only, for now ("panel only", not a door to the plot: city-only travel stands).
//   · The Kindled Mug is a TAVERN (never a potion shop). It, the Forgelight Inn, the Smithy and the Grand Exchange show
//     their name and "closed for now" until each gets stock. Keepers, their names and every line are Magii's / @lark's.
// ★ Copy stays plain and neutral: no keeper speaks here until lark writes them.
import { useEffect, useState } from 'react'
import { useMountSound } from '../shared/ui-sounds'   // M339: shop-open
import { IdonyPanel, RunesmithPanel } from './smith-panel'
import { IdrisPanel } from './idris-panel'   // M93 s3
import { FRONT_SHOPS } from './doors'
export { FRONT_SHOPS } from './doors'
import { HearthFrame, H, hearthDisplay, HearthButton } from '../../ui/hearth'
import { hudSay } from '../shared/game-hud'
import type { Ledger } from '../trade'
import { CrucibleDestinations } from '../ather/crucible-lobby'   // M520 s1: Franky's card = destinations -> the chord lobby (Crucible dressing)
import { queueAsked } from '../ather/crucible-queue'
import { FURNITURE, stockOf } from '../ather/furniture'
import { itemDef } from '../shared/inventory'
import { getInv, setInv, useInv } from '../shared/bag'
import { buyDecor } from './decor-shop'
import { buySorbz } from './sorbz-stall'   // BETA M333
import { ALBUMS, sorbzItem, sorbzLabel, sorbzBlurb, sorbzBoughtToast, SORBZ_PRICE, SORBZ_STALL, firstBuyLine } from '../shared/sorbz'
import { setAt } from '../continent/concerts'
import { dayProgress } from '../../engine/day-cycle'
import { buyBundle } from './smokehouse'
import { bottlesIn, sellBottles } from './corkhouse'
import { SMOKEHOUSE_STOCK } from '../ather/cooking'
import { ShopGrid, effectLine, type ShopItem } from '../shared/shop-grid'   // M316: the one shop panel
import { boughtLine, type CartEngine, type CartLine } from '../shared/shop-grid-model'   // M381: every shop checks out a cart, all or nothing
import { useLoadout, setLoadout, getLoadout, claimKaelsArms } from '../shared/loadout'   // M179: the rack names the gun's class (either slot takes any gun)
import { buyGun, buySigil, shopName, GUN_PRICES, SIGIL_PRICE, SIGIL_ITEM, buySight, stockOf as gunStockOf, shopGunsOf, SIGHT_PRICES } from './gun-shop'   // furniture has its own stockOf
import { ownedSights, sightName, fittedSight, fitSight, unfitSight } from '../shared/gun-fit'   // M81 s3a; M178 s2: fit / take off at the counter
import { RANGE_GUNS } from '../shared/gunplay'
import { yardRows, buyPart, slotName, yardPartIcon } from './courser-yard'
import { PART_LABEL } from '../courser-build'   // M342: a part's own 'does' line on the card
import { makeOfTown, modelsOfMake, buyCourser, DARTER_MODEL } from './courser-lot'
import { useFleet, getFleet, setFleet } from '../shared/fleet'
import { courserRows, wearCourserKeys, yardHoldsKeys, courserIcon } from '../shared/courser-keys'   // BETA M422 fix: the shipyard's stored coursers
import { play as sfx } from '../shared/sfx'

/** a ticket to the Starforge (an emergency-fund sized price, Alex 11-16). TODO(world): move onto economy/prices.ts LADDER */
export const STARFORGE_TICKET = 250

export function ShopPanel({ id, ledger, setLedger, onClose, isTouch }: {
  id: string; ledger: Ledger; setLedger: (l: Ledger) => void; onClose: () => void; isTouch: boolean
}) {
  useMountSound('shop-open')   // M339: before the early return (a hook); ather/page.tsx skips the generic open for 'shop'
  const town = id.split(':')[1] ?? ''
  id = id.split(':')[0]   // a door in every town carries its town after the id (front:smokehouse:<town>, doors.ts)
  const shop = FRONT_SHOPS[id]
  if (!shop) return null
  if (shop.kind === 'station') return <StationPanel ledger={ledger} setLedger={setLedger} onClose={onClose} isTouch={isTouch} />
  if (shop.kind === 'temple') return <TemplePanel ledger={ledger} setLedger={setLedger} onClose={onClose} />
  if (shop.kind === 'books') return (
    <HearthFrame title={shop.name} maxWidth={420} onClose={onClose} fixed dataPanel="shop-panel">
      <div className="px-4 pt-4 pb-4 text-[14px] leading-snug" style={{ color: H.ink }} data-shop={id}>
        <p style={{ ...hearthDisplay, color: H.inkSoft }}>{shop.line}</p>
        <div className="flex justify-end mt-4">
          <HearthButton small primary onClick={() => { window.open('/bookstore?from=continent', '_blank', 'noopener'); onClose() }}>Go in</HearthButton>
        </div>
      </div>
    </HearthFrame>
  )
  if (shop.kind === 'smokehouse') return <SmokehousePanel ledger={ledger} setLedger={setLedger} onClose={onClose} />
  if (shop.kind === 'corkhouse') return <CorkhousePanel ledger={ledger} setLedger={setLedger} onClose={onClose} />   // M57 s4
  if (shop.kind === 'gunshop') return <GunShopPanel town={town} ledger={ledger} setLedger={setLedger} onClose={onClose} />
  if (shop.kind === 'courseryard') return <CourserYardPanel ledger={ledger} setLedger={setLedger} onClose={onClose} />
  if (shop.kind === 'courserlot') return <CourserLotPanel town={town} ledger={ledger} setLedger={setLedger} onClose={onClose} />
  if (shop.kind === 'shipyard') return <ShipyardPanel onClose={onClose} />
  if (shop.kind === 'sorbz') return <SorbzStall ledger={ledger} setLedger={setLedger} onClose={onClose} />   // BETA M333
  if (stockOf(id).length) return <DecorShop id={id} ledger={ledger} setLedger={setLedger} onClose={onClose} />
  return (
    <HearthFrame title={shop.name} maxWidth={380} onClose={onClose} fixed dataPanel="shop-panel">
      <div className="px-4 pt-4 pb-5 text-[14px] leading-snug" style={{ color: H.ink }} data-shop={id} data-closed>
        {shop.line && <p style={{ ...hearthDisplay, color: H.inkSoft }}>{shop.line}</p>}
        <p className="mt-2 font-semibold" style={hearthDisplay}>Closed for now.</p>
      </div>
    </HearthFrame>
  )
}

/** the Starforge hero: the ticket in Marks, then /nolmir/starforge (Veyra's Station, and the centre of the ship's menu) */
export function StarforgeHero({ ledger, setLedger, minHeight = 300 }: { ledger: Ledger; setLedger: (l: Ledger) => void; minHeight?: number }) {
  const [msg, setMsg] = useState<string | null>(null)
  const [going, setGoing] = useState(false)
  // ★ Nolmir is SHELVED (games.ts tier back-room, Alex 08-06): the proxy 307s the public to /room, so a ticket would take
  //   their Marks and land them nowhere. Ask the route first; only a line that answers sells tickets (the owner's does).
  const [running, setRunning] = useState<boolean | null>(null)
  useEffect(() => {
    let live = true
    fetch('/nolmir/starforge', { redirect: 'manual', cache: 'no-store' }).then(r => { if (live) setRunning(r.type !== 'opaqueredirect' && r.ok) }).catch(() => { if (live) setRunning(false) })
    return () => { live = false }
  }, [])
  const dear = ledger.marks < STARFORGE_TICKET
  const board = () => {
    if (!running) return
    if (dear) { setMsg(`A ticket is ${STARFORGE_TICKET} Marks. You have ${Math.floor(ledger.marks)}.`); return }
    setLedger({ ...ledger, marks: ledger.marks - STARFORGE_TICKET })
    hudSay(`Ticket to the Starforge · −${STARFORGE_TICKET} Marks`, 'item')
    setGoing(true)
    setTimeout(() => { window.location.href = '/nolmir/starforge?from=continent' }, 700)
  }
  return (
    <div className="relative rounded-[14px] overflow-hidden flex flex-col justify-end h-full" data-hero="starforge"
      style={{ minHeight, background: '#05060a url(/nolmir/card.webp) center / cover no-repeat', boxShadow: '0 6px 18px rgba(0,0,0,.35)', opacity: going ? 0.6 : 1, transition: 'opacity .5s' }}>
      <div className="p-4" style={{ background: 'linear-gradient(180deg, rgba(5,6,10,0) 0%, rgba(5,6,10,.85) 70%)' }}>
        <div className="text-[24px] font-semibold" style={{ ...hearthDisplay, color: '#f4e6c8' }}>The Starforge</div>
        {running === false && <div className="text-[13px] mt-1" style={{ color: '#d9c9a8' }} data-starforge-closed>The line isn't running yet.</div>}
        {msg && <div className="text-[13px] mt-1 font-semibold" style={{ color: '#ff9b84' }} data-shop-msg>{msg}</div>}
        <div className="flex justify-end mt-2">
          <HearthButton small primary disabled={going || !running} onClick={board}>{going ? 'Boarding…' : `Ticket · ${STARFORGE_TICKET} M`}</HearthButton>
        </div>
      </div>
    </div>
  )
}

/** BETA M498 (Alex 12-07): "the travelers station in rune hold is only going to be for the crucible at starforge". Veyra's
 *  Station = the Starforge hero alone; the rest of the 11-17 ship menu moved onto the player's ship (ShipMenu). */
function StationPanel({ ledger, setLedger, onClose }: { ledger: Ledger; setLedger: (l: Ledger) => void; onClose: () => void; isTouch: boolean }) {
  return (
    <HearthFrame title="Travelers Station" maxWidth={440} onClose={onClose} fixed dataPanel="shop-panel"
      footer={<span className="text-[12px]" style={hearthDisplay}>{Math.floor(ledger.marks).toLocaleString()} Marks</span>}>
      <div className="px-4 pt-4 pb-4" data-shop="station">
        <StarforgeHero ledger={ledger} setLedger={setLedger} />
      </div>
    </HearthFrame>
  )
}

/** BETA M498 (Alex 12-07): "the players ship gets the extended version with the expedition panel and season crucible panel to
 *  the left and right of it": three columns, Expedition | the Starforge | Season Crucible (desktop only, M305). The two side
 *  cards keep the 11-17 menu's placeholder words; the Season Expedition card is not on it (Alex named only these three). */
export function ShipMenu({ ledger, setLedger }: { ledger: Ledger; setLedger: (l: Ledger) => void }) {
  const Card = ({ title, soon, id }: { title: string; soon?: boolean; id: string }) => (
    <div className="rounded-[14px] flex flex-col justify-between px-4 py-3 h-full" data-card={id} data-soon={soon ? '' : undefined}
      style={{ minHeight: 300, background: 'rgba(60,40,24,.10)', boxShadow: `inset 0 0 0 1.5px ${H.rule}` }}>
      <div className="text-[18px] font-semibold" style={{ ...hearthDisplay, color: H.ink }}>{title}</div>
      <span className="text-[12px] uppercase tracking-[0.18em] font-semibold self-end" style={{ ...hearthDisplay, color: H.inkSoft }}>{soon ? 'Coming soon' : 'Not running yet'}</span>
    </div>
  )
  // BETA M493 s7b (Alex 12-08): with ?crucibleq=1 the Season Crucible card IS the Crucible's queue. M520 s1 (Alex 12-09): it is now a
  // destination picker; Crucible opens the universal chord lobby in the Crucible dressing (invite, Launch / Launch now / Abort there)
  const [cq] = useState(() => typeof location !== 'undefined' && queueAsked(location.search))
  return (
    <div className="grid gap-3 grid-cols-[1fr_1.3fr_1fr] items-stretch" data-ship-menu>
      <div data-col="expedition"><Card id="expedition" title="Expedition" /></div>
      <div data-col="starforge"><StarforgeHero ledger={ledger} setLedger={setLedger} /></div>
      <div data-col="season-crucible">{cq
        ? <div className="rounded-[14px] flex flex-col px-4 py-3 h-full" data-card="season-crucible" style={{ minHeight: 300, background: 'rgba(60,40,24,.10)', boxShadow: `inset 0 0 0 1.5px ${H.rule}`, color: H.ink }}>
            <div className="text-[18px] font-semibold" style={{ ...hearthDisplay, color: H.ink }}>Season Crucible</div>
            <CrucibleDestinations />   {/* a plain element (not the inline Card component): the lobby keeps its state across renders */}
          </div>
        : <Card id="season-crucible" title="Season Crucible" soon />}</div>
    </div>
  )
}

/** THE ENCHANT TEMPLE (the Citadel, Magii + Alex 11-16): Idony inscribes vessels, her twin works weapons and sigils,
 *  and the Enchant seat's runesmith cuts the Enchant and Manalic letters (world/schools.md › THE EIGHT RUNESMITH SEATS). */
function TemplePanel({ ledger, setLedger, onClose }: { ledger: Ledger; setLedger: (l: Ledger) => void; onClose: () => void }) {
  const [at, setAt] = useState<'hall' | 'idony' | 'smith' | 'idris'>('hall')
  if (at === 'idony') return <IdonyPanel ledger={ledger} setLedger={setLedger} onClose={onClose} onBack={() => setAt('hall')} />
  if (at === 'idris') return <IdrisPanel ledger={ledger} setLedger={setLedger} onClose={onClose} onBack={() => setAt('hall')} />
  if (at === 'smith') return <RunesmithPanel seat="enchant" ledger={ledger} setLedger={setLedger} onClose={onClose} onBack={() => setAt('hall')} />
  const counters: { who: string; what: string; go?: () => void }[] = [
    { who: 'Idony', what: 'Vessels inscribed', go: () => setAt('idony') },
    { who: 'The runesmith', what: 'Enchant and Manalic letters', go: () => setAt('smith') },
    { who: 'Idris', what: 'Weapons and sigils', go: () => setAt('idris') },   // M93 s3: Idony's twin (Magii 6a20625)
  ]
  return (
    <HearthFrame title="Enchant Temple" maxWidth={600} onClose={onClose} fixed dataPanel="shop-panel">
      <div className="px-4 pt-4 pb-4 text-[14px] leading-snug" style={{ color: H.ink }} data-shop="enchant-temple">
        <p style={{ ...hearthDisplay, color: H.inkSoft }}>{FRONT_SHOPS['enchant-temple'].line}</p>
        <div className="grid grid-cols-3 gap-3 mt-3">
          {counters.map(c => (
            <button key={c.who} type="button" disabled={!c.go} onClick={c.go} data-counter={c.who} className="rounded-[12px] px-3 py-3 text-left transition-all enabled:hover:-translate-y-px"
              style={{ background: 'rgba(255,250,235,.45)', boxShadow: `inset 0 0 0 1px ${c.go ? H.ember : H.rule}`, opacity: c.go ? 1 : 0.6 }}>
              <div className="text-[16px] font-semibold" style={{ ...hearthDisplay, color: H.ink }}>{c.who}</div>
              <div className="text-[12px]" style={{ color: H.inkSoft }}>{c.what}</div>
              {!c.go && <div className="text-[12px] mt-2 font-semibold" style={hearthDisplay} data-closed>Closed for now.</div>}
            </button>
          ))}
        </div>
      </div>
    </HearthFrame>
  )
}

/** A storefront that stocks DECOR (ather/furniture.ts › sold): unique pieces for the plot, bought for Marks into the bag.
 *  Rune Hold's Smithy (ironwork) and the Citadel's Grand Exchange (stone + mana-cell pieces). */
function DecorShop({ id, ledger, setLedger, onClose }: { id: string; ledger: Ledger; setLedger: (l: Ledger) => void; onClose: () => void }) {
  const shop = FRONT_SHOPS[id], inv = useInv()
  const [msg, setMsg] = useState<string | null>(null)
  const items: ShopItem[] = stockOf(id).map(pid => {
    const f = FURNITURE[pid], have = countIn(inv, pid)
    return { id: pid, itemId: pid, name: f.name, line: f.blurb, price: f.sold!.price, badge: have || undefined, attrs: { 'decor-item': pid } }
  })
  const cart: CartEngine<LI> = {   // M381: each unit one ordinary buyDecor, the whole cart or nothing
    start: () => ({ ledger, inv: getInv() }),
    step: pid => s => { const b = buyDecor(s.ledger, s.inv, pid, id); return b.ok ? { ok: true, s: { ledger: b.ledger, inv: b.inv } } : { ok: false, why: b.why } },
    commit: (s, lines) => { setLedger(s.ledger); setInv(s.inv); const t = boughtLine(lines, x => FURNITURE[x].name); setMsg(t); hudSay(t, 'item') },
  }
  return <ShopGrid title={shop.name} dataPanel="shop-panel" dataShop={id} keeper={shop.line ? { name: '', line: shop.line } : null}
    intro="Pieces for your plot. Set them from the planning table at home." money={marks} purse={ledger.marks} buy={items} cart={cart} msg={msg} onClose={onClose} />
}

/** THE SORBZ STALL (BETA M333; canon 105786e: sold in the Nyx, for Marks, at the concerts): the three acts' Sorbz (one album each) and
 *  the Sorbz Cradle that plays one on the plot. Words: lark 11-30d SIGNED (C1 label + blurb, C2 toast; the Cradle's B1/B2 via furniture.ts). */
/** M410 (lark 11-30d C3): acts that already said their first-buy line this page visit */
const firstBuySaid = new Set<string>()
function SorbzStall({ ledger, setLedger, onClose }: { ledger: Ledger; setLedger: (l: Ledger) => void; onClose: () => void }) {
  const shop = FRONT_SHOPS.sorbz, inv = useInv()
  const [msg, setMsg] = useState<string | null>(null)
  const orbs: ShopItem[] = ALBUMS.map(a => { const id = sorbzItem(a.id), have = countIn(inv, id); return { id, itemId: id, name: sorbzLabel(a.title), line: sorbzBlurb(a.title, a.actName), price: SORBZ_PRICE, badge: have || undefined, attrs: { 'sorbz-item': a.id } } })
  const cradles: ShopItem[] = stockOf(SORBZ_STALL).map(pid => { const f = FURNITURE[pid], have = countIn(inv, pid); return { id: pid, itemId: pid, name: f.name, line: f.blurb, price: f.sold!.price, badge: have || undefined, attrs: { 'decor-item': pid } } })
  const albumOf = (pid: string) => ALBUMS.find(x => sorbzItem(x.id) === pid)
  const cart: CartEngine<LI> = {   // M381: a Sorbz through buySorbz, a Cradle through buyDecor; the whole cart or nothing
    start: () => ({ ledger, inv: getInv() }),
    step: pid => s => { const a = albumOf(pid)
      if (a) { const b = buySorbz(s.ledger.marks, s.inv, a.id); return b.ok ? { ok: true, s: { ledger: { ...s.ledger, marks: b.marks }, inv: b.inv } } : { ok: false, why: b.why } }
      const b = buyDecor(s.ledger, s.inv, pid, SORBZ_STALL); return b.ok ? { ok: true, s: { ledger: b.ledger, inv: b.inv } } : { ok: false, why: b.why } },
    commit: (s, lines) => { setLedger(s.ledger); setInv(s.inv); const a = lines.length === 1 ? albumOf(lines[0].id) : undefined
      if (lines.some(x => albumOf(x.id))) { const set = setAt(dayProgress() * 24), c3 = firstBuyLine(set.live ? set.artist.id : null, firstBuySaid)   // M410: C3, the act on stage
        if (c3) hudSay(`${set.artist.name}: ${c3}`, 'chat') }
      if (a) { const t = sorbzBoughtToast(a.title); setMsg(t); hudSay(t, 'item', 4); return }
      const t = boughtLine(lines, x => { const al = albumOf(x); return al ? sorbzLabel(al.title) : FURNITURE[x].name }); setMsg(t); hudSay(t, 'item') },
  }
  return <ShopGrid title={shop.name} dataPanel="shop-panel" dataShop="sorbz" money={marks} purse={ledger.marks} buy={[...orbs, ...cradles]} cart={cart} msg={msg} onClose={onClose} />
}
/** THE SMOKEHOUSE (RULED 11-17, world/cuisine.md): farmed meat by the bundle, for roasting at the keeper's Ather hearth (the
 *  cooking room). Stock + prices: ather/cooking.ts › SMOKEHOUSE_STOCK. */
/** THE CORKHOUSE (M57 s4; RULED 11-21): the only counter that buys a keeper's bottles. One tile per bottle in the bag (best price
 *  first): sell one, or all of that kind. Bottles out and Marks in, both or neither (corkhouse.ts). M316: the Sell tab of the one grid. */
function CorkhousePanel({ ledger, setLedger, onClose }: { ledger: Ledger; setLedger: (l: Ledger) => void; onClose: () => void }) {
  const shop = FRONT_SHOPS.corkhouse, inv = useInv(), rows = bottlesIn(inv)
  const [msg, setMsg] = useState<string | null>(null)
  const sell = (id: string, n: number) => {
    const r = sellBottles(ledger, getInv(), id, n), name = itemDef(id).name
    if (!r.ok) { setMsg(r.why); return }
    setLedger(r.ledger); setInv(r.inv)
    const line = `${name}${n > 1 ? ` × ${n}` : ''} sold · +${r.paid.toLocaleString()} Marks`
    setMsg(line); hudSay(line, 'item')
  }
  const items: ShopItem[] = rows.map(r => ({ id: r.id, itemId: r.id, name: itemDef(r.id).name, line: itemDef(r.id).blurb, effect: effectLine(r.id), price: r.each, badge: r.n, attrs: { 'cork-row': r.id } }))
  return <ShopGrid title={shop.name} dataPanel="shop-panel" dataShop="corkhouse"
    intro={rows.length ? 'Bottles from your alchemy set sell here. A better grade fetches more.' : <span data-cork-empty>You carry no bottles. Brew some at your alchemy set and bring them through the gate.</span>}
    money={marks} purse={ledger.marks} sell={items} onSell={sell} msg={msg} onClose={onClose} />
}
function SmokehousePanel({ ledger, setLedger, onClose }: { ledger: Ledger; setLedger: (l: Ledger) => void; onClose: () => void }) {
  const shop = FRONT_SHOPS.smokehouse
  const [msg, setMsg] = useState<string | null>(null)
  const items: ShopItem[] = SMOKEHOUSE_STOCK.map(b => { const d = itemDef(b.id); return { id: b.id, itemId: b.id, name: d.name, line: d.blurb, price: b.price, badge: b.n, attrs: { bundle: b.id } } })
  const cart: CartEngine<LI> = {   // M381: each bundle one ordinary buyBundle, the whole cart or nothing
    start: () => ({ ledger, inv: getInv() }),
    step: id => s => { const x = buyBundle(s.ledger, s.inv, id); return x.ok ? { ok: true, s: { ledger: x.ledger, inv: x.inv } } : { ok: false, why: x.why } },
    commit: (s, lines) => { setLedger(s.ledger); setInv(s.inv); const t = boughtLine(lines.map(l => ({ id: l.id, n: l.n * (SMOKEHOUSE_STOCK.find(x => x.id === l.id)?.n ?? 1) })), x => itemDef(x).name, true); setMsg(t); hudSay(t, 'item') },
  }
  return <ShopGrid title={shop.name} dataPanel="shop-panel" dataShop="smokehouse" keeper={shop.line ? { name: '', line: shop.line } : null}
    intro="Take it home through the gate and roast it at the hearth on your Hearth Pad." money={marks} purse={ledger.marks} buy={items} cart={cart} msg={msg} onClose={onClose} />
}

/** THE SHIPYARD (hub, Alex 11-18): Kael's chest hands over the keeper's first weapons, once: the Charred Rifle (primary) and
 *  the Repeater (secondary). Copy = @lark draft 11-18, awaiting Alex sign-off; the broken ship and the ledger are canon, not built. */
function ShipyardPanel({ onClose }: { onClose: () => void }) {
  const l = useLoadout()
  const open = () => {
    const r = claimKaelsArms(getLoadout()); if (!r.ok) return
    setLoadout(r.loadout)
    hudSay('The Charred Rifle and the Repeater are yours. R draws them. The Character tab sets which is which.', 'item', 6)
  }
  return (
    <HearthFrame title="The Shipyard" maxWidth={460} onClose={onClose} fixed dataPanel="shipyard">
      <div className="px-4 pt-3 pb-4 text-[14px] leading-snug" style={{ color: H.ink }}>
        <p style={{ ...hearthDisplay, color: H.inkSoft }}>Kael&apos;s yard. A broken ship sits in the slip.</p>
        {!l.kael ? (
          <>
            <p className="mt-3">A chest by the slip, your name on the lid. Kael&apos;s rifle and a handgun inside.</p>
            <div className="flex justify-end mt-4"><HearthButton primary onClick={open}>Open the chest</HearthButton></div>
          </>
        ) : (
          <p className="mt-3" data-chest="empty">Empty now. You have what Kael left.</p>
        )}
        <StoredCoursers />
      </div>
    </HearthFrame>
  )
}

/** BETA M422 FIX (Alex 12-06): "in the shipyard there will be an area to manage stored vehicles and here the player equips keys". The
 *  keeper's coursers (the fleet), each with its swatch and its keys: wear them here (the Character tab's Keys slot shows the same
 *  pair). A bought courser's keys wait here; the Darter's come by the act 2 mailbox only. Rules: shared/courser-keys.ts. Words:
 *  'Keys' (signed), 'worn' (the Armory's); 'Your coursers', 'Wear the keys', 'No keys yet' = placeholder labels (@lark). */
function StoredCoursers() {
  const fleet = useFleet(), inv = useInv(), l = useLoadout()
  const rows = courserRows(fleet, inv, l)
  const wear = (id: string) => {
    const r = wearCourserKeys(getLoadout(), getInv(), getFleet(), id); if (!r) return
    if (r.inv !== getInv()) setInv(r.inv)
    setLoadout(r.loadout); sfx('bag-equip')
  }
  return (
    <div className="mt-4 pt-3" style={{ borderTop: `1px solid ${H.rule}` }} data-stored-coursers>
      <div className="text-[11px] font-bold uppercase tracking-[.14em]" style={{ color: H.inkFaint }}>Your coursers</div>
      <div className="mt-2 flex flex-col gap-1.5">
        {rows.map(r => {
          const can = r.carried || yardHoldsKeys(fleet, inv, r.id)
          return (
            <div key={r.id} data-courser-row={r.id} data-worn={r.worn ? '1' : '0'} className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-1.5"
              style={{ background: r.worn ? 'rgba(200,100,42,.12)' : 'rgba(255,250,235,.5)', boxShadow: r.worn ? `inset 0 0 0 1.5px ${H.ember}` : `inset 0 0 0 1px ${H.rule}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={courserIcon(r.id)} alt="" width={36} height={24} style={{ borderRadius: 5 }} />
              <span className="text-[15px] font-semibold flex-1 truncate" style={{ ...hearthDisplay, color: H.ink }}>{r.name}</span>
              {r.worn ? <span className="text-[12px] font-bold" style={{ color: H.ember }}>Keys · worn</span>
                : can ? <span data-wear-keys={r.id} style={{ display: 'contents' }}><HearthButton small onClick={() => wear(r.id)}>Wear the keys</HearthButton></span>
                : <span className="text-[12px]" style={{ color: H.inkFaint }}>No keys yet</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** THE GUN SHOP (RULED 11-15, world/rune-hold.md): the five base guns at a counter, bought with Marks. No name, no keeper, no
 *  lore line: plain copy. Pure rule: business/gun-shop.ts. M316: the one shop grid; a gun or a sight is one-of-a-kind (no ×5). */
function GunShopPanel({ town, ledger, setLedger, onClose }: { town: string; ledger: Ledger; setLedger: (l: Ledger) => void; onClose: () => void }) {
  const l = useLoadout()
  const [msg, setMsg] = useState<string | null>(null)
  const cap = (s: string) => s[0] + s.slice(1).toLowerCase()
  const guns: ShopItem[] = shopGunsOf(town).map(g => {   // M81 s3a: each town's racks differ a little (gun-shop.ts GUNSHOP_STOCK)
    const owned = l.guns.includes(g.id)
    return { id: g.id, icon: `/open/icons/gun-${g.id}.svg`, name: shopName(g.name), effect: cap(g.slot), price: GUN_PRICES[g.id], max: 1, status: owned ? 'Yours' : undefined, attrs: { gun: g.id } }
  })
  const sights: ShopItem[] = gunStockOf(town).sights.map(({ gun, sight }) => {   // M81 s3a: a sight is bought FOR a gun; the Character tab fits it
    const haveGun = l.guns.includes(gun), owned = haveGun && ownedSights(l, gun).includes(sight), gunName = RANGE_GUNS.find(x => x.id === gun)?.name ?? gun
    const on = owned && fittedSight(l, gun) === sight
    return { id: `sight:${gun}:${sight}`, icon: `/open/icons/gun-${gun}.svg`, name: sightName(sight), line: `For the ${cap(gunName)}`, price: SIGHT_PRICES[sight], max: 1,
      status: !haveGun ? 'No such gun' : owned ? 'Yours' : undefined, attrs: { 'sight-row': `${gun}:${sight}` },
      extra: owned ? <span data-fit-at-shop={`${gun}:${sight}`} data-on={on ? '1' : '0'} style={{ display: 'contents' }}><HearthButton small onClick={() => {   // M178 s2: fit / take off right here
        const r = on ? unfitSight(getLoadout(), gun) : fitSight(getLoadout(), gun, sight)
        if (r.ok) { setLoadout(r.loadout); setMsg(on ? `${sightName(sight)} off · back to the irons` : `${sightName(sight)} fitted on the ${cap(gunName)}`) }
      }}>{on ? 'Take off' : 'Fit'}</HearthButton></span> : undefined }
  })
  const sigil: ShopItem = { id: SIGIL_ITEM, itemId: SIGIL_ITEM, name: 'Unattuned sigil', line: itemDef(SIGIL_ITEM).blurb, price: SIGIL_PRICE, attrs: { 'sigil-row': '' } }
  type GS = LI & { loadout: ReturnType<typeof getLoadout> }
  const gunNameOf = (id: string) => { if (id === SIGIL_ITEM) return 'Unattuned sigil'
    const row = gunStockOf(town).sights.find(x => `sight:${x.gun}:${x.sight}` === id); if (row) return sightName(row.sight)
    const g = shopGunsOf(town).find(x => x.id === id); return g ? shopName(g.name) : id }
  const cart: CartEngine<GS> = {   // M381: sigils through buySigil, sights through buySight, guns through buyGun; the whole cart or nothing
    start: () => ({ ledger, inv: getInv(), loadout: getLoadout() }),
    step: id => s => {
      if (id === SIGIL_ITEM) { const x = buySigil(s.ledger, s.inv); return x.ok ? { ok: true, s: { ...s, ledger: x.ledger, inv: x.inv } } : { ok: false, why: x.why ?? '' } }
      const row = gunStockOf(town).sights.find(x => `sight:${x.gun}:${x.sight}` === id)
      if (row) { const r = buySight(s.loadout, s.ledger, town, row.gun, row.sight); return r.ok ? { ok: true, s: { ...s, ledger: r.ledger, loadout: r.loadout } } : { ok: false, why: r.why ?? '' } }
      const g = shopGunsOf(town).find(x => x.id === id); if (!g) return { ok: false, why: '' }
      const r = buyGun(s.loadout, s.ledger, g.id); return r.ok ? { ok: true, s: { ...s, ledger: r.ledger, loadout: r.loadout } } : { ok: false, why: r.why ?? '' }
    },
    commit: (s, lines) => {
      setLedger(s.ledger); setInv(s.inv); setLoadout(s.loadout)
      const only = lines.length === 1 ? lines[0].id : null
      const t = only && only.startsWith('sight:') ? `${gunNameOf(only)} bought · fit it in your Character tab`
        : only && only !== SIGIL_ITEM ? `${gunNameOf(only)} bought · it is in your Character tab`
        : boughtLine(lines, gunNameOf)
      setMsg(t); hudSay(t, 'item')
    },
  }
  return <ShopGrid title={FRONT_SHOPS.gunshop.name} dataPanel="gun-shop" dataShop="gunshop" money={marks} purse={ledger.marks} buy={[...guns, ...sights, sigil]} cart={cart} msg={msg} onClose={onClose} />
}

const marks = (n: number) => `${n.toLocaleString()} Marks`
/** a cart's state at a bag counter: the ledger and the bag, threaded together (M381) */
type LI = { ledger: Ledger; inv: ReturnType<typeof getInv> }
const countIn = (inv: { slots: ({ id: string; n: number } | null)[] }, id: string) => inv.slots.reduce((a, x) => a + (x?.id === id ? x.n : 0), 0)

/** THE COURSER YARD (BETA M14, Magii RULED 11-18): the courser trade's town shop. The garage's three part ladders, at the garage's
 *  prices and deed gates (business/courser-yard.ts); a bought part fits from the garage (G while driving). No name, no keeper:
 *  plain copy. Whole coursers wait on Alex.
 *  BETA M342: drawn by the one shop grid (M316) like every other counter. M344: each part wears its code-drawn icon
 *  (tools/art/courser_part_icons.py; canon names, no canon look: a symbol of the part, the tier read from its material). */
function CourserYardPanel({ ledger, setLedger, onClose }: { ledger: Ledger; setLedger: (l: Ledger) => void; onClose: () => void }) {
  const [msg, setMsg] = useState<string | null>(null)
  const rows = yardRows(ledger)
  const items: ShopItem[] = rows.map(r => ({
    id: `${r.slot}-${r.tier}`, itemId: `${r.slot}_${r.tier}`, icon: yardPartIcon(r.slot, r.tier), name: r.name, price: r.price, max: 1,
    line: `${slotName(r.slot)}${r.deeds ? ` · ${r.deeds} deeds` : ''}`, effect: PART_LABEL[r.slot].does,
    status: r.state === 'owned' ? 'Yours' : r.state === 'later' ? 'Not yet' : undefined,
    attrs: { part: `${r.slot}-${r.tier}`, state: r.state },
  }))
  const cart: CartEngine<Ledger> = {   // M381: each part one buyPart, the whole cart or nothing
    start: () => ledger,
    step: id => s => { const r = rows.find(x => `${x.slot}-${x.tier}` === id); if (!r) return { ok: false, why: '' }
      const b = buyPart(s, r.slot, r.tier); return b.ok ? { ok: true, s: b.ledger } : { ok: false, why: b.why ?? '' } },
    commit: (s, lines) => { setLedger(s); const t = `${boughtLine(lines, id => rows.find(x => `${x.slot}-${x.tier}` === id)?.name ?? id, false, '')} bought · fit it in the garage (G while driving)`; setMsg(t); hudSay(t, 'item') },
  }
  return <ShopGrid title={FRONT_SHOPS.courseryard.name} dataPanel="courser-yard" dataShop="courseryard" money={marks} purse={ledger.marks}
    intro={<span className="tabular-nums" data-deeds={ledger.deeds}>{ledger.deeds} deeds</span>}
    buy={items} cart={cart} msg={msg ?? rows.find(r => r.state === 'later' && r.tier === 1)?.why ?? null} onClose={onClose} />
}

/** a courser's tile icon: its own body + cabin colours, the swatch the lot always drew (no courser art yet) */
const courserSwatch = (body: string, cabin: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24"><rect width="36" height="24" rx="6" fill="${cabin}"/><rect width="36" height="18" rx="6" fill="${body}"/><rect y="8" width="36" height="10" fill="${body}"/></svg>`)}`

/** THE COURSER LOT (BETA M14; makes + models RULED 11-18): one make's coursers, whole, for Marks. Each line reads against the
 *  starting Darter (top speed, 0-60, crates) so the feel shows before the drive. Bought = owned; picked in the garage (G).
 *  BETA M342: drawn by the one shop grid (M316); the tile icon is the courser's own colour swatch. */
function CourserLotPanel({ town, ledger, setLedger, onClose }: { town: string; ledger: Ledger; setLedger: (l: Ledger) => void; onClose: () => void }) {
  const fleet = useFleet()
  const [msg, setMsg] = useState<string | null>(null)
  const make = makeOfTown(town)
  if (!make) return null
  const D = DARTER_MODEL, models = modelsOfMake(make.id)
  const items: ShopItem[] = models.map(m => ({
    id: m.id, icon: courserSwatch(m.look.body, m.look.cabin), name: m.name, price: m.price, max: 1,
    line: `a ${m.kind} · ${m.feel}`,
    effect: `${m.spec.topMph} mph (${m.spec.topMph - D.spec.topMph >= 0 ? '+' : ''}${m.spec.topMph - D.spec.topMph}) · 0-60 ${m.spec.zeroTo60}s · ${m.crates} crates`,
    status: fleet.owned.includes(m.id) ? 'Yours' : undefined,
    attrs: { model: m.id },
  }))
  const cart: CartEngine<{ ledger: Ledger; fleet: ReturnType<typeof getFleet> }> = {   // M381: each courser one buyCourser, the whole cart or nothing
    start: () => ({ ledger, fleet: getFleet() }),
    step: id => s => { const r = buyCourser(s.fleet, s.ledger, id); return r.ok ? { ok: true, s: { ledger: r.ledger, fleet: r.fleet } } : { ok: false, why: r.why ?? '' } },
    commit: (s, lines) => { setLedger(s.ledger); setFleet(s.fleet); const t = `${boughtLine(lines, id => models.find(x => x.id === id)?.name ?? id, false, '')} ${lines.length > 1 ? 'are' : 'is'} yours · pick it in the garage (G while driving)`; setMsg(t); hudSay(t, 'item') },
  }
  return <ShopGrid title={FRONT_SHOPS.courserlot.name} dataPanel="courser-lot" dataShop="courserlot" money={marks} purse={ledger.marks}
    intro={<span style={hearthDisplay} data-make={make.id}><b style={{ color: H.ink }}>{make.name}</b> · {make.feel}</span>}
    buy={items} cart={cart} msg={msg} onClose={onClose} />
}
