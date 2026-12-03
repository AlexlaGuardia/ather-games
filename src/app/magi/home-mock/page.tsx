// BETA M371 s1 (sprites, 2026-12-02) + s1b (world, 2026-12-02): a LAYOUT CONCEPT MOCK of the Magi phone home screen, for
// Alex to judge. Not linked from anywhere. Static data, no backend, no queue, no game logic: every button is inert except
// the mock views (?view=road = the Travelers Path track, ?view=taverns = the tavern list).
// s1b = the shape Magii ruled with Alex 12-02 (athernyx 1c1f77a / 761a21d / b3c8342, CANON_GAPS last blocks):
//   rank word = STAKES (never the old word); main mode = sit down at the Kindled Mug vs the four regulars, fixed purse
//   100 Marks; every game feeds the player LEVEL + the season PASS; TRAVELERS PATH (ranked, replaces 'Magi Road') opens
//   at Level 5: 160 milestones per season, a badge every 20th; higher levels unlock taverns (favourites dropdown); the game
//   remembers the last mode (the mode chip).
// Canon used word for word: the Kindled Mug, the regulars (MUG_REGULARS, rune-hold.md), Travelers Path, the eight badge
// names (BADGES; the check reads CANON_GAPS for them), Marks. OPEN canon shown as visible placeholders: stakes band names
// ('{stakes}'), milestone names ('Milestone N'), tavern names/count ('Locked tavern'). Every other word is an @lark
// PLACEHOLDER (MOCK_COPY). Numbers (level 3, pass tier, unlock levels, Marks per milestone) are ours, mock values.
// s1c (world, 12-02): MOCK_COPY = lark's batch 2026-12-02g MAIN picks, word for word; the check reads that file.
// SIGNED by Alex 12-03 (athernyx 6df610d): H1 `player` = 'Player' (the shipyard is the player's home; 'Keeper' only in the
// garden), H7 `season` = 'Season {n}'. home-mock-copy.test.ts pins both. Stakes/tavern names stay tokens; milestones stay numbered.
import Link from 'next/link'
import { CardFace2, CardBack2 } from '../../magii/card-face2'
import { ELEMENTS, type Card, type Element } from '../../magii/lib/data'
import { MUG_REGULARS } from '../../magii/lib/engine'

const GOLD = '#d4a843'
const MUG = 'The Kindled Mug'
const PATH = 'Travelers Path'
const PURSE = 100
const MOCK_COPY = {
  player: 'Player',
  marks: 'Marks',
  level: (n: number) => `Level ${n}`,
  levelShort: (n: number) => `Lv ${n}`,
  pass: 'Season Pass',
  passTier: (n: number) => `Tier ${n}`,
  season: (n: number) => `Season ${n}`,
  play: 'Play',
  playSub: `${MUG} · purse ${PURSE} Marks`,
  purse: `Fixed purse ${PURSE} Marks`,
  lastMode: 'Last played',
  modeChip: 'Mode',
  locked: 'Locked',
  unlocksAt: (n: number) => `Unlocks at Level ${n}`,
  deck: 'Your deck',
  deckEdit: 'Edit',
  packets: 'Packets',
  packetOpen: 'Open',
  packetEmpty: 'Empty',
  stakes: '{stakes}', // band names + count OPEN canon: the token itself (12-02g H20/X3)
  milestone: (n: number) => `Milestone ${n}`,
  badge: 'Badge',
  leaderboard: 'Season leaderboard',
  you: 'You',
  favourite: 'Favourite',
  tavernLocked: 'Locked tavern',
  tabs: ['Packets', 'Deck', 'Play', 'Path', 'Taverns'] as const,
  noScore: 'No score yet',
}
/** Travelers Path badges, every 20th milestone, lowest to highest: canon CANON_GAPS (RULED 2026-12-02), word for word. */
const BADGES = ['Consolation Pastry', 'Bronze', 'Silver', 'Aqual', 'Dinloid', 'Fuli', 'Rhyloid', 'Magi Master'] as const
const MILESTONES = 160
const PATH_LEVEL = 5
const MY_LEVEL = 3
const MY_LEVEL_PCT = 62
const MY_TIER = 7
const MY_TIER_PCT = 40
const MY_MARKS = 1240
// Taverns past the Mug: count and names are OPEN canon; the unlock levels are ours (mock).
const LOCKED_TAVERN_LEVELS = [8, 12, 16, 20]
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
const dim = '#a99f8a', cream = '#f3ead6', ink = '#1a1206'

function Bar({ pct, w }: { pct: number; w?: number }) {
  return (
    <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.12)', maxWidth: w }}>
      <div style={{ width: `${pct}%`, height: '100%', background: GOLD }} />
    </div>
  )
}

function Lock({ size = 14, color = dim }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke={color} strokeWidth="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke={color} strokeWidth="2" />
    </svg>
  )
}

function Packet({ state, label }: { state: 'ready' | 'timer' | 'empty'; label: string }) {
  return (
    <div data-testid={`packet-${state}`} className="flex flex-col items-center gap-0.5" style={{ width: 70 }}>
      <div className="relative" style={{ width: 42, height: 50, opacity: state === 'empty' ? 0.35 : 1 }}>
        {state === 'empty' ? (
          <div style={{ width: 40, height: 50, borderRadius: 7, border: '1.5px dashed rgba(212,168,67,0.5)' }} />
        ) : (<>
          <div className="absolute" style={{ left: 5, top: -3, transform: 'rotate(6deg)' }}><CardBack2 w={34} h={46} /></div>
          <div className="absolute" style={{ left: 2, top: 2 }}><CardBack2 w={34} h={46} /></div>
          <div className="absolute" style={{ left: 0, right: 6, top: 20, height: 7, background: GOLD, borderRadius: 2,
            boxShadow: state === 'ready' ? `0 0 10px ${GOLD}` : undefined }} />
        </>)}
      </div>
      <span className="text-[11px] font-semibold" style={{ color: state === 'ready' ? GOLD : '#c9bfa8' }}>{label}</span>
    </div>
  )
}

function TopBar() {
  return (
    <header data-testid="top-bar" className="flex items-center gap-2 px-3 py-2" style={panel}>
      <CardBack2 w={34} h={44} radius={6} />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-bold truncate" style={{ color: cream }}>{MOCK_COPY.player}</div>
        <div className="flex items-center gap-1.5">
          <span data-testid="level-chip" className="text-[11px] font-bold px-1.5 rounded" style={{ background: GOLD, color: ink }}>
            {MOCK_COPY.level(MY_LEVEL)}
          </span>
          <Bar pct={MY_LEVEL_PCT} w={90} />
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

/** The season pass, fed by every game (Mug and Travelers Path alike). */
function PassStrip() {
  return (
    <section data-testid="pass" className="flex items-center gap-2 px-3 py-2" style={panel}>
      <div className="shrink-0">
        <div className="text-[10px] tracking-[0.15em] uppercase" style={{ color: dim }}>{MOCK_COPY.season(1)}</div>
        <div className="text-xs font-bold" style={{ color: cream }}>{MOCK_COPY.pass}</div>
      </div>
      <span className="text-[11px] font-bold px-1.5 rounded shrink-0" style={{ border: `1px solid ${GOLD}`, color: GOLD }}>
        {MOCK_COPY.passTier(MY_TIER)}
      </span>
      <Bar pct={MY_TIER_PCT} />
      <img src="/coins/coin-mark.png" alt="" width={16} height={16} />
    </section>
  )
}

/** Hero: the Kindled Mug table, the four regulars in their chairs, the fixed purse. */
function MugHero() {
  const seats: React.CSSProperties[] = [
    { left: 6, top: 52 }, { left: '50%', top: 0, transform: 'translateX(-50%)' }, { right: 6, top: 52 }, { left: '50%', bottom: 0, transform: 'translateX(-50%)' },
  ]
  return (
    <section data-testid="hero" className="relative px-3 pt-3 pb-2 overflow-hidden" style={panel}>
      <div className="text-center text-lg font-extrabold" style={{ color: GOLD, textShadow: `0 0 14px ${GOLD}55` }}>{MUG}</div>
      <div className="relative mx-auto mt-1" style={{ width: 300, height: 150 }}>
        <div className="absolute rounded-[50%]" style={{ left: 60, right: 60, top: 26, bottom: 26,
          background: 'radial-gradient(ellipse at 50% 40%, #4a3418, #2a1c0c 70%)', border: '2px solid rgba(212,168,67,0.45)' }} />
        {DECK.slice(0, 3).map((c, i) => (
          <div key={c.id} className="absolute" style={{ left: 128 + (i - 1) * 26, top: 40 + (i === 1 ? 0 : 6),
            transform: `rotate(${(i - 1) * 12}deg)`, transformOrigin: '50% 100%', zIndex: i === 1 ? 2 : 1 }}>
            <CardFace2 card={c} size="sm" coins={false} />
          </div>
        ))}
        {MUG_REGULARS.map((name, i) => (
          <span key={name} data-regular={name} className="absolute text-[11px] font-bold px-2 py-0.5 rounded-full z-10"
            style={{ ...seats[i], background: 'rgba(8,6,14,0.85)', border: '1px solid rgba(212,168,67,0.5)', color: cream }}>{name}</span>
        ))}
      </div>
      <div data-testid="purse" className="flex items-center justify-center gap-1 text-xs font-semibold mt-1" style={{ color: GOLD }}>
        <img src="/coins/coin-mark.png" alt="" width={14} height={14} />{MOCK_COPY.purse}
      </div>
    </section>
  )
}

/** The two modes: the Mug (open, the last one played = the default) and Travelers Path (locked until Level 5). */
function Modes() {
  return (
    <section data-testid="modes" className="grid grid-cols-2 gap-2">
      <div data-testid="mode-chip" data-mode="mug" className="px-2.5 py-1.5" style={{ ...panel, borderColor: GOLD, boxShadow: `0 0 12px ${GOLD}44` }}>
        <div className="flex items-center justify-between">
          <span className="text-[10px] tracking-[0.12em] uppercase" style={{ color: dim }}>{MOCK_COPY.modeChip}</span>
          <span className="text-[10px] font-bold px-1 rounded" style={{ background: GOLD, color: ink }}>{MOCK_COPY.lastMode}</span>
        </div>
        <div className="text-[13px] font-bold truncate" style={{ color: cream }}>{MUG}</div>
      </div>
      <Link href="/magi/home-mock?view=road" data-testid="path-locked" data-locked="true" className="block px-2.5 py-1.5" style={{ ...panel, opacity: 0.85 }}>
        <div className="flex items-center justify-between">
          <span className="text-[10px] tracking-[0.12em] uppercase" style={{ color: dim }}>{MOCK_COPY.locked}</span>
          <Lock />
        </div>
        <div className="text-[13px] font-bold" style={{ color: cream }}>{PATH}</div>
        <div className="text-[10px]" style={{ color: GOLD }}>{MOCK_COPY.unlocksAt(PATH_LEVEL)} · {MOCK_COPY.levelShort(MY_LEVEL)}/{PATH_LEVEL}</div>
      </Link>
    </section>
  )
}

function TabBar({ active }: { active: 'Play' | 'Path' | 'Taverns' }) {
  return (
    <nav data-testid="tab-bar" className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] flex items-end justify-around px-1 pt-1 pb-3"
      style={{ background: 'linear-gradient(180deg, rgba(14,12,24,0.92), rgba(8,6,14,0.98))', borderTop: '1px solid rgba(212,168,67,0.4)' }}>
      {MOCK_COPY.tabs.map(t => {
        const on = t === active
        const big = t === 'Play'
        const href = t === 'Play' ? '/magi/home-mock' : t === 'Path' ? '/magi/home-mock?view=road' : t === 'Taverns' ? '/magi/home-mock?view=taverns' : null
        const body = (
          <span className="relative flex flex-col items-center gap-0.5" style={{ width: 70 }}>
            <span className="flex items-center justify-center rounded-xl"
              style={{ width: big ? 54 : 38, height: big ? 54 : 38, marginTop: big ? -18 : 0,
                background: on ? `radial-gradient(circle at 50% 35%, #f0cf7a, ${GOLD} 60%, #8a6a22)` : 'rgba(255,255,255,0.06)',
                border: `1px solid ${on ? '#f6e3a8' : 'rgba(212,168,67,0.3)'}`, boxShadow: on ? `0 0 14px ${GOLD}88` : undefined }}>
              <TabGlyph name={t} on={on} />
            </span>
            {t === 'Path' && MY_LEVEL < PATH_LEVEL && (
              <span data-tab-lock className="absolute rounded-full flex items-center justify-center" style={{ top: -4, right: 10, width: 18, height: 18, background: '#0e0c18', border: '1px solid rgba(212,168,67,0.5)' }}>
                <Lock size={11} color={GOLD} />
              </span>
            )}
            <span className="text-[11px] font-semibold" style={{ color: on ? GOLD : dim }}>{t}</span>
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
  const c = on ? ink : GOLD
  const p = { fill: 'none', stroke: c, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      {name === 'Packets' && <><rect x="5" y="4" width="14" height="16" rx="2" {...p} /><path d="M5 11h14" {...p} /></>}
      {name === 'Deck' && <><rect x="4" y="6" width="10" height="14" rx="1.5" {...p} /><path d="M9 4h9.5a1.5 1.5 0 0 1 1.5 1.5V17" {...p} /></>}
      {name === 'Play' && <path d="M8 5l11 7-11 7z" {...p} fill={c} />}
      {name === 'Path' && <path d="M12 21c-5-3 5-6 0-9s5-6 0-9" {...p} />}
      {name === 'Taverns' && <><path d="M4 11l8-6 8 6" {...p} /><path d="M6 10v10h12V10M10 20v-5h4v5" {...p} /></>}
    </svg>
  )
}

function Home() {
  return (
    <div className="flex flex-col gap-2">
      <PassStrip />
      <MugHero />
      <Modes />
      {/* the big central button: sits you down in the remembered mode (the Mug, fixed purse) */}
      <button type="button" data-testid="play" aria-disabled
        className="mx-auto flex flex-col items-center justify-center rounded-2xl active:scale-95 transition-transform"
        style={{ width: 250, height: 70, background: `linear-gradient(180deg, #f3d98c, ${GOLD} 45%, #9c7424)`,
          border: '2px solid #fbeec4', boxShadow: `0 6px 0 #6b4f16, 0 10px 24px rgba(0,0,0,0.5), 0 0 24px ${GOLD}55` }}>
        <span className="text-2xl font-extrabold tracking-wide" style={{ color: ink }}>{MOCK_COPY.play}</span>
        <span className="text-[11px] font-semibold" style={{ color: '#3b2a0b' }}>{MOCK_COPY.playSub}</span>
      </button>

      <section data-testid="deck-strip" className="px-3 pt-1.5 pb-2 mt-1.5" style={panel}>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-bold" style={{ color: cream }}>{MOCK_COPY.deck}</span>
          <button type="button" aria-disabled className="text-[11px] font-semibold px-2 rounded" style={{ color: GOLD, border: '1px solid rgba(212,168,67,0.4)' }}>
            {MOCK_COPY.deckEdit}
          </button>
        </div>
        <div className="flex justify-between">
          {DECK.map(c => <CardFace2 key={c.id} card={c} size="sm" coins={false} />)}
        </div>
      </section>

      <section data-testid="packet-slots" className="px-3 pt-1.5 pb-1.5" style={panel}>
        <div className="text-xs font-bold mb-1" style={{ color: cream }}>{MOCK_COPY.packets}</div>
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

/** Travelers Path: 160 milestones a season, a badge every 20th. Top of the column = milestone 160; the page opens at the
 *  bottom (milestone 1 + the leaderboard), so you scroll UP the Path. Locked banner while the player is under Level 5. */
function TravelersPath() {
  const segs = Array.from({ length: BADGES.length }, (_, i) => BADGES.length - 1 - i) // 7..0, top-down
  const done = 0 // a Level 3 player has not opened the Path: nothing reached
  return (
    <section data-testid="path" className="flex flex-col gap-2">
      <div className="text-center">
        <div className="text-lg font-extrabold" style={{ color: GOLD }}>{PATH}</div>
        <div className="text-[11px]" style={{ color: dim }}>{MOCK_COPY.season(1)} · {MILESTONES} milestones</div>
      </div>
      {segs.map(s => {
        const top = (s + 1) * 20
        const pips = Array.from({ length: 19 }, (_, k) => top - 1 - k) // 19 Marks milestones under the badge, top-down
        return (
          <div key={s} data-seg={s} className="flex flex-col items-center gap-1">
            <div data-badge={BADGES[s]} data-milestone={top} className="flex items-center gap-3 px-3 py-2"
              style={{ ...panel, width: 260, borderColor: s === BADGES.length - 1 ? GOLD : 'rgba(212,168,67,0.35)', opacity: 0.9 }}>
              <span className="flex items-center justify-center rounded-full text-[11px] font-extrabold shrink-0"
                style={{ width: 42, height: 42, background: 'rgba(255,255,255,0.08)', color: GOLD, border: '2px solid rgba(251,238,196,0.5)' }}>{top}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold" style={{ color: cream }}>{BADGES[s]}</span>
                <span className="block text-[11px]" style={{ color: dim }}>{MOCK_COPY.badge} · {MOCK_COPY.milestone(top)}</span>
              </span>
              <Lock />
            </div>
            <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(10, 18px)' }}>
              {pips.map(m => (
                <span key={m} data-milestone={m} title={MOCK_COPY.milestone(m)} className="rounded-full"
                  style={{ width: 18, height: 18, background: m <= done ? GOLD : 'rgba(255,255,255,0.08)', border: '1px solid rgba(212,168,67,0.35)' }} />
              ))}
            </div>
          </div>
        )
      })}
      {MY_LEVEL < PATH_LEVEL && (
        <div data-testid="path-lock-banner" className="flex items-center justify-center gap-2 px-3 py-2" style={{ ...panel, borderColor: GOLD }}>
          <Lock color={GOLD} />
          <span className="text-sm font-bold" style={{ color: cream }}>{MOCK_COPY.unlocksAt(PATH_LEVEL)}</span>
          <span className="text-[11px]" style={{ color: GOLD }}>{MOCK_COPY.levelShort(MY_LEVEL)}/{PATH_LEVEL}</span>
        </div>
      )}
      <div data-testid="stakes-chip" className="text-center text-[11px]" style={{ color: dim }}>
        {MOCK_COPY.stakes} · {MOCK_COPY.stakes} · {MOCK_COPY.stakes} …
      </div>
      <section data-testid="leaderboard" className="px-3 py-2" style={panel}>
        <div className="text-xs font-bold mb-1" style={{ color: cream }}>{MOCK_COPY.leaderboard} · {MOCK_COPY.season(1)}</div>
        {[1, 2, 3, 4, 5].map(r => (
          <div key={r} data-rank={r} className="flex items-center gap-2 text-[12px] py-0.5" style={{ color: dim, borderTop: r > 1 ? '1px solid rgba(255,255,255,0.06)' : undefined }}>
            <span className="w-6 font-bold tabular-nums" style={{ color: GOLD }}>#{r}</span>
            <span className="flex-1">{MOCK_COPY.noScore}</span><span className="tabular-nums" />
          </div>
        ))}
        <div data-rank="you" className="flex items-center gap-2 text-[12px] py-0.5 mt-1 rounded px-1" style={{ color: cream, background: 'rgba(212,168,67,0.12)' }}>
          <span className="w-6 font-bold" /><span className="flex-1">{MOCK_COPY.you}</span><span>{MOCK_COPY.locked}</span>
        </div>
      </section>
    </section>
  )
}

/** Taverns: the Mug open (and the favourite), more unlocked by level. Names/count past the Mug are open canon. */
function Taverns() {
  return (
    <section data-testid="taverns" className="flex flex-col gap-2">
      <details data-testid="favourites" className="px-3 py-2" style={panel}>
        <summary className="flex items-center justify-between cursor-pointer list-none">
          <span className="text-[11px] tracking-[0.12em] uppercase" style={{ color: dim }}>{MOCK_COPY.favourite}</span>
          <span className="text-sm font-bold" style={{ color: cream }}>{MUG} ▾</span>
        </summary>
        <div className="mt-2 flex flex-col gap-1 text-sm">
          <span style={{ color: GOLD }}><span aria-label={MOCK_COPY.favourite} role="img">★</span> {MUG}</span>
          {LOCKED_TAVERN_LEVELS.map(l => <span key={l} style={{ color: dim }}>{MOCK_COPY.tavernLocked}</span>)}
        </div>
      </details>
      <div data-tavern="mug" data-locked="false" className="flex items-center gap-3 px-3 py-3" style={{ ...panel, borderColor: GOLD }}>
        <CardBack2 w={36} h={48} radius={6} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold" style={{ color: cream }}>{MUG}</span>
          <span className="block text-[11px]" style={{ color: GOLD }}>{MOCK_COPY.purse}</span>
        </span>
        <span className="text-lg" style={{ color: GOLD }} aria-label={MOCK_COPY.favourite} role="img">★</span>
      </div>
      {LOCKED_TAVERN_LEVELS.map(l => (
        <div key={l} data-tavern={`locked-${l}`} data-locked="true" className="flex items-center gap-3 px-3 py-3" style={{ ...panel, opacity: 0.6 }}>
          <div className="flex items-center justify-center rounded-md" style={{ width: 36, height: 48, border: '1.5px dashed rgba(212,168,67,0.5)' }}><Lock /></div>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-bold" style={{ color: cream }}>{MOCK_COPY.tavernLocked}</span>
            <span className="block text-[11px]" style={{ color: dim }}>{MOCK_COPY.unlocksAt(l)}</span>
          </span>
        </div>
      ))}
    </section>
  )
}

export default async function MagiHomeMock({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams
  const v = view === 'road' ? 'road' : view === 'taverns' ? 'taverns' : 'home'
  return (
    <main data-testid="home-mock" data-view={v} className="mx-auto w-full max-w-[430px] min-h-screen px-3 pt-3 pb-28 overflow-x-hidden">
      <TopBar />
      <div className="mt-2">{v === 'road' ? <TravelersPath /> : v === 'taverns' ? <Taverns /> : <Home />}</div>
      {v === 'road' && <script dangerouslySetInnerHTML={{ __html: 'window.scrollTo(0, document.body.scrollHeight)' }} />}
      <TabBar active={v === 'road' ? 'Path' : v === 'taverns' ? 'Taverns' : 'Play'} />
    </main>
  )
}
