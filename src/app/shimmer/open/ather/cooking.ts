// THE COOKING ROOM'S HEARTH + THE SMOKEHOUSE (2026-11-17, play / Jin 30bbef32). Pure data, like furniture.ts:
// inventory.ts reads it to make the bag rows, so this file imports types only.
//
// Canon:
//  · THE HEARTH ROASTS (world/cuisine.md › THE ATHER HEARTH, ruled 09-15): open coals, no vessel. Its first dish is a rinn,
//    1 rinn → 1 roast rinn, and the tier-1 rinn is Shimmerscale ("basic food"). Glowfin + Moonkoi are SPIRIT food and stay
//    raw: never a roast row. The dish is the keeper's, not a spirit's.
//  · THE SMOKEHOUSE (world/cuisine.md › THE SMOKEHOUSE, RULED 11-17): the Nyx-side shop selling farmed meat BY THE BUNDLE,
//    one name across the continent's towns. Farmed kinds only: Drifthorn, Tuskroot, Hearthwing eggs; never a follower
//    species. Meat crosses the gate as honest trade and roasts at an Ather hearth. The Ather grows no meat of its own.
//  · Jin's: stock, prices, bundle sizes, which towns, heal values, run times. Lark's: the lines (blurbs here await lark).
//
// ★ WHAT FOOD IS FOR (M234 s2, THE RECIPES SIT-DOWN 11-27, supersedes the 11-17 mid-fight heal): FOOD FEEDS SPIRITS,
//   POTIONS HEAL KEEPERS. Every hearth dish is fed to a garden spirit (spirit-dishes.ts); the keeper heals with potions only.
import { GRILLED_NIGHTBEAD_MANA_BLURB } from './lines-30b'
import { NIGHTBEAD_RAW_BLURB } from './lines-30c'
import type { Cost, Job } from './furniture'

export interface FoodDef { name: string; blurb: string }
/** Raw meat off the Smokehouse counter. Never eaten raw: it roasts first. */
export const MEATS: Readonly<Record<string, FoodDef>> = {
  drifthorn_cut: { name: 'Drifthorn Cut', blurb: 'Lean farmed meat from the continent, wrapped in waxed paper. It wants the hearth.' },
  tuskroot_cut: { name: 'Tuskroot Cut', blurb: 'A rich, fatty cut from a farmed Tuskroot. It roasts in its own fat.' },
  hearthwing_eggs: { name: 'Hearthwing Eggs', blurb: 'Speckled eggs, packed snug for the road. Set them in the coals.' },
}
/** M205: the staples the Trading Co. supplier sells (canon world/cuisine.md › Grains & Starches: Capgrain line 19, Rootbulb
 *  line 20; names + looks are canon, blurbs await @lark). Rootbulb is "roasted": it roasts at the hearth. Capgrain is flour for
 *  bread / porridge / stews: the hearth is open coals, no vessel (09-15), so it has no recipe yet (a later slice). */
export const STAPLES: Readonly<Record<string, FoodDef>> = {
  rootbulb: { name: 'Rootbulb', blurb: 'A knobby, starchy node with pale flesh. It roasts at the hearth.' },
  capgrain: { name: 'Capgrain', blurb: 'Dried, ground shelf-fungi caps, pale tan. Flour for bread and porridge.' },
}
/** What the hearth roasts. ★ M234 s2 (THE RECIPES SIT-DOWN, alchemy.md, Alex + Magii 11-27): FOOD FEEDS SPIRITS, POTIONS HEAL
 *  KEEPERS. A roast no longer heals the keeper: it is a SPIRIT DISH, fed to a garden spirit in her panel, and `bond` is what
 *  it gives her (spirit-dishes.ts, under the daily cap). A plain roast carries no infusion, so no element: bond only. Old saves:
 *  a roast in a bag keeps its id, it is simply a dish now. Bond numbers = Jin's (feel: Alex); blurbs = placeholders for @lark. */
export const FEED = 'Feed it to a garden spirit, in her panel.'
export const DISHES: Readonly<Record<string, FoodDef & { bond: number }>> = {
  roast_rinn: { name: 'Roast Rinn', blurb: `A Shimmerscale roasted over the coals. ${FEED}`, bond: 3 },
  roast_eggs: { name: 'Roast Eggs', blurb: `Hearthwing eggs done in the coals. ${FEED}`, bond: 2 },
  roast_drifthorn: { name: 'Roast Drifthorn', blurb: `Drifthorn roasted on the hearth. ${FEED}`, bond: 4 },
  roast_tuskroot: { name: 'Roast Tuskroot', blurb: `Tuskroot roasted in its own fat. ${FEED}`, bond: 5 },
  // M206: a fillet off the Rinnshop's Filet tab roasts too (names + blurbs await @lark)
  roast_shimmerscale_fillet: { name: 'Roast Shimmerscale Fillet', blurb: `A Shimmerscale fillet off the coals. ${FEED}`, bond: 3 },
  roast_ribboneel_fillet: { name: 'Roast Ribboneel Fillet', blurb: `Ribboneel roasted on the hearth. ${FEED}`, bond: 4 },
  roast_clickclaw_meat: { name: 'Roast Clickclaw', blurb: `Clickclaw meat done in the coals. ${FEED}`, bond: 3 },
  // M205: a Rootbulb off the Trading Co. supplier roasts
  roast_rootbulb: { name: 'Roast Rootbulb', blurb: `A rootbulb roasted in the coals. ${FEED}`, bond: 2 },
  // ★ M112 s4 (Magii #20482 RULED-AFK, athernyx 0e6a593): the SIMPLE SPIRIT MEAL, the Cook's product. Spirit food, no infusion,
  //   so no element and no Steep: bond only, like a roast. Recipe = canon (shimmer-skilling.md:638, Ather Wheat x2 + Shimmerscale)
  //   + Shard Salt (M312); bond = Jin's (canon "better than raw fruit"; a cooked roast gives 2-5). Blurb = placeholder, @lark.
  // blurb ★ SIGNED (Alex 11-30, CANON/game/shimmer-lines-batch-2026-11-30a.md › 4a MAIN, + FEED as every roast; cooking.test reads it)
  simple_spirit_meal: { name: 'Simple Spirit Meal', blurb: `Cooked plain, and spirits notice the effort. ${FEED}`, bond: 5 },
}

/** ★ M234 s2: THE FIRST DISH (canon, alchemy.md › THE RECIPES SIT-DOWN): **Grilled Rinn with Aqual Sauce** (Water), and its
 *  spicy variant with Fuli Powder crushed with **Firewort** at the Crusher Table (infusions.ts SPICE_MIXES), which adds a touch
 *  of Mana. `steep` = the element slots the dish fills on her bar, in order: a dish's element value VARIES, and three Water is
 *  her whole Water need (infusions.ts MEALS_FOR_FORM) in one meal ("one dish can fill a spirit's element"). A dish with
 *  MOONBERRY gives a little more bond (Magii 30d19fd), still under the daily cap. Element values + bond = Jin's (feel: Alex).
 *  Canon names: Grilled Rinn, Aqual Sauce, Fuli Powder, Firewort, Moonberry. The variant names are PLACEHOLDERS for @lark. */
export interface GrillDef extends FoodDef { in: readonly { id: string; n: number }[]; steep: readonly ('mana' | 'storm' | 'earth' | 'water')[]; bond: number; /** M204 s4: the hearth row's verb (default 'Grill') */ label?: string; /** M204 s4: its bag icon (default the Water meal's) */ icon?: string }
export const FIERY_SPICE = 'fiery_fuli_powder'
export const MOONBERRY = 'moonberry'
export const MOONBERRY_BOND = 3
/** ★ BETA M261 (Alex 11-28, world/cuisine.md › THE WILDS FRUIT ROSTER, locked): the four Wilds fruits. Fruit goes into a
 *  cooking recipe, or is fed RAW to a keeper's own spirit for a little bond (spirit-dishes.ts RAW_FRUIT_BOND); a cooked dish
 *  gives more. Each fruit grills into Grilled Rinn for the same "little more bond" Moonberry's dish gives (alchemy.md). */
export const SUNFRUIT = 'sunfruit', STONEMELON = 'stonemelon', GREENSCALE_FRUIT = 'greenscale'
/** ★ M112 s4 (Magii #20482 RULED-AFK): the DEWDROP (named NIGHTBEAD, below), a raw berry (cuisine.md:41, Sedge the Well-minder's product). A DISH
 *  INGREDIENT, no element; NOT one of the Wilds fruits (that roster is locked, and canon grows Dewdrop mortal-side), so it is
 *  never fed raw. Comes into the game from the Burrfolk camp's Well-minder stall (burrfolk.ts). What it adds = Jin's: grilled
 *  into Grilled Rinn it gives the same little more bond a fruit does. */
/*  ★ SUPERSEDED by Magii #20554/#20557 (RULED-AFK, athernyx 074b3c2, Alex's sets-of-four rule): Nightbead's element is MANA.
 *  Raw = a little bond like any fruit (spirit-dishes.ts dishOf); the element comes through a cooked dish (Grilled Rinn with
 *  Nightbead + a Mana slot, below; Nightbead Jam at the Cauldron Nook, infusions.ts PRESERVES). It grows WILD too: low creeping
 *  vines in the Wilds' shaded woods (forage.ts nightbeadSpots); the Well-minder still sells it. Still not in FRUITS (that list
 *  is the four-fruit roster the planter box + its bushes read). */
export const DEWDROP = 'dewdrop'
/** ★ Magii #20522 (Alex 11-30): the berry's NAME is Nightbead (Dewdrop Vine stays the herb); the save id stays `dewdrop`. Its line
 *  is SIGNED: lines batch 11-30a › 4b MAIN (cooking.test reads the canon file). */
export const NIGHTBEAD = 'Nightbead'
export const NIGHTBEAD_BLURB = NIGHTBEAD_RAW_BLURB   // SIGNED 11-30c 2d (amends 11-30a 4b)
export const FRUITS: readonly string[] = [SUNFRUIT, MOONBERRY, STONEMELON, GREENSCALE_FRUIT]
export const isFruit = (id: string | null | undefined): id is string => !!id && FRUITS.includes(id)
/** a fruit's bond in a dish, on top of the dish's own (one dial for all four, = Moonberry's) */
export const FRUIT_DISH_BOND = MOONBERRY_BOND
/** ★ M312 SHARD SALT (canon glossary, Alex 11-30): every recipe takes it. Spelled out so this data file stays import-free
 *  (infusions.ts SHARD_SALT + SALT_PER_RECIPE; infusions.test checks they agree). It goes LAST in a job's inputs: the stockpile
 *  panel reads in[0] as the job's main ingredient. */
const SALT = { id: 'shard_salt', n: 1 } as const
const GRILL_BASE = [{ id: 'shimmerscale', n: 1 }, { id: 'aqual_sauce', n: 1 }]
/** M261: Grilled Rinn with a fruit (placeholder names composed of canon names, for @lark, like the Moonberry one) */
const fruitGrill = (id: string, name: string): GrillDef => ({ name: `Grilled Rinn with ${name}`, blurb: `Grilled Rinn with Aqual Sauce and ${name}. Water, and a little more bond. ${FEED}`, in: [...GRILL_BASE, { id, n: 1 }, SALT], steep: ['water', 'water', 'water'], bond: 4 + FRUIT_DISH_BOND })
/** ★ M204 s4 THE HERB FOLD (canon alchemy.md › THE COOKING ROAD, 35c83eb: "Violetbloom (Mana) and Tidepetal (Water) stay and are
 *  folded into other recipes, so a keeper has more than one road to an element, and some dishes carry a hint of a SECOND
 *  element (a part-measure toward a second colour)"; recipes, quantities and partial-element amounts = Jin's). Jin's fold: a herb
 *  goes into an infused dish of ANOTHER element and adds a touch of its own: ONE Steep slot (the shipped measure of a touch, as
 *  the Firewort kick and the Nightbead grill). Violetbloom = a touch of Mana in the Water grill + the Storm and Earth meals;
 *  Tidepetal = a touch of Water in the Mana, Storm and Earth meals. The meal variants keep the plain meal's bond (spirit-dishes.ts
 *  MEAL_BOND 2, spelled out; herb-fold.test checks they agree), the grill keeps the grill's 4. A herb is a graded crop (a find
 *  is D, the Farm grows C..S): GRADED_GRILL makes one row per grade, and the hearth shows a herb row only while that herb is on
 *  hand (hearthRows). Names + blurbs = PLACEHOLDERS composed of canon names, for @lark. Old saves: new ids, nothing to migrate. */
export const HERBS = { violetbloom: 'mana', tidepetal: 'water' } as const
export type FoldHerb = keyof typeof HERBS
export const herbCrop = (h: FoldHerb, g = 'D') => `crop:${h}:${g}`
const HERB_NAME: Readonly<Record<FoldHerb, string>> = { violetbloom: 'Violetbloom', tidepetal: 'Tidepetal' }
const EL_NAME: Readonly<Record<string, string>> = { mana: 'Mana', storm: 'Storm', earth: 'Earth', water: 'Water' }
const MEAL_INFUSION: Readonly<Record<string, string>> = { mana: 'fuli_powder', storm: 'storm_broth', earth: 'golden_tonic' }
export const HERB_MEAL_BOND = 2
/** the bases each herb folds into (never its own element: the touch is a SECOND colour) */
export const HERB_FOLD: Readonly<Record<FoldHerb, readonly ('grill' | 'mana' | 'storm' | 'earth')[]>> = { violetbloom: ['grill', 'storm', 'earth'], tidepetal: ['mana', 'storm', 'earth'] }
export const herbDishId = (h: FoldHerb, base: string) => (base === 'grill' ? `grilled_rinn_${h}` : `${base}_meal_${h}`)
function HERB_DISHES(): Record<string, GrillDef> {
  const out: Record<string, GrillDef> = {}
  for (const h of Object.keys(HERBS) as FoldHerb[]) {
    const touch = HERBS[h], H = HERB_NAME[h], T = EL_NAME[touch]
    for (const base of HERB_FOLD[h]) {
      out[herbDishId(h, base)] = base === 'grill'
        ? { name: `Grilled Rinn with ${H}`, blurb: `Grilled Rinn with Aqual Sauce and ${H}. Water, and a touch of ${T}. ${FEED}`, in: [...GRILL_BASE, { id: herbCrop(h), n: 1 }, SALT], steep: ['water', 'water', 'water', touch], bond: 4 }
        : { name: `${EL_NAME[base]} Meal with ${H}`, blurb: `A ${EL_NAME[base]} meal cooked with ${H}. ${EL_NAME[base]}, and a touch of ${T}. ${FEED}`, in: [{ id: MEAL_INFUSION[base], n: 1 }, { id: 'shimmerscale', n: 1 }, { id: herbCrop(h), n: 1 }, SALT], steep: [base as 'mana' | 'storm' | 'earth', touch], bond: HERB_MEAL_BOND, label: 'Cook', icon: `/open/icons/meal-${base}.svg` }
    }
  }
  return out
}
/** the fold herb a recipe takes (its `crop:<herb>:<G>` input), or null */
export const foldHerbIn = (ins: readonly { id: string }[]): string | null => ins.find(c => /^crop:(violetbloom|tidepetal):[DCBAS]$/.test(c.id))?.id ?? null
export const GRILLED: Readonly<Record<string, GrillDef>> = {
  grilled_rinn: { name: 'Grilled Rinn with Aqual Sauce', blurb: `A Shimmerscale grilled with Aqual Sauce. Water for a spirit. ${FEED}`, in: [...GRILL_BASE, SALT], steep: ['water', 'water', 'water'], bond: 4 },
  grilled_rinn_spicy: { name: 'Spicy Grilled Rinn', blurb: `Grilled Rinn with Aqual Sauce and a Firewort kick: Water, and a touch of Mana. ${FEED}`, in: [...GRILL_BASE, { id: FIERY_SPICE, n: 1 }, SALT], steep: ['water', 'water', 'water', 'mana'], bond: 4 },
  grilled_rinn_moonberry: { name: 'Grilled Rinn with Moonberry', blurb: `Grilled Rinn with Aqual Sauce and Moonberry. Water, and a little more bond. ${FEED}`, in: [...GRILL_BASE, { id: MOONBERRY, n: 1 }, SALT], steep: ['water', 'water', 'water'], bond: 4 + MOONBERRY_BOND },
  grilled_rinn_sunfruit: fruitGrill(SUNFRUIT, 'Sunfruit'),
  grilled_rinn_stonemelon: fruitGrill(STONEMELON, 'Stonemelon'),
  grilled_rinn_greenscale: fruitGrill(GREENSCALE_FRUIT, 'Greenscale'),
  // M112 s4; blurb SIGNED lark 11-30b (G2: its own entry). ★ M112 Nightbead = MANA (Magii #20554 RULED-AFK 074b3c2): the Aqual
  //   Sauce base still steeps three Water and the Nightbead adds a touch of Mana (one slot, like the Firewort kick); blurb = G1's variant
  grilled_rinn_dewdrop: { ...fruitGrill(DEWDROP, NIGHTBEAD), steep: ['water', 'water', 'water', 'mana'], blurb: `${GRILLED_NIGHTBEAD_MANA_BLURB} ${FEED}` },
  ...HERB_DISHES(),
}

/** BETA M206 (world, Alex 11-26): THE RINNSHOP'S FILET TAB prepares a caught rinn. Jin's pick of the Ather's own roster
 *  (rinning.ts RINN; canon CANON_GAPS 'Cooking, part 2' leaves "which existing rinn map in" to Jin):
 *   · Shimmerscale (tier 1, canon's food rinn) -> a fillet AND its scales. The scales are the one rinn's scales that grind:
 *     Aqual Sauce (infusions.ts) is ground at the Crusher from them + an Aqual (Alex: "shimmerscales ground into a powder").
 *   · Ribboneel (tier 2) -> a fillet; Clickclaw (tier 1) -> its meat (canon cuisine.md says "clickclaw meat").
 *   Glowfin + Moonkoi are SPIRIT food, raw (cuisine.md 09-15): never fileted. A fillet's use: it ROASTS at the hearth.
 *  Neutral UI words, for @lark. */
export const FILLETS: Readonly<Record<string, FoodDef>> = {
  shimmerscale_fillet: { name: 'Shimmerscale Fillet', blurb: 'Cut at the Rinn Pad. Roast it at the hearth.' },
  ribboneel_fillet: { name: 'Ribboneel Fillet', blurb: 'Cut at the Rinn Pad. Roast it at the hearth.' },
  clickclaw_meat: { name: 'Clickclaw Meat', blurb: 'Picked from the shell at the Rinn Pad. Roast it at the hearth.' },
}
export const SCALES = 'shimmerscale_scales'
export const SCALES_DEF: FoodDef = { name: 'Shimmerscale Scales', blurb: 'Scraped at the Rinn Pad. Grind them at the Crusher with an Aqual into Aqual Sauce.' }
/** what one rinn is fileted into (in bag order). A rinn not here has no Filet row. */
export const FILET: Readonly<Record<string, readonly { id: string; n: number }[]>> = {
  shimmerscale: [{ id: 'shimmerscale_fillet', n: 1 }, { id: SCALES, n: 1 }],
  ribboneel: [{ id: 'ribboneel_fillet', n: 1 }],
  clickclaw: [{ id: 'clickclaw_meat', n: 1 }],
}
/** a hearth roast (a plain spirit dish, bond only). M234 s2: it no longer heals the keeper. */
export const isDish = (id: string | null | undefined): id is string => !!id && (id in DISHES || (id.startsWith('dish:') && (id.split(':')[1] in DISHES) && /^dish:[a-z_]+:[CBAS]$/.test(id)))   // M366: + a graded roast/meal

/** The hearth's jobs: one in, one out, roasted. Shimmerscale is the only WHOLE rinn that roasts (canon: the tier-1 food rinn);
 *  M206: the Filet tab's fillets roast too. */
const roast = (id: string, from: string): Job => ({ id: `roast-${id}`, label: 'Roast', in: [{ id: from, n: 1 }, SALT], out: { id, n: 1 } })
export const ROAST: readonly Job[] = [
  roast('roast_rinn', 'shimmerscale'),
  roast('roast_eggs', 'hearthwing_eggs'),
  roast('roast_drifthorn', 'drifthorn_cut'),
  roast('roast_tuskroot', 'tuskroot_cut'),
  roast('roast_shimmerscale_fillet', 'shimmerscale_fillet'),
  roast('roast_ribboneel_fillet', 'ribboneel_fillet'),
  roast('roast_clickclaw_meat', 'clickclaw_meat'),
  roast('roast_rootbulb', 'rootbulb'),
]

/** M204 (Alex 11-26): THE ELEMENT MEALS. M207: an INFUSION (infusions.ts INFUSION: Aqual Sauce, Golden Glaze, Storm Broth,
 *  Fuli Powder, made at the alchemy set) + one Shimmerscale cooks into a meal a garden spirit is FED (her panel): it adds the
 *  infusion's element to her bar for good. Not eaten by the keeper (not a DISH). Ids spelled out here so this data file stays
 *  import-free (infusions.ts INFUSION / mealId make the same strings; infusions.test checks they agree). */
const INFUSED: Readonly<Record<string, string>> = { mana: 'fuli_powder', storm: 'storm_broth', earth: 'golden_tonic', water: 'aqual_sauce' }
const spiced = (el: string): Job => ({ id: `cook-${el}_meal`, label: 'Cook', in: [{ id: INFUSED[el], n: 1 }, { id: 'shimmerscale', n: 1 }, SALT], out: { id: `${el}_meal`, n: 1 } })
// M234 s2: the Water meal's hearth job is gone: its inputs (Aqual Sauce + a Shimmerscale) now grill into Grilled Rinn, the first
// dish (three Water, not one). A water_meal already in a bag still feeds (infusions.ts elementOfMeal).
export const SPICED: readonly Job[] = ['mana', 'storm', 'earth'].map(spiced)
/** M234 s2: the grill: the first dish and its variants (GRILLED) */
export const GRILL: readonly Job[] = Object.entries(GRILLED).map(([id, d]) => ({ id: `grill-${id}`, label: d.label ?? 'Grill', in: d.in, out: { id, n: 1 } }))
/** ★ M112 s4: the Simple Spirit Meal's hearth job. Ather Wheat is GRADED (crop:ather_wheat:D..S) and a hearth job takes exact
 *  ids (rooms.ts craftAt, station-queue.ts), so there is one row per wheat grade, all making the meal AT THAT GRADE (M366: grade is
 *  potency now). The hearth tab shows only the grades on hand (hearthRows). Grades spelled out to keep this file
 *  import-free (farming.ts GRADES; cooking.test checks they agree). */
export const WHEAT_GRADES = ['D', 'C', 'B', 'A', 'S'] as const
export const SPIRIT_MEAL = 'simple_spirit_meal'
// ── ★ M366 GRADES IN THE KITCHEN (canon CANON_GAPS 'GRADES WIN', Alex 12-02, athernyx 5d417fe): tending earns a grade, grade =
//   potency for potions AND cooking, and the dish carries its grade so the gain shows. Supersedes M112 s4's "grade is worth and
//   look, never power" for the kitchen. The maths is Jin's (row M366), and it is the potion maths (alchemy-set.ts gradeFrom /
//   POTENCY), so the two kitchens read one scale:
//    · INPUT GRADE: a graded crop `crop:<c>:<G>`, a graded fruit `fruit:<f>:<G>` (planter-grade.ts) and a plain Wilds fruit
//      (grade D) are GRADED inputs; meat, rinn, sauces and salt carry no grade.
//    · DISH GRADE = the count-weighted mean score (D 1 .. S 5) of the graded inputs, rounded DOWN; nothing graded = D. Every
//      recipe today has one graded kind, so its dish is that ingredient's grade.
//    · EFFECT: bond x DISH_POTENCY[grade], rounded (D 1, C 1.15, B 1.3, A 1.5, S 1.75 = alchemy-set POTENCY). The Steep (the
//      element slots) is not scaled: a slot is a whole meal of an element. Bond stays under the day cap (spirit-dishes.ts).
//    · IDS: a D dish is the PLAIN dish id (old saves, shops and the camp's Cook unchanged); C..S = `dish:<dish>:<G>`, its bag name
//      `<Dish> · <G>` (the potions' label shape).
export const DISH_GRADES = WHEAT_GRADES
export type DishGrade = typeof DISH_GRADES[number]
export const DISH_POTENCY: Readonly<Record<DishGrade, number>> = { D: 1, C: 1.15, B: 1.3, A: 1.5, S: 1.75 }
const isGrade = (g: string): g is DishGrade => (DISH_GRADES as readonly string[]).includes(g)
/** the grade an INPUT carries (see the header), or null = an ungraded input */
export function inputGrade(id: string): DishGrade | null {
  if (FRUITS.includes(id)) return 'D'
  const p = id.split(':')
  return p.length === 3 && (p[0] === 'crop' || p[0] === 'fruit') && isGrade(p[2]) ? p[2] : null
}
/** THE FORMULA: a dish's grade from what went in (count-weighted mean score of the graded inputs, rounded down; none = D) */
export function dishGrade(ins: readonly { id: string; n: number }[]): DishGrade {
  let sum = 0, n = 0
  for (const c of ins) { const g = inputGrade(c.id); if (g) { sum += (DISH_GRADES.indexOf(g) + 1) * c.n; n += c.n } }
  return n ? DISH_GRADES[Math.max(0, Math.floor(sum / n) - 1)] : 'D'
}
/** the bag id of `dish` at grade `g` (D = the plain id) */
export const dishGradeId = (dish: string, g: DishGrade): string => (g === 'D' ? dish : `dish:${dish}:${g}`)
/** `dish:grilled_rinn_moonberry:A` -> { dish, grade: 'A' }; a plain dish id (DISHES / GRILLED) -> grade D; anything else null */
export function parseDishGrade(id: string | null | undefined): { dish: string; grade: DishGrade } | null {
  if (!id) return null
  if (Object.prototype.hasOwnProperty.call(DISHES, id) || Object.prototype.hasOwnProperty.call(GRILLED, id)) return { dish: id, grade: 'D' }
  const p = id.split(':')
  if (p.length !== 3 || p[0] !== 'dish' || p[2] === 'D' || !isGrade(p[2])) return null
  if (!Object.prototype.hasOwnProperty.call(DISHES, p[1]) && !Object.prototype.hasOwnProperty.call(GRILLED, p[1])) return null
  return { dish: p[1], grade: p[2] }
}
/** a bond scaled by its grade (rounded, never below the D bond) */
export const gradedBond = (bond: number, g: DishGrade) => Math.max(bond, Math.round(bond * DISH_POTENCY[g]))
/** a graded fruit off a planter box (C..S; spelled as planter-grade.ts fruitGradeId, planter-grade.test checks they agree) */
export const gradedFruitId = (fruit: string, g: DishGrade) => (g === 'D' ? fruit : `fruit:${fruit}:${g}`)
export const SPIRIT_MEAL_JOBS: readonly Job[] = WHEAT_GRADES.map(g => {
  const inn = [{ id: `crop:ather_wheat:${g}`, n: 2 }, { id: 'shimmerscale', n: 1 }, SALT]
  return { id: `cook-${SPIRIT_MEAL}-${g}`, label: 'Cook', in: inn, out: { id: dishGradeId(SPIRIT_MEAL, dishGrade(inn)), n: 1 } }
})
/** M366: a graded fruit (C..S) grills like its base fruit, into the same dish at its grade: one row per fruit grill per grade
 *  (job ids `grill-<dish>-<G>`; the D row is GRILL's own). */
export const GRADED_GRILL: readonly Job[] = Object.entries(GRILLED).flatMap(([id, d]) => {
  const k = d.in.findIndex(c => FRUITS.includes(c.id)), h = d.in.findIndex(c => foldHerbIn([c]) !== null)   // M204 s4: + a fold herb
  if (k < 0 && h < 0) return []
  return DISH_GRADES.filter(g => g !== 'D').map(g => {
    const inn = d.in.map((c, i) => (i === k ? { id: gradedFruitId(c.id, g), n: c.n } : i === h ? { id: c.id.replace(/:[DCBAS]$/, `:${g}`), n: c.n } : c))
    return { id: `grill-${id}-${g}`, label: d.label ?? 'Grill', in: inn, out: { id: dishGradeId(id, dishGrade(inn)), n: 1 } }
  })
})
/** everything the hearth does */
export const HEARTH_JOBS: readonly Job[] = [...ROAST, ...GRILL, ...GRADED_GRILL, ...SPICED, ...SPIRIT_MEAL_JOBS]
/** every graded (C..S) dish id the hearth can make, for the bag + her panel */
export const GRADED_DISH_IDS: readonly string[] = [...new Set(HEARTH_JOBS.map(j => j.out.id).filter(id => id.startsWith('dish:')))]
/** the hearth tab's rows: every job, but of the Spirit Meal's grade rows only those whose wheat is on hand (`have` = store +
 *  bag), or the D row when none is, so the recipe always shows once; M366: a graded fruit grill only while that grade is on hand */
export function hearthRows(have: (id: string) => number): Job[] {
  const meal = SPIRIT_MEAL_JOBS.filter(j => have(j.in[0].id) > 0)
  const graded = GRADED_GRILL.filter(j => j.in.every(c => !c.id.startsWith('fruit:') || have(c.id) > 0))
  // M204 s4: a herb-fold row (any grade) only while that herb is on hand; graded rows above already pass for herbs, so gate both here
  const herbOk = (j: Job) => { const hb = foldHerbIn(j.in); return !hb || have(hb) > 0 }
  return [...ROAST, ...GRILL.filter(herbOk), ...graded.filter(herbOk), ...SPICED, ...(meal.length ? meal : [SPIRIT_MEAL_JOBS[0]])]
}

/** The Smokehouse's counter: bundles, priced on the ladder's scale (economy/prices.ts: a contract run pays ~2-8k), so a
 *  run buys a few bundles. A Shimmerscale from the water stays the free meal; meat is the bought, bigger one. */
export interface Bundle { id: string; n: number; price: number }
export const SMOKEHOUSE_STOCK: readonly Bundle[] = [
  { id: 'hearthwing_eggs', n: 6, price: 300 },
  { id: 'drifthorn_cut', n: 5, price: 500 },
  { id: 'tuskroot_cut', n: 5, price: 800 },
]
export type { Cost }
