'use client'
// BETA M292 s1: THE GAME PLAYS A SAVED MOVE LOOK. use-casts.ts announces every cast that went off (`ather-cast`, { moveId });
// this hook (mounted by open-hands.tsx, which already owns the casting glove and the camera) looks the move up in the moves JSON
// the Move Workbench saves (move-fx.ts savedMoveFx) and fires its burst through the scene's ONE shared FX pool (fx-pool.ts):
// at the right glove ('hand'), or out along the aim ('target', AIM_DIST ahead of the eye).
// ★ A MOVE WITH NO SAVED ENTRY FIRES NOTHING NEW: the cast keeps exactly the flash it always had.
// window.__moveFx = { last, fired } for the checks (reading only).
import { useEffect } from 'react'
import * as THREE from 'three'
import { fxPoolFor } from './fx-pool'
import { keeperShapeAt, puffLineOf, savedMoveFx, shapeRadius, spiritCastsIn, isPlacedKeeper, heldDelay, lineOf, type CastLogEvent, type MoveFxEntry } from './move-fx'
import { lineAngleAcross, wallLineScale, wallLineSpots, type WallLine } from './wall-line'
import { EYE_STAND } from './locomotion'
import { shapeLayerFor } from './move-shape'
import { HF } from './hit-feel-fx'

export const CAST_EVENT = 'ather-cast'
/** where a 'target' move plays: this far along the aim (the bench's target dummy stands 6 m out) */
export const AIM_DIST = 6
/** `ride` (M442): this cast is a bolt the fight flies (combat-casts stepBolts): its look RIDES the bolt (playBoltLook), so the cast
 *  fires no burst out along the aim (a 'hand' look still flashes at the glove as it leaves) */
export interface CastEventDetail { moveId: string; ride?: boolean }
export const announceCast = (moveId: string, ride = false) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<CastEventDetail>(CAST_EVENT, { detail: { moveId, ...(ride ? { ride } : {}) } }))
}
/** M442 CAST BOLTS TRAVEL: the Wilds' combat layer calls this each frame for every cast bolt in flight (`land` false: a thin trail
 *  where the bolt IS, about every BOLT_TRAIL_S) and once where it arrives (`land` true: the full burst). The move's saved look; none
 *  saved = nothing (the layer's own streak still shows). */
let boltLook: ((moveId: string, id: number, x: number, y: number, z: number, land: boolean) => void) | null = null
export const playBoltLook = (moveId: string, id: number, x: number, y: number, z: number, land: boolean): void => boltLook?.(moveId, id, x, y, z, land)
export const BOLT_TRAIL_S = 0.05

type Last = { key: string; count: number; base: string; at: string; particles: number }
type KShape = { key: string; kind: string; radius: number; x: number; y: number; z: number }
type Held = { key: string; targeting: string; secs: number; x: number; y: number; z: number; t0: number; emits: number; live: boolean; pinned?: boolean
  /** M428 s2: a LINE wall's look lays out along the line (wall-line.ts), `spots` bursts a re-fire */
  line?: WallLine; spots?: number }
/** M428: the held LOCATION look now (one at a time), and the combat field's clock when a fight pins it (pinHeld) */
let heldNow: (Held & { left?: () => number; kick?: () => void }) | null = null
/** M428 LASTING WALLS: the Wilds' combat layer pins the held look of a just-cast location move to the WALL it placed: the look plays
 *  at the field's centre (the sim's aim point, not this view's estimate) and lasts as long as the field (`left` = combat seconds left),
 *  so the look and the effect start, stand and end together even when the combat clock lags the wall clock. */
export function pinHeld(moveId: string, x: number, y: number, z: number, left: () => number, line?: WallLine): boolean {
  const h = heldNow
  if (!h || !h.live || h.pinned || h.targeting !== 'location' || h.key !== `keeper:${moveId}`) return false
  h.x = x; h.y = y; h.z = z; h.left = left; h.pinned = true
  if (line) h.line = { ...line }   // M428 s2: the sim's own line (its angle, length, width), not this view's estimate
  h.kick?.()   // a burst at the wall at once, not at the next re-fire
  return true
}
/** M428 s3 WALL SYNC: a MATE's wall (heard on the Wilds socket, shared/wall-sync.ts) plays its move's saved look at the wall, laid
 *  along its line, re-firing on the wall's own clock (`left` = combat seconds left on THIS keeper's copy) until it ends. Many at once,
 *  each its own loop; never touches this keeper's own held look. false = no saved look for the move (the orange strip still shows). */
let wallLook: ((moveId: string, x: number, y: number, z: number, left: () => number, line?: WallLine) => boolean) | null = null
export const playWallLook = (moveId: string, x: number, y: number, z: number, left: () => number, line?: WallLine): boolean => wallLook?.(moveId, x, y, z, left, line) ?? false
type Remote = { key: string; x: number; z: number; line: WallLine | null; emits: number; live: boolean; spots: number }
type W = Window & { __moveFx?: { last: Last | null; fired: number; rides?: { trail: number; land: number }; held?: Held | null; keeperShapes?: number; keeperShape?: KShape | null; remote?: Remote[]; shapeLive?: () => { ring: boolean; dome: boolean; puffs: number; puff?: unknown }; spirit?: { seen: string[]; fired: number; last: Last | null; shapes?: number } } }

export function useMoveFx(scene: THREE.Scene, camera: THREE.Camera, hand: (out: THREE.Vector3) => THREE.Vector3) {
  useEffect(() => {
    const w = window as W
    w.__moveFx = w.__moveFx ?? { last: null, fired: 0 }
    const at = new THREE.Vector3(), fwd = new THREE.Vector3()
    // M426: a move saved as a LOCATION (on the ground at the aim point, where the game places it) or SELF effect with a duration
    // keeps re-firing its burst there for that many seconds (the cast.ts areaSecs it now carries: benchCastSpec). One at a time.
    let hold = 0
    const linger = (key: string, e: MoveFxEntry, id: string) => {
      if (hold) { clearInterval(hold); hold = 0 }
      if (heldNow) { heldNow.live = false; heldNow = null }   // M428: a new cast replaces the held look
      const t = e.targeting, secs = e.areaSecs
      if (!secs || (t !== 'self' && !(t === 'location' && isPlacedKeeper(key)))) return
      const spot = new THREE.Vector3()
      let line: WallLine | undefined
      if (t === 'location') {
        camera.getWorldDirection(fwd); const g = keeperShapeAt(id, camera.position, fwd, camera.position.y - EYE_STAND); spot.set(g.x, g.y + 0.1, g.z)
        const L = lineOf(key, e); if (L) line = { ang: lineAngleAcross(fwd.x, fwd.z), ...L }   // M428 s2: across the aim, as runCast lays it
      }
      const h: Held & { left?: () => number; kick?: () => void } = { key, targeting: t, secs, x: spot.x, y: spot.y, z: spot.z, t0: performance.now(), emits: 0, live: true, ...(line ? { line } : {}) }
      const st = w.__moveFx!; st.held = h; heldNow = h
      const every = Math.max(150, e.fx.life[1] * 600)   // a fresh burst before the last one has gone
      const fire = () => {
        const left = h.left ? h.left() : secs - (performance.now() - h.t0) / 1000   // M428: a pinned look runs on its wall's clock
        if (left <= 0) { clearInterval(hold); hold = 0; h.live = false; return }
        if (t === 'self') { hand(spot); h.x = spot.x; h.y = spot.y; h.z = spot.z }
        else spot.set(h.x, h.y, h.z)
        // M428: anchored at the placed spot (location) for the whole duration; a burst that would outlive it starts older, so the
        // look fades out with the wall (HELD_FADE_S) instead of hanging on for the preset's life
        const delay = heldDelay(e.fx.life[1], secs - left, secs)
        if (h.line) {   // M428 s2: a LINE wall: the look laid end to end along it, each burst fitted to the line's width
          const sc = wallLineScale(e.fx.spread[1], e.fx.floor, e.scale, h.line.w), pts = wallLineSpots(h.x, h.z, h.line)
          for (const q of pts) fxPoolFor(scene).emit(e.fx, { x: q.x, y: spot.y, z: q.z, scale: sc, sizeScale: e.scale * 0.08, delay, density: Math.min(1, 4 / pts.length + 0.25) })
          h.spots = pts.length
        } else fxPoolFor(scene).emit(e.fx, { x: spot.x, y: spot.y, z: spot.z, scale: e.scale, delay })
        h.emits++
      }
      h.kick = fire
      fire(); hold = window.setInterval(fire, every)
    }
    // M428 s3: a mate's wall, its own loop (all of them stop with this hook)
    const loops = new Set<number>()
    wallLook = (moveId, x, y, z, left, line) => {
      const key = `keeper:${moveId}`, e = savedMoveFx(key)
      if (!e) return false
      const st = w.__moveFx!, r: Remote = { key, x, z, line: line ? { ...line } : null, emits: 0, live: true, spots: 0 }
      st.remote = [...(st.remote ?? []), r].slice(-8)
      const secs = Math.max(0.1, left()), every = Math.max(150, e.fx.life[1] * 600)
      let t = 0
      const fire = () => {
        const l = left()
        if (l <= 0) { clearInterval(t); loops.delete(t); r.live = false; return }
        const delay = heldDelay(e.fx.life[1], secs - l, secs)
        if (r.line) {
          const sc = wallLineScale(e.fx.spread[1], e.fx.floor, e.scale, r.line.w), pts = wallLineSpots(x, z, r.line)
          for (const q of pts) fxPoolFor(scene).emit(e.fx, { x: q.x, y, z: q.z, scale: sc, sizeScale: e.scale * 0.08, delay, density: Math.min(1, 4 / pts.length + 0.25) })
          r.spots = pts.length
        } else fxPoolFor(scene).emit(e.fx, { x, y, z, scale: e.scale, delay })
        r.emits++
      }
      fire(); t = window.setInterval(fire, every); loops.add(t)
      return true
    }
    const trailAt = new Map<number, number>()
    boltLook = (moveId, id, x, y, z, land) => {
      const e = savedMoveFx(`keeper:${moveId}`); if (!e) return
      const now = performance.now() / 1000, st = w.__moveFx!, r = (st.rides ??= { trail: 0, land: 0 })
      if (land) { fxPoolFor(scene).emit(e.fx, { x, y, z, scale: e.scale }); r.land++; return }
      if (now - (trailAt.get(id) ?? -1) < BOLT_TRAIL_S) return
      trailAt.set(id, now); if (trailAt.size > 32) trailAt.delete(trailAt.keys().next().value!)
      fxPoolFor(scene).emit(e.fx, { x, y, z, scale: e.scale, density: 0.35 }); r.trail++
    }
    const on = (ev: Event) => {
      const id = (ev as CustomEvent<CastEventDetail>).detail?.moveId, ride = !!(ev as CustomEvent<CastEventDetail>).detail?.ride
      const key = `keeper:${id}`, e = id ? savedMoveFx(key) : null
      if (!e) return
      if (e.hit) HF.castMove(key, e.hit, e.dur)   // s2: its hits use its own saved hit feel while it plays
      if (e.at === 'hand') hand(at)
      else { camera.getWorldDirection(fwd); at.copy(camera.position).addScaledVector(fwd, AIM_DIST) }
      const pool = fxPoolFor(scene), p0 = pool.stats.particles
      if (!ride || e.at === 'hand') pool.emit(e.fx, { x: at.x, y: at.y, z: at.z, scale: e.scale, ...(e.areaSecs && (e.targeting === 'self' || (e.targeting === 'location' && isPlacedKeeper(key))) ? { delay: heldDelay(e.fx.life[1], 0, e.areaSecs) } : {}) })   // M428: never outlives a held effect
      const st = w.__moveFx!
      st.fired++; st.last = { key, count: e.fx.count, base: e.base, at: e.at, particles: pool.stats.particles - p0 }
      linger(key, e, id!)
      // M409 s2: a KEEPER move's shape (a cloud dome on Monsoon Veil / Hush, a ring on any AoE) stands on the ground at the cast's
      // aim point, at the move's own area (shapeRadius: Monsoon Veil's zone 3.5 m). A LOOK only: cast.ts owns the hide.
      if (e.shape) {
        camera.getWorldDirection(fwd)
        const g = keeperShapeAt(id!, camera.position, fwd, camera.position.y - EYE_STAND), r = shapeRadius(key, e.shape)
        const PL = puffLineOf(key, e)   // M443: puff + Line = the cloud laid along the line, across the aim (as runCast lays a line wall)
        const l = shapeLayerFor(scene); l.play(e.shape, g.x, g.y, g.z, r, undefined, PL ? { ang: lineAngleAcross(fwd.x, fwd.z), ...PL } : null)
        st.shapeLive = () => ({ ring: l.ring.visible, dome: l.dome.visible, puffs: l.dome.count, puff: l.puffNow })
        st.keeperShapes = (st.keeperShapes ?? 0) + 1; st.keeperShape = { key, kind: e.shape.kind, radius: r, x: g.x, y: g.y, z: g.z }
      }
    }
    window.addEventListener(CAST_EVENT, on)
    return () => { window.removeEventListener(CAST_EVENT, on); if (hold) clearInterval(hold); heldNow = null; for (const t of loops) clearInterval(t); loops.clear(); wallLook = null; boltLook = null }
  }, [scene, camera, hand])
}

/** s2: SPIRIT MOVES. The Clash ring (clash-ring.tsx) calls this every frame with the bout's growing engine log: each NEW spirit
 *  cast whose move has a saved entry fires its burst from her (`from(side)`), or on her foe for a 'target' move, through the
 *  ring scene's one shared pool. Unsaved moves fire nothing new. Returns the log length it has read up to.
 *  M409: an entry with a SHAPE also plays it on the floor (`ground` y): a RING on the foe when 'after beam', else where the burst
 *  plays; a DOME where the burst plays. Radius = move-fx shapeRadius (the move's engine area for a ring, where it has one). */
export function fireSpiritCasts(scene: THREE.Scene, log: readonly CastLogEvent[], read: number, at: (side: 0 | 1, out: THREE.Vector3) => THREE.Vector3, ground = 0): number {
  if (log.length <= read) return log.length
  const w = window as W
  const st = (w.__moveFx = w.__moveFx ?? { last: null, fired: 0 }).spirit ??= { seen: [], fired: 0, last: null }
  for (const c of spiritCastsIn(log, read)) {
    if (st.seen.length < 40) st.seen.push(c.key)
    const e = savedMoveFx(c.key); if (!e) continue
    const p = at(e.at === 'hand' ? c.side : ((1 - c.side) as 0 | 1), new THREE.Vector3())
    const pool = fxPoolFor(scene), p0 = pool.stats.particles
    pool.emit(e.fx, { x: p.x, y: p.y, z: p.z, scale: e.scale })
    st.fired++; st.last = { key: c.key, count: e.fx.count, base: e.base, at: e.at, particles: pool.stats.particles - p0 }
    if (e.shape) {
      const q = e.shape.kind === 'ring' && e.shape.afterBeam ? at((1 - c.side) as 0 | 1, new THREE.Vector3()) : p
      shapeLayerFor(scene).play(e.shape, q.x, ground, q.z, shapeRadius(c.key, e.shape))
      st.shapes = (st.shapes ?? 0) + 1
    }
  }
  return log.length
}
