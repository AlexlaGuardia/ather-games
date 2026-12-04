// M76 s1: THE GRIMOIRE (the TABLET Greg hands over in Beat 1; it rests on its PEDESTAL in the garden). Canon:
// game/ather-story.md §5 + CANON_GAPS 2026-11-22 [RULED-AFK]: 10 entries ("pages"), numbered in DISCOVERY order so every
// keeper's book differs; a page has two stages, SEEN (image, type, physical description) then BONDED (the full entry +
// a ribbon by the name). M203 (Alex 11-26, reverses 11-14 'no evolution pages'; canon amend [OPEN]): each second form a
// keeper's spirit takes gets its OWN page (Page.form), seen like a base page, numbered in the same discovery order; one
// page per form however many keepers take it. RULED 142d15d (Magii + Alex 11-26, M203 s2): form pages COUNT toward the
// 10 / 15 / 25 seen tiers like base pages, each page = one (seenCount); seenSet / baseCount stay base-only (the Anemonyx
// visits key off species). The tiers gate the plot (plot.ts › RING_PAGES, M71).
// Here: the spirit you BLOOM takes the next page as SEEN. What makes a page BONDED is a later row (canon: the spirit
// "decides, all on its own, whether you are someone worth staying for"), so `bond` exists but nothing calls it yet.
//
// ★ PURE but for the guarded localStorage load/save (as plot.ts).
import { gardenKey } from '@/lib/keeper-local'
import type { AwakenedBranch, Species } from '../../spirits/spirit'
import type { Pot, Pots } from './spirit-seeds'
import { isSeed, speciesOf } from './seed-items'
import type { FormElement } from '../../spirits/second-form-gate'
import { parseMoves, parseFav } from './spirit-bond-move'   // M238
import { parseLessons } from './clash-lessons'   // M233 v2c

export type Stage = 'seen' | 'bonded'
/** form = a second-form page (M203): the species' form in that element. No form = the base page. */
export interface Page { species: Species; stage: Stage; at: number; form?: FormElement; /** M203 s3: an AWAKENED page (rides a form) */ aw?: AwakenedBranch }
/** The book + the garden's spirit state that lives with it: the planters' pots and the Anemonyx visits already met. */
export interface Book { v: 1; pages: Page[]; pots: Pots; met: number[]; /** the absolute game day this book began (the Anemonyx counts her visits from it) */ since?: number; /** M124: each spirit bed's featured spirit (bed piece id -> spirit pots key) */ featured?: Record<string, string> }
export const freshBook = (): Book => ({ v: 1, pages: [], pots: {}, met: [] })

/** A species seen for the first time takes the next page; seeing it again changes nothing. */
export function see(b: Book, species: Species, now: number): Book {
  if (b.pages.some(p => p.species === species && !p.form)) return b
  return { ...b, pages: [...b.pages, { species, stage: 'seen', at: now }] }
}
export function bond(b: Book, species: Species): Book {
  if (!b.pages.some(p => p.species === species && !p.form && p.stage === 'seen')) return b
  return { ...b, pages: b.pages.map(p => (p.species === species && !p.form ? { ...p, stage: 'bonded' } : p)) }
}
// M203 s3 (Alex 12-04: awakened forms get pages too; the seat lean pending Alex's word): a FORM page (second or awakened) is
// SEEN when you met it (another keeper's spirit walking with her), BONDED when your own spirit becomes it. Bonded keeps the
// page's number (a page met first, then taken, is the same page); a page taken first is Bonded the moment it is written.
const samePage = (p: Page, species: Species, form: FormElement, aw?: AwakenedBranch) => p.species === species && p.form === form && p.aw === aw
/** M203: a form seen for the first time takes the next page; a second keeper of the same form changes nothing. `aw` = its awakened page. */
export function seeForm(b: Book, species: Species, form: FormElement, now: number, aw?: AwakenedBranch): Book {
  if (b.pages.some(p => samePage(p, species, form, aw))) return b
  return { ...b, pages: [...b.pages, { species, stage: 'seen', at: now, form, ...(aw ? { aw } : {}) }] }
}
/** M203 s3: your own spirit became this form: its page Bonded (written Bonded, or a Seen page turned, number kept). */
export function bondForm(b: Book, species: Species, form: FormElement, now: number, aw?: AwakenedBranch): Book {
  const i = b.pages.findIndex(p => samePage(p, species, form, aw))
  if (i < 0) return { ...b, pages: [...b.pages, { species, stage: 'bonded', at: now, form, ...(aw ? { aw } : {}) }] }
  if (b.pages[i].stage === 'bonded') return b
  return { ...b, pages: b.pages.map((p, j) => (j === i ? { ...p, stage: 'bonded' } : p)) }
}
/** M203: every bloomed spirit that has taken her form gets its form page, Bonded (s3), and her awakened page once she
 *  awakens (the hook every book write runs through, so an evolve by any path, and a spirit evolved before M203, both
 *  land). Same book back when nothing is owed. */
export function syncForms(b: Book, now: number): Book {
  let next = b
  for (const p of Object.values(b.pots)) if (p.bloomed && p.element) {
    next = bondForm(next, speciesOf(p.seed), p.element, now)
    if (p.awakened) next = bondForm(next, speciesOf(p.seed), p.element, now, p.awakened)
  }
  return next
}
/** M203 s3: what walks with another keeper (her shared trio, spirit-share.ts): each form you meet takes a Seen page (her
 *  base species is left alone: base pages stay as they were). Same book back when nothing is new. */
export function meetForms(b: Book, met: readonly { sp: Species; el?: string; aw?: AwakenedBranch }[], now: number): Book {
  let next = b
  for (const e of met) if (e.el && FORM_ELS.includes(e.el)) {
    next = seeForm(next, e.sp, e.el as FormElement, now)
    if (e.aw) next = seeForm(next, e.sp, e.el as FormElement, now, e.aw)
  }
  return next
}
const FORM_ELS: readonly string[] = ['mana', 'storm', 'earth', 'water']
/** Seen pages = every filled page, base AND form, each one page (a bonded page was seen first). What the plot tiers count
 *  (M203 s2, RULED 142d15d: form pages count like base pages). */
export const seenCount = (b: Book) => b.pages.length
/** The filled BASE pages (one per species). */
export const baseCount = (b: Book) => b.pages.filter(p => !p.form).length
export const seenSet = (b: Book) => new Set(b.pages.filter(p => !p.form).map(p => p.species))
/** M203: the form pages filled. */
export const formCount = (b: Book) => b.pages.filter(p => p.form).length
/** M203 s3: of those, the awakened pages. */
export const awakenedCount = (b: Book) => b.pages.filter(p => p.form && p.aw).length

const KEY = 'ather.grimoire.v1'
export function parseBook(v: unknown): Book {
  const o = v as Partial<Book> | null
  if (!o || typeof o !== 'object') return freshBook()
  const FORMS = ['mana', 'storm', 'earth', 'water'], AWS = ['champion', 'virtuoso', 'ace', 'enigma']
  const pages = Array.isArray(o.pages) ? o.pages.filter((p): p is Page => !!p && typeof p.species === 'string' && (p.stage === 'seen' || p.stage === 'bonded'))
    // M203: a bad form is dropped (the page is kept as nothing it was not); a good one rides
    .filter(p => p.form === undefined || FORMS.includes(p.form))
    // M203 s3: an awakened page needs its form and a real branch; a bad one is dropped whole (never read as its form's page)
    .filter(p => p.aw === undefined || (p.form !== undefined && AWS.includes(p.aw)))
    // M203 s2: every page counts toward the tiers, so a page saved twice (same species + form + branch) is kept once, the first
    .filter((p, i, all) => all.findIndex(q => q.species === p.species && q.form === p.form && q.aw === p.aw) === i) : []
  const pots: Record<string, Pots[string]> = {}
  for (const [id, p] of Object.entries(o.pots ?? {})) if (p && isSeed(p.seed) && typeof p.at === 'number') {
    // M106: v 2 = the day rule, with the game days it was tended on; no v = an M76 pot (keeps its 16-min promise)
    const day = p.v === 2 ? { v: 2 as const, tends: Array.isArray(p.tends) ? p.tends.filter((d: unknown): d is number => typeof d === 'number' && Number.isInteger(d)) : [] } : {}
    // M204: her second form (element) and her meal bar ride the pot (a bad value is dropped, never guessed; the bar caps at 10)
    const EL = ['mana', 'storm', 'earth', 'water']
    const el = p.bloomed && EL.includes(p.element as string) ? { element: p.element } : {}
    const ml = p.bloomed && Array.isArray(p.meals) ? p.meals.filter((m: unknown): m is NonNullable<Pot['element']> => EL.includes(m as string)).slice(0, 10) : []
    const meals = ml.length ? { meals: ml } : {}
    // M234 s2: her bond from dishes + today's tally (spirit-dishes.ts); whole numbers only, a junk value drops
    const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : undefined)
    const bd = p.bloomed && int(p.bond) ? { bond: int(p.bond), ...(int(p.bondDay) !== undefined && int(p.bondToday) !== undefined ? { bondDay: int(p.bondDay), bondToday: int(p.bondToday) } : {}) } : {}
    // M238: her known moves + favourite (spirit-bond-move.ts); a junk value drops
    const mv = p.bloomed ? parseMoves(p.moves) : undefined, fv = p.bloomed ? parseFav(p.fav) : undefined
    // M233 v2c: her Clash lessons (clash-lessons.ts); unknown / repeated ids drop
    const ls = p.bloomed ? parseLessons(p.lessons) : undefined
    const bm = { ...(mv ? { moves: mv } : {}), ...(fv ? { fav: fv } : {}), ...(ls ? { lessons: ls } : {}) }
    // M244 RULE s1: her lifetime meals eaten (the 99-meals feat; it was dropped here on every load) + her awakened branch
    // (only on a second form: no element = no awakening)
    const me = p.bloomed && int(p.mealsEaten) ? { mealsEaten: int(p.mealsEaten) } : {}
    const aw = p.bloomed && el.element && ['champion', 'virtuoso', 'ace', 'enigma'].includes(p.awakened as string) ? { awakened: p.awakened } : {}
    pots[id] = p.bloomed ? { seed: p.seed, at: p.at, ...day, bloomed: true, ...el, ...meals, ...bd, ...bm, ...me, ...aw } : { seed: p.seed, at: p.at, ...day }
  }
  const met = Array.isArray(o.met) ? o.met.filter((k): k is number => Number.isInteger(k)) : []
  const since = Number.isInteger(o.since) ? o.since : undefined
  // M124: the featured spirit per bed (a stale or foreign entry is harmless: featuredAt falls back to the first bloomed)
  const featured: Record<string, string> = {}
  if (o.featured && typeof o.featured === 'object') for (const [bed, k] of Object.entries(o.featured)) if (typeof k === 'string') featured[bed] = k
  const b: Book = since === undefined ? { v: 1, pages, pots, met } : { v: 1, pages, pots, met, since }
  return Object.keys(featured).length ? { ...b, featured } : b
}
export function loadBook(): Book {
  try { return parseBook(JSON.parse(localStorage.getItem(gardenKey(KEY)) ?? 'null')) } catch { return freshBook() }
}
export function saveBook(b: Book): void {
  try { localStorage.setItem(gardenKey(KEY), JSON.stringify(b)) } catch { /* private window */ }
}
