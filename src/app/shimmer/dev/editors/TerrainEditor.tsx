'use client'

// ── BETA M62: THE TERRAIN EDITOR (/shimmer/dev?mode=terrain, owner only: the proxy 403s /shimmer/dev and /shimmer/save-*) ──
// Alex 11-21: sculpt the REAL Wilds from the dev tools, top-down and bare. Pick a tile, paint with RAISE / LOWER / FLATTEN (to the
// height under the first click) / SMOOTH, radius + strength, undo / redo, SAVE. Saving writes the edit layer
// (open/ather/wilds-edits.ts: sparse per-vertex deltas in world/wilds-edits.json) that the game's parse adds after relief and the
// void carve, so what is sculpted here is what keepers walk on the next load. Never the in-game B editor M38 had (Alex killed it).
//
// The ground shown is the game's ground: the tile and its 8 neighbours are parsed exactly as the Wilds stream does (zones, path
// clearing, road field, voids) but WITHOUT edits, kept as a base, and the edits are added on top live. The brush reaches into
// the neighbours, so a stroke on an edge raises both sides of the seam and the saved tiles meet.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { loadWilds, type WildsMeta } from '../../open/ather/wilds'
import { loadIndex, makeWorld, zonesOf, tileOf, TILE_M, type WildsWorld } from '../../open/ather/wilds-world'
import { WILDS_BASE, ATHER2_BASE, ather2FromUrl } from '../../open/ather/wilds-base'   // M396 s1 (v2): the 'Ather v2' map reads public/open/ather2
import { bandColourAt, useBands, REGIONS_URL } from '../../open/ather/bands'   // M396 s1/s2: the v2 Wilds' zone regions (the M395 bands map is gone)
import { loadNetwork, clearing, roadField, routeSettlementDraft } from '../../open/ather/network'
import { makeVoids, type IndexLike } from '../../open/ather/wilds-voids'
import { paintVoids, cellKey, cellOf, VCELL, type VoidEdits } from '../../open/ather/void-edits'
import { levelRoad, lineLength, resample, ROAD_DEFAULTS, ROAD_WIDTHS, ROAD_GRADES, ROAD_MIN_LEN } from '../../open/ather/road-level'   // M447 s1: the Build tool's Roads tab
import { traceRoad, RELEVEL_REACH } from '../../open/ather/road-relevel'   // M456: re-level a painted road (click it)
import { paintStroke, capPaintDelta, paintLevel, GROUND_PAINT_MAX, gpCell, gpKey, terrainOf, pathOf, GP_CELL, GP_TERRAIN, type GpMode, type GpTerrain, type GroundPaint } from '../../open/ather/ground-paint'   // M367 s1
import { paintDistrict, dpCell, dpKey, dpCellPainter, DP_CELL, type DistrictPaint } from '../../open/ather/district-paint'   // M455 s2 (s3: a shade per district)
import { BordersPanel, BORDERS_LABEL } from './borders-tool'   // M455 s2
import { paintNodeZones, zoneCode, zoneOf, nzCell, nzKey, NZ_CELL, NZ_STEPS, FOREST_PER_CELL, CRYSTAL_PER_CELL, KIND_PER_CELL, NODE_KIND_ZONES, isKindZone, type NodeZoneType, type NodeKindZone } from '../../open/ather/node-zones'   // M86
import type { Network } from '../../open/ather/network'
import { applyBrush, mergeEdits, EditHistory, BRUSHES, paintWater, foldWater, WATER_PREFIX, FALLS_PREFIX, addFall, removeFallsNear, fallLines, fallSheets, ponds, type Brush, type Edits, type BrushTile, type WaterMap } from '../../open/ather/wilds-edits'

import { ramp } from './terrain-ramp'
import type { FlyTile } from './BuilderFly'
import { STRENGTH_MIN, STRENGTH_MAX, stepStrength } from './fly-cam'
const BuilderFly = dynamic(() => import('./BuilderFly'), { ssr: false })   // M83 s1b: three only loads when Fly is opened
import { AUTOSAVE_MS, savedAgo, staleDraftBadge, isBuilderMap, type Layer, type Index, type BuilderMap } from '../../world/builder'
import { gladeWaterAt } from '../../open/ather/glade-layer'
import { GLADE_BRUSH_TILE, GLADE_LAYER_TILE, GLADE_WATER_Y, sampleGladeBase, triLerp } from '../../world/glade-builder'
import { gladeZoneGround } from '../../open/ather/glade-cluster'
import { poolOver, POOL_Y } from '../../open/ather/moonwell-water'
import { NYX_REGION, NYX_WATER_Y, nyxBrushTile, nyxTiles, sampleNyxTile, nyxN, nyxOrigin } from '../../world/nyx-builder'
import BuilderOverview from './BuilderOverview'
import type { OvTile, OvSource } from './builder-overview'
import { loadRegion, type Region } from '../../open/region'
import { wildsOverlay, wildsPathRoads, gladeOverlay, greenOverlay, nyxOverlay, poisIn, roadsIn, outlinesIn, lineColor, POI_COLOR, EMPTY_OVERLAY, type Overlay, type OvRoad } from './builder-pois'
import { GLADE_TILE_CENTER, GLADE_SIZE } from '../../world/glade-builder'
import { swimPools } from '../../open/ather/dash-track'   // M260 s4
import { DASH_BRUSH_TILE, DASH_LAYER_TILE, DASH_WATER_Y, DASH_SIZE, DASH_TILE_CENTER, sampleDashBase, DASH_POOL_DEPTH, DASH_WALL, dashSandAt, dashBasinFill } from '../../world/dash-builder'   // M260 s1 (s3: the pool depth + the sand look; s5: the hollow fill)
import { useDashCourse, useCourseShape, SprayPanel, CourseOverlay, hasCourse } from './dash-spray'   // M260 s1: the spray can
import { NYX_TILE_M } from '../../world/nyx-builder'
import { GREEN_BRUSH_TILE, GREEN_LAYER_TILE, GREEN_WATER_Y, GREEN_SIZE, GREEN_TILE_CENTER, sampleGreenBase, greenRefusal } from '../../world/green-builder'   // M272 s1b: the home Green
import { zoneParts } from '../../open/ather/zone-parts'   // M84 s3: Fly shows each zone's build
import { flattenZone, normRect, bigEnough, overlapping, zoneAt, newZoneId, zoneOverlay, zoneLabel, ZONE_KINDS, KIND_LABEL, ZONE_FRONTS, FRONT_LABEL, ZONE_BLEND_M, type Zone, type ZoneKind, type ZoneTag, type ZoneFront } from '../../world/builder-zones'
import { choicesFor, type Choice } from './zone-choices'
import { PROPS_KEY, pieceCount, propsToStore, propsOfStore, type Prop } from '../../world/builder-props'   // M153 s1a: Place mode
import { usePlace, PlaceHud } from './place-mode'
import { flushInit } from '../../world/builder-flush'   // M85 s3
import { setGladePeople } from '../../open/ather/glade-people'   // M153 s1c-1
import { gladePeople } from '../../open/ather/glade-cluster'
import { peopleProblems, placeProblems } from '../../open/ather/glade-people-check'
import { gladePlaces } from '../../open/ather/glade-places'
import { stationRefusal } from '../../world/prop-roles'   // M336
import { townRadius } from '../../open/towns/plan'
import { loadGladeBlueprints } from '../../open/ather/glade-lots-view'
import { ZoneBuilder } from './ZoneBuilder'   // M84 s2: build on a zone
import { toolUsable, toolTitle, historyRows, HISTORY_SHORT, paintOn } from './builder-layout'   // M324: the layout's rules
import { FURNITURE } from '../../open/ather/furniture'
import { quad } from '../../open/ather/build-prefs'
import { applySettlementEdits, addSettlementEdit, moveSettlementEdit, removeSettlementEdit, patchEdit, removedIds, type SettlementEdits, type EditedSettlement } from '../../open/ather/settlement-edits'   // M237
import { SettlementMarkers, SettlementsPanel, namesForNextAdd, ISLAND_PUBLISH_ASK } from './settlements-tool'
import { DistrictMarkers, DistrictsPanel } from './districts-tool'   // M445 s3
import { applyDistrictEdits, moveSeed, moveChamp, resetDistrict, type DistrictEdits } from '../../open/ather/district-edits'
import { CITIES as BAKED_CITIES } from '../../open/ather/districts'
import { settleMarks, settleMarksOverlay, withMarks, hereAt, hereLabel } from './builder-settle-marks'   // M437

// ── BETA M83 p1 s1a: the editor works on the World Builder DRAFT (world/builder.ts), never on the live layer. Save + autosave write
// the draft; PUBLISH makes it a version and puts it live; the history rolls back to any version. Players see nothing until Publish.
interface BSnap { draft: Layer; draftAt: number | null; index: Index; state: 'unpublished changes' | 'matches live'; /** M572: painted cells the route cut past GROUND_PAINT_MAX */ gpaintOver?: number }
// M83 s2a: which map. The Wilds = its exported tiles (pick one, the 3x3 ring parses); the Glade = ONE virtual tile sampled from
// its ground function (world/glade-builder.ts), so everything below works on it unchanged.
// M83 s3: the Nyx continent = virtual 1 km tiles cut from its one exported region (world/nyx-builder.ts), on the Wilds' tile grid.
const MAP_NAME: Record<BuilderMap, string> = { wilds: 'old Wilds (v1)', glade: 'Moonwell Glade', nyx: 'Nyx continent', dash: 'Dash course', green: 'Home Green', ather2: 'The Wilds' }   // M396 s2: v2 IS the Wilds (key 'ather2' kept: its draft/live layer world/ather2-edits.json); 'wilds' = the old v1 map, reachable only by ?map=wilds for one cycle (not listed)
const LOAD_NAME: Record<BuilderMap, string> = { wilds: 'old Wilds', glade: 'Glade', nyx: 'continent', dash: 'Dash course', green: 'trip home', ather2: 'Wilds' }
// M260 s1: the Dash tent floor is a builder map like the Glade (world/dash-builder.ts: one virtual tile), every tool here works on
// it; it adds the SPRAY CAN (dash-spray.tsx: M247's course layer) and the PLAY panel (DashPlayPanel: a test run from the race's cam)
const DashPlayPanel = dynamic(() => import('./DashPlayPanel'), { ssr: false })
/** the tile picker / ring's view of a tiled map (a WildsWorld has these; the Nyx continent builds its own) */
type Grid = { at(tx: number, ty: number): { name: string; tx: number; ty: number } | undefined; byName: Map<string, { name: string; tx: number; ty: number }> }
const GLADE_FOCUS = { x: -100, z: 110 }   // Fly opens over Greg's garden (the tile's centre is void, between the islands)
/** the route's last refusal (M104: Publish refused, naming the zone a void edit seals) */
const lastError = { msg: '' }
const sigOf = (v: VoidEdits | undefined | null) => v ? Object.keys(v).sort().map(k => k + v[k]).join(',') : ''
// BETA M572: the paint-cap words (placeholders for @lark) and the counter beside the Paint brush: n / max, amber near the cap, red at it
const fmtN = (n: number) => n.toLocaleString('en-US')
const PAINT_FULL_MSG = (n: number) => `Paint full: ${fmtN(n)} / ${fmtN(GROUND_PAINT_MAX)} cells. New paint is refused here; erase somewhere to free cells.`
const PAINT_CUT_MSG = (over: number) => `Saved, but ${fmtN(over)} painted cells were past the ${fmtN(GROUND_PAINT_MAX)} cap and were NOT kept.`
function PaintCount({ n, refused }: { n: number; refused: number }) {
  const lv = paintLevel(n)
  return <div className={`text-[11px] font-mono tabular-nums ${lv === 'full' ? 'text-red-400 font-bold' : lv === 'near' ? 'text-amber-300' : 'text-white/55'}`} data-testid="paint-count" data-level={lv} data-n={n}>
    Paint cells {fmtN(n)} / {fmtN(GROUND_PAINT_MAX)}{lv === 'near' ? ' · nearly full' : ''}
    {lv === 'full' && <div className="font-sans font-normal" data-testid="paint-full">Paint full. New paint is refused{refused ? ` (${fmtN(refused)} cells so far)` : ''}; erase somewhere to free cells.</div>}
  </div>
}
async function builderCall(map: BuilderMap, body?: Record<string, unknown>): Promise<BSnap | null> {
  try {
    const r = body ? await fetch('/shimmer/save-builder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map, ...body }) })
      : await fetch(`/shimmer/save-builder?map=${map}`, { cache: 'no-store' })
    lastError.msg = ''
    if (!r.ok) { try { const j = await r.json() as { error?: unknown }; lastError.msg = typeof j.error === 'string' ? j.error : '' } catch { /* */ } return null }
    return await r.json() as BSnap
  } catch { return null }
}
const isCheck = (n: string) => n.startsWith('check:')

/** ox, oz = the tile's centre in world coords (a Wilds tile: tx/ty * TILE_M; the Glade's tile: its own centre). `voidV` (Glade):
 *  vertices that are NOT ground: heightAt answers NaN there, so the brush skips them, and Fly drops their triangles. */
interface Base { meta: WildsMeta; tx: number; ty: number; ox: number; oz: number; h: Float32Array; voided?: Uint8Array; voidV?: Uint8Array; voidDrop?: Float32Array }
// M260 s3: the Water brush, said plainly on the dash map (Alex 11-29: "i cant work out the water terrain tool")
const DASH_WATER_HINT = `Click inside a dug hollow to fill it to the rim. On open sand, drag to paint a pool. The water stands ${DASH_POOL_DEPTH} m over the sand where you first click; lower ground fills deeper, higher ground stays dry (pale blue). New pool starts a new level. It shows in Fly, the test run and the race. Undo takes it back.`
// M408 (Alex 12-03 "an elevated pond ... nothing in fly"): the Water brush on the other maps, said plainly (owner-only editor text, M367 ruling)
const WATER_HINT = 'Pick, then click the rim to set the level (or your first click sets ground + 1 m). Brush inside a carved hollow: it fills wherever the level stands above the ground; higher ground stays dry. It shows in Fly and in the game. New pool starts a new level. A pond edge over lower water falls by itself.'
const waterTag = (lv: number, h: number) => lv > h ? `water ${lv.toFixed(1)} m · ${(lv - h).toFixed(1)} m deep` : `water ${lv.toFixed(1)} m · dry here`
type Tool = Brush | 'water' | 'dry' | 'falls' | 'void' | 'zone' | 'place' | 'nodes' | 'settle' | 'spray' | 'paint' | 'build' | 'districts' | 'borders'
// M455 s2 (Alex 12-06): 'borders' (the district-border paint) takes the old Zone tool's slot (key 9); 'zone' stays reachable from the
// Borders panel ('Old zone tool') so the building zones already on a map can still be opened, tagged, built on or deleted
const TOOLS: Tool[] = [...BRUSHES, 'water', 'dry', 'falls', 'void', 'borders', 'nodes', 'settle', 'spray', 'paint', 'build', 'districts']   // M260 s1: 'spray' = the Dash course's can (dash map only)
const TOOL_KEY: Record<Tool, string> = { raise: 'Raise', lower: 'Lower', flatten: 'Flatten', smooth: 'Smooth', water: 'Water', dry: 'Dry', falls: 'Falls', void: 'Void', zone: 'Zone', place: 'Place', nodes: 'Nodes', settle: 'Settlements', spray: 'Spray can', paint: 'Paint', build: 'Build', districts: 'Districts', borders: 'Borders' }
// M84 s1: the building zones live beside the edits; a change marks this key dirty so autosave / Save send them
const ZONES_KEY = 'zones/'
// M104: the void brush's cells live in the same store under one key (not a tile name: '/' never passes TILE_NAME), so one undo
// history, dirty set, autosave and Publish cover them; the layer file carries them as `voids` (void-edits.ts)
const VOIDS_KEY = 'voids/'
// M223: the kind spawn zones on the brush map (colours distinct from grey / green / violet) and their button labels (@lark)
const KIND_ZONE: Record<NodeKindZone, { label: string; node: string; rgb: string; col: string }> = {
  venium:  { label: 'Venium seam',  node: 'Venium',  rgb: '235,60,200',  col: 'Magenta' },
  eurleen: { label: 'Eurleen seam', node: 'Eurleen', rgb: '255,196,40',  col: 'Gold' },
  water:   { label: 'Aqual',        node: 'Aqual',   rgb: '70,165,255',  col: 'Blue' },
  earth:   { label: 'Dinloid',      node: 'Dinloid', rgb: '0,190,185',   col: 'Teal' },
  violet:  { label: 'Fuli',         node: 'Fuli',    rgb: '225,40,55',   col: 'Red' },
  storm:   { label: 'Rhyloid',      node: 'Rhyloid', rgb: '245,245,255', col: 'White' },
}
// M86: the node zones' cells (node-zones.ts) live in the same store under one key, like the void brush; the layer carries them as `nodes`
const NODES_KEY = 'nodes/'
// M367 s1: the comic-ground paint (ground-paint.ts) in the same store, like the node zones; the layer carries it as `gpaint`
const GPAINT_KEY = 'gpaint/'
// M455 s2: the Borders paint (district-paint.ts), same store; the layer carries it as `dpaint`
const DPAINT_KEY = 'dpaint/'
// plain functional labels (owner-only UI; listed for @lark in the M367 report)
const GP_LABEL: Record<GpTerrain, string> = { light: 'Meadow light', mid: 'Meadow mid', dark: 'Meadow dark', loam: 'Loam', soil: 'Soil', sand: 'Sand', stone: 'Stone' }
const GP_RGB: Record<GpTerrain, string> = { light: '150,215,95', mid: '95,170,70', dark: '50,115,50', loam: '140,110,70', soil: '105,75,50', sand: '225,205,140', stone: '150,150,160' }
const GP_PATH_RGB = '235,170,60'
/** M367 s1: the colour a painted cell shows in Fly (path over terrain) */
const gpRgb = (v: number): [number, number, number] => (pathOf(v) ? GP_PATH_RGB : GP_RGB[GP_TERRAIN[terrainOf(v) - 1]] ?? '255,0,255').split(',').map(Number) as [number, number, number]
/** the code a dab writes: terrain 1..7 / path 1, the eraser 0 (only in the mode's own layer) */
const gpCodeOf = (mode: GpMode, t: GpTerrain | 'erase', p: 'path' | 'erase') => mode === 'terrain' ? (t === 'erase' ? 0 : GP_TERRAIN.indexOf(t) + 1) : (p === 'erase' ? 0 : 1)
// M237: the settlement edits (settlement-edits.ts) are a list beside the store, like the zones; a change marks this key dirty
const SETTLES_KEY = 'settlements/'
// M445 s3: the district edits (district-edits.ts) are a list beside the store, like the settlements; a change marks this key dirty
const DISTRICTS_KEY = 'districts/'
const COURSE_KEY = 'course/'   // M260 s1: the dirty-set name of the Dash course (the layer's `course`)
// the editor keeps heights and water in ONE store (so one undo history covers both): '<tile>' = heights, 'water/<tile>' = water
const wkey = (t: string) => WATER_PREFIX + t, fkey = (t: string) => FALLS_PREFIX + t
const tileOfKey = (k: string) => k.startsWith(WATER_PREFIX) ? k.slice(WATER_PREFIX.length) : k.startsWith(FALLS_PREFIX) ? k.slice(FALLS_PREFIX.length) : k
const TICK_MS = 50

// the map picker: switching maps remounts the editor (its own draft, history and undo), saving unsaved strokes on the way out
export default function TerrainEditor() {
  // read ?map= after mount (reading window in the state initialiser made the server render the Wilds and the client the Glade:
  // a hydration error, caught by builder-glade-check)
  const [map, setMap] = useState<BuilderMap | null>(null)
  useEffect(() => { try { const q = new URLSearchParams(window.location.search).get('map'); setMap(isBuilderMap(q) ? q : ather2FromUrl(window.location.search) ? 'ather2' : 'wilds') } catch { setMap('wilds') } }, [])   // M272 s1b: every builder map opens from its link (the Green's was falling back to the Wilds)
  const pick = (m: BuilderMap) => {
    setMap(m)
    try { const u = new URL(window.location.href); u.searchParams.set('map', m); window.history.replaceState(null, '', u) } catch { /* */ }
  }
  return map ? <MapEditor key={map} map={map} onMap={pick} /> : <div className="text-xs font-mono text-white/50">loading…</div>
}

function MapEditor({ map, onMap }: { map: BuilderMap; onMap: (m: BuilderMap) => void }) {
  const glade = map === 'glade', nyx = map === 'nyx', dash = map === 'dash', green = map === 'green'
  const WBASE = map === 'ather2' ? ATHER2_BASE : WILDS_BASE   // M396 s1: the tiled maps' root (the v2 map = public/open/ather2; every Wilds path below reads it)
  // M396 s1/s2: the Wilds (v2) always shows its 6 zone regions (Fly ground tint + the overview's labels and places). The M395
  // 'Wilds bands' look (?bands=1) was removed in M396 s2 (Alex killed the bands map 12-04).
  const bandG = useBands(map === 'ather2', REGIONS_URL)
  const bandFn = useMemo(() => (bandG ? (x: number, z: number) => bandColourAt(bandG, x, z) : undefined), [bandG])
  const canPaint = paintOn({ green, solo: glade || dash || green, nyx, dash })   // M367 s2: Paint on every comic-ground map (not the Dash floor)
  const solo = glade || dash || green, SOLO = dash ? DASH_LAYER_TILE : green ? GREEN_LAYER_TILE : GLADE_LAYER_TILE   // M260 s1: the one-virtual-tile maps (the Glade, the Dash floor; M272 s1b the home Green)
  const [status, setStatus] = useState(glade ? 'sampling the Glade…' : dash ? 'laying the Dash floor…' : green ? 'sampling the Green…' : nyx ? 'loading the continent…' : 'loading the Wilds index…')
  const [tiles, setTiles] = useState<{ name: string; tx: number; ty: number; land: number }[]>([])
  const [tile, setTile] = useState(solo ? SOLO : 'first-wilds')
  const [brush, setBrush] = useState<Tool>('raise')
  const [level, setLevel] = useState<number | null>(null)   // water level (m, absolute); null = the first Water click picks ground + 1 m
  // M260 s4 (Alex 11-29: "check the water level on the dash maps"): what is typed in the box, kept while it is not a number yet. Bound to
  // `level` alone, typing '-' (the start of a level under the sand) read '' -> null and wiped the box, so no negative level could be typed
  const [levelTxt, setLevelTxt] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const [fallW, setFallW] = useState(1.5)
  const [nzType, setNzType] = useState<NodeZoneType | 'erase'>('none'), [nzStep, setNzStep] = useState(2)   // M86: the node-zone brush
  const [gpMode, setGpMode] = useState<GpMode>('terrain'), [gpType, setGpType] = useState<GpTerrain | 'erase'>('light'), [gpPath, setGpPath] = useState<'path' | 'erase'>('path'), [gpDensity, setGpDensity] = useState(0.6)   // M367 s1: the Paint brush
  const [roadW, setRoadW] = useState(ROAD_DEFAULTS.width), [roadGrade, setRoadGrade] = useState(ROAD_DEFAULTS.maxGrade), [roadPaint, setRoadPaint] = useState(true)   // M447 s1: the Build tool's Roads tab
  const [dpCode, setDpCode] = useState(3), [showDp, setShowDp] = useState(false)   // M455 s2: the Borders paint's pick (0 = eraser) + its overlay toggle
  useEffect(() => { if (brush === 'borders') setShowDp(true) }, [brush])   // M455 s2: picking the tool shows what it paints
  const [roadRelevel, setRoadRelevel] = useState(false)   // M456: a click re-levels the painted road under it
  const road = useRef<[number, number][] | null>(null)   // M447 s1: the road being dragged (world coords)
  const [voidMode, setVoidMode] = useState<-1 | 1>(-1)   // M104: the void brush erases (-1, the crust holds) or paints (1)
  const line = useRef<[number, number][] | null>(null)   // the waterfall line being drawn (tile-local)
  const [radius, setRadius] = useState(dash ? 5 : 16)   // M260 s3: a 16 m brush paints a third of the 90 m Dash floor in one dab
  const [strength, setStrength] = useState(0.2)
  const [showEdits, setShowEdits] = useState(true)
  const [hover, setHover] = useState<{ x: number; z: number; h: number; d: number } | null>(null)
  const [cursor, setCursor] = useState<{ u: number; v: number } | null>(null)
  const [dirty, setDirty] = useState<string[]>([])
  const [rev, setRev] = useState(0)
  const [ready, setReady] = useState(false)
  const [snapB, setSnapB] = useState<BSnap | null>(null)     // the builder's last answer: index (history), draft vs live
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [, setNow] = useState(0)                             // re-render the 'saved Ns ago' label
  const [full, setFull] = useState(false)                      // M83 s1c: Fly fills the window (F toggles, Esc leaves): build for hours, not in a 400px box
  const [view, setView] = useState<'2d' | 'fly'>('fly')        // M83 s1b: the top-down map or the 3D free-fly view (same draft, same brush). M324: Fly is the default big canvas (?view=2d opens the map)
  useEffect(() => { try { if (new URL(window.location.href).searchParams.get('view') === '2d') setView('2d') } catch { /* */ } }, [])
  const [histAll, setHistAll] = useState(false)               // M324: history shows the last 5 unless 'show all'
  const [confirmV, setConfirmV] = useState<number | null>(null)   // M324: Roll back asks first (this version's confirm row is open)
  const [lockLook, setLockLook] = useState(true)               // M83 (Alex 11-23): Fly click locks the pointer: mouse-look + centre crosshair brush
  const [locked, setLocked] = useState(false)
  // M105 (Alex 11-23): the POI + roads overlay, read-only, from the data the game reads (builder-pois.ts). O toggles it.
  const [showOv, setShowOv] = useState(green || nyx)   // M272 s1b: on the Green the gate, Chordstone, lamps + landing spots show from the start. M328: on Nyx the game's roads, buildings, doors, bridges + zones do too (Alex rebuilds the towns over them)
  const [ovData, setOvData] = useState<Overlay>(EMPTY_OVERLAY)
  const [ovDoors, setOvDoors] = useState(false)   // nyx: the shop doors are worked out (town plans) the first time the overlay opens
  // M84 s1 + M114: building zones (world/builder-zones.ts). The flatten is baked into the edits; `zones` is the list + their tags.
  const [zones, setZonesS] = useState<Zone[]>([])
  const zonesRef = useRef<Zone[]>([])
  const setZones = (z: Zone[]) => { zonesRef.current = z; setZonesS(z) }
  // M237: the settlements tool: the bake (read bare) + the draft's edits on top
  const [settles, setSettlesS] = useState<SettlementEdits>([]), settlesRef = useRef<SettlementEdits>([])
  const [baseNet, setBaseNet] = useState<Network | null>(null), [selSettle, setSelSettle] = useState<string | null>(null)
  const setSettles = (e: SettlementEdits, dirty = true) => { settlesRef.current = e; setSettlesS(e); if (dirty) markDirty([SETTLES_KEY]) }
  const settleList = useMemo(() => (baseNet ? applySettlementEdits(baseNet, settles).settlements as EditedSettlement[] : []), [baseNet, settles])
  const settleListRef = useRef(settleList); settleListRef.current = settleList
  const selSettleRef = useRef(selSettle); selSettleRef.current = selSettle
  // M445 s3: the districts tool: the baked proposal (districts.ts) + the draft's edits on top
  const [dists, setDistsS] = useState<DistrictEdits>([]), distsRef = useRef<DistrictEdits>([]), [selDist, setSelDist] = useState<string | null>(null)
  const setDists = (e: DistrictEdits, dirty = true) => { distsRef.current = e; setDistsS(e); if (dirty) markDirty([DISTRICTS_KEY]) }
  const distCities = useMemo(() => applyDistrictEdits(BAKED_CITIES, dists), [dists]), distCitiesRef = useRef(distCities); distCitiesRef.current = distCities
  const dpCities = useMemo(() => map === 'ather2' ? distCities : BAKED_CITIES.map(c => ({ ...c, districts: [] })), [map, distCities])   // districts live on Ather v2 only
  const dpPaint = useMemo(() => dpCellPainter(dpCities), [dpCities])   // M455 s3: Borders cells draw their district's shade (the edited seeds)
  const onDistSeed = (city: string, key: string, i: number, x: number, z: number) => setDists(moveSeed(distsRef.current, BAKED_CITIES, city, key, i, x, z))
  const onDistChamp = (city: string, key: string, x: number, z: number) => setDists(moveChamp(distsRef.current, BAKED_CITIES, city, key, x, z))
  // M237 s4: the paths as the game will route them with the DRAFT's settlements (network.ts routeSettlementEdits = the game's own
  // withRoutes: spurs to moved/added ones); drawn like the baked paths in every view. null = no edits (the bake's paths stand).
  const [routedRoads, setRoutedRoads] = useState<OvRoad[] | null>(null)
  const [routedNet, setRoutedNet] = useState<Network | null>(null)   // M437: the same routed network (the gates sit on its roads)
  // M237 s5: the moved/added settlements no path reaches (islands): their marker, list line and panel warn; Publish asks first
  const [islands, setIslands] = useState<string[]>([])
  useEffect(() => {
    if (solo || nyx || !baseNet || !settles.length) { setRoutedRoads(null); setRoutedNet(null); setIslands([]); return }
    let dead = false
    const t = setTimeout(() => { routeSettlementDraft(baseNet, settles).then(r => { if (dead) return; setRoutedRoads(r.net === baseNet ? null : wildsPathRoads(r.net)); setRoutedNet(r.net === baseNet ? null : r.net); setIslands(r.islands ?? []) }).catch(() => { /* the bake's paths stand */ }) }, 350)   // a drag settles first
    return () => { dead = true; clearTimeout(t) }
  }, [baseNet, settles, glade, nyx])
  // M437 (Alex 12-05): the settlement footprints (builder-settle-marks.ts): ring + name + gate for Brightstead and every season
  // settlement, from the draft's list on the routed network. ON from the start on the v2 Wilds; the 'Settlements' button toggles.
  const [showMarks, setShowMarks] = useState(false)
  useEffect(() => { setShowMarks(map === 'ather2') }, [map])
  const marksList = useMemo(() => (showMarks && !solo && !nyx && baseNet ? settleMarks({ ...(routedNet ?? baseNet), settlements: settleList }) : []), [showMarks, solo, nyx, baseNet, routedNet, settleList])
  const marksOv = useMemo((): Overlay | null => (marksList.length ? settleMarksOverlay(marksList) : null), [marksList])
  // M437 s2 (Alex painting in creative mode: "is Plantainbank a zone in Brightstead"): which footprint the brush stands in, read
  // under the pointer in both views (2D hover, Fly raycast); off with the marks. M toggles the marks (fullscreen Fly has no panel).
  const [here, setHere] = useState('')
  const marksRef = useRef(marksList); marksRef.current = marksList
  const noteHere = useCallback((x: number, z: number) => { const m = marksRef.current; setHere(m.length ? hereLabel(hereAt(m, x, z)) : '') }, [])
  useEffect(() => { if (!marksList.length) setHere('') }, [marksList])
  const [selZone, setSelZone] = useState<string | null>(null)   // the zone whose tag popup is open
  const [buildZone, setBuildZone] = useState<string | null>(null)   // M84 s2: the zone whose build is open
  const zoneDrag = useRef<{ ax: number; az: number; bx: number; bz: number } | null>(null)
  const [zoneBox, setZoneBox] = useState<{ x0: number; z0: number; x1: number; z1: number } | null>(null)   // the rectangle being dragged
  const [zoneNet, setZoneNet] = useState<Network | null>(null)   // the Wilds' season network: its Moglins fill the Home list
  // M84 s1: the zones (a marker named by the tag + the rectangle) ride on the M105 overlay, in all three views
  const ovAll = useMemo((): Overlay => {
    const ov = routedRoads ? { pois: ovData.pois, roads: [...ovData.roads.filter(r => r.kind !== 'path'), ...routedRoads] } : ovData   // M237 s4
    if (!zones.length) return ov; const z = zoneOverlay(zones); return { ...ov, pois: [...ov.pois, ...z.pois], roads: [...ov.roads, ...z.roads] }   // M328: ...ov keeps the outlines
  }, [ovData, zones, routedRoads])

  const worldRef = useRef<WildsWorld | null>(null)
  const gridRef = useRef<Grid | null>(null)       // the Wilds' world, or the Nyx continent's virtual tiles
  const regionRef = useRef<Region | null>(null)   // M83 s3: the continent's height grid (bare: the published layer is NOT applied)
  const bases = useRef(new Map<string, Base>())
  const edits = useRef<Edits>({})
  const hist = useRef(new EditHistory())
  const dirtyRef = useRef(new Set<string>())
  // M260 s1: the Dash course (dash map): its own state + undo, one dirty name, saved in the same layer as the sculpt
  const dashCourse = useDashCourse(useCallback(() => { dirtyRef.current.add(COURSE_KEY); setDirty([...dirtyRef.current]) }, []))
  const dashShape = useCourseShape(dashCourse.course)
  // M260 s4: each swim stretch makes its own pool in Fly (dash-track swimPools: the race's trough carved into the floor, filled); the
  // draft's own sculpt is untouched (only what Fly draws), and swimN bumps Fly's mesh when the course moves a swim mark
  const swimN = useRef(0)
  const dashSwim = useMemo(() => { swimN.current++; return dash ? swimPools(dashCourse.course, (edits.current[DASH_LAYER_TILE] as Record<string, number> | undefined) ?? null, null) : null }, [dash, dashCourse.course, rev])   // eslint-disable-line react-hooks/exhaustive-deps
  const canvas = useRef<HTMLCanvasElement>(null)
  const paint = useRef<{ x: number; z: number; target?: number; timer: number } | null>(null)
  const opts = useRef({ brush, radius, strength, level, picking, fallW, voidMode, nzType, nzStep, gpMode, gpType, gpPath, gpDensity, roadW, roadGrade, roadPaint, roadRelevel, dpCode }); opts.current = { brush, radius, strength, level, picking, fallW, voidMode, nzType, nzStep, gpMode, gpType, gpPath, gpDensity, roadW, roadGrade, roadPaint, roadRelevel, dpCode }
  const tileRef = useRef(tile); tileRef.current = tile
  // M83 overview: the Wilds' tiles nobody has opened yet are drawn from their raw exported heights (the .bin the parse reads,
  // fetched once, shared with the browser cache), with the void field's carve; an opened tile draws from its parsed base
  const rawRef = useRef(new Map<string, Int16Array>())
  const [rawN, setRawN] = useState(0)
  // M104: what the void field was built from, and the void cells it was built with; a change (stroke end, undo, rollback) rebuilds
  // the field and re-parses the open tiles (the carve is baked into a parsed tile), so tile view, overview and Fly show the result
  const voidSrc = useRef<{ idx: IndexLike; nw: Network | null } | null>(null)
  const voidSig = useRef('')
  const [voidRev, setVoidRev] = useState(0)

  // ── the world: index + network + voids, then the edits file ──
  useEffect(() => {
    let dead = false
    if (solo) {   // M83 s2a: no index, no tiles to parse: sample the Glade's ground once, then the draft (M260 s1: the Dash floor = flat)
      builderCall(map).then(b => {
        if (dead) return
        if (!b) { setStatus('could not read the builder draft (owner only)'); return }
        const G = dash ? sampleDashBase() : green ? sampleGreenBase() : sampleGladeBase(gladeZoneGround), T = dash ? DASH_BRUSH_TILE : green ? GREEN_BRUSH_TILE : GLADE_BRUSH_TILE
        const meta: WildsMeta = { name: T.name, cell: T.cell, nx: T.nx, nz: T.nz, sizeX: T.sizeX, sizeZ: T.sizeZ, waterY: dash ? DASH_WATER_Y : green ? GREEN_WATER_Y : GLADE_WATER_Y, source: { x0: 0, y0: 0, x1: 0, y1: 0, mPerPx: T.cell } }
        bases.current.set(T.name, { meta, tx: 0, ty: 0, ox: T.ox, oz: T.oz, h: G.h, voided: G.voided, voidV: G.voidV })
        if (glade) setOvData(gladeOverlay())
        if (green) setOvData(greenOverlay())   // M272 s1b: the keep-outs as markers
        if (dash) dashCourse.load(b.draft.course)
        setSnapB(b); setSavedAt(b.draftAt)
        const store: Edits = { ...b.draft.tiles }; for (const [t, m] of Object.entries(b.draft.water)) store[wkey(t)] = { ...m }; for (const [t, m] of Object.entries(b.draft.falls)) store[fkey(t)] = { ...m }
        if (b.draft.voids) store[VOIDS_KEY] = { ...b.draft.voids }; if (b.draft.nodes) store[NODES_KEY] = { ...b.draft.nodes }; if (b.draft.gpaint) store[GPAINT_KEY] = { ...b.draft.gpaint }; if (b.draft.dpaint) store[DPAINT_KEY] = { ...b.draft.dpaint }
        if (b.draft.props) store[PROPS_KEY] = propsToStore(b.draft.props)
        edits.current = store; epoch.current++; setZones(b.draft.zones ?? [])
        setTiles([{ name: T.name, tx: 0, ty: 0, land: 1 }])
        setStatus(''); setReady(true); setRev(r => r + 1)
      }).catch(err => setStatus(`failed to load: ${String(err)}`))
      return () => { dead = true }
    }
    if (nyx) {   // M83 s3: the continent's one region, cut into virtual 1 km tiles; open on the land tile nearest the centre
      Promise.all([loadRegion(NYX_REGION), builderCall('nyx')]).then(([R, b]) => {
        if (dead) return
        if (!b) { setStatus('could not read the builder draft (owner only)'); return }
        regionRef.current = R
        setOvData(nyxOverlay(R.meta))
        const list = nyxTiles(R.meta, R.h).filter(t => t.land > 0.02)
        const byName = new Map(list.map(t => [t.name, t]))
        gridRef.current = { byName, at: (tx, ty) => byName.get(`nyx_${tx}_${ty}`) }
        setSnapB(b); setSavedAt(b.draftAt)
        const store: Edits = { ...b.draft.tiles }; for (const [t, m] of Object.entries(b.draft.water)) store[wkey(t)] = { ...m }; for (const [t, m] of Object.entries(b.draft.falls)) store[fkey(t)] = { ...m }
        if (b.draft.voids) store[VOIDS_KEY] = { ...b.draft.voids }; if (b.draft.nodes) store[NODES_KEY] = { ...b.draft.nodes }; if (b.draft.gpaint) store[GPAINT_KEY] = { ...b.draft.gpaint }; if (b.draft.dpaint) store[DPAINT_KEY] = { ...b.draft.dpaint }
        if (b.draft.props) store[PROPS_KEY] = propsToStore(b.draft.props)
        edits.current = store; epoch.current++; setZones(b.draft.zones ?? [])
        const first = [...list].sort((a, c) => Math.hypot(a.tx, a.ty) - Math.hypot(c.tx, c.ty) || c.land - a.land)[0]
        setTiles(list)
        if (first) setTile(first.name)
        setStatus(''); setRev(r => r + 1)
      }).catch(err => setStatus(`failed to load: ${String(err)}`))
      return () => { dead = true }
    }
    Promise.all([loadIndex(WBASE), loadNetwork(undefined, WBASE, false), builderCall(map === 'ather2' ? 'ather2' : 'wilds')]).then(([idx, nw, b]) => {
      if (dead) return
      if (!b) { setStatus('could not read the builder draft (owner only)'); return }
      const layer = { edits: b.draft.tiles, water: b.draft.water, falls: b.draft.falls }
      setSnapB(b); setSavedAt(b.draftAt)
      const w = makeWorld(idx); if (nw) { w.clear = clearing(nw); w.roads = roadField(nw) }
      w.voids = makeVoids(idx, nw ?? null, [], b.draft.voids ?? null)   // M104: the DRAFT's void brush cells over the generated voids
      voidSrc.current = { idx, nw: nw ?? null }; voidSig.current = sigOf(b.draft.voids)
      setOvData(wildsOverlay(nw ?? null, w.voids.crossings))
      worldRef.current = w; gridRef.current = w
      const store: Edits = { ...layer.edits }; for (const [t, m] of Object.entries(layer.water)) store[wkey(t)] = { ...m }; for (const [t, m] of Object.entries(layer.falls)) store[fkey(t)] = { ...m }
      if (b.draft.voids) store[VOIDS_KEY] = { ...b.draft.voids }; if (b.draft.nodes) store[NODES_KEY] = { ...b.draft.nodes }; if (b.draft.gpaint) store[GPAINT_KEY] = { ...b.draft.gpaint }; if (b.draft.dpaint) store[DPAINT_KEY] = { ...b.draft.dpaint }
        if (b.draft.props) store[PROPS_KEY] = propsToStore(b.draft.props)
      edits.current = store; epoch.current++; setZones(b.draft.zones ?? []); setZoneNet(nw ?? null)
      setBaseNet(nw ?? null); setSettles(b.draft.settlements ?? [], false)   // M237
      setDists(b.draft.districts ?? [], false)   // M445 s3
      setTiles(idx.tiles.filter(t => t.land > 0.02).map(t => ({ name: t.name, tx: t.tx, ty: t.ty, land: t.land })).sort((a, b) => a.ty - b.ty || a.tx - b.tx))
      setStatus('')
      setRev(r => r + 1)
    }).catch(err => setStatus(`failed to load: ${String(err)}`))
    return () => { dead = true }
  }, [solo, nyx])   // eslint-disable-line react-hooks/exhaustive-deps

  // M105: the continent's shop doors come from each town's plan (business/doors.ts, the game's own): only once the overlay is opened
  useEffect(() => {
    const R = regionRef.current
    if (!nyx || !showOv || ovDoors || !R) return
    let dead = false
    Promise.all([import('../../open/business/doors'), import('./builder-town-outlines')]).then(([m, t]) => {   // M328: + the towns' standing buildings
      if (dead) return
      const safe = (id: string) => { try { return m.doorsCached(R, id) } catch { return [] } }
      let outlines: ReturnType<typeof t.townOutlines> = []; try { outlines = t.townOutlines(R) } catch { /* doors + roads still drawn */ }
      setOvData(nyxOverlay(R.meta, safe, outlines)); setOvDoors(true)
    }).catch(() => { /* places + roads still drawn */ })
    return () => { dead = true }
  }, [nyx, showOv, ovDoors, rev])

  // ── the tile + its neighbours, parsed bare (no edits) ──
  useEffect(() => {
    const w = gridRef.current; if (!w) return
    const c = w.byName.get(tile); if (!c) { setStatus(`no tile ${tile}`); return }
    const R = regionRef.current
    if (nyx && R) {   // M83 s3: a continent tile is a straight copy of region vertices, no parse
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const t = w.at(c.tx + dx, c.ty + dy); if (!t || bases.current.has(t.name)) continue
        const T = nyxBrushTile(R.meta, t.tx, t.ty), S = sampleNyxTile(R.meta, R.h, t.tx, t.ty)
        const meta: WildsMeta = { name: T.name, cell: T.cell, nx: T.nx, nz: T.nz, sizeX: T.sizeX, sizeZ: T.sizeZ, waterY: NYX_WATER_Y, source: { x0: 0, y0: 0, x1: 0, y1: 0, mPerPx: T.cell } }
        bases.current.set(t.name, { meta, tx: t.tx, ty: t.ty, ox: T.ox, oz: T.oz, h: S.h, voided: S.voided, voidV: S.voidV })
      }
      setStatus(''); setReady(true); setRev(r => r + 1)
      return
    }
    const W0 = worldRef.current; if (!W0) return
    let dead = false
    setReady(false)
    const want: string[] = []
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = w.at(c.tx + dx, c.ty + dy); if (t) want.push(t.name) }
    const need = want.filter(n => !bases.current.has(n))
    if (need.length) setStatus(`parsing ${need.length} tile${need.length > 1 ? 's' : ''}…`)
    Promise.all(need.map(async n => {
      const W = await loadWilds(n, WBASE, zonesOf(W0, n), W0.clear, W0.roads, W0.voids, null)
      const t = W0.byName.get(n)!
      bases.current.set(n, { meta: W.meta, tx: t.tx, ty: t.ty, ox: t.tx * TILE_M, oz: t.ty * TILE_M, h: W.h, voided: W.voided, voidDrop: W.voidDrop })   // M408: + the pit depth (Fly darkens the cliff, masks the sea)
    })).then(() => { if (!dead) { setStatus(''); setReady(true); setRev(r => r + 1) } })
      .catch(err => { if (!dead) setStatus(`parse failed: ${String(err)}`) })
    return () => { dead = true }
  }, [tile, tiles, voidRev, WBASE])

  // ── M83 overview: every Wilds tile's raw heights, a few at a time (glade/nyx have theirs in memory already) ──
  useEffect(() => {
    if (solo || nyx || !tiles.length) return
    let dead = false
    const todo = tiles.map(t => t.name).filter(n => !rawRef.current.has(n))
    const worker = async () => {
      for (let n = todo.shift(); n && !dead; n = todo.shift()) {
        try { const r = await fetch(`${WBASE}/${n}.bin`); if (r.ok) { rawRef.current.set(n, new Int16Array(await r.arrayBuffer())); if (!dead) setRawN(c => c + 1) } } catch { /* drawn when opened */ }
      }
    }
    for (let i = 0; i < 6; i++) worker()
    return () => { dead = true }
  }, [tiles, glade, nyx, WBASE])
  const ovTiles = useMemo((): OvTile[] => solo ? [{ name: SOLO, tx: 0, ty: 0 }] : tiles, [solo, SOLO, tiles])
  const ovSource = useCallback((t: OvTile): OvSource | null => {
    const B = bases.current.get(t.name)
    if (B) {
      const { nx, nz } = B.meta
      return { nx, nz, at: (i, j) => (B.voidV?.[j * nx + i] || B.voided?.[Math.min(j, nz - 2) * (nx - 1) + Math.min(i, nx - 2)]) ? NaN : B.h[j * nx + i] }
    }
    if (nyx) {
      const R = regionRef.current; if (!R) return null
      const N = nyxN(R.meta), { i0, j0 } = nyxOrigin(R.meta, t.tx, t.ty), M = R.meta
      return { nx: N, nz: N, at: (a, b) => { const i = i0 + a, j = j0 + b; return i >= 0 && j >= 0 && i < M.nx && j < M.nz ? R.h[j * M.nx + i] : NaN } }
    }
    const raw = rawRef.current.get(t.name); if (!raw) return null
    const n = Math.round(Math.sqrt(raw.length)), cell = TILE_M / (n - 1), V = worldRef.current?.voids
    return { nx: n, nz: n, at: (i, j) => V?.isVoid(t.tx * TILE_M - TILE_M / 2 + i * cell, t.ty * TILE_M - TILE_M / 2 + j * cell) ? NaN : raw[j * n + i] / 10 }
  }, [nyx])

  // ── the edited ground, in WORLD coords (what the brush reads) ──
  const heightAt = useCallback((x: number, z: number): number => {
    let name: string, B: Base | undefined
    if (solo) { name = SOLO; B = bases.current.get(name) }
    else {
      const w = gridRef.current; if (!w) return NaN
      const { tx, ty } = tileOf(x, z), t = w.at(tx, ty); if (!t) return NaN
      name = t.name; B = bases.current.get(name)
    }
    if (!B) return NaN
    const { nx, nz, cell, sizeX, sizeZ } = B.meta, E = edits.current[name]
    const rx = (x - B.ox + sizeX / 2) / cell, rz = (z - B.oz + sizeZ / 2) / cell
    if (B.voidV) {   // the Glade: off its tile, or at a vertex that is not ground, there is nothing to stand on or sculpt
      if (!(rx >= 0 && rz >= 0 && rx <= nx - 1 && rz <= nz - 1) || B.voidV[Math.round(rz) * nx + Math.round(rx)]) return NaN
    }
    const fx = Math.min(nx - 1 - 1e-6, Math.max(0, rx)), fz = Math.min(nz - 1 - 1e-6, Math.max(0, rz))
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j
    const at = (ii: number, jj: number) => { const k = jj * nx + ii; return B.h[k] + (E?.[k] ?? 0) / 10 }
    if (solo) return triLerp(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), u, v)   // M157: the ground the game draws and walks (M260: dash-builder dashDeltaAt reads the same triangles)
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  }, [solo, SOLO])   // nyx reads gridRef (set before ready)
  // M84 s3: the zones' builds in Fly (world coords, on the draft's ground), read-only; rebuilt when the zones or the ground change
  const flyParts = useMemo(() => (view === 'fly' ? zoneParts(zones, heightAt) : []), [view, zones, heightAt, rev])
  const brushTiles = useCallback((): BrushTile[] => [...bases.current.entries()].map(([name, B]) => ({ name, ox: B.ox, oz: B.oz, nx: B.meta.nx, nz: B.meta.nz, cell: B.meta.cell, sizeX: B.meta.sizeX, sizeZ: B.meta.sizeZ })), [])

  // ── draw: shaded relief + contour tint, water below the line, voids dark, edited ground tinted ──
  const draw = useCallback(() => {
    const cv = canvas.current, B = bases.current.get(tileRef.current); if (!cv || !B) return
    const { nx, nz, cell, waterY } = B.meta, E = edits.current[tileRef.current], Wm = edits.current[wkey(tileRef.current)] as WaterMap | undefined
    if (cv.width !== nx || cv.height !== nz) { cv.width = nx; cv.height = nz }
    const ctx = cv.getContext('2d')!, img = ctx.createImageData(nx, nz), px = img.data
    const H = new Float32Array(nx * nz)
    for (let k = 0; k < H.length; k++) H[k] = B.h[k] + (E?.[k] ?? 0) / 10
    const L = [-0.55, -0.55, 0.63]   // light from the top-left
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, h = H[k]
      const hl = H[j * nx + Math.max(0, i - 1)], hr = H[j * nx + Math.min(nx - 1, i + 1)], hu = H[Math.max(0, j - 1) * nx + i], hd = H[Math.min(nz - 1, j + 1) * nx + i]
      const gx = (hr - hl) / (2 * cell), gz = (hd - hu) / (2 * cell), n = 1 / Math.hypot(gx, gz, 1)
      const shade = Math.max(0.25, Math.min(1.25, 0.55 + 0.9 * ((-gx * L[0] - gz * L[1] + L[2]) * n - 0.4)))
      let r: number, g: number, b: number
      const vi = Math.min(j, nz - 2) * (nx - 1) + Math.min(i, nx - 2)
      const wl = Wm?.[vi] !== undefined ? Wm[vi] / 10 : null, lo = Math.min(H[Math.min(j, nz - 2) * nx + Math.min(i, nx - 2)], H[Math.min(j, nz - 2) * nx + Math.min(i, nx - 2) + 1], H[(Math.min(j, nz - 2) + 1) * nx + Math.min(i, nx - 2)], H[(Math.min(j, nz - 2) + 1) * nx + Math.min(i, nx - 2) + 1])
      if (wl !== null && wl > lo) { const d = Math.min(1, (wl - h) / 6); r = 0.26 - 0.14 * Math.max(0, d); g = 0.55 - 0.2 * Math.max(0, d); b = 0.86 - 0.16 * Math.max(0, d) }
      else if (glade && poolOver(B.ox - B.meta.sizeX / 2 + i * cell, B.oz - B.meta.sizeZ / 2 + j * cell, h)) { const d = Math.min(1, (POOL_Y - h) / 2); r = 0.66 - 0.3 * d; g = 0.84 - 0.22 * d; b = 0.95 - 0.08 * d }   // M157: the Moonwell's own water
      else if (B.voided?.[vi]) { r = 0.10; g = 0.11; b = 0.15 }
      else if (h < waterY) { const d = Math.min(1, (waterY - h) / 12); r = 0.30 - 0.18 * d; g = 0.52 - 0.22 * d; b = 0.72 - 0.20 * d }
      else if (dash) {   // M260 s3: the old course page's tent floor (sand, lighter up a hill, darker in a dip), a soft 1 m contour; the wall round it
        ;[r, g, b] = dashSandAt(h, shade)
        if (Math.floor(h) !== Math.floor(hr) || Math.floor(h) !== Math.floor(hd)) { r *= 0.9; g *= 0.9; b *= 0.9 }
        if (i === 0 || j === 0 || i === nx - 1 || j === nz - 1) [r, g, b] = DASH_WALL
      }
      else {
        ;[r, g, b] = ramp(h - waterY); r *= shade; g *= shade; b *= shade
        const band = (y: number, s: number) => Math.floor((y - waterY) / s)
        if (band(h, 25) !== band(hr, 25) || band(h, 25) !== band(hd, 25)) { r *= 0.55; g *= 0.55; b *= 0.55 }
        else if (band(h, 5) !== band(hr, 5) || band(h, 5) !== band(hd, 5)) { r *= 0.8; g *= 0.8; b *= 0.8 }
      }
      if ((showEdits || dash) && wl !== null && !(wl > lo)) { b += (1 - b) * 0.35; g += (0.9 - g) * 0.15 }   // painted, but the ground stands above the level: dry
      if (showEdits && E?.[k]) { const t = Math.min(0.5, Math.abs(E[k]) / 80); if (E[k] > 0) { r += (1 - r) * t; b += (0.6 - b) * t } else { b += (1 - b) * t; r *= 1 - t } }
      const o = k * 4; px[o] = Math.min(255, r * 255); px[o + 1] = Math.min(255, g * 255); px[o + 2] = Math.min(255, b * 255); px[o + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    // M104: the void brush's cells on this tile (erase = green, the crust holds; paint = red, void); the carve shows after the stroke
    const VO = edits.current[VOIDS_KEY]
    if (VO && (showEdits || opts.current.brush === 'void')) {
      const x0 = B.ox - B.meta.sizeX / 2, z0 = B.oz - B.meta.sizeZ / 2, s = VCELL / cell
      for (let j = cellOf(z0); j <= cellOf(z0 + B.meta.sizeZ); j++) for (let i = cellOf(x0); i <= cellOf(x0 + B.meta.sizeX); i++) {
        const v = VO[cellKey(i, j)]; if (!v) continue
        ctx.fillStyle = v < 0 ? 'rgba(120,235,160,0.35)' : 'rgba(255,80,60,0.42)'
        ctx.fillRect((i * VCELL - x0) / cell, (j * VCELL - z0) / cell, s, s)
      }
    }
    // M86: the node zones on this tile (no nodes = grey, dense forest = green, crystal bed = violet; thicker = stronger)
    const NZ = edits.current[NODES_KEY]
    if (NZ && (showEdits || opts.current.brush === 'nodes')) {
      const x0 = B.ox - B.meta.sizeX / 2, z0 = B.oz - B.meta.sizeZ / 2, s = NZ_CELL / cell
      for (let j = nzCell(z0); j <= nzCell(z0 + B.meta.sizeZ); j++) for (let i = nzCell(x0); i <= nzCell(x0 + B.meta.sizeX); i++) {
        const zn = zoneOf(NZ[nzKey(i, j)]); if (!zn) continue
        ctx.fillStyle = zn.type === 'none' ? 'rgba(20,20,24,0.55)' : `rgba(${zn.type === 'forest' ? '40,200,90' : zn.type === 'crystal' ? '190,110,255' : KIND_ZONE[zn.type].rgb},${0.2 + zn.d * 0.1})`
        ctx.fillRect((i * NZ_CELL - x0) / cell, (j * NZ_CELL - z0) / cell, s, s)
      }
    }
    // M367 s1: the comic-ground paint on this tile (terrain = its colour, path = amber on top)
    const GPm = edits.current[GPAINT_KEY] as GroundPaint | undefined
    if (GPm && (showEdits || opts.current.brush === 'paint')) {
      const x0 = B.ox - B.meta.sizeX / 2, z0 = B.oz - B.meta.sizeZ / 2, s = GP_CELL / cell
      for (let j = gpCell(z0); j <= gpCell(z0 + B.meta.sizeZ); j++) for (let i = gpCell(x0); i <= gpCell(x0 + B.meta.sizeX); i++) {
        const v = GPm[gpKey(i, j)]; if (!v) continue
        const t = terrainOf(v), pa = pathOf(v)
        ctx.fillStyle = pa ? `rgba(${GP_PATH_RGB},0.85)` : `rgba(${GP_RGB[GP_TERRAIN[t - 1]]},0.8)`
        ctx.fillRect((i * GP_CELL - x0) / cell, (j * GP_CELL - z0) / cell, Math.max(1, s), Math.max(1, s))
      }
    }
    // M455 s2: the Borders paint on this tile (each area its colour, see-through), when the toggle is on
    const DPm = edits.current[DPAINT_KEY] as DistrictPaint | undefined
    if (DPm && showDp) {
      const x0 = B.ox - B.meta.sizeX / 2, z0 = B.oz - B.meta.sizeZ / 2, s = DP_CELL / cell
      for (let j = dpCell(z0); j <= dpCell(z0 + B.meta.sizeZ); j++) for (let i = dpCell(x0); i <= dpCell(x0 + B.meta.sizeX); i++) {
        const v = DPm[dpKey(i, j)]; if (!v) continue
        ctx.fillStyle = `rgba(${dpPaint(v, i, j).join(',')},0.42)`
        ctx.fillRect((i * DP_CELL - x0) / cell, (j * DP_CELL - z0) / cell, Math.max(1, s), Math.max(1, s))
      }
    }
    // falls: every sheet the game will draw (auto from the ponds + the drawn lines), white; drawn lines get their points
    const hAtL = (x: number, z: number) => { const fx = Math.min(nx - 1.001, Math.max(0, (x + B.meta.sizeX / 2) / cell)), fz = Math.min(nz - 1.001, Math.max(0, (z + B.meta.sizeZ / 2) / cell)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; return (H[j * nx + i] * (1 - u) + H[j * nx + i + 1] * u) * (1 - v) + (H[(j + 1) * nx + i] * (1 - u) + H[(j + 1) * nx + i + 1] * u) * v }
    const lines = fallLines(edits.current[fkey(tileRef.current)]), sheets = fallSheets(B.meta, H, hAtL, ponds(B.meta, H, Wm).cells, lines)
    const P = (x: number, z: number): [number, number] => [(x + B.meta.sizeX / 2) / cell, (z + B.meta.sizeZ / 2) / cell]
    ctx.lineCap = 'round'
    for (const q of sheets) { ctx.strokeStyle = q.auto ? 'rgba(255,255,255,0.95)' : 'rgba(255,250,210,0.95)'; ctx.lineWidth = q.auto ? 1 : 1.5; ctx.beginPath(); ctx.moveTo(...P(q.ax, q.az)); ctx.lineTo(...P(q.bx, q.bz)); ctx.stroke() }
    for (const L of lines) { ctx.fillStyle = 'rgba(255,240,170,0.9)'; for (const p of L.pts) { const [a, b] = P(p[0], p[1]); ctx.fillRect(a - 0.5, b - 0.5, 1, 1) } }
    const rl = road.current; if (rl && rl.length > 1) { ctx.strokeStyle = 'rgba(255,170,60,0.95)'; ctx.lineWidth = Math.max(1.5, opts.current.roadW / cell); ctx.beginPath(); ctx.moveTo(...P(rl[0][0] - B.ox, rl[0][1] - B.oz)); for (const p of rl.slice(1)) ctx.lineTo(...P(p[0] - B.ox, p[1] - B.oz)); ctx.stroke() }   // M447 s1
    const cur = line.current; if (cur && cur.length > 1) { ctx.strokeStyle = 'rgba(255,220,120,1)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(...P(cur[0][0], cur[0][1])); for (const p of cur.slice(1)) ctx.lineTo(...P(p[0], p[1])); ctx.stroke() }
  }, [showEdits, glade, showDp, dpPaint])
  useEffect(() => { if (ready) draw() }, [ready, rev, draw])
  const raf = useRef(0)
  const redraw = useCallback(() => { if (!raf.current) raf.current = requestAnimationFrame(() => { raf.current = 0; draw() }) }, [draw])

  const allKeys = () => [...bases.current.keys()].flatMap(n => [n, wkey(n), fkey(n)]).concat(VOIDS_KEY, NODES_KEY, GPAINT_KEY, DPAINT_KEY)
  // M365 A: Fly rebuilds a tile only when its own count moves (every markDirty names the keys it changed); a load moves them all (epoch)
  const touchN = useRef(new Map<string, number>()), epoch = useRef(0)
  const tileRev = useCallback((n: string) => epoch.current * 1e6 + (touchN.current.get(n) ?? 0), [])
  const markDirty = (names: string[]) => { if (!names.length) return; for (const n of names) { dirtyRef.current.add(n); touchN.current.set(n, (touchN.current.get(n) ?? 0) + 1) } setDirty([...dirtyRef.current]) }
  // BETA M572: the paint layer's cell count, recounted only when something other than a capped paint moved it (undo, load, epoch);
  // every paint write goes through gpCap, so a new cell past GROUND_PAINT_MAX is refused out loud, never dropped later on Save
  const gpN = useRef({ rev: -1, n: 0 }), [gpRefused, setGpRefused] = useState(0)
  const gpCount = () => { const r = tileRev(GPAINT_KEY); if (gpN.current.rev !== r) gpN.current = { rev: r, n: Object.keys(edits.current[GPAINT_KEY] ?? {}).length }; return gpN.current.n }
  const gpCap = (d: GroundPaint) => {
    const c = capPaintDelta(edits.current[GPAINT_KEY] as GroundPaint | undefined, d, gpCount())
    if (c.refused) { setGpRefused(v => v + c.refused); setStatus(PAINT_FULL_MSG(c.n)) }
    else if (c.n < GROUND_PAINT_MAX) setStatus(s => (s.startsWith('Paint full:') ? '' : s))   // M572 s2: an erase freed room, the banner goes
    return c
  }
  const gpSync = (n: number) => { gpN.current = { rev: tileRev(GPAINT_KEY), n } }

  // ── the brush ──
  const gpLast = useRef<{ x: number; z: number } | null>(null)   // M367 s3: the paint stroke's last dab
  const applyAt = useCallback((x: number, z: number, target?: number) => {
    const o = opts.current
    if (o.brush === 'water' || o.brush === 'dry') {
      const lv = o.brush === 'dry' ? null : (target ?? o.level)
      if (o.brush === 'water' && lv === null) return
      const d = paintWater(brushTiles(), x, z, o.radius, lv), pre: Record<string, WaterMap> = {}
      for (const [t, m] of Object.entries(d)) pre[wkey(t)] = m
      markDirty(foldWater(edits.current, pre, o.brush === 'dry'))
      if (o.brush === 'dry') for (const [name, B] of bases.current) {   // Dry also clears waterfall lines under the brush
        const rm = removeFallsNear(edits.current[fkey(name)], x - B.ox, z - B.oz, o.radius)
        if (Object.keys(rm).length) markDirty(mergeEdits(edits.current, { [fkey(name)]: rm }))
      }
    } else if (o.brush === 'void') {
      if (solo || nyx) return   // no voids on this map
      markDirty(mergeEdits(edits.current, { [VOIDS_KEY]: paintVoids(edits.current[VOIDS_KEY], x, z, o.radius, o.voidMode) }))
    } else if (o.brush === 'nodes') {   // M86: node zones (the Wilds only)
      if (solo || nyx) return
      markDirty(mergeEdits(edits.current, { [NODES_KEY]: paintNodeZones(x, z, o.radius, o.nzType === 'erase' ? null : zoneCode(o.nzType, o.nzStep)) }))
    } else if (o.brush === 'paint') {   // M367 s1: the comic-ground paint; the toggle picks the ONE layer it writes (s2: every comic-ground map)
      if (!canPaint) return
      // M367 s3: sweep from the last dab to this one (a fast drag = one continuous stroke, not a dotted line of dabs)
      const a = gpLast.current ?? { x, z }; gpLast.current = { x, z }
      const c = gpCap(paintStroke(edits.current[GPAINT_KEY], a.x, a.z, x, z, o.radius, o.gpMode, gpCodeOf(o.gpMode, o.gpType, o.gpPath), o.gpDensity))   // M572
      if (Object.keys(c.d).length) { markDirty(mergeEdits(edits.current, { [GPAINT_KEY]: c.d })); gpSync(c.n) }   // a fully refused dab changes nothing (no autosave wiping the 'full' status)
    } else if (o.brush === 'borders') {   // M455 s2: the Borders paint (a solid capsule from the last dab, like Paint's stroke)
      if (green || o.dpCode < 0) return
      const a = gpLast.current ?? { x, z }; gpLast.current = { x, z }
      markDirty(mergeEdits(edits.current, { [DPAINT_KEY]: paintDistrict(edits.current[DPAINT_KEY], a.x, a.z, x, z, o.radius, o.dpCode) }))
    } else if (o.brush !== 'falls' && o.brush !== 'zone' && o.brush !== 'place' && o.brush !== 'settle' && o.brush !== 'spray' && o.brush !== 'build' && o.brush !== 'districts') {
      const d = applyBrush(heightAt, brushTiles(), edits.current, { kind: o.brush, x, z, r: o.radius, s: o.strength, target })
      markDirty(mergeEdits(edits.current, d))
    }
    redraw()
  }, [heightAt, brushTiles, redraw, glade, nyx, canPaint])

  // M104: rebuild the void field when the void cells changed (never mid-stroke: rev only moves on stroke end / undo / load)
  useEffect(() => {
    const w = worldRef.current, src = voidSrc.current; if (!w || !src || solo || nyx || paint.current) return
    const ov = edits.current[VOIDS_KEY] as VoidEdits | undefined, sig = sigOf(ov)
    if (sig === voidSig.current) return
    voidSig.current = sig
    w.voids = makeVoids(src.idx, src.nw, [], ov ?? null)
    setOvData(wildsOverlay(src.nw, w.voids.crossings))
    bases.current.clear(); setVoidRev(v => v + 1)
  }, [rev, glade, nyx])

  const toWorld = (e: { clientX: number; clientY: number }) => {
    const cv = canvas.current, B = bases.current.get(tileRef.current); if (!cv || !B) return null
    const rc = cv.getBoundingClientRect(), u = (e.clientX - rc.left) / rc.width, v = (e.clientY - rc.top) / rc.height
    if (u < 0 || u > 1 || v < 0 || v > 1) return null
    return { u, v, x: B.ox - B.meta.sizeX / 2 + u * B.meta.sizeX, z: B.oz - B.meta.sizeZ / 2 + v * B.meta.sizeZ }
  }
  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !ready) return
    const p = toWorld(e); if (!p) return
    ;(e.target as Element).setPointerCapture(e.pointerId)
    beginAt(p.x, p.z)
  }
  // ── the brush in WORLD coords: the 2D canvas and the 3D fly view (raycast) both drive these ──
  const beginAt = (px: number, pz: number) => {
    const p = { x: px, z: pz }
    if (!ready) return
    if (green && opts.current.brush !== 'place' && opts.current.brush !== 'paint') return   // M272 s1b: the Green is scenery only (the game reads its pieces, never a sculpt); M367 s2: + its comic-ground paint
    if (opts.current.brush === 'settle') return   // M237: the settlement markers take their own clicks (settlements-tool.tsx)
    if (opts.current.brush === 'districts') return   // M445 s3: the district handles take their own clicks (districts-tool.tsx)
    if (opts.current.brush === 'place') return   // M153: Place mode's clicks are its own (place-mode.tsx)
    if (opts.current.brush === 'spray') { if (dash) dashCourse.begin(p.x, p.z); return }   // M260 s1: the spray can (dash-spray.tsx)
    if (opts.current.picking) { setLevel(Math.round(heightAt(p.x, p.z) * 10) / 10); setPicking(false); return }
    if (opts.current.brush === 'build') { if (green) setStatus('Roads: the Green is scenery only'); else if (opts.current.roadRelevel) relevelAt(p.x, p.z); else road.current = [[p.x, p.z]]; return }   // M447 s1: drag a road (M456: or re-level the painted one clicked)
    if (opts.current.brush === 'falls') { const b = bases.current.get(tileRef.current)!; line.current = [[p.x - b.ox, p.z - b.oz]]; return }
    if (opts.current.brush === 'zone') { zoneDrag.current = { ax: p.x, az: p.z, bx: p.x, bz: p.z }; setZoneBox(null); return }   // M84 s1: drag a rectangle
    // M260 s5 (Alex 11-29 "bits of water"): a Water click inside a dug hollow fills the whole hollow, flat, to its rim (one undo step);
    // flat ground / a hollow open to the edge / a typed level = the brush as before
    if (dash && opts.current.brush === 'water' && opts.current.level === null) {
      const f = dashBasinFill((edits.current[DASH_LAYER_TILE] as Record<string, number> | undefined) ?? null, p.x, p.z)
      if (f) {
        hist.current.begin(edits.current, allKeys()); markDirty(mergeEdits(edits.current, { [wkey(DASH_LAYER_TILE)]: f.water })); hist.current.commit()
        setStatus(`filled the hollow: ${f.cells} cells at ${f.level.toFixed(1)} m`); setRev(r => r + 1); return
      }
    }
    hist.current.begin(edits.current, allKeys())
    let target = opts.current.brush === 'flatten' ? heightAt(p.x, p.z) : undefined
    if (opts.current.brush === 'water' && opts.current.level === null) { target = Math.round((heightAt(p.x, p.z) + (dash ? DASH_POOL_DEPTH : 1)) * 10) / 10; setLevel(target) }
    else if (opts.current.brush === 'water') target = opts.current.level ?? undefined
    gpLast.current = null   // M367 s3: a new stroke starts at the click
    applyAt(p.x, p.z, target)
    const timer = window.setInterval(() => { const q = paint.current; if (q) applyAt(q.x, q.z, q.target) }, TICK_MS)
    paint.current = { x: p.x, z: p.z, target, timer }
  }
  const onMove = (e: React.PointerEvent) => {
    const p = toWorld(e)
    if (!p) { setCursor(null); setHover(null); return }
    setCursor({ u: p.u, v: p.v })
    moveAt(p.x, p.z)
  }
  const moveAt = (px: number, pz: number) => {
    const p = { x: px, z: pz }
    const B = bases.current.get(tileRef.current)
    setHover({ x: Math.round(p.x - (B ? B.ox : 0)), z: Math.round(p.z - (B ? B.oz : 0)), h: heightAt(p.x, p.z), d: 0 })
    noteHere(p.x, p.z)   // M437 s2
    if (dashCourse.move(p.x, p.z)) return   // M260 s1
    if (paint.current) { paint.current.x = p.x; paint.current.z = p.z }
    const zd = zoneDrag.current; if (zd) { zd.bx = p.x; zd.bz = p.z; setZoneBox(normRect(zd.ax, zd.az, zd.bx, zd.bz)) }
    const rl = road.current; if (rl) { const l = rl[rl.length - 1]; if (Math.hypot(p.x - l[0], p.z - l[1]) >= 2) { rl.push([p.x, p.z]); redraw() } }   // M447 s1
    if (line.current && B) { const q: [number, number] = [p.x - B.ox, p.z - B.oz], l = line.current[line.current.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) >= 3) { line.current.push(q); redraw() } }
  }
  const commitLine = (pts: [number, number][], w: number, name = tileRef.current) => {
    const k = fkey(name), add = addFall(edits.current[k], pts, w); if (!Object.keys(add).length) return false
    hist.current.begin(edits.current, [k]); markDirty(mergeEdits(edits.current, { [k]: add })); hist.current.commit(); setRev(r => r + 1); return true
  }
  // M447 s1: a dragged road levels the ground under it (road-level.ts) and, on a comic-ground map, lays the path paint along it: one undo step
  const commitRoad = (pts: [number, number][]) => {
    const o = opts.current, len = lineLength(pts)
    if (pts.length < 2 || len < ROAD_MIN_LEN) { setStatus(`Roads: drag a line (at least ${ROAD_MIN_LEN} m)`); redraw(); return }
    const d = levelRoad(heightAt, brushTiles(), edits.current, pts, { width: o.roadW, maxGrade: o.roadGrade })
    let gp: GroundPaint | null = null, gpN2 = -1, gpRef2 = 0
    if (canPaint && o.roadPaint) {
      const w: GroundPaint = { ...((edits.current[GPAINT_KEY] as GroundPaint | undefined) ?? {}) }; gp = {}
      for (let i = 1; i < pts.length; i++) { const dd = paintStroke(w, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], o.roadW / 2, 'path', 1, 1); for (const [k, v] of Object.entries(dd)) { gp[k] = v; if (v) w[k] = v; else delete w[k] } }
      const c = gpCap(gp); gp = c.d; gpN2 = c.n; gpRef2 = c.refused   // M572: a road's path paint is capped like a dab
      if (!Object.keys(gp).length) gp = null
    }
    const nV = Object.values(d).reduce((a, m) => a + Object.keys(m).length, 0)
    if (!nV && !gp) { if (!gpRef2) setStatus(`Road ${Math.round(len)} m: the ground there is already level`); redraw(); return }
    hist.current.begin(edits.current, [...Object.keys(d), ...(gp ? [GPAINT_KEY] : [])])
    const ch = mergeEdits(edits.current, d); if (gp) ch.push(...mergeEdits(edits.current, { [GPAINT_KEY]: gp }))
    hist.current.commit(); markDirty(ch); if (gpN2 >= 0) gpSync(gpN2)
    if (gpRef2) { setRev(r => r + 1); return }   // M572: the 'paint full' status stays up
    setStatus(`Road ${Math.round(len)} m: ${nV} ground points levelled${gp ? ', path painted' : ''} (Ctrl+Z undoes it)`); setRev(r => r + 1)
  }
  // M456 (Alex 12-05 "the road tool made stairs"): re-level the PAINTED road through a click with the fixed leveller (road-relevel.ts
  // traces its line off the path paint), into the draft only, one undo step. Returns the worst 1 m step along it before / after.
  const relevelAt = (x: number, z: number) => {
    const t = traceRoad(edits.current[GPAINT_KEY] as GroundPaint | undefined, x, z)
    if (!t) { setStatus('Re-level: click a painted road'); return null }
    const S = resample(t.pts), step = () => { let m = 0; for (let i = 1; i < S.length; i++) m = Math.max(m, Math.abs(heightAt(S[i].x, S[i].z) - heightAt(S[i - 1].x, S[i - 1].z)) / Math.max(1e-6, S[i].s - S[i - 1].s)); return m }
    const before = step(), d = levelRoad(heightAt, brushTiles(), edits.current, t.pts, { width: t.width, maxGrade: opts.current.roadGrade })
    const nV = Object.values(d).reduce((a, m) => a + Object.keys(m).length, 0)
    if (!nV) { setStatus(`Re-level: that road (${Math.round(t.length)} m) is already smooth`); return { length: t.length, width: t.width, moved: 0, before, after: before, pts: t.pts } }
    hist.current.begin(edits.current, Object.keys(d)); const ch = mergeEdits(edits.current, d); hist.current.commit(); markDirty(ch)
    const after = step()
    setStatus(`Re-levelled ${Math.round(t.length)} m of road (${t.width} m wide), ${nV} ground points moved. Ctrl+Z undoes it.`); setRev(r => r + 1)
    return { length: t.length, width: t.width, moved: nV, before, after, pts: t.pts }
  }
  const endStroke = () => {
    if (dashCourse.end()) return   // M260 s1
    const zd = zoneDrag.current
    if (zd) { zoneDrag.current = null; setZoneBox(null); endZoneDrag(zd); return }
    if (line.current) { const pts = line.current; line.current = null; if (!commitLine(pts, opts.current.fallW)) redraw(); return }
    if (road.current) { const pts = road.current; road.current = null; commitRoad(pts); return }   // M447 s1
    const q = paint.current; if (!q) return; clearInterval(q.timer); paint.current = null; hist.current.commit(); setRev(r => r + 1) }

  // ── M84 s1: zones. A drag makes one (flattened to the ground under the first click, blended out ZONE_BLEND_M); a click selects
  // one (its tag popup). Zones are not in the undo history (it resets on a zone change, so an older undo can never rewrite a
  // zone's ground); Delete is the undo: it writes back the deltas the zone replaced. ──
  const createZone = (ax: number, az: number, bx: number, bz: number): Zone | null => {
    const r = normRect(ax, az, bx, bz), h = heightAt(ax, az)
    if (!bigEnough(r)) return null
    if (!Number.isFinite(h)) { setStatus('a zone starts on ground (the first click was off the land)'); return null }
    const hit = overlapping(zonesRef.current, r)
    if (hit) { setStatus(`zones cannot overlap (with ${zoneLabel(hit)}, ${ZONE_BLEND_M} m edge included)`); return null }
    const { d, prev } = flattenZone(brushTiles(), heightAt, edits.current, r, Math.round(h * 10) / 10)
    const z: Zone = { id: newZoneId(zonesRef.current), ...r, h: Math.round(h * 10) / 10, tag: null, prev }
    markDirty([...mergeEdits(edits.current, d), ZONES_KEY]); hist.current = new EditHistory()
    setZones([...zonesRef.current, z]); setSelZone(z.id); setStatus(''); setRev(v => v + 1)
    return z
  }
  const endZoneDrag = (zd: { ax: number; az: number; bx: number; bz: number }) => {
    if (bigEnough(normRect(zd.ax, zd.az, zd.bx, zd.bz))) { createZone(zd.ax, zd.az, zd.bx, zd.bz); return }
    const z = zoneAt(zonesRef.current, zd.ax, zd.az); setSelZone(z ? z.id : null)
  }
  const deleteZone = (id: string): boolean => {
    const z = zonesRef.current.find(q => q.id === id); if (!z) return false
    markDirty([...mergeEdits(edits.current, z.prev), ZONES_KEY]); hist.current = new EditHistory()
    setZones(zonesRef.current.filter(q => q.id !== id)); setSelZone(null); setRev(v => v + 1)
    return true
  }
  const tagZone = (id: string, tag: ZoneTag | null) => {
    if (!zonesRef.current.some(q => q.id === id)) return false
    setZones(zonesRef.current.map(q => q.id === id ? { ...q, tag } : q)); markDirty([ZONES_KEY]); return true
  }
  // M84 s2: the zone's build changed (ZoneBuilder): it rides with the zone, so the zones key autosaves it
  const buildOnZone = (z: Zone) => {
    if (!zonesRef.current.some(q => q.id === z.id)) return false
    setZones(zonesRef.current.map(q => q.id === z.id ? z : q)); markDirty([ZONES_KEY]); return true
  }
  const undo = useCallback(() => { markDirty(hist.current.undo(edits.current)); setRev(r => r + 1) }, [])
  const redo = useCallback(() => { markDirty(hist.current.redo(edits.current)); setRev(r => r + 1) }, [])
  const resetTile = () => { hist.current.begin(edits.current, [tile, wkey(tile), fkey(tile)]); delete edits.current[tile]; delete edits.current[wkey(tile)]; delete edits.current[fkey(tile)]; hist.current.commit(); markDirty([tile, wkey(tile), fkey(tile)]); setRev(r => r + 1) }
  // the whole store as one layer (the draft is small and sparse: one request replaces it, so there is no per-tile race)
  const layerOf = (): Layer => {
    const L: Layer = { v: 1, tiles: {}, water: {}, falls: {} }
    for (const [k, m] of Object.entries(edits.current)) {
      if (!Object.keys(m).length) continue
      if (k === VOIDS_KEY) L.voids = m; else if (k === NODES_KEY) L.nodes = m; else if (k === GPAINT_KEY) L.gpaint = m; else if (k === DPAINT_KEY) L.dpaint = m; else if (k === PROPS_KEY) L.props = propsOfStore(m); else if (k.startsWith(WATER_PREFIX)) L.water[tileOfKey(k)] = m; else if (k.startsWith(FALLS_PREFIX)) L.falls[tileOfKey(k)] = m; else L.tiles[k] = m
    }
    if (zonesRef.current.length) L.zones = zonesRef.current
    if (settlesRef.current.length) L.settlements = settlesRef.current   // M237
    if (distsRef.current.length) L.districts = distsRef.current   // M445 s3
    if (dash && hasCourse(dashCourse.ref.current)) L.course = dashCourse.ref.current   // M260 s1: the course rides with the floor
    return L
  }
  const loadLayer = (L: Layer) => {
    const store: Edits = { ...L.tiles }; for (const [t, m] of Object.entries(L.water)) store[wkey(t)] = { ...m }; for (const [t, m] of Object.entries(L.falls)) store[fkey(t)] = { ...m }
    if (L.voids) store[VOIDS_KEY] = { ...L.voids }
    if (L.nodes) store[NODES_KEY] = { ...L.nodes }
    if (L.gpaint) store[GPAINT_KEY] = { ...L.gpaint }
    if (L.dpaint) store[DPAINT_KEY] = { ...L.dpaint }   // M455 s2
    if (L.props) store[PROPS_KEY] = propsToStore(L.props)
    setSettles(L.settlements ?? [], false); setSelSettle(null)
    setDists(L.districts ?? [], false); setSelDist(null)   // M445 s3
    if (dash) dashCourse.load(L.course)   // M260 s1
    edits.current = store; epoch.current++; setZones(L.zones ?? []); setSelZone(null); hist.current = new EditHistory(); dirtyRef.current.clear(); setDirty([]); setRev(r => r + 1)
  }
  const save = useCallback(async (auto = false): Promise<boolean> => {
    const names = [...dirtyRef.current]; if (!names.length) return true
    if (!auto) setStatus('saving the draft…')
    const b = await builderCall(map, { action: 'draft', layer: layerOf() })
    if (b) { for (const n of names) dirtyRef.current.delete(n); setSnapB(b); setSavedAt(b.draftAt ?? Date.now()) }
    setDirty([...dirtyRef.current])
    setStatus(b?.gpaintOver ? PAINT_CUT_MSG(b.gpaintOver) : b ? (auto ? '' : 'draft saved · players see it after Publish') : 'save FAILED (nothing written; try again)')   // M572: a cut is never silent
    return !!b
  }, [map])
  const publish = useCallback(async (msg?: string): Promise<boolean> => {
    if (!(await save())) return false
    if ((map === 'wilds' || map === 'ather2') && baseNet && settlesRef.current.length) {   // M237 s5: an island settlement is published only on a yes; M446 s41: on the live v2 Wilds ('ather2') too
      const r = await routeSettlementDraft(baseNet, settlesRef.current).catch(() => null), ids = r?.islands ?? []
      setIslands(ids)
      if (ids.length) {
        const names = ids.map(id => settleListRef.current.find(q => q.id === id)?.name ?? id).join(', ')
        if (!window.confirm(`${ISLAND_PUBLISH_ASK} ${names}. Publish anyway?`)) { setStatus(`not published: no path reaches ${names} (live unchanged)`); return false }
      }
    }
    setBusy(true); setStatus('publishing…')
    if (glade) {   // M153 s1c-1: nobody is published into the void, the water, a wall, or out of a newborn's reach
      await loadGladeBlueprints(); const L = layerOf(), G = { edits: L.tiles.glade ?? null, water: L.water.glade ?? null, zones: L.zones, props: L.props }, who = gladePeople(), bad = [...placeProblems(G, gladePlaces(), who.find(p => p.who === 'newborn') ?? null), ...peopleProblems(G, who)]   // s1c-2: the houses first
      if (bad.length) { setBusy(false); setStatus(`not published: ${bad.join(' · ')} (live unchanged)`); return false }
    }
    const b = await builderCall(map, { action: 'publish', note: msg ?? note })
    setBusy(false)
    if (b) { setSnapB(b); setNote('') }
    setStatus(b ? `published v${b.index.live} · live on the next ${LOAD_NAME[map]} load` : lastError.msg ? `${lastError.msg} (live unchanged)` : 'publish FAILED (live unchanged)')
    return !!b
  }, [save, note, map, glade, baseNet])
  const rollback = useCallback(async (v: number): Promise<boolean> => {
    setBusy(true); setStatus(`rolling back to v${v}…`)
    const b = await builderCall(map, { action: 'rollback', v })
    setBusy(false)
    if (b) { setSnapB(b); setSavedAt(b.draftAt); loadLayer(b.draft) }
    setStatus(b ? `rolled back to v${v} (now v${b.index.live}) · the draft is that version too` : 'rollback FAILED (live unchanged)')
    return !!b
  }, [map])
  // AUTOSAVE every minute while there are unsaved strokes; the label ticks every 5 s
  useEffect(() => {
    const a = setInterval(() => { if (dirtyRef.current.size && !paint.current) save(true) }, AUTOSAVE_MS)
    const t = setInterval(() => setNow(Date.now()), 5000)
    return () => { clearInterval(a); clearInterval(t) }
  }, [save])

  const viewRef = useRef(view); viewRef.current = view
  // ── M153 s1a: PLACE MODE (the Glade, Fly). The pieces are one more map in the store, so undo, the dirty set, autosave and Publish are
  // the brushes' own. ──
  const propList = useMemo(() => propsOfStore(edits.current[PROPS_KEY]), [rev])   // eslint-disable-line react-hooks/exhaustive-deps
  // s1c-1: the draft's people, for every reader in this editor (ghosts, the POI overlay, the publish check)
  useMemo(() => setGladePeople(glade ? propList : []), [glade, propList])
  useEffect(() => { if (glade && ready) setOvData(gladeOverlay()) }, [glade, ready, propList])
  useEffect(() => () => setGladePeople([]), [])
  const setPropList = useCallback((ps: Prop[]) => {
    hist.current.begin(edits.current, [PROPS_KEY]); edits.current[PROPS_KEY] = propsToStore(ps); hist.current.commit()
    markDirty([PROPS_KEY]); setRev(r => r + 1)
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const canPlace = solo || map === 'wilds' || map === 'ather2' || nyx   // M446 s40: the live v2 Wilds ('ather2') too; M85 s1: Scenery mode on the Wilds too; M260 s1 the Dash floor (its pieces draw in the race later); M330 Nyx (the continent draws them)
  const placing = canPlace && view === 'fly' && brush === 'place'
  const canPlaceRef = useRef(canPlace); canPlaceRef.current = canPlace
  const marksAllowed = useRef(!solo && !nyx); marksAllowed.current = !solo && !nyx   // M437 s2: the M key's map gate (the button's own)
  // M168 s2: the draft's water as drawn (a lily's level); worked out only when asked
  // M260 s5: under the cursor, the hollow a Water click would fill (the tag says so before the click)
  const hoverFill = useMemo(() => dash && brush === 'water' && level === null && hover ? dashBasinFill((edits.current[DASH_LAYER_TILE] as Record<string, number> | undefined) ?? null, hover.x, hover.z) : null, [dash, brush, level, hover?.x, hover?.z, rev])   // eslint-disable-line react-hooks/exhaustive-deps
  const water = useMemo(() => gladeWaterAt({ edits: edits.current[GLADE_LAYER_TILE] ?? null, water: edits.current[WATER_PREFIX + GLADE_LAYER_TILE] ?? null }), [rev])   // eslint-disable-line react-hooks/exhaustive-deps
  // M336: the Travelers Station piece: Rune Hold only, one only (Magii 11-30, world/prop-roles.ts stationRefusal)
  const nyxRefusal = useCallback((p: Pick<Prop, 'k' | 's' | 'x' | 'z'>, moving?: string | null) => {
    const R = regionRef.current; return R ? stationRefusal(p, propList, R.meta.places.map(q => ({ id: q.id, x: q.x, z: q.z, r: townRadius(q) })), moving) : null }, [propList])
  const place = usePlace(placing, propList, setPropList, setStatus, water, glade ? 'glade' : green ? 'green' : nyx ? 'nyx' : 'wilds', green ? greenRefusal : nyx ? nyxRefusal : undefined)   // M272 s1b: the Green refuses a piece on its gate / Chordstone / lamps / a landing spot
  useEffect(() => { if (view !== 'fly' && brush === 'place') setBrush('raise') }, [view, brush])
  useEffect(() => { if (view !== 'fly') setFull(false) }, [view])
  // keys: 1-8 brush, V void erase/paint, [ ] radius, F fullscreen fly, Esc leave it, ctrl+z / ctrl+shift+z / ctrl+y, ctrl+s
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement; if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')) return
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo() }
      else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); save() }
      else if (!mod && e.code === 'KeyP' && !e.repeat && canPlaceRef.current && viewRef.current === 'fly') setBrush(b => (b === 'place' ? 'raise' : 'place'))   // M153
      else if (!mod && e.key >= '1' && e.key <= '9' && opts.current.brush === 'place') { /* the hotbar's */ }
      else if (!mod && e.key >= '1' && e.key <= '9') setBrush(TOOLS[+e.key - 1])
      else if (!mod && e.code === 'KeyV' && !e.repeat) setVoidMode(m => (m === -1 ? 1 : -1))   // M104: void brush erase / paint
      else if (!mod && (e.code === 'Minus' || e.code === 'NumpadSubtract')) setStrength(s => stepStrength(s, -1))   // M83: strength - / =
      else if (!mod && (e.code === 'Equal' || e.code === 'NumpadAdd')) setStrength(s => stepStrength(s, 1))
      else if (e.key === '[') setRadius(r => Math.max(4, r - 4))
      else if (e.key === ']') setRadius(r => Math.min(80, r + 4))
      else if (!mod && e.code === 'KeyF' && !e.repeat && viewRef.current === 'fly') setFull(f => !f)
      else if (!mod && e.code === 'KeyO' && !e.repeat) setShowOv(v => !v)   // M105: the POI + roads overlay
      else if (!mod && e.code === 'KeyM' && !e.repeat && opts.current.brush !== 'place' && marksAllowed.current) setShowMarks(v => !v)   // M437 s2: the settlement marks (Place keeps M = move)
      else if (e.key === 'Escape') setFull(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo, save, glade])
  // switching maps unmounts this editor: send its unsaved strokes as the draft on the way out (keepalive survives the unmount)
  const layerRef = useRef(() => layerOf()); layerRef.current = () => layerOf()
  useEffect(() => () => {
    if (!dirtyRef.current.size) return
    try { fetch('/shimmer/save-builder', flushInit(JSON.stringify({ map, action: 'draft', layer: layerRef.current() }))).catch(() => {}) } catch { /* */ }   // M85 s3: keepalive only under its 64 KiB quota (builder-flush.ts)
  }, [map])
  // never lose a sculpt to a closed tab
  useEffect(() => {
    if (!dirty.length) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty.length])

  // test hook (scripts/terrain-editor-check.mts): local coords on the current tile
  useEffect(() => {
    const B = () => bases.current.get(tileRef.current)
    ;(window as unknown as { __terrain?: unknown }).__terrain = {
      ready, tile, map,
      heightAt: (lx: number, lz: number) => { const b = B(); return b ? heightAt(b.ox + lx, b.oz + lz) : NaN },
      /** the open tile's centre in world coords (M83 s3: the check maps tile-local to the continent's world xz) */
      origin: () => { const b = B(); return b ? { x: b.ox, z: b.oz } : null },
      size: () => { const b = B(); return b ? { x: b.meta.sizeX, z: b.meta.sizeZ } : null },   // M447 s1: the check maps a screen drag to tile-local metres
      stroke: (kind: Brush, lx: number, lz: number, r: number, s: number, n = 1) => {
        const b = B(); if (!b) return false
        const x = b.ox + lx, z = b.oz + lz, target = kind === 'flatten' ? heightAt(x, z) : undefined
        hist.current.begin(edits.current, allKeys())
        for (let i = 0; i < n; i++) markDirty(mergeEdits(edits.current, applyBrush(heightAt, brushTiles(), edits.current, { kind, x, z, r, s, target })))
        hist.current.commit(); setRev(v => v + 1); return true
      },
      /** paint water at an absolute level (m), or dry it (null) */
      water: (lx: number, lz: number, r: number, lv: number | null) => {
        const b = B(); if (!b) return false
        hist.current.begin(edits.current, allKeys())
        const d = paintWater(brushTiles(), b.ox + lx, b.oz + lz, r, lv), pre: Record<string, WaterMap> = {}
        for (const [t, m] of Object.entries(d)) pre[wkey(t)] = m
        markDirty(foldWater(edits.current, pre, lv === null)); hist.current.commit(); setRev(v => v + 1); return true
      },
      /** the water level painted at a point (m) or null */
      levelAt: (lx: number, lz: number) => { const b = B(); if (!b) return null; const { cell, sizeX, sizeZ, nx } = b.meta, i = Math.floor((lx + sizeX / 2) / cell), j = Math.floor((lz + sizeZ / 2) / cell), v = edits.current[wkey(tileRef.current)]?.[String(j * (nx - 1) + i)]; return v === undefined ? null : v / 10 },
      /** draw a waterfall line (tile-local points) of width w */
      fall: (pts: [number, number][], w: number) => commitLine(pts, w),
      /** what the game will draw on this tile: sheets (auto from ponds + lines) */
      sheets: () => { const b = B(); if (!b) return []; const nm = tileRef.current, E = edits.current[nm], H = Float32Array.from(b.h, (v, k) => v + (E?.[k] ?? 0) / 10), hAt = (x: number, z: number) => heightAt(b.ox + x, b.oz + z); return fallSheets(b.meta, H, hAt, ponds(b.meta, H, edits.current[wkey(nm)]).cells, fallLines(edits.current[fkey(nm)])).map(q => ({ auto: q.auto, top: q.top, bottom: q.bottom })) },
      undo, redo, save, dirty: () => [...dirtyRef.current],
      /** M456: re-level the painted road through WORLD (x, z) (the Roads tab's click), into the draft; null = no road there */
      relevel: (x: number, z: number) => relevelAt(x, z),
      /** M260 s1: the Dash course (dash map): the course, its line + checks, and the spray can at WORLD (x, z) points (one stroke) */
      dash: dash ? { course: () => dashCourse.ref.current, line: () => dashShape.line, checks: () => ({ tight: dashShape.tight, cam: dashShape.cam }), sections: () => dashShape.secs,
        spray: (pts: [number, number][]) => { if (!pts.length) return false; dashCourse.begin(pts[0][0], pts[0][1], 'spray'); for (const q of pts.slice(1)) dashCourse.move(q[0], q[1]); return dashCourse.end() } } : null,
      publish, rollback, builder: () => snapB, savedAt: () => savedAt,
      strength, radius, brush, lockLook, setLockLook,
      /** M104: the void brush at tile-local (lx, lz): mode -1 erase / 1 paint, one undo step; the field rebuilds + tiles re-parse */
      voidStroke: (lx: number, lz: number, r: number, mode: -1 | 1) => {
        const b = B(); if (!b || solo || nyx) return false
        hist.current.begin(edits.current, allKeys())
        markDirty(mergeEdits(edits.current, { [VOIDS_KEY]: paintVoids(edits.current[VOIDS_KEY], b.ox + lx, b.oz + lz, r, mode) }))
        hist.current.commit(); setRev(v => v + 1); return true
      },
      /** the DRAFT's void field at tile-local (lx, lz) (the builder's own, edits applied) */
      voidAt: (lx: number, lz: number) => { const b = B(), V = worldRef.current?.voids; if (!b || !V) return null; return { w: V.weight(b.ox + lx, b.oz + lz), isVoid: V.isVoid(b.ox + lx, b.oz + lz), crossings: V.crossings.length } },
      voidCells: () => Object.keys(edits.current[VOIDS_KEY] ?? {}).length,
      /** M86: the node-zone brush at tile-local (lx, lz): type none / forest / crystal (thickness d) or 'erase', one undo step */
      nodeStroke: (lx: number, lz: number, r: number, type: NodeZoneType | 'erase', d = 2) => {
        const b = B(); if (!b || solo || nyx) return false
        hist.current.begin(edits.current, allKeys())
        markDirty(mergeEdits(edits.current, { [NODES_KEY]: paintNodeZones(b.ox + lx, b.oz + lz, r, type === 'erase' ? null : zoneCode(type, d)) }))
        hist.current.commit(); setRev(v => v + 1); return true
      },
      nodeCells: () => ({ ...(edits.current[NODES_KEY] ?? {}) }),
      /** M367 s1: the Paint brush at tile-local (lx, lz): mode terrain (code 1..7, 0 = eraser) or path (1, 0 = eraser), one undo step */
      paintStroke: (lx: number, lz: number, r: number, mode: GpMode, code: number, density = 1, tx?: number, tz?: number) => {   // s3: + an optional segment end
        const b = B(); if (!b || !canPaint) return false
        hist.current.begin(edits.current, allKeys())
        const c = gpCap(paintStroke(edits.current[GPAINT_KEY], b.ox + lx, b.oz + lz, b.ox + (tx ?? lx), b.oz + (tz ?? lz), r, mode, code, density))   // M572
        if (Object.keys(c.d).length) { markDirty(mergeEdits(edits.current, { [GPAINT_KEY]: c.d })); gpSync(c.n) }
        hist.current.commit(); setRev(v => v + 1); return !c.refused
      },
      paintCells: () => ({ ...(edits.current[GPAINT_KEY] ?? {}) }),
      paintCount: () => gpCount(),   // M572
      /** M455 s2: the Borders paint: a stroke between WORLD points (code 0 = eraser), one undo step; its cells; the overlay toggle */
      borderStroke: (x0: number, z0: number, x1: number, z1: number, r: number, code: number) => {
        if (green) return false
        hist.current.begin(edits.current, allKeys())
        markDirty(mergeEdits(edits.current, { [DPAINT_KEY]: paintDistrict(edits.current[DPAINT_KEY], x0, z0, x1, z1, r, code) }))
        hist.current.commit(); setRev(v => v + 1); return true
      },
      borderCells: () => ({ ...(edits.current[DPAINT_KEY] ?? {}) }),
      borders: { on: showDp, set: setShowDp, code: dpCode, setCode: setDpCode },
      paintOpts: () => ({ mode: opts.current.gpMode, type: opts.current.gpType, path: opts.current.gpPath, density: opts.current.gpDensity }),
      /** M237: the settlements as the draft makes them (bake + edits), and the raw edits */
      settlements: () => settleListRef.current.map(q => ({ ...q })), settleEdits: () => settlesRef.current.map(q => ({ ...q })), selSettle: () => selSettleRef.current,
      /** M445 s3: the draft's district edits, the cities they make, and the drag's own move (what a handle's drop calls) */
      districtEdits: () => JSON.parse(JSON.stringify(distsRef.current)), districtCities: () => JSON.parse(JSON.stringify(distCitiesRef.current)), moveDistrictSeed: onDistSeed, moveDistrictChamp: onDistChamp,
      voidRev, status: () => status,
      /** M105: the overlay: on/off, toggle, and the data it draws (the game's own) */
      overlay: { on: showOv, set: setShowOv, data: () => ovAll, doors: ovDoors },
      /** M437: the settlement footprints: on/off, toggle, and each mark (id, name, middle, ring radius, gate) */
      marks: { on: showMarks, set: setShowMarks, list: () => marksList.map(m => ({ ...m })) },
      /** M84 s1: the zones (tile-local helpers for the check), the open popup, and the actions the popup drives */
      zones: () => zonesRef.current.map(z => ({ id: z.id, x0: z.x0, z0: z.z0, x1: z.x1, z1: z.z1, h: z.h, tag: z.tag, n: Object.values(z.prev).reduce((a, m) => a + Object.keys(m).length, 0), build: z.build ?? [] })),
      selZone, deleteZone, tagZone, setBrush,
      /** M153 s1a: the placed pieces in the draft, what the hand holds, and the layer a save would send */
      props: () => propsOfStore(edits.current[PROPS_KEY]), place: { on: placing, slot: place.slot, slots: place.slots, snap: place.snap, turn: place.turn, hand: place.hand, target: place.target, moving: place.api.moving, inv: place.inv, put: place.api.put, /** M85 s2 */ scat: place.scat, setScat: place.setScat, radius: place.sRadius, density: place.sDensity, kinds: place.sKinds, dab: place.api.dab, /** M85 s3 */ sel: place.sel, stamps: place.stamps, stampHand: place.sHand, clip: place.clip, /** M335 */ choose: place.choose, select: place.api.select, setPoi: place.setPoi }, layer: () => layerRef.current(),
    }
  }, [ready, tile, map, heightAt, brushTiles, undo, redo, save, publish, rollback, snapB, savedAt, strength, radius, brush, lockLook, showOv, ovAll, ovDoors, showMarks, marksList, voidRev, status, glade, nyx, selZone, placing, place, dashShape, showDp, dpCode])

  // M105: the overlay cut to the open tile (tile view) and to its 3x3 ring (Fly); off = undefined, nothing drawn
  const Bt = bases.current.get(tile)
  const tileOv = useMemo((): Overlay | null => {
    if (!Bt) return null
    if (!showOv) return withMarks(null, marksOv)   // M437: the settlement marks alone
    const x0 = Bt.ox - Bt.meta.sizeX / 2, z0 = Bt.oz - Bt.meta.sizeZ / 2, x1 = x0 + Bt.meta.sizeX, z1 = z0 + Bt.meta.sizeZ
    return withMarks({ pois: poisIn(ovAll, x0, z0, x1, z1), roads: roadsIn(ovAll, x0, z0, x1, z1), outlines: outlinesIn(ovAll, x0, z0, x1, z1) }, marksOv)
  }, [showOv, Bt, ovAll, marksOv])
  const flyOv = useMemo((): Overlay | undefined => {
    if (dash && dashShape.line.length >= 2) return { pois: [], roads: [{ kind: 'course', pts: dashShape.line }] }   // M260 s1: the sprayed line, draped in Fly
    if (!Bt) return undefined
    if (!showOv) return withMarks(null, marksOv) ?? undefined   // M437: the settlement marks alone (drawn where the ground is loaded)
    const S = Bt.meta.sizeX, x0 = Bt.ox - S * 1.5, z0 = Bt.oz - Bt.meta.sizeZ * 1.5, x1 = Bt.ox + S * 1.5, z1 = Bt.oz + Bt.meta.sizeZ * 1.5
    return withMarks({ pois: poisIn(ovAll, x0, z0, x1, z1), roads: roadsIn(ovAll, x0, z0, x1, z1), outlines: outlinesIn(ovAll, x0, z0, x1, z1) }, marksOv) ?? undefined
  }, [showOv, Bt, ovAll, dash, dashShape.line, marksOv])
  const cur = tiles.find(t => t.name === tile)
  const step = (dx: number, dy: number) => { const w = gridRef.current; if (!w || !cur) return; const t = w.at(cur.tx + dx, cur.ty + dy); if (t) setTile(t.name) }
  const B = bases.current.get(tile)
  const nEdits = Object.keys(edits.current[tile] ?? {}).length, nWater = Object.keys(edits.current[wkey(tile)] ?? {}).length, nFalls = fallLines(edits.current[fkey(tile)]).length

  const btn = 'px-2.5 py-1 rounded text-xs font-mono border transition-colors'
  const on = 'bg-amber-500/20 border-amber-400 text-amber-200', off = 'bg-white/5 border-white/15 text-white/60 hover:text-white'
  const mk = { green, solo, nyx, dash, ather2: map === 'ather2' }   // M324: which tools this map can use (builder-layout.ts)
  const toolList = TOOLS.filter(t => t !== 'spray' || dash)
  const hereCls = 'pointer-events-none rounded bg-black/70 border border-amber-400/40 px-2 py-0.5 text-[11px] font-mono text-amber-200'
  const hereTag = <div className={`absolute top-2 left-1/2 -translate-x-1/2 z-20 ${hereCls}`} data-testid="settle-here">{here}</div>   // M437 s2
  const keyHint = placing ? 'Place: click the view, right places, left picks up · E inventory · 1-9 hotbar · wheel size · R turn · T turn step · G snap · M move · X delete · B blocks or not · Ctrl+Z undo · K scatter brush · P back to the brushes · WASD move'
    : `${lockLook ? 'click the view: mouse looks, crosshair = brush, left = sculpt, Esc frees' : 'right-drag look · left-drag sculpt'} · WASD move · Space/C up/down · Shift fast · wheel zoom · T top-down · - = strength · [ ] radius · F fullscreen · O POIs · M settlements · 1-9 tools · ctrl+z undo · ctrl+s save`
  const published = [...(snapB?.index.versions ?? [])].reverse().filter(v => !isCheck(v.note))
  const histView = historyRows(published, histAll)
  const label = 'text-[10px] uppercase tracking-[0.18em] text-white/40 mb-1'
  return (
    <div className="flex gap-1 p-1 h-screen min-h-[560px] text-white/85" data-testid="builder-layout">{/* M324: tool rail | the view | properties */}
      <div className="w-16 shrink-0 flex flex-col gap-1 overflow-y-auto" data-testid="tool-rail">
        {toolList.map((b, i) => <button key={b} className={`${btn} ${brush === b || (b === 'build' && brush === 'place') ? on : off} disabled:opacity-35 !px-0.5 !py-1.5 flex flex-col items-center leading-tight`} disabled={!toolUsable(b, mk)} title={toolTitle(b, i, mk)} onClick={() => setBrush(b)} data-testid={`brush-${b}`}><span className="text-[10px] text-white/45">{i + 1}</span> <span className="text-[9px]">{b === 'settle' ? 'Settle' : TOOL_KEY[b]}</span></button>)}
      </div>
      <div className="relative flex-1 min-w-0 min-h-0" data-testid="builder-view">
      {view === 'fly' && !B && <div className="absolute inset-0 grid place-items-center rounded bg-black/40 text-xs font-mono text-white/40">loading…</div>}
      {view === 'fly' && B && (
        <div className={full ? 'fixed inset-0 z-[60] bg-black select-none touch-none' : 'absolute inset-0 bg-black/40 rounded overflow-hidden select-none touch-none'} data-testid="fly-frame" data-full={full ? '1' : '0'}>
          {full && (
            <div className="absolute top-3 left-3 right-44 z-10 flex flex-col items-start gap-1.5 pointer-events-none [&>*]:pointer-events-auto" data-testid="fly-bar">{/* M324: right-44 keeps it clear of the cost meter (top-right, 9.5rem) */}
              <div className="flex flex-wrap gap-1 items-center rounded bg-black/70 border border-white/10 px-2 py-1.5">
                {toolList.map((t, i) => toolUsable(t, mk) && <button key={t} className={`${btn} ${brush === t ? on : off}`} title={toolTitle(t, i, mk)} onClick={() => setBrush(t)} data-testid={`fly-tool-${t}`}>{i + 1} {t[0].toUpperCase() + t.slice(1)}</button>)}
                {brush === 'void' && <button className={`${btn} ${on}`} onClick={() => setVoidMode(m => (m === -1 ? 1 : -1))} title="Void: erase or paint (key V)">{voidMode === -1 ? 'Erase' : 'Paint'} (V)</button>}
                {canPlace && <button className={`${btn} ${placing ? on : off}`} onClick={() => setBrush(b => (b === 'place' ? 'raise' : 'place'))} title="Scenery: place props on the ground (key P)">{glade ? 'Place (P)' : 'Scenery (P)'}</button>}
                <span className="text-[11px] font-mono text-white/70 tabular-nums pl-2">radius {radius} m [ ] · strength {strength.toFixed(2)} - =</span>
                <button className={`${btn} ${off}`} onClick={undo} title="Undo (ctrl+z)">Undo</button>
                <button className={`${btn} ${showOv ? on : off}`} onClick={() => setShowOv(v => !v)} title="POIs + roads, where the game puts them (key O)">POIs (O)</button>
                <button className={`${btn} ${showDp ? on : off}`} onClick={() => setShowDp(v => !v)} data-testid="fly-borders-toggle" title={BORDERS_LABEL.toggleTip}>{BORDERS_LABEL.toggle}</button>
                <button className={`${btn} ${off}`} onClick={() => setFull(false)} data-testid="fly-exit" title="Leave fullscreen (Esc)">Exit (Esc)</button>
              </div>
              {brush === 'paint' && canPaint && <div className="w-fit rounded bg-black/70 border border-white/10 px-2 py-1"><PaintCount n={gpCount()} refused={gpRefused} /></div>}
              <div className="w-fit rounded bg-black/70 border border-white/10 px-2 py-1 text-[11px] font-mono text-white/60 tabular-nums">
                {dirty.length ? 'unsaved, autosave soon' : savedAgo(savedAt, Date.now())} · WASD · Space/C · Shift fast · wheel · T top-down · {lockLook ? (locked ? 'left sculpt at the crosshair · Esc frees the mouse' : 'click to lock the mouse') : 'right-drag look · left-drag sculpt'}
              </div>
            </div>
          )}
          {/* the 3x3 ring only: bases caches every tile opened this session (builder-fly-check saw 18 meshes after two tiles) */}
          <BuilderFly tiles={[...bases.current.entries()].filter(([, b]) => Math.abs(b.tx - B.tx) <= 1 && Math.abs(b.ty - B.ty) <= 1).map(([name, b]): FlyTile => ({ name, ox: b.ox, oz: b.oz, nx: b.meta.nx, nz: b.meta.nz, cell: b.meta.cell, sizeX: b.meta.sizeX, sizeZ: b.meta.sizeZ, h: b.h, waterY: b.meta.waterY, voidV: b.voidV, noSea: solo, full: solo, sand: dash, wilds: !solo && !nyx, voidDrop: b.voidDrop, voided: b.voided, band: bandFn }))}
            deltas={n => (dashSwim && n === DASH_LAYER_TILE ? dashSwim.ground ?? undefined : edits.current[n])} rev={rev + swimN.current * 100000} tileRev={tileRev} heightAt={heightAt} radius={radius} focus={glade ? GLADE_FOCUS : { x: B.ox, z: B.oz }}
            onBegin={beginAt} onMove={moveAt} onHover={noteHere} onEnd={endStroke} lockLook={lockLook} onLock={setLocked} overlay={flyOv} parts={flyParts} pool={glade} bores={nyx ? regionRef.current?.meta.network?.tunnels : undefined}
            place={canPlace ? place.api : undefined} placing={placing} fixed={glade}
            dashWater={dash ? { ground: edits.current[DASH_LAYER_TILE] ?? null, water: (edits.current[wkey(DASH_LAYER_TILE)] as WaterMap | undefined) ?? null } : undefined}
            dashSwim={dashSwim ? { ground: dashSwim.ground, pool: dashSwim.pool } : undefined}
            gpaint={canPaint && edits.current[GPAINT_KEY] ? { cells: edits.current[GPAINT_KEY], rev: tileRev(GPAINT_KEY), rgb: gpRgb } : undefined}
            dpaint={showDp && edits.current[DPAINT_KEY] ? { cells: edits.current[DPAINT_KEY], rev: tileRev(DPAINT_KEY), rgb: dpPaint } : undefined} />
          {here && !placing && hereTag}
          {placing && <PlaceHud place={place} locked={locked} count={pieceCount(propList)} status={status} />}
          {!full && !placing && <div className="absolute left-2 bottom-2 rounded bg-black/60 px-2 py-1 text-[11px] font-mono text-white/75 tabular-nums pointer-events-none" data-testid="fly-hud">
            {TOOL_KEY[brush]} · strength {strength.toFixed(2)} m/tick (- =) · radius {radius} m ([ ]){lockLook ? (locked ? ' · Esc frees the mouse' : ' · click to lock the mouse') : ''}
          </div>}
        </div>
      )}
      <div className={`absolute inset-0 flex items-start justify-center ${view === 'fly' ? 'hidden' : ''}`}>
      <div className="relative h-full max-w-full aspect-square bg-black/40 rounded overflow-hidden select-none touch-none">
        <canvas ref={canvas} className="w-full h-full block" style={{ cursor: 'none' }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={endStroke} onPointerCancel={endStroke}
          onPointerLeave={() => { setCursor(null); setHover(null) }} data-testid="terrain-canvas" />
        {/* M572 s2: the status banner ('Paint full: ...') and the settlement chip stack, so the chip never covers the banner */}
        {((!ready || status) || (here && view !== 'fly')) && <div className="absolute top-2 inset-x-2 z-20 flex flex-col items-center gap-1 pointer-events-none" data-testid="map-top">
          {(!ready || status) && <div className="self-start text-xs font-mono bg-black/70 px-2 py-1 rounded" data-testid="map-status">{status || 'loading…'}</div>}
          {here && view !== 'fly' && <div className={hereCls} data-testid="settle-here">{here}</div>}
        </div>}
        {cursor && B && brush === 'water' && hover && Number.isFinite(hover.h) && <div className="absolute pointer-events-none rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-mono text-sky-200" style={{ left: `${cursor.u * 100}%`, top: `${cursor.v * 100}%`, transform: 'translate(12px, 12px)' }} data-testid="water-level-tag">
          {hoverFill ? `fills the hollow · water ${hoverFill.level.toFixed(1)} m` : waterTag(level ?? Math.round((hover.h + (dash ? DASH_POOL_DEPTH : 1)) * 10) / 10, hover.h)}</div>}
        {cursor && B && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1 1" preserveAspectRatio="none">
            {brush === 'water' ? <circle cx={cursor.u} cy={cursor.v} r={radius / B.meta.sizeX} fill="#4aa0d0" fillOpacity={0.35} stroke="#7cc4ff" strokeOpacity={0.95} strokeWidth={0.003} data-testid="water-preview" />   /* M260 s3: where the water goes */
              : <circle cx={cursor.u} cy={cursor.v} r={radius / B.meta.sizeX} fill="none" stroke="white" strokeOpacity={0.9} strokeWidth={0.002} />}
            <circle cx={cursor.u} cy={cursor.v} r={0.0025} fill="white" />
          </svg>
        )}
        {tileOv && B && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`${B.ox - B.meta.sizeX / 2} ${B.oz - B.meta.sizeZ / 2} ${B.meta.sizeX} ${B.meta.sizeZ}`} preserveAspectRatio="none" data-testid="ov-tile" data-routed={routedRoads ? routedRoads.length : 0}>
            {(tileOv.outlines ?? []).map((o, k) => <polygon key={`b${k}`} points={o.pts.map(q => `${q[0]},${q[1]}`).join(' ')} fill={lineColor(o.kind)} fillOpacity={0.12} stroke={lineColor(o.kind)} strokeOpacity={0.95} strokeWidth={1.5} vectorEffect="non-scaling-stroke" data-outline={o.place} data-kind={o.kind} />)}
            {tileOv.roads.map((r, k) => <polyline key={k} points={r.pts.map(q => `${q[0]},${q[1]}`).join(' ')} fill="none" stroke={lineColor(r.kind)} strokeOpacity={0.9} strokeWidth={r.kind === 'bridge' ? 4 : 2} vectorEffect="non-scaling-stroke" strokeDasharray={r.kind === 'ferry' ? '6 4' : undefined} data-road={r.kind} data-path={r.id} />)}
            {tileOv.pois.map((p, k) => { const m = B.meta.sizeX / 760; return (
              <g key={k} data-poi={p.kind} data-name={p.name} data-x={p.x} data-z={p.z}>
                <circle cx={p.x} cy={p.z} r={5 * m} fill={POI_COLOR[p.kind]} stroke="black" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                <text x={p.x + 8 * m} y={p.z + 4 * m} fontSize={12 * m} fill="white" stroke="black" strokeWidth={3 * m} paintOrder="stroke" fontFamily="ui-monospace, monospace">{p.name}</text>
              </g>) })}
          </svg>
        )}
        {B && map === 'ather2' && brush === 'districts' && <DistrictMarkers box={{ x0: B.ox - B.meta.sizeX / 2, z0: B.oz - B.meta.sizeZ / 2, sx: B.meta.sizeX, sz: B.meta.sizeZ }} cities={distCities} sel={selDist} active onSeed={onDistSeed} onChamp={onDistChamp} onSelect={setSelDist} />}   {/* M445 s3 */}
        {B && !solo && !nyx && (brush === 'settle' || showOv) && <SettlementMarkers box={{ x0: B.ox - B.meta.sizeX / 2, z0: B.oz - B.meta.sizeZ / 2, sx: B.meta.sizeX, sz: B.meta.sizeZ }} list={settleList} base={baseNet} sel={selSettle} active={brush === 'settle'} islands={islands}
          onAdd={(x, z) => { if (!baseNet || namesForNextAdd(baseNet, settleList) === 0) return; const r = addSettlementEdit(settlesRef.current, baseNet, x, z); setSettles(r.edits); setSelSettle(r.id) }}
          onMove={(id, x, z) => setSettles(moveSettlementEdit(settlesRef.current, id, x, z))} onSelect={setSelSettle} />}
        {B && (brush === 'zone' || zoneBox) && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`${B.ox - B.meta.sizeX / 2} ${B.oz - B.meta.sizeZ / 2} ${B.meta.sizeX} ${B.meta.sizeZ}`} preserveAspectRatio="none" data-testid="zone-tile">
            {zones.map(z => <rect key={z.id} x={z.x0} y={z.z0} width={z.x1 - z.x0} height={z.z1 - z.z0} fill={z.id === selZone ? 'rgba(232,121,249,0.25)' : 'rgba(232,121,249,0.10)'} stroke="#e879f9" strokeWidth={z.id === selZone ? 2 : 1} vectorEffect="non-scaling-stroke" data-zone={z.id} />)}
            {zones.flatMap(z => (z.build ?? []).map(p => { const f = FURNITURE[p.item]; return f ? <polygon key={`${z.id}/${p.id}`} points={quad(z.x0 + p.x, z.z0 + p.z, f.w, f.d, p.q).map(([x, y]) => `${x},${y}`).join(' ')} fill={f.panel ? '#a8794e' : f.slab ? '#d8c39a' : '#7fa6c4'} data-zone-part={p.id} /> : null }))}
            {zoneBox && <rect x={zoneBox.x0} y={zoneBox.z0} width={zoneBox.x1 - zoneBox.x0} height={zoneBox.z1 - zoneBox.z0} fill="rgba(255,255,255,0.12)" stroke="white" strokeDasharray="4 3" strokeWidth={1.5} vectorEffect="non-scaling-stroke" data-testid="zone-drag" />}
          </svg>
        )}
        {dash && B && <CourseOverlay box={{ x0: B.ox - B.meta.sizeX / 2, z0: B.oz - B.meta.sizeZ / 2, sx: B.meta.sizeX, sz: B.meta.sizeZ }} course={dashCourse.course} shape={dashShape} />}
        {ready && brush === 'paint' && canPaint && <div className="absolute left-2 bottom-2 max-w-[60%] bg-black/75 px-2 py-1 rounded" data-testid="paint-count-map"><PaintCount n={gpCount()} refused={gpRefused} /></div>}
        <div className="absolute right-2 bottom-2 text-[10px] font-mono text-white/50 bg-black/50 px-1.5 rounded">{MAP_NAME[map]} · +x → · +z ↓ · {dash ? `${DASH_SIZE} m` : green ? `${GREEN_SIZE} m` : '1 km'}</div>
      </div>
      </div>
      </div>

      <div className="w-64 shrink-0 flex flex-col gap-3 overflow-y-auto pr-1 text-sm" data-testid="builder-props">
        <div className="flex items-center gap-2 text-[11px]">
          <a href="/shimmer/dev" className="font-display text-sm text-gold hover:text-gold/70" title="All editors and dev pages (ctrl+k searches)">Shimmer Dev</a>
          <span className="text-white/20">/</span><span className="text-white/55">Creative mode</span>
          <a href="/shimmer" className="ml-auto text-violet-400 hover:text-violet-300">Play Game</a>
        </div>
        <div>
          <div className={label}>Map</div>
          <div className="flex flex-wrap gap-1">
            {/* M396 s2: one Wilds = v2 ('ather2'); the old v1 map is not listed (?map=wilds opens it for one cycle) */}
            {(['ather2', 'glade', 'nyx', 'dash', 'green'] as const).map(m => <button key={m} className={`${btn} ${map === m ? on : off}`} onClick={() => (map !== m ? onMap(m) : undefined)} data-testid={`map-${m}`}>{MAP_NAME[m]}</button>)}
          </div>
        </div>
        <div>
          <div className={label}>View</div>
          <div className="flex flex-wrap gap-1">
            {(['2d', 'fly'] as const).map(v => <button key={v} className={`${btn} ${view === v ? on : off}`} onClick={() => setView(v)} data-testid={`view-${v}`} title={v === '2d' ? 'the whole tile from above' : 'fly over the ground in 3D'}>{v === '2d' ? 'Map (top-down)' : 'Fly (3D)'}</button>)}
            <button className={`${btn} ${showOv ? on : off}`} onClick={() => setShowOv(v => !v)} data-testid="overlay-toggle" title="POIs + roads, where the game puts them (read-only) (key O)">POIs + roads (O)</button>
            <button className={`${btn} ${showDp ? on : off}`} onClick={() => setShowDp(v => !v)} data-testid="borders-toggle" title={BORDERS_LABEL.toggleTip}>{BORDERS_LABEL.toggle}</button>
            {!solo && !nyx && <button className={`${btn} ${showMarks ? on : off}`} onClick={() => setShowMarks(v => !v)} data-testid="marks-toggle" title="every settlement's footprint ring, its name and its gate; the tag at the top says which one the brush is in (read-only, builder only) (key M)">Settlements (M)</button>}
            {view === 'fly' && canPlace && <button className={`${btn} ${placing ? on : off}`} onClick={() => setBrush(b => (b === 'place' ? 'raise' : 'place'))} data-testid="place-toggle" title="place props on the ground (key P)">{glade ? 'Place (P)' : 'Scenery (P)'}</button>}
            {view === 'fly' && <button className={`${btn} ${off}`} onClick={() => setFull(true)} data-testid="fly-full" title="the 3D view fills the window (key F, Esc leaves)">Fullscreen (F)</button>}
            {view === 'fly' && <button className={`${btn} ${lockLook ? on : off}`} onClick={() => setLockLook(v => !v)} data-testid="fly-lock" title="on: click the view to lock the mouse (look + crosshair brush, Esc frees it). off: left-drag sculpts at the pointer, right-drag looks">Mouse-look {lockLook ? 'on' : 'off'}</button>}
          </div>
          <details className="mt-1" data-testid="key-hints"><summary className="text-[11px] text-white/45 cursor-pointer select-none">Keys</summary><div className="text-[11px] font-mono text-white/45 mt-1">{keyHint}</div></details>
        </div>
        {green ? <div className="text-xs text-white/55" data-testid="green-map-note"><div className="text-[10px] uppercase tracking-[0.18em] text-white/40 mb-1">Map</div>Home Green: the square round the gate every keeper lands on, {GREEN_SIZE} m. Scenery (Fly, then P) and the Paint brush: Publish = every keeper's Green. Nothing can stand on the gate, the Chordstone, a lamp or a landing spot.</div>
        : dash ? <div className="text-xs text-white/55" data-testid="dash-map-note"><div className="text-[10px] uppercase tracking-[0.18em] text-white/40 mb-1">Map</div>Dash course: the tent floor, {DASH_SIZE} m square. Sculpt it with any brush, mark the course with the Spray can, test it with Play, Publish = the race.</div>
        : glade ? <div className="text-xs text-white/55"><div className="text-[10px] uppercase tracking-[0.18em] text-white/40 mb-1">Map</div>Moonwell Glade: Greg's garden, the three friends' gardens, the Green and the paths. Off the islands is void (you sculpt the land the Glade has).</div> : <div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-white/40 mb-1">Tile</div>
          <div className="flex gap-1 items-center">
            <select value={tile} onChange={e => setTile(e.target.value)} className="bg-black/40 border border-white/15 rounded px-2 py-1 font-mono text-xs flex-1">
              {tiles.map(t => <option key={t.name} value={t.name}>{t.name} ({t.tx},{t.ty}) {Math.round(t.land * 100)}% land{dirty.some(d => tileOfKey(d) === t.name) ? ' •' : ''}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-1 mt-1 w-28">
            <span /><button className={`${btn} ${off}`} onClick={() => step(0, -1)}>↑</button><span />
            <button className={`${btn} ${off}`} onClick={() => step(-1, 0)}>←</button><span /><button className={`${btn} ${off}`} onClick={() => step(1, 0)}>→</button>
            <span /><button className={`${btn} ${off}`} onClick={() => step(0, 1)}>↓</button><span />
          </div>
        </div>}

        <div>
          <div className={label}>Brush: {TOOL_KEY[brush]}</div>
          {(solo || nyx) && <div className="text-[11px] text-white/40 mt-1" data-testid="void-note">Void brush: {glade ? 'the Glade' : dash ? 'the Dash floor' : 'the Nyx continent'} has no cloud voids; it works on the Wilds.</div>}
          {brush === 'spray' && dash && <SprayPanel api={dashCourse} shape={dashShape} btn={btn} on={on} off={off} />}
          {brush === 'void' && !solo && !nyx && <div className="flex flex-col gap-1 mt-2" data-testid="void-panel">
            <div className="flex gap-1">
              <button className={`${btn} ${voidMode === -1 ? on : off}`} onClick={() => setVoidMode(-1)} data-testid="void-erase">Erase</button>
              <button className={`${btn} ${voidMode === 1 ? on : off}`} onClick={() => setVoidMode(1)} data-testid="void-paint">Paint</button>
              <span className="text-[11px] text-white/35 self-center">V toggles</span>
            </div>
            <div className="text-[11px] text-white/45">{voidMode === -1 ? 'erase: the crust holds there, Settle ground you can walk (a cooled neck). Green = erased.' : 'paint: the crust is gone, a void like the generated ones (never on a path, a settlement or the Glade). Red = painted.'} The ground updates when you let go. Publish refuses if a zone would be cut off from Moonwell.</div>
          </div>}
          {(brush === 'build' || brush === 'place') && <div className="flex flex-col gap-1 mt-2" data-testid="build-panel">{/* M447 s1: the Build tool (plain owner-only labels, for @lark) */}
            <div className="flex gap-1">
              <button className={`${btn} ${brush === 'build' ? on : off}`} onClick={() => setBrush('build')} data-testid="build-tab-roads">Roads</button>
              <button className={`${btn} ${brush === 'place' ? on : off} disabled:opacity-35`} disabled={!canPlace} onClick={() => { setView('fly'); setBrush('place') }} data-testid="build-tab-hotbar" title={canPlace ? 'the hotbar: 1-9 picks a slot, E fills it, right-click places' : 'no scenery on this map yet'}>Hotbar</button>
            </div>
            {brush === 'build' ? (green ? <div className="text-[11px] text-white/45">Roads: the Green is scenery only. Use the Hotbar.</div> : <>
              <div className="text-[11px] text-white/55">Road width</div>
              <div className="flex flex-wrap gap-1" data-testid="road-widths">{ROAD_WIDTHS.map(w => <button key={w} className={`${btn} ${roadW === w ? on : off}`} onClick={() => setRoadW(w)} data-testid={`road-w-${w}`}>{w} m</button>)}</div>
              <div className="text-[11px] text-white/55">Steepest climb</div>
              <div className="flex flex-wrap gap-1" data-testid="road-grades">{ROAD_GRADES.map(g => <button key={g} className={`${btn} ${roadGrade === g ? on : off}`} onClick={() => setRoadGrade(g)} data-testid={`road-g-${Math.round(g * 100)}`}>{Math.round(g * 100)}%</button>)}</div>
              {canPaint && <label className="flex items-center gap-2 text-[11px] text-white/55"><input type="checkbox" checked={roadPaint} onChange={e => setRoadPaint(e.target.checked)} data-testid="road-paint" /> Paint the path on it</label>}
              <label className="flex items-center gap-2 text-[11px] text-white/55"><input type="checkbox" checked={roadRelevel} onChange={e => setRoadRelevel(e.target.checked)} data-testid="road-relevel" /> Re-level a painted road (click it)</label>
              {roadRelevel && <div className="text-[11px] text-white/45" data-testid="road-relevel-help">Click a painted road. It is levelled again along its own line, up to {RELEVEL_REACH} m each way from the click, as one smooth climb. Ctrl+Z undoes it. Draft only until you Publish.</div>}
              <div className="text-[11px] text-white/45">Drag along where the road goes. When you let go the ground levels under it: flat across, with soft banks either side, climbing no steeper than the setting. Where the hill is steeper, the road follows the hill so both ends meet the ground. Ctrl+Z undoes a whole road. Draft only until you Publish.</div>
            </>) : !canPlace ? <div className="text-[11px] text-white/45">No scenery on this map yet.</div>
            : <div className="text-[11px] text-white/45">Hotbar: 1-9 picks a slot, E opens the pieces (click one to fill the slot), right-click places, left picks up, wheel size, R turn, G snap. Ctrl+Z undoes. Slots stay on this device.</div>}
          </div>}
          {brush === 'paint' && canPaint && <div className="flex flex-col gap-1 mt-2" data-testid="paint-panel">
            <div className="flex gap-1">
              {(['terrain', 'path'] as const).map(m => <button key={m} className={`${btn} ${gpMode === m ? on : off}`} onClick={() => setGpMode(m)} data-testid={`paint-mode-${m}`}>{m === 'terrain' ? 'Terrain' : 'Paths'}</button>)}
            </div>
            {gpMode === 'terrain' ? <div className="flex flex-wrap gap-1" data-testid="paint-types">
              {[...GP_TERRAIN, 'erase' as const].map(t => <button key={t} className={`${btn} ${gpType === t ? on : off}`} onClick={() => setGpType(t)} data-testid={`paint-${t}`}>{t !== 'erase' && <span className="inline-block w-2 h-2 rounded-sm mr-1 align-middle" style={{ background: `rgb(${GP_RGB[t]})` }} />}{t === 'erase' ? 'Eraser' : GP_LABEL[t]}</button>)}
            </div> : <div className="flex flex-wrap gap-1" data-testid="paint-paths">
              {(['path', 'erase'] as const).map(t => <button key={t} className={`${btn} ${gpPath === t ? on : off}`} onClick={() => setGpPath(t)} data-testid={`paint-path-${t}`}>{t === 'path' && <span className="inline-block w-2 h-2 rounded-sm mr-1 align-middle" style={{ background: `rgb(${GP_PATH_RGB})` }} />}{t === 'path' ? 'Path' : 'Eraser'}</button>)}
            </div>}
            <PaintCount n={gpCount()} refused={gpRefused} />
            <label className="flex items-center gap-2 text-[11px] text-white/55">Spray <input type="range" min={0.1} max={1} step={0.05} value={gpDensity} onChange={e => setGpDensity(+e.target.value)} data-testid="paint-density" /> {Math.round(gpDensity * 100)}%</label>
            <div className="text-[11px] text-white/45">{gpMode === 'terrain' ? 'Terrain paints which ground a spot wears; paths stay as they are.' : 'Paths paints the path layer; the ground under it stays as it is.'} Eraser = back to the map's own ground. Shows in the game with the comic ground on, after Publish.</div>
          </div>}
          {brush === 'nodes' && !solo && !nyx && <div className="flex flex-col gap-1 mt-2" data-testid="nodes-panel">
            <div className="flex flex-wrap gap-1">
              {(['none', 'forest', 'crystal', 'erase'] as const).map(t => <button key={t} className={`${btn} ${nzType === t ? on : off}`} onClick={() => setNzType(t)} data-testid={`nodes-${t}`}>{t === 'none' ? 'No nodes' : t === 'forest' ? 'Dense forest' : t === 'crystal' ? 'Crystal bed' : 'Default'}</button>)}
            </div>
            {/* M223: a spawn zone per node kind (the type is the node's kind id): the metal seams, then the M185 gems */}
            <div className="flex flex-wrap gap-1" data-testid="nodes-kinds">
              {NODE_KIND_ZONES.map(t => <button key={t} className={`${btn} ${nzType === t ? on : off}`} onClick={() => setNzType(t)} data-testid={`nodes-${t}`}><span className="inline-block w-2 h-2 rounded-sm mr-1 align-middle" style={{ background: `rgb(${KIND_ZONE[t].rgb})` }} />{KIND_ZONE[t].label}</button>)}
            </div>
            {nzType !== 'none' && nzType !== 'erase' && <div className="flex gap-1 items-center">
              <span className="text-[10px] uppercase tracking-[0.18em] text-white/40">Thickness</span>
              {NZ_STEPS.map(d => <button key={d} className={`${btn} ${nzStep === d ? on : off}`} onClick={() => setNzStep(d)} data-testid={`nodes-d${d}`}>{d}</button>)}
            </div>}
            <div className="text-[11px] text-white/45">{nzType === 'none' ? 'no trees, crystals or stones stand here (paths, clearings). Grey.' : nzType === 'forest' ? `adds ${FOREST_PER_CELL[nzStep - 1]} trees per ${NZ_CELL} m square, of the zone's own kinds. Green.` : nzType === 'crystal' ? `adds ${CRYSTAL_PER_CELL[nzStep - 1]} crystal nodes per ${NZ_CELL} m square, of the zone's own kinds. Violet.` : isKindZone(nzType) ? `adds ${KIND_PER_CELL[nzStep - 1]} ${KIND_ZONE[nzType].node} nodes per ${NZ_CELL} m square, only that kind. ${KIND_ZONE[nzType].col}.` : "back to the map's own rule."} Players see it after Publish.</div>
          </div>}
          {brush === 'districts' && map === 'ather2' && <DistrictsPanel cities={distCities} edits={dists} sel={selDist} btn={btn} on={on} off={off} onSelect={setSelDist}
            onGo={(x, z) => { const w = gridRef.current, t = w?.at(Math.floor((x + TILE_M / 2) / TILE_M), Math.floor((z + TILE_M / 2) / TILE_M)); if (t && t.name !== tile) setTile(t.name) }}
            onReset={(city, key) => setDists(resetDistrict(distsRef.current, city, key))} />}   {/* M445 s3 */}
          {brush === 'settle' && !solo && !nyx && <SettlementsPanel list={settleList} base={baseNet} sel={selSettle} islands={islands} removed={removedIds(settles)} btn={btn} on={on} off={off}
            onSelect={setSelSettle} onGo={q => { const w = gridRef.current, t = w?.at(Math.floor((q.x + TILE_M / 2) / TILE_M), Math.floor((q.z + TILE_M / 2) / TILE_M)); if (t && t.name !== tile) setTile(t.name) }}
            onPatch={(id, p, clear) => { let e = patchEdit(settlesRef.current, id, p); if (clear?.length) e = patchEdit(e, id, Object.fromEntries(clear.map(k => [k, undefined]))); setSettles(e) }}
            onRemove={id => { setSettles(removeSettlementEdit(settlesRef.current, id)); setSelSettle(null) }}
            onRestore={id => setSettles(patchEdit(settlesRef.current, id, { removed: undefined }))} />}
          {brush === 'flatten' && <div className="text-[11px] text-white/45 mt-1">levels to the height under your first click</div>}
          {brush === 'borders' && <BordersPanel cities={dpCities} code={dpCode} setCode={setDpCode} cells={edits.current[DPAINT_KEY] as DistrictPaint | undefined} zones={zones.length} onOldZones={() => setBrush('zone')} btn={btn} on={on} off={off} />}
          {brush === 'zone' && <div className="text-[11px] text-white/45 mt-1" data-testid="zone-hint">drag a building zone: the ground inside levels to the height under your first click, the edge blends over {ZONE_BLEND_M} m. Click a zone to tag or delete it. Delete puts the ground back (undo does not reach past a zone). {zones.length} zone{zones.length === 1 ? '' : 's'} on this map.</div>}
          {dash && brush === 'water' && <div className="text-[11px] text-sky-200/80 mt-1" data-testid="water-hint">{DASH_WATER_HINT}</div>}
          {!dash && brush === 'water' && <div className="text-[11px] text-sky-200/80 mt-1" data-testid="water-hint">{WATER_HINT}</div>}
          {brush === 'dry' && <div className="text-[11px] text-white/45 mt-1">removes painted water and waterfall lines under the brush</div>}
          {brush === 'falls' && <div className="text-[11px] text-white/45 mt-1">drag along a cliff edge: water springs out of it and falls to the lower side, onto painted water if there is some</div>}
          {brush === 'falls' && <label className="flex flex-col gap-1 mt-2"><span className="text-[10px] uppercase tracking-[0.18em] text-white/40">Fall width <span className="tabular-nums text-white/80 normal-case tracking-normal">{fallW.toFixed(1)}</span></span><input type="range" min={0.4} max={6} step={0.1} value={fallW} onChange={e => setFallW(+e.target.value)} /></label>}
        </div>

        {(brush === 'water' || picking) && <div data-testid="water-level">
          <div className="text-[10px] uppercase tracking-[0.18em] text-white/40 mb-1">Water level</div>
          <div className="flex gap-1 items-center">
            <input type="text" inputMode="decimal" value={levelTxt ?? (level === null ? '' : String(level))} placeholder="first click + 1 m" onBlur={() => setLevelTxt(null)}
              onChange={e => { const v = e.target.value.replace(',', '.').trim(); setLevelTxt(e.target.value); if (v === '') setLevel(null); else if (/^-?\d*\.?\d+$|^-?\d+\.$/.test(v)) setLevel(+v) }}
              className="bg-black/40 border border-white/15 rounded px-2 py-1 font-mono text-xs w-32 tabular-nums" />
            <span className="text-xs text-white/40">m</span>
            <button className={`${btn} ${picking ? on : off}`} onClick={() => setPicking(v => !v)}>{picking ? 'click the map…' : 'Pick'}</button>
            {level !== null && <button className={`${btn} ${off}`} onClick={() => { setLevel(null); setLevelTxt(null) }} data-testid="water-level-reset">New pool</button>}
          </div>
        </div>}

        <label className="flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-[0.18em] text-white/40">Radius <span className="tabular-nums text-white/80 normal-case tracking-normal">{radius} m</span> <span className="normal-case tracking-normal text-white/30">[ ]</span></span>
          <input type="range" min={4} max={80} step={1} value={radius} onChange={e => setRadius(+e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-[0.18em] text-white/40">Strength <span className="tabular-nums text-white/80 normal-case tracking-normal">{strength.toFixed(2)} m/tick</span> <span className="normal-case tracking-normal text-white/30">- =</span></span>
          <input type="range" min={STRENGTH_MIN} max={STRENGTH_MAX} step={0.01} value={strength} onChange={e => setStrength(+e.target.value)} />
        </label>

        <div className="flex flex-wrap gap-1">
          <button className={`${btn} ${off}`} onClick={undo} disabled={!hist.current.canUndo}>Undo</button>
          <button className={`${btn} ${off}`} onClick={redo} disabled={!hist.current.canRedo}>Redo</button>
          <button className={`${btn} ${off}`} onClick={resetTile} disabled={!nEdits && !nWater && !nFalls}>Reset tile</button>
          <button className={`${btn} ${showEdits ? on : off}`} onClick={() => setShowEdits(v => !v)}>Tint edits</button>
        </div>
        {/* M563 s2: Save + Publish + History stick to the panel's foot, so they sit above the fold at 1280x800 */}
        <div className="sticky bottom-0 z-10 bg-[#0a0a1a] border-t border-white/10 pt-2 pb-1 flex flex-col gap-2" data-testid="publish-strip">
        <button onClick={() => save()} disabled={!dirty.length}
          className={`px-3 py-2 rounded font-mono text-xs uppercase tracking-[0.15em] border ${dirty.length ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-white/5 border-white/10 text-white/30'}`}>
          {dirty.length ? `Save draft: ${new Set(dirty.map(tileOfKey)).size} tile${new Set(dirty.map(tileOfKey)).size > 1 ? 's' : ''} (ctrl+s)` : 'Draft saved'}
        </button>
        <div className="text-[11px] font-mono text-white/45 tabular-nums" data-testid="saved-ago">
          {savedAgo(savedAt, Date.now())} · autosave every {AUTOSAVE_MS / 1000} s · {dirty.length || snapB?.state !== 'matches live' ? 'unpublished changes' : 'matches live'}
        </div>
        {(() => { const b = staleDraftBadge(savedAt, Date.now(), !!dirty.length || snapB?.state !== 'matches live'); return b && <div className="rounded border border-red-400/70 bg-red-500/20 px-2 py-1 text-xs font-mono text-red-100" data-testid="stale-draft">{b}</div> })()}

        <div className="border-t border-white/10 pt-2 flex flex-col gap-2">
          <div className="text-[10px] uppercase tracking-[0.18em] text-white/40">Publish</div>
          <input value={note} onChange={e => setNote(e.target.value)} maxLength={120} placeholder="what changed (optional)"
            className="bg-black/40 border border-white/15 rounded px-2 py-1 font-mono text-xs" />
          <button onClick={() => publish()} disabled={busy || (!dirty.length && snapB?.state === 'matches live')}
            className={`px-3 py-2 rounded font-mono text-xs uppercase tracking-[0.15em] border ${!busy && (dirty.length || snapB?.state !== 'matches live') ? 'bg-sky-500/20 border-sky-400 text-sky-200' : 'bg-white/5 border-white/10 text-white/30'}`}>
            Publish to players
          </button>
          <div className="text-[10px] uppercase tracking-[0.18em] text-white/40 pt-1">History</div>
          <div className="max-h-28 overflow-y-auto space-y-1.5" data-testid="history">
            {!snapB?.index.versions.length && <div className="text-xs text-white/35">nothing published yet</div>}
            {histView.rows.map(v => (
              <div key={v.v} className="text-xs font-mono" data-testid={`history-v${v.v}`}>
                <div className="flex items-center gap-2">
                  <span className={`tabular-nums ${v.v === snapB?.index.live ? 'text-emerald-300' : 'text-white/60'}`}>v{v.v}</span>
                  <span className="flex-1 text-white/35 tabular-nums text-[10px]">{new Date(v.at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  {v.v === snapB?.index.live ? <span className="text-emerald-300/80 text-[10px] uppercase">live</span>
                    : confirmV !== v.v && <button className={`${btn} ${off} !px-1.5 !py-0.5`} disabled={busy} onClick={() => setConfirmV(v.v)} data-testid={`rollback-v${v.v}`}>Roll back</button>}
                </div>
                <div className="truncate text-white/70" title={`${v.note} · ${v.size.verts} vertices, ${v.size.water} water cells`}>{v.note}</div>
                {confirmV === v.v && <div className="flex items-center gap-1 mt-1 rounded border border-amber-400/40 bg-amber-500/10 px-1.5 py-1" data-testid="rollback-ask">
                  <span className="flex-1 text-[11px] text-amber-100">Put v{v.v} live again?</span>
                  <button className={`${btn} ${on} !px-1.5 !py-0.5`} disabled={busy} onClick={() => { setConfirmV(null); rollback(v.v) }} data-testid="rollback-confirm">Roll back</button>
                  <button className={`${btn} ${off} !px-1.5 !py-0.5`} onClick={() => setConfirmV(null)} data-testid="rollback-cancel">Cancel</button>
                </div>}
              </div>
            ))}
            {(histView.hidden > 0 || histAll) && <button className={`${btn} ${off} w-full`} onClick={() => setHistAll(a => !a)} data-testid="history-all">{histAll ? `Show the last ${HISTORY_SHORT}` : `Show all (${published.length})`}</button>}
            {!!snapB?.index.versions.filter(v => isCheck(v.note)).length && <div className="text-[10px] text-white/30">+ {snapB.index.versions.filter(v => isCheck(v.note)).length} check runs hidden</div>}
          </div>
        </div>
        </div>

        <div className="text-xs font-mono text-white/55 space-y-0.5 tabular-nums">
          <div>{nEdits} edited vertices, {nWater} water cells, {nFalls} waterfall lines on {tile}</div>
          {hover && Number.isFinite(hover.h) && <div>({hover.x}, {hover.z}) · ground {hover.h.toFixed(1)} m{B && hover.h < B.meta.waterY ? ' · under the sea' : ''}</div>}
          {here && <div className="text-amber-200/80" data-testid="settle-here-panel">{here}</div>}
          <div className="text-white/35 pt-1">Hold to paint. Brushes cross onto the neighbouring tiles so seams meet. You are editing the DRAFT: players see nothing until Publish (live on the next {LOAD_NAME[map]} load, no build).</div>
        </div>
        {/* M83: the whole map, the open tile lit, click to open (Alex 11-23) */}
        {(solo ? ready : tiles.length > 0) && <BuilderOverview tiles={ovTiles} tile={tile} onPick={n => n !== tile && setTile(n)} source={ovSource}
          edits={n => edits.current[n]} waterY={glade ? GLADE_WATER_Y : dash ? DASH_WATER_Y : green ? GREEN_WATER_Y : nyx ? NYX_WATER_Y : 0} rev={rev + rawN} tint={showEdits} sand={dash}
          overlay={showOv || marksOv ? { data: withMarks(showOv ? ovAll : null, marksOv)!, c0: glade ? GLADE_TILE_CENTER : dash ? DASH_TILE_CENTER : green ? GREEN_TILE_CENTER : { x: 0, z: 0 }, tileM: glade ? GLADE_SIZE : dash ? DASH_SIZE : green ? GREEN_SIZE : nyx ? NYX_TILE_M : TILE_M } : undefined}
          bands={bandG ?? undefined} px={solo ? 128 : 32} maxW={bandG ? 520 : 248} note={!solo && !nyx && rawN < tiles.length ? `loading tiles ${rawN}/${tiles.length}…` : undefined} />}
        {dash && ready && <DashPlayPanel course={dashCourse.course} shape={dashShape} ground={heightAt} rev={rev} props={propList}
          pools={{ ground: edits.current[DASH_LAYER_TILE] ?? null, water: (edits.current[wkey(DASH_LAYER_TILE)] as WaterMap | undefined) ?? null }} />}
      </div>
      {selZone && zones.some(z => z.id === selZone) && <ZonePopup zone={zones.find(z => z.id === selZone)!} map={map} net={zoneNet} onNeedNet={() => { if (!zoneNet) loadNetwork().then(n => setZoneNet(n)).catch(() => { /* the Glade's folk still listed */ }) }}
        onTag={t => tagZone(selZone, t)} onDelete={() => deleteZone(selZone)} onClose={() => setSelZone(null)} onBuild={() => { setBuildZone(selZone); setSelZone(null) }} />}
      {buildZone && zones.some(z => z.id === buildZone) && <ZoneBuilder zone={zones.find(z => z.id === buildZone)!} onChange={buildOnZone} onClose={() => setBuildZone(null)} />}
    </div>
  )
}

// ── M114: the tag popup. Opens when a zone is made (and on a click on one): Home / Shop / Supplier / Other; the first three pick
// from a list of what already exists (zone-choices.ts). Other = a building that stays locked and empty inside. ──
function ZonePopup({ zone, map, net, onNeedNet, onTag, onDelete, onClose, onBuild }: { zone: Zone; map: BuilderMap; net: Network | null; onNeedNet: () => void; onTag: (t: ZoneTag | null) => void; onDelete: () => void; onClose: () => void; onBuild: () => void }) {
  const kind = zone.tag?.kind ?? null
  useEffect(() => { if (kind === 'home' && map !== 'glade') onNeedNet() }, [kind, map])   // eslint-disable-line react-hooks/exhaustive-deps
  const list: Choice[] = useMemo(() => kind ? choicesFor(kind, map, net) : [], [kind, map, net])
  const front = zone.tag?.front, keep = front ? { front } : {}   // M114 s3: the picked front edge survives a kind / entry change
  const pickKind = (k: ZoneKind) => onTag({ kind: k, ...keep })
  const pick = (ref: string) => { if (!kind) return; const c = list.find(x => x.ref === ref); onTag(c ? { kind, ref: c.ref, name: c.name, ...keep } : { kind, ...keep }) }
  const pickFront = (f: ZoneFront) => { if (zone.tag) onTag({ ...zone.tag, front: f === 's' ? undefined : f }) }
  const btn = 'px-2.5 py-1 rounded text-xs font-mono border transition-colors'
  const on = 'bg-fuchsia-500/25 border-fuchsia-400 text-fuchsia-100', off = 'bg-white/5 border-white/15 text-white/70 hover:text-white'
  const ASK: Record<Exclude<ZoneKind, 'other' | 'venue'>, string> = { home: 'Who lives here', shop: 'Which shop', supplier: 'Which supplier' }
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40" onPointerDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="w-[340px] rounded-lg bg-zinc-900 border border-fuchsia-400/40 p-4 flex flex-col gap-3 text-white/85 shadow-xl" data-testid="zone-popup" data-zone={zone.id}>
        <div className="text-[10px] uppercase tracking-[0.18em] text-white/45">Building zone · {Math.round(zone.x1 - zone.x0)} × {Math.round(zone.z1 - zone.z0)} m · ground {zone.h.toFixed(1)} m</div>
        <div className="text-sm">What is this building?</div>
        <div className="grid grid-cols-2 gap-1.5">
          {ZONE_KINDS.map(k => <button key={k} className={`${btn} ${kind === k ? on : off}`} onClick={() => pickKind(k)} data-testid={`zone-kind-${k}`}>{k === 'other' ? 'Other (locked, empty)' : KIND_LABEL[k]}</button>)}
        </div>
        {kind && kind !== 'other' && kind !== 'venue' && <label className="flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-[0.18em] text-white/45">{ASK[kind]}</span>
          <select value={zone.tag?.ref ?? ''} onChange={e => pick(e.target.value)} data-testid="zone-choice" className="bg-black/40 border border-white/15 rounded px-2 py-1 font-mono text-xs">
            <option value="">{list.length ? 'pick one…' : 'loading…'}</option>
            {list.map(c => <option key={c.ref} value={c.ref}>{c.name}</option>)}
          </select>
        </label>}
        {kind === 'venue' && <div className="text-[11px] text-white/50">A stage or gathering place: no door, just its front edge.</div>}
        {kind === 'other' && <div className="text-[11px] text-white/50">Its door stays locked and there is nothing inside.</div>}
        {kind && <div className="flex items-center gap-1.5" data-testid="zone-front">
          <span className="text-[10px] uppercase tracking-[0.18em] text-white/45 mr-1">Front edge</span>
          {ZONE_FRONTS.map(f => <button key={f} className={`${btn} ${(front ?? 's') === f ? on : off}`} onClick={() => pickFront(f)} data-testid={`zone-front-${f}`}>{FRONT_LABEL[f]}</button>)}
        </div>}
        <div className="text-[11px] font-mono text-white/45" data-testid="zone-label">{zoneLabel(zone)}</div>
        <div className="flex gap-1.5 justify-between pt-1">
          <button className={`${btn} bg-red-500/15 border-red-400/60 text-red-200`} onClick={onDelete} data-testid="zone-delete">Delete zone</button>
          <button className={`${btn} ${on}`} onClick={onBuild} data-testid="zone-build-open">Build{zone.build?.length ? ` (${zone.build.length})` : ''}</button>
          <button className={`${btn} ${off}`} onClick={onClose} data-testid="zone-done">Done</button>
        </div>
      </div>
    </div>
  )
}
