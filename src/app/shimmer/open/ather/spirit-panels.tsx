'use client'
// M76 s1: E at a SPIRIT PLANTER (plant a Mana Seed, watch it grow, see who bloomed) and E at the GRIMOIRE PEDESTAL (the
// pages, SEEN / BONDED, in discovery order). The book store lives here; spirit-seeds.ts + grimoire-book.ts hold the rules.
// A page's SEEN face = image, type, physical description (canon ather-story §5): the manifest's img + analog + quirk.
// Its BONDED face adds the full entry. No lore is authored here: every line about a spirit comes from
// public/grimoire/spirits.json (Raven/Magii's copy).
import React, { useEffect, useState, useSyncExternalStore } from 'react'
import { HearthFrame, HearthButton, Well, H } from '../../ui/hearth'
import { getInv, setInv, useInv } from '../shared/bag'
import type { Bank } from './garden-bank'
import { hudSay } from '../shared/hud-say'
import { SPECIES_NAMES, type Species } from '../../spirits/spirit'
import { SEED_NAME, seedIcon, speciesOf, plant, ripen, growth, settlePot, tend, canTend, tendedToday, bloomAt, growDay, gameDay, seedsOnPlot, takeSeed, BLOOM_DAYS, hasten, growingIn, spiritsAt, featuredAt, withFeatured, BED_RECORD_MAX, type SeedId } from './spirit-seeds'
import { GAME_DAY_MS } from './nodes'
import { loadBook, saveBook, see, seenCount, baseCount, formCount, syncForms, freshBook, type Book, type Page } from './grimoire-book'
import { secondFormName } from '../../spirits/evolution'
import { ELEMENT_LABEL } from './second-form-view'
import { awakenedName, potFormName } from './spirit-awaken'
import { SPIRIT_ART } from '../../voxel3d/spirit-art'
import { FORM_PAGE_UI, formPageArtKey, formSeenLine } from './grimoire-form-pages'
import { GRIMOIRE_SIZE } from './plot'
import { SpiritRoster } from './spirit-roster'
import { keeperSpiritIcon, speciesIcon, formPageIcon } from './spirit-icons'   // M564 s2: model-render icons (concept art = fallback); s3 form pages
import { BED_UI } from './planter-lines'
import { bedOrder, keepPicked, orbOffset, setLitBed, grimoireV2On } from './grimoire-beds'   // M542 s1
import { TEND_REFUSED, bloomedToast, TENDED, tendAgainIn } from './lines-30a'   // SIGNED batch 11-30a T2-T4

// ── the book store (one per keeper; ripens every pot whose time has come on every read) ───────────────────────────
let book: Book | null = null
const subs = new Set<() => void>()
const bump = () => subs.forEach(f => f())
function current(): Book {
  if (!book) {
    if (typeof window === 'undefined') book = freshBook()
    else { const b = loadBook(), s = syncForms(b, Date.now()); book = s; if (s !== b) saveBook(s) }   // M203: forms taken before M203
  }
  return book
}
/** The current book (loaded once). */
export const getBook = () => current()
export function setBook(b: Book) { book = syncForms(b, Date.now()); saveBook(book); bump() }   // M203: an evolve writes her form page
/** Bloom every due pot into its page. Returns the species that just bloomed (for a HUD line). */
export function ripenBook(now = Date.now()): Species[] {
  const b = current(), r = ripen(b.pots, now)
  if (!r.bloomed.length) return []
  let next: Book = { ...b, pots: r.pots }
  for (const x of r.bloomed) next = see(next, x.species, now)
  setBook(next)
  return r.bloomed.map(x => x.species)
}
export function useBook(): Book {
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, current, freshBook)
}
/** Pages the plot tiers count (plot.ts › RING_PAGES). */
export const bookPages = () => seenCount(current())
/** M106 fix: the planters' pots, for a pickup (piece-lift.ts › liftPiece) to carry a growing pot with its planter. */
export const getPots = () => current().pots
/** Save the pots a pickup returned (unchanged = no write). */
export function setPots(pots: Book['pots']) { const b = current(); if (pots !== b.pots) setBook({ ...b, pots }) }
/** A Spirit Planter was just set down: it takes the oldest pot carried in the bag (seed, planting time, tends intact).
 *  True = a carried seed went back into the ground here. */
export function settlePlanter(pieceId: string): boolean {
  const b = current(), next = settlePot(b.pots, pieceId)
  if (next === b.pots) return false
  setBook({ ...b, pots: next })
  return true
}
export const potOf = (pieceId: string) => growingIn(current().pots, pieceId) ?? current().pots[spiritsAt(current().pots, pieceId)[0] ?? '']   // M122

// ── the manifest (img, type, description, entry) ─────────────────────────────────────────────────────────────────
type Man = { name: string; analog: string; quirk: string; img: string; entry: string }
let man: Record<string, Man> | null = null
function useManifest() {
  const [m, setM] = useState(man)
  useEffect(() => {
    if (man) return
    fetch('/grimoire/spirits.json').then(r => r.json()).then(d => { man = Object.fromEntries((d.spirits as Man[]).map(s => [s.name, s])); setM(man) }).catch(() => {})
  }, [])
  return m
}
const nameOf = (s: Species) => SPECIES_NAMES[s]
/** M203: a page's name + picture: a form page shows the locked 2D form art (the form MODELS are being redone, owner-only).
 *  s3: an awakened page = her awakened name + its painted portrait (spirit-art.ts, the hashed URL). */
const pageName = (p: Page) => p.form && p.aw ? (awakenedName(p.species, { element: p.form }, p.aw) ?? secondFormName(p, p.form))
  : p.form ? secondFormName(p, p.form) : nameOf(p.species)
/** M203 s5 (Alex 12-04): a form page's picture is GREY (Seen only); a base page keeps its colour */
const GREY = 'grayscale(1)'
const pageImg = (p: Page, c: Man | null) => p.form ? (SPIRIT_ART[formPageArtKey(p.species, p.form, p.aw)] ?? `/spirits/grimoire/${p.species}-${p.form}.webp`) : c?.img ?? null
const lab: React.CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: H.inkSoft }

/** The garden bank's store, handed in by workshop.tsx (it owns it; importing it here would be a cycle). */
export type BankStore = { use: () => Bank; get: () => Bank; set: (b: Bank) => void }
/** Rough real time: "12 min", "2 h 5 min". */
const realIn = (ms: number) => { const m = Math.max(0, Math.ceil(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min` }

// owner dev control (Bloom now / +1 day): the /api/owner gate the Options Dev tab uses; a player never sees the buttons
let ownerP: Promise<boolean> | null = null
function useOwner() {
  const [o, setO] = useState(false)
  useEffect(() => { let alive = true; (ownerP ??= fetch('/api/owner', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => !!j?.owner).catch(() => false)).then(v => { if (alive) setO(v) }); return () => { alive = false } }, [])
  return o
}

/** E at a planter. M106: lists every Mana Seed on the plot (bag + the garden bank every chest opens onto); Tend replaces Turn. */
export function PlanterPanel({ pieceId, onClose, footer, bank }: { pieceId: string; onClose: () => void; footer: React.ReactNode; bank: BankStore }) {
  const b = useBook(), inv = useInv(), bk = bank.use(), m = useManifest(), owner = useOwner()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => { setNow(Date.now()); const s = ripenBook(); if (s.length) hudSay(bloomedToast(nameOf(s[0])), 'item', 4) }, 1000); ripenBook(); return () => clearInterval(t) }, [])
  // M122 (RULED 756fdbb): a bloomed planter is free for the next seed. `growing` = the seed in it now; `home` = the spirits
  // who bloomed here (they stay theirs: party, follow and the garden roam are untouched)
  const growing = growingIn(b.pots, pieceId), home = spiritsAt(b.pots, pieceId)
  // M124 s1 (RULED ce34508): the bed's record (cap BED_RECORD_MAX) + its ONE featured spirit (stays near, drawn)
  const feat = featuredAt(b.pots, b.featured, pieceId), full = home.length >= BED_RECORD_MAX
  const doFeature = (k: string) => { const c = current(), f = withFeatured(c.pots, c.featured, k); if (f) setBook({ ...c, featured: f }) }
  const seeds = seedsOnPlot(inv, bk)
  const doPlant = (id: SeedId) => {
    const next = plant(current().pots, pieceId, id, Date.now()), t = takeSeed(getInv(), bank.get(), id)
    if (!next || !t) return
    if (t.from === 'bag') setInv(t.inv); else bank.set(t.bank)
    setBook({ ...current(), pots: next }); hudSay('Planted. Give it time.', 'item', 3)
  }
  const doTend = () => {
    const t = Date.now(), next = tend(current().pots, pieceId, t)
    if (!next) { hudSay(TEND_REFUSED, 'info'); return }
    setBook({ ...current(), pots: next }); setNow(t)
    const s = ripenBook(t)
    hudSay(s.length ? bloomedToast(nameOf(s[0])) : TENDED, 'item', 3)
  }
  const doHasten = (ms: number | 'now') => {
    if (!owner) return
    const t = Date.now(), next = hasten(current().pots, pieceId, t, ms)
    if (!next) return
    setBook({ ...current(), pots: next }); setNow(t)
    const s = ripenBook(t)
    if (s.length) hudSay(bloomedToast(nameOf(s[0])), 'item', 3)
  }
  const due = growing ? bloomAt(growing) : 0
  // the bloom as a day of its growing (1-based from planting) and the real wait; the next tend opens with the next game day
  // untended = 'at the end of day 3'; tended d1 + d2 = 'at the start of day 3' (Alex's words); one tend = 'midway through day 3'
  const span = growing ? (due - growing.at) / GAME_DAY_MS : 0, whole = Math.floor(span)
  const when = span === whole ? (whole >= BLOOM_DAYS ? `at the end of day ${whole}` : `at the start of day ${whole + 1}`) : `midway through day ${whole + 1}`
  const nextTend = (gameDay(now) + 1) * GAME_DAY_MS - now
  return (
    <HearthFrame title={BED_UI.title} maxWidth={420} onClose={onClose} fixed dataPanel="planter">
      <div style={{ padding: '26px 16px 14px', display: 'grid', gap: 12 }}>
        {!growing && full && <div data-planter="full" style={{ fontSize: 13, color: H.inkSoft }}>{BED_UI.full}</div>}
        {!growing && !full && (seeds.length
          ? <><div style={lab}>Plant a seed</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {seeds.map(s => <button key={s.id} data-act="plant-seed" data-seed={s.id} data-bag={s.bag} data-bank={s.bank} onClick={() => doPlant(s.id)} title={SEED_NAME} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', position: 'relative' }}>
                  <Well size={52}><img src={seedIcon(s.id)} alt={SEED_NAME} width={36} height={36} /></Well>
                  <span style={{ position: 'absolute', right: 3, bottom: 1, fontSize: 11, fontWeight: 700, color: H.ink, fontVariantNumeric: 'tabular-nums' }}>{s.bag + s.bank}</span>
                </button>)}
              </div></>
          : <div data-planter="empty" style={{ fontSize: 13, color: H.inkSoft }}>Empty. A Mana Seed would grow here, if you had one.</div>)}
        {growing && (
          <div data-planter="growing" data-growth={growth(growing, now).toFixed(2)} data-day={growDay(growing, now)} data-bloom-at={due} data-tends={growing.tends?.length ?? 0}>
            {/* SIGNED batch 11-30a T4: the first three lines kept as built, the last one signed */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={lab}>Growing</span>
              <span style={{ fontSize: 12, color: H.inkSoft, fontVariantNumeric: 'tabular-nums' }}>Day {Math.min(growDay(growing, now), BLOOM_DAYS)} of {BLOOM_DAYS}</span>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: '#0002', overflow: 'hidden', marginTop: 6 }}><div style={{ width: `${growth(growing, now) * 100}%`, height: '100%', background: '#e8c25a' }} /></div>
            <div data-bloom-line style={{ fontSize: 12, color: H.inkSoft, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
              Blooms {growing.v === 2 ? `${when}, ` : ''}in about {realIn(due - now)}
            </div>
            {growing.v === 2 && tendedToday(growing, now) && <div data-tend-again style={{ fontSize: 12, color: H.inkSoft }}>{tendAgainIn(realIn(nextTend))}</div>}
          </div>
        )}
        {home.length > 0 && <div data-bed-record={home.length} style={{ ...lab, display: 'flex', justifyContent: 'space-between' }}><span>{BED_UI.record}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{home.length} / {BED_RECORD_MAX}</span></div>}
        {home.length > 0 && <div style={{ display: 'grid', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
          {home.map(k => { const sp = speciesOf(b.pots[k].seed), card = m ? m[nameOf(sp)] : null, on = k === feat, w = on ? 72 : 44
            // the words are signed (batch 11-24c A): asking one to stay is an ask, never a set
            return <div key={k} data-planter="bloomed" data-spirit={k} data-species={sp} data-featured={on ? '1' : '0'} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              {(src => <Well size={w}>{src ? <img src={src} alt="" width={w - 12} height={w - 12} style={{ objectFit: 'contain' }} /> : null}</Well>)(keeperSpiritIcon(sp, b.pots[k], owner, w - 12) ?? card?.img)}
              <div style={{ flex: 1 }}><div style={{ fontWeight: 700 }}>{nameOf(sp)}</div><div style={{ fontSize: 12.5, color: H.inkSoft }}>{on ? BED_UI.featured : BED_UI.roaming}</div></div>
              {!on && <span data-act="feature-spirit"><HearthButton small onClick={() => doFeature(k)}>{BED_UI.ask}</HearthButton></span>}
            </div> })}
        </div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', alignItems: 'center' }}>
          {growing && growing.v === 2 && (canTend(growing, now)
            ? <span data-act="tend-planter"><HearthButton small onClick={doTend}>Tend</HearthButton></span>
            : <span data-act="tend-planter" data-tended="1"><HearthButton small disabled onClick={doTend}>Tended today</HearthButton></span>)}
          {growing && owner && <>
            <span data-act="planter-day"><HearthButton small onClick={() => doHasten(GAME_DAY_MS)}>+1 day</HearthButton></span>
            <span data-act="planter-bloom-now"><HearthButton small onClick={() => doHasten('now')}>Bloom now (owner dev)</HearthButton></span>
          </>}
          {footer}
        </div>
      </div>
    </HearthFrame>
  )
}

/** E at the grimoire pedestal. M542 s1: behind ?grimoire=2 (or the owner) the panel is by BED (GrimoireByBed); else the book.
 *  `planters` = the spirit_planter pieces standing in the garden (workshop.tsx owns the works; importing it here is a cycle). */
export function GrimoirePanel({ onClose, footer, planters = [] }: { onClose: () => void; footer: React.ReactNode; planters?: readonly string[] }) {
  const owner = useOwner()
  return grimoireV2On(owner) ? <GrimoireByBed onClose={onClose} footer={footer} planters={planters} /> : <GrimoireBook onClose={onClose} footer={footer} />
}
/** The book face (M76): the pages in discovery order, then the empty ones; the roster under it. */
function GrimoireBook({ onClose, footer }: { onClose: () => void; footer: React.ReactNode }) {
  useEffect(() => { ripenBook() }, [])
  return (
    <HearthFrame title="Grimoire" maxWidth={460} onClose={onClose} fixed dataPanel="grimoire">
      <div style={{ padding: '26px 16px 14px', display: 'grid', gap: 12 }}>
        <BookPages />
        <SpiritRoster onClose={onClose} />{/* M109 s3: the roster face (every keeper since M123 s2) */}
        {footer}
      </div>
    </HearthFrame>
  )
}
/** The pages grid + the open page (the book face; M542 s1 also the tablet's interim centre until the field journal, s2). */
function BookPages() {
  const b = useBook(), m = useManifest(), owner = useOwner()
  // M203: the base capacity (10 / 15 / 25, from base pages) plus one page per form taken (the slots drawn; the TIERS count
  // every page, base and form: seenCount, M203 s2)
  const size = GRIMOIRE_SIZE(baseCount(b)) + formCount(b)
  const [open, setOpen] = useState<number | null>(null)
  const page = open !== null ? b.pages[open] : null, card = page && m ? m[nameOf(page.species)] : null
  return (
      <>
        <div data-grimoire-count={seenCount(b)} data-grimoire-base={baseCount(b)} data-grimoire-forms={formCount(b)} style={{ fontSize: 13, color: H.inkSoft, fontVariantNumeric: 'tabular-nums' }}>{b.pages.length} / {size} pages</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
          {Array.from({ length: size }, (_, i) => {
            const p = b.pages[i], c = p && m ? m[nameOf(p.species)] : null, img = p ? (p.form ? formPageIcon(p.species, p.form, p.aw, owner, 44) : speciesIcon(p.species, 44)) || pageImg(p, c) : null   // M564 s2: a base page = her model icon; s3 (Alex 12-12): a form page = its form's model icon, drawn grey (2D form art = fallback)
            return <button key={i} data-page={i + 1} data-species={p?.species ?? ''} data-form={p?.form ?? ''} data-aw={p?.aw ?? ''} data-stage={p?.stage ?? 'empty'} disabled={!p} onClick={() => setOpen(i)}
              style={{ background: 'none', border: 0, padding: 0, cursor: p ? 'pointer' : 'default', opacity: p ? 1 : 0.4, position: 'relative' }}>
              <Well size={56}>{img ? <img src={img} alt="" width={44} height={44} data-grey={p?.form ? '1' : undefined} style={{ objectFit: 'contain', filter: p?.form ? GREY : undefined }} /> : <span style={{ fontSize: 11, color: H.inkSoft }}>{i + 1}</span>}</Well>
              {p?.stage === 'bonded' && <span style={{ position: 'absolute', top: 2, right: 4, width: 6, height: 14, background: '#c0392b', borderRadius: 1 }} />}
            </button>
          })}
        </div>
        {page && (
          <div data-page-open={open! + 1} style={{ display: 'grid', gap: 6, borderTop: `1px solid ${H.inkSoft}33`, paddingTop: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontWeight: 700 }}>{open! + 1}. {pageName(page)}{page.stage === 'bonded' ? ' 🎗' : ''}</span>
              <span style={lab}>{page.stage === 'bonded' ? 'Bonded' : 'Seen'}</span>
            </div>
            {page.form && <div data-form-of={page.species} data-form-type={page.aw ? 'awakened' : 'second'} style={{ fontSize: 12.5, color: H.inkSoft }}>{page.aw ? FORM_PAGE_UI.awakenedOf(ELEMENT_LABEL[page.form], secondFormName(page, page.form)) : `${ELEMENT_LABEL[page.form]} form of the ${nameOf(page.species)}.`}</div>}{/* M203: neutral, UNSIGNED (@lark) */}
            {/* M203 s5: a form page = Seen only: the grey picture + its Seen line (lark 12-04c second / 12-04d awakened #001-040, UNSIGNED); no Bonded entry */}
            {page.form && (img => img ? <img data-form-pic data-grey="1" src={img} alt="" width={96} height={96} style={{ objectFit: 'contain', filter: GREY, justifySelf: 'center' }} /> : null)(formPageIcon(page.species, page.form, page.aw, owner, 96) ?? pageImg(page, null))}
            {page.form && <div data-form-desc style={{ fontSize: 12.5, color: H.inkSoft, fontStyle: 'italic' }}>{formSeenLine(secondFormName(page, page.form), page.aw ? awakenedName(page.species, { element: page.form }, page.aw) : undefined)}</div>}
            {card && !page.form && <div style={{ fontSize: 12.5, color: H.inkSoft }}>Like {/^[aeiou]/i.test(card.analog) ? 'an' : 'a'} {card.analog}. {card.quirk.charAt(0).toUpperCase() + card.quirk.slice(1)}.</div>}
            {card && !page.form && page.stage === 'bonded' && card.entry && <div style={{ fontSize: 13 }}>{card.entry}</div>}
          </div>
        )}
      </>
  )
}

// ── M542 s1 (Alex 12-10 eve, layout RULED): THE GRIMOIRE BY BED ─────────────────────────────────────────────────────────
// Centre = one bed's grid (bed 1 first): the spirits that bloomed there; a spirit opens the party (the roster) on her.
// Right column = the grimoire tablet on top, then one numbered orb per bed in a vertical zigzag, the picked one lit like a
// tab; the picked bed is lit in the world while the panel is open (grimoire-beds.ts › setLitBed, workshop.tsx draws it).
// The tablet's centre is the book for now: the field journal is s2. New words here are placeholders (@lark): EMPTY_BED, NO_BEDS.
export const GRIMOIRE_BED_UI = { emptyBed: 'Nothing has bloomed in this bed yet.', noBeds: 'No spirit beds stand in this garden yet.' } as const
type BedView = { k: 'bed' } | { k: 'party'; focus: string } | { k: 'journal' }
const BED_COLS = 7
/** M542 s5 (Alex 12-11): one nav button. NO tab shape: the button is fully transparent (no background, border or shadow), so the
 *  orb / tablet floats on its own. `w`/`h` = its hit box (>= 44 px); `out` = the zigzag reach (a left margin, so the button's own
 *  x carries it). The picked one carries the light itself (see GrimoireOrb / the tablet's glow). */
function GrimoireTab({ on, out = 0, w, h, label, act, bed, n, onClick, children }: { on: boolean; out?: number; w: number; h: number; label: string; act?: string; bed?: string; n?: number; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" data-act={act} data-on={act ? (on ? '1' : '0') : undefined} data-bed-orb={bed} data-bed-n={n} data-lit={bed ? (on ? '1' : '0') : undefined} data-grimoire-tab aria-label={label} aria-pressed={on} title={label} onClick={onClick}
    style={{ position: 'relative', zIndex: on ? 2 : 1, flex: 'none', width: w, height: h, marginLeft: out, padding: 0, border: 0, cursor: 'pointer', display: 'grid', placeItems: 'center',
      background: 'transparent', boxShadow: 'none', pointerEvents: 'auto' }}>
    {children}
  </button>
}
/** M542 s5: the bed orbs float OUTSIDE the panel, over the open game view: ORB px each, a real zigzag (alternate orbs ZIG px
 *  further right), each row STEP px below the last (they nest into the zigzag, so the column stays short). */
const ORB = 76, ZIG = 40, STEP = 70
/** M542 s5: a bed orb that must read over a bright scene. Unpicked = a cream bead with a carved wood rim and a soft drop shadow
 *  under the orb itself; picked = the lit gold orb: bigger (scale), a gold halo ring and a wide warm glow. Scale is a transform,
 *  so the zigzag's x is unchanged. No transition: on a slow frame (swiftshader, 1-3 fps) an un-picked orb held mid-shrink. */
function GrimoireOrb({ on, n }: { on: boolean; n: number }) {
  return <span data-orb data-orb-on={on ? '1' : '0'} style={{ display: 'grid', placeItems: 'center', width: ORB, height: ORB, borderRadius: '50%', font: '800 32px system-ui', fontVariantNumeric: 'tabular-nums',
    transform: on ? 'scale(1.12)' : 'none',
    color: on ? '#4a2a08' : H.ink, textShadow: on ? '0 1px 0 rgba(255,246,207,.8)' : '0 1px 0 rgba(255,250,235,.7)',
    background: on ? 'radial-gradient(circle at 35% 30%, #fff6cf, #f2c55a 55%, #c98a22)' : 'radial-gradient(circle at 35% 30%, #fffaf0, #eadfc6 58%, #cbb58c)',
    boxShadow: on ? '0 0 0 4px rgba(255,226,140,.95), 0 0 22px 8px rgba(255,190,70,.8), 0 0 40px 14px rgba(255,170,40,.4), inset 0 0 0 3px #9a6a1a, 0 6px 10px rgba(20,10,4,.45)'
      : 'inset 0 0 0 3px #6a4222, inset 0 -6px 10px rgba(58,39,22,.25), 0 4px 10px rgba(20,10,4,.55)' }}>{n}</span>
}
/** M542 s5 (Alex 12-11: the s3 grey stone read out of place): the field journal = a squat tablet in the PANEL's own palette: a
 *  carved wood rim around a parchment face with ink-brown rune strokes in two rows (no circle: s2's circle read as an ID card),
 *  wider than tall, the slab's thickness a darker wood edge. `on` = the gold glow. */
function TabletIcon({ on = false }: { on?: boolean }) {
  return <svg data-tablet-icon data-tablet-on={on ? '1' : '0'} width={46} height={40} viewBox="0 0 46 40" aria-hidden="true"
    style={{ overflow: 'visible', transform: on ? 'scale(1.12)' : 'none', filter: on ? 'drop-shadow(0 0 3px rgba(255,226,140,.95)) drop-shadow(0 0 9px rgba(255,180,60,.8))' : 'drop-shadow(1px 2px 2px rgba(20,10,4,.35))' }}>
    <defs>
      <linearGradient id="m542-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a5a32" /><stop offset=".5" stopColor="#6a4222" /><stop offset="1" stopColor="#50311a" /></linearGradient>
      <radialGradient id="m542-paper" cx=".5" cy=".2" r=".9"><stop offset="0" stopColor="#f7eedb" /><stop offset=".7" stopColor="#efe1c3" /><stop offset="1" stopColor="#e2cca2" /></radialGradient>
    </defs>
    <path d="M6 7 10 3h27l4 4 .6 26-3.4 3.6H8.4L5 33z" fill="#3e2613" transform="translate(1.6 1.8)" />{/* the slab's thickness */}
    <path d="M4 7.5 8.5 3h28.5l4.5 4.5.4 25.5-3.6 3.8H7.8L4 33z" fill="url(#m542-wood)" stroke="#3a2716" strokeWidth={1.4} strokeLinejoin="round" />
    <path d="M8.2 8.6 10.8 6.3h24.8l2.6 2.5.3 22.4-2 2.1H10.4l-2.3-2.3z" fill="url(#m542-paper)" stroke="#3a2716" strokeOpacity={0.5} strokeWidth={0.9} />
    <path d="M5.4 8 9 4.5h27.4" fill="none" stroke="#c8925a" strokeWidth={1} strokeLinecap="round" opacity={0.8} />{/* lit rim */}
    <g fill="none" stroke="#3a2716" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12.5 10.5v7M12.5 11l3 1.8M12.5 14l3 1.8" /><path d="M23 11.5v6M23 13.4l-2.7-2.7M23 13.4l2.7-2.7" /><path d="M31.5 10.5v7M31.5 12l2.7 2.2-2.7 2.2" />
      <path d="M12 22v6M17 22v6M12 22l5 6M17 22l-5 6" /><path d="M23 21.8l2.7 3.1-2.7 3.1-2.7-3.1z" /><path d="M31.5 22v6M31.5 22l2.7 1.8-2.7 1.8 2.7 2.4" />
    </g>
    <path d="M11 19.8h22" stroke="#c8642a" strokeWidth={0.9} strokeLinecap="round" opacity={0.7} />{/* an ember rule between the rows */}
  </svg>
}
function GrimoireByBed({ onClose, footer, planters }: { onClose: () => void; footer: React.ReactNode; planters: readonly string[] }) {
  const b = useBook(), m = useManifest(), owner = useOwner()
  useEffect(() => { ripenBook() }, [])
  const beds = bedOrder(b.pots, planters)
  const [want, setWant] = useState<string | null>(null), [view, setView] = useState<BedView>({ k: 'bed' })
  const picked = keepPicked(beds, want), n = picked ? beds.indexOf(picked) + 1 : 0
  useEffect(() => { setLitBed(picked) }, [picked])
  useEffect(() => () => setLitBed(null), [])
  const home = picked ? spiritsAt(b.pots, picked) : [], growing = picked ? growingIn(b.pots, picked) : undefined
  const pick = (id: string) => { setWant(id); setView({ k: 'bed' }) }
  const tablet = <GrimoireTab on={view.k === 'journal'} w={58} h={50} label="Grimoire" act="grimoire-tablet" onClick={() => setView(v => v.k === 'journal' ? { k: 'bed' } : { k: 'journal' })}>
    <TabletIcon on={view.k === 'journal'} />
  </GrimoireTab>
  return (
    // M542 s5 (Alex 12-11): the panel keeps its normal width; the bed orbs float OUTSIDE it (HearthFrame aside), beside its right
    // edge over the open game view, big, in a real zigzag, no tab shapes; the picked bed = the lit gold orb. The field journal's
    // tablet stays INSIDE the panel, top right.
    <HearthFrame title="Grimoire" maxWidth={510} onClose={onClose} fixed dataPanel="grimoire" aside={
      <nav data-grimoire-rail style={{ position: 'absolute', left: 'calc(100% + 14px)', top: 30, display: 'flex', flexDirection: 'column', gap: STEP - ORB, pointerEvents: 'none' }}>{/* no overflow box: it would clip the lit orb's glow */}
        {beds.map((id, i) => {
          const on = id === picked && view.k !== 'journal'
          return <GrimoireTab key={id} on={on} out={orbOffset(i, ZIG)} w={ORB} h={ORB} label={BED_UI.group(i + 1)} bed={id} n={i + 1} onClick={() => pick(id)}>
            <GrimoireOrb on={on} n={i + 1} />
          </GrimoireTab>
        })}
      </nav>
    }>
      <div data-grimoire-v2 data-view={view.k} style={{ padding: '22px 16px 14px', display: 'grid', gap: 12 }}>
        <div data-grimoire-centre style={{ minWidth: 0, minHeight: 300, display: 'grid', alignContent: 'start', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {view.k === 'bed' && picked && <div data-bed-view={picked} data-bed-n={n} data-bed-count={home.length} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontWeight: 700 }}>{BED_UI.group(n)}</span>
                <span style={{ fontSize: 13, color: H.inkSoft, fontVariantNumeric: 'tabular-nums' }}>{home.length} / {BED_RECORD_MAX}</span>
              </div>}
            </div>
            {tablet}
          </div>
          {view.k === 'journal' && <div data-journal-placeholder style={{ display: 'grid', gap: 12 }}><BookPages /></div>}
          {view.k === 'party' && <SpiritRoster onClose={onClose} focus={view.focus} rule={false} />}
          {view.k === 'bed' && !picked && <div data-bed-none style={{ fontSize: 13, fontStyle: 'italic', color: H.inkFaint }}>{GRIMOIRE_BED_UI.noBeds}</div>}
          {view.k === 'bed' && picked && <>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${BED_COLS}, 1fr)`, gap: 5, maxHeight: 250, overflowY: 'auto' }}>
              {Array.from({ length: BED_RECORD_MAX }, (_, i) => {
                const k = home[i], pot = k ? b.pots[k] : undefined, sp = pot ? speciesOf(pot.seed) : null, card = sp && m ? m[nameOf(sp)] : null
                if (k && sp) return <button key={i} type="button" data-bed-spirit={k} data-species={sp} title={potFormName(sp, pot!)} onClick={() => setView({ k: 'party', focus: k })}
                  style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>
                  {(src => <Well size={46}>{src ? <img src={src} alt={potFormName(sp, pot!)} width={36} height={36} style={{ objectFit: 'contain' }} /> : <span style={{ fontSize: 11, color: H.inkSoft }}>{i + 1}</span>}</Well>)(keeperSpiritIcon(sp, pot, owner, 36) ?? card?.img)}
                </button>
                if (i === home.length && growing) return <div key={i} data-bed-growing style={{ opacity: 0.55 }}><Well size={46}><img src={seedIcon(growing.seed)} alt={SEED_NAME} width={30} height={30} /></Well></div>
                return <div key={i} data-bed-slot="empty" style={{ opacity: 0.35 }}><Well size={46}>{null}</Well></div>
              })}
            </div>
            {!home.length && <div style={{ fontSize: 13, fontStyle: 'italic', color: H.inkFaint }}>{GRIMOIRE_BED_UI.emptyBed}</div>}
          </>}
        </div>
        {footer && <div style={{ display: 'flex', justifyContent: 'flex-end' }}>{footer}</div>}
      </div>
    </HearthFrame>
  )
}
