'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Card } from './game-board'
import { FinishCard, FINISH_CSS } from './packets-panel'
import { dailySingles, dayKey } from './lib/store'
import { HOME_COPY, fill, hms, msToNextDay, tavernProgress, heroTavern, heroSrc, parseTavernPreview, type HomeVariant } from './lib/home'
import { COLLECTIONS, buildDeck, getCollectionEntry, type Card as CardType } from './lib/data'
import { tavernLine } from '@/lib/magi-taverns'
import { STAKES } from '@/lib/purse-rules'
import { hearthBody } from '../shimmer/ui/hearth-fonts'
import { CardsTab, useMyDecks, type MyDecks } from './cards-tab'
import type { ChosenDeck } from './deck-builder'
import { useAccount } from '@/lib/accounts/use-account'
import { KEEP_COPY } from './lib/keep'
import { DailyPanel } from './daily-panel'   // M503 s8: the daily packet + 7-day streak (real)   // Nunito 800: the rounded bold face the hub kit wants (already self-hosted)

// BETA M503 s1 (magi lane, 2026-12-08): THREE main-screen directions for Alex to judge, behind ?home=a|b|c on /magi.
// The default url is untouched (page.tsx only swaps this in when the flag is set). Each is a WORKING screen on the real
// game: Play deals the real solo table, Quick match joins the real line, the sheets mount the shipped Store / Packets /
// Deck builder / Taverns panels. Data shown is real where it exists (purse, games / wins / best from the card save, the
// taverns' unlock rule, today's ten store singles + their midnight-New-York rotation, the collection count when signed in).
//   a = TAVERN DOOR   : one hero action. Logo, a fan of today's new cards, a huge Play, then one line each for what's new
//                       today and the next tavern to find. Everything else one tap down.
//   b = HUB           : the mobile card-battler layout grammar (Alex's reference 12-08), Magi's own data: top bar of
//                       counts, player banner, ONE progression centrepiece (the tavern you're in + the bar to the next),
//                       a timed slot row, a chunky Play in a bottom cradle flanked by Deck and Goals, a tab bar, side
//                       bubbles with countdowns. Styled by the CSS kit below (bevelled buttons, badges, panels), no new art.
//   c = YOUR DECK     : the collection is the hero. Swipe the decks, see real cards from the one you hold, your record,
//                       the buy-in chips and Play with that deck; the taverns as postcards with their progress.
// WORDS: functional placeholders for @lark (HOME_COPY). Canon used as shipped elsewhere: Magi, Marks, the tavern names
// (TAVERNS), the signed 12-03m tavern lines (tavernLine). No new nouns, currencies or lore.

export { parseHomeVariant, type HomeVariant } from './lib/home'

export interface HomeProps {
  variant: HomeVariant
  name: string
  marks: number
  real: boolean
  games: number
  wins: number
  best: number
  owned: string[]
  selectedId: string
  deckLabel: string
  stake: number
  onStake: (n: number) => void
  onSelect: (id: string) => void
  onUnlock: (id: string, cost: number) => void
  onPlay: () => void
  onQuick: () => void
  onLearn: () => void
  onClassic: () => void
  /** the shipped panels, mounted inside this screen's sheets */
  shop: ReactNode
  deckPanel: ReactNode
  taverns: ReactNode
  /** refusal / offer lines the lobby already owns (buy-in refused, table full, tutorial offer) */
  notes?: ReactNode
  /** M511 s1 (hub b): the ACTIVE saved deck -> what Play deals (the page's setMyDeck) */
  onDeck?: (d: ChosenDeck | null) => void
  /** M503 s8: a server answer carried the purse balance (the daily claim's Marks) */
  onMarks?: (m: number) => void
}

type Sheet = 'shop' | 'cards' | 'taverns' | 'social' | 'menu' | null

function useHomeData(real: boolean) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const day = now === null ? null : dayKey(now)
  const singles = useMemo(() => (day ? dailySingles(day) : []), [day])
  const left = now === null ? null : msToNextDay(now)
  const [coll, setColl] = useState<{ have: number; total: number; packets: number } | null>(null)
  useEffect(() => {
    if (!real) { setColl(null); return }
    let alive = true
    fetch('/api/magi/packet', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(j => {
      const c = j?.collection
      if (alive && c?.cards) setColl({ have: c.cards.length, total: c.total, packets: c.packets ?? 0 })
    }).catch(() => {})
    return () => { alive = false }
  }, [real])
  return { singles, left, coll, day }
}

/** three distinct cards from a collection (one per element where it can), for the deck hero */
function sampleCards(id: string): CardType[] {
  const deck = buildDeck(getCollectionEntry(id).collection, () => 0.42)
  const out: CardType[] = []
  for (const c of deck) if (!out.some(o => o.element === c.element)) out.push(c)
  return out.slice(0, 3)
}

// ── the CSS kit (b uses it fully; a and c borrow the button) ──────────────────────────────────────────────────────────────
const KIT = `
.mh-round,.mh-round button{font-family:var(--font-hearth-body),ui-rounded,system-ui,sans-serif}
.mh-out{paint-order:stroke fill;-webkit-text-stroke:3px #1b0f06;text-shadow:0 2px 0 #1b0f06}
.mh-btn{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:.4em;border:3px solid #1b0f06;border-radius:14px;
  font-weight:800;letter-spacing:.02em;color:#2b1704;background:linear-gradient(#ffe08a 0%,#f2b632 48%,#d88f14 52%,#c57a0c 100%);
  box-shadow:inset 0 3px 0 rgba(255,255,255,.6),inset 0 -5px 0 rgba(0,0,0,.22),0 5px 0 #1b0f06,0 10px 18px rgba(0,0,0,.45);
  transition:transform .06s,box-shadow .06s;-webkit-tap-highlight-color:transparent}
.mh-btn:active{transform:translateY(4px);box-shadow:inset 0 3px 0 rgba(255,255,255,.6),inset 0 -3px 0 rgba(0,0,0,.22),0 1px 0 #1b0f06,0 4px 8px rgba(0,0,0,.4)}
.mh-btn:disabled{filter:grayscale(.7) brightness(.7)}
.mh-btn--teal{color:#fff;background:linear-gradient(#7fe0d2 0%,#2fb3a2 48%,#1b8f80 52%,#136f63 100%)}
.mh-btn--plum{color:#fff;background:linear-gradient(#c7a2f0 0%,#8d5fd0 48%,#6c40b2 52%,#55308f 100%)}
.mh-btn--slate{color:#f3e9da;background:linear-gradient(#6b5d50 0%,#4a3e33 48%,#3a3028 52%,#2c241e 100%)}
.mh-btn--teal .mh-t,.mh-btn--plum .mh-t,.mh-btn--slate .mh-t{paint-order:stroke fill;-webkit-text-stroke:2.5px #1b0f06}
.mh-badge{position:absolute;top:-9px;right:-9px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;border:2px solid #1b0f06;
  background:linear-gradient(#ff6b5e,#d22a1f);color:#fff;font:800 12px/18px var(--font-display),system-ui;text-align:center;box-shadow:0 2px 0 #1b0f06}
.mh-panel{border:3px solid #1b0f06;border-radius:16px;background:linear-gradient(180deg,rgba(70,42,96,.92),rgba(38,22,58,.94));
  box-shadow:inset 0 2px 0 rgba(255,255,255,.18),0 5px 0 rgba(0,0,0,.55)}
.mh-chip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px 0 4px;border:2px solid #1b0f06;border-radius:999px;
  background:linear-gradient(#3b2a4f,#24183a);color:#fff;font-weight:800;font-size:13px;box-shadow:inset 0 2px 0 rgba(255,255,255,.15)}
.mh-bar{height:14px;border:2px solid #1b0f06;border-radius:8px;background:#1d1229;overflow:hidden;box-shadow:inset 0 2px 3px rgba(0,0,0,.6)}
.mh-bar>i{display:block;height:100%;background:linear-gradient(#ffe08a,#e0a21f);box-shadow:inset 0 2px 0 rgba(255,255,255,.5)}
.mh-hub-bg{background:radial-gradient(ellipse at 50% 30%,#a8507a 0%,#5a2a73 38%,#24123f 72%,#160b29 100%)}
.mh-hero{height:clamp(190px,31vh,290px)}
.mh-hero-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;z-index:2;user-select:none;pointer-events:none;
  filter:drop-shadow(0 0 10px color-mix(in srgb,var(--acc) 70%,transparent)) drop-shadow(0 14px 18px rgba(0,0,0,.45));
  animation:mh-bob 4.2s ease-in-out infinite;will-change:transform}
.mh-hero-fx{position:absolute;inset:-6% -10%;z-index:0;overflow:hidden;pointer-events:none}
.mh-hero-glow{position:absolute;inset:0;border-radius:50%;
  background:radial-gradient(closest-side,color-mix(in srgb,var(--acc) 75%,transparent),color-mix(in srgb,var(--acc) 22%,transparent) 55%,transparent);
  animation:mh-breathe 4.2s ease-in-out infinite}
.mh-hero-rays{position:absolute;left:50%;top:48%;width:110%;aspect-ratio:1;translate:-50% -50%;opacity:.35;border-radius:50%;
  background:repeating-conic-gradient(from 0deg,color-mix(in srgb,var(--acc) 60%,#fff 10%) 0deg 7deg,transparent 7deg 30deg);
  -webkit-mask:radial-gradient(closest-side,#000 20%,transparent 70%);mask:radial-gradient(closest-side,#000 20%,transparent 70%);
  animation:mh-spin 40s linear infinite}
.mh-hero-shadow{position:absolute;left:28%;right:28%;bottom:-2%;height:9%;z-index:1;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.55),transparent);
  animation:mh-shadow 4.2s ease-in-out infinite}
.mh-mote{position:absolute;z-index:3;width:5px;height:5px;border-radius:50%;pointer-events:none;
  background:radial-gradient(#fff,color-mix(in srgb,var(--acc) 80%,#fff) 45%,transparent 70%);box-shadow:0 0 8px var(--acc);
  opacity:0;animation:mh-mote 6s ease-in-out infinite}
.mh-plate{border-color:#1b0f06;background:linear-gradient(180deg,color-mix(in srgb,var(--acc) 55%,#2a1840),color-mix(in srgb,var(--acc) 20%,#1d1229))}
@keyframes mh-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes mh-shadow{0%,100%{transform:scaleX(1);opacity:1}50%{transform:scaleX(.86);opacity:.7}}
@keyframes mh-breathe{0%,100%{opacity:.75;transform:scale(1)}50%{opacity:1;transform:scale(1.05)}}
@keyframes mh-spin{to{rotate:360deg}}
@keyframes mh-mote{0%{opacity:0;transform:translateY(10px) scale(.6)}25%{opacity:1}75%{opacity:.8}100%{opacity:0;transform:translateY(-34px) scale(1)}}
@media (prefers-reduced-motion:reduce){.mh-hero-img,.mh-hero-glow,.mh-hero-rays,.mh-hero-shadow,.mh-mote{animation:none}.mh-mote{opacity:.7}}
`

function Coin({ size = 18 }: { size?: number }) {
  return <span aria-hidden className="inline-flex items-center justify-center rounded-full border-2 border-[#1b0f06]"
    style={{ width: size, height: size, background: 'linear-gradient(#ffe08a,#d88f14)', color: '#2b1704', fontSize: size * 0.6, fontWeight: 900 }}>⬡</span>
}

function SheetView({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[55] bg-black/85 backdrop-blur-sm overflow-y-auto px-3 py-5" data-home-sheet={title}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-3">
          <p className="font-display text-lg text-text">{title}</p>
          <button onClick={onClose} data-home-sheet-close className="px-3 py-1.5 rounded-md border border-white/15 text-text-dim text-sm font-display">{HOME_COPY.close}</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function HomeDirection(p: HomeProps) {
  const [sheet, setSheet] = useState<Sheet>(null)
  const data = useHomeData(p.real)
  const prog = tavernProgress(p.games)
  const purseWord = p.real ? HOME_COPY.marks : HOME_COPY.coins
  // M511 s1: hub b owns the deck list (the Cards tab); a / c keep the shipped DeckBuilder in their sheet
  const my = useMyDecks(p.variant === 'b' && p.real, p.onDeck)
  const sheets = (
    <>
      <SheetView open={sheet === 'shop'} title={HOME_COPY.store} onClose={() => setSheet(null)}>{p.shop}</SheetView>
      <SheetView open={sheet === 'cards'} title={HOME_COPY.cards} onClose={() => setSheet(null)}>
        <DeckPicker {...p} />
        {p.deckPanel}
      </SheetView>
      <SheetView open={sheet === 'taverns'} title={HOME_COPY.taverns} onClose={() => setSheet(null)}>{p.taverns}</SheetView>
      {/* M503 s3 (hub b): SOCIAL is a stub (no social system exists yet; placeholder words, no fake features) */}
      <SheetView open={sheet === 'social'} title={HOME_COPY.social} onClose={() => setSheet(null)}>
        <div className="mh-panel px-4 py-6 text-center" data-home-social>
          <p className="mh-out text-white text-[17px] font-extrabold">{HOME_COPY.socialSoon}</p>
          <p className="text-[13px] text-white/70 font-bold mt-2">{HOME_COPY.socialStub}</p>
        </div>
      </SheetView>
      {/* M503 s3 (hub b): the hamburger menu: the options the old header / tabs / footer carried */}
      <SheetView open={sheet === 'menu'} title={HOME_COPY.menu} onClose={() => setSheet(null)}>
        <div className="flex flex-col gap-2" data-home-menu>
          <button onClick={() => { setSheet(null); p.onLearn() }} data-home-menu-item="learn" className="mh-btn mh-btn--slate h-[52px] text-[17px]"><span className="mh-t">{HOME_COPY.learn}</span></button>
          <button onClick={() => { setSheet(null); p.onClassic() }} data-home-menu-item="classic" className="mh-btn mh-btn--slate h-[52px] text-[17px]"><span className="mh-t">{HOME_COPY.classic}</span></button>
        </div>
      </SheetView>
    </>
  )
  const common = { p, data, prog, purseWord, setSheet, my }
  return (
    <div className={p.variant === 'b' ? `mh mh-round ${hearthBody.variable}` : 'mh'} data-magi-home={p.variant}>
      <style>{KIT + FINISH_CSS}</style>
      {p.variant === 'a' && <DoorHome {...common} />}
      {p.variant === 'b' && <HubHome {...common} />}
      {p.variant === 'c' && <DeckHome {...common} />}
      {sheets}
    </div>
  )
}

// ── M503 s2: the TAVERN HERO (hub b) ──────────────────────────────────────────────────────────────────────────────────
// One rendered diorama per tavern (tools/art/magii/m503_tavern_heroes.py -> public/magii/heroes/<id>.webp, kontext-pro over a
// headless-Blender blockout). The life is CSS only: a slow bob, the tavern's accent glow breathing behind it, light rays,
// a contact shadow and drifting motes; all still under prefers-reduced-motion. `&tavern=<id>` previews another tavern.
function useHeroTavern(games: number) {
  const [preview, setPreview] = useState<string | null>(null)
  useEffect(() => { setPreview(parseTavernPreview(new URLSearchParams(window.location.search).get('tavern'))) }, [])
  return heroTavern(games, preview)
}
const MOTES = [[12, 70, 0], [22, 38, 1.6], [30, 82, 3.1], [44, 20, 0.8], [58, 76, 2.4], [68, 30, 4], [78, 64, 1.1], [86, 44, 3.5], [50, 56, 5], [36, 50, 2]]
function TavernHero({ t }: { t: { id: string; accent: string } }) {
  return (
    <div className="mh-hero relative mx-auto w-[78%] min-h-0" data-home-hero={t.id} style={{ ['--acc' as string]: t.accent }}>
      <div className="mh-hero-fx" aria-hidden><div className="mh-hero-glow" /><div className="mh-hero-rays" /></div>
      <div className="mh-hero-shadow" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={t.id} src={heroSrc(t.id)} alt="" draggable={false} className="mh-hero-img" />
      {MOTES.map(([x, y, d], i) => <i key={i} className="mh-mote" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} aria-hidden />)}
    </div>
  )
}

type Common = { p: HomeProps; data: ReturnType<typeof useHomeData>; prog: ReturnType<typeof tavernProgress>; purseWord: string; setSheet: (s: Sheet) => void; my: MyDecks }

/** the collection picker (the lobby's, compact): pick an owned deck, or unlock one */
function DeckPicker(p: HomeProps) {
  return (
    <div className="grid grid-cols-1 gap-2 mb-4">
      {COLLECTIONS.map(e => {
        const own = p.owned.includes(e.id), sel = p.selectedId === e.id, can = p.marks >= e.cost
        return (
          <button key={e.id} disabled={!own && !can} onClick={() => (own ? p.onSelect(e.id) : p.onUnlock(e.id, e.cost))}
            className={`text-left rounded-lg p-3 border ${sel ? 'bg-gold/10' : 'border-white/10 bg-black/30'} ${!own && !can ? 'opacity-40' : ''}`}
            style={sel ? { borderColor: e.accent } : undefined} data-home-deck={e.id}>
            <span className="font-display text-sm text-text">{e.collection.name}</span>
            <span className="ml-2 text-[11px] font-display" style={{ color: own ? '#cbbfae' : '#d4a843' }}>
              {own ? HOME_COPY.owned : fill(HOME_COPY.unlock, { n: e.cost })}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Stakes({ p, dark }: { p: HomeProps; dark?: boolean }) {
  return (
    <div className="flex items-center justify-center gap-1.5" data-home-stakes>
      <span className={`text-[11px] font-display mr-1 ${dark ? 'text-white/70' : 'text-text-faint'}`}>{HOME_COPY.buyIn}</span>
      {STAKES.map(s => (
        <button key={s} onClick={() => p.onStake(s)} data-stake={s}
          className={`px-2.5 py-1 rounded-full font-display text-[12px] font-bold border-2 ${p.stake === s ? 'border-[#f2b632] text-[#ffe08a] bg-[#f2b632]/15' : 'border-white/15 text-white/60'}`}>
          {s === 0 ? HOME_COPY.free : `⬡ ${s}`}
        </button>
      ))}
    </div>
  )
}

// ── a · TAVERN DOOR ─────────────────────────────────────────────────────────────────────────────────────────────────────
function DoorHome({ p, data, prog, purseWord, setSheet }: Common) {
  const fan = data.singles.slice(0, 3)
  return (
    <div className="min-h-[100dvh] flex flex-col items-center px-5 pt-6 pb-6 text-center">
      <div className="w-full flex items-center justify-between text-[12px] font-display text-[#e8d9b8]">
        <span>{p.name}</span>
        <span className="text-[#d4a843]" data-home-purse={p.marks}>⬡ {p.marks} {purseWord}</span>
      </div>
      <h1 className="font-display text-6xl font-bold text-text mt-5 tracking-wide" style={{ textShadow: '0 4px 24px rgba(212,168,67,.35)' }}>Magi</h1>
      {/* the fan: today's new cards, the real store singles (they rotate at midnight New York) */}
      <div role="button" tabIndex={0} onClick={() => setSheet('shop')} className="relative h-[170px] w-[250px] mt-4 cursor-pointer" data-home-fan>
        {fan.map((s, i) => (
          <div key={s.slot} className="absolute left-1/2 top-2" style={{ transform: `translateX(-50%) translateX(${(i - 1) * 62}px) rotate(${(i - 1) * 11}deg) translateY(${Math.abs(i - 1) * 10}px)`, zIndex: i === 1 ? 2 : 1 }}>
            <FinishCard id={s.id} finish={s.finish} size="md" k={`fan${i}`} />
          </div>
        ))}
      </div>
      <p className="text-[12px] font-display text-[#e8d9b8]/80 mt-1" data-home-today>
        {HOME_COPY.todayCards} · {data.left === null ? '…' : fill(HOME_COPY.newIn, { t: hms(data.left) })}
      </p>
      <div className="flex-1 min-h-4" />
      <button onClick={p.onPlay} data-home-play className="mh-btn w-full max-w-sm h-[76px] text-[32px]">{HOME_COPY.play}</button>
      <p className="text-[12px] font-display text-[#e8d9b8]/80 mt-3">{p.deckLabel} · {p.stake === 0 ? HOME_COPY.free : `⬡ ${p.stake}`}</p>
      <div className="w-full max-w-sm mt-4 text-left" data-home-next>
        <div className="flex justify-between text-[11px] font-display text-[#e8d9b8]/85 mb-1">
          <span>{prog.next ? fill(HOME_COPY.nextTavern, { tavern: prog.next.label }) : HOME_COPY.allFound}</span>
          <span>{prog.next ? tavernLine('tavern.locked', { n: prog.next.gamesLeft }).replace(/^Locked · /, '') : ''}</span>
        </div>
        <div className="mh-bar"><i style={{ width: `${Math.round(prog.pct * 100)}%` }} /></div>
      </div>
      {p.notes}
      <div className="w-full max-w-sm grid grid-cols-3 gap-2 mt-5">
        <button onClick={p.onQuick} data-home-quick className="py-2.5 rounded-lg border border-gold/50 text-[#d4a843] font-display text-[13px]">{HOME_COPY.quick}</button>
        <button onClick={() => setSheet('cards')} className="py-2.5 rounded-lg border border-white/15 text-text-dim font-display text-[13px]">{HOME_COPY.cards}</button>
        <button onClick={() => setSheet('taverns')} className="py-2.5 rounded-lg border border-white/15 text-text-dim font-display text-[13px]">{HOME_COPY.taverns}</button>
      </div>
      <div className="flex gap-5 mt-3 text-[11px] font-display text-text-faint/70">
        <button onClick={p.onLearn}>{HOME_COPY.learn}</button>
        <button onClick={p.onClassic} data-home-classic>{HOME_COPY.classic}</button>
      </div>
    </div>
  )
}

// ── b · HUB (the card-battler layout grammar, Magi's data) ───────────────────────────────────────────────────────────────
// ── M570: the hub's tabs. Every tab is a full page (no pop-up) with its OWN icon, drawn in the kit's chunky style (ink
// outline #1b0f06, flat fills, a light top edge). Inline SVG: no new art pipeline. Placeholder art for Alex's look.
type HubTab = 'shop' | 'cards' | 'play' | 'taverns' | 'social'

function TabPage({ k, title, wide, fill: grow, children }: { k: HubTab; title: string; wide?: boolean; fill?: boolean; children: ReactNode }) {
  return (
    <div className="absolute inset-x-0 top-0 bottom-[70px] overflow-y-auto overscroll-contain" data-home-tabpage={k}>
      <div className={`${wide ? 'max-w-xl' : 'max-w-md'} mx-auto px-3 pt-2 pb-4 ${grow ? 'min-h-full flex flex-col' : ''}`}>
        <p className="mh-out text-white text-[22px] font-black mb-2">{title}</p>
        {children}
      </div>
    </div>
  )
}

const INK = '#1b0f06'
function TabIcon({ k, on, size = 30 }: { k: HubTab; on: boolean; size?: number }) {
  const sw = 2.2
  const body = (() => {
    switch (k) {
      case 'shop': return (   // a tied coin pouch with the Marks hex
        <>
          <path d="M11 9.5 L9 6.5 Q16 4 23 6.5 L21 9.5 Z" fill="#c98a3d" stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M11 9.5 Q4 15 5.5 23 Q7 28.5 16 28.5 Q25 28.5 26.5 23 Q28 15 21 9.5 Z" fill="#e0a64f" stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M10.5 10 H21.5" stroke={INK} strokeWidth={sw} strokeLinecap="round" />
          <path d="M16 14.2 L20 16.5 V21 L16 23.3 L12 21 V16.5 Z" fill="#ffe08a" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
        </>
      )
      case 'cards': return (   // two fanned cards
        <>
          <rect x="5" y="7" width="13" height="18" rx="2.5" fill="#7fe0d2" stroke={INK} strokeWidth={sw} transform="rotate(-14 11.5 16)" />
          <rect x="13" y="6" width="13" height="18" rx="2.5" fill="#c7a2f0" stroke={INK} strokeWidth={sw} transform="rotate(10 19.5 15)" />
          <path d="M19.5 11.5 L22 15 L19.5 18.5 L17 15 Z" fill="#fff" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" transform="rotate(10 19.5 15)" />
        </>
      )
      case 'play': return (   // a round gold button with a play arrow
        <>
          <circle cx="16" cy="16" r="12" fill="#f2b632" stroke={INK} strokeWidth={sw} />
          <path d="M13 10.5 L22 16 L13 21.5 Z" fill="#fff" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
        </>
      )
      case 'taverns': return (   // a little tavern: peaked roof, lit window, door
        <>
          <path d="M3.5 15 L16 5 L28.5 15 Z" fill="#d2553f" stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
          <rect x="7" y="14.5" width="18" height="13" fill="#b98552" stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
          <rect x="9.5" y="17" width="5" height="4.5" fill="#ffe08a" stroke={INK} strokeWidth={1.6} />
          <path d="M18 27.5 V20.5 Q20 18.5 22 20.5 V27.5" fill="#5a3a22" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
        </>
      )
      case 'social': return (   // two friends
        <>
          <circle cx="21.5" cy="11" r="4.2" fill="#7fe0d2" stroke={INK} strokeWidth={sw} />
          <path d="M14 26 Q14.5 17.5 21.5 17.5 Q28.5 17.5 29 26 Z" fill="#7fe0d2" stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
          <circle cx="11" cy="12" r="4.6" fill="#ff9a8a" stroke={INK} strokeWidth={sw} />
          <path d="M2.5 27.5 Q3 19 11 19 Q19 19 19.5 27.5 Z" fill="#ff9a8a" stroke={INK} strokeWidth={sw} strokeLinejoin="round" />
        </>
      )
    }
  })()
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden data-home-tab-icon={size === 30 ? k : undefined}
      style={{ filter: on ? 'drop-shadow(0 0 5px rgba(255,224,138,.75)) drop-shadow(0 2px 0 #1b0f06)' : 'drop-shadow(0 2px 0 #1b0f06) saturate(.7) brightness(.85)',
        transform: on ? 'scale(1.12)' : undefined, transition: 'transform .12s' }}>
      {body}
    </svg>
  )
}

// ── M571: what fills the Cards (signed out) and Social tabs. Only what the game already has: the collection's real cards,
// the account's real friends list (/api/friends, the same one Ather uses), the hub's own Google sign-in. No new system.
function SignInBtn() {
  const { signIn } = useAccount()
  return (
    <button onClick={signIn} data-home-signin className="mh-btn h-[44px] px-4 text-[15px] shrink-0">
      <span className="mh-out text-white">{KEEP_COPY.signInBtn}</span>
    </button>
  )
}

/** the picked collection's 24 cards, laid out the way the deck grid is (one row per element, its two runes x three
 *  spirits): what a signed-out player can see before building anything. Names + blurb = the shipped collection data. */
function DeckPreview({ id }: { id: string }) {
  const e = getCollectionEntry(id)
  const els: string[] = []
  for (const r of e.collection.runes) if (!els.includes(r.element)) els.push(r.element)
  // one copy of each card, in the collection's own order (rune, then spirit): buildDeck shuffles, so sort it back
  const key = (c: CardType) => e.collection.runes.findIndex(r => r.element === c.element && r.rune === c.rune) * 10
    + (e.collection.runes.find(r => r.element === c.element && r.rune === c.rune)?.spirits.indexOf(c.spirit) ?? 0)
  const cards = buildDeck(e.collection, () => 0.5).filter(c => c.id.endsWith('-0')).sort((a, b) => key(a) - key(b))
  return (
    <div className="mh-panel px-2.5 py-3" data-home-deck-preview={e.id} style={{ ['--acc' as string]: e.accent }}>
      <p className="mh-out text-white text-[17px] font-black leading-tight px-1">{e.collection.name}</p>
      <p className="text-[12px] text-white/75 font-bold px-1 mt-0.5">{e.blurb}</p>
      <div className="flex flex-col gap-2 mt-2.5">
        {els.map(el => (
          <div key={el} data-home-preview-row={el}>
            <p className="flex items-center gap-1.5 px-1 mb-1">
              <span className="w-2.5 h-2.5 rounded-full border border-[#1b0f06]" style={{ background: cards.find(c => c.element === el)?.color }} aria-hidden />
              <span className="mh-out text-white text-[12px] font-extrabold">{el}</span>
            </p>
            {/* zoom: six 56 px cards fit a 390 phone's panel (Card's sm size is fixed) */}
            <div className="grid grid-cols-6 gap-1 justify-items-center" style={{ zoom: 0.92 }}>
              {cards.filter(c => c.element === el).map(c => <Card key={c.id} card={c} size="sm" />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

type FriendRow = { user_id: string; username: string; status: string; incoming: boolean; online?: boolean }
function SocialTab({ real }: { real: boolean }) {
  const [friends, setFriends] = useState<FriendRow[] | null>(null)
  useEffect(() => {
    if (!real) { setFriends(null); return }
    let alive = true
    fetch('/api/friends', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(j => {
      if (alive) setFriends(Array.isArray(j?.friends) ? j.friends : [])
    }).catch(() => { if (alive) setFriends([]) })
    return () => { alive = false }
  }, [real])
  const mates = (friends ?? []).filter(f => f.status === 'accepted').sort((a, b) => Number(!!b.online) - Number(!!a.online))
  const online = mates.filter(f => f.online).length
  return (
    <div className="flex-1 flex flex-col gap-2.5" data-home-social data-social-friends={friends ? mates.length : ''} data-social-signed={real ? 1 : 0}>
      {/* the tab's own icon, big, in the hero glow: keeps a short list from leaving the phone empty */}
      <div className="relative flex-1 min-h-[150px] max-h-[460px] flex items-center justify-center" style={{ ['--acc' as string]: '#7fe0d2' }} data-social-hero>
        <div className="mh-hero-fx" aria-hidden><div className="mh-hero-glow" /><div className="mh-hero-rays" /></div>
        <div className="relative z-[2]"><TabIcon k="social" on={false} size={132} /></div>
      </div>
      <div className="mh-panel px-3 py-3" data-social-list>
        <div className="flex items-baseline justify-between px-1">
          <span className="mh-out text-white text-[17px] font-black">{HOME_COPY.socialFriends}</span>
          {real && friends && mates.length > 0 && <span className="mh-out text-[#9fe7dc] text-[12px] font-extrabold">{fill(HOME_COPY.socialOnline, { n: online })}</span>}
        </div>
        {!real ? (
          <div className="flex items-center gap-3 mt-2">
            <p className="flex-1 text-[13px] text-white/80 font-bold leading-snug">{HOME_COPY.socialSignIn}</p>
            <SignInBtn />
          </div>
        ) : !friends ? (
          <p className="text-white/60 text-center py-3">…</p>
        ) : mates.length === 0 ? (
          <p className="text-[13px] text-white/75 font-bold mt-2 px-1" data-social-empty>{HOME_COPY.socialNoFriends}</p>
        ) : (
          <div className="flex flex-col gap-1.5 mt-2 max-h-[300px] overflow-y-auto">
            {mates.map(f => (
              <div key={f.user_id} className="flex items-center gap-2.5 rounded-xl border-2 border-[#1b0f06] bg-[#24183a] px-2 py-1.5" data-social-friend={f.username}>
                <div className="relative w-9 h-9 rounded-lg border-[3px] border-[#1b0f06] flex items-center justify-center" style={{ background: 'linear-gradient(#7fe0d2,#2fb3a2)' }}>
                  <span className="mh-out text-white text-[17px] font-black">{f.username.slice(0, 1).toUpperCase()}</span>
                  <i className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-[#1b0f06]" style={{ background: f.online ? '#5fe08a' : '#6b5d75' }} aria-hidden data-social-online={f.online ? 1 : 0} />
                </div>
                <span className="mh-out text-white text-[15px] font-extrabold truncate">{f.username}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="mh-panel px-4 py-3 text-center" data-social-soon>
        <p className="mh-out text-white text-[15px] font-extrabold">{HOME_COPY.socialSoon}</p>
      </div>
    </div>
  )
}

function HubHome({ p, data, prog, setSheet, my }: Common) {
  const hero = useHeroTavern(p.games)
  // M511 s1: Cards is a FULL tab (like Play), not a sheet. M570 (Alex 12-12): so are Store, Taverns and Social; only the
  // hamburger menu stays a sheet.
  const [tab, setTab] = useState<HubTab>('play')
  // M511 s2: the label and the deal read ONE answer (my.play: the active deck; a starter one deals the house deck)
  const deckLine = p.real && my.play ? my.play.label : p.deckLabel
  const unbought = data.singles.length
  const hidden = prog.total - prog.found
  const tabs: { k: HubTab; label: string; badge?: number }[] = [
    { k: 'shop', label: HOME_COPY.store, badge: unbought || undefined },
    { k: 'cards', label: HOME_COPY.cards, badge: data.coll?.packets || undefined },
    { k: 'play', label: HOME_COPY.play },
    { k: 'taverns', label: HOME_COPY.taverns, badge: hidden || undefined },
    { k: 'social', label: HOME_COPY.social },   // M503 s3: How to play moved into the menu
  ]
  return (
    <div className="mh-hub-bg fixed inset-0 overflow-hidden" style={{ zIndex: 5 }} data-home-scroller data-home-tab-on={tab}>
      {tab === 'cards' && (
        <div className="absolute inset-x-0 top-0 bottom-[70px] overflow-y-auto overscroll-contain" data-home-cards-tab data-home-tabpage="cards">
          <div className="max-w-md mx-auto px-3 pt-2 pb-4">
            <p className="mh-out text-white text-[22px] font-black mb-2">{HOME_COPY.cards}</p>
            <CardsTab real={p.real} my={my} signIn={<SignInBtn />}
              collectionsPicker={<><DeckPicker {...p} /><DeckPreview id={p.selectedId} /></>} />
          </div>
        </div>
      )}
      {/* M570: Store / Taverns / Social are full tabs too (the Store was a pop-up sheet: Alex 12-12) */}
      {tab === 'shop' && <TabPage k="shop" title={HOME_COPY.store} wide>{p.shop}</TabPage>}
      {tab === 'taverns' && <TabPage k="taverns" title={HOME_COPY.taverns} wide>{p.taverns}</TabPage>}
      {tab === 'social' && <TabPage k="social" title={HOME_COPY.social} fill><SocialTab real={p.real} /></TabPage>}
      {/* M503 s3: the Play screen is FIXED (no scroll): the hero block takes what is left and shrinks first */}
      {tab === 'play' && (
      <div className="h-full flex flex-col px-3 pt-2 pb-[82px] max-w-md mx-auto">
        {/* (1) slim top bar (M503 s3): Tokens + Marks + the menu. TODO(M503): Tokens are a canon/design gap (what they are,
            how they are earned); the chip is a placeholder wired to nothing until Magii rules it. */}
        <div className="flex items-center gap-2" data-home-topbar>
          <div className="flex-1" />
          <span className="mh-chip" data-home-tokens="placeholder" title={HOME_COPY.tokens}><span className="mh-out text-[12px] text-[#9fe7dc] px-1">{HOME_COPY.tokens}</span>{HOME_COPY.tokensTbd}</span>
          <span className="mh-chip" data-home-purse={p.marks} title={HOME_COPY.marks}><Coin /><span className="mh-out text-[12px] text-[#ffe08a]">{HOME_COPY.marks}</span>{p.marks}</span>
          <button onClick={() => setSheet('menu')} aria-label={HOME_COPY.menu} data-home-menubtn
            className="w-9 h-9 rounded-lg border-2 border-[#1b0f06] flex flex-col items-center justify-center gap-[3px]"
            style={{ background: 'linear-gradient(#3b2a4f,#24183a)', boxShadow: 'inset 0 2px 0 rgba(255,255,255,.15)' }}>
            {[0, 1, 2].map(i => <i key={i} className="block w-4 h-[3px] rounded bg-white" aria-hidden />)}
          </button>
        </div>
        {/* (2) player banner */}
        <div className="mh-panel mt-2 px-3 py-2 flex items-center gap-3" data-home-banner>
          <div className="w-11 h-11 rounded-lg border-[3px] border-[#1b0f06] flex items-center justify-center"
            style={{ background: 'linear-gradient(#ffe08a,#d88f14)' }}>
            <span className="mh-out text-white text-2xl font-black">{p.name.slice(0, 1).toUpperCase()}</span>
          </div>
          <div className="flex-1 min-w-0 text-left">
            <p className="mh-out text-white text-[17px] font-extrabold truncate">{p.name}</p>
            <p className="text-[12px] text-white/75 font-bold">{fill(HOME_COPY.record, { w: p.wins, g: p.games })}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-white/60 font-bold uppercase">{HOME_COPY.best}</p>
            <p className="mh-out text-[#ffe08a] text-xl font-black">{p.best}</p>
          </div>
        </div>
        {/* M503 s8: the keep-playing reason, the daily packet + 7-day streak (Alex picked s7 pitch 1) */}
        <DailyPanel real={p.real} left={data.left} onMarks={p.onMarks} />
        {/* (3) the ONE centrepiece: the tavern you're in (the shipped tavern art, framed) + the bar to the next */}
        <div className="relative mt-2 flex-1 min-h-0 flex flex-col justify-center" data-home-centre>
          {/* M503 s2: the tavern HERO, a rendered floating diorama of the tavern you're in (or &tavern=<id>), over Play */}
          <TavernHero t={hero} />
          <div className="relative z-[2] mx-auto w-[86%] -mt-3">
            <div className="mh-panel mh-plate mx-auto w-fit max-w-full px-4 py-1 text-center" style={{ ['--acc' as string]: hero.accent }}>
              <p className="mh-out text-white text-[21px] font-black leading-tight truncate">{hero.label}</p>
              <p className="mh-out text-white/90 text-[12px] font-bold leading-tight">{hero.town}</p>
            </div>
            <div className="mt-2 px-1">
              <div className="flex justify-between mb-1">
                <span className="mh-out text-white text-[12px] font-extrabold">{prog.next ? fill(HOME_COPY.nextTavern, { tavern: prog.next.label }) : HOME_COPY.allFound}</span>
                <span className="mh-out text-[#ffe08a] text-[12px] font-extrabold">{fill(HOME_COPY.tavernsFound, { n: prog.found, t: prog.total })}</span>
              </div>
              <div className="mh-bar"><i style={{ width: `${Math.round(prog.pct * 100)}%` }} /></div>
            </div>
          </div>
        </div>
        {p.notes}
        {/* (5) PLAY stands alone (M503 s3), the buy-in right under it */}
        <div className="mt-3 px-1" data-home-cradle>
          <button onClick={p.onPlay} data-home-play className="mh-btn w-full h-[78px] text-[34px]">
            <span className="mh-out text-white">{HOME_COPY.play}</span>
          </button>
        </div>
        {/* M511 s1: the ACTIVE deck's name (what Play deals); tap = the Cards tab */}
        <button onClick={() => setTab('cards')} className="mt-2 mx-auto flex items-center gap-1.5 shrink-0" data-home-active-deck={deckLine} data-home-deals={p.real && my.play ? my.play.ref : ''}>
          <span className="text-[11px] text-white/70 font-bold">{HOME_COPY.deck}</span>
          <span className="mh-out text-white text-[14px] font-extrabold truncate max-w-[220px]">{deckLine}</span>
        </button>
        <div className="mt-2 shrink-0"><Stakes p={p} dark /></div>
      </div>
      )}
      {/* (6) the bottom tab bar */}
      <nav className="fixed bottom-0 inset-x-0 z-10 border-t-[3px] border-[#1b0f06]" style={{ background: 'linear-gradient(#3b2a4f,#1d1229)' }} data-home-tabs>
        <div className="max-w-md mx-auto grid grid-cols-5 h-[70px]">
          {tabs.map(t => {
            const on = tab === t.k
            return (
              <button key={t.k} onClick={() => setTab(t.k)} data-home-tab={t.k} aria-current={on ? 'page' : undefined} data-home-tab-active={on ? '1' : '0'}
                className={`mh-tab relative flex flex-col items-center justify-center ${on ? 'mh-tab--on bg-[#f2b632]/25 border-x-[3px] border-[#1b0f06] -mt-2 rounded-t-xl' : ''}`}>
                <TabIcon k={t.k} on={on} />
                <span className={`mh-out text-[11px] font-extrabold mt-0.5 ${on ? 'text-[#ffe08a]' : 'text-white'}`}>{t.label}</span>
                {t.badge ? <span className="mh-badge !top-1 !right-2">{t.badge}</span> : null}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

// ── c · YOUR DECK ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function DeckHome({ p, data, prog, purseWord, setSheet }: Common) {
  const sel = getCollectionEntry(p.selectedId)
  const cards = useMemo(() => sampleCards(p.selectedId), [p.selectedId])
  return (
    <div className="min-h-[100dvh] flex flex-col px-4 pt-4 pb-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold text-text">Magi</h1>
        <span className="text-[12px] font-display text-[#d4a843]" data-home-purse={p.marks}>⬡ {p.marks} {purseWord}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3 text-center" data-home-stats>
        {[[HOME_COPY.games, p.games], [HOME_COPY.wins, p.wins], [HOME_COPY.best, p.best]].map(([k, v]) => (
          <div key={k as string} className="rounded-lg bg-black/35 border border-white/10 py-1.5">
            <p className="text-[10px] uppercase tracking-widest text-text-faint font-display">{k}</p>
            <p className="font-display text-lg text-text">{v}</p>
          </div>
        ))}
      </div>
      {/* the deck carousel: swipe the three decks; the held one shows three of its real cards */}
      <div className="-mx-4 mt-4 flex gap-3 overflow-x-auto snap-x snap-mandatory px-4 pb-2" data-home-carousel>
        {COLLECTIONS.map(e => {
          const own = p.owned.includes(e.id), on = p.selectedId === e.id
          return (
            <button key={e.id} onClick={() => (own ? p.onSelect(e.id) : p.onUnlock(e.id, e.cost))} disabled={!own && p.marks < e.cost}
              className={`snap-center shrink-0 w-[78%] rounded-2xl p-3 text-left border-2 ${on ? '' : 'opacity-70'}`}
              style={{ borderColor: on ? e.accent : 'rgba(255,255,255,.1)', background: `linear-gradient(160deg, ${e.accent}33, rgba(0,0,0,.55))` }}
              data-home-deck={e.id}>
              <div className="flex items-center justify-between">
                <span className="font-display text-base text-text">{e.collection.name}</span>
                <span className="text-[11px] font-display" style={{ color: own ? '#cbbfae' : '#d4a843' }}>{own ? HOME_COPY.owned : fill(HOME_COPY.unlock, { n: e.cost })}</span>
              </div>
              <p className="text-[11px] text-text-faint mt-0.5">{e.blurb}</p>
            </button>
          )
        })}
      </div>
      <div className="flex justify-center gap-2 mt-2 h-[136px]" data-home-hand>
        {cards.map((c, i) => <div key={c.id} style={{ transform: `rotate(${(i - 1) * 5}deg) translateY(${Math.abs(i - 1) * 6}px)` }}><Card card={c} size="md" /></div>)}
      </div>
      <p className="text-center text-[11px] font-display text-text-faint mt-2" data-home-collected>
        {data.coll ? fill(HOME_COPY.collected, { n: data.coll.have, t: data.coll.total }) : HOME_COPY.signInCollect}
      </p>
      <div className="flex-1 min-h-3" />
      <div className="mt-3"><Stakes p={p} /></div>
      {p.notes}
      <button onClick={p.onPlay} data-home-play className="mh-btn w-full h-[68px] text-[24px] mt-3">{fill(HOME_COPY.playWith, { deck: sel.collection.name })}</button>
      <div className="grid grid-cols-3 gap-2 mt-3">
        <button onClick={p.onQuick} data-home-quick className="py-2.5 rounded-lg border border-gold/50 text-[#d4a843] font-display text-[13px]">{HOME_COPY.quick}</button>
        <button onClick={() => setSheet('shop')} className="py-2.5 rounded-lg border border-white/15 text-text-dim font-display text-[13px]">{HOME_COPY.store}</button>
        <button onClick={() => setSheet('cards')} className="py-2.5 rounded-lg border border-white/15 text-text-dim font-display text-[13px]">{HOME_COPY.deck}</button>
      </div>
      {/* the taverns as postcards with their real unlock progress */}
      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1" data-home-postcards>
        {prog.list.map(t => (
          <button key={t.id} onClick={() => setSheet('taverns')} className="shrink-0 w-[150px] rounded-xl p-2.5 text-left border border-white/10 bg-black/35">
            <p className="font-display text-[12px] text-text truncate" style={{ color: t.open ? t.accent : undefined }}>{t.label}</p>
            <p className="text-[10px] text-text-faint">{t.open ? tavernLine('tavern.found') : tavernLine('tavern.locked', { n: t.gamesLeft })}</p>
            <div className="h-1.5 rounded bg-white/10 mt-1.5 overflow-hidden"><div className="h-full" style={{ width: `${t.open ? 100 : Math.round(Math.min(1, p.games / Math.max(1, t.unlockGames)) * 100)}%`, background: t.accent }} /></div>
          </button>
        ))}
      </div>
      <div className="flex justify-center gap-5 mt-3 text-[11px] font-display text-text-faint/70">
        <button onClick={p.onLearn}>{HOME_COPY.learn}</button>
        <button onClick={p.onClassic} data-home-classic>{HOME_COPY.classic}</button>
      </div>
    </div>
  )
}
