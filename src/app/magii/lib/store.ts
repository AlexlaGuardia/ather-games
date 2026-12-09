// ── MAGI STORE, the Marks half (BETA M491 s1, Alex 12-06). PURE: shared by the server (lib/accounts/magi-store.ts, which
// debits the one Marks purse) and the store panel, so the set shown IS the set the server sells.
//
//   · DAILY SINGLES: 10 cards a day, the SAME for everyone, rotating at midnight America/New_York. The set is a pure function
//     of the day key (seeded mulberry32 over the packet POOL), so no table holds it and every server/client agrees.
//     Each slot has a finish (plain / gleam / shimmer) and the finish sets the price. One of each slot per account per day.
//   · SLEEVES: card backs, bought once for Marks, one equipped; the equipped back is what your table draws.
//
// ★ PRICES PENDING (Alex 12-06, board M491 note): card prices stay as below until the economy is worked out; floor = a common single >= 1k Marks.
// ★ STORE_PRICES is the ONE config (placeholders, Alex to tune; sits on the buy-ins Free / 10 / 50 / 100):
//   a plain single 10 (a packet is 25 for 5 random, so choosing costs ~2x per card), gleam 50, shimmer 100; a sleeve 100.
//   The daily set's finish odds are a little kinder than a packet's so a gleam/shimmer shows up most days.
// No canon names: sleeve labels are plain colour words (placeholders for @lark).
// Run: npx tsx src/app/magii/lib/store.test.ts
import { POOL, type Finish } from './packets'
import { makeRng } from './rng'

export const STORE_PRICES = {
  single: { plain: 10, gleam: 50, shimmer: 100 } as Record<Finish, number>,
  sleeve: 100,
} as const

export const DAILY = {
  /** singles in the daily set */
  count: 10,
  /** per-slot finish odds in the daily set (plain is the rest) */
  odds: { gleam: 0.06, shimmer: 0.015 },  // Alex 12-09: halved (was 12% / 3%)
  /** the store's day turns over at midnight here */
  timeZone: 'America/New_York',
} as const

/** 'YYYY-MM-DD' in the store's time zone */
export function dayKey(now: number = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: DAILY.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now))
}
export const isDayKey = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

export interface Single { slot: number; id: string; finish: Finish; price: number }

/** the day's 10 singles: distinct pool cards, each with a finish and its price. Same day in = same set out, everywhere. */
export function dailySingles(day: string): Single[] {
  const rng = makeRng(`magi-store-${day}`)
  const idx = POOL.map((_, i) => i)
  const out: Single[] = []
  for (let slot = 0; slot < Math.min(DAILY.count, POOL.length); slot++) {
    const j = slot + Math.floor(rng() * (idx.length - slot))
    ;[idx[slot], idx[j]] = [idx[j], idx[slot]]
    const r = rng()
    const finish: Finish = r < DAILY.odds.shimmer ? 'shimmer' : r < DAILY.odds.shimmer + DAILY.odds.gleam ? 'gleam' : 'plain'
    out.push({ slot, id: POOL[idx[slot]].id, finish, price: STORE_PRICES.single[finish] })
  }
  return out
}

export interface Sleeve {
  id: string
  /** placeholder label (@lark) */
  label: string
  /** back colours: inner + outer of the radial, the border, the inner frame + the M */
  inner: string; outer: string; edge: string; ink: string
  price: number
}

/** 'classic' is the back everyone owns (the M359 back, unchanged). The rest are bought. */
export const DEFAULT_SLEEVE = 'classic'
export const SLEEVES: readonly Sleeve[] = [
  { id: 'classic', label: 'Classic', inner: '#1a1628', outer: '#0e0c18', edge: '#2a2540', ink: '#d4a843', price: 0 },
  { id: 'crimson', label: 'Crimson', inner: '#3a1218', outer: '#1a070b', edge: '#5a1e26', ink: '#f0c27a', price: STORE_PRICES.sleeve },
  { id: 'tide', label: 'Tide', inner: '#0f2c3a', outer: '#06141c', edge: '#1d4a5c', ink: '#9be7f0', price: STORE_PRICES.sleeve },
  { id: 'moss', label: 'Moss', inner: '#1b2e17', outer: '#0b150a', edge: '#33502b', ink: '#cfe39a', price: STORE_PRICES.sleeve },
  { id: 'ivory', label: 'Ivory', inner: '#ece3cf', outer: '#bfb293', edge: '#8f8166', ink: '#3a2e1c', price: STORE_PRICES.sleeve },
]
const SLEEVE_BY_ID = new Map(SLEEVES.map(s => [s.id, s]))
export const sleeveOf = (id: string | null | undefined): Sleeve => SLEEVE_BY_ID.get(id ?? '') ?? SLEEVE_BY_ID.get(DEFAULT_SLEEVE)!
export const isSleeve = (id: unknown): id is string => typeof id === 'string' && SLEEVE_BY_ID.has(id)

// ── M491 s4: the Shelf's card labels + words ───────────────────────────────────────────────────────────────────────────
// Magii RULED-AFK 12-09 (athernyx 66a7ae1, game/magii.md:6): a daily card is labelled by its RUNE name from the 20-rune
// matrix (game/runes.md › The Element & Rune Matrix), Title Case, never the species; spirits get no proper names. The
// sub-line is the element (+ the finish word). The build's deck spells one rune 'Metallurgy'; canon spells it Metalergy.
const CANON_RUNE: Record<string, string> = { Metallurgy: 'Metalergy' }
export const runeLabel = (rune: string): string => CANON_RUNE[rune] ?? rune
export function storeCardLabel(id: string): { title: string; element: string } | null {
  const c = POOL.find(p => p.id === id)
  return c ? { title: runeLabel(c.rune), element: c.element } : null
}

/** Shelf words. finishExplain = SIGNED canon text word for word (athernyx CANON/game/shimmer-lines-batch-2026-12-07a.md
 *  §4, Alex 12-07; store.test.ts reads the file). The rest are PLACEHOLDERS for @lark (M491 s4). */
export const SHELF_COPY = {
  finishExplain: 'Some cards come in Gleam. A rare few come in Shimmer.',
  /** placeholder. Mock A said 'Shiny base forms only turn up here', but packets roll Gleam/Shimmer too today
   *  (PACKET.odds 3%/0.5% vs DAILY.odds 6%/1.5%, Alex 12-09), so the shelf says only what is true. */
  shinyLine: 'Gleam and Shimmer cards turn up here more often than in packets.',
  /** placeholder: the packet row's what's-inside line, shown before the odds */
  packetInside: '{n} random cards from the whole set. Any of them can come in Gleam or Shimmer.',
} as const
