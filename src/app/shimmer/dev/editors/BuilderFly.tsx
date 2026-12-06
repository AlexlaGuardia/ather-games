'use client'

// ── BETA M83 p1 s1b: THE WORLD BUILDER's 3D VIEW (Alex 11-22: "fly around and build for hours.. zoom in and out without any nodes") ──
// The terrain editor's FLY toggle. It draws the SAME ground the 2D view sculpts (the parsed tile + its 8 neighbours, bare, plus the
// draft's edits) as plain coloured terrain: NO trees, crystals, foraging, towns or props (nodes populate later on the finished map).
// The brush is the editor's own (onBegin / onMove / onEnd take WORLD coords from a raycast), so undo, autosave and Publish are shared.
// Camera = fly-cam.ts (pure): WASD + Space/C, Shift fast, right-drag look, wheel dolly, T top-down. Desktop only (Alex 08: the 3D
// editor stays desktop-only).
// ── M83 (Alex 11-23, "lock the camera to the cursor"): MOUSE-LOOK, the worktable creative mode's grammar (worktable/creative.tsx).
// With `lockLook` on, a left click on the view LOCKS the pointer and does nothing else; while locked the mouse turns the camera,
// a crosshair sits in the middle, the brush target is the terrain under it (a ray from the screen centre), and LEFT held = sculpt
// with the current brush. Esc (the browser's own exit) frees the pointer. With `lockLook` off the old grammar is untouched:
// left-drag sculpts where the pointer is, right-drag looks.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { stepCam, lookCam, zoomCam, toggleTop, camOver, NO_KEYS, type Cam, type Keys } from './fly-cam'
import { ramp } from './terrain-ramp'
import { BAND_GROUND_MIX } from '../../open/ather/bands'   // M395 s0
import { slopeShade, groundLines } from './fly-ground'   // M319: hillshade + the G grid / contours
import { resample, POI_COLOR, lineColor, type Overlay } from './builder-pois'
import { ZonePartsView } from '../../open/ather/zone-parts-view'   // M84 s3: each zone's build, the game's own PieceBody
import { poolSheet } from '../../open/ather/moonwell-water'
import { gladeFrame } from '../../open/ather/glade-layer'
import { GladeWater } from '../../open/ather/glade-layer-view'
import { GLADE_LAYER_TILE } from '../../world/glade-builder'
import { WATER_PREFIX, type WaterMap } from '../../open/ather/wilds-edits'
import { DashWater } from '../../open/ather/dash-water-view'   // M260 s3
import { dashSandAt } from '../../world/dash-builder'
import { flyStride, strideGrid } from './fly-detail'   // M365 A
import { isPlace } from '../../world/builder-props'
import { PlaceLayer, GladeFixed, useCentre, aimed, type PlaceApi } from './place-mode'   // M153 s1a
import { zonePartBoxes, type ZonePart } from '../../open/ather/zone-parts'
import { WalkTest, CostProbe, CostMeter } from './walk-test-view'   // M87: walk test + cost meter
import { FlyWildsWater } from './fly-wilds-water'   // M408: the Wilds maps' water + voids, the game's own meshes
import { VOID_FLOOR, CLIFF_BLACK } from '../../open/ather/void-look'
import { FALLS_PREFIX } from '../../open/ather/wilds-edits'
import { GP_GLSL, groundPaintTexture } from '../../open/ather/ground-paint'   // M367 s3: the Fly view drapes the paint
import { districtPaintTexture } from '../../open/ather/district-paint'   // M455 s2: + the Borders paint
import { ScaleAvatar } from './scale-avatar'   // M400: the keeper standing on the ground, a size reference (click to move)
import { boreGuide, type GuideMouth } from '../../open/continent/bore-guide'   // M461 fix: the Passage's mouths, see-through
import type { RegionTunnel } from '../../open/region'
import type { Sample } from './cost-meter'
import type { Walk } from './walk-test'

export interface FlyTile { name: string; ox: number; oz: number; nx: number; nz: number; cell: number; sizeX: number; sizeZ: number; h: Float32Array; waterY: number
  /** M83 s2a (the Glade): vertices that are not ground; a quad touching one is not drawn, so the islands float in the void */
  voidV?: Uint8Array
  /** the Glade: no sea plane (the Nyx continent's edge tiles have void past the region but keep their sea) */
  noSea?: boolean
  /** M260 s3 (the Dash floor): coloured as the old course page's sand, not the altitude ramp */
  sand?: boolean
  /** M157 (the Glade, one tile): every 4 m vertex on the game's own triangles, so Fly draws exactly the ground the keeper walks */
  full?: boolean
  /** M408 (the Wilds maps): draw the tile's water as the game does (masked sea, painted ponds, falls, void haze: fly-wilds-water.tsx)
   *  instead of the one flat sea plane; `voidDrop` / `voided` = the game parse's void pit, so its cliff goes dark the game's way */
  wilds?: boolean; voidDrop?: Float32Array; voided?: Uint8Array
  /** M395 s0 (World Builder, Wilds bands): the climate band's sRGB colour at world (x, z); the ground leans toward it. Absent = as before */
  band?: (x: number, z: number) => [number, number, number] | null }
interface Props {
  tiles: FlyTile[]
  /** the draft's height deltas per tile (dm), read live each rev */
  deltas: (name: string) => Record<string, number> | undefined
  rev: number
  /** M365 A: a counter per tile that moves when that tile's edits change (a brush tick, an undo, a load); only those tiles rebuild.
   *  Absent = every tile rebuilds on `rev` (the old way) */
  tileRev?: (name: string) => number
  heightAt: (x: number, z: number) => number
  radius: number
  focus: { x: number; z: number }
  onBegin: (x: number, z: number) => void
  onMove: (x: number, z: number) => void
  onEnd: () => void
  onHover?: (x: number, z: number) => void
  /** M83: a click locks the pointer (mouse-look + centre crosshair brush); off = drag-to-sculpt at the pointer */
  lockLook?: boolean
  onLock?: (locked: boolean) => void
  /** M105: the POI + roads overlay (already cut to the ring), draped on the ground; undefined = nothing drawn */
  overlay?: Overlay
  /** M84 s3: the zones' builds in world coords (zone-parts.ts over the draft), drawn read-only */
  parts?: readonly ZonePart[]
  /** M157 (the Glade): draw the Moonwell's water */
  pool?: boolean
  /** M153 s1a (the Glade): the placed pieces + the hand; `placing` = Place mode has the mouse, the wheel and T */
  place?: PlaceApi
  placing?: boolean
  /** M153 s1a: today's houses, stations, gate and people, see-through */
  fixed?: boolean
  /** M260 s3 (the Dash floor): the draft's sculpt + the Water brush's pools, drawn */
  dashWater?: { ground: Record<string, number> | null; water: WaterMap | null }
  /** M260 s4: each swim stretch's own pool (dash-track swimPools): the carved floor + its water cells */
  dashSwim?: { ground: Record<string, number> | null; pool: WaterMap | null }
  /** M367 s1: the comic-ground paint cells (ground-paint.ts) + a count that moves when they change; s3: draped on the terrain by its own material (GP_GLSL) */
  gpaint?: { cells: Record<string, number>; rev: number; rgb: (v: number) => [number, number, number] }
  /** M455 s2: the Borders paint (district-paint.ts), draped see-through on the terrain when its toggle is on */
  dpaint?: { cells: Record<string, number>; rev: number; rgb: (v: number) => [number, number, number] }
  /** M461 fix (Nyx): the region's bores; each mouth's first stretch + its portal face drawn see-through on the DRAFT's ground */
  bores?: readonly RegionTunnel[]
}
// sRGB -> linear (three's own SRGBToLinear is not exported from the package root at runtime, though the types say it is)
const lin = (c: number) => { c = Math.min(1, c); return c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4) }
// M319: the Fly view's sky + fog (nearer: distance reads as haze, like the game's 380-1300 m but scaled to flying height) + key light
export const FLY_SKY = '#86aed0', FLY_FOG: [number, number] = [420, 2200]
const FLY_KEY: [number, number, number] = [-Math.cos(35 * Math.PI / 180) * Math.SQRT1_2 * 1000, Math.sin(35 * Math.PI / 180) * 1000, -Math.cos(35 * Math.PI / 180) * Math.SQRT1_2 * 1000]
// M365 A: far tiles draw every 2nd grid vertex (8 m on the Wilds), tiles near the camera every vertex (fly-detail.ts)
export { FLY_STRIDE } from './fly-detail'
/** M365 A: the A/B hook (__builderFly.nearDetail(false)) turns near detail off; the per-tile rebuild count a check reads */
const DETAIL = { near: true, rebuilds: {} as Record<string, number> }

const KEYMAP: Record<string, keyof Keys> = { KeyW: 'f', KeyS: 'b', KeyA: 'l', KeyD: 'r', Space: 'up', KeyC: 'down', ShiftLeft: 'fast', ShiftRight: 'fast' }
const typing = (e: Event) => { const el = e.target as HTMLElement | null; return !!el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') }

function TileMesh({ t, deltas, rev, tileRev, heightAt, onDown, onMoveP, grid }: { grid: boolean; t: FlyTile; deltas: Props['deltas']; rev: number; tileRev?: Props['tileRev']; heightAt: Props['heightAt']; onDown: (e: ThreeEvent<PointerEvent>) => void; onMoveP: (e: ThreeEvent<PointerEvent>) => void }) {
  // M365 A: near the camera every vertex is drawn (stride 1), far tiles every 2nd; checked 4x a second, with hysteresis (fly-detail.ts)
  const { camera } = useThree()
  const [stride, setStride] = useState(() => flyStride(t, camera.position.x, camera.position.z, camera.position.y - heightAt(camera.position.x, camera.position.z), undefined, DETAIL.near))
  const since = useRef(0)
  useFrame((_, dt) => {
    since.current += dt; if (since.current < 0.25) return
    since.current = 0
    const c = camera.position, s = flyStride(t, c.x, c.z, c.y - heightAt(c.x, c.z), stride, DETAIL.near)
    if (s !== stride) setStride(s)
  })
  const { cols, rows } = strideGrid(t.nx, t.nz, stride)
  // M365 A: rebuild the heights only when THIS tile's edits changed (tileRev), not on every brush tick of every tile. The parent hands
  // a fresh `t` and `deltas` each render, so the geometry keys on the tile's own data and `deltas` is read through a ref.
  const dRef = useRef(deltas); dRef.current = deltas
  const edited = tileRev ? `${tileRev(t.name)}:${t.full ? rev : ''}` : `${rev}`   // a full tile (Dash swim pools) also follows rev
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(cols * rows * 3), col = new Float32Array(cols * rows * 3), idx: number[] = []
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const v = j * cols + i
      pos[v * 3] = t.ox - t.sizeX / 2 + Math.min(t.nx - 1, i * stride) * t.cell
      pos[v * 3 + 2] = t.oz - t.sizeZ / 2 + Math.min(t.nz - 1, j * stride) * t.cell
      if (i < cols - 1 && j < rows - 1) {
        const V = t.voidV, kk = (ii: number, jj: number) => Math.min(t.nz - 1, jj * stride) * t.nx + Math.min(t.nx - 1, ii * stride)
        if (V && (V[kk(i, j)] || V[kk(i + 1, j)] || V[kk(i, j + 1)] || V[kk(i + 1, j + 1)])) continue
        if (t.full) idx.push(v, v + cols + 1, v + 1, v, v + cols, v + cols + 1)   // the game's own diagonal
        else idx.push(v, v + cols, v + 1, v + 1, v + cols, v + cols + 1)
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx)
    return g
  }, [t.h, t.voidV, t.voidDrop, t.full, t.nx, t.nz, t.ox, t.oz, t.cell, t.sizeX, t.sizeZ, cols, rows, stride])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geo.dispose(), [geo])
  // M319: the G overlay's lines (LineSegments, not meshes: the scene() mesh counts are unchanged), rebuilt with the heights
  const lines = useMemo(() => ({ grid: new THREE.BufferGeometry(), contour: new THREE.BufferGeometry(), major: new THREE.BufferGeometry() }), [geo])
  useEffect(() => () => { lines.grid.dispose(); lines.contour.dispose(); lines.major.dispose() }, [lines])
  // heights + colours from the base + the draft's deltas, every rev (a brush tick)
  useEffect(() => {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute, col = geo.getAttribute('color') as THREE.BufferAttribute
    DETAIL.rebuilds[t.name] = (DETAIL.rebuilds[t.name] ?? 0) + 1
    const P = pos.array as Float32Array, C = col.array as Float32Array, E = dRef.current(t.name)
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const v = j * cols + i, k = Math.min(t.nz - 1, j * stride) * t.nx + Math.min(t.nx - 1, i * stride)
      const y = t.h[k] + (E?.[k] ?? 0) / 10
      P[v * 3 + 1] = y
    }
    pos.needsUpdate = true
    geo.computeVertexNormals(); geo.computeBoundingSphere(); geo.computeBoundingBox()
    // M319: colours after the normals: the ramp times a baked hillshade (a low NW sun), so a slope reads by brightness
    const N = (geo.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const v = j * cols + i, k = Math.min(t.nz - 1, j * stride) * t.nx + Math.min(t.nx - 1, i * stride), y = P[v * 3 + 1]
      let [r, g, b] = t.sand ? dashSandAt(y, 1) : y < t.waterY ? [0.30, 0.48, 0.66] : ramp(y - t.waterY)   // M260 s3: the Dash floor is sand
      const bq = t.band && y >= t.waterY ? t.band(P[v * 3], P[v * 3 + 2]) : null   // M395 s0: the band tint (sRGB, like the ramp)
      if (bq) { r += (bq[0] - r) * BAND_GROUND_MIX; g += (bq[1] - g) * BAND_GROUND_MIX; b += (bq[2] - b) * BAND_GROUND_MIX }
      const tint = (E?.[k] ? 1.12 : 1) * (y < t.waterY ? 1 : slopeShade(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]))   // edited ground reads a touch brighter, like the 2D view's tint
      const dk = t.voidDrop ? Math.min(1, t.voidDrop[k] / CLIFF_BLACK) : 0   // M408: a void pit's cliff fades to black with depth (wilds-scene chunkGeometry)
      if (dk > 0) { const f = Math.sqrt(dk); C[v * 3] = lin(r * tint) * (1 - f) + VOID_FLOOR.r * f; C[v * 3 + 1] = lin(g * tint) * (1 - f) + VOID_FLOOR.g * f; C[v * 3 + 2] = lin(b * tint) * (1 - f) + VOID_FLOOR.b * f; continue }
      // M83 s1c: the ramp is sRGB (the 2D canvas paints it raw); three treats vertex colours as LINEAR and re-encodes on output,
      // so raw values came out washed (pale hills, near-white peaks). Decode once here.
      C[v * 3] = lin(r * tint); C[v * 3 + 1] = lin(g * tint); C[v * 3 + 2] = lin(b * tint)
    }
    col.needsUpdate = true
  }, [geo, edited, t.band])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!grid) return
    const P = (geo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array, V = t.voidV
    const kk = (ii: number, jj: number) => Math.min(t.nz - 1, jj * stride) * t.nx + Math.min(t.nx - 1, ii * stride)
    const L = groundLines(P, cols, rows, t.waterY, V ? (i, j) => !!(V[kk(i, j)] || V[kk(i + 1, j)] || V[kk(i, j + 1)] || V[kk(i + 1, j + 1)]) : undefined)
    for (const key of ['grid', 'contour', 'major'] as const) { lines[key].setAttribute('position', new THREE.BufferAttribute(L[key], 3)); lines[key].computeBoundingSphere() }
  }, [grid, geo, lines, edited])   // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <mesh geometry={geo} onPointerDown={onDown} onPointerMove={onMoveP} userData={{ terrain: true, tile: t.name, stride }}><meshLambertMaterial vertexColors polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} onBeforeCompile={flyPaintPatch} /></mesh>
    {grid && <>
      <lineSegments geometry={lines.grid} userData={{ groundLines: 'grid' }} renderOrder={1}><lineBasicMaterial color="#ffffff" transparent opacity={0.28} depthWrite={false} /></lineSegments>
      <lineSegments geometry={lines.contour} userData={{ groundLines: 'contour' }} renderOrder={1}><lineBasicMaterial color="#3a2f1e" transparent opacity={0.45} depthWrite={false} /></lineSegments>
      <lineSegments geometry={lines.major} userData={{ groundLines: 'major' }} renderOrder={1}><lineBasicMaterial color="#1c160d" transparent opacity={0.8} depthWrite={false} /></lineSegments>
    </>}
  </>
}

/** M157: the Moonwell's own water (the game's sheet over the draft's ground), so the pond reads as the game shows it */
function PoolWater({ heightAt, rev }: { heightAt: Props['heightAt']; rev: number }) {
  const geo = useMemo(() => {
    const { pos, idx } = poolSheet(heightAt), g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); return g
  }, [heightAt, rev])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} userData={{ pool: true }}><meshBasicMaterial color="#bfe4ff" transparent opacity={0.8} /></mesh>
}

/** M160 (the Glade): the draft's painted water, and the valley's trees that stand clear of it (the game's own two readers) */
function GladeDraft({ deltas, rev, heightAt, place }: { place?: PlaceApi; deltas: Props['deltas']; rev: number; heightAt: Props['heightAt'] }) {
  const standing = (place?.props ?? []).filter(isPlace), sk = JSON.stringify(standing)   // s1c-2: a moved house clears the trees under it
  const layer = useMemo(() => ({ edits: deltas(GLADE_LAYER_TILE) ?? null, water: deltas(WATER_PREFIX + GLADE_LAYER_TILE) ?? null, props: standing }), [rev, sk])   // eslint-disable-line react-hooks/exhaustive-deps
  const kept = useRef<NonNullable<ReturnType<typeof gladeFrame>['meadow']>['trees']>([]), now = gladeFrame(layer).meadow?.trees ?? []
  if (now.length !== kept.current.length || now.some((t, k) => t !== kept.current[k])) kept.current = now   // a brush tick that changes no tree rebuilds none
  return <><GladeWater layer={layer} /><GladeFixed heightAt={heightAt} rev={rev} place={place} trees={kept.current} /></>
}

function Rig({ heightAt, focus, camRef, pr, walkRef }: { walkRef: React.MutableRefObject<Walk | null>; pr: React.MutableRefObject<Props>; heightAt: Props['heightAt']; focus: Props['focus']; camRef: React.MutableRefObject<Cam | null> }) {
  const { camera, gl } = useThree()
  const keys = useRef<Keys>({ ...NO_KEYS })
  if (!camRef.current) camRef.current = camOver(focus.x, focus.z, heightAt)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (typing(e) || e.ctrlKey || e.metaKey) return
      const k = KEYMAP[e.code]; if (k) { keys.current[k] = true; if (e.code === 'Space') e.preventDefault() }
      if (e.code === 'KeyT' && !e.repeat && !pr.current.placing && !walkRef.current && camRef.current) camRef.current = toggleTop(camRef.current, heightAt)
    }
    const up = (e: KeyboardEvent) => { const k = KEYMAP[e.code]; if (k) keys.current[k] = false }
    const blur = () => { keys.current = { ...NO_KEYS } }
    // right-drag looks; the context menu never opens on the canvas
    let looking = false
    const el = gl.domElement
    const pd = (e: PointerEvent) => { if (e.button === 2 && !pr.current.placing) { looking = true; el.setPointerCapture(e.pointerId) } }
    const pm = (e: PointerEvent) => { if (looking && camRef.current) camRef.current = lookCam(camRef.current, e.movementX, e.movementY) }
    const pu = (e: PointerEvent) => { if (e.button === 2) looking = false }
    const cm = (e: Event) => e.preventDefault()
    const wh = (e: WheelEvent) => { e.preventDefault(); if (pr.current.placing && document.pointerLockElement === el) { pr.current.place?.wheel(e.deltaY); return } if (camRef.current) camRef.current = zoomCam(camRef.current, e.deltaY, heightAt) }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    el.addEventListener('pointerdown', pd); el.addEventListener('pointermove', pm); el.addEventListener('pointerup', pu); el.addEventListener('contextmenu', cm); el.addEventListener('wheel', wh, { passive: false })
    return () => {
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur)
      el.removeEventListener('pointerdown', pd); el.removeEventListener('pointermove', pm); el.removeEventListener('pointerup', pu); el.removeEventListener('contextmenu', cm); el.removeEventListener('wheel', wh)
    }
  }, [gl, heightAt, camRef, pr, walkRef])
  useFrame((_, dt) => {
    const c = camRef.current; if (!c || walkRef.current) return   // M87: on foot, WalkTest moves the view
    const n = stepCam(c, keys.current, Math.min(dt, 0.1), heightAt); camRef.current = n
    camera.position.set(n.x, n.y, n.z)
    camera.rotation.set(n.pitch, n.yaw, 0, 'YXZ')
  })
  return null
}

// M83: pointer lock. Click = lock; locked: mouse turns the camera, the brush target is the terrain at the screen centre, left = sculpt.
const CENTRE = new THREE.Vector2(0, 0)
function Lock({ camRef, hover, painting, pr, setLocked, walkRef }: { walkRef: React.MutableRefObject<Walk | null>; camRef: React.MutableRefObject<Cam | null>; hover: React.MutableRefObject<{ x: number; z: number } | null>; painting: React.MutableRefObject<boolean>; pr: React.MutableRefObject<Props>; setLocked: (v: boolean) => void }) {
  const { gl, camera, scene, raycaster } = useThree()
  const look = useCentre()
  const centreHit = useRef<() => { x: number; z: number } | null>(() => null)
  const stroke = useRef<{ erase: boolean; last: { x: number; z: number } | null } | null>(null)   // M85 s2: a held scatter stroke
  const onLand = useCallback((x: number, z: number) => Number.isFinite(pr.current.heightAt(x, z)), [pr])
  centreHit.current = () => {
    camera.updateMatrixWorld(); raycaster.setFromCamera(CENTRE, camera)
    const terrain: THREE.Object3D[] = []; scene.traverse(o => { if (o.userData?.terrain) terrain.push(o) })
    const h = raycaster.intersectObjects(terrain, false)[0]
    return h ? { x: h.point.x, z: h.point.z } : null
  }
  useEffect(() => {
    const el = gl.domElement
    const isLocked = () => document.pointerLockElement === el
    const change = () => { const l = isLocked(); setLocked(l); pr.current.onLock?.(l); if (!l) { hover.current = null; if (painting.current) { painting.current = false; pr.current.onEnd() } } }
    const down = (e: PointerEvent) => {
      if (walkRef.current) { if (e.button === 0 && !isLocked()) { try { const r = el.requestPointerLock() as unknown; if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {}) } catch { /* cooldown */ } } return }   // M87: on foot a click only locks the mouse
      const P = pr.current.placing ? pr.current.place : undefined   // M153: Place mode always locks (the crosshair is the hand)
      if (P?.scatter && isLocked()) {   // M85 s2: the scatter brush: right paints, left / Shift / Alt + right erases; held = a stroke
        if (e.button !== 0 && e.button !== 2) return
        const to = centreHit.current(); const erase = e.button === 0 || e.shiftKey || e.altKey
        stroke.current = { erase, last: to }; if (to) P.dab(to.x, to.z, erase, onLand); return
      }
      if (P && isLocked()) { const c = look(); const to = aimed(c, P.hand); if (e.button === 2 && to) P.put(to.x, to.z, onLand); else if (e.button === 0 && c.id && !P.stamp) { if (e.shiftKey) P.select(c.id); else P.pick(c.id) } return }   // M85 s3: Shift + left selects; a stamp in hand stamps on the land only
      if (e.button !== 0 || (!pr.current.lockLook && !P)) return
      if (!isLocked()) { try { const r = el.requestPointerLock() as unknown; if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {}) } catch { /* cooldown after an Esc */ } return }
      const p = centreHit.current(); if (!p) return
      painting.current = true; hover.current = p; pr.current.onBegin(p.x, p.z)
    }
    const move = (e: MouseEvent) => { if (isLocked() && camRef.current) camRef.current = lookCam(camRef.current, e.movementX, e.movementY) }
    // Esc frees: the browser does this itself for a real key; also here, so a synthetic Esc (a check, a remapped key) frees it too
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && isLocked()) document.exitPointerLock() }
    const up = () => { stroke.current = null }
    el.addEventListener('pointerdown', down); document.addEventListener('pointerup', up); document.addEventListener('mousemove', move); document.addEventListener('pointerlockchange', change); window.addEventListener('keydown', esc)
    return () => {
      el.removeEventListener('pointerdown', down); document.removeEventListener('pointerup', up); document.removeEventListener('mousemove', move); document.removeEventListener('pointerlockchange', change); window.removeEventListener('keydown', esc)
      if (isLocked()) document.exitPointerLock()
    }
  }, [gl, camRef, hover, painting, pr, setLocked, look, walkRef])
  // lock turned off while locked: let go
  const lockLook = pr.current.lockLook || pr.current.placing
  useEffect(() => { if (!lockLook && document.pointerLockElement === gl.domElement) document.exitPointerLock() }, [lockLook, gl])
  useFrame(() => {
    if (document.pointerLockElement !== gl.domElement) return
    if (walkRef.current) { hover.current = null; return }   // M87: no brush on foot
    const p = centreHit.current(); hover.current = p
    const st = stroke.current, P = pr.current.placing ? pr.current.place : undefined   // M85 s2: the stroke dabs again every half radius
    if (st && P?.scatter && p && (!st.last || Math.hypot(p.x - st.last.x, p.z - st.last.z) >= P.scatter.radius * 0.5)) { st.last = p; P.dab(p.x, p.z, st.erase, onLand) }
    else if (st && !P?.scatter) stroke.current = null
    if (p) { pr.current.onHover?.(p.x, p.z); if (painting.current) pr.current.onMove(p.x, p.z) }
  })
  // test hook: the terrain point under the crosshair right now
  useEffect(() => { (window as unknown as { __flyCentre?: unknown }).__flyCentre = () => centreHit.current() }, [])
  return null
}

// M319 (audit C1): the brush decal HUGS the slope (every ring vertex takes the ground height under it) and is depth tested, so a
// hill in front hides it; a contact dot marks the exact brush centre. Still a RingGeometry mesh (scene() counts it as the ring):
// its vertices are rewritten in place each frame, in world space, so the mesh itself sits at the origin unscaled.
export const RING_LIFT = 0.9
const RING_SEG = 96
function Cursor({ at, radius, heightAt }: { at: React.MutableRefObject<{ x: number; z: number } | null>; radius: number; heightAt: Props['heightAt'] }) {
  const ref = useRef<THREE.Mesh>(null), dot = useRef<THREE.Points>(null)
  const geo = useMemo(() => new THREE.RingGeometry(0.9, 1, RING_SEG), [])
  const base = useMemo(() => Float32Array.from(geo.getAttribute('position').array as Float32Array), [geo])   // the unit ring in x, y
  const dotGeo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); return g }, [])
  useEffect(() => () => { geo.dispose(); dotGeo.dispose() }, [geo, dotGeo])
  useFrame(() => {
    const m = ref.current, d = dot.current, p = at.current; if (!m || !d) return
    m.visible = d.visible = !!p; if (!p) return
    const c = heightAt(p.x, p.z), cy = Number.isFinite(c) ? c : 0
    const A = geo.getAttribute('position') as THREE.BufferAttribute, P = A.array as Float32Array
    for (let v = 0; v < P.length; v += 3) {
      const x = p.x + base[v] * radius, z = p.z + base[v + 1] * radius, h = heightAt(x, z)
      P[v] = x; P[v + 1] = (Number.isFinite(h) ? h : cy) + RING_LIFT; P[v + 2] = z
    }
    A.needsUpdate = true; geo.computeBoundingSphere()
    const D = dotGeo.getAttribute('position') as THREE.BufferAttribute; D.setXYZ(0, p.x, cy + RING_LIFT, p.z); D.needsUpdate = true; dotGeo.computeBoundingSphere()
  })
  return <>
    <mesh ref={ref} geometry={geo} renderOrder={2} frustumCulled={false} userData={{ brushRing: true }}><meshBasicMaterial color="#fbbf24" transparent opacity={0.95} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <points ref={dot} geometry={dotGeo} renderOrder={2} frustumCulled={false} userData={{ brushDot: true }}><pointsMaterial color="#fde68a" size={7} sizeAttenuation={false} depthWrite={false} /></points>
  </>
}

// ── M105: the overlay in 3D. Roads = lines draped on the ground (every 8 m takes the terrain height + 2 m), POIs = a 30 m pin with
// a label on top that keeps its screen size (readable from the air). Drawn over the terrain (no depth test): it is an overlay.
// Lines and sprites are not meshes, so the scene() hook's mesh counts (builder-fly-check) are unchanged.
const ROAD_UP = 2, PIN_H = 30
function labelTex(text: string, color: string): { tex: THREE.CanvasTexture; aspect: number } {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, F = 28
  g.font = `600 ${F}px ui-monospace, monospace`
  const w = Math.ceil(g.measureText(text).width) + 22; c.width = w; c.height = F + 14
  g.font = `600 ${F}px ui-monospace, monospace`; g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(0, 0, w, c.height)
  g.fillStyle = color; g.fillRect(0, 0, 6, c.height)
  g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.fillText(text, 14, c.height / 2 + 1)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  return { tex, aspect: w / c.height }
}
function OverlayLayer({ overlay, heightAt, rev }: { overlay: Overlay; heightAt: Props['heightAt']; rev: number }) {
  const group = useMemo(() => new THREE.Group(), [])
  useEffect(() => {
    const made: { dispose(): void }[] = []
    const mats = new Map<string, THREE.LineBasicMaterial>()
    const matOf = (kind: string) => { const c = lineColor(kind); let m = mats.get(c); if (!m) { mats.set(c, m = new THREE.LineBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: 0.95 })); made.push(m) } return m }
    for (const r of overlay.roads) {
      let run: number[] = []
      const flush = () => {
        if (run.length >= 6) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(run, 3)); made.push(g); const l = new THREE.Line(g, matOf(r.kind)); l.renderOrder = 3; l.userData.overlay = 'road'; l.userData.kind = r.kind; group.add(l) }
        run = []
      }
      for (const [x, z] of resample(r.pts, 8)) { const h = heightAt(x, z); if (Number.isFinite(h)) run.push(x, h + ROAD_UP, z); else flush() }
      flush()
    }
    // M328: the towns' standing buildings, every outline in ONE LineSegments per kind (one draw call; not a mesh, so scene() is unchanged)
    for (const kind of ['building', 'station'] as const) {
      const seg: number[] = [], places: Record<string, number> = {}
      for (const o of overlay.outlines ?? []) {
        if (o.kind !== kind) continue
        const ys = o.pts.map(([x, z]) => heightAt(x, z)); if (!ys.every(Number.isFinite)) continue
        for (let k = 0; k < o.pts.length; k++) { const j = (k + 1) % o.pts.length; seg.push(o.pts[k][0], ys[k] + ROAD_UP, o.pts[k][1], o.pts[j][0], ys[j] + ROAD_UP, o.pts[j][1]) }
        places[o.place] = (places[o.place] ?? 0) + 1
      }
      if (!seg.length) continue
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); made.push(g)
      const l = new THREE.LineSegments(g, matOf(kind)); l.renderOrder = 3; l.frustumCulled = false; l.userData.overlay = 'outlines'; l.userData.kind = kind; l.userData.places = places; group.add(l)
    }
    for (const p of overlay.pois) {
      const h = heightAt(p.x, p.z); if (!Number.isFinite(h)) continue
      const col = POI_COLOR[p.kind]
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([p.x, h, p.z, p.x, h + PIN_H, p.z], 3)); made.push(pg)
      const pm = new THREE.LineBasicMaterial({ color: col, depthTest: false }); made.push(pm)
      const pin = new THREE.Line(pg, pm); pin.renderOrder = 3; pin.userData.overlay = 'pin'; group.add(pin)
      const { tex, aspect } = labelTex(p.name, col); made.push(tex)
      const sm = new THREE.SpriteMaterial({ map: tex, depthTest: false, sizeAttenuation: false }); made.push(sm)
      const sp = new THREE.Sprite(sm); sp.center.set(0, 0); sp.scale.set(0.032 * aspect, 0.032, 1); sp.position.set(p.x, h + PIN_H, p.z); sp.renderOrder = 4
      sp.userData.overlay = 'label'; sp.userData.poi = { kind: p.kind, name: p.name, x: p.x, z: p.z, y: h }; group.add(sp)
    }
    return () => { group.clear(); for (const m of made) m.dispose() }
  }, [overlay, heightAt, rev, group])
  return <primitive object={group} />
}

// M367 s1: the Paint brush's cells in the Fly view. s3 (Alex 12-04 "squares with gaps on uneven terrain"): no more flat 2 m quads
// floating over the slope; the terrain's own material reads the paint (GP_GLSL, the SAME soft round read the game's comic ground
// runs), so a stroke lies ON the ground, follows every slope and has the game's feathered edge. One shared uniform set: no new
// meshes, no new draw calls; the brush ray and the M400 scale avatar see the terrain as before.
const FP = { uGP: { value: null as THREE.DataTexture | null }, uGPOn: { value: 0 }, uGPRect: { value: new THREE.Vector4(0, 0, 1, 1) },
  uGPCol: { value: Array.from({ length: 8 }, () => new THREE.Color()) },
  /** M455 s2: the Borders paint: R = the area code (1..15), nearest cell, mixed see-through over the ground */
  uDP: { value: null as THREE.DataTexture | null }, uDPOn: { value: 0 }, uDPRect: { value: new THREE.Vector4(0, 0, 1, 1) },
  uDPCol: { value: Array.from({ length: 16 }, () => new THREE.Color()) } }
const flyPaintPatch = (sh: THREE.WebGLProgramParametersWithUniforms) => {
  Object.assign(sh.uniforms, FP)
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGPW;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvGPW = (modelMatrix * vec4(transformed, 1.0)).xz;')
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGPW;\nuniform sampler2D uGP;\nuniform float uGPOn;\nuniform vec4 uGPRect;\nuniform vec3 uGPCol[8];\nuniform sampler2D uDP;\nuniform float uDPOn;\nuniform vec4 uDPRect;\nuniform vec3 uDPCol[16];\n' + GP_GLSL)
    .replace('#include <color_fragment>', '#include <color_fragment>\n  if (uGPOn > 0.5) { vec2 gq = gpPick(uGP, uGPRect, vGPW); int gc = gq.y > 0.5 ? 0 : int(gq.x + 0.5);\n' +
      '    if (gq.y > 0.5 || gc > 0) diffuseColor.rgb = mix(diffuseColor.rgb, uGPCol[gc], 0.85); }\n' +
      '  if (uDPOn > 0.5) { vec2 du = (vGPW - uDPRect.xy) / uDPRect.zw; if (du.x >= 0.0 && du.y >= 0.0 && du.x < 1.0 && du.y < 1.0) {\n' +
      '    int dc = int(texture2D(uDP, du).r * 255.0 + 0.5); if (dc > 0 && dc < 16) diffuseColor.rgb = mix(diffuseColor.rgb, uDPCol[dc], 0.45); } }')
}
// ── M461 fix (Alex 12-06 "see the tunnel entrance in creative so i can sculpt around it"): the bore as the game will lay it on the
// draft (bore-guide.ts: the game's mouth fit + face rule), drawn OVER the terrain (no depth test, like the overlay) so a mouth stays
// visible through the hill sculpted over it. Rebuilt on every brush tick. Its group is apart from the terrain (no brush ray hits it).
const GUIDE_FILL = '#ffb347', GUIDE_EDGE = '#ffe08a'
let guideMouths: GuideMouth[] = []
function BoreGuideView({ bores, heightAt, rev }: { bores: readonly RegionTunnel[]; heightAt: Props['heightAt']; rev: number }) {
  const g = useMemo(() => {
    const b = boreGuide(bores, heightAt); guideMouths = b.mouths
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute(b.tris, 3))
    const edge = new THREE.BufferGeometry(); edge.setAttribute('position', new THREE.Float32BufferAttribute(b.edges, 3))
    return { tri, edge }
  }, [bores, heightAt, rev])
  useEffect(() => () => { g.tri.dispose(); g.edge.dispose() }, [g])
  return (
    <group name="bore-guide">
      <mesh geometry={g.tri} renderOrder={20} userData={{ boreGuide: true }}><meshBasicMaterial color={GUIDE_FILL} transparent opacity={0.22} side={THREE.DoubleSide} depthTest={false} depthWrite={false} /></mesh>
      <lineSegments geometry={g.edge} renderOrder={21}><lineBasicMaterial color={GUIDE_EDGE} transparent opacity={0.95} depthTest={false} /></lineSegments>
    </group>
  )
}

function PaintCells({ cells, rev, rgb }: { cells: Record<string, number>; rev: number; rgb: (v: number) => [number, number, number] }) {
  useEffect(() => {
    const t = groundPaintTexture(cells), old = FP.uGP.value
    for (let c = 0; c < 8; c++) { const [r, g, b] = rgb(c === 0 ? 0x10 : c); FP.uGPCol.value[c].setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace) }   // slot 0 = the path colour
    if (t) {
      const tex = new THREE.DataTexture(t.data, t.w, t.h, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true
      FP.uGP.value = tex; FP.uGPOn.value = 1; FP.uGPRect.value.set(t.x0, t.z0, t.w * t.cell, t.h * t.cell)
    } else FP.uGPOn.value = 0
    if (old && old !== FP.uGP.value) old.dispose()
    if (typeof window !== 'undefined') (window as unknown as { __flyPaint?: unknown }).__flyPaint = { cells: Object.keys(cells).length, rev, draped: true, tex: t ? [t.w, t.h] : null }
  }, [cells, rev, rgb])
  useEffect(() => () => { FP.uGPOn.value = 0 }, [])
  return null
}

// M455 s2: the Borders paint as its own texture on the same terrain material (one more sampler, no new mesh or draw call)
function BorderCells({ cells, rev, rgb }: { cells: Record<string, number>; rev: number; rgb: (v: number) => [number, number, number] }) {
  useEffect(() => {
    const t = districtPaintTexture(cells), old = FP.uDP.value
    for (let c = 1; c < 16; c++) { const [r, g, b] = rgb(c); FP.uDPCol.value[c].setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace) }
    if (t) {
      const tex = new THREE.DataTexture(t.data, t.w, t.h, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true
      FP.uDP.value = tex; FP.uDPOn.value = 1; FP.uDPRect.value.set(t.x0, t.z0, t.w * t.cell, t.h * t.cell)
    } else FP.uDPOn.value = 0
    if (old && old !== FP.uDP.value) old.dispose()
    if (typeof window !== 'undefined') (window as unknown as { __flyBorders?: unknown }).__flyBorders = { cells: Object.keys(cells).length, rev, tex: t ? [t.w, t.h] : null }
  }, [cells, rev, rgb])
  useEffect(() => () => { FP.uDPOn.value = 0; if (typeof window !== 'undefined') (window as unknown as { __flyBorders?: unknown }).__flyBorders = null }, [])
  return null
}

export default function BuilderFly(p: Props) {
  const camRef = useRef<Cam | null>(null)
  const hover = useRef<{ x: number; z: number } | null>(null)
  const painting = useRef(false)
  const pr = useRef(p); pr.current = p
  const [locked, setLocked] = useState(false)
  // M319: G = the ground grid + contour lines (off in Place mode, where G is the snap key)
  const [grid, setGrid] = useState(false), gridRef = useRef(grid); gridRef.current = grid
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code !== 'KeyG' || e.repeat || typing(e) || e.ctrlKey || e.metaKey || pr.current.placing) return; setGrid(g => !g) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  const walkRef = useRef<Walk | null>(null), [walking, setWalking] = useState(false)   // M87: the walk test
  const cost = useRef<Sample | null>(null)   // M87: the cost meter's last sample (the meter polls it: no re-render of the view)
  useEffect(() => {
    const up = () => { if (painting.current) { painting.current = false; pr.current.onEnd() } }
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
    return () => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up) }
  }, [])
  // test hook (scripts/builder-fly-check.mts): the camera, a scripted fly, and "is anything but terrain drawn?"
  const sceneRef = useRef<THREE.Scene | null>(null)
  useEffect(() => {
    ;(window as unknown as { __builderFly?: unknown }).__builderFly = {
      cam: () => camRef.current,
      /** M83: is the pointer locked to the view; the terrain point under the crosshair */
      locked: () => !!document.pointerLockElement && document.pointerLockElement.tagName === 'CANVAS',
      centre: () => ((window as unknown as { __flyCentre?: () => unknown }).__flyCentre?.() ?? null),
      /** every mesh in the scene by geometry kind: terrain tiles, the sea plane, the brush ring, and anything else (want none) */
      scene: () => {
        const n = { tiles: 0, sea: 0, ring: 0, other: [] as string[], parts: 0, partMeshes: 0 }, sceneryGroups: (THREE.Object3D | undefined)[] = [], skip = new Set<THREE.Object3D>()
        for (const g of ['place-layer', 'glade-fixed', 'glade-places', 'scale-avatar', 'fly-wilds-water', 'bore-guide']) sceneryGroups.push(sceneRef.current?.getObjectByName(g))   // M408: the Wilds water counts apart (wildsWater())   // M153: pieces + fixed ghosts are not terrain
        const inParts = new Set<THREE.Object3D>()   // M84 s3: the zone builds are the owner's own parts, not nodes: counted apart
        for (const g of sceneryGroups) g?.traverse(o => skip.add(o))
        sceneRef.current?.getObjectByName('zone-parts')?.traverse(o => { inParts.add(o); if (o.userData?.zonePart) n.parts++ })
        sceneRef.current?.traverse(o => {
          if (!(o as THREE.Mesh).isMesh) return
          if (skip.has(o)) return
          if (inParts.has(o)) { n.partMeshes++; return }
          if (o.userData?.pool || o.userData?.gladeWater || o.userData?.dashWater !== undefined || o.userData?.dashSwim !== undefined) return   // M157 (M260 s3: the Dash pools too): the Moonwell's water is not terrain
          const t = (o as THREE.Mesh).geometry?.type
          if (t === 'BufferGeometry') n.tiles++; else if (t === 'PlaneGeometry') n.sea++; else if (t === 'RingGeometry') n.ring++; else n.other.push(t ?? o.type)
        })
        if (sceneRef.current?.getObjectByName('fly-wilds-water')) n.sea++   // M408: the Wilds maps' sea = each tile's masked plane (one sea)
        return n
      },
      /** M461 fix: the bore guide's mouths (where the game will open them on this draft) and its drawn vertex count */
      bores: () => { const m = sceneRef.current?.getObjectByName('bore-guide'); let v = 0; m?.traverse(o => { if ((o as THREE.Mesh).isMesh) v += (o as THREE.Mesh).geometry.getAttribute('position').count }); return { drawn: !!m, verts: v, mouths: guideMouths } },
      /** M157: the drawn terrain under a world point (a ray down), and whether the Moonwell's water is drawn */
      drawnAt: (x: number, z: number) => {
        const ms: THREE.Object3D[] = []; sceneRef.current?.traverse(o => { if (o.userData?.terrain) ms.push(o) })
        const h = new THREE.Raycaster(new THREE.Vector3(x, 400, z), new THREE.Vector3(0, -1, 0)).intersectObjects(ms, false)[0]
        return h ? h.point.y : null
      },
      /** M153: the fixed ghosts drawn (folk ids, house + station meshes) */
      fixed: () => { let meshes = 0; const folk: string[] = []; sceneRef.current?.getObjectByName('glade-fixed')?.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes++ }); sceneRef.current?.getObjectByName('glade-people')?.traverse(o => { if (o.userData?.fixedFolk) folk.push(o.userData.fixedFolk as string) }); const mo = sceneRef.current?.getObjectByName('fly-momo'), v = mo && new THREE.Vector3(); let mm = 0; mo?.traverse(o => { if ((o as THREE.Mesh).isMesh) mm++ }); return { folk, meshes, momo: mo && v ? { x: mo.getWorldPosition(v).x, y: v.y, z: v.z, yaw: mo.rotation.y, meshes: mm } : null } },
      /** M160: the draft's painted water cells and the valley's trees as drawn */
      draft: () => { let water = 0, trees = 0; sceneRef.current?.traverse(o => { if (o.userData?.gladeWater) water = ((o as THREE.Mesh).geometry.index?.count ?? 0) / 6; if (o.userData?.meadowGhosts) trees = (o as THREE.InstancedMesh).count }); return { water, trees } },
      /** M408: the Wilds maps' water as drawn, per tile: sea planes, pond cells + their top level, pond meshes, waterfall meshes */
      wildsWater: () => { const out: Record<string, { ponds: number; levels: Record<string, number>; meshes: number }> = {}; sceneRef.current?.getObjectByName('fly-wilds-water')?.traverse(o => { if (typeof o.userData?.flyWildsWater === 'string') { let meshes = 0; o.traverse(c => { if ((c as THREE.Mesh).isMesh) meshes++ }); out[o.userData.flyWildsWater] = { ponds: o.userData.ponds, levels: o.userData.levels, meshes } } }); return out },
      /** M260 s3: the Dash floor's pools as drawn (wet cells) */
      dashWater: () => { let n = 0; sceneRef.current?.traverse(o => { if (typeof o.userData?.dashWater === 'number') n += o.userData.dashWater }); return n },
      /** M260 s4 */ dashSwim: () => { let n = 0; sceneRef.current?.traverse(o => { if (typeof o.userData?.dashSwim === 'number') n += o.userData.dashSwim }); return n },
      pool: () => { let n = 0; sceneRef.current?.traverse(o => { if (o.userData?.pool) n++ }); return n },
      /** M105: the overlay drawn in the scene: road lines, POI pins, labels (each label's POI + the ground height it sits on) */
      overlay: () => {
        const n = { roads: 0, pins: 0, labels: [] as { kind: string; name: string; x: number; z: number; y: number }[], /** M328 */ bridges: 0, zones: 0, outlines: 0, outlineObjs: 0, byPlace: {} as Record<string, number> }
        sceneRef.current?.traverse(o => { const k = o.userData?.overlay
          if (k === 'road') { n.roads++; if (o.userData.kind === 'bridge') n.bridges++; else if (o.userData.kind === 'zone') n.zones++ }
          else if (k === 'pin') n.pins++; else if (k === 'label') n.labels.push(o.userData.poi)
          else if (k === 'outlines') { n.outlineObjs++; for (const [id, c] of Object.entries(o.userData.places as Record<string, number>)) { n.byPlace[id] = (n.byPlace[id] ?? 0) + c; n.outlines += c } } })
        return n
      },
      /** M319: the ground-reading state: grid on, line segments drawn (grid / contour / major), the brush ring's depth test + lift, the dot, fog */
      ground: () => {
        const n = { grid: gridRef.current, gridSegs: 0, contourSegs: 0, majorSegs: 0, ringDepthTest: null as boolean | null, ringSpanY: 0, dot: false, fog: null as number[] | null }
        sceneRef.current?.traverse(o => {
          const k = o.userData?.groundLines, segs = (((o as THREE.LineSegments).geometry?.getAttribute('position')?.count) ?? 0) / 2
          if (k === 'grid') n.gridSegs += segs; else if (k === 'contour') n.contourSegs += segs; else if (k === 'major') n.majorSegs += segs
          if (o.userData?.brushRing) { const m = o as THREE.Mesh; n.ringDepthTest = (m.material as THREE.Material).depthTest; if (m.visible) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; n.ringSpanY = b.max.y - b.min.y } }
          if (o.userData?.brushDot) n.dot = o.visible
        })
        const f = sceneRef.current?.fog as THREE.Fog | null | undefined; n.fog = f ? [f.near, f.far] : null
        return n
      },
      toggleGrid: () => setGrid(g => !g),
      /** M365 A: each drawn tile's stride + vertex count, the height rebuilds per tile so far; nearDetail(false) = the old stride 2 everywhere */
      detail: () => {
        const tiles: { name: string; stride: number; verts: number }[] = []
        sceneRef.current?.traverse(o => { if (o.userData?.terrain) tiles.push({ name: o.userData.tile, stride: o.userData.stride, verts: (o as THREE.Mesh).geometry.getAttribute('position').count }) })
        return { near: DETAIL.near, tiles, rebuilds: { ...DETAIL.rebuilds } }
      },
      nearDetail: (on: boolean) => { DETAIL.near = on },
      setCam: (c: Partial<Cam>) => { if (camRef.current) camRef.current = { ...camRef.current, ...c } },
      top: () => { if (camRef.current) camRef.current = toggleTop(camRef.current, pr.current.heightAt) },
    }
    return () => { delete (window as unknown as { __builderFly?: unknown }).__builderFly }
  }, [])
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0 || pr.current.lockLook || pr.current.placing) return   // lock mode: the click locks (or, locked, the centre ray sculpts: Lock)
    e.stopPropagation(); painting.current = true; hover.current = { x: e.point.x, z: e.point.z }
    pr.current.onBegin(e.point.x, e.point.z)
  }
  const onMoveP = (e: ThreeEvent<PointerEvent>) => {
    if (locked) return   // locked: the pointer does not move; the crosshair is the target
    hover.current = { x: e.point.x, z: e.point.z }
    pr.current.onHover?.(e.point.x, e.point.z)
    if (painting.current) pr.current.onMove(e.point.x, e.point.z)
  }
  const waterY = p.tiles[0]?.waterY ?? 0, solids = useMemo(() => zonePartBoxes(p.parts ?? []), [p.parts])
  return (<>
    <Canvas camera={{ fov: 60, near: 0.5, far: 6000 }} gl={{ antialias: true }} onPointerLeave={() => { hover.current = null }} data-testid="builder-fly"
      onCreated={({ scene }) => { sceneRef.current = scene; scene.background = new THREE.Color(FLY_SKY); scene.fog = new THREE.Fog(FLY_SKY, FLY_FOG[0], FLY_FOG[1]) }}>
      {/* M319 (audit C1): the slopes' shape is the BAKED hillshade (fly-ground slopeShade, in the vertex colours); the scene light
          only adds a soft LOW key from the same north-west sun (35 deg up) over a bright sky fill. The first cut (key 1.25 over a
          0.55 fill) stacked a second shadow on the baked one and crushed shade faces to near black (builder-ground-check p10 7). */}
      <hemisphereLight args={['#ffffff', '#a3a798', 2.0]} />
      <directionalLight position={FLY_KEY} intensity={0.6} />
      <Rig heightAt={p.heightAt} focus={p.focus} camRef={camRef} pr={pr} walkRef={walkRef} />
      <Lock camRef={camRef} hover={hover} painting={painting} pr={pr} setLocked={setLocked} walkRef={walkRef} />
      <WalkTest camRef={camRef} walkRef={walkRef} setWalking={setWalking} heightAt={p.heightAt} place={p.place} solids={solids} glade={!!p.fixed} />
      <CostProbe sample={cost} />
      {p.tiles.map(t => <TileMesh key={t.name} t={t} deltas={p.deltas} rev={p.rev} tileRev={p.tileRev} heightAt={p.heightAt} onDown={onDown} onMoveP={onMoveP} grid={grid} />)}
      {/* the Glade (tiles with void) has no sea: its islands float in the cloud */}
      {p.tiles.some(t => t.wilds) && <group name="fly-wilds-water">{p.tiles.filter(t => t.wilds).map(t => { const tr = p.tileRev
        return <FlyWildsWater key={t.name} t={t} E={p.deltas(t.name)} water={p.deltas(WATER_PREFIX + t.name)} falls={p.deltas(FALLS_PREFIX + t.name)}
          wRev={tr ? `${tr(t.name)}:${tr(WATER_PREFIX + t.name)}:${tr(FALLS_PREFIX + t.name)}` : `${p.rev}`} /> })}</group>}
      {p.tiles.length > 0 && !p.tiles.some(t => t.noSea || t.wilds) && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[p.focus.x, waterY, p.focus.z]}><planeGeometry args={[3200, 3200]} /><meshLambertMaterial color="#3d6f99" transparent opacity={0.75} /></mesh>}
      {p.pool && <PoolWater heightAt={p.heightAt} rev={p.rev} />}
      {p.dashWater && <DashWater ground={p.dashWater.ground} water={p.dashWater.water} rev={p.rev} />}
      {p.dashSwim && <DashWater ground={p.dashSwim.ground} water={p.dashSwim.pool} rev={p.rev} tag="dashSwim" />}
      {p.gpaint && <PaintCells cells={p.gpaint.cells} rev={p.gpaint.rev} rgb={p.gpaint.rgb} />}
      {p.dpaint && <BorderCells cells={p.dpaint.cells} rev={p.dpaint.rev} rgb={p.dpaint.rgb} />}
      {!p.placing && !walking && <Cursor at={hover} radius={p.radius} heightAt={p.heightAt} />}
      {p.place && <PlaceLayer api={p.place} active={!!p.placing} heightAt={p.heightAt} rev={p.rev} label={labelTex} solids={solids} />}
      {p.fixed && <GladeDraft place={p.place} deltas={p.deltas} rev={p.rev} heightAt={p.heightAt} />}
      {p.overlay && <OverlayLayer overlay={p.overlay} heightAt={p.heightAt} rev={p.rev} />}
      {p.parts && <ZonePartsView parts={p.parts} />}
      {p.bores && p.bores.length > 0 && <BoreGuideView bores={p.bores} heightAt={p.heightAt} rev={p.rev} />}
      <ScaleAvatar heightAt={p.heightAt} focus={p.focus} waterY={p.tiles.some(t => t.noSea) ? undefined : waterY} />{/* M400 */}
    </Canvas>
    <CostMeter sample={cost} walking={walking} />
    <button type="button" data-testid="fly-grid" onPointerDown={e => e.preventDefault()} onClick={() => setGrid(g => !g)} title="the ground grid (32 m) and contour lines (10 m)" className={`absolute right-3 bottom-3 z-10 rounded border px-2 py-1 font-mono text-[11px] ${grid ? 'border-amber-300/70 bg-amber-300/20 text-amber-100' : 'border-white/20 bg-black/50 text-white/70'}`}>Grid (G)</button>
    {locked && <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" data-testid="fly-crosshair">
      <div className="absolute left-1/2 top-1/2 w-5 h-0.5 -translate-x-1/2 -translate-y-1/2 bg-white/90 mix-blend-difference" />
      <div className="absolute left-1/2 top-1/2 w-0.5 h-5 -translate-x-1/2 -translate-y-1/2 bg-white/90 mix-blend-difference" />
    </div>}
  </>)
}
