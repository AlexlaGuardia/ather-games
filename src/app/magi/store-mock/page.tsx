'use client'
// BETA M491 (magi lane, 2026-12-09): STORE LAYOUT MOCKS for Alex to pick from. Not linked from anywhere; /magi is untouched.
// Static data, no backend, every button inert. ?v=a|b|c picks the layout (default a).
// Alex 12-09: HERO at the top = the DAILY STORE (a handful of cards cycling daily from a basic pool, bought with MARKS;
// essentially the only way to get base-form shinies: one shown among them). Below: PACKETS, one big packet icon per row,
// price under the icon, what it can hold beside it; the player scrolls down through them.
//   a = SHELF     : the daily cards as a 3x2 shelf in one panel, timer in its header; packets as panel rows.
//   b = SPOTLIGHT : the shiny is the hero (big, lit, rays), the rest of the day's cards in a strip under it; packet rows
//                   zig-zag (icon left, then right).
//   c = COUNTER   : the day's cards fanned like a hand over a counter plate (shiny raised in the middle); packets as four
//                   machine panels (a coloured band per machine), odds lines and a Buy button.
// WORDS: every player-read word here is a PLACEHOLDER for @lark (dotted underline) except the canon/shipped ones: Marks,
// Tokens (hub b chip), Gleam (glossary), Packet (glossary). Prices and packet names are Alex's: shown as '?'.
// Canon used: 4 packet machines, 3-card packets, rising odds, #4 = season packets (CANON_GAPS M491, Alex 12-06).
import { useEffect, useState, type ReactNode } from 'react'
import { FinishCard, FINISH_CSS } from '../../magii/packets-panel'
import { CardBack2 } from '../../magii/card-face2'
import { dailySingles } from '../../magii/lib/store'
import type { Finish } from '../../magii/lib/packets'
import { hearthBody } from '../../shimmer/ui/hearth-fonts'

type V = 'a' | 'b' | 'c'
const DAY = '2026-12-09'
const SHOWN = 6
/** the mock's daily set: the real date-seeded singles for DAY, the first SHOWN of them, the third forced to a Gleam so
 *  the shiny reads (the real roll decides finishes; this is a layout mock) */
const DAILY: { id: string; finish: Finish }[] = dailySingles(DAY).slice(0, SHOWN).map((s, i) => ({ id: s.id, finish: i === 2 ? 'gleam' : 'plain' }))
const SHINY = 2

const PH = {   // @lark placeholders (dotted underline on screen)
  daily: 'Daily cards',
  timer: 'New cards in 14h',
  shinyTag: 'Only here',
  shinyLine: 'Shiny base forms only turn up here',
  packets: 'Packets',
  scroll: 'Scroll for packets',
  holds: '3 cards',
  odds: (n: number) => n === 4 ? 'Season cards. Best odds' : n === 1 ? 'Gleam chance ?' : n === 2 ? 'Better gleam chance ?' : 'Best gleam chance ?',
  shimmer: 'Shimmer chance ?',
  buy: 'Buy',
  name: (n: number) => `Packet ${n} name ?`,
  machine: (n: number) => `Machine ${n}`,
}
const PACKS = [
  { n: 1, a: '#6c8fd8', b: '#2b3f86' },
  { n: 2, a: '#2fb3a2', b: '#136f63' },
  { n: 3, a: '#c7a2f0', b: '#55308f' },
  { n: 4, a: '#ffcf5a', b: '#b0620a' },
]

const KIT = `
.mh-round,.mh-round button{font-family:var(--font-hearth-body),ui-rounded,system-ui,sans-serif}
.mh-out{paint-order:stroke fill;-webkit-text-stroke:3px #1b0f06;text-shadow:0 2px 0 #1b0f06}
.mh-btn{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:.4em;border:3px solid #1b0f06;border-radius:14px;
  font-weight:800;color:#2b1704;background:linear-gradient(#ffe08a 0%,#f2b632 48%,#d88f14 52%,#c57a0c 100%);
  box-shadow:inset 0 3px 0 rgba(255,255,255,.6),inset 0 -5px 0 rgba(0,0,0,.22),0 5px 0 #1b0f06,0 10px 18px rgba(0,0,0,.45)}
.mh-badge{position:absolute;top:-9px;right:-9px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;border:2px solid #1b0f06;
  background:linear-gradient(#ff6b5e,#d22a1f);color:#fff;font:800 12px/18px system-ui;text-align:center;box-shadow:0 2px 0 #1b0f06}
.mh-panel{border:3px solid #1b0f06;border-radius:16px;background:linear-gradient(180deg,rgba(70,42,96,.92),rgba(38,22,58,.94));
  box-shadow:inset 0 2px 0 rgba(255,255,255,.18),0 5px 0 rgba(0,0,0,.55)}
.mh-chip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px 0 4px;border:2px solid #1b0f06;border-radius:999px;
  background:linear-gradient(#3b2a4f,#24183a);color:#fff;font-weight:800;font-size:13px;box-shadow:inset 0 2px 0 rgba(255,255,255,.15)}
.mh-hub-bg{background:radial-gradient(ellipse at 50% 30%,#a8507a 0%,#5a2a73 38%,#24123f 72%,#160b29 100%)}
.ph{text-decoration:underline dotted rgba(255,255,255,.55);text-underline-offset:3px}
.sm-rays{position:absolute;left:50%;top:50%;width:260%;aspect-ratio:1;translate:-50% -50%;opacity:.7;border-radius:50%;
  background:repeating-conic-gradient(from 0deg,rgba(255,230,160,.55) 0deg 7deg,transparent 7deg 30deg);
  -webkit-mask:radial-gradient(closest-side,#000 20%,transparent 70%);mask:radial-gradient(closest-side,#000 20%,transparent 70%)}
.sm-glow{position:absolute;inset:-38% -60%;border-radius:50%;background:radial-gradient(closest-side,rgba(255,214,120,.85),rgba(212,168,67,.35) 55%,transparent)}
.pk{position:relative;border:3px solid #1b0f06;border-radius:10px;overflow:hidden;
  box-shadow:inset 0 3px 0 rgba(255,255,255,.45),inset 0 -6px 0 rgba(0,0,0,.25),0 6px 0 #1b0f06,0 12px 20px rgba(0,0,0,.5)}
.pk::before,.pk::after{content:'';position:absolute;left:0;right:0;height:9px;z-index:3;
  background:repeating-linear-gradient(90deg,rgba(0,0,0,.35) 0 4px,rgba(255,255,255,.25) 4px 8px)}
.pk::before{top:0}.pk::after{bottom:0}
.pk-sheen{position:absolute;inset:0;z-index:2;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.35) 45%,transparent 60%)}
`

function Coin({ size = 18 }: { size?: number }) {
  return <span aria-hidden className="inline-flex items-center justify-center rounded-full border-2 border-[#1b0f06] shrink-0"
    style={{ width: size, height: size, background: 'linear-gradient(#ffe08a,#d88f14)', color: '#2b1704', fontSize: size * 0.6, fontWeight: 900 }}>⬡</span>
}
function TokenDot({ size = 18 }: { size?: number }) {
  return <span aria-hidden className="inline-flex items-center justify-center rounded-full border-2 border-[#1b0f06] shrink-0"
    style={{ width: size, height: size, background: 'linear-gradient(#bff3ea,#2fb3a2)', color: '#0d3b35', fontSize: size * 0.55, fontWeight: 900 }}>T</span>
}
const Ph = ({ children }: { children: ReactNode }) => <span className="ph">{children}</span>

/** price chip: Marks for the daily cards, Tokens for packets; the number is Alex's (?) */
function Price({ kind, big }: { kind: 'marks' | 'tokens'; big?: boolean }) {
  return (
    <span className="mh-chip" style={big ? { height: 32, fontSize: 16 } : { height: 24, fontSize: 12, padding: '0 8px 0 3px' }} data-price={kind}>
      {kind === 'marks' ? <Coin size={big ? 22 : 16} /> : <TokenDot size={big ? 22 : 16} />}?
    </span>
  )
}

/** a big packet: a crimped foil pouch in the machine's colours, a card back peeking out, the machine number on a seal */
function PacketIcon({ n, a, b, w = 104 }: { n: number; a: string; b: string; w?: number }) {
  const h = Math.round(w * 1.36)
  return (
    <div className="pk shrink-0" style={{ width: w, height: h, background: `linear-gradient(160deg, ${a} 0%, ${b} 85%)` }} data-packet-icon={n}>
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: h * 0.12, zIndex: 1, opacity: 0.9 }}>
        <CardBack2 w={Math.round(w * 0.62)} h={Math.round(w * 0.85)} />
      </div>
      <div className="pk-sheen" />
      <div className="absolute left-1/2 -translate-x-1/2 rounded-full border-[3px] border-[#1b0f06] flex items-center justify-center z-[4]"
        style={{ bottom: h * 0.1, width: w * 0.42, height: w * 0.42, background: 'linear-gradient(#ffe08a,#d88f14)', boxShadow: '0 3px 0 #1b0f06' }}>
        <span className="mh-out text-white font-black" style={{ fontSize: w * 0.24 }}>{n === 4 ? '★' : n}</span>
      </div>
    </div>
  )
}

function TopBar() {
  return (
    <div className="flex items-center gap-2 sticky top-0 z-20 py-2 -mx-3 px-3" style={{ background: 'linear-gradient(#2a1540ee 60%,#2a154000)' }}>
      <p className="mh-out text-white text-[22px] font-black">Store</p>
      <div className="flex-1" />
      <span className="mh-chip"><span className="mh-out text-[12px] text-[#9fe7dc] px-1">Tokens</span>?</span>
      <span className="mh-chip"><Coin /><span className="mh-out text-[12px] text-[#ffe08a]">Marks</span>100</span>
      <span className="w-9 h-9 rounded-lg border-2 border-[#1b0f06] flex flex-col items-center justify-center gap-[3px]"
        style={{ background: 'linear-gradient(#3b2a4f,#24183a)', boxShadow: 'inset 0 2px 0 rgba(255,255,255,.15)' }}>
        {[0, 1, 2].map(i => <i key={i} className="block w-4 h-[3px] rounded bg-white" />)}
      </span>
    </div>
  )
}

function TabBar() {
  const tabs = [['Store', 0], ['Cards', 0], ['Play', 0], ['Taverns', 2], ['Social', 0]] as const
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 border-t-[3px] border-[#1b0f06]" style={{ background: 'linear-gradient(#3b2a4f,#1d1229)' }}>
      <div className="max-w-md mx-auto grid grid-cols-5 h-[70px]">
        {tabs.map(([label, badge]) => {
          const on = label === 'Store'
          return (
            <span key={label} className={`relative flex flex-col items-center justify-center ${on ? 'bg-[#f2b632]/25 border-x-[3px] border-[#1b0f06] -mt-2 rounded-t-xl' : ''}`}>
              <span className={`w-7 h-7 rounded-lg border-2 border-[#1b0f06] ${on ? 'bg-[#f2b632]' : 'bg-[#6c5a86]'}`} />
              <span className="mh-out text-white text-[11px] font-extrabold mt-1">{label}</span>
              {badge ? <span className="mh-badge !top-1 !right-2">{badge}</span> : null}
            </span>
          )
        })}
      </div>
    </nav>
  )
}

const Timer = () => (
  <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#1b0f06] px-2.5 h-7 text-[12px] font-extrabold text-white"
    style={{ background: 'linear-gradient(#5a3a7a,#2c1a44)' }} data-timer>
    <span aria-hidden>⏱</span><span className="mh-out"><Ph>{PH.timer}</Ph></span>
  </span>
)

function ShinyGlow({ children, scale = 1 }: { children: ReactNode; scale?: number }) {
  return (
    <div className="relative" style={{ transform: `scale(${scale})` }}>
      <div className="sm-glow pointer-events-none" /><div className="sm-rays pointer-events-none" />
      <div className="relative">{children}</div>
    </div>
  )
}

// ── a · SHELF ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
function ShelfHero() {
  return (
    <section className="mh-panel px-3 pt-3 pb-4" data-hero="shelf">
      <div className="flex items-center justify-between mb-3">
        <p className="mh-out text-white text-[19px] font-black"><Ph>{PH.daily}</Ph></p>
        <Timer />
      </div>
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-x-2 gap-y-4 justify-items-center">
        {DAILY.map((c, i) => (
          <div key={c.id} className="flex flex-col items-center gap-1.5" data-daily={c.finish}>
            {i === SHINY ? <ShinyGlow><FinishCard id={c.id} finish={c.finish} k={i} /></ShinyGlow> : <FinishCard id={c.id} finish={c.finish} k={i} />}
            <Price kind="marks" />
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-[12px] font-bold text-[#ffe08a]"><Ph>{PH.shinyLine}</Ph></p>
    </section>
  )
}
function PacketRowsA() {
  return (
    <div className="flex flex-col gap-3">
      {PACKS.map(p => (
        <div key={p.n} className="mh-panel flex items-center gap-4 px-4 py-4" data-packet-row={p.n}>
          <div className="flex flex-col items-center gap-2"><PacketIcon {...p} /><Price kind="tokens" big /></div>
          <div className="flex-1 min-w-0">
            <p className="mh-out text-white text-[18px] font-black leading-tight"><Ph>{PH.name(p.n)}</Ph></p>
            <ul className="mt-2 text-[13px] font-bold text-white/85 space-y-1">
              <li><Ph>{PH.holds}</Ph></li><li><Ph>{PH.odds(p.n)}</Ph></li><li><Ph>{PH.shimmer}</Ph></li>
            </ul>
          </div>
        </div>
      ))}
    </div>
  )
}

// ── b · SPOTLIGHT ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function SpotHero() {
  const rest = DAILY.filter((_, i) => i !== SHINY)
  const s = DAILY[SHINY]
  return (
    <section className="relative pt-1" data-hero="spot">
      <div className="flex items-center justify-between">
        <p className="mh-out text-white text-[19px] font-black"><Ph>{PH.daily}</Ph></p>
        <Timer />
      </div>
      <div className="relative flex flex-col items-center pt-8 pb-3">
        <ShinyGlow scale={1.45}><FinishCard id={s.id} finish={s.finish} k="hero" /></ShinyGlow>
        <div className="mt-[62px] flex items-center gap-2">
          <span className="rounded-full border-2 border-[#1b0f06] px-3 h-7 text-[12px] font-black text-[#2b1704] flex items-center"
            style={{ background: 'linear-gradient(#ffe08a,#f2b632)' }}><Ph>{PH.shinyTag}</Ph></span>
          <Price kind="marks" big />
        </div>
        <p className="mt-2 text-[12px] font-bold text-[#ffe08a]"><Ph>{PH.shinyLine}</Ph></p>
      </div>
      <div className="mh-panel px-2 py-3 overflow-x-auto">
        <div className="flex gap-2 w-max lg:w-full lg:justify-center">
          {rest.map((c, i) => (
            <div key={c.id} className="flex flex-col items-center gap-1.5 shrink-0"><FinishCard id={c.id} finish={c.finish} size="sm" k={i} /><Price kind="marks" /></div>
          ))}
        </div>
      </div>
    </section>
  )
}
function PacketRowsB() {
  return (
    <div className="flex flex-col">
      {PACKS.map((p, i) => (
        <div key={p.n} className={`flex items-center gap-5 py-5 border-b-2 border-white/10 ${i % 2 ? 'flex-row-reverse text-right' : ''}`} data-packet-row={p.n}>
          <div className="flex flex-col items-center gap-2"><PacketIcon {...p} w={124} /><Price kind="tokens" big /></div>
          <div className="flex-1 min-w-0">
            <p className="mh-out text-white text-[20px] font-black leading-tight"><Ph>{PH.name(p.n)}</Ph></p>
            <p className="mt-2 text-[13px] font-bold text-white/85 leading-snug"><Ph>{PH.holds}</Ph> · <Ph>{PH.odds(p.n)}</Ph> · <Ph>{PH.shimmer}</Ph></p>
          </div>
        </div>
      ))}
    </div>
  )
}

// ── c · COUNTER ───────────────────────────────────────────────────────────────────────────────────────────────────────────
function CounterHero() {
  const n = DAILY.length
  return (
    <section className="relative" data-hero="counter">
      <div className="relative h-[220px] lg:h-[240px] mx-auto" style={{ maxWidth: 380 }}>
        {DAILY.map((c, i) => {
          const t = i - (n - 1) / 2
          const shiny = i === SHINY
          return (
            <div key={c.id} className="absolute left-1/2 bottom-6 flex flex-col items-center" data-daily={c.finish}
              style={{ transform: `translateX(calc(-50% + ${t * 50}px)) translateY(${Math.abs(t) * 8 - (shiny ? 26 : 0)}px) rotate(${t * 6}deg)`, zIndex: shiny ? 10 : 5 - Math.abs(Math.round(t)) }}>
              {shiny ? <ShinyGlow><FinishCard id={c.id} finish={c.finish} k={i} /></ShinyGlow> : <FinishCard id={c.id} finish={c.finish} k={i} />}
              <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-[6]"><Price kind="marks" /></div>
            </div>
          )
        })}
      </div>
      <div className="mh-panel mt-2 px-4 py-3 flex items-center gap-3" style={{ background: 'linear-gradient(#7a4a26,#4a2a14)' }}>
        <div className="flex-1 min-w-0">
          <p className="mh-out text-white text-[18px] font-black leading-tight"><Ph>{PH.daily}</Ph></p>
          <p className="text-[12px] font-bold text-[#ffe08a] mt-0.5"><Ph>{PH.shinyLine}</Ph></p>
        </div>
        <Timer />
      </div>
    </section>
  )
}
function PacketRowsC() {
  return (
    <div className="flex flex-col gap-4">
      {PACKS.map(p => (
        <div key={p.n} className="mh-panel overflow-hidden" data-packet-row={p.n}>
          <div className="px-4 h-8 flex items-center border-b-[3px] border-[#1b0f06]" style={{ background: `linear-gradient(${p.a},${p.b})` }}>
            <span className="mh-out text-white text-[13px] font-black"><Ph>{PH.machine(p.n)}</Ph></span>
          </div>
          <div className="flex items-center gap-4 px-4 py-4">
            <div className="flex flex-col items-center gap-2">
              <div className="rounded-2xl px-2 pt-2 pb-1" style={{ background: 'radial-gradient(closest-side,rgba(255,255,255,.18),transparent)' }}><PacketIcon {...p} w={112} /></div>
              <Price kind="tokens" big />
            </div>
            <div className="flex-1 min-w-0">
              <p className="mh-out text-white text-[18px] font-black leading-tight"><Ph>{PH.name(p.n)}</Ph></p>
              <div className="mt-2 space-y-1 text-[13px] font-bold">
                <p className="flex justify-between gap-2 text-white/85"><Ph>{PH.holds}</Ph></p>
                <p className="flex justify-between gap-2 text-[#ffe08a]"><Ph>{PH.odds(p.n)}</Ph></p>
                <p className="flex justify-between gap-2 text-[#c7a2f0]"><Ph>{PH.shimmer}</Ph></p>
              </div>
              <span className="mh-btn mt-3 h-10 px-5 text-[16px]"><span className="mh-out text-white"><Ph>{PH.buy}</Ph></span></span>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function StoreMock() {
  const [v, setV] = useState<V>('a')
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('v')
    if (q === 'a' || q === 'b' || q === 'c') setV(q)
  }, [])
  const Hero = v === 'a' ? ShelfHero : v === 'b' ? SpotHero : CounterHero
  const Rows = v === 'a' ? PacketRowsA : v === 'b' ? PacketRowsB : PacketRowsC
  return (
    <div className={`mh mh-round ${hearthBody.variable}`} data-store-mock={v}>
      <style>{KIT + FINISH_CSS}</style>
      <div className="mh-hub-bg fixed inset-0" />
      <div className="fixed inset-x-0 top-0 bottom-[70px] overflow-y-auto overscroll-contain z-10" data-scroller>
        <div className="max-w-md lg:max-w-[720px] mx-auto px-3 pb-6">
          <TopBar />
          <Hero />
          <div className="mt-6 mb-3 flex items-center gap-3" id="packets" data-packets>
            <p className="mh-out text-white text-[22px] font-black">Packets</p>
            <div className="flex-1 h-[3px] rounded bg-[#1b0f06]/60" />
            <span className="text-[11px] font-bold text-white/60"><Ph>{PH.scroll}</Ph> ↓</span>
          </div>
          <Rows />
          <p className="mt-6 text-center text-[11px] font-bold text-white/55">MOCK {v.toUpperCase()} · dotted = placeholder words (@lark) · ? = Alex&apos;s prices / names</p>
        </div>
      </div>
      <TabBar />
    </div>
  )
}
