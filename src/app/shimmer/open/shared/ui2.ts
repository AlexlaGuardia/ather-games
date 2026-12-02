// M362 s3: the UI art pass on the PACK panel, behind ?ui2=1 (default OFF). The kit is pre-rendered (Blender, s2:
// tools/art/m362/kit_render.py), cut to public/open/ui2/: a 9-slice frame (CSS border-image), the slot tile in three
// states, the title plaque (the title stays live text) and four redone icons. Alex 12-02: a golden glow on the details.
// Pure so it is tested (ui2.test.ts); the look lives in ui2.css.

/** True when the page was opened with ?ui2=1. */
export const ui2From = (search: string): boolean => new URLSearchParams(search).get('ui2') === '1'
let on: boolean | null = null
/** Read once per page load (the pack only mounts in the browser). */
export const ui2On = (): boolean => {
  if (on === null) on = typeof window !== 'undefined' && ui2From(window.location.search)
  return on
}

export const UI2_DIR = '/open/ui2'
/** The frame: 512 px square, corners cut at 72 (144 at the 1024 render); shown at a 36 px border (2x density). */
export const UI2_FRAME = { src: `${UI2_DIR}/frame.webp`, slice: 72, border: 36 } as const
export const UI2_SLOT = { empty: `${UI2_DIR}/slot-empty.webp`, hover: `${UI2_DIR}/slot-hover.webp`, selected: `${UI2_DIR}/slot-selected.webp` } as const
export const UI2_PLAQUE = `${UI2_DIR}/plaque.webp`
/** The redone icons: s2's four + s4's eight (the rest of the pilot bag: the waymark, the three other element gems, the four
 *  condiments), each re-rendered off the item's own code-drawn svg. Every other item keeps its icon until its slice. */
export const UI2_ICONS: Readonly<Record<string, string>> = {
  raw_mana_shard: `${UI2_DIR}/icon-shard.webp`,
  earth_crystal: `${UI2_DIR}/icon-dinloid.webp`,
  golden_tonic: `${UI2_DIR}/icon-glaze.webp`,
  kael_invite: `${UI2_DIR}/icon-note.webp`,
  // M362 s4 (tools/art/m362/kit_render.py icon <state>)
  waymark: `${UI2_DIR}/icon-waymark.webp`,
  water_crystal: `${UI2_DIR}/icon-aqual.webp`,
  violet_crystal: `${UI2_DIR}/icon-fuli.webp`,
  storm_crystal: `${UI2_DIR}/icon-rhyloid.webp`,
  fuli_powder: `${UI2_DIR}/icon-fulipowder.webp`,
  aqual_sauce: `${UI2_DIR}/icon-aqualsauce.webp`,
  storm_broth: `${UI2_DIR}/icon-stormbroth.webp`,
  shard_salt: `${UI2_DIR}/icon-shardsalt.webp`,
}
/** The icon to show for an item: the kit's when the flag is on and the kit has one, else the item's own. */
export const ui2Icon = (id: string, own: string, kit: boolean): string => (kit && UI2_ICONS[id]) || own

/** Gold on the details (Alex 12-02): the plaque title, the tab labels, the section labels, the selected rim. */
export const GOLD = { hi: '#f6cf6a', mid: '#e9b13a', ink: '#9a6512' } as const
/** The plaque title: bright gold, a soft warm glow (text-shadow only: cheap on the UHD 630). */
export const GOLD_GLOW = '0 0 6px rgba(255,196,84,.75), 0 0 14px rgba(255,166,52,.45), 0 1px 0 rgba(40,20,6,.85)'
/** Gold ink on the parchment: darker, so it reads, with a faint warm halo. */
export const GOLD_INK_GLOW = '0 0 5px rgba(255,200,96,.65), 0 0 1px rgba(255,214,130,.9)'
