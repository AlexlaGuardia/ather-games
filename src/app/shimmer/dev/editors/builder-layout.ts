// M324 (audit C3): the World Builder's layout rules, kept pure so a test can pin them.
//   - which tools a map can use (the rail greys them, the fullscreen bar drops them)
//   - the tooltip on every tool (what it does + its key)
//   - the history list: the last HISTORY_SHORT published versions unless "show all"

export type LayoutTool = 'raise' | 'lower' | 'flatten' | 'smooth' | 'water' | 'dry' | 'falls' | 'void' | 'zone' | 'place' | 'nodes' | 'settle' | 'spray' | 'paint' | 'build' | 'districts' | 'borders'

export interface MapKind { green: boolean; solo: boolean; nyx: boolean; dash: boolean; /** M445 s3: the v2 Ather map (its cities carry districts) */ ather2?: boolean }

/** M367 s2: the maps the Paint brush works on = every map whose game ground is the shared ground material (ground-look.tsx, the comic
 *  ground): the Wilds, Ather v2, Moonwell Glade, Nyx and the Home Green. NOT the Dash course: its floor is its own sand mesh (dash-view). */
export const paintOn = (m: MapKind): boolean => !m.dash

/** the same rule the brush buttons used before M324: the Green is scenery only; Void / Nodes / Settlements are Wilds tools */
export function toolUsable(t: LayoutTool, m: MapKind): boolean {
  if (t === 'paint') return paintOn(m)   // M367 s2: Paint on every map whose ground is the comic ground (the Green too)
  if (t === 'borders') return !m.green && !m.dash   // M455 s2: the district-border paint on every land map (the Green and the Dash floor have no districts)
  if (t === 'build') return true   // M447 s1: Build holds Roads (sculpt maps) and the Hotbar (scenery maps); each tab says where it is off
  if (m.green) return false
  if ((t === 'void' || t === 'nodes' || t === 'settle') && (m.solo || m.nyx)) return false
  if (t === 'spray' && !m.dash) return false
  if (t === 'districts') return !!m.ather2   // M445 s3: the cities' districts live on the v2 map only
  return true
}

/** the keyboard picks TOOLS[0..8] with 1-9 (TerrainEditor's onKey); past 9 a tool has no key */
export function toolKey(index: number): string | null {
  return index >= 0 && index < 9 ? String(index + 1) : null
}

// plain functional labels (owner-only UI; listed for @lark in the M324 report)
export const TOOL_TIP: Record<LayoutTool, string> = {
  raise: 'Raise: lifts the ground under the brush',
  lower: 'Lower: digs the ground down under the brush',
  flatten: 'Flatten: levels to the height under your first click',
  smooth: 'Smooth: evens out bumps under the brush',
  water: 'Water: paints water at the water level; it fills wherever the level stands above the ground',
  dry: 'Dry: removes painted water and waterfall lines under the brush',
  falls: 'Falls: drag along a cliff edge, water springs out of it and falls to the lower side',
  void: 'Void: erases or paints the cloud voids (V toggles)',
  zone: 'Zone: drag a building zone; click a zone to tag or delete it',
  place: 'Place: puts scenery on the ground',
  nodes: 'Nodes: paints where trees, crystals and seams grow',
  settle: 'Settlements: add, move or remove settlements',
  spray: 'Spray can: marks the course line',
  paint: 'Paint: sprays the comic ground (Terrain or Paths)',
  build: 'Build: Roads (drag a road, the ground levels under it) and the Hotbar (decorations)',
  districts: 'Districts: drag a city district\'s line points or its champion spot',
  borders: 'Borders: paint district borders (a colour per city, Wilds yellow, lone villages brown)',
}

/** the tooltip a tool button carries: what it does, its key, and why it is off on this map */
export function toolTitle(t: LayoutTool, index: number, m: MapKind): string {
  const k = toolKey(index)
  const key = k ? ` (key ${k})` : ''
  if (toolUsable(t, m)) return `${TOOL_TIP[t]}${key}`
  return `${TOOL_TIP[t]}${key} · not on this map`
}

export const HISTORY_SHORT = 5

/** newest first; `all` false = the newest HISTORY_SHORT. `hidden` = how many the short list leaves out */
export function historyRows<V>(newestFirst: V[], all: boolean): { rows: V[]; hidden: number } {
  if (all || newestFirst.length <= HISTORY_SHORT) return { rows: newestFirst, hidden: 0 }
  return { rows: newestFirst.slice(0, HISTORY_SHORT), hidden: newestFirst.length - HISTORY_SHORT }
}
