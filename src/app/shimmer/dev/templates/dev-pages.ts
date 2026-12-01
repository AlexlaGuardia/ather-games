/**
 * THE DEV SURFACE, IN ONE PLACE — every standalone dev route this repo ships.
 *
 * ★★★ WHY THIS EXISTS (2026-09-01, hub lane). Alex: *"i feel like there is way more than i even
 * know about lol so at the very least i should be able to navigate trough it."* He was right, and
 * the number is the argument: **sixteen standalone pages under `/shimmer/dev/`, of which exactly
 * ONE — `dialogue` — was linked from anywhere in the UI.** The other fifteen were reachable only
 * by typing a URL you had to already know. Fourteen of them were built in a nine-day burst between
 * 2026-08-23 and 08-31, several of them *because* Alex said he was flying blind, and then shipped
 * into a place he could not click to.
 *
 * ⚠ THE DISCOVERY MECHANISM WAS ALREADY BUILT AND NEARLY EMPTY. `command-registry.ts` had 30
 * editor modes and **two** navigate entries. The Ctrl-K palette, the category dots, the grouping —
 * all of it worked. Nobody registered anything, because registering was a separate act of memory
 * from shipping the page. That is the whole failure, and it is why `dev-pages.test.ts` makes the
 * registration MANDATORY rather than polite: a new dev page is red until it appears here.
 *
 * ── WHAT BELONGS HERE ────────────────────────────────────────────────────────────────────────
 * Standalone dev ROUTES. The thirty editors inside `/shimmer/dev?mode=x` are not routes; they live
 * in `EDITOR_MAP` + `TAB_GROUPS` in `../page.tsx` and are already navigable. This file is for the
 * pages that have their own URL, including the ones outside `/shimmer/dev/` entirely — which were
 * the most invisible of all, since nothing in the Shimmer dev hub even hints they exist.
 *
 * ── THE BLURB IS NOT DECORATION ──────────────────────────────────────────────────────────────
 * Every blurb below is lifted from the page's OWN header comment, because those headers are good
 * and because a second, independently-worded description is a copy that rots away from its source
 * (PATTERNS 2026-08-22: a mirror reads as corroboration). If a page's purpose changes, its header
 * changes, and this line should be re-copied from it — not re-invented here.
 */

export type DevGroup = 'glass' | 'bench' | 'editor' | 'proto'

/**
 * ★ 2026-11-19. Alex: "im not sure whats what.. clean this page up a bit of stale tools from voxel
 * and the pixel versions". `group` says what KIND of tool a page is; `era` says which GAME it serves,
 * and the index leads with era. `live` = imports open/shared models (the open world). `other` = a
 * different game. ★ M214 (11-26, Alex: 'a graveyard of old tools'): the `old` era (30 voxel / play3d /
 * pixel routes) was REMOVED from the app; git keeps every one, and DEV_ARCHIVE.md at the repo root lists
 * each route with the sha to bring it back from.
 */
export type DevEra = 'live' | 'other'

export const DEV_ERAS: Record<DevEra, { label: string; note: string }> = {
  live: {
    label: 'Ather, the live game',
    note: 'Tools for the open world: the Ather plot, the Wilds and the continent. Start here.',
  },
  other: {
    label: 'Other games',
    note: 'Tools for the vault and Nolmir.',
  },
}

export const DEV_ERA_ORDER: DevEra[] = ['live', 'other']

export interface DevPage {
  /** Route path, exactly as the browser sees it. */
  path: string
  /** Short name for the index card and the palette. */
  title: string
  /** One line, lifted from the page's own header comment. */
  blurb: string
  group: DevGroup
  /** Which game this serves. `live` = the open world (Ather plot, the Wilds, the continent). */
  era: DevEra
  /** Extra search terms for Ctrl-K. */
  keywords?: string[]
}

export const DEV_GROUPS: Record<DevGroup, { label: string; note: string }> = {
  glass: {
    label: 'Looking glasses',
    note: 'One thing, isolated, so a LOOK can settle it instead of a walk through the world.',
  },
  bench: {
    label: 'Benches',
    note: 'Drive a system with no world under it, and judge how it behaves.',
  },
  editor: {
    label: 'Editors',
    note: 'Author something and save it. These have their own route rather than a hub tab.',
  },
  proto: {
    label: 'Prototypes & spikes',
    note: 'Standalone routes kept because they still answer a question. Not maintained as tools.',
  },
}

export const DEV_PAGES: DevPage[] = [
  // ── Looking glasses ─────────────────────────────────────────────────────────────────────────
  {
    path: '/shimmer/dev/blueprints',
    title: 'The Settlement Worktable',
    blurb: "Draw a Moglin's workshop for a Moonwell Glade lot with the keeper's own house parts; Save and it stands on that lot.",
    group: 'editor',
    era: 'live',
    keywords: ['blueprint', 'settlement', 'glade', 'moglin', 'workshop', 'house', 'walls', 'building', 'worktable', 'lot'],
  },
  {
    path: '/shimmer/dev/folk',
    title: 'The Folk Bench',
    blurb: 'The human NPC rig: Gregory and four unnamed folk, beside a keeper for height and a Moglin for scale.',
    group: 'glass',
    era: 'live',
    keywords: ['folk', 'npc', 'gregory', 'villager', 'human', 'rig', 'character', 'wave', 'talk'],
  },
  {
    path: '/shimmer/dev/sky',
    title: 'The Ather sky',
    blurb: 'The Core at every hour: blaze by day, banked to a veined coal by night, the rim kindling in the turn.',
    group: 'glass',
    era: 'live',
    keywords: ['sky', 'core', 'day', 'night', 'dusk', 'dawn', 'flecks', 'coal', 'canon'],
  },
  {
    path: '/shimmer/dev/keeper-body',
    title: 'The Keeper Body Bench',
    blurb: 'Rayman or a segmented doll? One rig, two looks, side by side.',
    group: 'glass',
    era: 'live',
    keywords: ['keeper', 'body', 'rayman', 'doll', 'rig', 'joints', 'walk', 'multiplayer', 'avatar'],
  },
  {
    path: '/shimmer/dev/moglins',
    title: 'The Moglin Bench',
    blurb: 'The ONE Moglin body: every look and coat, its poses, and the dials that tune it for every Moglin in the game (owner saves).',
    group: 'glass',
    era: 'live',
    keywords: ['moglin', 'model', 'folk', 'villager', 'dials', 'proportions', 'garb', 'rig', 'character'],
  },
  {
    path: '/shimmer/dev/moglin-looks',
    title: 'The Moglin Looks',
    blurb: "The Glade's named Moglins in their locked looks, front, side and back.",
    group: 'glass',
    era: 'live',
    keywords: ['moglin', 'hazel', 'sax', 'yarrow', 'glade', 'look', 'character'],
  },
  {
    path: '/shimmer/dev/friends',
    title: 'The Friends Bench',
    blurb: 'Bonn, Otto and Tess grown, front, side and back, with their talk, wave and walk.',
    group: 'glass',
    era: 'live',
    keywords: ['friends', 'bonn', 'otto', 'tess', 'glade', 'look', 'character'],
  },
  {
    path: '/shimmer/dev/greg-blue',
    title: 'The Greg and Blue Bench',
    blurb: 'Gregory in his locked look, front, side and back, seated or walking, and Blue, his old Dewbear.',
    group: 'glass',
    era: 'live',
    keywords: ['greg', 'gregory', 'blue', 'dewbear', 'glade', 'look', 'character'],
  },
  {
    path: '/shimmer/dev/hands',
    title: 'The Hands Tuner',
    blurb: 'Place the first-person hands in each key pose: rest, run, jump, cast.',
    group: 'glass',
    era: 'live',
    keywords: ['hands', 'gloves', 'first person', 'viewmodel', 'tune', 'run', 'jump', 'cast', 'pose'],
  },
  {
    path: '/shimmer/dev/anim',
    title: 'The Animation Editor',
    blurb: 'Keyframe the Keeper or any spirit: timeline, pose sliders, first-person + orbit panels, save clips the game plays.',
    group: 'glass',
    era: 'live',
    keywords: ['animation', 'animate', 'clip', 'keyframe', 'timeline', 'pose', 'keeper', 'spirit', 'rig'],
  },
  {
    path: '/shimmer/dev/move-bench',
    title: 'The Move Workbench',
    blurb: 'Tacticals, signatures and spirit movelists: play a move in first-person + orbit panels, tune its FX from generated sliders, save the look the game plays.',
    group: 'glass',
    era: 'live',
    keywords: ['moves', 'move', 'cast', 'tactical', 'signature', 'fx', 'particles', 'vfx', 'workbench', 'spirit'],
  },
  {
    path: '/shimmer/dev/sounds',
    title: 'Game sounds',
    blurb: 'Audition every game sound and vote yay or nay: only a yay plays in the game.',
    group: 'glass',
    era: 'live',
    keywords: ['sound', 'sfx', 'audio', 'footstep', 'vote', 'yay', 'nay'],
  },
  {
    path: '/shimmer/dev/looks',
    title: 'Look review',
    blurb: 'Every board row waiting on your look, with its image and a Try-it link: Keep, Fix, Later or Kill saves for the hub.',
    group: 'glass',
    era: 'live',
    keywords: ['look', 'review', 'board', 'alex-look', 'verdict', 'keep', 'kill', 'queue'],
  },
  {
    path: '/shimmer/dev/assets',
    title: 'Asset ledger',
    blurb: 'Every model, icon, animation and effect still owed, by area and status, with audio counts from the sounds list; tap to change a status.',
    group: 'glass',
    era: 'live',
    keywords: ['assets', 'ledger', 'needed', 'placeholder', 'models', 'icons', 'todo', 'tracker', 'first 30'],
  },
  {
    path: '/shimmer/dev/guns',
    title: 'The Gun Tuner',
    blurb: 'Place the held gun and the gloves on it: hip, aim, run, fire.',
    group: 'glass',
    era: 'live',
    keywords: ['gun', 'weapon', 'first person', 'viewmodel', 'tune', 'aim', 'ads', 'recoil', 'sights', 'hands'],
  },
  {
    path: '/shimmer/dev/gun-kit',
    title: 'The Gun Kit',
    blurb: 'The reworked Backbone and Charred Rifle on rails, with swappable sights, side on and in hand (M81 blockout).',
    group: 'glass',
    era: 'live',
    keywords: ['gun', 'rail', 'sight', 'scope', 'backbone', 'charred', 'blockout', 'm81', 'model'],
  },
  {
    path: '/shimmer/dev/walker',
    title: 'The Walker Bench',
    blurb: 'The Walker Hollow in its locked look, front, side and back, at rest, in its wind-up, its lunge and its step.',
    group: 'glass',
    era: 'live',
    keywords: ['walker', 'hollow', 'shambler', 'look', 'goop'],
  },
  {
    path: '/shimmer/dev/champion',
    title: 'The Champion Bench',
    blurb: 'The reworked Hollow champion (M357), three silhouettes beside a keeper: rooted in its column or torn free, day or night.',
    group: 'glass',
    era: 'live',
    keywords: ['champion', 'hollow', 'boss', 'look', 'goop', 'm357'],
  },
  {
    // M214: KEPT. The live Options > dev panel links here, and BirthScreen writes the live keeper's
    // birth rune (keeperKey(BIRTH_KEY)), the same screen open/birth-gate.tsx mounts. So it serves the open world.
    path: '/shimmer/play3d/birth',
    title: 'Birth rune ritual',
    blurb: 'Spin the carousel, pick a rune, be born to it.',
    group: 'proto',
    era: 'live',
    keywords: ['rune', 'birth', 'ritual', 'onboarding'],
  },
  {
    path: '/vault/dev',
    title: 'Vault map editor',
    blurb: 'Pick a ladder slot (Area x Level), paint the run, save it live.',
    group: 'editor',
    era: 'other',
    keywords: ['vault', 'map', 'level', 'ladder', 'platformer'],
  },
  {
    path: '/nolmir/dev',
    title: 'Crucible editor',
    blurb: 'Nolmir’s integration hub — paint a layout with the mouse, balance-test it.',
    group: 'editor',
    era: 'other',
    keywords: ['nolmir', 'crucible', 'layout', 'terrarium'],
  },
  {
    path: '/nolmir/sfx-lab',
    title: 'SFX vibe lab',
    blurb: 'Three sonic directions mapped to game events, synthesized live, zero assets.',
    group: 'editor',
    era: 'other',
    keywords: ['nolmir', 'sound', 'sfx', 'audio', 'vibe'],
  },
]

/** Group order as the index renders them. Tools first, scratch last. */
export const DEV_GROUP_ORDER: DevGroup[] = ['glass', 'bench', 'editor', 'proto']

export function devPagesByGroup(group: DevGroup): DevPage[] {
  return DEV_PAGES.filter(p => p.group === group)
}
