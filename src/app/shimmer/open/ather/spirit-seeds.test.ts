// Run: npx tsx src/app/shimmer/open/ather/spirit-seeds.test.ts
// M76 s1: the seed decides the species (never the pot or a roll), one spirit per planter, the Anemonyx's 5-10 day visits
// (there that day only, one seed per visit), the grimoire fills in discovery order and survives a save round-trip.
import { SPECIES, SEED_IDS, seedOf, speciesOf, isSeed, plant, ripen, carryPot, settlePot, CARRIED, growth, BLOOM_MS, visitDay, visitOn, nextVisit, visitSeed, meetAnemonyx, VISIT_MIN_DAYS, VISIT_MAX_DAYS, SEED_NAME } from './spirit-seeds'
import { tend, canTend, tendedToday, bloomAt, growDay, gameDay, seedsOnPlot, takeSeed, BLOOM_DAYS, TEND_MS, LEGACY_BLOOM_MS, hasten } from './spirit-seeds'
import { GAME_DAY_MS } from './nodes'
import { freshBank, putIn, bankCount, bankCap } from './garden-bank'
import { give, countOf, SLOTS, type Inv } from '../shared/inventory'
const freshInv = (): Inv => ({ v: 1, slots: Array(SLOTS).fill(null) }) as Inv
import { freshBook, see, bond, seenCount, baseCount, seenSet, parseBook, seeForm, syncForms, formCount, meetForms, awakenedCount } from './grimoire-book'
import { RING_PAGES, GRIMOIRE_SIZE } from './plot'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

ok(SPECIES.length === 10 && SEED_IDS.length === 10, 'ten seeds, one per base form')
ok(SEED_IDS.every(isSeed) && !isSeed('mana_seed') && !isSeed('mana_seed_storm'), 'no generic seed, no element seed')
ok(SEED_NAME === 'Mana Seed', 'every seed is named just Mana Seed')
ok(SPECIES.every(s => speciesOf(seedOf(s)) === s), 'a seed already is its species')

// the planter: the seed decides; one spirit per planter
const t0 = 1_000_000
let pots = plant({}, 'p1', seedOf('owl'), t0)!
ok(pots && plant(pots, 'p1', seedOf('fox'), t0) === null, 'a planter holds one seed')
pots = plant(pots, 'p2', seedOf('fox'), t0 + 10)!
ok(ripen(pots, t0 + BLOOM_MS - 1).bloomed.length === 0, 'nothing blooms early')
ok(Math.abs(growth(pots.p1, t0 + BLOOM_MS / 2) - 0.5) < 1e-9, 'growth is the share of BLOOM_MS')
const r = ripen(pots, t0 + BLOOM_MS + 20)
ok(r.bloomed.map(b => b.species).join() === 'owl,fox', 'each pot blooms ITS seed, in planting order')
ok(ripen(r.pots, t0 + 10 * BLOOM_MS).bloomed.length === 0, 'a bloom happens once')
ok(carryPot(r.pots, 'p1') === null, 'a planter a spirit lives in cannot be picked up')
const grow = plant({}, 'p3', seedOf('bat'), t0)!
const carried = carryPot(grow, 'p3')!
ok(!carried.p3 && carried[CARRIED + 'p3'] === grow.p3, 'a growing pot is carried with its planter, unchanged')
ok(ripen(carried, t0 + 10 * BLOOM_MS).bloomed.length === 0, 'a carried pot does not bloom in the bag')
const resettled = settlePot(carried, 'p9')
ok(resettled.p9 === grow.p3 && Object.keys(resettled).length === 1, 'the next planter set down takes it back: seed, planting time intact')
ok(ripen(resettled, t0 + BLOOM_MS).bloomed[0]?.species === 'bat', 'set down, it blooms on its own day')
const empty = {}
ok(carryPot(empty, 'pX') === empty && settlePot(empty, 'pY') === empty, 'an empty planter lifts freely; nothing carried = nothing settles')
const two = { ...carryPot(plant({}, 'a', seedOf('owl'), t0 + 5)!, 'a')!, ...carryPot(plant({}, 'b', seedOf('fox'), t0)!, 'b')! }
ok(settlePot(two, 'n1').n1?.seed === seedOf('fox'), 'the oldest carried pot settles first')
ok(settlePot(resettled, 'p9') === resettled, 'a planter that already holds a pot takes nothing')

// the Anemonyx: gaps 5-10 days, there that day only, one seed per visit, same days on every reload
for (const salt of ['keeper-a', 'keeper-b', 'x']) {
  let prev = 0
  for (let k = 0; k < 40; k++) { const d = visitDay(salt, k); const gap = d - prev; ok(gap >= VISIT_MIN_DAYS && gap <= VISIT_MAX_DAYS, `gap ${gap} in 5-10 (${salt} #${k})`); prev = d }
  const d0 = visitDay(salt, 0)
  ok(visitOn(salt, d0) === 0 && visitOn(salt, d0 + 1) === null && visitOn(salt, d0 - 1) === null, 'there on the day, gone the next')
  ok(nextVisit(salt, d0 + 1).day === visitDay(salt, 1), 'next visit after a missed one')
  const m = meetAnemonyx(salt, d0, [], new Set())
  ok(!!m && m.k === 0 && isSeed(m.seed), 'reaching her on the day gives a seed')
  ok(meetAnemonyx(salt, d0, [0], new Set()) === null, 'one seed per visit')
  ok(meetAnemonyx(salt, d0 + 1, [], new Set()) === null, 'no seed the day after')
  ok(visitSeed(salt, 3, new Set()) === visitSeed(salt, 3, new Set()), 'the seed of a visit is fixed (stable across reloads)')
}
ok(visitDay('keeper-a', 5) !== visitDay('keeper-b', 5) || visitDay('keeper-a', 6) !== visitDay('keeper-b', 6), 'keepers get different days')
// she brings an unseen species while there are any
const seen9 = new Set(SPECIES.filter(s => s !== 'frog'))
ok([0, 1, 2, 3, 4].every(k => visitSeed('z', k, seen9) === seedOf('frog')), 'unseen first: the last unseen species')
ok(isSeed(visitSeed('z', 0, new Set(SPECIES))), 'all seen: any of the ten')

// the grimoire: discovery order, seen once, save round-trip
let b = see(see(see(freshBook(), 'owl', 1), 'fox', 2), 'owl', 3)
ok(b.pages.map(p => p.species).join() === 'owl,fox' && seenCount(b) === 2, 'discovery order, a species takes one page')
b = bond(b, 'fox')
ok(b.pages[1].stage === 'bonded' && seenCount(b) === 2 && seenSet(b).has('fox'), 'bonded still counts as seen')
ok(bond(b, 'bat') === b, 'cannot bond an unseen species')
b = { ...b, pots: r.pots, met: [0, 2] }
const back = parseBook(JSON.parse(JSON.stringify(b)))
ok(JSON.stringify(back) === JSON.stringify(b), 'book round-trips through save')
ok(parseBook({ pages: [{ species: 'owl', stage: 'x' }], pots: { a: { seed: 'mana_seed', at: 1 } }, met: ['q'] }).pages.length === 0, 'garbage drops')
ok(seenCount(parseBook(null)) === 0, 'null = fresh book')

// M106: growth in game days + TEND (Alex 11-23)
{
  const D = GAME_DAY_MS, at = 500 * D + D / 4   // planted a quarter into game day 500
  const p0 = plant({}, 'q', seedOf('owl'), at)!
  ok(BLOOM_DAYS === 3 && bloomAt(p0.q) === at + 3 * D, 'untended = plant + 3 game days')
  ok(ripen(p0, at + 3 * D - 1).bloomed.length === 0 && ripen(p0, at + 3 * D).bloomed.length === 1, 'untended blooms exactly at plant + 3 days')
  ok(growDay(p0.q, at) === 1 && growDay(p0.q, at + D) === 2 && growDay(p0.q, at + 2 * D + 1) === 3, 'day N of 3')
  const t1 = tend(p0, 'q', at + 1000)!
  ok(!!t1 && tendedToday(t1.q, at + 1000) && t1.q.tends!.join() === String(gameDay(at)), 'a tend on day 1 is recorded on that game day')
  ok(tend(t1, 'q', at + 2000) === null, 'a 2nd tend the same game day is refused')
  ok(tend(t1, 'q', 501 * D - 1) === null, '...right up to the last ms of that day')
  const t2 = tend(t1, 'q', at + D)!
  ok(!!t2 && bloomAt(t2.q) === at + 2 * D, 'tend day 1 + day 2 = blooms at plant + 2 days (the START of day 3)')
  ok(ripen(t2, at + 2 * D - 1).bloomed.length === 0 && ripen(t2, at + 2 * D).bloomed.length === 1, 'and ripens then, not before')
  ok(TEND_MS === D / 2 && bloomAt(t1.q) === at + 2.5 * D, 'one tend = half a game day earlier')
  // a late tend that puts the bloom in the past = blooms now
  const late = plant({}, 'L', seedOf('fox'), at)!, l1 = tend(late, 'L', at + 2.6 * D)!
  const lt = tend(late, 'L', at + 3 * D)   // untended and already due
  ok(bloomAt(l1.L) < at + 2.6 * D && ripen(l1, at + 2.6 * D).bloomed.length === 1, 'a tend that makes the bloom already past = it blooms now')
  ok(lt === null, 'a due pot takes no tend')
  ok(tend({}, 'none', at) === null && !canTend(undefined, at), 'an empty planter cannot be tended')
  const bl = ripen(t2, at + 2 * D).pots
  ok(tend(bl, 'q', at + 2 * D + 1) === null, 'a bloomed planter cannot be tended')
  // old saves: an M76 pot (no v) keeps its 16-min promise, round-trips, and is never stranded
  const old = parseBook({ v: 1, pages: [], met: [], pots: { o: { seed: 'mana_seed_owl', at: 1000 } } })
  ok(old.pots.o && old.pots.o.v === undefined && bloomAt(old.pots.o) === 1000 + LEGACY_BLOOM_MS, 'an old pot keeps the old wait')
  ok(ripen(old.pots, 1000 + 10 * D).bloomed.map(x => x.species).join() === 'owl', 'an old pot that was due still blooms')
  ok(tend(old.pots, 'o', 1000) === null, 'an old pot takes no tend (it blooms within 16 min anyway)')
  const nb = parseBook(JSON.parse(JSON.stringify({ v: 1, pages: [], met: [], pots: t2 })))
  ok(JSON.stringify(nb.pots) === JSON.stringify(t2), 'tends survive a save round-trip')
  ok(parseBook({ pots: { z: { seed: 'mana_seed_owl', at: 1, v: 2, tends: ['x', 3.5, 7] } } }).pots.z.tends!.join() === '7', 'garbage tends drop')
}
// M106: the seeds on the plot (bag + the garden bank every chest opens onto); planting takes from the bag first, else the bank
{
  let inv = give(freshInv(), seedOf('owl'), 1).inv
  let bank = putIn(putIn(freshBank(), bankCap(1), seedOf('owl'), 2).bank, bankCap(1), seedOf('bat'), 1).bank
  const on = seedsOnPlot(inv, bank)
  ok(on.length === 2 && on.some(s => s.id === seedOf('bat') && s.bag === 0 && s.bank === 1), 'a seed held only in a chest is listed')
  ok(on.some(s => s.id === seedOf('owl') && s.bag === 1 && s.bank === 2), 'grouped by seed with counts from both')
  const a = takeSeed(inv, bank, seedOf('owl'))!
  ok(a.from === 'bag' && countOf(a.inv, seedOf('owl')) === 0 && bankCount(a.bank, seedOf('owl')) === 2, 'the bag gives first')
  const b = takeSeed(inv, bank, seedOf('bat'))!
  ok(b.from === 'bank' && bankCount(b.bank, seedOf('bat')) === 0 && b.inv === inv && bankCount(bank, seedOf('bat')) === 1, 'a seed from the chest plants and leaves the chest one fewer (input untouched)')
  ok(takeSeed(inv, bank, seedOf('frog')) === null, 'a seed held nowhere: refused')
  inv = freshInv(); bank = freshBank()
  ok(seedsOnPlot(inv, bank).length === 0, 'nothing held: empty list')
}

// owner dev fast-forward: hasten pulls the planting time back; ripen then blooms it the normal way
{
  const t1 = 50 * GAME_DAY_MS, pots0 = plant({}, 'pz', seedOf('owl'), t1)!
  const later = t1 + GAME_DAY_MS / 3
  ok(ripen(pots0, later).bloomed.length === 0, 'hasten: not due before')
  const h = hasten(pots0, 'pz', later, 'now')!
  ok(h && bloomAt(h.pz) <= later && h.pz.seed === pots0.pz.seed && h.pz.tends === pots0.pz.tends, 'Bloom now: the pot is due this instant, seed + tends untouched')
  const rr = ripen(h, later)
  ok(rr.bloomed.length === 1 && rr.bloomed[0].species === 'owl' && rr.pots.pz.bloomed === true, 'Bloom now: ripen blooms it, its own seed')
  const d = hasten(pots0, 'pz', later, GAME_DAY_MS)!
  ok(d.pz.at === t1 - GAME_DAY_MS && ripen(d, later).bloomed.length === 0, '+1 day: one game day closer, not due yet')
  const d3 = hasten(hasten(hasten(pots0, 'pz', later, GAME_DAY_MS)!, 'pz', later, GAME_DAY_MS)!, 'pz', later, GAME_DAY_MS)!
  ok(bloomAt(d3.pz) === later && ripen(d3, later).bloomed.length === 1, '+1 day never overshoots past due; 3 steps = due')
  ok(hasten(rr.pots, 'pz', later, 'now') === null && hasten({}, 'pz', later, 'now') === null, 'hasten: a bloomed or empty planter is refused')
  ok(hasten(pots0, 'pz', later, 'now')!.pz.at < pots0.pz.at && pots0.pz.at === t1, 'hasten: input untouched')
}

// M203: second-form pages (Alex 11-26): own page, discovery order, one per form however many keepers; s2 (RULED 142d15d):
// they count toward the ring tiers like base pages, each page = one
{
  const bloomedPot = (sp: (typeof SPECIES)[number], element?: 'mana' | 'storm' | 'earth' | 'water') => ({ seed: seedOf(sp), at: 1, bloomed: true as const, ...(element ? { element } : {}) })
  let g = see(see(freshBook(), 'bat', 1), 'owl', 2)
  g = { ...g, pots: { a: bloomedPot('bat', 'water'), b: bloomedPot('owl') } }
  const g1 = syncForms(g, 10)
  ok(g1.pages.length === 3 && g1.pages[2].species === 'bat' && g1.pages[2].form === 'water' && g1.pages[2].stage === 'seen' && g1.pages[2].at === 10, 'M203 (s5: Seen only, Alex 12-04): an evolved spirit takes the next page, Seen, her form')
  ok(syncForms(g1, 20) === g1, 'M203: nothing owed = same book (no write)')
  const g2 = syncForms({ ...g1, pots: { ...g1.pots, c: bloomedPot('bat', 'water') } }, 30)
  ok(g2.pages.length === 3, 'M203: a second keeper of the same form does not double the page')
  const g3 = syncForms({ ...g2, pots: { ...g2.pots, d: bloomedPot('bat', 'storm'), e: bloomedPot('fox') } }, 40)
  ok(g3.pages.map(p => p.form ?? '-').join() === '-,-,water,storm', 'M203: another form of the same species = its own page, numbered after')
  ok(baseCount(g3) === 2 && formCount(g3) === 2 && !seenSet(g3).has('fox'), 'M203: form pages do not count as base pages')
  const g4 = see(g3, 'bat', 50)
  ok(g4 === g3, 'M203: a seen base species stays one page with forms in the book')
  const g5 = see(seeForm(freshBook(), 'frog', 'earth', 1), 'frog', 2)
  ok(g5.pages.length === 2 && baseCount(g5) === 1 && !g5.pages[1].form, 'M203: a form page first still leaves the base page to be seen')
  ok(bond(g5, 'frog').pages[0].stage === 'seen' && bond(g5, 'frog').pages[1].stage === 'bonded', 'M203: bonding the species bonds its base page only')
  ok(JSON.stringify(parseBook(JSON.parse(JSON.stringify(g3)))) === JSON.stringify(g3), 'M203: form pages round-trip through save')
  ok(parseBook({ pages: [{ species: 'owl', stage: 'seen', at: 1, form: 'fire' }] }).pages.length === 0, 'M203: a bad form drops the page')
  // s2 ring tiers: N base + M form pages cross a tier at N + M (each page = one)
  let r9 = freshBook()
  for (const sp of SPECIES.slice(0, 9)) r9 = see(r9, sp, 1)
  ok(seenCount(r9) === 9 && seenCount(r9) < RING_PAGES[1] && GRIMOIRE_SIZE(seenCount(r9)) === 10, 'M203 s2: 9 base pages sit under the 10-page ring')
  const r10 = syncForms({ ...r9, pots: { x: bloomedPot('fox', 'mana') } }, 2)
  ok(r10.pages.length === 10 && baseCount(r10) === 9 && seenCount(r10) === 10 && seenCount(r10) >= RING_PAGES[1] && GRIMOIRE_SIZE(seenCount(r10)) === 15, 'M203 s2: 9 base + 1 form = 10 pages, the first ring opens')
  const r15 = syncForms({ ...r9, pots: { x: bloomedPot('fox', 'mana'), y: bloomedPot('owl', 'storm'), z: bloomedPot('bat', 'earth'), w: bloomedPot('fox', 'water'), v: bloomedPot('owl', 'mana') } }, 3)
  ok(seenCount(r15) === 14 && seenCount(r15) < RING_PAGES[2], 'M203 s2: 9 + 5 forms = 14, one short of the 15 ring')
  const r15b = syncForms({ ...r15, pots: { ...r15.pots, u: bloomedPot('bat', 'water') } }, 4)
  ok(seenCount(r15b) === 15 && seenCount(r15b) >= RING_PAGES[2] && GRIMOIRE_SIZE(seenCount(r15b)) === 25, 'M203 s2: 9 + 6 forms = 15, the second ring opens')
  // reload keeps the count; no double: a second keeper of a taken form, a re-sync, and a page saved twice all leave it
  ok(seenCount(parseBook(JSON.parse(JSON.stringify(r10)))) === 10, 'M203 s2: a reload keeps the tier count')
  ok(seenCount(syncForms({ ...r10, pots: { ...r10.pots, dup: bloomedPot('fox', 'mana') } }, 9)) === 10, 'M203 s2: a second keeper of the same form does not add a page to the count')
  ok(seenCount(syncForms(syncForms(r10, 5), 6)) === 10, 'M203 s2: syncing again does not add a page')
  ok(seenCount(parseBook({ ...r10, pages: [...r10.pages, { ...r10.pages[9] }, { ...r10.pages[0] }] })) === 10, 'M203 s2: a page saved twice (form or base) counts once')
  ok(seenCount(parseBook({ ...r9, pages: [...r9.pages, { species: 'fox', stage: 'seen', at: 3, form: 'mana' }, { species: 'fox', stage: 'seen', at: 4, form: 'storm' }] })) === 11, 'M203 s2: two forms of one species = two pages')
}

// M203 s3 + s5 (Alex RULED 12-04, CANON_GAPS 3ff08dd): a FORM page (second or awakened) is SEEN only, met on another
// keeper's spirit or taken by your own; BONDED is for blooms (base pages) alone; awakened forms get their own pages, discovery order
{
  type El = 'mana' | 'storm' | 'earth' | 'water'
  const pot = (sp: (typeof SPECIES)[number], element?: El, awakened?: 'champion' | 'virtuoso' | 'ace' | 'enigma') => ({ seed: seedOf(sp), at: 1, bloomed: true as const, ...(element ? { element } : {}), ...(awakened ? { awakened } : {}) })
  const b0 = see(see(freshBook(), 'fox', 1), 'owl', 2)
  // met: a peer's trio (spirit-share TrioEntry): base entries leave the book alone; a form = a Seen page; awakened = 2 Seen pages
  const m1 = meetForms(b0, [{ sp: 'bat' }, { sp: 'owl', el: 'storm' }], 5)
  ok(m1.pages.length === 3 && m1.pages[2].form === 'storm' && m1.pages[2].species === 'owl' && m1.pages[2].stage === 'seen' && !m1.pages[2].aw, 'M203 s3: a form met on another keeper takes the next page, Seen')
  ok(baseCount(m1) === 2 && !seenSet(m1).has('bat'), 'M203 s3: meeting a peer\'s base spirit leaves the base pages unchanged')
  ok(meetForms(m1, [{ sp: 'owl', el: 'storm' }], 6) === m1, 'M203 s3: meeting the same form again = same book (no write)')
  ok(meetForms(m1, [{ sp: 'owl', el: 'fire' as El }], 6) === m1, 'M203 s3: a junk element meets nothing')
  const m2 = meetForms(m1, [{ sp: 'fox', el: 'earth', aw: 'champion' }], 7)
  ok(m2.pages.length === 5 && m2.pages[3].form === 'earth' && !m2.pages[3].aw && m2.pages[4].aw === 'champion' && m2.pages.slice(3).every(p => p.stage === 'seen'), 'M203 s3: an awakened spirit met = her form page + her awakened page, both Seen, in that order')
  // s5: your own spirit takes a form you had met: the page stays Seen, same number + date (no Bonded stage on a form page)
  const own = syncForms({ ...m2, pots: { a: pot('owl', 'storm') } }, 9)
  ok(JSON.stringify(own.pages) === JSON.stringify(m2.pages) && own.pages[2].stage === 'seen' && own.pages[2].at === 5, 'M203 s5: your own spirit takes a form you had met: same book, the page stays Seen')
  const aw = syncForms({ ...own, pots: { ...own.pots, b: pot('fox', 'earth', 'champion'), c: pot('bat', 'water', 'ace') } }, 11)
  ok(aw.pages.length === 7 && aw.pages[5].species === 'bat' && aw.pages[5].form === 'water' && !aw.pages[5].aw && aw.pages[6].aw === 'ace' && aw.pages.slice(5).every(p => p.at === 11), 'M203 s3: a form never met, taken: its pages are written, numbered after (form, then awakened)')
  ok(aw.pages.every(p => !p.form || p.stage === 'seen'), 'M203 s5: no form page is ever Bonded (taken, met or awakened)')
  ok(syncForms(aw, 12) === aw, 'M203 s3: nothing owed = same book')
  ok(meetForms(aw, [{ sp: 'bat', el: 'water', aw: 'ace' }], 13) === aw, 'M203 s3: meeting a form already in the book changes nothing')
  ok(bond(aw, 'fox').pages[0].stage === 'bonded' && bond(aw, 'fox').pages.filter(p => p.species === 'fox' && p.form).every(p => p.stage === 'seen'), 'M203 s5: Bonded stays for blooms: bonding the species bonds its base page, never its form pages')
  ok(formCount(aw) === 5 && awakenedCount(aw) === 2 && baseCount(aw) === 2 && seenCount(aw) === 7, 'M203 s3: awakened pages are form pages and count toward the tiers, one each')
  ok(JSON.stringify(parseBook(JSON.parse(JSON.stringify(aw)))) === JSON.stringify(aw), 'M203 s3: awakened form pages round-trip through save')
  // s5 migration: a form page saved Bonded under s3 reads back Seen, number + date kept; a Bonded base page stays Bonded
  const s3save = { ...aw, pages: aw.pages.map((p, i) => (i === 0 || p.form ? { ...p, stage: 'bonded' } : p)) }
  const mig = parseBook(JSON.parse(JSON.stringify(s3save)))
  ok(mig.pages.length === 7 && mig.pages[0].stage === 'bonded' && mig.pages.filter(p => p.form).every(p => p.stage === 'seen') && mig.pages[2].at === 5, 'M203 s5: an s3 Bonded form page loads Seen (number kept); a bonded base page stays Bonded')
  ok(parseBook({ pages: [{ species: 'fox', stage: 'seen', at: 1, form: 'earth', aw: 'boss' }, { species: 'fox', stage: 'seen', at: 1, aw: 'ace' }] }).pages.length === 0, 'M203 s3: a bad branch, or a branch with no form, drops the page')
  ok(parseBook({ pages: [{ species: 'fox', stage: 'seen', at: 1, form: 'earth' }, { species: 'fox', stage: 'seen', at: 2, form: 'earth', aw: 'ace' }, { species: 'fox', stage: 'seen', at: 3, form: 'earth', aw: 'ace' }] }).pages.length === 2, 'M203 s3: a form page and its awakened page are two pages; an awakened page saved twice is kept once')
}

console.log(`spirit-seeds: ${pass} pass, ${fail} fail`)
if (fail) process.exit(1)
