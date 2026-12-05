'use client'
// The settlement talk's state (folk-talk.ts is the pure tree): village + trust + the screen, as one hook the page reads for the
// bubble (in the Canvas), the answers (on the HUD) and the camera focus. Recruit / bring go through settlement-folk.ts untouched.
import { useEffect, useMemo, useRef, useState } from 'react'
import { getInv, setInv, useInv } from '../shared/bag'
import { countOf, take, hasGift, yarrowTeach, GIFT_YARROW_TAUGHT, YARROW_GIFT_BAIT } from '../shared/inventory'
import { useQuest, firstCatch } from './use-rinquest'
import { hudSay } from '../shared/hud-say'
import type { TalkNode } from '../shared/npc-talk'
import type { Settlement } from './network'
import { SEASON } from './network'
import { folkOf, stillHome, bring, recruit, loadTrust, saveTrust, wantsLeft } from './settlement-folk'
import { loadVillage, saveVillage, villageCap, plotStage } from './moglins'
import { currentWorks } from './workshop'
import { folkTalk, folkStart, helloFor, type FolkTalkState } from './folk-talk'
import { MoglinCard } from './moglin-card-view'
import { nearestSpot } from './folk-spots'
import { builtFolkSpots } from './settlement-lots'   // M39 s3: where a Moglin is DRAWN (trade Moglins at their doors); talk must agree
import { keeperNow } from './network-scene'
import { MOGLIN_HEIGHT } from '../shared/moglin-model'
import { diggerTrade, DIGGER_LABEL } from './digger-trade'
import { burrfolkOf, stallSpot, buyWare, isBurr, BURR_LABEL, BURRFOLK_BARKS, loadSeen, saveSeen, isNewStock, sawStock, WARES, stockTick, STOCK_TICK_MS, type WareKey } from './burrfolk'
import { ShopGrid, effectLine } from '../shared/shop-grid'   // M316: the one shop panel
import type { CartEngine } from '../shared/shop-grid-model'   // M381: the stall's cart
import { itemDef, type Inv } from '../shared/inventory'
import { dewls, DEWL } from './dewl'
import { H } from '../../ui/hearth'
import type { InfectTalk } from './use-infection'
import type { Say } from './infect-tell'
import { isGleaner, gleanerMem, afterBuy, gleanerLeave } from './gleaner'
import { gardenKey } from '@/lib/keeper-local'
import { saveOwner } from '@/lib/save-slot'
import { readRoster, keeperName } from '@/lib/keeper-roster'
import { FOLK_MEMORY_KEY, ANON_KEEPER, parseMemory, noteVisit, spokenName, rememberLine, hasMet, withMet } from './folk-memory'
import { isGlade } from './moonwell-glade'
import { moglinNameKey, moglinLine, type MoglinNameKey } from './moglin-name-lines'

/** M436: what the named lines said this page (checks read window.__moglinSaid). */
function noteSaid(key: MoglinNameKey, line: string) {
  const w = window as unknown as { __moglinSaid?: { key: MoglinNameKey; line: string; at: number }[] }
  ;(w.__moglinSaid ??= []).push({ key, line, at: Date.now() }); if (w.__moglinSaid.length > 40) w.__moglinSaid.shift()
}
/** M436: the named line for a hello: met = this keeper talked to this Moglin before (garden folk memory `m`). Marks it met. */
function namedNow(keeper: string, name: string, folkId: string, rep: number, remembered: boolean): { key: MoglinNameKey; line: string } | null {
  let met = false
  try {
    const m = parseMemory(localStorage.getItem(gardenKey(FOLK_MEMORY_KEY))); met = hasMet(m, keeper, folkId)
    if (!met) localStorage.setItem(gardenKey(FOLK_MEMORY_KEY), JSON.stringify(withMet(m, keeper, folkId)))
  } catch { /* private window: never met */ }
  const key = moglinNameKey(folkId, rep, met, remembered)
  return key ? { key, line: moglinLine(key, name) } : null
}

// M158: visits already counted on this page (a reload = a new visit). Module scope: one per page, like folk-talk.ts's `heard`.
const visitsSeen = new Set<string>()
/** M158: count this keeper's visit to `sid` (garden key, reload-safe) and say who they are + which visit this is. */
function visitNow(sid: string): { n: number; prevLast: number | null; name: string; at: number; keeper: string } {
  const owner = saveOwner(), r = readRoster(owner), keeper = r && !r.pending ? r.active : ANON_KEEPER
  const name = spokenName(r && !r.pending ? keeperName(r.active, owner) : null), at = Date.now()
  try {
    const v = noteVisit(parseMemory(localStorage.getItem(gardenKey(FOLK_MEMORY_KEY))), sid, keeper, at, visitsSeen)
    if (v.counted) localStorage.setItem(gardenKey(FOLK_MEMORY_KEY), JSON.stringify(v.mem))
    return { n: v.n, prevLast: v.prevLast, name, at, keeper }
  } catch { return { n: 1, prevLast: null, name, at, keeper } }   // private window: nobody remembers
}

export function useFolkTalk(s: Settlement | null, ground: (x: number, z: number) => number, onClose: () => void, /** M128: its settlement is infected, trade stopped */ stopped = false, /** M128 s2: what the infections have folk say, and who got away to here (null = off) */ infect: InfectTalk | null = null) {
  const phone = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches   // M46 card sizing; page.tsx untouched
  const inv = useInv()
  const quest = useQuest()
  // Yarrow's teach beat is due once a rinstick has been held (rinquest `stick`; a keeper from before M22 closed the quest
  // already) and the page has not been handed over yet
  const canTeach = (!!quest.stick || quest.state === 'done') && !hasGift(inv, GIFT_YARROW_TAUGHT), hasCatch = !!firstCatch(inv)
  const [village, setVillage] = useState(() => loadVillage())
  const [trust, setTrust] = useState(() => loadTrust())
  const [st, setSt] = useState<FolkTalkState | null>(null)
  const [burrNew, setBurrNew] = useState(false)   // M112 s3: this visit's stall stock is new to this keeper
  const [visit, setVisit] = useState<ReturnType<typeof visitNow> | null>(null)   // M158: this visit, as the settlement remembers it
  const folk = useMemo(() => s ? folkOf(s, SEASON) : [], [s])
  const tick = stockTick(Date.now())   // M112 s3: the camp's graded pick turns over on the stock tick (one game day)
  const burr = useMemo(() => s ? burrfolkOf(s, SEASON, folk, tick * STOCK_TICK_MS) : null, [s, folk, tick])   // M112: the settlement's stall (never one of folk)
  // M436: each hello's named line, fixed once (keyed settlement|Moglin|rep), so marking the Moglin met cannot flip it to `return`
  const namedRef = useRef(new Map<string, { key: MoglinNameKey; line: string } | null>())
  // M436: who the open talk is with (a settlement Moglin at home), for the leave line when it closes
  const leaveRef = useRef<{ who: string; name: string } | null>(null)
  useEffect(() => {   // a new conversation: re-read the garden, start with the first Moglin still at home
    const was = leaveRef.current; leaveRef.current = null
    if (was) { const l = moglinLine('leave', was.name); hudSay(`${was.who}: ${l}`, 'info', 4); noteSaid('leave', l) }   // M436: the talk closed
    if (!s) { setSt(null); return }
    namedRef.current.clear()
    const v = loadVillage(), t = loadTrust(); setVillage(v); setTrust(t)
    const vis = visitNow(s.id); setVisit(vis)   // M158
    ;(window as unknown as { __folkMemory?: unknown }).__folkMemory = { sid: s.id, ...vis }   // checks read the visit
    // M19: the talk opens on the Moglin NEAREST the keeper (they stand on the green: folk-spots.ts), not the first in the list
    const all = folkOf(s, SEASON), home = stillHome(all, v), ids = new Set(home.map(f => f.id))
    const b = burrfolkOf(s, SEASON, all), stall = b ? [{ id: b.id, ...stallSpot(s) }] : []   // M112: the stall is a talk target too
    const n = nearestSpot([...builtFolkSpots(s, all, SEASON).filter(p => ids.has(p.id)), ...stall, ...(infect?.spots(s) ?? [])], keeperNow.x, keeperNow.z)
    setSt(n ? helloFor(n.id) : folkStart(home))   // M40: helloFor marks the Moglin heard (a repeat talk = its alternate line)
    // M112 s3: the newstock trigger. Only a talk opened AT the stall counts as seeing its stock (talking to the folk does not)
    if (b && n?.id === b.id) { const seen = loadSeen(); setBurrNew(isNewStock(seen, b)); saveSeen(sawStock(seen, b)) } else setBurrNew(false)
  }, [s])   // eslint-disable-line react-hooks/exhaustive-deps
  // M128 s2: the lines are picked once per hello (hearing one must not shift the rest under the keeper)
  const sayRef = useRef<{ key: string; say: Say | null }>({ key: '', say: null })
  const refugee = s && st ? infect?.spots(s).some(p => p.id === st.fid) ?? false : false
  const sayKey = s && st && infect ? `${s.id}|${st.fid}|${st.rep ?? '-'}` : ''
  if (sayRef.current.key !== sayKey) sayRef.current = { key: sayKey, say: s && st && infect && !isBurr(st.fid) ? infect.say(s, st.fid, stillHome(folk, village).at(-1)?.id === st.fid) : null }
  const say = sayRef.current.say, beat = st?.screen === 'hello' && say ? Math.min(st.beat ?? 0, say.lines.length - 1) : -1
  useEffect(() => { if (say && beat >= 0) infect?.heard(say, beat + 1) }, [say, beat])   // eslint-disable-line react-hooks/exhaustive-deps
  // the node must not be rebuilt on every inventory tick (TalkChoices resets the pick to the first answer when the node changes):
  // it is keyed on the counts of the goods these folk want, not on the bag object
  const invRef = useRef(inv); invRef.current = inv
  const haveKey = folk.flatMap(f => f.wants).map(w => countOf(inv, w.id)).join(',')
  const node: TalkNode | null = useMemo(() => {
    if (!s || !st) return null
    const home = stillHome(folk, village), room = villageCap(currentWorks()) - village.moglins.length   // P1 11-23: cap by plot stage (raised rooms)
    const buyOne = (k: WareKey): boolean => { if (stopped) return false   // M159: one sale at the Burrfolk's stall (refused = nothing changes, a line says why). No coin moves.
      const r = buyWare(getInv(), k)
      if (!r.ok) { hudSay(r.why === 'short' ? BURR_LABEL.short(k) : BURR_LABEL.full(k), 'info', 4); return false }
      setInv(r.inv); hudSay(BURR_LABEL.done(k), 'item', 4)
      if (burr && isGleaner(burr.id)) { const l = afterBuy(gleanerMem); if (l) { setSt({ fid: burr.id, screen: 'said', line: l, rep: st.rep, alt: st.alt }); return false } }   // D3: the first purchase tells of the camp
      return true
    }
    const n = folkTalk({ folk, home, trust, have: id => countOf(invRef.current, id), room, homeName: s.name, yarrow: { canTeach, hasCatch }, burr, burrNew, stopped, infect: say, refugee,
      greet: f => visit ? rememberLine(f.id, visit.n, visit.prevLast, visit.at, visit.name) : null,
      named: (f, rep, remembered) => {   // M436
        if (!visit) return null
        const k = `${s.id}|${f.id}|${rep}`
        if (!namedRef.current.has(k)) { const r = namedNow(visit.keeper, visit.name, f.id, rep, remembered); namedRef.current.set(k, r); if (r) noteSaid(r.key, r.line) }
        return namedRef.current.get(k)?.line ?? null
      } }, st, {
      go: setSt,
      bye: () => {   // M112: signed leave bark (Gleaner: the camp bark, once the camp is told)
        if (burr && st.fid === burr.id) { const l = isGleaner(burr.id) ? gleanerLeave(gleanerMem) : BURRFOLK_BARKS.leave; if (l) hudSay(`${burr.name}: ${l}`, 'info', 4) }
        onClose()
      },
      buy: k => { buyOne(k) },
      teach: () => {
        const next = yarrowTeach(getInv())
        if (!next) { hudSay('Clear a few slots in your bag first.', 'info'); return false }
        setInv(next); hudSay(`Mast, Bait ×${YARROW_GIFT_BAIT}, Bait Page`, 'item'); return true
      },
      give: (f, id, n) => {
        if (stopped) return
        const left = wantsLeft(f, trust).find(w => w.id === id)?.n ?? 0, k = Math.min(left, n, countOf(getInv(), id)); if (k <= 0) return
        const next = take(getInv(), id, k); if (!next) return
        const r = bring(trust, f, id, k); setInv(next); saveTrust(r.trust); setTrust(r.trust)
        if (visit && !isGlade(f.home)) { const l = moglinLine('thanks', visit.name); hudSay(`${f.name}: ${l}`, 'info', 4); noteSaid('thanks', l) }   // M436: a favour
        setSt({ fid: f.id, screen: 'needs' })
      },
      trade: f => { if (stopped) return   // M108 s3: the Digger's barter (refused = nothing changes, a line says why)
        const r = diggerTrade(getInv())
        if (!r.ok) { hudSay(r.why === 'short' ? DIGGER_LABEL.short : DIGGER_LABEL.full, 'info', 4); return }
        setInv(r.inv); hudSay(DIGGER_LABEL.done, 'item', 4)
        if (visit && !isGlade(f.home)) { const l = moglinLine('thanks', visit.name); hudSay(`${f.name}: ${l}`, 'info', 4); noteSaid('thanks', l) }   // M436: a trade
      },
      recruit: f => {
        const v = recruit(village, f, trust, plotStage(currentWorks()), Date.now(), s.name); if (!v) return
        saveVillage(v); setVillage(v)
        hudSay(`${f.name} is coming to your garden`, 'item', 5)
      },
    })
    // M316: the stall's wares are the one shop grid (icons, the price under each), riding as the talk's panel; the ware answers
    // leave the list (Back / Leave stay). M381: the wares go in a cart; Checkout runs each unit through buyWare on one bag and moves
    // the whole cart or nothing (a refusal says why, signed BURR_LABEL.short / .full). No coin moves; dewls leave the bag.
    if (burr && st.fid === burr.id && st.screen === 'stall' && !stopped) {
      const swaps = new Set(burr.stock.map(k => BURR_LABEL.swap(k)))
      const cart: CartEngine<Inv> = {
        start: () => getInv(),
        step: k => bag => { const r = buyWare(bag, k as WareKey); return r.ok ? { ok: true, s: r.inv } : { ok: false, why: r.why === 'short' ? BURR_LABEL.short(k as WareKey) : BURR_LABEL.full(k as WareKey) } },
        commit: (bag, lines) => {
          setInv(bag); for (const l of lines) hudSay(BURR_LABEL.done(l.id as WareKey), 'item', 4)
          if (isGleaner(burr.id)) { const l = afterBuy(gleanerMem); if (l) setSt({ fid: burr.id, screen: 'said', line: l, rep: st.rep, alt: st.alt }) }   // D3: the first purchase tells of the camp
        },
      }
      return { ...n, options: n.options.filter(o => !swaps.has(o.label)), panel: <CampStallGrid stock={burr.stock} cart={cart} /> }
    }
    // M46: the card rides on the node as a HUD panel above the answers (TalkChoices draws it; page.tsx needs no change)
    return n.card ? { ...n, panel: <MoglinCard card={n.card} id={st.fid} phone={phone} /> } : n
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, st, folk, burr, burrNew, village, trust, haveKey, canTeach, hasCatch, stopped, say, refugee, visit])
  const f = st ? folk.find(x => x.id === st.fid) : undefined
  // the bubble + the talk camera sit on THAT Moglin (its spot, the ground asked now); a Moglin no longer home (just recruited)
  // or none at all: the settlement's own anchor
  const atBurr = !!s && !!burr && isBurr(st?.fid) && st?.fid === burr.id
  const ref = s && refugee ? infect?.spots(s).find(p => p.id === st?.fid) : undefined
  const spot = ref ? ref : atBurr && s && burr ? { id: burr.id, ...stallSpot(s) } : s && f ? builtFolkSpots(s, folk, SEASON).find(p => p.id === f.id) : undefined
  const home = !!ref || atBurr || stillHome(folk, village).some(x => x.id === f?.id)
  const at = s ? (spot && home ? { x: spot.x, z: spot.z, y: ground(spot.x, spot.z) } : { x: s.x, z: s.z, y: ground(s.x, s.z) }) : null
  const head = spot && home ? MOGLIN_HEIGHT : 1.3
  const onId = node && spot && home ? spot.id : null
  // M436: a settlement Moglin at home (not the stall, not a refugee, not one just recruited) says the leave line when the talk closes
  // (set only while a settlement is open: the render that closes the talk must not clear it before the [s] effect reads it)
  if (s) leaveRef.current = node && f && home && !ref && !atBurr && visit && !isGlade(f.home) ? { who: f.name, name: visit.name } : null
  useEffect(() => {   // checks read who the talk is on and where the camera aims (folk-check)
    (window as unknown as { __folkTalk?: unknown }).__folkTalk = { on: onId, at: at && node ? { x: at.x, z: at.z } : null }
  }, [onId, node, at?.x, at?.z])   // eslint-disable-line react-hooks/exhaustive-deps
  return {
    node,
    name: atBurr && burr ? burr.name : ref ? infect?.nameOf(ref.id) ?? '' : f?.name ?? s?.name ?? '',
    focus: node && at ? { x: at.x, y: at.y + head * 0.8, z: at.z } : null,
    // M65: no bubble while the Moglin's CARD is open (its line is the hello again; at 800x500 the bubble sat on the card's top)
    bubbleAt: node && at && st?.screen !== 'card' ? [at.x, at.y + head + 1.1, at.z] as [number, number, number] : null,
    /** which Moglin the talk is on (checks read it) */
    on: spot && home ? spot.id : null,
  }
}

/** M316: a Burrfolk stall's wares in the one shop grid, drawn bare on a paper card inside the talk (the bubble above carries the
 *  keeper's name and the signed stall bark). Prices are dewls in the bag (WARES); no buy-back at a stall, so no Sell tab. */
function CampStallGrid({ stock, cart }: { stock: readonly WareKey[]; cart: CartEngine<Inv> }) {
  const inv = useInv(), purse = countOf(inv, DEWL)
  const items = stock.map(k => { const w = WARES[k], d = itemDef(w.product.id)
    return { id: k, itemId: w.product.id, name: d.name, line: d.blurb, effect: effectLine(w.product.id), price: w.price, badge: w.product.n, attrs: { ware: k } } })
  return (
    <div data-camp-stall-grid onClick={e => e.stopPropagation()} style={{ background: 'linear-gradient(180deg, #f7eedb, #e6d3ae)', borderRadius: 12, padding: 10, color: H.ink, boxShadow: '0 6px 16px rgba(0,0,0,.4)' }}>
      <ShopGrid dataShop="camp-stall" money={dewls} purse={purse} buy={items} cart={cart} />
    </div>
  )
}
