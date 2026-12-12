// THE OPEN WORLD'S BAG — one inventory for the keeper across every open-world page (Alex 11-15: "the hotbar and
// inventory to make sure they not only function but the menu look as well"). Slots 0..7 ARE the hotbar (the template
// draws them top-left); 8.. are the bag. What you hold is whatever sits in the selected hotbar slot.
//
// ★ PURE (no React, no DOM except the guarded load/save). The store + hook live in bag.tsx.
//
// Item names here are build vocabulary for things canon already has (the Repeater: engine/weapons.ts; waymarks:
// gates.md). A new item is one row in OPEN_ITEMS.
import { KAEL_INVITE, GIFT_KAEL_INVITE, KAEL_PAGE, GIFT_KAEL_PAGE } from './opening-chain'
import { KAEL_PAGE_NAME, KAEL_PAGE_BLURB } from './kael-page-lines'
import { KAEL_INVITE_NAME, KAEL_INVITE_BLURB } from './kael-invite-lines'
import { CELL_HOUSING, GIFT_CELL_HOUSING } from './ship-repair'
import { NYX_RINN } from '../continent/rinning-nyx'
import { keeperKey } from '@/lib/keeper-local'
import { MODELS, modelById } from '../business/courser-lot'   // BETA M422 fix: a bought courser's keys carry its name
import { FURNITURE, KEEPSTONES } from '../ather/furniture'
import { ALBUMS, sorbzItem, sorbzLabel, sorbzBlurb } from './sorbz'   // BETA M333
import { SEED_IDS, SEED_NAME, SEED_BLURB, seedIcon } from '../ather/seed-items'
import { MEATS, DISHES, FILLETS, SCALES, SCALES_DEF, STAPLES, GRILLED, parseDishGrade, GRADED_DISH_IDS, MOONBERRY, SUNFRUIT, STONEMELON, DEWDROP, SPIRIT_MEAL, NIGHTBEAD_BLURB, FEED } from '../ather/cooking'
import { ELEMENTS, INFUSION, LEGACY_SPICE, mealId, MEAL_UI, SPICE_MIXES, SHARD_SALT, PRESERVES } from '../ather/infusions'   // M204 + M207; M234 s2 spice mixes
import { FULI_POWDER_BLURB, SHARD_SALT_BLURB, SIGIL_BLANK_BLURB } from '../ather/lines-30a'   // SIGNED batch 11-30a 1, 2, T1
import { renameRetired } from '../ather/farming'   // M204 s3: retired crops
import { POTIONS } from '../ather/alchemy'
import { DEWL, DEWL_FIRST } from '../ather/dewl'
import { CROPS, GRADES, seedId, cropId, parseGraded } from '../ather/farming'
import { parseFruitGrade, GRADED_FRUIT_IDS } from '../ather/planter-grade'   // M242 s2
import { isCutItem } from '../../voxel/salvage'
import { alcName, isAlcPotion, effectOf, INTERMEDIATES, ALC_POTIONS, ALC_STATIONS, alcId, potionId } from '../ather/alchemy-set'

export interface ItemDef {
  name: string
  /** one short line for the bag's info card */
  blurb: string
  icon: string
  /** how many fit in one slot */
  stack: number
  kind: 'gun' | 'placeable' | 'material' | 'tool'
  /** lark 12-06a §4 (SIGNED 12-10): the name for many, where it differs; absent = the name stays as it is (mass names: Blankstone, Shard Salt) */
  plural?: string
}
export const OPEN_ITEMS: Record<string, ItemDef> = {
  repeater: { name: 'Repeater', blurb: 'A sidearm. Twelve to a clip, E reloads. Only the Wilds give it work.', icon: '/open/icons/repeater.svg', stack: 1, kind: 'gun' },
  sigil_blank: { name: 'Unattuned sigil', blurb: SIGIL_BLANK_BLURB, icon: '/open/icons/keepstone.svg', stack: 99, kind: 'material' },
  // M402 s2: what Kael's mailbox holds. The rifle is a gun (owned via the loadout the moment it is taken: mailbox-store.ts; a bag
  // never keeps it, dropGuns); the keys are a plain bag item. Names = the signed T6 item lines (lark 12-03i); blurbs @lark.
  'charred-rifle': { name: 'Charred Rifle', blurb: "Kael's first gun, blistered and kept. One shot after a short charge, and it hits hard.", icon: '', stack: 1, kind: 'gun' },
  courser_keys: { name: 'Courser keys', blurb: 'Keys to your own courser.', icon: '', stack: 1, kind: 'material' },   // icon set below (keysIcon, M510 w9 N6)
  waymark: { name: 'Waymark Stone', blurb: 'Plant it on open ground in the Wilds and the fold map can take you back. Lift it to carry it again.', icon: '/open/icons/waymark.svg', stack: 12, kind: 'placeable' },
}
/** Which skill an item comes from: the garden bank's tabs (ather/garden-bank.ts). Filled beside each table below, so a
 *  new row lands in its tab with no second list to keep. Not in here = 'gear' (guns, waymarks). */
export type ItemGroup = 'forestry' | 'rinning' | 'prospecting' | 'cooking' | 'alchemy' | 'farming' | 'decor'
export const ITEM_GROUP: Record<string, ItemGroup> = {}
// ── Forestry's yield (canon: game/shimmer-skilling.md › Forestry resources + design-briefs/shimmer-resources.md; the drop
//    table is world/resources.ts › NODE_DEFS). Icons: public/open/icons/<id with dashes>.svg, drawn by tools/art/forestry_icons.py.
const wood = (name: string, blurb: string): ItemDef => ({ name, blurb, icon: '', stack: 99, kind: 'material' })
const FORESTRY = {
  goldwood_plank: wood('Goldwood Plank', 'Light, warm-toned wood. Easy to work with.'),
  goldwood_bark: wood('Goldwood Bark', 'Papery golden bark, mildly aromatic.'),
  shimmeroak_plank: wood('Shimmeroak Plank', 'Dense wood with a rippled grain that catches light.'),
  amber_sap: wood('Amber Sap', 'Thick golden resin. Smells like warm honey.'),
  starwillow_branch: wood('Starwillow Branch', 'Bends without breaking. Glows faintly at the tips.'),
  starwillow_sap: wood('Starwillow Sap', 'Luminescent sap with mana properties.'),
  dawnwood_plank: wood('Dawnwood Plank', 'Ancient wood that holds warmth. Building with it feels permanent.'),
  crystallized_sap: wood('Crystallized Sap', "Sap so old it's hardened into amber crystal. Contains raw mana."),
  // what a prune pays (forestry.ts): raw logs to refine, and rarely a sapling to plant
  goldwood_log: { ...wood('Goldwood Log', 'Warm golden wood, fresh off the tree. Refine it into planks or bark.'), plural: 'Goldwood Logs' },
  shimmeroak_log: wood('Shimmeroak Log', 'Heavy, rippled wood. Refine it into planks or amber sap.'),
  starwillow_log: wood('Starwillow Log', 'Springy wood that still glows at the cut. Refine it into branches or sap.'),
  dawnwood_log: wood('Dawnwood Log', 'Ancient wood that holds warmth. Refine it into planks or crystallized sap.'),
  goldwood_sapling: wood('Goldwood Sapling', 'A young goldwood, roots balled. It will grow where you plant it.'),
  shimmeroak_sapling: wood('Shimmeroak Sapling', 'A young shimmeroak, already stubborn. It will grow where you plant it.'),
  starwillow_sapling: wood('Starwillow Sapling', 'A young starwillow, tips faintly lit. It will grow where you plant it.'),
  dawnwood_sapling: wood('Dawnwood Sapling', 'A dawnwood seedling. Rare, and slow, and worth it.'),
  // M135 s1 (RULED athernyx 4d65536 / signed 98e7f1c): Tensacia's yield. Blurbs: plain placeholders from the glossary, for @lark
  tensacia_log: wood('Tensacia Log', 'Emerald green bark. Saw it into planks.'),
  tensacia_plank: wood('Tensacia Plank', 'Pale green planks.'),
  greenscale: wood('Greenscale', 'The Tensacia fruit. A food ingredient.'),
} satisfies Record<string, ItemDef>
for (const [id, def] of Object.entries(FORESTRY)) def.icon = `/open/icons/${id.replace(/_/g, '-')}.svg`
for (const id of Object.keys(FORESTRY)) ITEM_GROUP[id] = 'forestry'
Object.assign(OPEN_ITEMS, FORESTRY)
// ── Rinning (ather/rinning.ts): bait to cast with, and canon's rinn (game/shimmer-skilling.md › Skill 4: names + lines).
//    Icons: public/open/icons/<id with dashes>.svg, drawn by tools/art/rinn_icons.py (asleep, never dead: shimmer-resources.md).
const catchOf = (name: string, blurb: string): ItemDef => ({ name, blurb, icon: '', stack: 99, kind: 'material' })
const RINNING: Record<string, ItemDef> = {
  bait: { name: 'Bait', blurb: 'Hold it and click the water to cast. One bait a cast. Make more here from a small catch or mast.', icon: '', stack: 99, kind: 'material' },
  shimmerscale: catchOf('Shimmerscale', 'Tiny, warm-scaled. Schools of them catch the light.'),
  clickclaw: catchOf('Clickclaw', 'Small crustacean. Clicks when annoyed. Surprisingly tasty.'),
  glowfin: catchOf('Glowfin', 'Soft bioluminescent scales. Nutritious. Spirits love it raw.'),
  ribboneel: catchOf('Ribboneel', 'Long, slippery, iridescent. Prized for potion-making.'),
  moonkoi: catchOf('Moonkoi', 'Beautiful silver-gold. Slow, patient catch. Worth the wait.'),
  pearlshell: catchOf('Pearlshell', 'Occasionally contains a small Ather pearl.'),
  crystal_rinn: catchOf('Crystal Rinn', 'A Rinn made partly of crystallized mana. Catching one feels like holding a wish.'),
}
for (const [id, def] of Object.entries(RINNING)) def.icon = `/open/icons/${id.replace(/_/g, '-')}.svg`
for (const id of Object.keys(RINNING)) ITEM_GROUP[id] = 'rinning'
Object.assign(OPEN_ITEMS, RINNING)
// BETA M22 (canon rework 4½): the shed scale a rinn leaves on the Moonwell bank, bound at the Rinnshop into the first
// rinstick. One of a kind, never a catch (no rinning group: it must not count as 'the first catch'). Blurb = @lark placeholder.
OPEN_ITEMS.shed_scale = { name: 'Shed Scale', blurb: 'Left on the Moonwell bank by a rinn. Bind it at your Rinn Pad.', icon: '', stack: 1, kind: 'material' }
/** a landed rinn of either side (bait is not a catch) */
export const isCatch = (id: string) => ITEM_GROUP[id] === 'rinning' && id !== 'bait'
// ── Prospecting in the Wilds (ather/prospecting.ts): canon's crystal ladder (game/shimmer-skilling.md › Skill 3; the
//    lines are canon's Description column) and the base stone a letter is cut from (RULED 11-16: "a specific stone and not
//    a hard to get one"; its name is Jin's). Grade is worth and look, never power. Icons: tools/art/crystal_icons.py.
const stone = (name: string, blurb: string): ItemDef => ({ name, blurb, icon: '', stack: 99, kind: 'material' })
// ★ M185 s1 (RULED athernyx c73ab4e): the four element crystals ARE the gems, Fuli (mana) / Rhyloid (storm) / Dinloid (earth) /
//    Aqual (water); the ids stay (storage keys, see ather/prospecting.ts › GEM), the old names retire. Blurbs = canon's column.
const PROSPECTING: Record<string, ItemDef> = {
  blankstone: stone('Blankstone', 'Plain, even-grained stone. Every letter a runesmith cuts begins as one.'),
  raw_mana_shard: stone('Raw Mana Shard', 'Common, unrefined. The foundation of every potion.'),
  violet_crystal: stone('Fuli', 'Hums at a frequency you feel in your teeth.'),
  storm_crystal: stone('Rhyloid', 'Static jumps between your fingers when you hold it.'),
  earth_crystal: stone('Dinloid', 'Feels like it weighs twice what it should. Warm.'),
  water_crystal: stone('Aqual', 'Surface is always slightly damp. Flows like liquid when struck.'),
  pure_mana_core: stone('Pure Mana Core', 'Refined crystal that rings like a bell when tapped.'),
  ather_crystal: stone('Ather Crystal', 'Pure dream-stuff crystallized. Looking into it feels like looking into distance.'),
}
for (const [id, def] of Object.entries(PROSPECTING)) def.icon = `/open/icons/${id.replace(/_/g, '-')}.svg`
for (const id of Object.keys(PROSPECTING)) ITEM_GROUP[id] = 'prospecting'
Object.assign(OPEN_ITEMS, PROSPECTING)
// DEWLS (M159, ather/dewl.ts): what Burrfolk stalls take. NO ITEM_GROUP on purpose: no room keeps it, no bench takes it, no grade.
// M381 (Alex 12-03): "a stack should be 999 so it doesn't take too much space in the inventory". DEWLS ONLY: every other item keeps
// its own stack. Raising a cap never touches a saved stack (each slot already holds <= 99).
export const DEWL_STACK = 999
OPEN_ITEMS[DEWL] = { name: 'Dewl', blurb: DEWL_FIRST, icon: '/open/icons/dewl.svg', stack: DEWL_STACK, kind: 'material' }
// BUILDING PARTS (M37 slice 4, Alex 11-20: "planks and bricks that can be processed at a room"): refined at the Stonery from
//    blankstone and a raw mana shard (ather/furniture.ts STONE_REFINE), spent by a house plan (ather/plot-bom.ts). Plain words.
OPEN_ITEMS.stone_brick = { name: 'Stone Brick', blurb: 'A blankstone, cut square. Houses are laid from them.', icon: '/open/icons/stone-brick.svg', stack: 99, kind: 'material' }
// BETA M134 s1: the Smithy's two metals. ★ M223 (RULED athernyx e3c310e, 11-27): MANA-GROWN Ather metals (glossary.md: "A
// mana-grown metal, purple / gold"), mined from the seams the owner paints (ather/prospecting.ts METAL_KINDS); Spine/Valkara
// retired, the Co. no longer sells them. Fitted as an edge / tip at the Smithy (ather/edges.ts). No group. ★ 12-03 ruling: MANA CRYSTALS
// with metal-like properties; blurbs = lark 12-04b item.venium/eurleen.blurb, SIGNED MAIN (athernyx 873e88a), word for word.
OPEN_ITEMS.venium = { name: 'Venium', blurb: 'A purple mana crystal from the Sadlands. Set it as a tool\'s edge on the Smith Pad and the pruning goes faster.', icon: '/open/icons/venium.svg', stack: 99, kind: 'material' }
OPEN_ITEMS.eurleen = { name: 'Eurleen', blurb: 'A gold mana crystal from the north-east islands. Light in the hand, and the Smith Pad can fit it as an edge that lasts.', icon: '/open/icons/eurleen.svg', stack: 99, kind: 'material' }
OPEN_ITEMS.crystal_pane = { name: 'Crystal Pane', blurb: 'A shard of crystal cut flat and clear, for a window.', icon: '/open/icons/crystal-pane.svg', stack: 99, kind: 'material' }
OPEN_ITEMS.stucco = { name: 'Stucco', blurb: 'Blankstone ground and mixed to a plaster. Walls are rendered with it, and it takes any colour.', icon: '/open/icons/stucco.svg', stack: 99, kind: 'material' }
ITEM_GROUP.stone_brick = 'prospecting'; ITEM_GROUP.crystal_pane = 'prospecting'; ITEM_GROUP.stucco = 'prospecting'
// M185 s4: the three Stonery parts' bag icons, drawn by tools/art/stone_part_icons.py (were '': the refine tab showed a 'Sto' chip)
// ── Rinning on the waking continent (continent/rinning-nyx.ts): canon's mortal rinn (world/rinn.md), bag rows made from
//    the catch table so a name or a line lives in one place. Clickclaw is already a row (the Ather's): one row, two shores.
//    Icons: tools/art/nyx_rinn_icons.py.
for (const n of NYX_RINN) if (!OPEN_ITEMS[n.id]) OPEN_ITEMS[n.id] = { name: n.name, blurb: n.blurb, icon: `/open/icons/${n.id.replace(/_/g, '-')}.svg`, stack: 99, kind: 'material' }
for (const n of NYX_RINN) ITEM_GROUP[n.id] ??= 'rinning'
/** Bait a new keeper starts with (and an older bag is handed once). More is MADE in the bag: see BAIT_FROM. */
export const STARTING_BAIT = 10
// ── BAIT IS MADE (BETA M6e, 2026-11-17). Canon: bait is a food OFFERING, craftable, one per cast (game/shimmer-skilling.md
//    :563; Magii [RULED-AFK] 65d4c21); which foods + rates are Jin's. Two sources ON PURPOSE: a small catch (the loop feeds
//    itself) and FORAGE off a pruned tree (Alex 11-17), because a rinn can get away and a keeper who spends all ten bait
//    without landing one would otherwise have no food to cut: a dead end. Only tier-1 catches: a moonkoi is worth more
//    landed than cut. Made in the bag for now; its home is the Rinnshop (glossary, 11-17) once the room stands.
// MAST (RULED 11-17, athernyx 017be29; glossary Mast): seeds and nuts in golden husks, one item from ANY pruned Ather tree.
//    Shipped for an hour as the placeholder 'forage'; loadInv renames it.
OPEN_ITEMS.mast = { name: 'Mast', blurb: 'Seeds and nuts shaken loose from a pruned branch. Rinn rise to it where it falls on water.', icon: '/open/icons/mast.svg', stack: 99, kind: 'material' }
ITEM_GROUP.mast = 'forestry'
// DEADFALL + CHARCOAL (RULED 11-17, athernyx c52ba1c; glossary Deadfall): a carpenter Moglin's idle product, and what an idle
//    smith burns it into for the forge (ather/moglins.ts). Never from pruning: that stays the keeper's Forestry. Icons: forestry_icons.
OPEN_ITEMS.deadfall = { name: 'Deadfall', blurb: 'Fallen goldwood, gathered up by a carpenter Moglin.', icon: '/open/icons/deadfall.svg', stack: 99, kind: 'material' }
OPEN_ITEMS.charcoal = { name: 'Charcoal', blurb: 'Deadfall burned slow and black. The forge wants it.', icon: '/open/icons/charcoal.svg', stack: 99, kind: 'material' }
ITEM_GROUP.deadfall = 'forestry'; ITEM_GROUP.charcoal = 'forestry'
// THE KEEPSTONE (RULED 11-17, athernyx 5a20b8f; glossary Keepstone): the plot's storage, an item made at the planning table and
//    set on the plot (ather/rooms.ts). Never "chest" to a player.
for (const [id, k] of Object.entries(KEEPSTONES)) OPEN_ITEMS[id] = { name: k.name, blurb: k.blurb, icon: `/open/icons/${id.replace(/_/g, '-')}.svg`, stack: 10, kind: 'placeable' }
// FURNITURE + DECOR (Alex 11-17): items made in the carpentry room, set on the plot (ather/furniture.ts holds the recipes,
//    sizes and blurbs; the blurbs await @lark). Icons: public/open/icons/<id with dashes>.svg (tools/art/furniture_icons.py).
for (const [id, f] of Object.entries(FURNITURE)) { OPEN_ITEMS[id] = { name: f.name, blurb: f.blurb, icon: `/open/icons/${id.replace(/_/g, '-')}.svg`, stack: 10, kind: 'placeable' }; ITEM_GROUP[id] = 'decor' }
// THE SORBZ (BETA M333; lark 11-30d SIGNED C1): one orb per album, bought for Marks in the Nyx, set in a Sorbz Cradle on the plot.
for (const a of ALBUMS) { const id = sorbzItem(a.id); OPEN_ITEMS[id] = { name: sorbzLabel(a.title), blurb: sorbzBlurb(a.title, a.actName), icon: '/open/icons/sorbz.svg', stack: 10, kind: 'material' }; ITEM_GROUP[id] = 'decor' }
// MANA SEEDS (M76, ather/spirit-seeds.ts): ten rows, one per species, every one NAMED just 'Mana Seed'; only the icon hints.
//    An event, not a resource: no recipe, no shop, no drop table. The Anemonyx brings them.
for (const id of SEED_IDS) { OPEN_ITEMS[id] = { name: SEED_NAME, blurb: SEED_BLURB, icon: seedIcon(id), stack: 10, kind: 'material' }; ITEM_GROUP[id] = 'farming' }
// COOKING (2026-11-17, ather/cooking.ts): Smokehouse meat (RULED 11-17) and the hearth's roasts (ruled 09-15). Raw meat is a
//    material; a dish is fed to a garden spirit (M234 s2: food feeds spirits; ather/spirit-dishes.ts). Icons: tools/art/food_icons.py.
for (const [id, f] of Object.entries(MEATS)) { OPEN_ITEMS[id] = { name: f.name, blurb: f.blurb, icon: `/open/icons/${id.replace(/_/g, '-')}.svg`, stack: 99, kind: 'material' }; ITEM_GROUP[id] = 'cooking' }
// M205: the Trading Co. supplier's staples (Rootbulb, Capgrain; ather/cooking.ts STAPLES). Code-drawn icons.
for (const [id, f] of Object.entries(STAPLES)) { OPEN_ITEMS[id] = { name: f.name, blurb: f.blurb, icon: `/open/icons/${id}.svg`, stack: 99, kind: 'material' }; ITEM_GROUP[id] = 'cooking' }
for (const [id, f] of Object.entries(DISHES)) { OPEN_ITEMS[id] = { name: f.name, blurb: f.blurb, icon: `/open/icons/${id.replace(/_/g, '-')}.svg`, stack: 20, kind: 'material' }; ITEM_GROUP[id] = 'cooking' }
// M206 THE FILET TAB (ather/cooking.ts FILET): fillets + Shimmerscale scales, made at the Rinnshop. Kept by the cooking room
//    (never 'rinning': a fillet is not a catch). Icons borrow the rinn's; their roasts borrow Roast Rinn's, until drawn.
for (const [id, f] of Object.entries(FILLETS)) { OPEN_ITEMS[id] = { name: f.name, blurb: f.blurb, icon: `/open/icons/${id.replace(/_(fillet|meat)$/, '')}.svg`, stack: 99, kind: 'material' }; ITEM_GROUP[id] = 'cooking' }
OPEN_ITEMS[SCALES] = { name: SCALES_DEF.name, blurb: SCALES_DEF.blurb, icon: '/open/icons/shimmerscale.svg', stack: 99, kind: 'material' }; ITEM_GROUP[SCALES] = 'cooking'
for (const id of ['roast_shimmerscale_fillet', 'roast_ribboneel_fillet', 'roast_clickclaw_meat']) OPEN_ITEMS[id].icon = '/open/icons/roast-rinn.svg'
// M204 + M207 INFUSIONS + ELEMENT MEALS (ather/infusions.ts): an infusion is made at an alchemy station, a meal cooked at the
//    hearth and fed to a garden spirit. Infusion icons = public/open/icons/<id with dashes>.svg (tools/art/condiment_icons.py, M304); meal icons = code-drawn mochi PLACEHOLDERS (Alex 11-26: wagashi look).
const EL_WORD = { mana: 'Mana', storm: 'Storm', earth: 'Earth', water: 'Water' } as const
for (const el of ELEMENTS) {
  // M207: the infusion (a meal ingredient made at an alchemy station); M304: its own icon (condiment_icons.py)
  const inf = INFUSION[el], at = ALC_STATIONS[inf.at].name
  OPEN_ITEMS[inf.id] = { name: inf.name, blurb: MEAL_UI.infusionBlurb(EL_WORD[el], at), icon: `/open/icons/${inf.id.replace(/_/g, '-')}.svg`, stack: 99, kind: 'material' }; ITEM_GROUP[inf.id] = 'cooking'
  OPEN_ITEMS[mealId(el)] = { name: MEAL_UI.mealName(EL_WORD[el]), blurb: MEAL_UI.mealBlurb(EL_WORD[el]), icon: `/open/icons/meal-${el}.svg`, stack: 20, kind: 'material' }; ITEM_GROUP[mealId(el)] = 'cooking'
}
// M234 s2 (THE RECIPES SIT-DOWN): THE FIRST DISH + its variants (ather/cooking.ts GRILLED; mochi icon = the Water meal's until
//    drawn), the spice mix (Fiery Fuli Powder, placeholder name; its own icon since M304), Moonberry (canon fruit; code-drawn placeholder
//    icon). Aqual Sauce now grills into Grilled Rinn (the Water meal's hearth job is gone). Blurbs = placeholders for @lark.
OPEN_ITEMS[INFUSION.mana.id].blurb = FULI_POWDER_BLURB   // SIGNED batch 11-30a, 1 (replaces the functional 'Made at' line)
OPEN_ITEMS[INFUSION.water.id].blurb = `Made at the ${ALC_STATIONS[INFUSION.water.at].name}. Grill it with a Shimmerscale at the hearth: Grilled Rinn with Aqual Sauce.`
for (const [id, d] of Object.entries(GRILLED)) { OPEN_ITEMS[id] = { name: d.name, blurb: d.blurb, icon: d.icon ?? '/open/icons/meal-water.svg', stack: 20, kind: 'material' }; ITEM_GROUP[id] = 'cooking' }   // M204 s4: a herb-fold meal keeps its element's mochi
for (const m of SPICE_MIXES) { OPEN_ITEMS[m.id] = { name: m.name, blurb: `Made at the ${ALC_STATIONS[m.at].name}. Grill it into a Grilled Rinn with Aqual Sauce at the hearth for the spicy kick.`, icon: `/open/icons/${m.id.replace(/_/g, '-')}.svg`, stack: 99, kind: 'material' }; ITEM_GROUP[m.id] = 'cooking' }   // M304 icon
// M312 SHARD SALT (canon glossary, Alex 11-30): ground Raw Mana Shards, no element, in every kitchen recipe. Icon: shard-salt.svg
//    (condiment_icons.py, M304); the blurb SIGNED (batch 11-30a, 2).
OPEN_ITEMS[SHARD_SALT] = { name: 'Shard Salt', blurb: SHARD_SALT_BLURB, icon: '/open/icons/shard-salt.svg', stack: 99, kind: 'material' }; ITEM_GROUP[SHARD_SALT] = 'cooking'
OPEN_ITEMS[MOONBERRY] = { name: 'Moonberry', blurb: 'A cool blue berry. Grilled into a dish, it gives a spirit a little more bond.', icon: '/open/icons/moonberry.svg', stack: 99, kind: 'material' }; ITEM_GROUP[MOONBERRY] = 'cooking'
// M112 s4 (Magii #20482 RULED-AFK): the berry (cuisine.md:41: gel sacs, deep blue to near black, sweet-tart; a dish ingredient,
//    no element), RENAMED NIGHTBEAD by Alex 11-30 (Magii #20522; save id stays `dewdrop`), and the Simple Spirit Meal (cooking.ts
//    DISHES). Icons borrow the Moonberry's / the meals ware until drawn (sprites). Blurbs SIGNED: lines batch 11-30a › 4a/4b.
OPEN_ITEMS[DEWDROP] = { name: 'Nightbead', blurb: NIGHTBEAD_BLURB, icon: '/open/icons/moonberry.svg', stack: 99, kind: 'material' }; ITEM_GROUP[DEWDROP] = 'cooking'
OPEN_ITEMS[SPIRIT_MEAL].icon = '/open/icons/ware-meals.svg'
// ★ M112 NIGHTBEAD JAM (Magii #20557 RULED-AFK): boiled at the Cauldron Nook from Nightbeads + a pinch of Shard Salt; a spirit
//    dish carrying Mana (infusions.ts PRESERVES). Icon borrows the Mana meal's until drawn. Blurb = PLACEHOLDER, owed to @lark.
for (const m of PRESERVES) { OPEN_ITEMS[m.id] = { name: m.name, blurb: `${m.blurb} ${FEED}`, icon: '/open/icons/meal-mana.svg', stack: 20, kind: 'material' }; ITEM_GROUP[m.id] = 'cooking' }
// M261 (cuisine.md › THE WILDS FRUIT ROSTER): the other two Wilds fruits (canon names + looks: Sunfruit "a warm golden fruit that
//    glows faintly", Stonemelon "a dense melon with a tough rind"). Code-drawn placeholder icons; blurbs = placeholders for @lark.
OPEN_ITEMS[SUNFRUIT] = { name: 'Sunfruit', blurb: 'A warm golden fruit that glows faintly. Feed it to a spirit, or grill it into a dish.', icon: '/open/icons/sunfruit.svg', stack: 99, kind: 'material' }; ITEM_GROUP[SUNFRUIT] = 'cooking'
OPEN_ITEMS[STONEMELON] = { name: 'Stonemelon', blurb: 'A dense melon with a tough rind. Feed it to a spirit, or grill it into a dish.', icon: '/open/icons/stonemelon.svg', stack: 99, kind: 'material' }; ITEM_GROUP[STONEMELON] = 'cooking'
// POTIONS (2026-11-17, ather/alchemy.ts): canon's brews the open world can reach, boiled in the alchemy room's cauldron; held and
//    clicked to drink (ather/page.tsx). Icons: tools/art/potion_icons.py.
for (const [id, p] of Object.entries(POTIONS)) { OPEN_ITEMS[id] = { name: p.name, blurb: p.blurb, icon: `/open/icons/${id.replace(/_/g, '-')}.svg`, stack: 20, kind: 'material' }; ITEM_GROUP[id] = 'alchemy' }
export const BAIT_FROM: Readonly<Record<string, number>> = { mast: 2, shimmerscale: 3, clickclaw: 3, glowfin: 3 }
// YARROW'S BAIT PAGE (canon: CANON/game/yarrow-baitmaker-lines-script.md › C, SIGNED 11-21; build = hub 9bf57e68 #15615): Yarrow's
//    teach beat hands the keeper a Mast (the look-alike, kept), a few Bait and this page. READING it once (the bag card) marks
//    the bag; from then every bait cut, in the bag or at the Rinnshop bench, makes one more. Nothing is gated on it.
//    Both marks ride in `gifts` because that record already survives every bag op and every reload (the 11-16 fix).
export const BAIT_PAGE = 'bait_page'
export const GIFT_YARROW_TAUGHT = 'yarrow_teach', GIFT_BAIT_READ = 'bait_page_read'
export const YARROW_GIFT_BAIT = 3
OPEN_ITEMS[BAIT_PAGE] = { name: 'Bait Page', blurb: 'A folded page from Yarrow. Read it once: every bait you cut after makes one more.', icon: '/open/icons/journal-page.svg', stack: 1, kind: 'material' }
export const hasGift = (inv: Inv, g: string) => (inv.gifts ?? []).includes(g)
// KAEL'S INVITE (BETA M73, opening-chain.ts): the note the keeper carries from the start. Handed once (GIFT_KAEL_INVITE) by the
//    chain's store, never by newInv: an old keeper already past Kael's yard is not handed one (the old-save rule).
OPEN_ITEMS[KAEL_INVITE] = { name: KAEL_INVITE_NAME, blurb: KAEL_INVITE_BLURB, icon: '/open/icons/kael-invite.svg', stack: 1, kind: 'material' }
/** Hand the note once: null when it was already handed (read or not) or the bag has no room (the store retries later). */
export function giveInvite(inv: Inv): Inv | null {
  if (hasGift(inv, GIFT_KAEL_INVITE)) return null
  const r = give(inv, KAEL_INVITE, 1)
  return r.left > 0 ? null : withGift(r.inv, GIFT_KAEL_INVITE)
}
// KAEL'S JOURNAL PAGE (BETA M73 s3): found at Kael's yard, handed once (GIFT_KAEL_PAGE) by the chain's yard watcher.
OPEN_ITEMS[KAEL_PAGE] = { name: KAEL_PAGE_NAME, blurb: KAEL_PAGE_BLURB, icon: '/open/icons/journal-page.svg', stack: 1, kind: 'material' }
/** Hand the page once: null when it was already handed or the bag has no room (the watcher retries). */
export function givePage(inv: Inv): Inv | null {
  if (hasGift(inv, GIFT_KAEL_PAGE)) return null
  const r = give(inv, KAEL_PAGE, 1)
  return r.left > 0 ? null : withGift(r.inv, GIFT_KAEL_PAGE)
}
// THE CELL HOUSING (BETA M108 s2): Hollis builds it on Pay and hands it over once (GIFT_CELL_HOUSING); the keeper fits it at
//    Kael's yard (E at Franky), which uses it up. Name + blurb = ★ SIGNED (batch 11-23b › B MAIN; signed-lines-m108b.test.ts).
OPEN_ITEMS[CELL_HOUSING] = { name: 'a cell housing', blurb: "For Franky. Fit it at Kael's yard.", icon: '', stack: 1, kind: 'material' }
/** Hand the housing once: null when it was already handed or the bag has no room (Pay is then refused, nothing taken). */
export function giveHousing(inv: Inv): Inv | null {
  if (hasGift(inv, GIFT_CELL_HOUSING)) return null
  const r = give(inv, CELL_HOUSING, 1)
  return r.left > 0 ? null : withGift(r.inv, GIFT_CELL_HOUSING)
}
const withGift = (inv: Inv, g: string): Inv => (hasGift(inv, g) ? inv : { ...inv, gifts: [...(inv.gifts ?? []), g] })
/** How much bait one `id` cuts into for this bag: the table, +1 once the Bait Page is read. 0 = not bait food. */
export const baitYield = (inv: Inv, id: string) => (BAIT_FROM[id] ? BAIT_FROM[id] + (hasGift(inv, GIFT_BAIT_READ) ? 1 : 0) : 0)
/** Read the Bait Page: null when the bag holds no page or it is already read. */
export function readBaitPage(inv: Inv): Inv | null {
  if (hasGift(inv, GIFT_BAIT_READ) || countOf(inv, BAIT_PAGE) < 1) return null
  return withGift(inv, GIFT_BAIT_READ)
}
/** Yarrow's teach beat hands over the Mast, the Bait and the page, once. All or nothing: null when already taught or when
 *  it would not all fit (the beat stays armed, so the page is never lost to a full bag). */
export function yarrowTeach(inv: Inv): Inv | null {
  if (hasGift(inv, GIFT_YARROW_TAUGHT)) return null
  let out = inv
  for (const [id, n] of [['mast', 1], ['bait', YARROW_GIFT_BAIT], [BAIT_PAGE, 1]] as const) { const r = give(out, id, n); if (r.left > 0) return null; out = r.inv }
  return withGift(out, GIFT_YARROW_TAUGHT)
}
/** What the HUD says when the last bait is gone: where more comes from, so it is never a dead end. */
export const NO_BAIT_LINE = 'No bait left. Make more in the bag from a small catch, or mast off a pruned tree.'
// FARMING (ather/farming.ts): graded seeds and crops are ids, not table rows: `seed:<crop>:<grade>`, `crop:<crop>:<grade>`.
const gradedDef = (id: string): ItemDef | null => {
  const g = parseGraded(id); if (!g) return null
  const c = CROPS[g.crop], seed = g.kind === 'seed'
  return { name: seed ? `${c.name} seed · ${g.grade}` : `${c.name} · ${g.grade}`, icon: `/open/icons/${seed ? 'seed' : 'crop'}-${g.crop.replace(/_/g, '-')}.svg`, stack: 99, kind: 'material',
    blurb: seed ? `Plant it in a bed at your Herb Pad. Grade ${g.grade}: the crop comes up the same grade.` : `Grown in your Herb Pad. Grade ${g.grade}.` }
}
for (const c of Object.keys(CROPS) as (keyof typeof CROPS)[]) for (const g of GRADES) { ITEM_GROUP[seedId(c, g)] = 'farming'; ITEM_GROUP[cropId(c, g)] = 'farming' }
// M57 ALCHEMY (ather/alchemy-set.ts): a step's product `alc:<id>[:<grade>]` and a bottle `potion:<id>:<grade>` are ids too.
const alcDef = (id: string): ItemDef | null => {
  const name = alcName(id); if (!name) return null
  if (isAlcPotion(id)) {
    const e = effectOf(id)!
    const does = 'heal' in e ? `Heals ${e.heal}.` : 'mana' in e ? `Restores ${e.mana} mana.` : 'regen' in e ? `Mana comes back ×${e.regen} as fast for ${Math.round(e.ms / 60_000)} min.` : `Gathering XP +${Math.round(e.xp * 100)}% for ${Math.round(e.ms / 60_000)} min.`
    return { name, icon: `/open/icons/potion-${id.split(':')[1]}.svg`, stack: 20, kind: 'material', blurb: `Hold it and click to drink. ${does} Potency from the grade of what went in.` }   // tools/art/potion_icons.py
  }
  return { name, icon: '', stack: 99, kind: 'material', blurb: 'Part of a potion. Take it to the next alchemy station.' }
}
for (const x of Object.keys(INTERMEDIATES)) { ITEM_GROUP[`alc:${x}`] = 'alchemy'; for (const g of GRADES) ITEM_GROUP[alcId(x, g)] = 'alchemy' }
for (const p of Object.keys(ALC_POTIONS)) for (const g of GRADES) ITEM_GROUP[potionId(p, g)] = 'alchemy'
// M242 s2 (ather/planter-grade.ts): a graded fruit off a planter box, `fruit:<fruit>:<grade>` (C..S; a D fruit is the plain id).
const fruitDef = (id: string): ItemDef | null => {
  const f = id.startsWith('fruit:') ? parseFruitGrade(id) : null; if (!f) return null
  const base = OPEN_ITEMS[f.fruit]
  return { name: `${base?.name ?? f.fruit} · ${f.grade}`, icon: base?.icon ?? '', stack: 99, kind: 'material', blurb: `Grown in a Planter Box. Grade ${f.grade}.` }
}
for (const id of GRADED_FRUIT_IDS) ITEM_GROUP[id] = 'cooking'
// ★ M366 (canon 'GRADES WIN', Alex 12-02): a graded dish `dish:<dish>:<G>` (C..S; a D dish is the plain id), cooked from graded
//    inputs (ather/cooking.ts dishGrade). Its base dish's icon + line, the grade in the name (the potions' '· G' label shape).
const dishDef = (id: string): ItemDef | null => {
  const d = id.startsWith('dish:') ? parseDishGrade(id) : null; if (!d) return null
  const base = OPEN_ITEMS[d.dish]
  return { name: `${base?.name ?? d.dish} · ${d.grade}`, icon: base?.icon ?? '', stack: 20, kind: 'material', blurb: base?.blurb ?? '' }
}
for (const id of GRADED_DISH_IDS) ITEM_GROUP[id] = 'cooking'
/** M510 walk 9 N6: a keys item's Bag icon (the Bag showed a 'Cou' text stub). The courser's own swatch (body + cabin paint, the same
 *  chip the Character tab's Keys slot shows: shared/courser-keys.ts courserSwatch) with a key drawn over it, as an inline SVG. */
export const keysIcon = (modelId: string): string => {
  const m = modelById(modelId)   // an unknown id = the stock Darter (courser-lot.ts)
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect x="2" y="8" width="32" height="20" rx="6" fill="${m.look.cabin}"/><rect x="2" y="8" width="32" height="15" rx="6" fill="${m.look.body}"/><g fill="none" stroke="#fff3d6" stroke-width="2.6" stroke-linecap="round"><circle cx="11.5" cy="18" r="4.2"/><path d="M15.7 18h14M25.5 18v4.2M29.2 18v3"/></g></svg>`)}`
}
OPEN_ITEMS.courser_keys.icon = keysIcon('darter')   // the mailbox keys open the stock Darter (shared/courser-keys.ts KEYS_ITEM)
/** BETA M422 fix: a bought courser's keys ('courser_keys:<model>'), named for the courser (placeholder label, @lark) */
function keysDef(id: string): ItemDef | null {
  if (!id.startsWith('courser_keys:')) return null
  const m = MODELS.find(x => x.id === id.slice('courser_keys:'.length)); if (!m) return null
  return { name: `${m.name} keys`, blurb: '', icon: keysIcon(m.id), stack: 1, kind: 'material' }
}
export const itemDef = (id: string): ItemDef => OPEN_ITEMS[id] ?? keysDef(id) ?? gradedDef(id) ?? alcDef(id) ?? fruitDef(id) ?? dishDef(id) ?? { name: id.replace(/_/g, ' '), blurb: '', icon: '', stack: 99, kind: 'material' }

/** lark 12-06a §4 MAIN (SIGNED 12-10, athernyx 5e08f0d): a counted item in a line. One = the word 'one' + the name; many = the figure + the
 *  item's plural (none set = the name unchanged). Stacks join with 'and' (two) or commas with 'and' before the last (three or more). */
export const countedItem = (s: Stack) => s.n === 1 ? `one ${itemDef(s.id).name}` : `${s.n} ${itemDef(s.id).plural ?? itemDef(s.id).name}`
export const joinAnd = (xs: readonly string[]) => xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`
/** the teacher's hand-over (glade-teach-pads-view.tsx): 'Hazel hands you one Goldwood Log.' / 'Hazel hands you 4 Goldwood Logs.' */
export const handOverLine = (who: string, gave: readonly Stack[]) => `${who} hands you ${joinAnd(gave.map(countedItem))}.`

export const HOTBAR = 8, BAG = 24, SLOTS = HOTBAR + BAG
export type Stack = { id: string; n: number }
export interface Inv { v: 1; slots: (Stack | null)[]; /** one-off gifts already handed over (an older bag gets each once) */ gifts?: string[] }

/** M71 s2 (Magii 43fef80 #6): a NEW bag starts with 3 free waymarks; Greg sells more (garden-fold.ts WAYMARK_PRICE). A keeper
 *  from before this (LEGACY_WAYMARKS, the old 12) keeps every waymark: a saved bag is never touched, and a bag first made
 *  for a keeper who already has a garden save is made at the old count. */
export const FREE_WAYMARKS = 3, LEGACY_WAYMARKS = 12
/** How many waymarks a bag made NOW starts with: the free count (or the old 12 for an existing keeper) less those planted. */
export const startingWaymarks = (planted: number, legacy: boolean) => Math.max(0, (legacy ? LEGACY_WAYMARKS : FREE_WAYMARKS) - Math.max(0, planted))

export function newInv(waymarks = FREE_WAYMARKS): Inv {
  const slots: (Stack | null)[] = Array(SLOTS).fill(null)
  // ★ no gun (Alex 11-18): weapons are equipment (the Character tab's primary / secondary), never bag items
  if (waymarks > 0) slots[0] = { id: 'waymark', n: waymarks }
  slots[1] = { id: 'bait', n: STARTING_BAIT }   // rinning (ather/rinning.ts): hold it, click the water
  return { v: 1, slots, gifts: ['bait1'] }
}
// ⚠ keeps `gifts`: dropping it (11-16) re-armed the one-off bait gift, so every reload after any bag change handed out
// 10 more bait
const clone = (inv: Inv): Inv => ({ v: 1, slots: inv.slots.map(s => (s ? { ...s } : null)), ...(inv.gifts ? { gifts: [...inv.gifts] } : {}) })

export const countOf = (inv: Inv, id: string) => inv.slots.reduce((a, s) => a + (s?.id === id ? s.n : 0), 0)

/** Add n of an item: top up matching stacks (hotbar first), then empty slots. Returns the new inv and what did not fit. */
export function give(inv: Inv, id: string, n: number): { inv: Inv; left: number } {
  const out = clone(inv), max = itemDef(id).stack
  let left = n
  for (const s of out.slots) if (left > 0 && s?.id === id && s.n < max) { const t = Math.min(left, max - s.n); s.n += t; left -= t }
  // BETA M422 fix: courser keys go to the BAG (never the hotbar); only a full bag lets them onto the hotbar, so keys are never lost
  const order = isKeysItem(id) ? [...Array(BAG).keys()].map(k => k + HOTBAR).concat([...Array(HOTBAR).keys()]) : [...Array(SLOTS).keys()]
  for (const i of order) { if (left <= 0) break; if (!out.slots[i]) { const t = Math.min(left, max); out.slots[i] = { id, n: t }; left -= t } }
  return { inv: out, left }
}
// ── BETA M422 FIX (Alex 12-06: "lets not clutter the hotbar"): COURSER KEYS NEVER SIT ON THE HOTBAR. They are worn in the Character
// tab's Keys slot (shared/courser-keys.ts) and kept in the bag; nothing moves them onto slots 0..7, and an older bag's keys on the
// hotbar move to the bag once (keysOffHotbar, called by the bag store). Same id rule as courser-keys.ts › courserOfKeys.
export const isKeysItem = (id: string | null | undefined): boolean => !!id && (id === 'courser_keys' || (id.startsWith('courser_keys:') && id.length > 'courser_keys:'.length))
/** would the stack now at `at` land on the hotbar as keys after a move from `from` to `to`? (move swaps unless it merges) */
const keysOntoHotbar = (inv: Inv, from: number, to: number) =>
  (to < HOTBAR && isKeysItem(inv.slots[from]?.id)) || (from < HOTBAR && isKeysItem(inv.slots[to]?.id) && inv.slots[to]?.id !== inv.slots[from]?.id)
/** An older bag's courser keys on the hotbar go to the first empty BAG slot (a full bag leaves them where they are: never lost).
 *  `moved` = the keys ids moved (the caller wears the first if none are worn: "into the character slot, once"). Pure. */
export function keysOffHotbar(inv: Inv): { inv: Inv; moved: string[] } {
  if (!inv.slots.slice(0, HOTBAR).some(s => isKeysItem(s?.id))) return { inv, moved: [] }
  const out = clone(inv), moved: string[] = []
  for (let i = 0; i < HOTBAR; i++) {
    const s = out.slots[i]; if (!s || !isKeysItem(s.id)) continue
    const to = [...Array(BAG).keys()].map(k => k + HOTBAR).find(k => !out.slots[k])
    if (to === undefined) break
    out.slots[to] = s; out.slots[i] = null; moved.push(s.id)
  }
  return { inv: out, moved }
}
/** Take n of an item, from the bag first so the hotbar's stack lasts. Returns null when there is not enough. */
export function take(inv: Inv, id: string, n: number): Inv | null {
  if (countOf(inv, id) < n) return null
  const out = clone(inv)
  let need = n
  for (let i = SLOTS - 1; i >= 0 && need > 0; i--) {
    const s = out.slots[i]; if (s?.id !== id) continue
    const t = Math.min(need, s.n); s.n -= t; need -= t
    if (s.n === 0) out.slots[i] = null
  }
  return out
}
/** Cut ONE of `id` into bait (BAIT_FROM). Null when it is not bait food, the bag has none, or the bait would not fit. */
export function makeBait(inv: Inv, id: string): { inv: Inv; made: number } | null {
  const made = baitYield(inv, id); if (!made) return null
  const less = take(inv, id, 1); if (!less) return null
  const r = give(less, 'bait', made)
  return r.left > 0 ? null : { inv: r.inv, made }
}
/** Drop the stack at `from` onto `to`: merge into a matching stack (overflow stays behind), else swap. */
export function move(inv: Inv, from: number, to: number): Inv {
  if (from === to || !inv.slots[from]) return inv
  if (keysOntoHotbar(inv, from, to)) return inv   // BETA M422 fix: keys stay off the hotbar
  const out = clone(inv), a = out.slots[from]!, b = out.slots[to]
  if (b && b.id === a.id) {
    const max = itemDef(a.id).stack, t = Math.min(a.n, max - b.n)
    b.n += t; a.n -= t
    if (a.n === 0) out.slots[from] = null
  } else { out.slots[to] = a; out.slots[from] = b }
  return out
}
/** Split half a stack (rounded down) into the first empty slot of the same section, else any empty slot. */
export function split(inv: Inv, at: number): Inv {
  const s = inv.slots[at]; if (!s || s.n < 2) return inv
  const out = clone(inv), half = Math.floor(s.n / 2)
  const sameSection = at < HOTBAR ? [...Array(HOTBAR).keys()] : [...Array(BAG).keys()].map(k => k + HOTBAR)
  const to = [...sameSection, ...Array(SLOTS).keys()].find(i => !out.slots[i])
  if (to === undefined || (to < HOTBAR && isKeysItem(s.id))) return inv
  out.slots[at]!.n -= half; out.slots[to] = { id: s.id, n: half }
  return out
}
/** Shift-click: send a stack across, hotbar ↔ bag (merging first). Unchanged if there is no room. */
export function quickMove(inv: Inv, at: number): Inv {
  const s = inv.slots[at]; if (!s) return inv
  if (at >= HOTBAR && isKeysItem(s.id)) return inv   // BETA M422 fix: keys stay off the hotbar
  const range = at < HOTBAR ? [...Array(BAG).keys()].map(k => k + HOTBAR) : [...Array(HOTBAR).keys()]
  let out = clone(inv)
  for (const i of range) if (out.slots[i]?.id === s.id) { out = move(out, at, i); if (!out.slots[at]) return out }
  const empty = range.find(i => !out.slots[i])
  return empty === undefined ? out : move(out, at, empty)
}

export const INV_KEY = 'open.inv.v1'
/** Load the keeper's bag, or a fresh one. `waymarksLeft` seeds a fresh bag for a keeper who already planted some. */
/** Guns left the bag (11-18): an older bag's gun stacks are taken out (weapons are equipment, loadout.ts). Pure. */
export const dropGuns = (i: Inv): Inv => (i.slots.some(x => x && OPEN_ITEMS[x.id]?.kind === 'gun') ? { ...i, slots: i.slots.map(x => (x && OPEN_ITEMS[x.id]?.kind === 'gun' ? null : x)) } : i)

/** M207: an M204 spice (`<el>_spice`) in an older bag becomes its element's infusion, in place, count kept. Pure. */
export const renameSpices = (i: Inv): Inv => (i.slots.some(x => x && x.id in LEGACY_SPICE) ? { ...i, slots: i.slots.map(x => (x && x.id in LEGACY_SPICE ? { ...x, id: LEGACY_SPICE[x.id] } : x)) } : i)

/** M204 s3: a RETIRED crop (farming.ts RETIRED_CROPS, canon 35c83eb) in an older bag becomes its replacement (Goldleaf), in place, grade and
 *  count kept (farming.ts renameRetired). Pure; a bag with none is returned as is. */
export const renameRetiredCrops = (i: Inv): Inv => (i.slots.some(x => x && renameRetired(x.id) !== x.id) ? { ...i, slots: i.slots.map(x => (x && renameRetired(x.id) !== x.id ? { ...x, id: renameRetired(x.id) } : x)) } : i)

/** M234 s1b: a canon-CUT item (the spirit bottles, athernyx d0211ca + 30d19fd) has no successor and is dropped from a bag. Pure. */
export const dropCutStacks = (i: Inv): Inv => (i.slots.some(x => x && isCutItem(x.id)) ? { ...i, slots: i.slots.map(x => (x && isCutItem(x.id) ? null : x)) } : i)

export function loadInv(waymarksLeft = FREE_WAYMARKS): Inv {
  try {
    const v = JSON.parse(localStorage.getItem(keeperKey(INV_KEY)) ?? 'null')
    if (v?.v === 1 && Array.isArray(v.slots) && v.slots.length === SLOTS) {
      // ★ tools are not bag items (Alex 11-15, the stance: "interacting with a node should just automatically use the right
      // tool"): they sit in the sockets round the mana orb (engine/tools.ts). A Worn Blade a bag got for an hour on 11-15
      // is taken back out here.
      let out: Inv = v.slots.some((x: Stack | null) => x?.id === 'worn_blade') ? { ...v, slots: v.slots.map((x: Stack | null) => (x?.id === 'worn_blade' ? null : x)) } : v
      // ★ guns left the bag (Alex 11-18: "i have a repeater in my hotbar that shouldnt be there ... remove it"): weapons are
      // equipment now (loadout.ts), so any gun stack is taken out of an older bag
      out = dropGuns(out)
      // the bait floor shipped an hour as 'forage' before canon named it MAST (11-17): rename it in place
      if (out.slots.some((x: Stack | null) => x?.id === 'forage')) out = { ...out, slots: out.slots.map((x: Stack | null) => (x?.id === 'forage' ? { ...x, id: 'mast' } : x)) }
      out = renameSpices(out)   // M207: M204's spices are now the infusions
      out = renameRetiredCrops(out)   // M204 s3: a retired crop loads as its replacement (Goldleaf)
      out = dropCutStacks(out)   // M234 s1b: a canon-CUT item (voxel/salvage.ts › CUT_ITEMS) loads as nothing
      // rinning arrived (11-15): an older bag is handed the starting bait once
      if (!(out.gifts ?? []).includes('bait1')) out = { ...give(out, 'bait', STARTING_BAIT).inv, gifts: [...(out.gifts ?? []), 'bait1'] }
      return out
    }
  } catch { /* private window */ }
  return newInv(waymarksLeft)
}
/** Is there a bag saved for this keeper (so loadInv reads it rather than making one)? */
export function hasSavedInv(): boolean { try { return localStorage.getItem(keeperKey(INV_KEY)) !== null } catch { return false } }
export function saveInv(inv: Inv) { try { localStorage.setItem(keeperKey(INV_KEY), JSON.stringify(inv)) } catch { /* private window */ } }
