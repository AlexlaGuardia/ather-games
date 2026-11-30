// Spirit state machine and core types
import { EVOLUTION_THRESHOLDS, INFUSION_CAPS, STAT_CAPS } from './evolution-config'

export type SpiritState = 'idle' | 'wander' | 'eat' | 'sleep' | 'pet' | 'happy'
export type Species = 'fox' | 'axolotl' | 'water-bear' | 'turtle' | 'owl' | 'frog' | 'firefly' | 'rabbit' | 'hummingbird' | 'bat'
export type Direction = 'up' | 'down' | 'left' | 'right' | 'upleft' | 'upright' | 'downleft' | 'downright'
export type Temperament = 'bold' | 'calm' | 'swift' | 'sturdy' | 'bright' | 'neutral'
export type Element = 'base' | 'mana' | 'storm' | 'earth' | 'water'
export type Variant = 'base'  // visual palette variant — expand as Alex paints shinies etc.

// Infusion HVs — alchemy-driven, determines evolution path
export interface Infusions {
  mana: number    // 0-9 per element
  storm: number
  earth: number
  water: number
}

export const MAX_INFUSIONS_TOTAL = INFUSION_CAPS.totalCap
export const MAX_INFUSIONS_PER_ELEMENT = INFUSION_CAPS.perElementCap

export function createInfusions(): Infusions {
  return { mana: 0, storm: 0, earth: 0, water: 0 }
}

export function infusionTotal(inf: Infusions): number {
  return inf.mana + inf.storm + inf.earth + inf.water
}

/** Apply one infusion point. Returns false if at cap. */
export function addInfusion(inf: Infusions, element: Exclude<Element, 'base'>): boolean {
  if (infusionTotal(inf) >= MAX_INFUSIONS_TOTAL) return false
  if (inf[element] >= MAX_INFUSIONS_PER_ELEMENT) return false
  inf[element]++
  return true
}

/** Get the dominant infusion element, or null if no infusions / tied. */
export function dominantInfusion(inf: Infusions): Exclude<Element, 'base'> | null {
  const entries: [Exclude<Element, 'base'>, number][] = [
    ['mana', inf.mana], ['storm', inf.storm], ['earth', inf.earth], ['water', inf.water],
  ]
  const sorted = entries.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  if (sorted.length === 0) return null
  if (sorted.length > 1 && sorted[0][1] === sorted[1][1]) return null  // tied
  return sorted[0][0]
}

// Temperament stat modifiers (multiplier for relevant stats)
// Bold: +combat -show, Calm: +show -combat, Swift: +racing -guard
// Sturdy: +guard -racing, Bright: +curiosity growth, Neutral: no modifier
export const TEMPERAMENTS: Temperament[] = ['bold', 'calm', 'swift', 'sturdy', 'bright', 'neutral']

// Species display names — Athernyx canon names (internal codes stay as identifiers)
export const SPECIES_NAMES: Record<Species, string> = {
  fox: 'Vulnyx',
  axolotl: 'Manalotl',
  'water-bear': 'Dewbear',
  turtle: 'Shellmere',
  owl: 'Athowl',
  frog: 'Croakling',
  firefly: 'Luminara',
  rabbit: 'Lepara',
  hummingbird: 'Hovari',
  bat: 'Noctyx',
}

/** Get the Athernyx display name for a species code */
export function speciesDisplayName(species: Species): string {
  return SPECIES_NAMES[species] ?? species
}

// Species favorite fruits
export const FAVORITE_FRUIT: Record<Species, string> = {
  fox: 'sunfruit',
  axolotl: 'moonberry',
  'water-bear': 'stonemelon',
  turtle: 'stonemelon',
  owl: 'moonberry',
  frog: 'dewdrop',
  firefly: 'sunfruit',
  rabbit: 'moonberry',
  hummingbird: 'sunfruit',
  bat: 'dewdrop',
}

// XP required per level (quadratic curve, ~100 XP for level 2, scaling up)
export function xpForLevel(level: number): number {
  return Math.floor(80 * level + 20 * level * level)
}

// Form stage derived from level
export type FormStage = 'base' | 'second' | 'awakened'
export function formStage(level: number): FormStage {
  if (level >= EVOLUTION_THRESHOLDS.awakenedFormLevel) return 'awakened'
  if (level >= EVOLUTION_THRESHOLDS.secondFormLevel) return 'second'
  return 'base'
}

/** Stat ceiling for a given form stage */
export function statCap(stage: FormStage): number {
  return STAT_CAPS[stage]
}

// Element UI colors (canon: style guide section 2.3)
export const ELEMENT_COLORS: Record<Element, string> = {
  base: '#d4a843',
  mana: '#9a6aaa',
  storm: '#4a6aaa',
  earth: '#8a6a3a',
  water: '#3a7a7a',
}

// Non-base elements for iteration
export const ELEMENTS: Exclude<Element, 'base'>[] = ['mana', 'storm', 'earth', 'water']

// Second form names — canon morpheme grid (world/spirits-species.md "The 40 Second Forms", ruled 2026-06-22).
// Matches the grimoire manifest (public/grimoire/spirits.json). Element morphemes: Mana=-ara/Aur-/Lume-/Myst-,
// Storm=Volt-/-arc, Earth=Crag-/Mesa-/-ore/Obsid-, Water=Tide-/Mar-/-ix.
export const SECOND_FORM_NAMES: Record<Species, Record<Exclude<Element, 'base'>, string>> = {
  fox:         { mana: 'Vulnara',  storm: 'Vulnarc',  earth: 'Vulnore',  water: 'Vulnix' },
  axolotl:     { mana: 'Aurlotl',  storm: 'Arclotl',  earth: 'Craglotl', water: 'Marlotl' },
  owl:         { mana: 'Mystowl',  storm: 'Voltowl',  earth: 'Cragowl',  water: 'Tideowl' },
  frog:        { mana: 'Croakara', storm: 'Croakarc', earth: 'Croakore', water: 'Croakrill' },
  firefly:     { mana: 'Luminel',  storm: 'Luminarc', earth: 'Luminore', water: 'Luminix' },
  rabbit:      { mana: 'Lepaura',  storm: 'Leparc',   earth: 'Lepore',   water: 'Lepnix' },
  'water-bear': { mana: 'Lumebear', storm: 'Voltbear', earth: 'Cragbear', water: 'Tidebear' },
  hummingbird: { mana: 'Lumari',   storm: 'Voltari',  earth: 'Obsidari', water: 'Tidari' },
  turtle:      { mana: 'Aurmere',  storm: 'Voltmere', earth: 'Mesamere', water: 'Tidemere' },
  bat:         { mana: 'Noctara',  storm: 'Noctarc',  earth: 'Noctore',  water: 'Noctix' },
}

// BETA M244 (sheet 1): the AWAKENED (third) forms locked so far, by second form and branch. Canon: CANON/world/spirits-species.md
// › Awakened Form ("Locked so far — Vulnyx › Vulnara (Mana), #001–004", Magii 8c0dd01) + the stage-3 ledger (assets/stage3/
// grimoire-ledger-stage3.json locks 1-4); the test reads both. OWNER PREVIEW ONLY (the /dev gallery): no evolution rule, no player text.
export type AwakenedBranch = 'champion' | 'virtuoso' | 'ace' | 'enigma'
export const AWAKENED_BRANCHES: readonly AwakenedBranch[] = ['champion', 'virtuoso', 'ace', 'enigma']
export const AWAKENED_NAMES: Readonly<Partial<Record<string, Readonly<Record<AwakenedBranch, string>>>>> = {
  vulnara: { champion: 'Vulnarok', virtuoso: 'Vulnalys', ace: 'Vulnavex', enigma: 'Vulnamyr' },
  // M244 sheet 2: Vulnarc (Storm), canon spirits-species.md 'Named — Vulnyx › Vulnarc (Storm)' (Magii a00621e, Alex 11-27); art pending lock
  vulnarc: { champion: 'Vulnarkor', virtuoso: 'Vulnarcelle', ace: 'Arcvex', enigma: 'Vulnarceth' },
  // M244 sheet 3: Vulnore (Earth), canon spirits-species.md 'Named — Vulnyx › Vulnore (Earth)' (Alex 11-27; art LOCKED-AFK athernyx 3501ec6)
  vulnore: { champion: 'Orethar', virtuoso: 'Vulnoraya', ace: 'Vulnoris', enigma: 'Vulnorun' },
  // M244 sheet 4: Vulnix (Water), canon spirits-species.md 'Named — Vulnyx › Vulnix (Water)' (Alex 11-27; art LOCKED-AFK athernyx 3501ec6)
  vulnix: { champion: 'Vulnitar', virtuoso: 'Marelle', ace: 'Vulnisk', enigma: 'Vulnixeth' },
  // M244 sheet 5: Luminel (Mana), canon spirits-species.md 'Named, the Luminara line' (Alex 11-28; art LOCKED-AFK athernyx #017-020)
  luminel: { champion: 'Luminok', virtuoso: 'Lumilys', ace: 'Lumivex', enigma: 'Elhae' },
  // M244 sheet 6: Luminarc (Storm), canon spirits-species.md 'Named, the Luminara line' (Alex 11-28; art LOCKED-AFK athernyx #021-024)
  luminarc: { champion: 'Luminthar', virtuoso: 'Lumicelle', ace: 'Arcet', enigma: 'Lumiceth' },
  // M244 sheet 7: Luminore (Earth), canon spirits-species.md 'Named, the Luminara line' (art LOCKED athernyx #029-032): the egg's break-out
  luminore: { champion: 'Orebrak', virtuoso: 'Lumoraya', ace: 'Lumorvex', enigma: 'Lumorun' },
  // M244 sheet 9: Luminix (Water), canon spirits-species.md 'Named, the Luminara line' (art LOCKED athernyx #045-048): the egg's break-out
  luminix: { champion: 'Lumixok', virtuoso: 'Marisse', ace: 'Lumixis', enigma: 'Lumixeth' },
  // M244 sheet 8: Mystowl (Mana), canon spirits-species.md 'Named, the Athowl line' (Alex 11-28; art LOCKED-AFK athernyx #053-056)
  mystowl: { champion: 'Mystowk', virtuoso: 'Mystowelle', ace: 'Mystowis', enigma: 'Mysteth' },
  // M244 sheet 9b: Croakarc (Storm), canon spirits-species.md 'Croakarc (Storm)' (art LOCKED athernyx #025-028; hub yay 11-28)
  croakarc: { champion: 'Croakarkor', virtuoso: 'Croakarielle', ace: 'Arcvik', enigma: 'Croakarcun' },
  // M244 sheet 11: Croakara (Mana), canon spirits-species.md 'Croakara (Mana)' (art LOCKED athernyx #033-036; hub yay 11-28)
  croakara: { champion: 'Croakgulp', virtuoso: 'Croakalys', ace: 'Croakavis', enigma: 'Araeth' },
  // M244 sheet 12: Croakore (Earth), canon spirits-species.md 'Croakore (Earth)' (art LOCKED athernyx #037-040; hub yay 11-28)
  croakore: { champion: 'Oregrak', virtuoso: 'Croakorelle', ace: 'Croakoris', enigma: 'Croakormyr' },
  // M244 sheet 12b: Croakrill (Water), canon spirits-species.md 'Croakrill (Water)' (art LOCKED athernyx #041-044; hub yay 11-28)
  croakrill: { champion: 'Croakrillok', virtuoso: 'Rillesse', ace: 'Croakrillvex', enigma: 'Croakrilleth' },
  // M244 sheet 13: Tideowl (Water), canon spirits-species.md 'Named, the Athowl line' (art LOCKED athernyx #073-076; hub yay 11-28)
  tideowl: { champion: 'Tidowrok', virtuoso: 'Tidelle', ace: 'Tidowsk', enigma: 'Tidowmyr' },
  // M244 sheet 14: Mesamere (Earth), canon spirits-species.md 'Mesamere (Earth)' (art LOCKED athernyx #049-052; hub yay 11-28)
  mesamere: { champion: 'Mesathar', virtuoso: 'Mesamelle', ace: 'Mesamis', enigma: 'Mesamun' },
  // M244 sheet 15: Arclotl (Storm), canon spirits-species.md 'Arclotl (Storm)' (art LOCKED athernyx #081-084; hub yay 11-28)
  arclotl: { champion: 'Arclotar', virtuoso: 'Arclelle', ace: 'Arcis', enigma: 'Arclun' },
  // M244 sheet 15b: Aurmere (Mana), canon spirits-species.md 'Aurmere (Mana)' (art LOCKED athernyx #057-060)
  aurmere: { champion: 'Aurmerok', virtuoso: 'Aurmelys', ace: 'Aurmevex', enigma: 'Aurhael' },
  // M244 sheet 16: Craglotl (Earth), canon spirits-species.md 'Craglotl (Earth)' (art LOCKED athernyx #085-088)
  craglotl: { champion: 'Cragkor', virtuoso: 'Craglaya', ace: 'Craglix', enigma: 'Craglomyr' },
  // M244 sheet 17: Voltmere (Storm), canon spirits-species.md 'Voltmere (Storm)' (art LOCKED athernyx #077-080)
  voltmere: { champion: 'Voltmerkor', virtuoso: 'Voltmeraya', ace: 'Voltvis', enigma: 'Voltmeth' },
  // M244 sheet 10: Voltowl (Storm), canon spirits-species.md 'Named, the Athowl line' (art LOCKED athernyx #065-068)
  voltowl: { champion: 'Voltowrak', virtuoso: 'Voltowaya', ace: 'Voltwis', enigma: 'Voltoweth' },
  // M244 sheet 20: Noctara (Mana), canon spirits-species.md 'Named, the Noctyx line' (art LOCKED athernyx #145-148)
  noctara: { champion: 'Noctarok', virtuoso: 'Noctaralys', ace: 'Noctavex', enigma: 'Aethun' },
  // M244 sheet 21: Noctarc (Storm), canon spirits-species.md 'Named, the Noctyx line' (art LOCKED athernyx #149-152)
  noctarc: { champion: 'Noctarkor', virtuoso: 'Noctarcelle', ace: 'Keravis', enigma: 'Noctarceth' },
  // M244 sheet 11: Tidemere (Water), canon spirits-species.md 'Tidemere (Water)' (art LOCKED athernyx #061-064; hub yay 11-28)
  tidemere: { champion: 'Tidemok', virtuoso: 'Tidessa', ace: 'Tidemerk', enigma: 'Tidemyr' },
  // M244 sheet 18: Marlotl (Water), canon spirits-species.md 'Marlotl (Water)' (art LOCKED athernyx #089-092)
  marlotl: { champion: 'Marlothar', virtuoso: 'Marnami', ace: 'Marlivex', enigma: 'Marleth' },
  // M244 sheet 19: Lumari (Mana), canon spirits-species.md 'Named, the Hovari line' (art LOCKED athernyx #129-132)
  lumari: { champion: 'Lumarkor', virtuoso: 'Lumarelle', ace: 'Lumaris', enigma: 'Sylun' },
  // M244 sheet 22: Voltari (Storm), canon spirits-species.md 'Named, the Hovari line' (art LOCKED athernyx #133-136, Magii #19164)
  voltari: { champion: 'Voltarok', virtuoso: 'Voltarelle', ace: 'Fulvex', enigma: 'Voltareth' },
  // M244 sheet 23: Obsidari (Earth), canon spirits-species.md 'Named, the Hovari line' (art LOCKED athernyx #137-140, Magii #19164)
  obsidari: { champion: 'Geothar', virtuoso: 'Obsidaya', ace: 'Obsidis', enigma: 'Obsidmyr' },
  // M244 sheet 24: Tidari (Water), canon spirits-species.md 'Named, the Hovari line' (art LOCKED athernyx #141-144, Magii #19164)
  tidari: { champion: 'Tidarok', virtuoso: 'Nimbelle', ace: 'Tidarvex', enigma: 'Tidareth' },
  // M244 sheet 25: Noctore (Earth), canon spirits-species.md 'Named, the Noctyx line' (art LOCKED athernyx #153-156, Magii #19164)
  noctore: { champion: 'Petrakor', virtuoso: 'Noctorelle', ace: 'Noctoris', enigma: 'Noctormyr' },
  // M244 sheet 26: Noctix (Water), canon spirits-species.md 'Named, the Noctyx line' (art LOCKED athernyx #157-160, Magii #19164)
  noctix: { champion: 'Noctithar', virtuoso: 'Undelle', ace: 'Noctivex', enigma: 'Noctixeth' },
  // M244 sheet 27: Lumebear (Mana), canon spirits-species.md 'Named, the Dewbear line' (art LOCKED athernyx #113-116, Magii #19149): the cocoon's break-out
  lumebear: { champion: 'Lumebrak', virtuoso: 'Lumebaya', ace: 'Lumebis', enigma: 'Lumun' },
  // M244 sheet 31: Tidebear (Water), same canon line (art LOCKED athernyx #093-096, Alex 'yes x 24' ad52199); Hibernyx = the pure Virtuoso (ruled 2026-07-05)
  tidebear: { champion: 'Tidebrok', virtuoso: 'Hibernyx', ace: 'Tidebvex', enigma: 'Tidebmyr' },
  // M244 sheet 34: Cragbear (Earth), same canon line (art LOCKED athernyx #105-108, Alex 'yes x 24' ad52199); Cragmok = the pure Champion
  cragbear: { champion: 'Cragmok', virtuoso: 'Cragbelle', ace: 'Cragbris', enigma: 'Cragbeth' },
  // M244 sheet 33: Voltbear (Storm), same canon line (art LOCKED athernyx #101-104, Alex 'yes x 24' ad52199); Voltik = the pure Ace
  voltbear: { champion: 'Voltbrok', virtuoso: 'Voltbelle', ace: 'Voltik', enigma: 'Voltbeth' },
  // M244 sheet 32: Cragowl (Earth), canon spirits-species.md 'Named, the Athowl line' (art LOCKED athernyx #069-072, Alex 'yes x 24' ad52199); Cragrend = the pure Champion
  cragowl: { champion: 'Cragrend', virtuoso: 'Cragowenne', ace: 'Cragowvex', enigma: 'Cragowun' },
  // M244 sheet 28: Aurlotl (Mana), canon spirits-species.md 'Aurlotl (Mana)' (art LOCKED athernyx #117-120, Magii #19149; Aureth picked by Alex 11-28)
  aurlotl: { champion: 'Aurlok', virtuoso: 'Aurlysse', ace: 'Aurlis', enigma: 'Aureth' },
  // M244 sheet 29: Lepnix (Water), canon spirits-species.md 'Named, the Lepara line' (art LOCKED athernyx #121-124, Magii #19149; Lepnixeth picked by Alex 11-28)
  lepnix: { champion: 'Lepnithar', virtuoso: 'Maraya', ace: 'Lepnivex', enigma: 'Lepnixeth' },
  // M244 sheet 30: Leparc (Storm), canon spirits-species.md 'Named, the Lepara line' (art LOCKED athernyx #125-128, Magii #19149; Leparceth picked by Alex 11-28)
  leparc: { champion: 'Leparkor', virtuoso: 'Leparaya', ace: 'Brontis', enigma: 'Leparceth' },
  // M244 sheet 35: Lepaura (Mana), canon spirits-species.md 'Named, the Lepara line' (art LOCKED athernyx #097-100, Alex 'yes x 24' ad52199); Aurun = the pure Enigma
  lepaura: { champion: 'Lepaurok', virtuoso: 'Lepaurelle', ace: 'Lepauris', enigma: 'Aurun' },
  // M244 sheet 36: Lepore (Earth), canon 'Named, the Lepara line' (art LOCKED athernyx #109-112, Alex 'yes x 24' ad52199); Terrok = the pure Champion
  lepore: { champion: 'Terrok', virtuoso: 'Leporelle', ace: 'Leporis', enigma: 'Lepormyr' },
}

/** Get second form name, or null if base element */
export function getSecondFormName(species: Species, element: Element): string | null {
  if (element === 'base') return null
  return SECOND_FORM_NAMES[species]?.[element] ?? null
}
/** M200 (play-M203 find): a spirit's NAME as the keeper sees it: her second-form name once her element is set, else her
 *  species name (Vulnyx -> Vulnore after she evolves by earth). An unset / 'base' / unknown element = the base name. */
export function spiritFormName(species: Species, element?: Element | null): string {
  return (element && element !== 'base' ? SECOND_FORM_NAMES[species]?.[element] : undefined) ?? SPECIES_NAMES[species]
}

// Generate random seed values (IVs equivalent, 0-31 per stat)
function randomSeeds(): number[] {
  return Array.from({ length: 6 }, () => Math.floor(Math.random() * 32))
}

export interface Spirit {
  id: string
  species: Species
  name: string
  state: SpiritState
  stateTimer: number        // ticks remaining in current state
  x: number                 // pixel position
  y: number
  targetX: number | null    // pixel target for movement
  targetY: number | null
  direction: Direction
  animFrame: number
  animTimer: number
  blinkTimer: number        // ticks until next blink (0-2 = blinking)

  // Stats
  level: number             // 1-100
  xp: number                // current XP toward next level
  seeds: number[]           // 6 IVs (0-31), permanent individuality
  temperament: Temperament  // personality modifier
  variant: Variant          // visual palette (from bloom RNG — 'base', 'shiny', etc.)
  element: Element          // evolution form (set at level 34 by dominant infusion)
  infusions: Infusions      // HVs — alchemy-driven, 11 total cap, 9 per element
  happiness: number         // 0-255 hidden stat
  bond: number              // 0-255 hidden stat

  // Wounds — persists BETWEEN fights, which is the whole point (heal it or grind for potions).
  // A FRACTION of maxHp, never an absolute: maxHp grows with level and the arena scales it by
  // HP_MULT, a live pacing knob that has already moved once (1.8 -> 2.4). Storing absolutes
  // would mean the next pacing retune silently wounds or heals every spirit in every save.
  // 1 = untouched, 0 = downed.
  hpFrac: number

  // Fruit boost
  fruitBoostUntil: number   // timestamp (ms) when boost expires, 0 = no boost

  // Equipment
  heldItem?: string         // held item ID (from held-items.ts), one per spirit

  // Party/bank
  // true = at your side (max 5), false = elsewhere in your garden.
  // ⚠ NOT "stored in a bank", which is what this said until 2026-08-12. CANON/glossary.md rules it
  // outright: "there is no spirit-bank, box or depot anywhere in the Ather, because a keeper knows
  // spirits, never stores them." The MECHANIC — an active subset of a larger roster — was always
  // right; only the word was wrong, and a wrong word in a shared type is how it reaches a HUD.
  inParty: boolean

}

export function createSpirit(species: Species, name: string, tileX: number, tileY: number): Spirit {
  return {
    id: `${species}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    species,
    name,
    state: 'idle',
    stateTimer: 30 + Math.floor(Math.random() * 30),
    x: tileX * 16,
    y: tileY * 16,
    targetX: null,
    targetY: null,
    direction: 'down',
    animFrame: 0,
    animTimer: 0,
    blinkTimer: 45 + Math.floor(Math.random() * 30),

    level: EVOLUTION_THRESHOLDS.bloomLevel,  // blooms at 3, not 1 — its learnset starts here
    xp: 0,
    seeds: randomSeeds(),
    temperament: TEMPERAMENTS[Math.floor(Math.random() * TEMPERAMENTS.length)],
    variant: 'base',
    element: 'base',
    infusions: createInfusions(),
    happiness: 128,
    bond: 0,
    hpFrac: 1,
    fruitBoostUntil: 0,
    inParty: true,
  }
}

export interface XPResult {
  leveled: boolean
  evolved: FormStage | null  // set when crossing a form threshold
}

/** Add XP to a spirit and handle level-ups. Returns level-up and evolution info. */
export function addXP(spirit: Spirit, amount: number): XPResult {
  let leveled = false
  let evolved: FormStage | null = null
  const prevStage = formStage(spirit.level)
  spirit.xp += amount

  while (spirit.level < EVOLUTION_THRESHOLDS.maxLevel) {
    const needed = xpForLevel(spirit.level)
    if (spirit.xp >= needed) {
      spirit.xp -= needed
      spirit.level++
      leveled = true
      // Happiness boost on level up
      spirit.happiness = Math.min(255, spirit.happiness + 5)
    } else {
      break
    }
  }

  if (spirit.level >= EVOLUTION_THRESHOLDS.maxLevel) {
    spirit.xp = 0
  }

  // ── ★ WHAT THIS CALL ANNOUNCES, AND WHAT IT DELIBERATELY DOES NOT (2026-08-18, #262 slice ④) ──
  // `evolved` is an EDGE: "crossing this level is the moment something became true". It is read by
  // the rewards screen to mark a row, and an edge is right for that — a fight report says what
  // happened during the fight.
  //
  // ★★ IT NO LONGER ANNOUNCES A SECOND FORM THE SPIRIT CANNOT TAKE. This branch used to fire on any
  // crossing of 34 with `element === 'base'`, on the premise in its own old comment — *"player picks
  // element during evolution"*. Canon deleted that premise: the form is set by DOMINANT INFUSION, so
  // a spirit crossing 34 with no infusions or a tie has no form to take. Announcing one anyway is
  // precisely the failure `game/alchemy.md` names — *"the build announces 'ready to evolve!' and
  // then nothing happens."*
  //
  // ⚠ AND AN EDGE IS NOT THE SOURCE OF TRUTH FOR WHETHER A SPIRIT MAY EVOLVE — `pendingEvolution`
  // is, because it is a STANDING condition. A spirit that crosses 34 un-infused is owed a form later,
  // when the pour arrives, and no edge on this function will ever fire again for it. Do not rebuild
  // the eligibility test here; ask that one.
  const newStage = formStage(spirit.level)
  if (newStage !== prevStage) {
    if (newStage === 'second' && spirit.element === 'base' && dominantInfusion(spirit.infusions)) evolved = 'second'
    // Awakened needs a form already taken. It has no branch data yet — see spirits/evolution.ts.
    else if (newStage === 'awakened' && spirit.element !== 'base') evolved = 'awakened'
  }

  return { leveled, evolved }
}

/** Check if fruit boost is currently active */
export function hasFruitBoost(spirit: Spirit): boolean {
  return spirit.fruitBoostUntil > Date.now()
}

/** Apply fruit boost (5 minutes) */
export function applyFruitBoost(spirit: Spirit): void {
  spirit.fruitBoostUntil = Date.now() + 5 * 60 * 1000
}

// =============================================================
// Planted Seeds — growth timer entities on the world map
// =============================================================

export const GROWTH_DURATION = 10 * 60 * 1000  // 10 minutes in ms

export interface PlantedSeed {
  id: string
  species: Species
  tileX: number
  tileY: number
  zoneId: string
  plantedAt: number       // Date.now() timestamp
  growthDuration: number  // ms (default GROWTH_DURATION)
}

export type GrowthPhase = 0 | 1 | 2 | 3  // seed | sprout | bud | bloom

/** Get current growth phase (0-3) based on elapsed time */
export function getGrowthPhase(planted: PlantedSeed): GrowthPhase {
  const progress = Math.min(1, (Date.now() - planted.plantedAt) / planted.growthDuration)
  if (progress < 0.25) return 0
  if (progress < 0.5) return 1
  if (progress < 0.75) return 2
  return 3
}

/** Check if growth timer has completed */
export function isReadyToHatch(planted: PlantedSeed): boolean {
  return Date.now() - planted.plantedAt >= planted.growthDuration
}

/** Create a new planted seed entity */
export function createPlantedSeed(species: Species, tileX: number, tileY: number, zoneId: string): PlantedSeed {
  return {
    id: `planted-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    species,
    tileX,
    tileY,
    zoneId,
    plantedAt: Date.now(),
    growthDuration: GROWTH_DURATION,
  }
}
