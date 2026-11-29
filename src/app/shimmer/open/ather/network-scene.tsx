'use client'

// The path network, drawn (network.ts says where): a worn path ribbon over each loaded tile, the generated free-Moglin
// settlements (DUG, never built: canon, "free Moglins dig"; Tuckbank is tucked into a bank), and THE THISTLEDOWN FAIR's
// big top (RULED 11-17: a travelling fair of free Moglins; the tent's look is build, thistle purple and down-white).

import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Wilds } from './wilds'
import { pathsIn, PATH_W, fairDoor, FAIR_NAME, SEASON, type Network, type Settlement, type Fair } from './network'
import { folkOf, stillHome } from './settlement-folk'
import { loadVillage } from './moglins'
import { type Spot } from './folk-spots'
import { builtFolkSpots } from './settlement-lots'
import { burrfolkOf, stallSpot } from './burrfolk'
import { GLEANER_POST, BURR_CAMP, CAMP_LABEL, campStalls } from './gleaner'
import { SETTLERS, LAMPS, lampsLit } from './first-settlement'
import { ANGELICA_DESK } from './m70-alchemist'   // M70 s3
import { PieceBody } from './workshop'
import { loadTut } from './glade-tutorial'
import { SettlementBuildings } from './settlement-buildings'
import { GLADE_ID } from './moonwell-glade'
import { setMapSettlements } from './tile-picture'
import { MoglinModel, furOf } from '../shared/moglin-model'
import { groundMat, groundOrder } from '../shared/ground-layers'
import { atherRibbonsOn } from '../shared/road-ribbon'
import { tilePathRibbons } from './path-ribbons'
import { mergeStatic, staticMaterial, type MergedStatic, type StaticPart } from '../shared/static-merge'   // M293 s3
import { h01, settlementParts, stallParts, heapParts } from './settlement-props'

// ── the paths ────────────────────────────────────────────────────────────────────────────────────────────────────
const PATH_COLOUR = new THREE.Color('#c8b285'), PATH_EDGE = new THREE.Color('#a99467')
/** One tile's path pieces as a ribbon draped on the ground, in the TILE's local frame (it sits in the tile's group). */
// M58 (2): DEFAULT since 11-23 (?roads=legacy = the old strips) draws the paths as continuous ribbons (path-ribbons.ts): an edge pass under a surface pass, so
// junctions read clean and a path never breaks at a tile seam; layered materials forced on with it (ground-layers.ts)
const RIBBONS = atherRibbonsOn()
// check-only: which Ather path drawing this page chose (scripts/ather-paths-shot.mts asserts it)
if (typeof window !== 'undefined') (window as unknown as { __atherRoads?: string }).__atherRoads = RIBBONS ? 'ribbon' : 'legacy'
const RIBBON_PASSES = [{ key: 'edge', layer: 'edge', col: '#a99467' }, { key: 'surf', layer: 'path', col: '#c8b285' }] as const
function TilePathRibbons({ net, W, off }: { net: Network; W: Wilds; off: { x: number; z: number } }) {
  const geos = useMemo(() => {
    const r = tilePathRibbons(net, off, W.meta.sizeX / 2, W.meta.sizeZ / 2, W.heightAt)
    if (!r) return null
    return RIBBON_PASSES.map(p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(r[p.key], 3)); g.computeVertexNormals(); return g })
  }, [net, W, off.x, off.z])
  useEffect(() => () => geos?.forEach(g => g.dispose()), [geos])
  if (!geos) return null
  return <>{RIBBON_PASSES.map((p, k) => <mesh key={p.key} geometry={geos[k]} renderOrder={groundOrder(p.layer, true)}><meshLambertMaterial color={p.col} side={THREE.DoubleSide} {...groundMat(p.layer, undefined, true)} /></mesh>)}</>
}

export function TilePaths(props: { net: Network; W: Wilds; off: { x: number; z: number } }) {
  return RIBBONS ? <TilePathRibbons {...props} /> : <TilePathStrips {...props} />
}
function TilePathStrips({ net, W, off }: { net: Network; W: Wilds; off: { x: number; z: number } }) {
  const geo = useMemo(() => {
    const hx = W.meta.sizeX / 2, hz = W.meta.sizeZ / 2
    const lines = pathsIn(net, off.x - hx, off.z - hz, off.x + hx, off.z + hz, 2)
    if (!lines.length) return null
    const pos: number[] = [], col: number[] = [], idx: number[] = []
    for (const L of lines) {
      const base = pos.length / 3
      for (let k = 0; k < L.length; k++) {
        const [x, z] = L[k], [px, pz] = L[Math.max(0, k - 1)], [nx, nz] = L[Math.min(L.length - 1, k + 1)]
        let tx = nx - px, tz = nz - pz; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l
        const w = PATH_W / 2 * (0.9 + 0.2 * Math.sin(k * 0.37))   // a worn path wanders in width
        // THREE points across, not two (BETA M18): the sculpted ground is not flat across a path on a 4 m grid, and where it
        // bulges (an embankment's crown) it poked through a two-point ribbon as faint lines across the path (hub, 11-18)
        for (const side of [-1, 0, 1]) {
          const lx = x - off.x - tz * w * side, lz = z - off.z + tx * w * side
          pos.push(lx, W.heightAt(lx, lz) + 0.12, lz)   // 12 cm: at 6 the ribbon z-fought the ground past ~50 m (M18 shots)
          const c = side < 0 ? PATH_EDGE : PATH_COLOUR; col.push(c.r, c.g, c.b)
        }
        if (k) { const a = base + (k - 1) * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4) }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx); g.computeVertexNormals()
    return g
  }, [net, W, off.x, off.z])
  // M9 (11-22): a geometry passed as a prop is never disposed by R3F; every Wilds arrival remounts each tile's paths, so
  // without this the renderer's binding cache kept every old copy (the heap diff's --trips run: ~35 per trip)
  useEffect(() => () => geo?.dispose(), [geo])
  if (!geo) return null
  return <mesh geometry={geo} renderOrder={groundOrder('path')}><meshLambertMaterial vertexColors side={THREE.DoubleSide} {...groundMat('path', { factor: -4, units: -4 })} /></mesh>
}

// ── a settlement: a grassy knoll dug with round doors, a well, a signpost, lanterns ────────────────────────────────
const MERGED = new Map<string, MergedStatic[]>()   // per settlement id / prop name, built once (a few KB each, never freed)
const mergedOnce = (key: string, parts: () => StaticPart[]) => { let m = MERGED.get(key); if (!m) { m = mergeStatic(parts()); MERGED.set(key, m) } return m }
function Merged({ m }: { m: MergedStatic[] }) {
  return <>{m.map(x => <mesh key={x.key} geometry={x.geo} material={staticMaterial(x.kind)} />)}</>
}
function SettlementModel({ s, y }: { s: Settlement; y: number }) {
  const turn = h01(s.id, 2) * Math.PI * 2
  return (
    <group position={[s.x, y, s.z]} rotation-y={turn}>
      <Merged m={mergedOnce(`settlement:${s.id}`, () => settlementParts(s.id))} />
    </group>
  )
}
export function Settlements({ net, loaded }: { net: Network; loaded: (x: number, z: number) => number | null }) {
  return <>
    {net.settlements.map(s => { const y = loaded(s.x, s.z); return y === null || s.id === GLADE_ID ? null : <SettlementModel key={s.id} s={s} y={y} /> })}   {/* the Glade is the pool + Greg's home, not a knoll (moonwell-glade.ts) */}
    <SettlementBuildings net={net} loaded={loaded} />
    <SettlementFolk net={net} loaded={loaded} />
    <BurrCamp loaded={loaded} />
  </>
}

// ── THE FOLK, standing in their settlements (BETA M19, Alex 11-18) ───────────────────────────────────────────────────
/** where the keeper is (the first-person camera), for the talk's "nearest Moglin" (use-folk-talk.tsx); written each frame */
export const keeperNow = { x: 0, z: 0 }
/** settlements within this of the keeper mount their Moglins; the rest draw no rigs (11 x 5 never all live) */
export const FOLK_DRAW_R = 110
/** the Moglins drawn right now, world spots (checks + the talk read it): settlement id -> its home folk's spots */
export const folkDrawn = new Map<string, Spot[]>()
/** M112: the Burrfolk stalls drawn right now: settlement id -> the stall-keeper's spot + name (the page aims E at it; checks read it) */
export const stallDrawn = new Map<string, Spot & { name: string }>()

/** M112 s2 (Magii #16993): Gleaner's post stood for the OWNER only until M70. M70 s1 ships the first settlement, and the post
 *  is its stall (shimmer-folds-settlements.md: Gleaner at the first settlement): on for every keeper. `on` is read by the E pick. */
export const gleanerPost = { on: true }
const useGleanerPost = () => gleanerPost.on

/** M128 s2: folk of a lost settlement standing at another (the page sets it; empty = nobody): host settlement id -> spots */
export const refugeeDrawn: { at: (s: Settlement) => readonly Spot[] } = { at: () => [] }

function SettlementFolk({ net, loaded }: { net: Network; loaded: (x: number, z: number) => number | null }) {
  const postOn = useGleanerPost()
  const places = useMemo(() => (postOn ? [...net.settlements, GLEANER_POST] : net.settlements), [net, postOn])
  useEffect(() => { setMapSettlements(net.settlements) }, [net])   // the maps draw them (tile-picture.ts)
  const [near, setNear] = useState<string[]>([])
  const [villageRev, setVillageRev] = useState(0)
  // M39: a Glade blueprint landing moves that lot's Moglin to the building's door: re-place the folk
  useEffect(() => { const on = () => setVillageRev(n => n + 1); window.addEventListener('glade-blueprints', on); window.addEventListener('settlement-blueprints', on); return () => { window.removeEventListener('glade-blueprints', on); window.removeEventListener('settlement-blueprints', on) } }, [])
  const acc = useRef(0)
  useFrame(({ camera }, dt) => {
    keeperNow.x = camera.position.x; keeperNow.z = camera.position.z
    acc.current += dt; if (acc.current < 1) return
    acc.current = 0
    const ids = places.filter(s => Math.hypot(s.x - camera.position.x, s.z - camera.position.z) < FOLK_DRAW_R && loaded(s.x, s.z) !== null).map(s => s.id)
    setNear(cur => (cur.join() === ids.join() ? cur : ids))
    setVillageRev(v => v + 1)   // a recruit happens in the talk: re-read who is still home once a second
  })
  const village = useMemo(() => loadVillage(), [villageRev])   // eslint-disable-line react-hooks/exhaustive-deps
  const drawn = useMemo(() => {
    const out: { s: Settlement; spots: Spot[]; stall: (Spot & { name: string }) | null }[] = []
    for (const id of near) {
      const s = places.find(x => x.id === id); if (!s) continue
      const all = folkOf(s, SEASON), home = new Set(stillHome(all, village).map(f => f.id))
      const b = burrfolkOf(s, SEASON, all)
      out.push({ s, spots: [...builtFolkSpots(s, all, SEASON).filter(p => home.has(p.id)), ...refugeeDrawn.at(s)], stall: b ? { id: b.id, name: b.name, ...stallSpot(s) } : null })   // laid out over ALL, so a recruit never shuffles the rest
    }
    return out
  }, [near, places, village])
  const key = drawn.map(d => `${d.s.id}:${d.spots.map(p => `${p.id}@${p.x.toFixed(1)},${p.z.toFixed(1)}`).join('.')}`).join('|')   // M39: positions too (a blueprint moves a Moglin to its door with the same ids; the probe went stale)
  useEffect(() => {
    folkDrawn.clear(); for (const d of drawn) folkDrawn.set(d.s.id, d.spots)
    stallDrawn.clear(); for (const d of drawn) if (d.stall) stallDrawn.set(d.s.id, d.stall)
    ;(window as unknown as { __folk?: unknown }).__folk = { drawn: () => Object.fromEntries(folkDrawn), stalls: () => Object.fromEntries(stallDrawn), camp: () => ({ ...BURR_CAMP, label: CAMP_LABEL, stalls: campStalls().length, drawn: campDrawn.y }), gleanerPost: () => gleanerPost.on, keeper: () => ({ ...keeperNow }), mapSettlements: () => net.settlements.length }
  }, [key])   // eslint-disable-line react-hooks/exhaustive-deps
  return <>{drawn.map(d => { const p = d.stall, y = p ? loaded(p.x, p.z) : null; return p && y !== null ? <BurrStall key={p.id} x={p.x} y={y} z={p.z} yaw={p.yaw} id={p.id} /> : null })}{drawn.flatMap(d => d.spots.map((p, k) => {
    const y = loaded(p.x, p.z)   // the ground's height HERE, asked at draw (M18 reshapes ground near paths)
    return y === null ? null : (
      <group key={p.id} position={[p.x, y, p.z]} rotation-y={p.yaw}>
        <MoglinModel build="chibi" action="idle" tone={furOf(p.id)} seed={k * 1.7 + d.s.x * 0.01} />
      </group>
    )
  }))}</>
}

// ── M112: a Burrfolk's stall (canon: a plank on two stumps, the Moglin behind it with a pack nearly as big as they are,
// bundles tied to bundles; batch 11-23b D1's scene). Blockout, built from primitives like the settlements.
function BurrStall({ x, y, z, yaw, id }: { x: number; y: number; z: number; yaw: number; id: string }) {
  return (
    <group position={[x, y, z]} rotation-y={yaw}>
      <Merged m={mergedOnce('stall', stallParts)} />
      <group position={[0, 0, -0.1]}>
        <MoglinModel build="chibi" action="idle" tone={furOf(id)} seed={x * 0.01} />
      </group>
    </group>
  )
}

// ── M112 s2: THE BURRFOLK CAMP (gleaner.ts says where): three stalls round a heap of packs, for every keeper. Blockout. ──
/** the camp as drawn right now (y = the ground under its middle; null = its tile is not loaded) */
export const campDrawn: { y: number | null } = { y: null }
function BurrCamp({ loaded }: { loaded: (x: number, z: number) => number | null }) {
  const [y, setY] = useState<number | null>(null)
  const acc = useRef(1)
  useFrame((_, dt) => { acc.current += dt; if (acc.current < 1) return; acc.current = 0; const v = loaded(BURR_CAMP.x, BURR_CAMP.z); campDrawn.y = v; setY(cur => (cur === v ? cur : v)) })
  if (y === null) return null
  return <>
    <group position={[BURR_CAMP.x, y, BURR_CAMP.z]}>
      {/* the heap of packs in the middle: bundles tied to bundles */}
      <Merged m={mergedOnce('camp-heap', heapParts)} />
    </group>
    {campStalls().map(s => { const gy = loaded(s.x, s.z); return gy === null ? null : <BurrStall key={s.id} x={s.x} y={gy} z={s.z} yaw={s.yaw} id={s.id} /> })}
  </>
}

// ── the big top ──────────────────────────────────────────────────────────────────────────────────────────────────
const THISTLE = new THREE.Color('#8a5aa8'), DOWN = new THREE.Color('#f3ecdf')
/** striped by panel: a cone or a cylinder whose faces alternate thistle and down */
function striped(geo: THREE.BufferGeometry, panels: number): THREE.BufferGeometry {
  const g = geo.toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3
    const k = Math.floor(((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2)) * panels) % 2, c = k ? THISTLE : DOWN
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (i + v) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals()
  return g
}
function Tent({ r, wall, peak, panels = 24 }: { r: number; wall: number; peak: number; panels?: number }) {
  const g = useMemo(() => ({
    wall: striped(new THREE.CylinderGeometry(r, r, wall, panels * 2, 1, true), panels),
    roof: striped(new THREE.ConeGeometry(r * 1.08, peak - wall, panels * 2, 1, true), panels),
  }), [r, wall, peak, panels])
  useEffect(() => () => { g.wall.dispose(); g.roof.dispose() }, [g])   // M9: prop geometry, R3F never disposes it
  return (
    <group>
      <mesh geometry={g.wall} position-y={wall / 2}><meshLambertMaterial vertexColors side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.roof} position-y={wall + (peak - wall) / 2}><meshLambertMaterial vertexColors side={THREE.DoubleSide} /></mesh>
      <mesh position-y={peak + 1.4}><cylinderGeometry args={[0.12, 0.12, 2.8, 6]} /><meshLambertMaterial color="#6b4a30" /></mesh>
      <mesh position={[0.8, peak + 2.3, 0]}><planeGeometry args={[1.6, 0.8]} /><meshLambertMaterial color="#c9a2e0" side={THREE.DoubleSide} /></mesh>
    </group>
  )
}
/** BETA M233 s1: the contest's word on a banner board beside each tent's door (a canvas texture: no font fetch) */
function TentSign({ word }: { word: string }) {
  const tex = useMemo(() => {
    if (typeof document === 'undefined') return null
    const c = document.createElement('canvas'); c.width = 256; c.height = 96
    const g = c.getContext('2d'); if (!g) return null
    g.fillStyle = '#f3ecdf'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#8a5aa8'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 86)
    g.fillStyle = '#4a2a5e'; g.font = 'bold 58px Georgia, serif'; const w = g.measureText(word.toUpperCase()).width; if (w > 228) g.font = `bold ${Math.floor(58 * 228 / w)}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word.toUpperCase(), 128, 52)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [word])
  useEffect(() => () => tex?.dispose(), [tex])
  return (
    <group>
      {[-1.5, 1.5].map(x => <mesh key={x} position={[x, 1.4, 0]}><cylinderGeometry args={[0.08, 0.1, 2.8, 5]} /><meshLambertMaterial color="#6b4a30" /></mesh>)}
      <mesh position={[0, 2.5, 0]}><planeGeometry args={[3.4, 1.28]} /><meshBasicMaterial map={tex ?? undefined} color={tex ? '#ffffff' : '#f3ecdf'} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    </group>
  )
}
export function BigTop({ fair, y, sign }: { fair: Fair; y: number; sign?: string }) {
  const bunting = useMemo(() => Array.from({ length: 16 }, (_, k) => k), [])
  const d = fairDoor(fair)
  return (
    <group>
      <group position={[fair.x, y, fair.z]} rotation-y={fair.yaw}>
        <Tent r={13} wall={5.5} peak={15} />
        {/* the door: a dark mouth under a striped awning, facing the path */}
        <mesh position={[0, 2.2, 13.05]}><planeGeometry args={[4.2, 4.4]} /><meshBasicMaterial color="#2a1f2e" /></mesh>
        <mesh position={[0, 4.7, 14.2]} rotation-x={-0.5}><planeGeometry args={[5.4, 2.6]} /><meshLambertMaterial color="#8a5aa8" side={THREE.DoubleSide} /></mesh>
        {/* two small tents: the trader's stall (canon: the 08-13 trader rides with the fair) and the troupe's */}
        <group position={[-19, 0, 4]}><Tent r={4} wall={2.4} peak={6.5} panels={10} /></group>
        <group position={[18, 0, -3]}><Tent r={4.5} wall={2.6} peak={7} panels={10} /></group>
        {sign && <group position={[6.2, 0, 16.5]}><TentSign word={sign} /></group>}
        {/* bunting from the peak out to six stakes */}
        {[0, 1, 2, 3, 4, 5].map(i => {
          const a = (i / 6) * Math.PI * 2 + 0.3, sx = Math.sin(a) * 24, sz = Math.cos(a) * 24
          return (
            <group key={i}>
              <mesh position={[sx, 1.5, sz]}><cylinderGeometry args={[0.08, 0.1, 3, 5]} /><meshLambertMaterial color="#6b4a30" /></mesh>
              {bunting.map(k => {
                const t = (k + 0.5) / bunting.length, px = sx * t, pz = sz * t, py = 15 + (3 - 15) * t - Math.sin(t * Math.PI) * 2.2
                return <mesh key={k} position={[px, py - 0.25, pz]} rotation-y={a}><coneGeometry args={[0.32, 0.55, 3]} /><meshLambertMaterial color={k % 3 === 0 ? '#e7c766' : k % 3 === 1 ? '#8a5aa8' : '#f3ecdf'} /></mesh>
              })}
            </group>
          )
        })}
      </group>
      {/* lanterns either side of the door's walk */}
      {[-1, 1].map(side => (
        <group key={side} position={[d.x + Math.cos(fair.yaw) * 3.2 * side, y, d.z - Math.sin(fair.yaw) * 3.2 * side]}>
          <mesh position-y={1.2}><cylinderGeometry args={[0.06, 0.06, 2.4, 5]} /><meshLambertMaterial color="#6b4a30" /></mesh>
          <mesh position-y={2.5}><sphereGeometry args={[0.24, 8, 6]} /><meshLambertMaterial color="#ffe6a6" emissive="#ffcf6a" emissiveIntensity={1} /></mesh>
        </group>
      ))}
    </group>
  )
}
export { FAIR_NAME }

// ── M70 s1: THE FIRST SETTLEMENT (first-settlement.ts says where): Chamomile, Borage, Feverfew, Angelica round the arrival, and
// lamps along the two paths, dark while the big one stands, lit once it is down (the tutorial save, re-read once a second). ──
/** what the settlement draws right now (the check reads it): y = ground at the middle, null = not loaded */
export const settlementDrawn: { y: number | null; lit: boolean } = { y: null, lit: false }
export function FirstSettlement({ loaded }: { loaded: (x: number, z: number) => number | null }) {
  const [st, setSt] = useState<{ y: number | null; lit: boolean }>({ y: null, lit: false })
  const acc = useRef(1)
  useFrame((_, dt) => {
    acc.current += dt; if (acc.current < 1) return; acc.current = 0
    const y = loaded(SETTLERS[0].x, SETTLERS[0].z), lit = lampsLit(loadTut())
    settlementDrawn.y = y; settlementDrawn.lit = lit
    setSt(cur => (cur.y === y && cur.lit === lit ? cur : { y, lit }))
  })
  useEffect(() => { (window as unknown as { __settlement?: unknown }).__settlement = () => ({ ...settlementDrawn, settlers: SETTLERS.map(s => s.id), lamps: LAMPS.length }) }, [])
  if (st.y === null) return null
  return <>
    {SETTLERS.map((p, k) => { const y = loaded(p.x, p.z); return y === null ? null : (
      <group key={p.id} position={[p.x, y, p.z]} rotation-y={p.yaw}>
        <MoglinModel build="chibi" action="idle" tone={furOf(`m70:${p.id}`)} seed={k * 2.3} />
      </group>) })}
    {(() => { const y = loaded(ANGELICA_DESK.x, ANGELICA_DESK.z); return y === null ? null : (   // M70 s3: Angelica's Desk (the game's Alchemy Desk)
      <group position={[ANGELICA_DESK.x, y, ANGELICA_DESK.z]} rotation-y={ANGELICA_DESK.yaw}><PieceBody item="alc_desk" /></group>) })()}
    {LAMPS.map((l, k) => { const y = loaded(l.x, l.z); return y === null ? null : (
      <group key={k} position={[l.x, y, l.z]}>
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.06, 0.08, 1.8, 6]} /><meshLambertMaterial color="#5b4630" /></mesh>
        <mesh position={[0, 1.95, 0]}><boxGeometry args={[0.3, 0.34, 0.3]} /><meshLambertMaterial color={st.lit ? '#ffd27a' : '#4a4a48'} emissive={st.lit ? '#ffb347' : '#000000'} emissiveIntensity={st.lit ? 1.2 : 0} /></mesh>
      </group>) })}
  </>
}
