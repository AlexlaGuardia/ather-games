// ── THE BURRFOLK: the trader kind of Moglin, a stall in every settlement (BETA M112 s1) ─────────────────────────────────────
// Canon: CANON/game/shimmer-folds-settlements.md › THE BURRFOLK (RULED 2026-11-23, /magii + Alex): a SUB-TYPE of Moglin by
// garb and wear (packs, bundles, odd wares); a stall in EVERY settlement; NEVER follows (not recruitable); DEWLS only (M159,
// amended 11-25; no item swaps), no coin; wares vary by the settlement's trade. Names from the free-folk pool (Gleaner reserved). Stall stock tables per trade and
// prices = Jin's, inside Alex's 15 to 100 (11-25). The wares come from canon's Trades table (same file): each trade's Product.
// ★ NOT a Folk: a Burrfolk is never in folkOf(), so no recruit / room / trust path can ever reach one. Its own seeded nothing:
//   the stall reads the settlement's biome and the season's folk (already deterministic), so every device sees the same stall,
//   and no existing Moglin's season changed (the only shared input, the name order, is read, never re-drawn).
// s1 = the stall. s2 = Gleaner (the first settlement, the camp pointer) + the Burrfolk camp in the Wilds.
// PURE: use-folk-talk.tsx applies a sale to the bag; folk-talk.ts arranges the talk; network-scene.tsx draws the stall.
import { give, take, itemDef, type Inv } from '../shared/inventory'
import type { Settlement, SettlementBiome } from './network'
import type { Profession } from './moglins'
import { folkOf, seasonRoster, RESERVED_NAMES, ADDED_SETTLEMENT_ID, type Folk } from './settlement-folk'
import { GLADE_ID } from './moonwell-glade'
import { settlementTurn } from './folk-spots'
import { DEWL, dewls } from './dewl'
import { GLEANER_POST, gleanerOf, campStalls, CAMP_LABEL } from './gleaner'
import { potionId } from './alchemy-set'
import { keeperKey } from '@/lib/keeper-local'
import { rngOf } from './moglin-skills'

/** Canon's trades table (shimmer-folds-settlements.md › Trades), the rows whose goods are plain bag items, each with its PRICE in
 *  dewls (Alex 11-25: 15 to 100, cheapest 15). M112 s3: the Apothecary's Health Salve, graded (grade D, the plain one), sold
 *  at the camp only. M112 s4 (Magii #20482 RULED-AFK, athernyx 0e6a593): the Cook's Simple Spirit Meal and the Well-minder's
 *  Dewdrop now exist (cooking.ts); the Brewer's "Mana Tonic" IS the Mana Elixir (the retired class word), graded D like the
 *  salve. Camp only, prices Jin's. */
export const WARES = {
  carpenter: { trade: 'Carpenter', product: { id: 'goldwood_plank', n: 1 }, price: 15 },
  // M281 s2 (Magii RULED-AFK d87eb37): the Stonery's 100-dewl Ather Crystal is pulled; Ather Crystal now drops only from a large seep.
  rinner:    { trade: 'Rinner', product: { id: 'glowfin', n: 1 }, price: 30 },
  saptapper: { trade: 'Sap-tapper', product: { id: 'amber_sap', n: 1 }, price: 40 },
  digger:    { trade: 'Digger', product: { id: 'raw_mana_shard', n: 1 }, price: 20 },
  apothecary: { trade: 'Apothecary', product: { id: potionId('health', 'D'), n: 1 }, price: 50 },
  cook:       { trade: 'Cook', product: { id: 'simple_spirit_meal', n: 1 }, price: 30 },
  wellminder: { trade: 'Well-minder', product: { id: 'dewdrop', n: 1 }, price: 15 },
  brewer:     { trade: 'Brewer', product: { id: potionId('mana', 'D'), n: 1 }, price: 50 },
  // M112 s3 graded stock (canon 'GRADES WIN', M366): the C and B grades of the camp's three graded trades, priced by gradePrice
  // (+30% a grade, nearest 5: D 50 / C 65 / B 80, meal 30 / 40 / 50). A and S are never sold: the best grades stay crafted.
  apothecary_c: { trade: 'Apothecary', product: { id: potionId('health', 'C'), n: 1 }, price: 65 },
  apothecary_b: { trade: 'Apothecary', product: { id: potionId('health', 'B'), n: 1 }, price: 80 },
  brewer_c:     { trade: 'Brewer', product: { id: potionId('mana', 'C'), n: 1 }, price: 65 },
  brewer_b:     { trade: 'Brewer', product: { id: potionId('mana', 'B'), n: 1 }, price: 80 },
  cook_c:       { trade: 'Cook', product: { id: 'dish:simple_spirit_meal:C', n: 1 }, price: 40 },
  cook_b:       { trade: 'Cook', product: { id: 'dish:simple_spirit_meal:B', n: 1 }, price: 50 },
  // ★ M382 THE REST STOP (RULED athernyx ca55677, shimmer-folds-settlements.md › THE REST STOP): a few BONUS wares by the
  //   settlement's trade beside its canon product (Jin's: which, and prices). Each is a real bag item that sits on the trade's
  //   own chain (its want, its tool, its neighbour), priced on the same 15..100 dewl scale. Ather Crystal stays unsold (M281 s2).
  carpenter_branch: { trade: 'Carpenter', product: { id: 'starwillow_branch', n: 1 }, price: 20 },
  stonery_brick:    { trade: 'Stonery', product: { id: 'stone_brick', n: 1 }, price: 20 },
  stonery_shard:    { trade: 'Stonery', product: { id: 'raw_mana_shard', n: 1 }, price: 20 },
  apothecary_scale: { trade: 'Apothecary', product: { id: 'shimmerscale', n: 1 }, price: 15 },
  wellminder_seed:  { trade: 'Well-minder', product: { id: 'seed:dewdrop_vine:D', n: 1 }, price: 15 },
  rinner_scale:     { trade: 'Rinner', product: { id: 'shimmerscale', n: 1 }, price: 15 },
  saptapper_sap:    { trade: 'Sap-tapper', product: { id: 'starwillow_sap', n: 1 }, price: 25 },
  brewer_shard:     { trade: 'Brewer', product: { id: 'raw_mana_shard', n: 1 }, price: 20 },
  digger_stone:     { trade: 'Digger', product: { id: 'blankstone', n: 1 }, price: 15 },
} as const
/** the grades a stall sells (A and S stay crafted: power is the keeper's choice, not a purchase) */
export const SOLD_GRADES = ['D', 'C', 'B'] as const
/** a graded ware's price: +30% a grade over the plain (D) price, to the nearest 5 dewls, never past Alex's 100 */
export const gradePrice = (base: number, g: (typeof SOLD_GRADES)[number]) => Math.min(100, Math.round(base * (1 + 0.3 * SOLD_GRADES.indexOf(g)) / 5) * 5)
export type WareKey = keyof typeof WARES
export type WareRow = (typeof WARES)[WareKey]
/** the trades a settlement's folk work, read off canon's table (one row of them joins the stall: stallStock) */
export const PROFESSION_STALL: Partial<Record<Profession, WareKey>> = { carpenter: 'carpenter', rinnshop: 'rinner', digger: 'digger' }
/** canon: reserved, never generated (the first settlement's four + Gleaner, the first settlement's Burrfolk) */
export const BURR_RESERVED = RESERVED_NAMES

export interface Burrfolk { id: string; name: string; home: string; stock: WareKey[] }
/** the speaker label when the season's pool has no free name left (canon's word for the kind) */
export const BURR_KIND = 'Burrfolk'
export const isBurr = (id: string | undefined) => !!id && id.startsWith('burr:')

// ── ★ M382 THE REST STOP (RULED athernyx ca55677): every stall = the settlement trade's BONUS wares + the STANDING SHELF ──────
/** canon's nine trades (shimmer-folds-settlements.md › Trades); a settlement's type IS its trade */
export const TRADES = ['carpenter', 'stonery', 'apothecary', 'cook', 'wellminder', 'rinner', 'saptapper', 'brewer', 'digger'] as const
export type TradeKey = (typeof TRADES)[number]
/** the standing shelf: the basic potions that keep a keeper going, the same at every stall (D and C; B stays a trade's bonus) */
export const SHELF: readonly WareKey[] = ['apothecary', 'apothecary_c', 'brewer', 'brewer_c']
/** each trade's bonus wares (Jin's): its canon product first where a stall may sell it, then one or two off its own chain */
export const TRADE_BONUS: Readonly<Record<TradeKey, readonly WareKey[]>> = {
  carpenter:  ['carpenter', 'carpenter_branch'],
  stonery:    ['stonery_brick', 'stonery_shard'],          // its product, Ather Crystal, drops only from a large seep (M281 s2)
  apothecary: ['apothecary_b', 'apothecary_scale'],        // the salve's D and C are on the shelf; the B is the Apothecary's
  cook:       ['cook', 'cook_c'],
  wellminder: ['wellminder', 'wellminder_seed'],
  rinner:     ['rinner', 'rinner_scale'],
  saptapper:  ['saptapper', 'saptapper_sap'],
  brewer:     ['brewer_b', 'brewer_shard'],                // the elixir's D and C are on the shelf; the B is the Brewer's
  digger:     ['digger', 'digger_stone'],
}
/** which trades a settlement of each biome may keep (its biome's own first; the rest by what lies around it). Every trade
 *  belongs to one biome, so all nine turn up across a season's settlements. */
export const BIOME_TRADES: Readonly<Record<SettlementBiome, readonly TradeKey[]>> = {
  woods: ['carpenter', 'saptapper'], rock: ['digger', 'stonery'], shore: ['rinner', 'wellminder'], meadow: ['saptapper', 'cook', 'apothecary', 'brewer'],
}
/** The settlement's trade (= its type): one of its biome's trades, drawn on the settlement's own seeded stream, so the same
 *  settlement has the same trade on every device and no Moglin's season draw moved. */
export function settlementTrade(s: Settlement): TradeKey {
  const opts = BIOME_TRADES[s.biome ?? 'meadow']
  return opts[Math.floor(rngOf(`trade:${s.id}`)() * opts.length) % opts.length]
}
/** stock + the standing shelf, each ware once, in order (a stall never lists a ware twice) */
export const withShelf = (stock: readonly WareKey[]): WareKey[] => [...new Set([...stock, ...SHELF])]

/** What the stall sells: its trade's bonus wares, then the standing shelf, then (M112 s1) one row from its folk's trades
 *  (canon 11-25: wares = settlement type + the Moglins who live there). Uses ALL the season's folk (not who is still home),
 *  so a recruit never changes the stall. */
export function stallStock(s: Settlement, folk: readonly Folk[]): WareKey[] {
  const out = withShelf(TRADE_BONUS[settlementTrade(s)])
  for (const f of folk) { const k = PROFESSION_STALL[f.profession]; if (k && !out.includes(k)) { out.push(k); break } }
  return out
}

/** The season's free names: every slot of the season's name order no Moglin of any settlement holds, minus the reserved names
 *  and the spares handed to folk whose drawn name was reserved (settlement-folk.ts › seasonRoster owns the bookkeeping). */
export function freeNames(season: number): string[] { return seasonRoster(season).free }

// ── M112 s3: THE CAMP'S THREE STALLS (gleaner.ts › campStalls says where; stock = Jin's, canon: shimmer-folds-settlements.md) ──
// Each stall is a stall-only post like Gleaner's: a Settlement with no folk (settlement-folk.ts › folkOf), no map dot, no road.
// The camp gathers every trade's goods (Gleaner's signed line: "All of us gather there"), and only the camp sells the salve.
/** what each camp stall sells (Jin's): the camp's own find first. M112 s4: s3's two rows kept as they were (Alex 11-30) and a
 *  third row each: the Brewer's Mana Elixir, the Well-minder's Dewdrop, the Cook's Simple Spirit Meal. */
export const CAMP_STOCK: readonly (readonly WareKey[])[] = [['apothecary', 'saptapper', 'brewer'], ['rinner', 'carpenter', 'wellminder'], ['digger', 'apothecary', 'cook']]
/** M112 s3 graded stock: each camp stall's FOURTH row is a graded pick that turns over on the stock tick (one game day, the
 *  nodes' GAME_DAY_MS). The stalls stand 2 apart in this ring, so on any tick the three show three different picks, and every
 *  pick comes round in a full turn. Read off the wall clock, so every device sees the same stall at the same time. */
export const GRADED_PICKS: readonly WareKey[] = ['apothecary_c', 'apothecary_b', 'brewer_c', 'brewer_b', 'cook_c', 'cook_b']
export const STOCK_TICK_MS = 64 * 60 * 1000   // = nodes.ts GAME_DAY_MS (burr-grades.test.ts pins it; not imported: nodes pulls the Wilds)
export const stockTick = (now: number) => Math.floor(now / STOCK_TICK_MS)
export const campStock = (k: number, tick: number): WareKey[] => [...CAMP_STOCK[k], GRADED_PICKS[(((tick + 2 * k) % GRADED_PICKS.length) + GRADED_PICKS.length) % GRADED_PICKS.length]]
const CAMP_ID = /^burr-camp-(\d)$/
export const isCampPost = (id: string | undefined) => !!id && CAMP_ID.test(id)
export const CAMP_POSTS: readonly Settlement[] = campStalls().map((c, k) => ({ id: `burr-camp-${k}`, name: CAMP_LABEL, x: c.x, z: c.z, biome: 'meadow' as const }))

/** The Burrfolk keeping the stall in a settlement this season (none in the Glade: Gleaner is s2). Same on every device. */
export function burrfolkOf(s: Settlement, season: number, folk: readonly Folk[] = folkOf(s, season), now: number = Date.now()): Burrfolk | null {
  if (s.id === GLADE_ID) return null
  const ck = CAMP_ID.exec(s.id)
  // camp keepers go by their kind's name: the season's free names already belong to the settlement stalls and added folk
  if (ck) return { id: `burr:camp:${ck[1]}`, name: BURR_KIND, home: s.id, stock: withShelf(campStock(Number(ck[1]), stockTick(now))) }   // s3: + the graded pick of this tick; M382: + the shelf
  if (s.id === GLEANER_POST.id) { const g = gleanerOf(); return { ...g, stock: withShelf(g.stock) } }   // s2: Gleaner (owner-only post until M70 ships: gleaner.ts); M382: + the shelf
  const idx = Number(/-(\d+)$/.exec(s.id)?.[1] ?? 0), free = freeNames(season)
  // a season whose folk use nearly the whole pool leaves fewer free names than stalls: those stall-keepers go by their kind's
  // name (canon's word) rather than share a living speaker's (canon: two living speakers never share a name). Pool = Magii's.
  const name = (ADDED_SETTLEMENT_ID.test(s.id) ? undefined : free[idx]) ?? BURR_KIND   // M237 s2: an owner-added settlement's folk hold the spares past free[10]
  return { id: `burr:${season}:${s.id}`, name, home: s.id, stock: stallStock(s, folk) }
}

/** Where the stall stands: in the green, opposite the signpost (network-scene.tsx's SettlementModel: signpost at local (7, 10)),
 *  out past where the folk stand (folk-spots.ts: local z <= 9), well inside the lots' ring (settlement-lots.ts: >= 20 m). */
export const STALL_LOCAL = { x: -8, z: 12.5 }
export function stallSpot(s: Settlement): { x: number; z: number; yaw: number } {
  if (s.id === GLEANER_POST.id) return { x: s.x, z: s.z, yaw: Math.atan2(-300 - s.x, 300 - s.z) }   // the post IS the stall, facing the arrival
  const ck = CAMP_ID.exec(s.id); if (ck) { const c = campStalls()[Number(ck[1])]; return { x: c.x, z: c.z, yaw: c.yaw } }   // s3: the camp's stall IS the post
  const turn = settlementTurn(s), c = Math.cos(turn), sn = Math.sin(turn), { x: lx, z: lz } = STALL_LOCAL
  return { x: s.x + lx * c + lz * sn, z: s.z - lx * sn + lz * c, yaw: turn }   // faces out from the knoll, as the folk do
}

/** One sale. Refused (nothing changes) when the bag is short of dewls or has no room for the ware. No coin, no swaps. */
export function buyWare(inv: Inv, key: WareKey): { ok: true; inv: Inv } | { ok: false; why: 'short' | 'full' } {
  const { price, product } = WARES[key]
  const less = take(inv, DEWL, price); if (!less) return { ok: false, why: 'short' }
  const r = give(less, product.id, product.n)
  return r.left > 0 ? { ok: false, why: 'full' } : { ok: true, inv: r.inv }
}

/** ★ SIGNED (Alex, athernyx b3dc505): CANON/game/shimmer-lines-batch-2026-11-23c.md › C, MAIN (lines-batch-23c.test.ts);
 *  swap + short = batch 11-25b › C (SIGNED 0c9415c; burrfolk.test.ts). 1 dewl is singular (dewl.ts).
 *  The Burrfolk's spoken lines are SIGNED too: BURRFOLK_BARKS below. */
const nm = (id: string) => itemDef(id).name
export const BURR_LABEL = {
  look: 'Have a look',
  swap: (k: WareKey) => `${nm(WARES[k].product.id)} · ${dewls(WARES[k].price)}`,
  done: (k: WareKey) => `${nm(WARES[k].product.id)} · in your bag`,
  short: (k: WareKey) => `You need ${dewls(WARES[k].price)} for the ${nm(WARES[k].product.id)}.`,
  full: (k: WareKey) => `Your bag is full. Make room for the ${nm(WARES[k].product.id)}.`,
} as const

/** ★ SIGNED (Alex, athernyx 2ac7da7): CANON/game/shimmer-lines-batch-2026-11-23b.md › D5, word for word (burrfolk.test.ts reads
 *  the canon file); stall = batch 11-25b › B. The speaker label is the Burrfolk's own pooled name. s1 wires greet / stall / leave; idle (in earshot) and
 *  newstock (stock changed since the last visit) are here for s2 (stock does not change yet). */
export const BURRFOLK_BARKS = {
  greet: 'Wares from all over. Have a look.',
  stall: 'No coin, only dewls. Take your time.',
  idle: "Pack's heavy and the day is young.",
  newstock: 'Something new in the pack. It followed me here.',
  leave: "Mind the road. I'll be here.",
} as const

// ── M112 s3: the two bark TRIGGERS s1 left for later (the lines above are signed; only WHEN they play is new) ────────────────
/** idle: called once as the keeper walks into earshot of a stall, then not again until they have walked well away */
export const EARSHOT = 7, EARSHOT_OUT = 14
export function idleDue(armed: Map<string, boolean>, id: string, dist: number): boolean {
  if (dist > EARSHOT_OUT) { armed.set(id, true); return false }
  if (dist > EARSHOT || armed.get(id) === false) return false
  armed.set(id, false); return true
}
/** newstock: the stall's stock is not what this keeper saw there last (a first sight is not new). Per keeper, per stall. */
export const BURR_SEEN_KEY = 'open.burrSeen.v1'
export type BurrSeen = Record<string, string>
export const stockSig = (stock: readonly WareKey[]) => stock.join(',')
export function isNewStock(seen: BurrSeen, b: Burrfolk): boolean { const was = seen[b.home]; return was !== undefined && was !== stockSig(b.stock) }
export const sawStock = (seen: BurrSeen, b: Burrfolk): BurrSeen => ({ ...seen, [b.home]: stockSig(b.stock) })
export function parseSeen(v: unknown): BurrSeen {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => typeof x === 'string')) as BurrSeen
}
export function loadSeen(): BurrSeen { try { return parseSeen(JSON.parse(localStorage.getItem(keeperKey(BURR_SEEN_KEY)) ?? 'null')) } catch { return {} } }
export function saveSeen(s: BurrSeen) { try { localStorage.setItem(keeperKey(BURR_SEEN_KEY), JSON.stringify(s)) } catch { /* private window: this page only */ } }
