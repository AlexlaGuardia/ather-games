// BETA M371 s1 (sprites, 2026-12-02): a LAYOUT CONCEPT MOCK of the Magi phone home screen, for Alex to judge.
// Not linked from anywhere. Static data, no backend, no queue: every button is inert except the two mock views
// (?view=road shows the Magi Road). Genre layout conventions only (portrait, central Play, bottom tabs, top bar,
// a progression path by grade, packet slots, a deck strip); every visual is Magi's own (M359 card faces, the cursive-M
// back, the game's gold #d4a843, the tavern background from the /magi layout).
// Words: tab names, 'Grade 1..8', 'Play', packet labels are @lark PLACEHOLDERS (MOCK_COPY). Grade names/steps and
// Road rewards are canon owed (Magii).
import Link from 'next/link'
import { CardFace2, CardBack2 } from '../../magii/card-face2'
import { ELEMENTS, type Card, type Element } from '../../magii/lib/data'

const GOLD = '#d4a843'
const MOCK_COPY = {
  player: 'Player',
  marks: 'Marks',
  grade: (n: number) => `Grade ${n}`,
  play: 'Play',
  playSub: (n: number) => `Face players of ${MOCK_COPY.grade(n)}`,
  deck: 'Your deck',
  deckEdit: 'Edit',
  packets: 'Packets',
  packetOpen: 'Open',
  packetEmpty: 'Empty',
  road: 'Magi Road',
  roadHere: 'You are here',
  roadReward: 'Reward',
  tabs: ['Packets', 'Deck', 'Play', 'Road', 'Taverns'] as const,
}
const GRADES = 8
const MY_GRADE = 3
const MY_MARKS = 1240
const card = (element: Element, rune: string, spirit: string): Card =>
  ({ id: `${spirit}-${element}`, element, rune, spirit, color: ELEMENTS[element].color })
// The deck strip: real Lantern Court combinations from src/app/magii/lib/data.ts, all with shipped C art.
const DECK: Card[] = [
  card('Mana', 'Star', 'firefly'), card('Storm', 'Lightning', 'fox'), card('Earth', 'Metallurgy', 'turtle'),
  card('Water', 'Fluid', 'waterbear'), card('Mana', 'Manalic', 'owl'),
]
const panel: React.CSSProperties = {
  background: 'linear-gradient(180deg, rgba(26,22,40,0.88), rgba(14,12,24,0.92))',
  border: '1px solid rgba(212,168,67,0.35)', borderRadius: 14,
}

function Packet({ state, label }: { state: 'ready' | 'timer' | 'empty'; label: string }) {
  return (
    <div data-testid={`packet-${state}`} className="flex flex-col items-center gap-1" style={{ width: 76 }}>
      <div className="relative" style={{ width: 52, height: 64, opacity: state === 'empty' ? 0.35 : 1 }}>
        {state === 'empty' ? (
          <div style={{ width: 52, height: 64, borderRadius: 8, border: '1.5px dashed rgba(212,168,67,0.5)' }} />
        ) : (<>
          <div className="absolute" style={{ left: 6, top: -3, transform: 'rotate(6deg)' }}><CardBack2 w={44} h={60} /></div>
          <div className="absolute" style={{ left: 2, top: 2 }}><CardBack2 w={44} h={60} /></div>
          {/* the packet's band */}
          <div className="absolute" style={{ left: 0, right: 2, top: 26, height: 9, background: GOLD, borderRadius: 2,
            boxShadow: state === 'ready' ? `0 0 10px ${GOLD}` : undefined }} />
        </>)}
      </div>
      <span className="text-[11px] font-semibold" style={{ color: state === 'ready' ? GOLD : '#c9bfa8' }}>{label}</span>
    </div>
  )
}

function TopBar() {
  const pct = 62
  return (
    <header data-testid="top-bar" className="flex items-center gap-2 px-3 py-2" style={panel}>
      <CardBack2 w={34} h={44} radius={6} />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-bold truncate" style={{ color: '#f3ead6' }}>{MOCK_COPY.player}</div>
        <div className="flex items-center gap-1.5">
          <span data-testid="grade-chip" className="text-[11px] font-bold px-1.5 rounded" style={{ background: GOLD, color: '#1a1206' }}>
            {MOCK_COPY.grade(MY_GRADE)}
          </span>
          <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.12)', maxWidth: 90 }}>
            <div style={{ width: `${pct}%`, height: '100%', background: GOLD }} />
          </div>
        </div>
      </div>
      <div data-testid="marks" className="flex items-center gap-1 px-2 py-1 rounded-full" style={{ background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(212,168,67,0.4)' }}
        aria-label={`${MY_MARKS} ${MOCK_COPY.marks}`}>
        <img src="/coins/coin-mark.png" alt="" width={18} height={18} />
        <span className="text-sm font-bold tabular-nums" style={{ color: GOLD }}>{MY_MARKS.toLocaleString('en-US')}</span>
      </div>
    </header>
  )
}

function TabBar({ active }: { active: 'Play' | 'Road' }) {
  return (
    <nav data-testid="tab-bar" className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] flex items-end justify-around px-1 pt-1 pb-3"
      style={{ background: 'linear-gradient(180deg, rgba(14,12,24,0.92), rgba(8,6,14,0.98))', borderTop: '1px solid rgba(212,168,67,0.4)' }}>
      {MOCK_COPY.tabs.map(t => {
        const on = t === active
        const big = t === 'Play'
        const href = t === 'Play' ? '/magi/home-mock' : t === 'Road' ? '/magi/home-mock?view=road' : null
        const body = (
          <span className="flex flex-col items-center gap-0.5" style={{ width: 70 }}>
            <span className="flex items-center justify-center rounded-xl"
              style={{ width: big ? 54 : 38, height: big ? 54 : 38, marginTop: big ? -18 : 0,
                background: on ? `radial-gradient(circle at 50% 35%, #f0cf7a, ${GOLD} 60%, #8a6a22)` : 'rgba(255,255,255,0.06)',
                border: `1px solid ${on ? '#f6e3a8' : 'rgba(212,168,67,0.3)'}`, boxShadow: on ? `0 0 14px ${GOLD}88` : undefined }}>
              <TabGlyph name={t} on={on} />
            </span>
            <span className="text-[11px] font-semibold" style={{ color: on ? GOLD : '#a99f8a' }}>{t}</span>
          </span>
        )
        return href
          ? <Link key={t} href={href} data-tab={t} aria-current={on ? 'page' : undefined}>{body}</Link>
          : <button key={t} type="button" data-tab={t} aria-disabled>{body}</button>
      })}
    </nav>
  )
}

/** Tiny line glyphs drawn here (no borrowed icons). */
function TabGlyph({ name, on }: { name: string; on: boolean }) {
  const c = on ? '#1a1206' : GOLD
  const p = { fill: 'none', stroke: c, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      {name === 'Packets' && <><rect x="5" y="4" width="14" height="16" rx="2" {...p} /><path d="M5 11h14" {...p} /></>}
      {name === 'Deck' && <><rect x="4" y="6" width="10" height="14" rx="1.5" {...p} /><path d="M9 4h9.5a1.5 1.5 0 0 1 1.5 1.5V17" {...p} /></>}
      {name === 'Play' && <path d="M8 5l11 7-11 7z" {...p} fill={c} />}
      {name === 'Road' && <path d="M12 21c-5-3 5-6 0-9s5-6 0-9" {...p} />}
      {name === 'Taverns' && <><path d="M4 11l8-6 8 6" {...p} /><path d="M6 10v10h12V10M10 20v-5h4v5" {...p} /></>}
    </svg>
  )
}

function Home() {
  return (
    <div className="flex flex-col gap-3">
      {/* hero: where you stand on the Road + the table you play at */}
      <section data-testid="hero" className="relative px-4 pt-4 pb-3 overflow-hidden" style={panel}>
        <div className="text-center text-[11px] tracking-[0.2em] uppercase" style={{ color: '#c9bfa8' }}>{MOCK_COPY.road}</div>
        <div className="text-center text-3xl font-extrabold" style={{ color: GOLD, textShadow: `0 0 18px ${GOLD}66` }}>
          {MOCK_COPY.grade(MY_GRADE)}
        </div>
        <div className="relative mx-auto mt-2" style={{ width: 220, height: 150 }}>
          {DECK.slice(0, 3).map((c, i) => (
            <div key={c.id} className="absolute" style={{ left: 62 + (i - 1) * 62, top: 8 + (i === 1 ? 0 : 10),
              transform: `rotate(${(i - 1) * 10}deg)`, transformOrigin: '50% 100%', zIndex: i === 1 ? 2 : 1 }}>
              <CardFace2 card={c} size="md" coins={false} />
            </div>
          ))}
        </div>
      </section>

      {/* the big central queue button: queues you against players of your grade */}
      <button type="button" data-testid="play" aria-disabled
        className="mx-auto flex flex-col items-center justify-center rounded-2xl active:scale-95 transition-transform"
        style={{ width: 230, height: 76, background: `linear-gradient(180deg, #f3d98c, ${GOLD} 45%, #9c7424)`,
          border: '2px solid #fbeec4', boxShadow: `0 6px 0 #6b4f16, 0 10px 24px rgba(0,0,0,0.5), 0 0 24px ${GOLD}55` }}>
        <span className="text-2xl font-extrabold tracking-wide" style={{ color: '#1a1206' }}>{MOCK_COPY.play}</span>
        <span className="text-[11px] font-semibold" style={{ color: '#3b2a0b' }}>{MOCK_COPY.playSub(MY_GRADE)}</span>
      </button>

      {/* deck strip */}
      <section data-testid="deck-strip" className="px-3 pt-2 pb-3" style={panel}>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-bold" style={{ color: '#f3ead6' }}>{MOCK_COPY.deck}</span>
          <button type="button" aria-disabled className="text-[11px] font-semibold px-2 rounded" style={{ color: GOLD, border: '1px solid rgba(212,168,67,0.4)' }}>
            {MOCK_COPY.deckEdit}
          </button>
        </div>
        <div className="flex justify-between">
          {DECK.map(c => <CardFace2 key={c.id} card={c} size="sm" coins={false} />)}
        </div>
      </section>

      {/* packet slots */}
      <section data-testid="packet-slots" className="px-3 pt-2 pb-2" style={panel}>
        <div className="text-xs font-bold mb-1.5" style={{ color: '#f3ead6' }}>{MOCK_COPY.packets}</div>
        <div className="flex justify-between">
          <Packet state="ready" label={MOCK_COPY.packetOpen} />
          <Packet state="timer" label="2h 40m" />
          <Packet state="empty" label={MOCK_COPY.packetEmpty} />
          <Packet state="empty" label={MOCK_COPY.packetEmpty} />
        </div>
      </section>
    </div>
  )
}

function Road() {
  // Top of the column = the highest grade; the page starts scrolled to the bottom, so you scroll UP the Road.
  const grades = Array.from({ length: GRADES }, (_, i) => GRADES - i)
  return (
    <section data-testid="road" className="relative flex flex-col items-center gap-0 py-2">
      <div className="text-center text-lg font-extrabold mb-2" style={{ color: GOLD }}>{MOCK_COPY.road}</div>
      {grades.map((g, i) => {
        const done = g < MY_GRADE, here = g === MY_GRADE
        const x = [0, 56, 0, -56][i % 4]
        return (
          <div key={g} className="relative flex flex-col items-center" style={{ transform: `translateX(${x}px)` }}>
            {i > 0 && <div style={{ width: 4, height: 34, background: done || here ? GOLD : 'rgba(212,168,67,0.25)', borderRadius: 2 }} />}
            <div data-grade={g} data-here={here || undefined} className="flex items-center gap-3 px-3 py-2"
              style={{ ...panel, borderColor: here ? GOLD : 'rgba(212,168,67,0.3)', opacity: g > MY_GRADE + 1 ? 0.6 : 1,
                boxShadow: here ? `0 0 18px ${GOLD}77` : undefined, width: 210 }}>
              <span className="flex items-center justify-center rounded-full text-lg font-extrabold shrink-0"
                style={{ width: 44, height: 44, background: done || here ? GOLD : 'rgba(255,255,255,0.08)',
                  color: done || here ? '#1a1206' : '#a99f8a', border: '2px solid rgba(251,238,196,0.6)' }}>{g}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold" style={{ color: '#f3ead6' }}>{MOCK_COPY.grade(g)}</span>
                <span className="block text-[11px]" style={{ color: here ? GOLD : '#a99f8a' }}>
                  {here ? MOCK_COPY.roadHere : MOCK_COPY.roadReward}
                </span>
              </span>
              <CardBack2 w={26} h={34} radius={4} />
            </div>
          </div>
        )
      })}
    </section>
  )
}

export default async function MagiHomeMock({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams
  const road = view === 'road'
  return (
    <main data-testid="home-mock" data-view={road ? 'road' : 'home'} className="mx-auto w-full max-w-[430px] min-h-screen px-3 pt-3 pb-28 overflow-x-hidden">
      <TopBar />
      <div className="mt-3">{road ? <Road /> : <Home />}</div>
      {road && <script dangerouslySetInnerHTML={{ __html: 'window.scrollTo(0, document.body.scrollHeight)' }} />}
      <TabBar active={road ? 'Road' : 'Play'} />
    </main>
  )
}
