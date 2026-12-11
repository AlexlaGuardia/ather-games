'use client'

// The Wilds' combat, drawn and driven: reads the camera (the keeper's eye), fires on mouse-down under pointer lock,
// steps combat.ts, and draws Hollows, rounds and grey matter. The rules are in combat.ts; this is the glue.

import { frameStats } from '../shared/keeper-look'
import { getLook } from '../shared/look-store'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { savedMoveFx, benchCastSpec } from '../shared/move-fx'   // M407 s4: a held field's dome = the move's saved shape
import { castForMove } from '../../play3d/cast'   // M453 check hook (__fight.castNow)
import { shapeLayerFor } from '../shared/move-shape'
import { segmentHit } from './obstacles'   // M435 check hook
import { setSolidWalls, noteKeeperAt, slabOfField, solidWalls, SLAB_SINK, type Slab } from '../shared/solid-wall'   // M435: a SOLID line wall stands as cover
import { pinHeld, playWallLook, playBoltLook } from '../shared/move-fx-view'   // M428: a lasting wall's look plays at the wall, for as long as it stands
import { boltColourOf } from './bolt-look'   // M442 s2: a flying bolt's streak is the move's own colour
import { WALL_KIND, encodeWall, decodeWall, wallKey, isOwnWall, lateSends, WALL_BREAK_KIND, encodeWallBreak, wallOfBreak, loadOf } from '../shared/wall-sync'   // M428 s3: walls cross the Wilds socket
import type { DomeShape } from '../shared/move-shape-core'
import * as THREE from 'three'
import { RANGE_GUNS, type RangeGun } from '../shared/gunplay'
import { roundLook, streakOf } from '../shared/round-look'   // M177
import { dialedGun, noteCycle } from '../shared/fp-gun'
import { armedGun, sigilKey } from '../shared/gun-sigil'   // M93 s4: the fitted sigil tunes the drawn gun
import { useLoadout } from '../shared/loadout'
import { useBirth } from '../birth-gate'
import { weaponDef } from '../../engine/weapons'
import { wornBubble } from '../shared/bubble-view'   // BETA M451: the bubble around me takes a blow first (combat.ts hurtKeeper)
import { hurtKeeper, strayGround } from './combat'   // M451 check hook (__fight.blow)
import { groundEntry, sees, BODY_Y, BODY_R } from './combat'   // BETA M459 s3: the aim assist's line of sight + body
import { setAssistSource } from '../shared/aim-assist'   // BETA M459 s3: the pad's aim assist reads the Hollows from here
import { newCombat, stepCombat, punchHollow, applyNetHit, remoteH, takeNetHurts, skinOf, fire, reload, populate, revive, spawnHollow, spawnCrawler, SETTLE, topUpDue, HEAD_Y, fxOn, SHAMBLER, FLOATER, POOLER, poolerScale, type Combat, type Terrain, type CombatEvent, type Hollow, type HollowKind, stepTrigger, dropBurst, swapGun, stepAway, canReload, heldGun, M151, groupPack } from './combat'
import { nestRaise, type LostGround } from './lost-grounds'   // BETA M384 s1
import { live as liveSolids } from './dynamic-solids'
import { noteCombat } from '../shared/idle-mode'
import { noteHollowNear, SKIT } from '../shared/idle-skits'   // M126 s2
import { newSpiritFight, setLiveFight, stepSpirits, healthOf, noteKeeper, FIGHT, type SpiritFight } from '../shared/spirit-fight'   // M127 s1
import { liveSpirits, followIds } from './spirit-follow'
import { setAimSource } from '../shared/party-ping'   // BETA M364 s1: Hollows are aim-ping targets
import { runCast, stepBolts, stepSticks, stepFields, stepPieces, channelAim, type ChannelRun, type CastHit } from './combat-casts'
import type { CastSpec } from '../../play3d/cast'
import { touch } from '../shared/touch'
import { wakeChampion, tellOf, CHAMP, champChunk, hurtChampion, thereAt, champRemote, allChamps, wakeBeside, dropChamp, champDims, barOf, type Champion } from './champion'
import { CHAMP2, tremorM, lungeFlash } from './champ2'   // BETA M357 s1: the reworked champion, ?champ2=1
import { moundHidden } from './champion-body'   // BETA M357 ooze: the node rock sinks under the champion's pool
import { startCrumble } from './champ-crumble'
import { sendKick, encodeKick, decodeKick } from './champ-moves'   // BETA M357 s3: knockback to the walker / on the hurt row
import { VolleyMarks } from './volley-marks'   // BETA M357 s3: where the champion's lobbed globs land
import { formScale, lurchSwell } from './hollows2'   // BETA M358 s3: a fused brood's form + its lurch
import { hollowTestN, newTestStats, noteSim, testTopUp, holdKeeper, pct, unpaid } from './hollow-test'   // BETA M361: ?hollowtest=N stress flag (off by default)
import { spawnFeelOf, newSpawnFeel, noteFeet, stepSpawnFeel, readout as spawnFeelReadout, type SpawnFeelState } from './spawn-feel'   // BETA M363: ?spawnfeel=1 spawn-feel flag (off by default)
import { Champ2Bodies } from './champion-view'   // BETA M357 model s2: the mantle (C) behind ?champ2=1
import { InfectMask, CrumbleWrap, CrumbleBits, infectionProbe } from './champ-crumble-view'   // M252
import { WAKE_R, STRAY_R, type WildsNode } from './nodes'
import { playShot, playEmpty, playReload } from '../shared/gun-sound'
import { HF, HitFeelLayer, flashMesh } from '../shared/hit-feel-fx'   // BETA M291 hit feel
import { play as sfx } from '../shared/sfx'   // M36 batch 2: Hollow sounds (proposed = silent until Alex's yay)
import { setAmmoFeed } from '../shared/morel'
import { openNet, openPeers } from '../shared/open-mp'
import { partyHost, partyOrder } from '../shared/party-host'
import { ZSNAP_KIND, ZHAND_KIND, ZSNAP_MAX, decodeRows, encodeRows, encodeZoneSnap, applyRows, settleRunners, inMyZones, withMine, hitsByRunner, enterBubbles, leaveBubbles, type ZRow, type ZHollow } from '../shared/zone-fight'   // BETA M348 s3: each zone owner runs its zones' Hollows (?bubbles=1)
import { ZOUT_KIND, CHAMPS_MAX, hearChamp, stepChamps, wakeInMyZones, takeOutcome, newTomb, type Champs } from '../shared/zone-champ'   // BETA M348 s4: one champion per zone, outcomes to the world host
import { roofGeo, roofFree, roofUnder, topUpRoof, dropFarRoof, withoutRoof, newRoofFill, roofMine, roofAll, type RoofZone } from '../shared/zone-roof'   // M360 s2: the tower roof, its own zone (?tower=1)
import { roofBossId, isRoofBoss, roofBossSpot, stepRoofBoss, newRoofBossBook, type RoofStep } from '../shared/roof-boss'   // M360 s5: the rooftop boss graybox
import { ZONE_KIND, BOOK_SETTLE_MS, BOOK_SETTLE_FRAMES, newBook, hearClaim, tickBook, zonesOf, zoneAt } from '../shared/zone-owner'   // BETA M348 s2: the zone book, ?bubbles=1, watch only
import { FLAGS_KIND, localFlags, encodeFlags, decodeFlags, newFlagBox, tickFlags } from '../shared/party-flags'   // world-flagsync 12-01: a party fights under the host's flags
import { NET_HIT_MAX, CHAMP_ID, encodeChamp, DOWN_AGAIN, DOWN_KIND, HAND_KIND, HAND_MS, applyChamp, nodeToWake, offFight, settledMates, believeDown, champNetHit, encodeHand, shownOf, takeHand, type HitBudget, type Shown } from '../shared/fight-share'   // BETA M156 s3
import { sharing, encodeSnap, applySnap, SNAP_KIND, SNAP_HZ, HIT_KIND, KILL_KIND, encodeHits, decodeHits, newDrops, decodeKills, layDrop, HURT_KIND, encodeHurt, decodeHurt, type Snap, type HitRow, type KillRow } from '../shared/fight-share'   // BETA M28 shared fights   // M33: Morel's bubble reads the gun straight from here
import { goopMaterial, sharedGoop, groundEnv, releaseGroundEnvs, borrowedGround, greyAt, greyStep, BORROW } from './hollow-goop'
import { sprout, poseSprout, lumpyGeometry, type SproutKind } from './hollow-body'   // M34: Alex's pick A, the rooted sprout (the Pooler)
import { makeWalker, poseWalker, spillGeometry, walkerGeometry, WALKER_CORE } from './walker-body'   // M163 s1   // M34: no light of its own; borrows the ground
import { poseFlit, flitMats, flitGeometry, geoTris, wingLift, FLIT, FLIT_HIT_R, type FlitPose } from './flit-body'   // M120 s3: the floater's own body
import { borrowedSky } from '../../voxel3d/sky-env'
import { takePunch, noteBoop } from '../shared/boop'   // M232
import { FogCull } from '../shared/fog-cull-group'   // M293 s5
import { dripsGeometry } from './node-mound-parts'
import { rootwalkersOn, newRoots, ROOT, offEdge, rimAt, rimNear, inward as rimInward, RIM } from './rootwalkers'   // BETA M131 s1 (?rootwalkers=1): the ring mob
import { RootwalkerBody, RootSettles } from './rootwalker-body'   // BETA M131 s2: body C's model (the graybox stays its fallback)
import { VineBody, RollerBody } from './rootwalker-variants'   // BETA M131 s2b: the variants' graybox bodies
const rootKey = (m: { v?: string }) => m.v ? 'root-' + m.v : 'root'   // M131 s2b: a variant is drawn as its own body
import { dayProgress, daylight } from '../../engine/day-cycle'
import { cityStrayTarget, inCity, cityNearCount, cityStreet, CITY_NEAR_R0, CITY_NEAR_R1, type City } from './city'   // M360 s12: more strays in the city (s12b: the extras near, in its streets)
import { activeArena, arenaRound, arenaBolt, keeperAt, takeKeeperBlows, takeKeeperMend, takeKeeperPressure } from './crucible-pvp'   // BETA M493 s5 (+s12 pressure)

export interface CombatHud {
  hp: number; maxHp: number; ammo: number; clip: number; reloading: boolean; reloadable: boolean; hurtAt: number; hitAt: number; gun: string
  /** the trigger is held on a drawn gun (BETA M33: Morel's ammo bubble shows while it is) */
  firing?: boolean
  /** The node champion's bars, when one is up: bar 0..2 is the one being worn down. */
  champ: { bar: number; hp: number; barHp: number; bars: number; open: boolean } | null
  /** M59 THE MANA SKIN: the shell of the field holding the keeper (0 / 0 = none), and when it last popped (performance.now()/1000) */
  skin?: number; skinMax?: number; skinPopAt?: number
  /** M351 s3: Hollows within ENGAGED_R of the keeper that are not wandering (on you: the walkthrough holds its lock) */
  engaged?: number
}

const ENGAGED_R = 30   // M351 s3: a Hollow this close and not wandering = a fight is on (no walkthrough lock)
const EYE = 1.62   // locomotion eye height over the feet (approx; damage only needs the feet)

/** The light a cast leaves under a Hollow it holds (the Hollow itself stays colourless goop): one colour per effect,
 *  the strongest first. */
function fxTint(h: Hollow | undefined): string | null {
  if (!h?.fx) return null
  if (fxOn(h, 'rooted')) return '#d9a441'
  if (fxOn(h, 'blinded')) return '#f4efc8'
  if (fxOn(h, 'disarmed')) return '#b48be0'
  if (fxOn(h, 'slowed')) return '#7fc7ea'
  if (fxOn(h, 'burning')) return '#ef7a3c'
  if (fxOn(h, 'staggered') || fxOn(h, 'vulnerable')) return '#e7e2d4'
  return null
}
const PUDDLE = '#55585b', SPILL_TONE = '#17181b'   // M163: a Walker's own puddle is its own near-black

/** BETA M34 (shared by every look option, docs/looks/hollows.html): what a Hollow's surface borrows. `groundAt` = the biome
 *  colour under a point (the page's Wilds); `nodes` = the infected nodes (the drain). Read through a ref so bodies never re-render. */
export interface GoopWorld { groundAt: (x: number, z: number) => string; nodes: readonly { x: number; z: number }[] }
const GRASS = '#9cc46a'

/** One Hollow's goop material, re-aimed at the ground under it every half second (a cached env per ground colour), its
 *  borrow scaled by the hour. emissive stays BLACK, always: Alex dropped the white hit flash (M34, 11-19). */
function useGoop(c: React.MutableRefObject<Combat>, id: number, world: React.MutableRefObject<GoopWorld>) {
  const mat = useMemo(() => goopMaterial(), [])
  const next = useRef(0), key = useRef('')
  useEffect(() => () => mat.dispose(), [mat])
  useFrame(({ clock }) => {
    const h = c.current.hollows.find(k => k.id === id); if (!h) return
    if (clock.elapsedTime >= next.current) {
      next.current = clock.elapsedTime + 0.5
      const W = world.current, g = borrowedGround(W.groundAt(h.x, h.z), greyStep(greyAt(h.x, h.z, W.nodes)))
      // __noBorrow (beta-m9-heap --nosheen): the A/B leg that leaves the env maps out, to see what they cost the heap
      if (g !== key.current && !(window as unknown as { __noBorrow?: boolean }).__noBorrow) { key.current = g; mat.envMap = groundEnv(g); mat.needsUpdate = true }
      mat.envMapIntensity = BORROW * borrowedSky(daylight(dayProgress()))
    }
  })
  return mat
}

/** The goop that leaves and comes back: DRIP_N drips shed off the body, fall, and crawl back to it (the brief's "always
 *  visibly losing itself"); the last instance is the LUMP a hit flings off backwards, which lands and crawls home. One
 *  instanced draw for all of it. Positions are the Hollow's LOCAL space (the parent group carries x/z/yaw). */
const DRIP_N = 5
function Sheds({ c, id, mat, top, floor = 0 }: { c: React.MutableRefObject<Combat>; id: number; mat: THREE.Material; top: number; floor?: number }) {
  const im = useRef<THREE.InstancedMesh>(null)
  const st = useMemo(() => ({ m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), lastFlash: 0, lumpT: -1, seed: Array.from({ length: DRIP_N }, (_, k) => ({ a: k * 1.256 + id, ph: (k * 0.37 + id * 0.11) % 1 })) }), [id])
  useFrame(({ clock }, dt) => {
    const h = c.current.hollows.find(k => k.id === id), M = im.current; if (!h || !M) return
    const t = clock.elapsedTime, { m, p, q, s } = st
    st.seed.forEach((d, k) => {
      const u = (t * 0.32 + d.ph) % 1, r0 = 0.3, gx = Math.cos(d.a) * 0.55, gz = Math.sin(d.a) * 0.55
      if (u < 0.45) { const f = u / 0.45; p.set(Math.cos(d.a) * r0, top - f * f * (top - floor - 0.04), Math.sin(d.a) * r0); s.set(0.07, 0.09 + f * 0.04, 0.07) }
      else if (u < 0.6) { p.set(gx, floor + 0.03, gz); s.set(0.1, 0.035, 0.1) }
      else { const f = (u - 0.6) / 0.4; p.set(gx * (1 - f), floor + 0.03 + f * ((top - floor) * 0.6), gz * (1 - f)); s.setScalar(0.07 * (1 - f * 0.5)) }
      M.setMatrixAt(k, m.compose(p, q.identity(), s))
    })
    // the lump: a fresh hit (the flash rising) throws one off backwards; it lands, then crawls back
    if (h.hitFlash > st.lastFlash + 0.02) st.lumpT = 0
    st.lastFlash = h.hitFlash
    if (st.lumpT >= 0) {
      st.lumpT += dt
      const T1 = 0.35, T2 = 1.5, u = st.lumpT
      if (u < T1) { const f = u / T1; p.set(0.15, top * 0.8 + Math.sin(f * Math.PI) * 0.5 - f * top * 0.75, -0.3 - f * 1.1); s.setScalar(0.16) }
      else if (u < T2) { const f = (u - T1) / (T2 - T1); p.set(0.15 * (1 - f), 0.05 + f * top * 0.5, -1.4 * (1 - f)); s.set(0.17, 0.09 + f * 0.06, 0.17) }
      else st.lumpT = -1
      M.setMatrixAt(DRIP_N, m.compose(p, q.identity(), s))
    } else M.setMatrixAt(DRIP_N, m.compose(p.set(0, -50, 0), q.identity(), s.setScalar(0.001)))
    M.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={im} args={[undefined, undefined, DRIP_N + 1]} material={mat} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /></instancedMesh>
}

/** One Hollow, ROOTED SPROUT (Alex's M34 pick, ather/hollow-body.ts): lumps of goop gathered on a seed, drawn as ONE instanced
 *  mesh, posed every frame from the sim's state. The TELL: through the wind-up it gathers in toward its core and rises, then
 *  the lunge falls forward onto you. A hit knocks it back and flings a lump (no flash: Alex dropped it, 11-19). The floater
 *  has its own body below (FlitBody). */
/** M120 s2: the scale each pooler's body was last DRAWN at, by id (checks read it: __ather.drawnScale) */
const DRAWN_SCALE = new Map<number, number>()
export function SproutBody({ c, id, kind, world }: { c: React.MutableRefObject<Combat>; id: number; kind: SproutKind; world: React.MutableRefObject<GoopWorld> }) {
  const g = useRef<THREE.Group>(null), im = useRef<THREE.InstancedMesh>(null), puddle = useRef<THREE.MeshBasicMaterial>(null)
  const mat = useGoop(c, id, world)
  const S = useMemo(() => sprout(kind), [kind])
  const mats = useMemo(() => S.lumps.map(() => new THREE.Matrix4()), [S])
  const st = useRef({ tell: 0, fall: 0, walk: 0 })
  useFrame(({ clock }, dt) => {
    const h = c.current.hollows.find(k => k.id === id), M = im.current; if (!h || !g.current || !M) return
    g.current.position.set(h.x, h.y, h.z); g.current.rotation.y = h.yaw
    if (h.kind === 'pooler') { g.current.scale.setScalar(poolerScale(h.mass) * lurchSwell(h)); DRAWN_SCALE.set(id, g.current.scale.x) }   // M120 s2: a pooled one is bigger (log taper)
    const e = 1 - Math.exp(-dt * 14), s = st.current
    const tellTo = h.state === 'windup' ? 1 - h.t / (h.kind === 'pooler' ? POOLER.windup : SHAMBLER.windup) : 0
    s.tell += (Math.max(0, Math.min(1, tellTo)) - s.tell) * (tellTo > s.tell ? 1 : e)   // the gather is read straight off the sim; the let-go eases
    s.fall += ((h.state === 'lunge' ? 1 : 0) - s.fall) * e
    s.walk += ((h.state === 'chase' ? 1 : h.state === 'wander' ? 0.45 : 0) - s.walk) * e
    poseSprout(S, { t: HF.poseTime(id, clock.elapsedTime) + id * 1.3, tell: s.tell, fall: s.fall, walk: s.walk, knock: Math.min(1, h.hitFlash * 8) }, mats)
    for (let i = 0; i < mats.length; i++) M.setMatrixAt(i, mats[i])
    M.instanceMatrix.needsUpdate = true
    flashMesh(M, mat, id)   // M291
    if (puddle.current) { const tint = fxTint(h); puddle.current.color.set(tint ?? PUDDLE); puddle.current.opacity = tint ? 0.85 : 0.55 }
  })
  return (
    <group ref={g}>
      <instancedMesh ref={im} args={[lumpyGeometry(), mat, S.lumps.length]} frustumCulled={false} />
      <Sheds c={c} id={id} mat={mat} top={S.core} />
      {/* the drip: a puddle that follows a walker (a cast's tint shows under it) */}
      <mesh position-y={0.03} rotation-x={-Math.PI / 2}><circleGeometry args={[0.55, 9]} /><meshBasicMaterial ref={puddle} color={PUDDLE} transparent opacity={0.55} /></mesh>
    </group>
  )
}

/** M163 s1: each Walker as it was last DRAWN (checks read it off the real mesh: __ather.walker) */
const WALKER_SEEN = new Map<number, { mesh: THREE.SkinnedMesh; tell: number; fall: number; drawn: number }>()
export function walkerProbe(id: number) {
  const w = WALKER_SEEN.get(id); if (!w) return null
  const m = w.mesh.material as THREE.MeshStandardMaterial
  return { tris: geoTris(w.mesh.geometry), bones: w.mesh.skeleton.bones.length, shared: w.mesh.geometry === walkerGeometry(), colour: '#' + m.color.getHexString(), emissive: m.emissive.getHex(), env: !!m.envMap, rough: m.roughness, tell: w.tell, fall: w.fall, drawn: w.drawn, sy: w.mesh.skeleton.bones[0].scale.y }
}
/** One Walker (the shambler): walker-body.ts's skin, posed from the sim's state exactly as the sprout was. Look only. */
export function WalkerBody({ c, id, world }: { c: React.MutableRefObject<Combat>; id: number; world: React.MutableRefObject<GoopWorld> }) {
  const g = useRef<THREE.Group>(null), puddle = useRef<THREE.MeshBasicMaterial>(null)
  const ground = () => { const h = c.current.hollows.find(k => k.id === id), W = world.current; return h ? borrowedGround(W.groundAt(h.x, h.z), greyStep(greyAt(h.x, h.z, W.nodes))) : null }
  const [hex, setHex] = useState(() => ground() ?? GRASS)
  const borrow = !(window as unknown as { __noBorrow?: boolean }).__noBorrow
  const mat = sharedGoop(hex, borrow, 'skin'), drops = sharedGoop(hex, borrow)
  const W = useMemo(() => makeWalker(mat), [])   // eslint-disable-line react-hooks/exhaustive-deps -- the material follows the ground below
  const st = useRef({ tell: 0, fall: 0, walk: 0, next: 0, drawn: 0 })
  useEffect(() => { W.mesh.material = mat }, [W, mat])
  useEffect(() => () => { W.dispose(); WALKER_SEEN.delete(id) }, [W, id])
  useFrame(({ clock }, dt) => {
    const h = c.current.hollows.find(k => k.id === id); if (!h || !g.current) return
    const s = st.current, e = 1 - Math.exp(-dt * 14)
    if (clock.elapsedTime >= s.next) { s.next = clock.elapsedTime + 0.5; const k = ground(); if (k && k !== hex) setHex(k) }
    mat.envMapIntensity = drops.envMapIntensity = BORROW * borrowedSky(daylight(dayProgress()))
    g.current.position.set(h.x, h.y, h.z); g.current.rotation.y = h.yaw
    g.current.scale.setScalar((h.shed && !h.form ? CHAMP2.crawler.scale : formScale(h)) * lurchSwell(h))   // M358 s3/s4: a fused crawler is drawn as its form's body (a final form bigger)
       // M357 s1: a champion's crawler (placeholder: a small walker)
    const tellTo = h.state === 'windup' ? 1 - h.t / SHAMBLER.windup : 0
    s.tell += (Math.max(0, Math.min(1, tellTo)) - s.tell) * (tellTo > s.tell ? 1 : e)   // the gather is read straight off the sim; the let-go eases
    s.fall += ((h.state === 'lunge' ? 1 : 0) - s.fall) * e
    s.walk += ((h.state === 'chase' ? 1 : h.state === 'wander' ? 0.45 : 0) - s.walk) * e
    poseWalker(W.bones, { t: HF.poseTime(id, clock.elapsedTime) + id * 1.3, tell: s.tell, fall: s.fall, walk: s.walk, knock: Math.min(1, h.hitFlash * 8) })
    flashMesh(W.mesh, mat, id)   // M291
    WALKER_SEEN.set(id, { mesh: W.mesh, tell: s.tell, fall: s.fall, drawn: ++s.drawn })
    if (puddle.current) { const tint = fxTint(h); puddle.current.color.set(tint ?? SPILL_TONE); puddle.current.opacity = 0.85 }
  })
  return (
    <group ref={g}>
      <primitive object={W.mesh} dispose={null} />
      <Sheds c={c} id={id} mat={drops} top={WALKER_CORE} />
      {/* the spill it stands in (a cast's tint shows in it) */}
      <mesh position-y={0.03} rotation-x={-Math.PI / 2} geometry={spillGeometry()} dispose={null}><meshBasicMaterial ref={puddle} color={SPILL_TONE} transparent opacity={0.85} /></mesh>
    </group>
  )
}

/** M120 s3: each Flit as it was last DRAWN (checks read it off the real mesh: __ather.flit) */
const FLIT_SEEN = new Map<number, { im: THREE.InstancedMesh; pose: FlitPose; state: string; drawn: number }>()
export function flitProbe(id: number) {
  const f = FLIT_SEEN.get(id); if (!f) return null
  const m = f.im.material as THREE.MeshStandardMaterial, e = (k: number, r: number) => f.im.instanceMatrix.array[k * 16 + r]
  return { lumps: f.im.count, tris: f.im.count * geoTris(f.im.geometry), geo: f.im.geometry.uuid, mat: m.uuid, emissive: m.emissive.getHex(), emissiveMap: !!m.emissiveMap, colour: '#' + m.color.getHexString(), hitR: FLIT_HIT_R,
    state: f.state, drawn: f.drawn, zip: f.pose.zip, tell: f.pose.tell, lift: wingLift(f.pose, 0),
    wingTipY: e(FLIT.wings, 13) + e(FLIT.wings, 1), tailZ: e(FLIT.abd + FLIT.abdN - 1, 14), tailY: e(FLIT.abd + FLIT.abdN - 1, 13) }   // local, off the matrices on the GPU buffer
}
/** One Flit (the floater): flit-body.ts's lumps as ONE instanced mesh, one geometry for all of them and one material per ground
 *  colour. Look only: the pose is the sim's (Hollow.flit, flit-pose.ts), the one a round is tested against. */
export function FlitBody({ c, id, world }: { c: React.MutableRefObject<Combat>; id: number; world: React.MutableRefObject<GoopWorld> }) {
  const g = useRef<THREE.Group>(null), im = useRef<THREE.InstancedMesh>(null)
  const ground = () => { const h = c.current.hollows.find(k => k.id === id), W = world.current; return h ? borrowedGround(W.groundAt(h.x, h.z), greyStep(greyAt(h.x, h.z, W.nodes))) : null }
  const [hex, setHex] = useState(() => ground() ?? GRASS)
  const mat = sharedGoop(hex, !(window as unknown as { __noBorrow?: boolean }).__noBorrow)
  const mats = useMemo(flitMats, [])
  const st = useRef({ next: 0, drawn: 0, pose: { t: 0, zip: 0, tell: 0, bank: 0, kick: 0, knock: 0 } as FlitPose })
  useEffect(() => () => { FLIT_SEEN.delete(id) }, [id])
  useFrame(({ clock }) => {
    const h = c.current.hollows.find(k => k.id === id), M = im.current; if (!h || !g.current || !M) return
    const s = st.current, P = s.pose
    if (clock.elapsedTime >= s.next) { s.next = clock.elapsedTime + 0.5; const k = ground(); if (k && k !== hex) setHex(k) }
    mat.envMapIntensity = BORROW * borrowedSky(daylight(dayProgress()))
    g.current.position.set(h.x, h.y, h.z); g.current.rotation.y = h.yaw
    if (h.flit) Object.assign(P, h.flit)   // M120 s3c: the sim's own pose, so a round meets the wing where it is drawn
    poseFlit(P, mats)
    for (let i = 0; i < mats.length; i++) M.setMatrixAt(i, mats[i])
    M.instanceMatrix.needsUpdate = true
    flashMesh(M, mat, id)   // M291
    FLIT_SEEN.set(id, { im: M, pose: P, state: h.state, drawn: ++s.drawn })
  })
  return (
    <group ref={g}>
      <instancedMesh ref={im} args={[flitGeometry(), undefined, FLIT.count]} material={mat} frustumCulled={false} />
      <Sheds c={c} id={id} mat={mat} top={-0.2} floor={-1.1} />
    </group>
  )
}

/** DISPERSAL (brief: "cohesion lost", then "a brief bloom of the ground's own colour at the spot", from the FLOOR, never the
 *  body). Where a Hollow died: its goop sags flat and spreads, and the ground's own colour comes up in a ring under it. The
 *  sim drops a dead Hollow at once, so this plays from where it LAST stood. A pool of 6; one goop puddle + one ring each. */
export interface Dispersal { x: number; y: number; z: number; at: number; colour: string }
const DISPERSE_T = 2.2
const WHITE = new THREE.Color('#ffffff')
/** what the dispersals actually DREW (frames with a sag, the brightest ring): a 1-2 fps box shoots slower than a death lasts */
export const DISPERSE_SEEN = { sagFrames: 0, ringPeak: 0 }
export function Dispersals({ list }: { list: React.MutableRefObject<Dispersal[]> }) {
  const goop = useMemo(() => goopMaterial(), [])
  const pool = useRef<{ g: THREE.Group | null; sag: THREE.Mesh | null; ring: THREE.Mesh | null }[]>(Array.from({ length: 6 }, () => ({ g: null, sag: null, ring: null })))
  useEffect(() => () => goop.dispose(), [goop])
  useFrame(() => {
    const now = performance.now() / 1000   // the same clock the layer stamps a death with
    list.current = list.current.filter(d => now - d.at < DISPERSE_T)
    pool.current.forEach((slot, k) => {
      const d = list.current[k], G = slot.g; if (!G) return
      G.visible = !!d; if (!d || !slot.sag || !slot.ring) return
      const u = (now - d.at) / DISPERSE_T
      G.position.set(d.x, d.y, d.z)
      const f = Math.min(1, u / 0.35)   // the sag: the body's height goes, its width spreads
      slot.sag.scale.set(0.45 + f * 0.6, Math.max(0.02, 0.9 * (1 - f)), 0.45 + f * 0.6); slot.sag.position.y = 0.9 * (1 - f) * 0.5 + 0.02
      slot.sag.visible = u < 0.6
      if (slot.sag.visible) DISPERSE_SEEN.sagFrames++
      // the ground's OWN hue, risen: brightened toward white and added, so grass blooms on grass (its exact colour on itself is invisible)
      const r = slot.ring.material as THREE.MeshBasicMaterial, b = Math.max(0, (u - 0.2) / 0.8)
      r.color.set(d.colour).lerp(WHITE, 0.45); r.opacity = b > 0 ? Math.sin(Math.min(1, b) * Math.PI) * 0.95 : 0
      DISPERSE_SEEN.ringPeak = Math.max(DISPERSE_SEEN.ringPeak, r.opacity)
      slot.ring.scale.setScalar(0.6 + b * 1.6)
    })
  })
  return <>{pool.current.map((slot, k) => (
    <group key={k} ref={el => { slot.g = el }} visible={false}>
      <mesh ref={el => { slot.sag = el }} material={goop}><sphereGeometry args={[1, 12, 8]} /></mesh>
      <mesh ref={el => { slot.ring = el }} position-y={0.04} rotation-x={-Math.PI / 2}><ringGeometry args={[0.15, 1, 28]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
    </group>
  ))}</>
}

/** An infected node: a sump of grey goop on the ground, a slumped mound with drips, and a faint grey plume you can
 *  find from across the tile. No colour of its own, like the Hollows that come out of it. */
function NodeMound({ n, y, c }: { n: WildsNode; y: number; c: React.MutableRefObject<Combat> }) {
  const mound = useRef<THREE.Mesh>(null), plume = useRef<THREE.Mesh>(null), rock = useRef<THREE.Group>(null), sunk = useRef(0)
  const mat = useMemo(() => new THREE.MeshPhongMaterial({ color: '#26272a', emissive: '#5f6165', specular: '#eef3f6', shininess: 80, flatShading: true }), [])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    if (mound.current) { const k = 1 + Math.sin(t * 0.9) * 0.05; mound.current.scale.set(k, 0.55 + Math.sin(t * 0.9 + 1) * 0.04, k) }
    if (plume.current) (plume.current.material as THREE.MeshBasicMaterial).opacity = 0.13 + Math.sin(t * 0.6) * 0.04
    // BETA M357 ooze (?champ2=1): the rock SINKS under a reworked champion's pool while it is here; it comes back when the champion leaves
    const want = moundHidden(allChamps(c.current), n.id) ? 1 : 0
    sunk.current += (want - sunk.current) * Math.min(1, dt * 2.5)
    if (rock.current) { const k = sunk.current; rock.current.visible = k < 0.97; rock.current.position.y = -k * 3; rock.current.scale.set(1 - k * 0.3, 1 - k * 0.6, 1 - k * 0.3) }
  })
  return (
    <group position={[n.x, y, n.z]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.06}><circleGeometry args={[7.5, 18]} /><meshBasicMaterial color="#4a4c50" transparent opacity={0.7} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.08}><ringGeometry args={[7.2, 8.6, 18]} /><meshBasicMaterial color="#6a6d72" transparent opacity={0.35} /></mesh>
      <group ref={rock}>{/* M357 ooze: sinks under the champion's pool */}
      <mesh ref={mound} position-y={0.2} material={mat}><icosahedronGeometry args={[2.4, 1]} /></mesh>
      <mesh geometry={dripsGeometry()} material={mat} />{/* M293 s5: the five drips, one draw (node-mound-parts.ts) */}
      </group>
      <mesh ref={plume} position-y={18}><cylinderGeometry args={[1.4, 3.2, 36, 9, 1, true]} /><meshBasicMaterial color="#8a8d92" transparent opacity={0.14} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </group>
  )
}

/** M348 s6: the champion drawn in a slot (0 = c.champ; flag off there is no other) */
const nearestChamp = (C: Combat, at: { x: number; z: number }): Champion | undefined => {
  let best: Champion | undefined, bd = Infinity
  for (const ch of allChamps(C)) { const d = Math.hypot(ch.x - at.x, ch.z - at.z); if (d < bd) { bd = d; best = ch } }
  return best
}
const slotOf = (C: Combat, slot: number): Champion | undefined => (slot ? C.champs?.[slot - 1] : C.champ)
/** M348 s6 (?bubbles=1): extra champion bodies drawn beside c.champ (a member owning several zones runs one each) */
const MORE_SLOTS = [1, 2, 3]
/** The node's champion: a shambler grown huge and heavy, a crown of drips, arms like dragged sacks. It sinks into the
 *  ooze between bars. Rears for a slam, leans in for a lunge, swells and brightens for a volley. */
function ChampionBody({ c, slot = 0 }: { c: React.MutableRefObject<Combat>; slot?: number }) {   // slot (M348 s6): 0 = c.champ, k = c.champs[k-1]
  const g = useRef<THREE.Group>(null), body = useRef<THREE.Mesh>(null), col = useRef<THREE.Mesh>(null), arms = useRef<THREE.Group>(null)
  const mat = useMemo(() => new THREE.MeshPhongMaterial({ color: '#26272a', emissive: '#6d6f73', specular: '#eef3f6', shininess: 80, flatShading: true }), [])
  useFrame(({ clock }) => {
    const h0 = slotOf(c.current, slot), h = h0 && h0.root === undefined ? h0 : undefined; if (!g.current) return   // M357 model s2: a reworked one is champion-view's mantle
    g.current.visible = !!h
    // M357 s1 (?champ2=1): its leak column, at the node: up to its waist while rooted, a stump it tore free of after (it stays)
    // M357 s2: the column PULSES while rooted, faster and wider as the rouse nears (rouseP, on the wire too)
    const rp = h?.rouseP ?? 0, tq = clock.elapsedTime
    if (col.current) { col.current.visible = !!h && h.root !== undefined; if (h && h.root !== undefined) { const ch = h.root ? 2.2 : 0.9, pw = h.root ? 1 + Math.max(0, Math.sin(tq * (2 + rp * 10))) * (0.04 + rp * 0.14) : 1; col.current.position.set(h.nx, h.y + ch / 2 - 0.4, h.nz); col.current.scale.set(pw, ch, pw) } }
    if (!h) return
    const D = champDims(c.current, h), t = clock.elapsedTime, S = D.height / 1.75
    const shk = tremorM(rp, !!h.tearing)   // M357 s2: the rouse tremor (the tear's tell shakes hardest)
    g.current.position.set(h.x + (shk ? Math.sin(t * 53) * shk : 0), h.y - h.sink * D.height * 1.05, h.z + (shk ? Math.cos(t * 47) * shk : 0))
    if (arms.current) arms.current.scale.set(1, h.root === undefined ? 1 : 1.7, 1)   // M357 s1: reopened arms, long and dragging (placeholder)
    g.current.rotation.y = h.yaw
    const p = h.state === 'windup' ? Math.min(1, 1 - h.t / 0.9) : 0
    const lean = h.state === 'windup' ? (h.attack === 'slam' ? -0.4 * p : h.attack === 'lunge' ? -0.25 : -0.1) : h.state === 'act' ? (h.attack === 'slam' ? 0.5 : h.attack === 'lunge' ? 0.6 : 0.1) : h.state === 'recover' ? 0.3 : 0.08
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, lean, 0.2)
    g.current.rotation.z = Math.sin(t * 1.2) * 0.07
    const swell = h.state === 'windup' && h.attack === 'volley' ? 1 + p * 0.22 : 1
    g.current.scale.setScalar(S)
    if (body.current) body.current.scale.set(swell * (1 + Math.sin(t * 1.6) * 0.04), 1 - Math.sin(t * 1.6) * 0.03, swell)
    const glow = h.state === 'windup' ? p * 0.45 : 0, f = h.hitFlash * 4
    mat.emissive.setRGB(0.43 + f + glow, 0.435 + f + glow, 0.45 + f + glow)
  })
  return (
    <>
    <group ref={g} visible={false}>
      <mesh ref={body} position-y={0.85} material={mat}><capsuleGeometry args={[0.42, 0.75, 3, 8]} /></mesh>
      <mesh position-y={HEAD_Y} position-z={0.1} material={mat}><icosahedronGeometry args={[0.26, 1]} /></mesh>
      {[[-0.14, 0], [0.12, 0.06], [0, -0.13], [0.15, -0.1], [-0.1, 0.12]].map(([x, z], k) => (
        <mesh key={k} position={[x, HEAD_Y + 0.24, z + 0.08]} material={mat}><coneGeometry args={[0.05, 0.22 + (k % 2) * 0.1, 4]} /></mesh>
      ))}
      <group ref={arms} position-y={1.3}>
        <mesh position={[0.46, -0.4, 0.22]} rotation-x={-0.7} material={mat}><capsuleGeometry args={[0.15, 0.85, 2, 6]} /></mesh>
        <mesh position={[-0.46, -0.4, 0.22]} rotation-x={-0.85} material={mat}><capsuleGeometry args={[0.15, 0.85, 2, 6]} /></mesh>
      </group>
      <mesh position-y={0.03} rotation-x={-Math.PI / 2}><circleGeometry args={[0.8, 12]} /><meshBasicMaterial color="#55585b" transparent opacity={0.55} /></mesh>
    </group>
    <mesh ref={col} visible={false} material={mat}><cylinderGeometry args={[0.75, 1.1, 1, 10]} /></mesh>
    </>
  )
}

/** The tells, drawn on the ground in a warm warning tone (UI, not the Hollows' colour): a ring that fills for a slam,
 *  a strip along the locked line for a lunge, a fan for a volley. Fill = how far through the windup. */
function Tells({ c, heightAt, slot = 0 }: { c: React.MutableRefObject<Combat>; heightAt: (x: number, z: number) => number; slot?: number }) {
  const ring = useRef<THREE.Mesh>(null), fill = useRef<THREE.Mesh>(null), strip = useRef<THREE.Group>(null), fan = useRef<THREE.Group>(null)
  const stripMat = useRef<THREE.MeshBasicMaterial>(null), fanMat = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(() => {
    const tl = tellOf(slotOf(c.current, slot))
    for (const m of [ring, fill, strip, fan]) if (m.current) m.current.visible = false
    if (!tl) return
    const y = heightAt(tl.x, tl.z) + 0.12, yaw = Math.atan2(tl.ax, tl.az)
    if (tl.kind === 'slam' && ring.current && fill.current) {
      ring.current.visible = fill.current.visible = true
      ring.current.position.set(tl.x, y, tl.z); fill.current.position.set(tl.x, y + 0.01, tl.z)
      const rk = (tl.r ?? CHAMP.slam.r) / CHAMP.slam.r   // M357 s1: the tear's ring is bigger
      ring.current.scale.setScalar(rk); fill.current.scale.setScalar(Math.max(0.01, tl.p) * rk)
    } else if (tl.kind === 'lunge' && strip.current) {
      strip.current.visible = true
      strip.current.position.set(tl.x, y, tl.z); strip.current.rotation.set(0, yaw, 0)
      strip.current.scale.set((tl.width ?? CHAMP.lunge.width) / CHAMP.lunge.width, 1, ((tl.len ?? CHAMP.lunge.len) + 1.5) / (CHAMP.lunge.len + 1.5))   // M357 s1: the arm's reach / the longer lunge
      if (stripMat.current) stripMat.current.opacity = tl.len !== undefined && lungeFlash(tl.p) && Math.floor(tl.p * 20) % 2 ? 0.9 : 0.25 + tl.p * 0.4   // M357 s2: it flashes in the last stretch: GO
    } else if (tl.kind === 'volley' && fan.current && !tl.lob) {   // M357 s3: a lobbed volley's marks are volley-marks.tsx's
      fan.current.visible = true
      fan.current.position.set(tl.x, y, tl.z); fan.current.rotation.set(0, yaw, 0)
      if (fanMat.current) fanMat.current.opacity = 0.18 + tl.p * 0.35
    }
  })
  const warm = { color: '#ffb36b', transparent: true, depthWrite: false, side: THREE.DoubleSide }
  return (
    <>
      <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false}><ringGeometry args={[CHAMP.slam.r - 0.25, CHAMP.slam.r, 40]} /><meshBasicMaterial {...warm} opacity={0.85} /></mesh>
      <mesh ref={fill} rotation-x={-Math.PI / 2} visible={false}><circleGeometry args={[CHAMP.slam.r, 40]} /><meshBasicMaterial {...warm} opacity={0.32} /></mesh>
      {/* in a yaw group, local +z is the locked aim; a plane rotated flat runs its length along z */}
      <group ref={strip} visible={false}>
        <mesh rotation-x={-Math.PI / 2} position-z={(CHAMP.lunge.len + 1.5) / 2}><planeGeometry args={[CHAMP.lunge.width, CHAMP.lunge.len + 1.5]} /><meshBasicMaterial ref={stripMat} {...warm} opacity={0.4} /></mesh>
      </group>
      <group ref={fan} visible={false}>
        {/* after the flat turn, sector angle θ points at (cos θ, 0, −sin θ): θ = −π/2 is +z */}
        <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[14, 16, -Math.PI / 2 - CHAMP.volley.fan, CHAMP.volley.fan * 2]} /><meshBasicMaterial ref={fanMat} {...warm} opacity={0.3} /></mesh>
      </group>
    </>
  )
}

/** A cast's flash: a ring that opens on the ground where it landed, or the bolt's line from the hand to what it struck
 *  (and on to each body it chained to). Lives FX_S seconds. */
const FX_S = 0.6
type LiveFx = CastHit & { at: number; from: { x: number; y: number; z: number }; colour: string }
const CAST_COLOUR: Record<string, string> = { terrain: '#b8b8c0', field: '#ffd9a0', status: '#9fd8ff', projectile: '#fff0b8', restore: '#9be59b', infusion: '#ffcf7a' }
/** M428 s3 WALL SYNC (shared/wall-sync.ts): walls I sent, heard and re-sent to late joiners; the walls heard (laid once each).
 *  window.__wallSync for the checks (reading only). */
const WS = { sent: 0, heard: 0, late: 0, dup: 0, bad: 0, t: 0, told: new Map<number, Set<string>>(), keys: new Set<string>() }
if (typeof window !== 'undefined') (window as unknown as { __wallSync?: unknown }).__wallSync = { get: () => ({ sent: WS.sent, heard: WS.heard, late: WS.late, dup: WS.dup, bad: WS.bad }) }
function hearWall(C: Combat, from: string, data: unknown) {
  if (openNet()?.zone !== 'open:wilds') return
  const i = (data as { i?: unknown } | null)?.i, key = wallKey(from, typeof i === 'number' ? i : -1, loadOf(data))   // M449 s2: + the caster's page-load tag (a reload is new walls)
  if (WS.keys.has(key)) { WS.dup++; return }
  const now = C.clock ?? 0, f = decodeWall(data, from, now, C.nextId)
  if (!f) { WS.bad++; return }
  C.nextId++; WS.keys.add(key); if (WS.keys.size > 200) WS.keys.delete(WS.keys.values().next().value!)
  C.fields = [...(C.fields ?? []), f]; WS.heard++
}
/** The placed fields (combat-casts.ts › stepFields): a faint disc and a ring on the ground for as long as each lasts. */
function FieldDiscs({ c }: { c: React.MutableRefObject<Combat> }) {
  const discs = useRef<(THREE.Mesh | null)[]>([]), rings = useRef<(THREE.Mesh | null)[]>([]), domes = useRef<(THREE.Mesh | null)[]>([])
  const slabs = useRef<(THREE.Mesh | null)[]>([])   // M435: a SOLID line wall's body (an upright slab in the move's colour)
  const strips = useRef<(THREE.Mesh | null)[]>([])   // M428 s2: a LINE wall's footprint on the ground (in place of the disc + ring)
  const scene = useThree(s => s.scene)
  // M407 s4: the held dome (Grey Arena) also plays the move's SAVED dome shape (move-fx.json keeper:grey-arena, tuned in the Move
  // Workbench) on the scene's shape layer: at the field, at the field's own radius (= move-fx moveArea, the hold), for as long as
  // the field stands on the COMBAT clock (its opacity follows the field's fade; it stops when the field ends). The grey shell above
  // stays: the shape's dome is soft billboard puffs (a cloud), the shell is the see-through edge you walk in and out of.
  const held = useRef<{ id: number; s: DomeShape; base: number } | null>(null)
  const pinned = useRef(0)   // M428: the last wall field whose look was pinned to it
  useFrame(() => {
    const fs = c.current.fields ?? [], now = c.current.clock ?? 0
    for (const f of fs) if (f.wall && f.id > pinned.current) {   // M428 LASTING WALL: the cast's held look moves onto the wall and lives on its clock
      pinned.current = f.id
      const left = () => (c.current.fields ?? []).includes(f) ? f.until - (c.current.clock ?? 0) : 0
      if (f.from) playWallLook(f.moveId, f.x, f.y + 0.1, f.z, left, f.line)   // M428 s3: a mate's wall plays its own look (never takes over mine)
      else pinHeld(f.moveId, f.x, f.y + 0.1, f.z, left, f.line)
    }
    let hf: (typeof fs)[number] | undefined
    for (const f of fs) if (f.dome) hf = f
    const h = held.current
    if (h && (!hf || hf.id !== h.id)) { shapeLayerFor(scene).stopDome(h.s); held.current = null }
    if (hf && held.current?.id !== hf.id) {
      const sh = savedMoveFx(`keeper:${hf.moveId}`)?.shape
      if (sh?.kind === 'dome') {
        const s: DomeShape = { ...sh, duration: 1e4 }   // lasts the FIELD (stopped above), not the saved seconds
        shapeLayerFor(scene).play(s, hf.x, hf.y, hf.z, hf.r, undefined, hf.line ?? null)   // M443: a line field's cloud lies along it
        held.current = { id: hf.id, s, base: sh.opacity }
      }
    }
    if (held.current && hf) held.current.s.opacity = held.current.base * Math.min(1, Math.max(0, (hf.until - now) / 0.8))
    for (let i = 0; i < 4; i++) {
      const f = fs[fs.length - 1 - i], d = discs.current[i], r = rings.current[i]
      if (d) d.visible = !!f && !f.line
      if (r) r.visible = !!f && !f.line
      const dm = domes.current[i], st = strips.current[i]
      if (dm) dm.visible = !!f?.dome
      if (st) st.visible = !!f?.line
      const sb = slabs.current[i]
      if (sb) sb.visible = !!f?.solid && !!f.line
      if (!f) continue
      const fade = Math.min(1, (f.until - now) / 0.8), pulse = 0.85 + 0.15 * Math.sin(now * 4)
      if (sb && f.solid && f.line) {   // M435: the slab stands along the line's axis (box x = the axis after rotation-y -ang), sunk SLAB_SINK
        const H = f.solid + SLAB_SINK
        sb.position.set(f.x, f.y - SLAB_SINK + H / 2, f.z); sb.rotation.set(0, -f.line.ang, 0); sb.scale.set(f.line.len, H, f.line.w)
        const mat = sb.material as THREE.MeshLambertMaterial, col = savedMoveFx(`keeper:${f.moveId}`)?.fx.color?.[0] ?? f.colour
        mat.color.set(col); mat.emissive.set(col); mat.emissiveIntensity = 0.25; mat.opacity = 0.95 * fade
      }
      if (st && f.line) {   // M428 s2: the strip lies along the line's axis (plane x = the axis after rotation-x -90 and rotation-z -ang)
        st.position.set(f.x, f.y + 0.07, f.z); st.rotation.set(-Math.PI / 2, 0, -f.line.ang); st.scale.set(f.line.len, f.line.w, 1)
        const mat = st.material as THREE.MeshBasicMaterial; mat.color.set(f.colour); mat.opacity = 0.32 * fade * pulse
        continue
      }
      if (dm && f.dome) {   // M407 s3 GREY ARENA: a grey translucent dome over the ring, as wide as the cloud (no pulse: it stands)
        dm.position.set(f.x, f.y, f.z); dm.scale.set(f.r, f.r * 0.7, f.r)
        ;(dm.material as THREE.MeshBasicMaterial).opacity = 0.22 * fade
      }
      for (const [m, op, lift] of [[d, 0.18, 0.06], [r, 0.8, 0.09]] as const) {
        if (!m) continue
        m.position.set(f.x, f.y + lift, f.z); m.scale.set(f.r * pulse, f.r * pulse, f.r * pulse)
        const mat = m.material as THREE.MeshBasicMaterial; mat.color.set(f.colour); mat.opacity = op * fade
      }
    }
  })
  useEffect(() => {   // the check hook (scripts/m407-grey-arena-check.mts): what the shape layer is drawing for the held field
    const w = window as unknown as { __greyDome?: () => unknown }
    w.__greyDome = () => {
      const l = shapeLayerFor(scene), p = l.domePlaying, hh = held.current
      return hh && p === hh.s ? { field: hh.id, x: l.dome.position.x, z: l.dome.position.z, r: l.domeRadius, puffs: l.dome.count, visible: l.dome.visible, color: p.color, opacity: p.opacity } : null
    }
    ;(window as unknown as { __solidWalls?: () => unknown }).__solidWalls = () => solidWalls().map(q => ({ ...q }))   // M435 check hook
    return () => { delete w.__greyDome; setSolidWalls([]); if (held.current) shapeLayerFor(scene).stopDome(held.current.s); held.current = null }   // never outlive the fight
  }, [scene])
  return (
    <>
      {[0, 1, 2, 3].map(i => (
        <group key={i}>
          <mesh ref={el => { discs.current[i] = el }} rotation-x={-Math.PI / 2} visible={false}><circleGeometry args={[1, 32]} /><meshBasicMaterial transparent depthWrite={false} side={THREE.DoubleSide} /></mesh>
          <mesh ref={el => { rings.current[i] = el }} rotation-x={-Math.PI / 2} visible={false}><ringGeometry args={[0.92, 1, 40]} /><meshBasicMaterial transparent depthWrite={false} side={THREE.DoubleSide} /></mesh>
          <mesh ref={el => { slabs.current[i] = el }} visible={false}><boxGeometry args={[1, 1, 1]} /><meshLambertMaterial transparent /></mesh>
          <mesh ref={el => { strips.current[i] = el }} visible={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial transparent depthWrite={false} side={THREE.DoubleSide} /></mesh>
          <mesh ref={el => { domes.current[i] = el }} visible={false}><sphereGeometry args={[1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color="#a9a9b2" transparent depthWrite={false} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
    </>
  )
}

/** The raised terrain (stepPieces): plain stone-grey blocks, one per cell, as tall as the cell stands. The canon look is not locked. */
const MAX_BLOCKS = 384
function PieceBlocks({ c }: { c: React.MutableRefObject<Combat> }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const m = useMemo(() => new THREE.Matrix4(), [])
  useFrame(() => {
    const im = mesh.current; if (!im) return
    const ps = c.current.pieces ?? [], now = c.current.clock ?? 0
    let n = 0
    for (const p of ps) {
      const sink = Math.min(1, (p.until - now) / 0.6)   // sinks back into the ground over its last moments
      for (const q of p.cells) {
        if (n >= MAX_BLOCKS) break
        const h = Math.max(0.05, q.rise * sink)
        m.makeScale(0.98, h, 0.98); m.setPosition(q.x, q.base + h / 2, q.z); im.setMatrixAt(n++, m)
      }
    }
    im.count = n; im.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX_BLOCKS]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#8a8a92" roughness={1} />
    </instancedMesh>
  )
}

/** The veil's decoy (c.decoy): a plain translucent keeper-height pillar where the false keeper stands. Not canon art. */
function DecoyPillar({ c }: { c: React.MutableRefObject<Combat> }) {
  const m = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const me = m.current; if (!me) return
    const d = c.current.decoy, now = c.current.clock ?? 0
    me.visible = !!d && d.until > now
    if (!d || !me.visible) return
    me.position.set(d.x, d.y + 0.9, d.z)
    const mat = me.material as THREE.MeshBasicMaterial; mat.opacity = 0.35 * Math.min(1, (d.until - now) / 0.6) * (0.85 + 0.15 * Math.sin(now * 9))
  })
  return <mesh ref={m} visible={false}><cylinderGeometry args={[0.3, 0.3, 1.8, 12]} /><meshBasicMaterial color="#ffb07a" transparent opacity={0.35} depthWrite={false} /></mesh>
}

/** A HELD channel (Meltbore): a thin hot line from the glove to where the aim meets the ground, while the key is down. */
function ChannelBeam({ channel, T }: { channel: React.MutableRefObject<ChannelRun | null>; T: Terrain }) {
  const m = useRef<THREE.Mesh>(null)
  const { camera } = useThree()
  const v = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), d: new THREE.Vector3() }), [])
  useFrame(() => {
    const me = m.current; if (!me) return
    const ch = channel.current
    me.visible = !!ch
    if (!ch) return
    camera.getWorldDirection(v.d)
    const p = channelAim(T, camera.position, v.d, 12)
    v.a.set(camera.position.x + v.d.x * 0.6, camera.position.y - 0.25, camera.position.z + v.d.z * 0.6); v.b.set(p.x, p.y, p.z)
    const len = v.a.distanceTo(v.b); me.position.copy(v.a).lerp(v.b, 0.5)
    me.quaternion.setFromUnitVectors(v.up, v.b.clone().sub(v.a).normalize()); me.scale.set(1, Math.max(0.1, len), 1)
    ;(me.material as THREE.MeshBasicMaterial).opacity = 0.7 + 0.2 * Math.sin(ch.sustain.held * 30)
  })
  return <mesh ref={m} visible={false}><cylinderGeometry args={[0.05, 0.05, 1, 6, 1, true]} /><meshBasicMaterial color="#ff8c50" transparent opacity={0.8} depthWrite={false} /></mesh>
}

/** M442: the cast-bolt harness counts (scripts/m442-cast-bolts-check.mts reads them through __fight.bolts) */
const BL = { launched: 0, speed: 0, held: new Map<number, { x: number; z: number; up: number }>(), cue: null as null | { id: number; went: number; x: number; z: number; fired: number | null }, log: [] as { id: number; move: string; hit: number; hops: number; struck: number[]; born: number; at: number; speed: number; x: number; y: number; z: number }[] }   // speed: an automation-only override (__fight.boltSpeed)
/** M442: each cast bolt in flight, drawn where the sim has it: a short glowing streak behind its head (its first metres start from
 *  the casting hand, below the eye, and ease onto the true line: the hit line stays the aim) */
const BOLTS_DRAWN = 8
/** M449: the Meltbore stick harness counts (scripts/m449-meltbore-check.mts reads them through __fight.sticks); sent/heard = wall breaks relayed */
const ST = { sent: 0, heard: 0, log: [] as { id: number; on: string; why: string; paid: number; born: number; at: number; field: number | null }[] }
const STICKS_DRAWN = 6
/** M449: a stuck Meltbore glows molten where it sits: a hot core in a pulsing additive halo, brighter as a wall bore nears its break */
function StuckGlow({ c }: { c: React.MutableRefObject<Combat> }) {
  const gs = useRef<(THREE.Group | null)[]>([])
  useFrame(() => {
    const ss = c.current.sticks ?? [], now = c.current.clock ?? 0, t = performance.now() / 1000
    for (let i = 0; i < STICKS_DRAWN; i++) {
      const g = gs.current[i], st = ss[i]; if (!g) continue
      g.visible = !!st && st.on.kind !== 'keeper'; if (!st || !g.visible) continue   // my own keeper: first person, nothing to draw on me
      const u = st.until > st.born ? Math.min(1, (now - st.born) / (st.until - st.born)) : 1
      const pulse = 1 + 0.18 * Math.sin(t * 11 + st.id), grow = st.on.kind === 'wall' ? 1 + 0.9 * u : 1
      g.position.set(st.x, st.y, st.z); g.scale.setScalar(pulse * grow)
    }
  })
  return <>{Array.from({ length: STICKS_DRAWN }, (_, i) => <group key={i} ref={el => { gs.current[i] = el }} visible={false}>
    <mesh><sphereGeometry args={[0.16, 12, 8]} /><meshBasicMaterial color="#fff1c2" toneMapped={false} /></mesh>
    <mesh><sphereGeometry args={[0.42, 14, 10]} /><meshBasicMaterial color="#ff6a1a" transparent opacity={0.55} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} /></mesh>
    <mesh><sphereGeometry args={[0.8, 14, 10]} /><meshBasicMaterial color="#ff3a0a" transparent opacity={0.22} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} /></mesh>
  </group>)}</>
}
/** M442 s2: the streak reads in third person at desk resolution: the move's own colour (bolt-look.ts), a bright core inside a wide
 *  additive halo, a glowing head, up to STREAK_LEN m long */
const STREAK_LEN = 2.6
function CastBolts({ c }: { c: React.MutableRefObject<Combat> }) {
  const gs = useRef<(THREE.Group | null)[]>([])
  const v = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), d: new THREE.Vector3(), cols: new Map<string, { core: string; halo: string }>() }), [])
  useFrame(() => {
    const bs = c.current.bolts ?? []
    for (let i = 0; i < BOLTS_DRAWN; i++) {
      const g = gs.current[i], b = bs[i]; if (!g) continue
      g.visible = !!b; if (!b) continue
      const drop = 0.25 * Math.max(0, 1 - b.went / 4), len = Math.max(0.3, Math.min(STREAK_LEN, b.went))
      v.b.set(b.x, b.y - drop, b.z); v.d.set(b.dir.x, b.dir.y, b.dir.z); v.a.copy(v.b).addScaledVector(v.d, -len)
      let col = v.cols.get(b.moveId); if (!col) { col = boltColourOf(b.moveId); v.cols.set(b.moveId, col) }
      const [core, halo, head] = g.children as THREE.Mesh[]
      for (const m of [core, halo]) { m.position.copy(v.a).lerp(v.b, 0.5); m.quaternion.setFromUnitVectors(v.up, v.d); m.scale.set(1, len, 1) }
      head.position.copy(v.b)
      ;(core.material as THREE.MeshBasicMaterial).color.set(col.core); (head.material as THREE.MeshBasicMaterial).color.set(col.core)
      ;(halo.material as THREE.MeshBasicMaterial).color.set(col.halo)
    }
  })
  return <>{Array.from({ length: BOLTS_DRAWN }, (_, i) => <group key={i} ref={el => { gs.current[i] = el }} visible={false}>
    <mesh><cylinderGeometry args={[0.11, 0.05, 1, 8, 1, true]} /><meshBasicMaterial transparent opacity={1} depthWrite={false} toneMapped={false} /></mesh>
    <mesh><cylinderGeometry args={[0.3, 0.12, 1, 10, 1, true]} /><meshBasicMaterial transparent opacity={0.45} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} /></mesh>
    <mesh><sphereGeometry args={[0.26, 12, 8]} /><meshBasicMaterial transparent opacity={0.9} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} /></mesh>
  </group>)}</>
}

function CastFlash({ fx }: { fx: React.MutableRefObject<LiveFx[]> }) {
  const rings = useRef<(THREE.Mesh | null)[]>([]), lines = useRef<(THREE.Mesh | null)[]>([])
  const v = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), q: new THREE.Quaternion() }), [])
  useFrame(() => {
    const now = performance.now() / 1000
    fx.current = fx.current.filter(f => now - f.at < FX_S)
    for (let i = 0; i < 4; i++) {
      const f = fx.current[i], ring = rings.current[i], line = lines.current[i]
      if (ring) ring.visible = false
      if (line) line.visible = false
      if (!f) continue
      const u = (now - f.at) / FX_S
      if (ring && f.kind !== 'bolt') {
        ring.visible = true; ring.position.set(f.x, f.y + 0.08, f.z); const r = f.r * (0.4 + 0.6 * Math.min(1, u * 2.2)); ring.scale.set(r, r, r)
        const m = ring.material as THREE.MeshBasicMaterial; m.color.set(f.colour); m.opacity = 0.75 * (1 - u)
      }
      if (line && f.kind === 'bolt') {
        line.visible = true
        v.a.set(f.from.x, f.from.y, f.from.z); v.b.set(f.x, f.y, f.z)
        const len = v.a.distanceTo(v.b); line.position.copy(v.a).lerp(v.b, 0.5)
        v.q.setFromUnitVectors(v.up, v.b.clone().sub(v.a).normalize()); line.quaternion.copy(v.q); line.scale.set(1, len, 1)
        const m = line.material as THREE.MeshBasicMaterial; m.color.set(f.colour); m.opacity = 0.9 * (1 - u)
      }
    }
  })
  return (
    <>
      {[0, 1, 2, 3].map(i => (
        <group key={i}>
          <mesh ref={el => { rings.current[i] = el }} rotation-x={-Math.PI / 2} visible={false}><ringGeometry args={[0.85, 1, 32]} /><meshBasicMaterial transparent depthWrite={false} side={THREE.DoubleSide} /></mesh>
          <mesh ref={el => { lines.current[i] = el }} visible={false}><cylinderGeometry args={[0.05, 0.05, 1, 5, 1, true]} /><meshBasicMaterial transparent depthWrite={false} /></mesh>
        </group>
      ))}
    </>
  )
}

/** The sights, shared with the page's held gun (shared/fp-gun.tsx). IN: `aiming` (right mouse here, the phone's aim button from the
 *  page) and `ads` (the gun's eased adsT past ADS_TIGHT: the tighter cone). OUT: when a round last left (ms, recoil + the mark's
 *  flare) and how far a charge has built (0..1, the Charred Rifle). */
/** M152 LIVE (the Twins in the open world): the hand of the last 'fired' event since n0 (a pair alternates L R L R; unset = a single gun) */
const lastHand = (C: { events: { kind: string; hand?: 'left' | 'right' }[] }, n0: number): 'left' | 'right' | undefined => {
  for (let i = C.events.length - 1; i >= n0; i--) { const e = C.events[i]; if (e.kind === 'fired') return e.hand }
  return undefined
}
export interface SightLink { aiming: boolean; ads: boolean; firedAt: number; charge: number; hand?: 'left' | 'right'; reload?: { gun: string; left: number; total: number } }   // M369 s2: reload = the drawn gun's reload running (fp-gun's reload pose)   // M152 LIVE: hand = which Twin fired last (fp-gun kicks that one)

const NO_ROOFS: readonly RoofZone[] = []   // M360 s2
const NO_TOWERS: readonly { x0: number; z0: number; w: number; d: number }[] = []
export const STRAYS = { want: 0, inCity: false, near: 0 }   // M360 s12: the last top-up (probe only)
const NO_NESTS: readonly LostGround[] = []   // M384 s1
export function CombatLayer({ T, locked, frozen, paused, active, safe, onEvents, onHud, reviveKey, nodes = [], ownerOf, armed = true, gunId, reloadTick = 0, casts, onCast, eats, sight, channel, groundAt, mana, skin, spirits = false, roofs = NO_ROOFS, nests = NO_NESTS, onRoofFell, strayCity = null, strayTowers = NO_TOWERS }: {
  /** BETA M402 s5: a roof's big one FELL on this page (once per fall; the spine's act 5 closes on it) */
  onRoofFell?: (roofId: string) => void
  /** BETA M384 s1 (?lostgrounds=1): the lost grounds that nest Hollows (lost-grounds.ts nestRaise: a pack once per visit) */
  nests?: readonly LostGround[]
  /** M360 s2 (?tower=1): the tower roofs, each its own zone in the book (shared/zone-roof.ts); [] = none */
  roofs?: readonly RoofZone[]
  /** M360 s12 (?tower=1): the graybox city; a keeper (or mate) standing in it gets more strays (city.ts cityStrayTarget) */
  strayCity?: City | null
  /** M360 s12b: the city's towers (footprints): its extra strays may stand round them, never in them */
  strayTowers?: readonly { x0: number; z0: number; w: number; d: number }[]
  /** M127 s1: the keeper's following spirits may help in a fight (the one switch: useSpiritFight, every keeper since 11-24) */
  spirits?: boolean
  T: Terrain
  /** M34: the biome colour under a point (sRGB hex): what a Hollow's sheen borrows, and the colour its dispersal blooms */
  groundAt?: (x: number, z: number) => string
  /** M78: the keeper's mana bar; a reload pays from it (shared/vitals-economy.ts). Unset = free reloads. */
  mana?: { cur: number }
  /** M80: the keeper's own Mana Skin pool (hold F); blows drain it after a field's skin */
  skin?: { cur: number }
  locked: React.MutableRefObject<boolean>
  frozen: React.MutableRefObject<boolean>
  /** M351 s3 (Alex 12-01): the walkthrough's W11 card is up: the whole fight holds (no step, no damage in or out) */
  paused?: React.MutableRefObject<boolean>
  active: boolean
  safe?: { x: number; z: number; r: number }
  onEvents: (e: CombatEvent[]) => void
  onHud: (h: CombatHud) => void
  reviveKey: number
  /** Infected nodes on this tile: each wakes a champion when the keeper comes close. */
  nodes?: WildsNode[]
  /** Which node's ground a spot is (id), or undefined on a tile with no nodes: strays only well up where it is infected. */
  ownerOf?: (x: number, z: number) => string | undefined
  /** A gun is drawn (shared/stance.ts): only then does a click fire. */
  armed?: boolean
  /** WHICH gun is drawn (the loadout's primary or secondary, Alex 11-18): its stats replace the last gun's on a swap */
  gunId?: string | null
  /** bumped by the page when E (the phone's reload button) asks: reload */
  reloadTick?: number
  /** casts the page has paid for (shared/casting.ts), run along the eye's aim on the next frame */
  casts?: React.MutableRefObject<CastSpec[]>
  /** meals the page has spent (ather/cooking.ts › DISHES): heal amounts, applied to the keeper on the next frame */
  eats?: React.MutableRefObject<number[]>
  /** what each one did (how many it touched), for the message line */
  onCast?: (spec: CastSpec, hit: CastHit | null) => void
  /** the channel the keeper is holding (shared/use-casts.ts), drawn as a held beam */
  channel?: React.MutableRefObject<ChannelRun | null>
  /** aim down the sights + what the held gun shows (see SightLink) */
  sight?: React.MutableRefObject<SightLink>
}) {
  const fx = useRef<LiveFx[]>([])
  // M127 s1: the fight brain (shared/spirit-fight.ts). Off = this layer is exactly what it was.
  const sf = useRef<SpiritFight | null>(null)
  useEffect(() => {
    if (!spirits) return
    const f = sf.current = newSpiritFight(Date.now() >>> 0); setLiveFight(f)
    const g = window as unknown as { __spiritFight?: unknown }
    g.__spiritFight = () => ({ on: f.on, n: f.n, helps: f.helps, keeperDealt: f.keeperDealt, spiritDealt: f.spiritDealt, target: f.target, seen: { ...f.seen }, dials: { ...FIGHT },
      minds: [...f.minds].map(([id, m]) => ({ id, joined: m.joined, want: m.want, goal: m.goal, coming: m.coming, chase: m.chase ? m.chase.id : null })), slots: Object.fromEntries(f.slots), t: f.t, at: { ...f.at },
      spirits: liveSpirits().map(s => ({ id: s.id, x: s.x, y: s.y, z: s.z })), log: [...sfLog.current] })   // checks' hook: READ only
    return () => { sf.current = null; c.current.lures = undefined; setLiveFight(null); delete g.__spiritFight }
  }, [spirits])
  const sfLog = useRef<{ id: string; kind: string; target?: number; amount: number; keeper: number | null }[]>([])
  const { camera, gl, scene } = useThree()
  const c = useRef<Combat>(newCombat(Date.now() >>> 0))
  // world-flagsync 12-01 (shared/party-flags.ts): the fight flags this page RUNS. Solo = its own url; in a shared fight = the host's
  // (said on the party relay). `eff` starts as the url's, so a page alone (or a party nobody flags) runs exactly what it ran.
  const pf = useRef(newFlagBox(localFlags(typeof window !== 'undefined' ? window.location.search : '')))
  useEffect(() => { if (pf.current.eff.champ2) c.current.champ2 = true }, [])   // BETA M357 s1 (default off)
  useEffect(() => { liveSolids.combat = c.current; return () => { if (liveSolids.combat === c.current) liveSolids.combat = null } }, [])
  useEffect(() => {   // BETA M131 s1: ?rootwalkers=1 (default off for everyone): the hordes on ring 1's edge. Solo graybox: the url's word only
    if (!rootwalkersOn(window.location.search)) return
    c.current.roots = newRoots()
    const g = window as unknown as { __ather?: Record<string, unknown> }
    g.__ather = { ...(g.__ather ?? {}), roots: () => { const C = c.current, R = C.roots; if (!R) return null
      return { on: true, ring: { ...ROOT.ring, rimLen: RIM.len, rimN: RIM.x.length }, hordes: R.hordes.map(hd => ({ id: hd.id, s: hd.s, dir: hd.dir, at: rimAt(hd.s), n: C.hollows.filter(h => h.root?.horde === hd.id).length })),
        bodies: C.hollows.filter(h => h.root).map(h => ({ id: h.id, x: +h.x.toFixed(1), z: +h.z.toFixed(1), hp: Math.ceil(h.hp), state: h.state, role: h.root!.role, act: h.root!.act ?? null, off: +offEdge(h.x, h.z).toFixed(1), v: h.root!.v ?? null, link: !!h.root!.link, rally: +Math.max(0, (h.root!.rally ?? 0) - (C.clock ?? 0)).toFixed(1) })),
        links: R.links, breaks: R.breaks, drained: R.drained, rolls: R.rolls, bursts: R.bursts, rallies: R.rallies, rallied: R.rallied,   // M131 s2b
        slams: R.slams, snatches: R.snatches, settled: R.settled, raids: R.raids, spawned: R.spawned, immuneUntil: R.immuneUntil, clock: C.clock ?? 0,
        edgeNear: (x: number, z: number) => rimNear(x, z), rimAt: (s: number) => rimAt(s), inward: (x: number, z: number) => rimInward(x, z) } } }   // M131 s2a: the measured rim
  }, [])
  useEffect(() => { c.current.hollows2 = pf.current.eff.hollows2 }, [])   // BETA M358 s1: the Hollows pass (?hollows2=1, off by default)
  const HT = useRef(newTestStats(0)).current   // BETA M361: ?hollowtest=N (0 = off: every hook below reads HT.n first)
  useEffect(() => { HT.n = hollowTestN(window.location.search); if (!HT.n) return
    const g = window as unknown as { __ather?: Record<string, unknown> }
    g.__ather = { ...(g.__ather ?? {}), hollowTest: () => ({ n: HT.n, have: c.current.hollows.length, spawned: HT.spawned, simP50: +pct(HT.simMs, 0.5).toFixed(2), simP95: +pct(HT.simMs, 0.95).toFixed(2), popMs: +HT.popMs.toFixed(2), hp: c.current.keeper.hp }) }
  }, [HT])
  // BETA M363: ?spawnfeel=1 (+ inner/outer/rate/wedge/lead/jitter/cap/drop/god): Hollows rise in a V ahead of her travel, nothing pays,
  // no champion. Off without the flag (SPF.s null: every hook below reads it first); ?hollowtest wins if both are set. Dev readout, not copy.
  const SPF = useRef<{ s: SpawnFeelState | null; el: HTMLDivElement | null; shown: number }>({ s: null, el: null, shown: 0 }).current
  const sfDir = useMemo(() => new THREE.Vector3(), [])
  const sfM = useMemo(() => new THREE.Matrix4(), [])   // M363 s2: the camera's projection x view, for 'can she see it rise'
  useEffect(() => { const p = HT.n ? null : spawnFeelOf(window.location.search); if (!p) return
    SPF.s = newSpawnFeel(p)
    const el = document.createElement('div'); el.dataset.spawnfeel = '1'
    el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:60;pointer-events:none;font:11px/1.35 monospace;color:#e8f0e0;background:rgba(0,0,0,.55);padding:4px 6px;border-radius:4px;white-space:pre'
    document.body.appendChild(el); SPF.el = el
    const g = window as unknown as { __ather?: Record<string, unknown> }
    g.__ather = { ...(g.__ather ?? {}), spawnFeel: () => SPF.s && ({ p: { ...SPF.s.p }, alive: c.current.hollows.length, spawned: SPF.s.spawned, dropped: SPF.s.dropped, skipped: SPF.s.skipped, fell: { ...SPF.s.fell }, vx: SPF.s.vx, vz: SPF.s.vz, hp: c.current.keeper.hp, log: SPF.s.log.slice() }) }
    return () => { el.remove(); SPF.el = null; SPF.s = null }
  }, [HT, SPF])
  useEffect(() => () => setAmmoFeed(null), [])
  // ── M28 SHARED FIGHTS (shared/fight-share.ts): in a party with someone here, one keeper (M156 s2: the party starter, party-host.ts) hosts the Hollows and relays a
  // snapshot; the others draw it (C.remote). Solo = today's game exactly. The latest snapshot waits here for the frame loop.
  const net = useRef({ snap: null as Snap | null, fresh: false, snapT: 0, host: true, share: false, hostId: '',
    // slice 3: hits a guest owes the host, hits the host owes its sim, kills a guest owes its drops; the host's drop-watch
    outHits: [] as { id: number; dmg: number; n?: string }[], hitT: 0, inHits: [] as { from: string; row: HitRow }[], inKills: [] as KillRow[], seen: new Set<number>(), wasHost: false, inHurt: [] as number[],
    // M156 s3: the champion shared
    shown: null as Shown | null, joined: new Map<string, number>(), mates: undefined as { id: string; x: number; y: number; z: number }[] | undefined, inDowns: [] as { from: string; data: unknown }[], inHands: [] as { from: string; data: unknown }[], budget: new Map<string, HitBudget>(), hostAt: 0, again: [] as { at: number; to: string; data: unknown }[], hand: null as { n: string; b: number; h: number } | null })
  // M348 s2 (?bubbles=1, off by default): the zone book (shared/zone-owner.ts) runs live but does NOTHING to the fight yet: who owns
  // which Wilds zone, claimed on the party relay, settled by rank, handed over on leave. Checks read window.__zones.
  const zb = useRef({ on: pf.current.eff.bubbles, book: newBook(), joined: new Map<string, number>(), sent: 0, heardN: new Map<string, number>(), ticks: 0, why: '' as string, err: '' as string, arrive: 0, frames: 0,
    // M348 s3: the book is ticking (bubbles fight on); rows heard from other owners; counts for checks
    live: false, inZ: [] as { from: string; rows: ZRow[]; hand: boolean }[], handed: 0, took: 0, zsent: 0, zheard: 0,
    // M348 s4: each runner's champion as last heard; champions handed / taken over; the world host's outcomes taken (once each), heard, sent
    champs: new Map() as Champs, tomb: newTomb(), chanded: 0, ctook: 0, outs: new Map<string, number>(), inOut: [] as { from: string; data: unknown }[], outTaken: [] as string[], outSent: 0 })
  const zonesApi = useRef<unknown>(null)
  const [bubOn, setBubOn] = useState(zb.current.on)   // world-flagsync: the extra champion slots follow the party's bubbles flag
  useEffect(() => {
    let off: (() => void) | null = null
    const hook = () => { const n = openNet(); if (!n || off) return; off = n.onRelay(m => {
      const N = net.current
      if (m.kind === FLAGS_KIND) { const f = decodeFlags(m.data); if (f) pf.current.heard.set(m.from, f); return }   // world-flagsync: a mate's url flags
      if (m.kind === WALL_KIND) { hearWall(c.current, m.from, m.data); return }
      if (m.kind === WALL_BREAK_KIND) { const C = c.current, f = wallOfBreak(m.data, C.fields ?? [], openNet()?.self ?? ''); if (f) { f.until = C.clock ?? 0; ST.heard++ } return }   // M449: a mate's Meltbore bored a wall through   // M428 s3: a keeper's lasting wall, laid here on my clock
      if (m.kind === ZONE_KIND) { const Z = zb.current; Z.heardN.set(m.from, (Z.heardN.get(m.from) ?? 0) + 1); hearClaim(Z.book, m.from, m.data, performance.now()); return }   // world-flagsync: heard even while off (the host's flags may switch it on)
      if (m.kind === ZSNAP_KIND || m.kind === ZHAND_KIND) { const Z = zb.current; if (!Z.on) return   // M348 s3: an owner's Hollows (and, from the world host, the champion)
        Z.zheard++; if (Z.inZ.length < 24) Z.inZ.push({ from: m.from, rows: decodeRows(m.data), hand: m.kind === ZHAND_KIND })
        hearChamp(Z.champs, m.from, (m.data as { c?: unknown; cs?: unknown } | null)?.cs ?? (m.data as { c?: unknown } | null)?.c, performance.now(), m.kind === ZHAND_KIND)   // s6: `cs` = all of the runner's   // M348 s4: the runner's champion (each zone owner's)
        return }
      if (m.kind === ZOUT_KIND) { const Z = zb.current; if (Z.on && Z.inOut.length < 10) Z.inOut.push({ from: m.from, data: m.data }); return }   // M348 s4: a mate's outcome (I may be the world host)
      const bub = !!c.current.bubbles
      if (m.kind === SNAP_KIND && m.from === N.hostId) { N.snap = m.data as Snap; N.fresh = true }
      else if (m.kind === HIT_KIND && (N.host || bub) && N.share) N.inHits.push(...decodeHits(m.data).slice(0, 40 - N.inHits.length).map(row => ({ from: m.from, row })))
      else if (m.kind === DOWN_KIND && N.inDowns.length < 10) N.inDowns.push({ from: m.from, data: m.data })
      else if (m.kind === HAND_KIND && N.inHands.length < 10) N.inHands.push({ from: m.from, data: m.data })
      else if (m.kind === KILL_KIND && (bub || (m.from === N.hostId && !N.host))) N.inKills.push(...decodeKills(m.data))
      else if (m.kind === HURT_KIND && (bub || (m.from === N.hostId && !N.host)) && N.share) { const d = decodeHurt(m.data); if (d !== null && N.inHurt.length < 10) { N.inHurt.push(d); const kk = decodeKick(m.data); if (kk) sendKick(kk) } }   // #1651; M357 s3: its shove
    }) }
    hook(); const t = setInterval(hook, 1000)   // the socket hook may mount after this layer
    const g = window as unknown as { __fight?: unknown }
    g.__fight = { host: () => net.current.host, sharing: () => net.current.share, hostId: () => net.current.hostId,
      ids: () => c.current.hollows.map(h => ({ id: h.id, kind: h.kind, x: +h.x.toFixed(1), y: +h.y.toFixed(2), z: +h.z.toFixed(1), hp: Math.ceil(h.hp), fx: Object.entries(h.fx ?? {}).filter(([, v]) => (v ?? 0) > 0).map(([k]) => k) })),   // M453 s2: fx = the statuses it wears now
      eye: () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z }),   // where a round starts (checks aim from here)
      champ: () => { const h = c.current.champ; return h ? { node: h.nodeId, bar: h.bar, hp: Math.ceil(h.hp), state: h.state, x: h.x, y: h.y, z: h.z, remote: !!c.current.remote } : null },   // M156 s3
      drops: () => c.current.drops.length, hp: () => Math.ceil(c.current.keeper.hp), others: () => (c.current.others ?? []).map(o => o.id) ,
      // M435 check hook (scripts/m435-solid-wall-check.mts): READ only. Does the segment a->b meet a structure here (the query a round
      // and a spit stop on: obstacles.ts, standing solid walls included)? t along it, or null
      solidCut: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => T.structures ? segmentHit(T.structures, ax, ay, az, bx, by, bz)?.t ?? null : null,
      hurt: (n: number) => { if (!navigator.webdriver) return; const k = c.current.keeper; if (k.hp > 0) k.hp = Math.max(1, k.hp - n) },   // M434 check hook (scripts/m434-mend-orbs-check.mts): automation only, a keeper below full to take Mend's orbs
      hides: () => (c.current.hides ?? []).map(h => ({ moveId: h.moveId, r: h.r, left: +(h.until - (c.current.clock ?? 0)).toFixed(2) })),   // M450 check hook: READ only
      // M451 check hook (scripts/m451-threshold-bubble-check.mts): automation only, a real blow of `n` through hurtKeeper (the bubble first)
      // M452: `src` 'gun:<id>' / 'cast:<id>' = a manalic blow (the mana skin rule); absent = a Hollow's. Returns my own skin too.
      blow: (n: number, src?: string) => { if (!navigator.webdriver || !(n > 0) || n > 50) return null; const C = c.current, hp0 = C.keeper.hp, skin0 = C.skin?.cur ?? 0; C.bubble = wornBubble(); const [sk, sid] = (src ?? '').split(':'); hurtKeeper(C, n, sk === 'gun' || sk === 'cast' ? { kind: sk, id: sid } : undefined); return { hp0, hp: C.keeper.hp, bubble: C.bubble ? C.bubble.hp : null, skin0, skin: C.skin?.cur ?? 0 } },
      // M407 s3 check hook (scripts/m407-grey-arena-check.mts): what `dmg` costs this Hollow through the live hit path (applyNetHit: vulnerable x1.3)
      sticks: () => ({ live: (c.current.sticks ?? []).map(s => ({ id: s.id, on: s.on, born: s.born, until: s.until, dps: s.dps, paid: +s.paid.toFixed(2), x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2) })), log: [...ST.log], sent: ST.sent, heard: ST.heard, clock: c.current.clock ?? 0 }),   // M449 check hook: READ only
      bolts: () => ({ launched: BL.launched, live: (c.current.bolts ?? []).map(b => ({ id: b.id, move: b.moveId, born: b.born, speed: b.speed, reach: b.reach, went: +b.went.toFixed(2), x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2) })), log: [...BL.log], clock: c.current.clock ?? 0 }),   // M442 check hook: READ only
      // M453 check hook (scripts/m453-flame-barrage-check.mts): automation only, cast `moveId` down the aim now, through the same path a
      // worn cast takes into this fight (benchCastSpec -> runCast). No mana, no cooldown: the check needs a SHELVED move (Flame Barrage).
      castNow: (moveId: string) => { if (!navigator.webdriver || !casts || castForMove(moveId).archetype === 'unbuilt') return false; casts.current.push(benchCastSpec(castForMove(moveId))); return true },
      boltSpeed: (v: number) => { if (navigator.webdriver) BL.speed = v },   // M442 check hook: automation only, the next bolts fly at v m/s (0 = their own)
      shift: (id: number, x: number, z: number) => { if (!navigator.webdriver) return false; const h = c.current.hollows.find(o => o.id === id); if (!h) return false; h.x = x; h.z = z; h.y = T.heightAt(x, z); if (BL.held.has(id)) BL.held.set(id, { x, z, up: BL.held.get(id)!.up }); return true },   // M442 check hook: automation only, a Hollow steps out of a bolt's path
      // M442 s2 check hooks, automation only: `hold` roots a ?hollowtest Hollow where it stands (it no longer walks at the keeper: each frame
      // puts it back after the sim), so a bolt's flight time is the check's distance; `cue` steps a held Hollow to x,z the frame the next
      // live bolt has flown `went` m (in sim time, not on a poll), then `cue()` reads when it fired (game-s) or null
      hold: (id: number, on: boolean) => { if (!navigator.webdriver) return false; const h = c.current.hollows.find(o => o.id === id); if (!h) return false; if (on) BL.held.set(id, { x: h.x, z: h.z, up: h.y - T.heightAt(h.x, h.z) }); else BL.held.delete(id); return true },
      cue: (id?: number, went?: number, x?: number, z?: number) => { if (!navigator.webdriver) return null; if (id !== undefined && went !== undefined && x !== undefined && z !== undefined) BL.cue = { id, went, x, z, fired: null }; return BL.cue ? { ...BL.cue } : null },
      hitTest: (id: number, dmg: number) => { const h = c.current.hollows.find(o => o.id === id); if (!h) return null; const b = h.hp; applyNetHit(c.current, id, dmg); return b - h.hp } }   // checks' hook: READ only (#1651: hp, others)
    // BETA M364 s1: a tap-ping (shared/party-ping.ts › aimPick) can land on a live Hollow: its body as an aim sphere, near the ray's start
    setAimSource('hollows', (x, z, r) => c.current.hollows.filter(h => h.hp > 0 && Math.hypot(h.x - x, h.z - z) <= r)
      .map(h => ({ kind: 'hollow' as const, x: h.x, y: h.kind === 'floater' ? h.y : h.y + 1.2, z: h.z, r: h.kind === 'floater' ? 0.7 : 0.9 })))
    const gz = window as unknown as { __zones?: unknown }, Z = zb.current
    const zones = { on: () => true, self: () => openNet()?.self ?? null, owners: () => ({ ...Z.book.owners }), mine: () => { const me = openNet()?.self; return me ? zonesOf(Z.book.owners, me) : [] },
      log: () => Z.book.log.slice(), heard: () => Object.fromEntries([...Z.book.heard].map(([k, v]) => [k, v.zones])), sent: () => Z.sent, heardFrom: () => Object.fromEntries(Z.heardN),
      at: (x: number, z: number) => zoneAt(x, z).id, why: () => ({ ticks: Z.ticks, why: Z.why, err: Z.err }),
      // M348 s5 checks: the champion I run sinks home now (as stepChampion's sink: gone, no event); a runner's hand word heard as if relayed
      sink: () => { const h = c.current.champ; if (!h || h.by !== undefined) return null; const row = encodeChamp(h); dropChamp(c.current, h); return row },
      hear: (from: string, row: unknown) => { hearChamp(Z.champs, from, row, performance.now(), true); return true },
      // M348 s3: the fight under the book: is it on, and every Hollow here with who runs it (null = me)
      fight: () => ({ on: !!c.current.bubbles, handed: Z.handed, took: Z.took, sent: Z.zsent, heard: Z.zheard, nextId: c.current.nextId,
        // M348 s4: the champion here (by = its runner, null = me), what each runner says of theirs, hand-overs, take-overs, outcomes
        champ: (() => { const h = c.current.champ; return h ? { node: h.nodeId, by: h.by ?? null, bar: h.bar, hp: Math.ceil(h.hp), state: h.state } : null })(),
        all: allChamps(c.current).map(h => ({ node: h.nodeId, by: h.by ?? null, bar: h.bar, hp: Math.ceil(h.hp), state: h.state, x: Math.round(h.x), z: Math.round(h.z) })),   // M348 s6: every champion on the page
        champs: Object.fromEntries([...Z.champs].map(([k, v]) => [k, { node: v.row[0], bar: v.row[6], hp: v.row[7], hand: v.hand }])), chanded: Z.chanded, ctook: Z.ctook, outTaken: Z.outTaken.slice(), outSent: Z.outSent,
        tomb: [...Z.tomb.gone.keys()], ran: Z.tomb.ran ?? null,   // M348 s5: champions done here (an echo of these is never taken over)
        hollows: (c.current.hollows as ZHollow[]).map(h => ({ id: h.id, by: h.by ?? null, home: h.home ?? null, hp: Math.ceil(h.hp), x: Math.round(h.x), z: Math.round(h.z) })) }),
      // M360 s2: the roofs here, who holds each (book), and the rooftop Hollows on this page (by = runner, null = me; y = drawn)
      roofs: () => roofsRef.current.map(r => ({ id: r.id, y: r.y, x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, owner: Z.book.owners[r.id] ?? null, mine: roofMine(c.current.hollows, r).length,
        hollows: (c.current.hollows as ZHollow[]).filter(h => h.home === r.id && h.hp > 0).map(h => ({ id: h.id, kind: h.kind, by: h.by ?? null, hp: Math.ceil(h.hp), maxHp: h.maxHp, x: Math.round(h.x * 10) / 10, y: Math.round(h.y * 10) / 10, z: Math.round(h.z * 10) / 10 })),
        // M360 s5: the rooftop boss: its phase here, and the boss on this page (by = its runner, null = me)
        phase: roofSteps.current[r.id]?.phase ?? null, boss: (() => { const h = allChamps(c.current).find(x => x.nodeId === roofBossId(r.id)); return h ? { by: h.by ?? null, bar: h.bar, hp: Math.ceil(h.hp), state: h.state, x: Math.round(h.x * 10) / 10, y: Math.round(h.y * 10) / 10, z: Math.round(h.z * 10) / 10 } : null })(),
        fell: spent.current.has(roofBossId(r.id)), diag: roofDiag.current[r.id] ?? null, gateBits: { ht: HT.n, spf: !!SPF.s, bubbles: !!c.current.bubbles, remote: !!c.current.remote } })),   // BETA M533: diag = the last frame's roof step inputs + raise/spawn counts (null = the roof step never ran here)
      // M360 s5 check hook: the rooftop wave I run cleared now (each through the net-hit kill path, as a round would)
      roofClear: () => { let n = 0; for (const r of roofsRef.current) for (const h of roofMine(c.current.hollows, r)) { for (let k = 0; k < 400 && h.hp > 0; k++) applyNetHit(c.current, h.id, NET_HIT_MAX); n++ } return n },   // one net-hit's worth at a time (a bigger one is refused)
      // the rooftop boss I run takes `dmg` through the one hurt path (as a round's damage lands); `fell`: its last bar, then down
      roofHurt: (dmg: number) => { const ch = allChamps(c.current).find(x => isRoofBoss(x.nodeId) && x.by === undefined); if (!ch) return null; hurtChampion(c.current, T, ch, dmg); return { bar: ch.bar, hp: Math.ceil(ch.hp), state: ch.state } },
      roofFell: () => { const ch = allChamps(c.current).find(x => isRoofBoss(x.nodeId) && x.by === undefined); if (!ch) return false; ch.state = 'idle'; ch.bar = 2; ch.hp = 1; hurtChampion(c.current, T, ch, 1e6); for (const e of c.current.events) if (e.kind === 'champ-down') spent.current.add(e.nodeId); return true } }   // BETA M402 s5 (roofFell): between frames the next step clears this champ-down: record it, or a solo page never hears the fall
    zonesApi.current = zones; if (Z.on) gz.__zones = zones; (window as unknown as { __roofHook?: unknown }).__roofHook = zones   // BETA M402 s5: the roof hooks for a solo check (spine tower), bubbles or not   // world-flagsync: (un)set again when the party's bubbles flag flips
    // world-flagsync checks' hook: READ only. The flags this page runs, its url's, and whose they are (url = its own, host = the host's word)
    const gf = window as unknown as { __flags?: unknown }
    gf.__flags = () => { const F = pf.current, N = net.current; return { ...F.eff, local: { ...F.local }, from: N.share && N.hostId && N.hostId !== openNet()?.self && F.heard.has(N.hostId) ? 'host' : 'url', hostId: N.hostId, said: F.said, heard: Object.fromEntries([...F.heard].map(([k, v]) => [k, encodeFlags(v).f])) } }
    return () => { clearInterval(t); off?.(); delete g.__fight; delete gz.__zones; delete gf.__flags; setAimSource('hollows', null) }
  }, [])   // M33: leaving the Wilds, Morel's bubble has no gun to read   // the keeper's walker reads c.pieces as solids (dynamic-solids.ts)
  const [ids, setIds] = useState<{ id: number; kind: string }[]>([])
  // M34: what the goop borrows (read through a ref: bodies never re-render for it), last positions, dispersals in flight
  const goopWorld = useRef<GoopWorld>({ groundAt: groundAt ?? (() => GRASS), nodes })
  goopWorld.current = { groundAt: groundAt ?? (() => GRASS), nodes }
  const lastAt = useRef(new Map<number, { x: number; y: number; z: number }>())
  const lastHp = useRef(new Map<number, number>())   // M291: a hit's damage number = the hp it took (no sim number is read or changed)
  const lastState = useRef(new Map<number, string>())   // M36: the windup's EDGE (a tell sounds once, as the gather starts)
  const dispersals = useRef<Dispersal[]>([])
  const held = useRef(false)   // M33: the left button really down (trigger is cleared per shot on a semi-auto)
  const pulled = useRef(false)   // M148: pressed since the last frame, so a tap shorter than a slow frame is still one burst
  const trigger = useRef(false), mouseAim = useRef(false), popT = useRef(0), hudT = useRef(0)
  const hud = useRef<CombatHud>({ hp: 100, maxHp: 100, ammo: 12, clip: 12, reloading: false, reloadable: false, hurtAt: -9, hitAt: -9, gun: c.current.gun.name, champ: null })
  const roundsMesh = useRef<THREE.InstancedMesh>(null), dropsMesh = useRef<THREE.InstancedMesh>(null), spitsMesh = useRef<THREE.InstancedMesh>(null)
  const aim = useMemo(() => new THREE.Vector3(), [])
  const m4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), s = useMemo(() => new THREE.Vector3(), [])
  const p = useMemo(() => new THREE.Vector3(), []), fwd = useMemo(() => new THREE.Vector3(0, 0, 1), [])

  const nodesRef = useRef(nodes); nodesRef.current = nodes
  const settled = useRef(0)
  useEffect(() => { if (!active) { settled.current = 0; zb.current.arrive = 0; zb.current.frames = 0; if (c.current.remote || c.current.champ?.by !== undefined) c.current.champ = undefined; if (c.current.champs) c.current.champs = c.current.champs.filter(x => x.by === undefined) } }, [active])   // M156 s3: a champion of the host's is not carried out of their Wilds
  // M34 heap (11-19): inactive = every Hollow unmounted (the early return below), so the cached ground envs are nobody's.
  // Free them after a moment, so a waymark fade inside the Wilds does not rebuild them for nothing.
  useEffect(() => { if (active) return; const t = setTimeout(releaseGroundEnvs, 5000); return () => clearTimeout(t) }, [active])
  useEffect(() => {   // BETA M459 s3: the pad's aim assist (shared/aim-assist.ts) sees the live Hollows while this fight is up. HOLLOWS
    // ONLY (never a keeper); a body the eye cannot see (the ground, a tower, a structure or solid wall between) is not clear
    if (!active) return
    const d = new THREE.Vector3()
    setAssistSource(() => {
      if (frozen.current) return null
      camera.getWorldDirection(d)
      const e = camera.position
      return { eye: { x: e.x, y: e.y, z: e.z }, dir: { x: d.x, y: d.y, z: d.z },
        targets: c.current.hollows.filter(h => h.hp > 0).map(h => ({ x: h.x, y: h.y + BODY_Y, z: h.z, r: BODY_R, kind: 'hollow' as const })),
        clear: t => groundEntry(T, e.x, e.y, e.z, t.x, t.y, t.z) === null && sees(T, e.x, e.y, e.z, t.x, t.y, t.z) }
    })
    return () => setAssistSource(null)
  }, [active, T, camera])   // eslint-disable-line react-hooks/exhaustive-deps
  const armedRef = useRef(armed); armedRef.current = armed
  // the drawn gun: any range gun (gunplay.ts, which holds the Charred Rifle, Backbone, Roar too) or an engine weapon. A swap
  // takes the new gun's stats and its own clip; a charge in progress is dropped.
  const charging = useRef(-1)
  // M93 s4: the gun's fitted sigil (Idris) tunes it. A new cut on the gun in hand re-tunes it in place (ammo kept); a swap
  // takes the new gun with the clip it was put away with (M176).
  const loadout = useLoadout(), birth = useBirth(), tuneKey = gunId ? sigilKey(loadout, gunId, birth) : ''
  useEffect(() => {
    if (!gunId) return
    const row = RANGE_GUNS.find(x => x.id === gunId) ?? weaponDef(gunId)
    if (!row) return
    const g = armedGun('burst' in row ? dialedGun(row as RangeGun) : row, loadout, birth)   // M148: the gun tuner's burst rhythm, this browser's
    const same = c.current.gun.id === g.id
    swapGun(c.current, g)   // M176: each gun keeps its own clip
    if (!same) { charging.current = -1; dropBurst(c.current) }
  }, [gunId, tuneKey])   // eslint-disable-line react-hooks/exhaustive-deps
  const carriedRef = useRef<string[]>([]); carriedRef.current = [loadout.primary, loadout.secondary].filter((x): x is string => !!x)
  const offSig = useRef('')   // M176: what the page was last told off the Wilds
  const ownerRef = useRef(ownerOf); ownerRef.current = ownerOf
  const roofsRef = useRef(roofs); roofsRef.current = roofs
  const strayCityRef = useRef(strayCity); strayCityRef.current = strayCity
  const strayTowersRef = useRef(strayTowers); strayTowersRef.current = strayTowers
  const nestsRef = useRef(nests); nestsRef.current = nests   // M384 s1
  const nestRaised = useRef(new Set<string>())
  const roofFill = useRef(newRoofFill()).current   // M360 s2
  const roofFellSaid = useRef(new Set<string>()), onRoofFellRef = useRef(onRoofFell); onRoofFellRef.current = onRoofFell   // BETA M402 s5
  const roofBoss = useRef(newRoofBossBook()).current, roofSteps = useRef<Record<string, RoofStep>>({})   // M360 s5
  const roofDiag = useRef<Record<string, { gate: string; holding: boolean; raised: boolean; alive: number; settled: number; hp: number; feetY: number; raises: number; made: number }>>({})   // BETA M533: why a roof's wave did (not) rise (the check's fail line)
  const spent = useRef(new Set<string>())   // cleared this visit: never re-woken before the page drops it
  // once the page's list has caught up (the cleared node dropped out, or the spread brought one back), forget the bridge
  useEffect(() => { spent.current.clear() }, [nodes])
  /** M120 s2 checks only (__ather.spend): nodes treated as cleared for this page's life, NOT dropped when the node list reloads
   *  (the list reloads as tiles stream in, and a probe clear that vanishes mid-check proves nothing). Nothing is saved. */
  const probeSpent = useRef(new Set<string>())
  // ★ tell the page at once (M20, Alex 11-18 'spawned in the home plot with 2 hp'): revive() always set full health, but the
  // HUD only hears from the frame loop below, which stops off the Wilds, so the plot kept showing the last hp of the fight
  const onHudRef = useRef(onHud); onHudRef.current = onHud
  const onEventsRef = useRef(onEvents); onEventsRef.current = onEvents
  useEffect(() => {
    revive(c.current); setIds([])
    if (!reviveKey) return
    const k = c.current.keeper
    onHudRef.current({ ...hud.current, gun: c.current.gun.name, hp: k.hp, maxHp: k.maxHp, ammo: k.ammo, clip: c.current.gun.clip, reloading: false, reloadable: false, champ: null })
  }, [reviveKey])
  // M78: a refused reload (short of mana) is said at once; stepCombat clears c.events each frame, so it never waits for the flush
  const sayDry = (C: Combat, n0: number) => { if (C.events.slice(n0).some(e => e.kind === 'reload-dry')) onEventsRef.current([{ kind: 'reload-dry' }]) }
  useEffect(() => { if (reloadTick) { const C = c.current; C.mana = mana; const n0 = C.events.length; reload(C); if (C.keeper.reloading > 0) playReload(); sayDry(C, n0) } }, [reloadTick])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const down = (e: MouseEvent) => {
      if (e.button === 0 && locked.current && !frozen.current) { trigger.current = true; held.current = true; pulled.current = true }
      if (e.button === 2 && locked.current && !frozen.current) mouseAim.current = true   // hold right-click: the sights
    }
    const up = (e: MouseEvent) => { if (e.button === 0) { trigger.current = false; held.current = false } if (e.button === 2) mouseAim.current = false }
    const menu = (e: MouseEvent) => { if (locked.current) e.preventDefault() }   // right-click is the sights, never the browser menu
    window.addEventListener('contextmenu', menu)
    // R is the STANCE's now (shared/stance.ts: draw / swap / hold to stow); E reloads via reloadTick (M176)
    window.addEventListener('mousedown', down); window.addEventListener('mouseup', up)
    // probes for tests and scripted shots
    const g = window as unknown as { __ather?: Record<string, unknown> }
    g.__ather = { ...(g.__ather ?? {}), combat: () => c.current, calls: () => gl.info.render.calls,   // M34: draw calls per frame (hollow-look-check)
      dispersing: () => dispersals.current.map(d => ({ ...d })), dispersed: () => ({ ...DISPERSE_SEEN }),   // M34: in flight / what was drawn (hollow-look-check)
      strays: () => ({ ...STRAYS }),   // M360 s12: the last stray top-up's target, and was the keeper in the city (m360-city-strays-check)
      strayGround: (x: number, z: number) => ({ street: !!strayCityRef.current && cityStreet(strayCityRef.current, strayTowersRef.current, x, z), walk: T.walkable(x, z) }),   // s12b: the city's open ground / the fight's ground (no building)
      spawn: (dx = 0, dz = -10, kind: HollowKind | 'crawler' = 'shambler') => {
      const f = camera.getWorldDirection(new THREE.Vector3()); const x = camera.position.x + f.x * -dz + dx, z = camera.position.z + f.z * -dz
      if (kind === 'crawler') return spawnCrawler(c.current, T, x, z, c.current.champ?.nodeId ?? 'probe').id   // M358 s4: a champion's crawler (its node's, else a probe's)
      return spawnHollow(c.current, T, x, z, kind).id
    }, camAim: () => { const f = camera.getWorldDirection(new THREE.Vector3()); return { x: f.x, y: f.y, z: f.z, cx: camera.position.x, cy: camera.position.y, cz: camera.position.z } }, nodes: () => nodesRef.current, walls: (x0: number, z0: number, x1: number, z1: number) => T.structures ? [...T.structures(x0, z0, x1, z1)] : [], fall: () => { c.current.keeper.hp = 0; onEventsRef.current([{ kind: 'down' }]) }, drained: (x: number, z: number) => c.current.drained?.(x, z) ?? null, owner: (x: number, z: number) => ownerRef.current?.(x, z) ?? null,
      spend: (id: string) => { probeSpent.current.add(id) }, flit: flitProbe, walker: walkerProbe, drawnScale: (id: number) => DRAWN_SCALE.get(id) ?? null,   // M120 s2 checks: clear a node for THIS visit only (nothing saved)
      wake: (i = 0) => { const n = nodesRef.current[i]; if (n && !c.current.champ && !c.current.remote) wakeChampion(c.current, T, n) },
      // M252 checks: the champion falls now (its last bar, through the one hurt path); the masks and the crumble as they stand
      fell: () => { const ch = c.current.champ; if (!ch || champRemote(c.current, ch)) return false; ch.state = 'idle'; ch.bar = 2; ch.hp = 1; hurtChampion(c.current, T, ch, 1e6); return true },
      infection: () => infectionProbe(c.current, nodesRef.current, id => spent.current.has(id) || probeSpent.current.has(id)) }
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('mouseup', up); window.removeEventListener('contextmenu', menu) }
  }, [locked, frozen, camera, T, gl])

  useFrame((_, rawDt) => {
    const C = c.current
    HF.now = _.clock.elapsedTime   // M291: the hit-feel clock = the pose clock
    C.mana = mana
    C.bubble = wornBubble()   // M451
    C.noPay = HT.n > 0 || !!SPF.s   // BETA M361: ?hollowtest pays nothing (no grey matter dropped); M363 ?spawnfeel the same
    // M176: the guns not in hand, in every zone (real time: the dial is seconds, not frames). Off the Wilds nothing else steps a
    // reload or tells the page about one.
    stepAway(C, Math.min(rawDt, 1), armedRef.current, carriedRef.current, !active)
    if (sight) sight.current.reload = { gun: C.gun.id, left: Math.max(0, C.keeper.reloading), total: C.gun.reloadTime }   // M369 s2: fp-gun's reload pose (every zone)
    if (!active) {
      const k = C.keeper, sig = `${C.gun.id}|${k.ammo}|${k.reloading > 0}|${canReload(C)}`
      if (sig !== offSig.current) { offSig.current = sig; onHud({ ...hud.current, ...skinOf(C), gun: C.gun.name, hp: k.hp, maxHp: k.maxHp, ammo: k.ammo, clip: C.gun.clip, reloading: k.reloading > 0, reloadable: canReload(C), champ: null }) }
      return
    }
    offSig.current = ''
    if (paused?.current) return   // M351 s3: W11's card: Hollows / champion / rounds all hold where they are
    const dt = Math.min(rawDt, 1 / 20)
    C.skin = skin   // M78 / M80: reloads pay from the keeper's bar (the page's manaRef object, stable)
    { const f = frameStats(getLook()); C.keeper.hit = f.hit; C.keeper.takes = f.damage }   // M29: the keeper's FRAME
    const feet = { x: camera.position.x, y: camera.position.y - EYE, z: camera.position.z }
    popT.current -= dt
    if (SPF.s && !net.current.share) {   // BETA M363: the spawn-feel V, every frame, solo (a party runs the real rules)
      const S = SPF.s; noteFeet(S, feet.x, feet.z, Math.min(rawDt, 1)); camera.getWorldDirection(sfDir)
      // M363 s2: what the camera sees this frame (seen=0: still passed, so each spawn logs its camera, but the spot is s1's exactly). far = the fog's end
      const pc = camera as THREE.PerspectiveCamera, sfYaw = Math.atan2(sfDir.x, sfDir.z)
      sfM.multiplyMatrices(pc.projectionMatrix, pc.matrixWorldInverse)
      const view = { m: sfM.elements, cx: camera.position.x, cy: camera.position.y, cz: camera.position.z,
        halfH: Math.atan(Math.tan(pc.fov * Math.PI / 360) * pc.aspect), yaw: sfYaw, far: scene.fog instanceof THREE.Fog ? Math.min(scene.fog.far, pc.far) : pc.far }
      if (settled.current > SETTLE) stepSpawnFeel(S, C, T, feet.x, feet.z, sfYaw, dt, undefined, view)
      if (S.p.god) holdKeeper(C)
      if ((SPF.shown -= dt) <= 0 && SPF.el) { SPF.shown = 0.25; SPF.el.textContent = spawnFeelReadout(S, C.hollows.length) }
    }
    // a champion rises out of an infected node when the keeper comes close, once they have SETTLED: for the first
    // frames after an arrival the camera still holds the last zone's spot (prod 11-15: the plot's threshold (0,10) sits
    // 22 m from the Wilds' centre node, and every arrival woke it from 600 m away)
    settled.current += dt
    const heard: CombatEvent[] = []   // M156 s3: what the host's word of the champion tells this keeper's page
    // M28: host or guest, decided from the live roster every frame (a leaver hands the Hollows to the next in line)
    {
      const n = openNet(), live = n && n.zone === 'open:wilds' ? n.live() : []
      const N = net.current, wasRemote = !!C.remote, wasHosting = N.share && N.host
      N.share = !!n && sharing(n.party, live)
      N.hostId = N.share ? partyHost(n!.self, live) : ''
      N.host = !N.share || N.hostId === n!.self
      C.remote = !N.host
      const P = openPeers().current, peer = (id: string) => { const p = live.includes(id) ? P?.get(id) : undefined; return p ? { id, x: p.tx, y: p.ty, z: p.tz } : undefined }
      const at = performance.now()
      if (!C.bubbles && C.remote && wasHosting && C.champ) N.hand = encodeHand(C.champ)   // the host is back: the fight I kept for them
      if (!wasHosting && N.share && N.host) N.hostAt = at
      { const F = pf.current   // world-flagsync 12-01: say my url's flags to mates here (new ones at once, then every RESEND_MS); run the host's
        const t = tickFlags(F, N.share && !!n, n?.self ?? '', N.hostId, live, at), eff = F.eff
        if (t.say && n) n.relay(FLAGS_KIND, t.say)
        if (t.changed) {
          C.champ2 = eff.champ2 || undefined; C.hollows2 = eff.hollows2
          const Z = zb.current
          if (Z.on !== eff.bubbles) { Z.on = eff.bubbles; if (!Z.on) { Z.book = newBook(); Z.joined.clear(); Z.arrive = 0; Z.frames = 0 }
            const gz = window as unknown as { __zones?: unknown }; if (Z.on && zonesApi.current) gz.__zones = zonesApi.current; else delete gz.__zones
            setBubOn(Z.on) } } }
      if (wasRemote && N.host && !n?.party) C.champ = undefined             // I left the party: its champion is not mine
      if (N.hand && C.remote && n) { for (const d of [0, ...DOWN_AGAIN]) N.again.push({ at: at + d, to: N.hostId, data: { hand: N.hand } }); N.hand = null }
      const Zb = zb.current, bb = Zb.on && Zb.live && N.share && !!n?.party && n.zone === 'open:wilds'   // M348 s3: the zone owners run the Hollows
      if (bb !== !!C.bubbles) { if (bb) { enterBubbles(C, n!.self, C.remote ? N.hostId : null); if (C.champ && C.remote) C.champ.by = N.hostId } else { leaveBubbles(C); Zb.inZ = []; Zb.champs.clear(); Zb.tomb = newTomb(); if (C.champ) C.champ.by = undefined; C.champs = undefined } C.bubbles = bb }
      if (C.bubbles && n) {
        N.fresh = false
        { // M348 s4: the champion of each zone is its owner's: mine stays mine while its zone is, handed on when not; else take over / draw
          const sc = stepChamps(C, T, Zb.champs, Zb.book.owners, n.self, new Set(live), feet, at, id => spent.current.has(id) || probeSpent.current.has(id), Zb.tomb)   // s5: Zb.tomb = no echo re-raises a champion done here
          heard.push(...sc.events)
          for (const hd of sc.hands) { const d = { h: [], c: hd.row }; n.relay(ZHAND_KIND, d, hd.to); N.again.push({ at: at + DOWN_AGAIN[0], to: hd.to, data: { kind: ZHAND_KIND, d } }); Zb.chanded++ }   // s6: each champion handed
          if (sc.took) Zb.ctook++
          if (C.champ?.by) N.shown = shownOf(N.shown, C.champ, C.champ.by, at)
          // the world host: a mate's outcome clears the node in the ONE ledger, once (the page writes it: 'zone-clear')
          for (const o of Zb.inOut) { const k = N.host ? takeOutcome(Zb.outs, o.from, o.data, new Set(live), id => !spent.current.has(id), at) : null; if (k) { spent.current.add(k); Zb.outTaken.push(k); heard.push({ kind: 'zone-clear', nodeId: k }) } }
          Zb.inOut = [] }
        for (const r of Zb.inZ) if (r.from !== n.self && live.includes(r.from)) applyRows(C, T, r.from, r.rows, r.hand, at)
        Zb.inZ = []
        const ru = settleRunners(C, Zb.book.owners, n.self, new Set(live))   // each Hollow to its home zone's owner; a fight carries over
        for (const [to, hs] of ru.handed) for (let i = 0; i < hs.length; i += ZSNAP_MAX) n.relay(ZHAND_KIND, { h: encodeRows(hs.slice(i, i + ZSNAP_MAX)) }, to)
        for (const hs of ru.handed.values()) Zb.handed += hs.length
        Zb.took += ru.took.length
        C.events = []
        for (const { from, row: [id, dmg, node] } of N.inHits) if (id === CHAMP_ID) { const t = node === undefined ? C.champ : allChamps(C).find(x => x.nodeId === node); if (t && t.by === undefined) champNetHit(C, T, peer(from), dmg, N.budget, at, t) } else if (C.hollows.some(h => h.id === id && h.by === undefined)) applyNetHit(C, id, dmg)   // only the Hollows I run
        for (const e of C.events) if (e.kind === 'champ-down') spent.current.add(e.nodeId)
        heard.push(...C.events)
        // my rounds on Hollows another owner runs go to that owner (on the champion, to its runner: M348 s4), batched
        if (C.netHits?.length) N.outHits.push(...C.netHits)
        N.hitT -= dt
        if (N.outHits.length && N.hitT <= 0) { N.hitT = 0.15
          const byR = new Map<string, typeof N.outHits>()   // M348 s6: each champion hit to the runner of the champion it names
          for (const x of N.outHits) if (x.id === CHAMP_ID) { const cb = (x.n === undefined ? C.champ : allChamps(C).find(t => t.nodeId === x.n))?.by; if (cb) byR.set(cb, [...(byR.get(cb) ?? []), x]) }
          for (const [cb, hs] of byR) n.relay(HIT_KIND, encodeHits(hs), cb)
          for (const [to, hs] of hitsByRunner(C, N.outHits.filter(x => x.id !== CHAMP_ID))) n.relay(HIT_KIND, encodeHits(hs), to)
          N.outHits = [] }
        for (const k of N.inKills) { layDrop(C, T, k); N.seen.add(C.nextId - 1) }   // another owner's kill: my own copy, never told on
        heard.push(...takeNetHurts(C, N.inHurt))
        N.inKills = []; N.inHits = []; N.inHurt = []
        { const ids = new Set(live); C.others = []; if (P) for (const p of P.values()) if (ids.has(p.id)) C.others.push({ id: p.id, x: p.tx, y: p.ty, z: p.tz }) }
        N.snapT -= dt; if (N.snapT <= 0) { N.snapT = 1 / SNAP_HZ; const mc = allChamps(C).filter(x => x.by === undefined)   // s6: every champion I run (`c` = the first, `cs` = all when more)
          n.relay(ZSNAP_KIND, { ...encodeZoneSnap(C, feet), ...(mc.length ? { c: encodeChamp(mc[0]) } : {}), ...(mc.length > 1 ? { cs: mc.slice(0, CHAMPS_MAX).map(encodeChamp) } : {}) }); Zb.zsent++ }
      } else if (C.remote) {
        if (N.fresh && N.snap) { applySnap(C, T, N.snap); heard.push(...applyChamp(C, T, N.snap.c, feet)); N.fresh = false; if (C.champ) N.shown = shownOf(N.shown, C.champ, N.hostId, at) }
        // slice 3: my hits go to the host (batched ~10/s, addressed); the host's kills become MY drops
        if (C.netHits?.length) N.outHits.push(...C.netHits)
        N.hitT -= dt
        if (N.outHits.length && N.hitT <= 0) { N.hitT = 0.1; n!.relay(HIT_KIND, encodeHits(N.outHits), N.hostId); N.outHits = [] }
        for (const k of N.inKills) layDrop(C, T, k)
        heard.push(...takeNetHurts(C, N.inHurt))   // #1651: the host's Hollow reached me (dropped while I am down). M258: its events (the DOWN) ride `heard`, past stepCombat's reset
        N.inKills = []; N.inHits = []; N.inHurt = []
        C.others = undefined
      } else {
        C.events = []
        for (const { from, row: [id, dmg] } of N.inHits) if (id === CHAMP_ID) champNetHit(C, T, peer(from), dmg, N.budget, at); else applyNetHit(C, id, dmg)   // a guest's round, applied like mine; a kill drops in the step below
        for (const e of C.events) if (e.kind === 'champ-down') spent.current.add(e.nodeId)   // before the wake below looks: it does not rise again in the frame it fell
        heard.push(...C.events)   // M156 s3: what a guest's round did to the champion (stepCombat starts the list again)
        N.inHits = []; N.outHits = []; N.inKills = []; N.inHurt = []
        // #1651: my party mates here, by the spot the server last gave (not the drawn lerp): my Hollows hunt the nearest of us
        if (N.share) { const ids = new Set(live); C.others = []; if (P) for (const p of P.values()) if (ids.has(p.id)) C.others.push({ id: p.id, x: p.tx, y: p.ty, z: p.tz }) }
        else C.others = undefined
        if (N.share) { N.snapT -= dt; if (N.snapT <= 0) { N.snapT = 1 / SNAP_HZ; n!.relay(SNAP_KIND, encodeSnap(C, feet, C.others)) } }
      }
      C.netHits = []
      // M156 s3: it is down: the host's word, believed once, for a keeper who was there
      for (const d of N.inDowns) {
        const node = believeDown(N.shown, d.from, d.data, feet, at); if (!node) continue
        N.shown = { ...N.shown!, done: true, key: (d.data as { k: number }).k }; C.champ = undefined
        if (!isRoofBoss(node)) C.drops.push({ id: C.nextId++, x: N.shown.x, y: T.heightAt(N.shown.x, N.shown.z), z: N.shown.z, amount: champChunk(node), age: 0 })   // M360 s5: drops none   // each keeper's own, as alone (M251 s2: the big one's 100)
        if (N.host) N.seen.add(C.nextId - 1)
        heard.push({ kind: 'champ-down', nodeId: node, here: true })
        { const k = nodesRef.current.find(x => x.id === node); if (k) startCrumble(C, node, k.x, k.z, !C.remote) }   // M252: its ground crumbles here too
      }
      if (N.share && N.host && at - N.hostAt < HAND_MS) for (const h of N.inHands) { const id = (h.data as { n?: unknown } | null)?.n; const k = nodesRef.current.find(x => x.id === id); if (k && !spent.current.has(k.id)) takeHand(C, h.data, peer(h.from), k) }
      N.inDowns = []; N.inHands = []
      if (N.again.length && n) { const due = N.again.filter(a => a.at <= at); if (due.length) { N.again = N.again.filter(a => a.at > at); for (const a of due) { const k = (a.data as { kind?: string }).kind; if (k) { n.relay(k, (a.data as { d: unknown }).d, a.to); continue }   // M348 s4: a zone word's repeat
        const h = (a.data as { hand?: unknown }).hand; n.relay(h ? HAND_KIND : DOWN_KIND, h ?? a.data, a.to) } } }
      { const Z = zb.current; Z.live = false   // M348 s2: the zone book, live (?bubbles=1; s3: the fight runs on it); a party in the Wilds, me once settled, mates once settled
        // settled by the wall clock + a few frames (the sim's SETTLE is clamped sim time: at 2 fps it takes 15 s), mates by MATE_SETTLE_MS
        const inWilds = Z.on && !!n?.party && n.zone === 'open:wilds'
        if (inWilds) { if (!Z.arrive) Z.arrive = at; Z.frames++ } else { Z.arrive = 0; Z.frames = 0 }
        if (Z.on) Z.why = `party ${!!n?.party} zone ${n?.zone} here ${((at - Z.arrive) / 1000).toFixed(1)}s/${Z.frames}f self ${n?.self || '-'}`
        if (inWilds && n && at - Z.arrive > BOOK_SETTLE_MS && Z.frames > BOOK_SETTLE_FRAMES) try {
          Z.ticks++
          const mates = settledMates(live.flatMap(id => { const p = id === n.self ? undefined : peer(id); return p ? [p] : [] }), Z.joined, at) ?? []
          const claim = tickBook(Z.book, n.self, [{ id: n.self, x: feet.x, y: feet.y, z: feet.z }, ...mates.map(p => ({ id: p.id, x: p.x, y: p.y, z: p.z }))], partyOrder(), at, roofGeo(roofsRef.current))   // M360 s2: y = the roof zone
          if (claim && N.share) { n.relay(ZONE_KIND, claim); Z.sent++ }
          Z.live = true
        } catch (e) { Z.err = String(e).slice(0, 200) } else if (!inWilds && Z.on && (Object.keys(Z.book.owners).length || Z.joined.size)) { Z.book = newBook(); Z.joined.clear() }   // out of the party's Wilds: a clean book (a settle wait after a fade keeps it)
      }
      N.mates = settledMates(C.remote && !C.bubbles ? undefined : C.others, N.joined, at)   // M156 s5: a mate counts once settled in the Wilds
      // a champion rises out of an infected node when a keeper comes close: mine alone, in a party the host's, for any of us near it
      // (M156 s5, Alex 12-01: a mate alone at a node raises it too; s3 wanted the host within SNAP_R)
      if (C.bubbles && n) {   // M348 s4: a grey node of MY zone, for me or a mate at it; never one whose champion somebody runs already
        if (C.keeper.hp > 0 && settled.current > SETTLE) {   // s6: beside any up already (one per zone I own; c.champs holds the others)
          const Zb = zb.current, run = new Set([...Zb.champs.values()].flatMap(h => h.rows.map(r => r[0]))), up = allChamps(C)
          const k = up.length > MORE_SLOTS.length ? undefined : wakeInMyZones(nodesRef.current, k => !!k.quiet || spent.current.has(k.id) || probeSpent.current.has(k.id) || run.has(k.id) || up.some(x => x.nodeId === k.id), Zb.book.owners, n.self, feet, N.mates, WAKE_R)
          if (k) wakeBeside(C, T, k)
        }
      } else if (!HT.n && !SPF.s && !C.remote && !C.champ && C.keeper.hp > 0 && settled.current > SETTLE) {   // M361: no champion under ?hollowtest (M363: nor ?spawnfeel)
        const k = nodeToWake(nodesRef.current, k => !!k.quiet || spent.current.has(k.id) || probeSpent.current.has(k.id), feet, N.mates, WAKE_R)
        if (k) wakeChampion(C, T, k)
      }
    }
    if ((C.bubbles || !C.remote) && popT.current <= 0) {   // the ground reading never waits for the settle (only the strays do): poolers pool from the first frame
      // strays thicken round an infected node; during a champion fight the waves are the only adds
      const near = nodesRef.current.some(n => !spent.current.has(n.id) && Math.hypot(n.x - feet.x, n.z - feet.z) < STRAY_R)
      const own = ownerRef.current
      const infested = own ? strayGround(own, id => !spent.current.has(id) && !probeSpent.current.has(id) && nodesRef.current.some(n => n.id === id)) : undefined
      C.drained = infested ?? (() => true)   // M120 s2: poolers pool only on drained ground (cleared country stays apart)
      // M156 s5: in a party the strays well up round each mate too (the host's sim, the host's ground; a mate at the champion's fight gets none)
      const ch = C.champ, mates = C.bubbles ? undefined : net.current.mates?.map(o => ({ x: o.x, z: o.z, target: cityStrayTarget(strayCityRef.current, o.x, o.z, ch && thereAt(C, ch, o) ? 0 : nodesRef.current.some(n => !spent.current.has(n.id) && Math.hypot(n.x - o.x, n.z - o.z) < STRAY_R) ? 11 : 7) }))
      const me = openNet()?.self
      const want = cityStrayTarget(strayCityRef.current, feet.x, feet.z, C.champ ? 0 : near ? 11 : 7)   // M360 s12: more strays in the city
      const sc = strayCityRef.current, nearN = cityNearCount(sc, feet.x, feet.z, C.champ ? 0 : near ? 11 : 7)   // s12b: the extras in its streets, in view
      const ring = sc && nearN ? { n: nearN, r0: CITY_NEAR_R0, r1: CITY_NEAR_R1, ok: (x: number, z: number) => cityStreet(sc, strayTowersRef.current, x, z) } : undefined
      if (topUpDue(popT.current, settled.current)) { popT.current = 1.5; STRAYS.want = want; STRAYS.near = nearN; STRAYS.inCity = inCity(strayCityRef.current, feet.x, feet.z)
        if (HT.n && !net.current.share) { const t0 = performance.now(); holdKeeper(C); HT.spawned += testTopUp(C, T, feet.x, feet.z, HT.n); HT.popMs = performance.now() - t0 }   // BETA M361: keep N round me, solo
        else if (SPF.s && !net.current.share) { /* BETA M363: ?spawnfeel spawns per frame above (no strays, no cull) */ }
        else if (C.bubbles && me) withMine(C, () => withoutRoof(C, () => populate(C, T, feet.x, feet.z, want, safe, inMyZones(zb.current.book.owners, me, roofFree(roofsRef.current, infested)), undefined, ring)))   // M348 s3: strays only in my zones, no mates (M360 s2: never on a roof)
        else withoutRoof(C, () => populate(C, T, feet.x, feet.z, want, safe, roofFree(roofsRef.current, infested), mates, ring)) }
    }
    // BETA M384 s1: a lost ground's nest raises its pack (the existing Wilds Hollows, one pack) once per visit; mine alone, or the host's
    if (nestsRef.current.length && !HT.n && !SPF.s && (C.bubbles || !C.remote) && C.keeper.hp > 0 && settled.current > SETTLE) {
      const near = (x: number, z: number, r: number) => C.hollows.filter(h => h.hp > 0 && Math.hypot(h.x - x, h.z - z) < r).length
      const spots = nestRaise(nestsRef.current, nestRaised.current, feet, near, Math.random).filter(p => T.walkable(p.x, p.z) && Number.isFinite(T.heightAt(p.x, p.z)))
      if (spots.length) {
        const raise = () => groupPack(C, spots.map((p, k) => spawnHollow(C, T, p.x, p.z, k === 0 ? 'floater' : 'shambler').id))
        if (C.bubbles) withMine(C, raise); else raise()
      }
    }
    // M360 s2: each roof's Hollows are its OWNER's (the zone book; first in holds it): I raise them while I hold it; alone (no party),
    // holding = standing on it. A roof I no longer hold and walked far from lets its Hollows go.
    if (roofsRef.current.length && !HT.n && !SPF.s && (C.bubbles || !C.remote)) {
      const me = openNet()?.self, own = zb.current.book.owners, solo = !C.bubbles && !net.current.share
      for (const r of roofsRef.current) {
        const holding = C.bubbles ? !!me && own[r.id] === me : solo && !!roofUnder([r], feet.x, feet.y, feet.z)
        // M360 s5: wave -> boss -> done (roof-boss.ts): the wave is the first fill (no refills), cleared = none left, then ONE boss
        const bid = roofBossId(r.id), alive = roofAll(C.hollows, r).length, up = allChamps(C).some(x => x.nodeId === bid)
        if (!holding && alive) roofFill.filled.add(r.id)   // its holder raised the wave: a hand-over to me does not raise a second
        const rs = stepRoofBoss(roofBoss, r.id, { holding, held: C.bubbles ? !!own[r.id] : holding, raised: roofFill.filled.has(r.id), alive, up, fell: spent.current.has(bid) })
        roofSteps.current[r.id] = rs
        { const dg = roofDiag.current[r.id] ??= { gate: '', holding: false, raised: false, alive: 0, settled: 0, hp: 0, feetY: 0, raises: 0, made: 0 }; dg.gate = 'on'; dg.holding = holding; dg.raised = roofFill.filled.has(r.id); dg.alive = alive; dg.settled = Math.round(settled.current * 10) / 10; dg.hp = Math.ceil(C.keeper.hp); dg.feetY = Math.round(feet.y * 10) / 10 }   // BETA M533
        if (spent.current.has(bid) && !roofFellSaid.current.has(bid)) { roofFellSaid.current.add(bid); onRoofFellRef.current?.(r.id) } else if (!spent.current.has(bid)) roofFellSaid.current.delete(bid)   // BETA M402 s5
        if (rs.reset) { roofFill.filled.delete(r.id); spent.current.delete(bid); if (C.dormant) delete C.dormant[bid]; if (C.dormantHp) delete C.dormantHp[bid] }
        if (rs.raise && C.keeper.hp > 0 && settled.current > SETTLE) { const dg = roofDiag.current[r.id]; dg.raises++; dg.made += topUpRoof(roofFill, r, C.hollows, performance.now() / 1000, Math.random, (x, z, k) => spawnHollow(C, T, x, z, k), false) }   // BETA M533: counted
        if (rs.wake && C.keeper.hp > 0 && settled.current > SETTLE && (C.bubbles || !C.champ)) {
          const sp = roofBossSpot(r), node = { id: bid, tile: 'tower', biome: 0, x: sp.x, z: sp.z, i: 0, j: 0 } as unknown as Parameters<typeof wakeChampion>[2]
          if (C.bubbles) wakeBeside(C, T, node); else wakeChampion(C, T, node)
        }
        if (C.bubbles || solo) C.hollows = dropFarRoof(C.hollows, r, holding, feet)
      }
    }
    // a CHARGED gun (the Charred Rifle): the pull starts a short charge, the round leaves when it ends (still aimed by the eye)
    const charge = (C.gun as { charge?: number }).charge ?? 0
    // a round out, through the sights' cone when aiming; the held gun reads when it left (recoil, the mark's flare)
    // ★ every shot SPEAKS (Alex 11-19: a breath / sizzle / discharge per gun, shared/gun-sound.ts); an empty pull sputters
    const shoot = () => {
      const wasReloading = C.keeper.reloading > 0, n0 = C.events.length
      if (fire(C, camera.position, aim, !!sight?.current.ads)) { playShot(C.gun.id); if (sight) { sight.current.firedAt = performance.now(); sight.current.hand = lastHand(C, n0) } }
      else if (C.keeper.ammo <= 0) playEmpty()
      if (!wasReloading && C.keeper.reloading > 0) playReload()   // the shot that emptied the clip (or the empty pull) started a reload
      sayDry(C, n0)
    }
    if (heldGun(C.gun)) {
      // M148: a burst gun (the Backbone): hold = burst after burst, each round its own sound, kick and streak
      if (!armedRef.current || frozen.current || C.keeper.hp <= 0) { dropBurst(C); pulled.current = false }
      else {
        const down = trigger.current || touch.fire || pulled.current, wasReloading = C.keeper.reloading > 0, n0 = C.events.length
        const dryPull = down && !C.keeper.wasDown && C.keeper.ammo <= 0
        pulled.current = false
        camera.getWorldDirection(aim)
        const n = stepTrigger(C, camera.position, aim, !!sight?.current.ads, down, dt)
        for (let i = 0; i < n; i++) playShot(C.gun.id, i * ((C.gun as { burstGap?: number }).burstGap ?? 0))   // a slow frame's rounds still sound apart
        if (n && sight) { sight.current.firedAt = performance.now(); sight.current.hand = lastHand(C, n0); if (((C.gun as { burst?: number }).burst ?? 1) > 1) noteCycle(C.gun.fireCd) }
        if (dryPull) playEmpty()
        if (!wasReloading && C.keeper.reloading > 0) playReload()
        sayDry(C, n0)
      }
    } else if (charging.current >= 0) {
      charging.current -= dt
      if (charging.current < 0) { camera.getWorldDirection(aim); shoot() }
      if (!armedRef.current || frozen.current) charging.current = -1
    } else if ((trigger.current || touch.fire) && !frozen.current && armedRef.current) {
      if (charge > 0) { if (C.keeper.ammo > 0 && C.keeper.reloading <= 0 && C.keeper.sinceShot >= C.gun.fireCd) charging.current = charge; else if (!C.keeper.wasDown) { camera.getWorldDirection(aim); shoot() } C.keeper.wasDown = true }   // M151: held through a reload, it asks (and sputters) once a pull
      else { camera.getWorldDirection(aim); shoot() }
      if (!C.gun.auto && !(charge > 0 && M151.hold.includes(C.gun.id))) { trigger.current = false; touch.fire = false }
    } else if (charge > 0) C.keeper.wasDown = false
    // the sights: the mouse HOLDS them, the phone TOGGLES them (touch.aim); putting the gun away drops both
    if (!armedRef.current || frozen.current) { mouseAim.current = false; touch.aim = false }
    if (sight) sight.current.aiming = mouseAim.current || touch.aim
    if (sight) sight.current.charge = charging.current >= 0 && charge > 0 ? Math.max(0, Math.min(1, 1 - charging.current / charge)) : 0
    const SF = sf.current && !net.current.share ? sf.current : null   // M127: alone only (a shared fight's Hollows are the host's, and the host may not have this on)
    if (sf.current && !SF) { sf.current.on = false; sf.current.slots.clear(); sf.current.minds.clear(); c.current.lures = undefined }
    const hp0 = SF ? healthOf(C) : null
    if (casts?.current.length) {
      camera.getWorldDirection(aim)
      for (const spec of casts.current) {
        const id0 = C.nextId
        const hit = runCast(C, T, camera.position, aim, BL.speed > 0 && spec.archetype === 'projectile' ? { ...spec, boltSpeed: BL.speed } : spec)
        { const n = openNet(), now = C.clock ?? 0   // M428 s3: a wall I just laid: tell everyone in this Wilds room
          if (n && n.zone === 'open:wilds') for (const f of C.fields ?? []) if (f.id >= id0 && isOwnWall(f, now)) { n.relay(WALL_KIND, encodeWall(f, now)); WS.sent++ } }
        if (hit?.launched !== undefined) { BL.launched++; continue }   // M442: a bolt that only LEFT: it strikes (and says so) on arrival, below
        if (hit) fx.current.push({ ...hit, at: performance.now() / 1000, from: { x: camera.position.x + aim.x * 0.6, y: camera.position.y - 0.25, z: camera.position.z + aim.z * 0.6 }, colour: CAST_COLOUR[spec.archetype] ?? '#ffffff' })
        for (const t of hit?.to ?? []) fx.current.push({ kind: 'bolt', ...t, r: 0.4, hit: 0, at: performance.now() / 1000, from: { x: hit!.x, y: hit!.y, z: hit!.z }, colour: CAST_COLOUR[spec.archetype] ?? '#ffffff' })
        onCast?.(spec, hit)
      }
      casts.current = []
    }
    // M442 CAST BOLTS TRAVEL: fly the cast bolts; each strikes on ARRIVAL (combat-casts stepBolts). The saved bench look rides the bolt
    // (move-fx-view playBoltLook: a trail where it IS, the full burst where it lands), the impact ring + chain hops show on arrival.
    for (const b of C.bolts ?? []) playBoltLook(b.moveId, b.id, b.x, b.y, b.z, false)
    if (BL.cue && BL.cue.fired === null && (C.bolts ?? []).some(b => b.went >= BL.cue!.went)) {   // M442 s2 check hook (__fight.cue)
      const q = BL.cue, h = C.hollows.find(o => o.id === q.id); q.fired = C.clock ?? 0
      if (h) { h.x = q.x; h.z = q.z; h.y = T.heightAt(q.x, q.z); if (BL.held.has(q.id)) BL.held.set(q.id, { x: q.x, z: q.z, up: BL.held.get(q.id)!.up }) } }
    // BETA M493 s5: PvP in the Crucible only. The arena lives exactly while the Crucible's squads are mounted (crucible-view.tsx);
    // without it C has no pvp hook and no regen rule, the fight as before. Bots' shots at me go through hurtKeeper (skin + 40% rule).
    { const A = activeArena()
      if (A) {
        C.pvp ??= { round: (ax, ay, az, bx, by, bz, d, cr, g) => { const a = activeArena(); return !!a && arenaRound(a, ax, ay, az, bx, by, bz, d, cr, g) },
          bolt: (ax, ay, az, bx, by, bz, d, mv) => { const a = activeArena(); return a ? arenaBolt(a, ax, ay, az, bx, by, bz, d, mv) : null } }
        C.noRegen = true
        keeperAt(A, feet, C.keeper)
        for (const b of takeKeeperBlows(A)) hurtKeeper(C, b.raw, b.src)
        const mend = takeKeeperMend(A); if (mend > 0 && C.keeper.hp > 0) C.keeper.hp = Math.min(C.keeper.maxHp, C.keeper.hp + mend)
        // s12: a sealed floor's pressure: straight off health (air, not a blow: no bubble / skin / 40% rule), one 'hurt' a whole point
        const air = takeKeeperPressure(A)
        if (air > 0 && C.keeper.hp > 0) { C.keeper.hp = Math.max(0, C.keeper.hp - air); C.keeper.sinceHurt = 0; C.events.push({ kind: 'hurt', amount: air }); if (C.keeper.hp <= 0) C.events.push({ kind: 'down' }) }
      } else if (C.pvp || C.noRegen) { C.pvp = undefined; C.noRegen = false } }
    for (const { spec, hit, bolt, struck } of stepBolts(C, T, dt)) {
      const now = performance.now() / 1000, col = CAST_COLOUR[spec.archetype] ?? '#ffffff', d = hit.dir ?? { x: 0, y: 0, z: 0 }
      playBoltLook(spec.moveId, -1, hit.x, hit.y, hit.z, true)
      fx.current.push({ ...hit, at: now, from: { x: hit.x - d.x * 1.2, y: hit.y - d.y * 1.2, z: hit.z - d.z * 1.2 }, colour: col })
      for (const t of hit.to ?? []) fx.current.push({ kind: 'bolt', ...t, r: 0.4, hit: 0, at: now, from: { x: hit.x, y: hit.y, z: hit.z }, colour: col })
      BL.log.push({ id: bolt.id, move: spec.moveId, hit: hit.hit, hops: hit.to?.length ?? 0, struck, born: bolt.born, at: C.clock ?? 0, speed: bolt.speed, x: +hit.x.toFixed(2), y: +hit.y.toFixed(2), z: +hit.z.toFixed(2) }); if (BL.log.length > 20) BL.log.shift()
      onCast?.(spec, hit)
    }
    // M449 MELTBORE: the stuck bolts burn what they ride; a bore through a SOLID wall breaks it here and tells the room (wall-sync)
    for (const e of stepSticks(C, T)) {
      if (e.why === 'broke' && e.field) { const n = openNet(); if (n && n.zone === 'open:wilds') { n.relay(WALL_BREAK_KIND, encodeWallBreak(e.field, n.self)); ST.sent++ }
        fx.current.push({ kind: 'area', x: e.stick.x, y: e.field.y, z: e.stick.z, r: 1.6, hit: 0, at: performance.now() / 1000, from: { x: e.stick.x, y: e.stick.y, z: e.stick.z }, colour: '#ff7a2a' }) }
      ST.log.push({ id: e.stick.id, on: e.stick.on.kind, why: e.why, paid: +e.stick.paid.toFixed(2), born: e.stick.born, at: C.clock ?? 0, field: e.field?.id ?? null }); if (ST.log.length > 20) ST.log.shift()
    }
    if (eats?.current.length) {
      const k = C.keeper
      for (const h of eats.current) if (k.hp > 0) k.hp = Math.min(k.maxHp, k.hp + h)
      eats.current = []
    }
    if (SF) {
      const ids = followIds(), who = liveSpirits().filter(s => ids.includes(s.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
      camera.getWorldDirection(aim)
      for (const d of stepSpirits(SF, C, feet, camera.position, aim, who, dt)) {
        const s = who.find(w => w.id === d.id)!, at = performance.now() / 1000, from = { x: s.x, y: s.y + s.h * 0.7, z: s.z }
        if (d.kind === 'hit') fx.current.push({ kind: 'bolt', x: d.x, y: d.y, z: d.z, r: 0.4, hit: 1, at, from, colour: CAST_COLOUR.projectile })
        else fx.current.push({ kind: 'area', x: d.x, y: d.y, z: d.z, r: d.kind === 'mend' ? 1.2 : FIGHT.slowR, hit: d.amount, at, from, colour: d.kind === 'mend' ? CAST_COLOUR.restore : CAST_COLOUR.status })
        if (d.kind === 'hit') sfx('hollow-hit', { at: { x: d.x, y: d.y, z: d.z } })
        sfLog.current.push({ id: d.id, kind: d.kind, target: d.target, amount: d.amount, keeper: SF.target }); if (sfLog.current.length > 60) sfLog.current.shift()
      }
    }
    const simAt = HT.n ? performance.now() : 0   // BETA M361: the Hollows' sim + AI, timed only under the flag
    stepCombat(C, T, feet, dt)
    if (BL.held.size) for (const h of C.hollows) { const p = BL.held.get(h.id); if (p) { h.x = p.x; h.z = p.z; h.y = T.heightAt(p.x, p.z) + p.up } }   // M442 s2 check hook (__fight.hold)
    if (HT.n) noteSim(HT, performance.now() - simAt)
    if (C.kick) { sendKick(C.kick); C.kick = undefined }   // BETA M357 s3: a blow's shove, to the walker's next tick
    C.events.push(...heard)
    if (takePunch() && C.keeper.hp > 0) {   // M232: a bare-handed punch (shared/boop.ts; the page's BoopLayer throws it)
      camera.getWorldDirection(aim)
      const p = punchHollow(C, T, feet, Math.atan2(-aim.x, -aim.z))
      if (p) noteBoop('hollow', p.outcome, String(p.id))
    }
    if (SF && hp0) noteKeeper(SF, C, hp0)
    if (C.hollows.some(h => Math.hypot(h.x - feet.x, h.z - feet.z) < SKIT.hollowR)) noteHollowNear()   // M126 s2: Hollows about = no idle skits
    // slice 3: the host tells the party about every new drop (its kills and guests' kills alike); each keeper lays its own.
    // Becoming host (or starting to share) marks what already lies there, so old drops are never re-sent.
    { const N = net.current, n = openNet()
      if ((N.host || C.bubbles) && N.share && n) { const k = newDrops(C, N.seen, !N.wasHost); N.wasHost = true; if (k.length) n.relay(KILL_KIND, { k }) }
      else N.wasHost = false }
    { const n = openNet(); WS.t -= dt   // M428 s3: my walls still standing, to a keeper who arrived since (a late joiner)
      if (n && n.zone === 'open:wilds' && WS.t <= 0) { WS.t = 0.5; const now = C.clock ?? 0
        for (const [to, f] of lateSends((C.fields ?? []).filter(f => isOwnWall(f, now)), n.live(), WS.told)) { n.relay(WALL_KIND, encodeWall(f, now), to); WS.late++ } } }
    stepFields(C, T, feet); stepPieces(C)
    { const now = C.clock ?? 0   // M435: the standing SOLID walls (mine + heard), for the walker and the Structures query (solid-wall.ts)
      setSolidWalls((C.fields ?? []).filter(f => f.solid && f.until > now).map(slabOfField).filter((q): q is Slab => !!q)); noteKeeperAt(feet.x, feet.z, feet.y) }
    if (C.events.length) {
      const now = performance.now() / 1000
      for (const e of C.events) {
        if (e.kind === 'hurt' || e.kind === 'hit') noteCombat()   // M91: no idle camera / napping follower mid-fight
        if (e.kind === 'hurt') hud.current.hurtAt = now; if (e.kind === 'hit') hud.current.hitAt = now
        if (e.kind === 'hurt') HF.take(e.amount)   // M291: the lighter side (no hit-stop on the keeper)
        if (e.kind === 'hit') { const L = lastAt.current.get(e.id), h = C.hollows.find(k => k.id === e.id), hp = h ? Math.max(0, h.hp) : 0   // M291 hit feel
          if (L) { HF.give(e.id, L.x, L.y + (h?.kind === 'floater' ? 0.3 : 0.9), L.z, Math.max(0, (lastHp.current.get(e.id) ?? hp) - hp), e.killed, e.head); lastHp.current.set(e.id, hp)
            if (h && !remoteH(C, h) && !e.killed && HF.on) h.hold = Math.max(h.hold ?? 0, HF.feelNow().stopMs / 1000) }   // M292 s2: a move's own feel in its window
          if (e.killed) HF.forget(e.id) }
        if (e.kind === 'impact' && e.by === 'spit') fx.current.push({ kind: 'area', x: e.x, y: e.y - 0.08, z: e.z, r: 0.45, hit: 0, at: now, from: { x: e.x, y: e.y, z: e.z }, colour: '#9a9aa2' })   // M117 s3: a spit splashes on the wall (placeholder look)
        if (e.kind === 'splash') fx.current.push({ kind: 'area', x: e.x, y: e.y + 0.04, z: e.z, r: FLOATER.splashR, hit: 0, at: now, from: { x: e.x, y: e.y, z: e.z }, colour: '#9a9aa2' })   // M120: a floater's shot splashes where it lands (placeholder look, the wall ring's)
        if (e.kind === 'skin') sfx('mana-skin-tick')   // M59: a soft glassy tick per absorbed blow (proposed = silent until Alex's yay)
        if (e.kind === 'skin-pop') { hud.current.skinPopAt = now; sfx('mana-skin-pop') }   // the whip-crack; the bar shatters off popAt
        if (e.kind === 'hurt-other') openNet()?.relay(HURT_KIND, { ...encodeHurt(e.dmg), ...encodeKick(e.k) }, e.id)   // #1651: addressed to the guest it reached
        if (e.kind === 'crumbled') dispersals.current.push({ x: e.x, y: e.y, z: e.z, at: performance.now() / 1000, colour: goopWorld.current.groundAt(e.x, e.z) })   // M252: the ground blooms where it crumbled
        if (e.kind === 'hit' && e.killed) { const L = lastAt.current.get(e.id); if (L) dispersals.current.push({ ...L, at: performance.now() / 1000, colour: goopWorld.current.groundAt(L.x, L.z) }) }   // M34
        if (e.kind === 'hit') { const L = lastAt.current.get(e.id); sfx(e.killed ? 'hollow-disperse' : 'hollow-hit', L ? { at: { x: L.x, y: L.y + 0.8, z: L.z } } : {}) }   // M36
        if (e.kind === 'champ-down') {
          spent.current.add(e.nodeId)
          const fall = { n: e.nodeId, k: Math.floor(Math.random() * 2 ** 31) }
          for (const to of e.there ?? []) { openNet()?.relay(DOWN_KIND, fall, to); for (const d of DOWN_AGAIN) net.current.again.push({ at: performance.now() + d, to, data: fall }) }   // M156 s3
          { const N = net.current, n = openNet()   // M348 s4: MY kill (not a fall believed), and I am not the world host: tell it, so the ONE ledger clears the node
            if (C.bubbles && e.x !== undefined && !isRoofBoss(e.nodeId) && !N.host && N.hostId && n) { const o = { n: e.nodeId, k: fall.k }; n.relay(ZOUT_KIND, o, N.hostId); for (const d of DOWN_AGAIN) N.again.push({ at: performance.now() + d, to: N.hostId, data: { kind: ZOUT_KIND, d: o } }); zb.current.outSent++ } }
          // M252: its ground crumbles outward (champ-crumble.ts, started by the sim): the Hollows inside INFECT_R crumble with it,
          // each leaving grey matter; those outside are not touched (was: everything on its ground melted at once, no drops)
        }
      }
      // M156 s5: a host far from the fight a mate raised hears none of its rising or breaking (its fall says `here` already)
      const pageEvs = C.events.filter(e => !((e.kind === 'champ-down' || e.kind === 'champ-wake' || e.kind === 'champ-break') && isRoofBoss(e.nodeId)))   // M360 s5: the rooftop boss writes no ledger, says no line, pays nothing
      onEvents(unpaid(offFight(C, feet) ? pageEvs.filter(e => e.kind !== 'champ-wake' && e.kind !== 'champ-break') : pageEvs, HT.n || (SPF.s ? 1 : 0)))   // M361: no kill credit under ?hollowtest (M363: nor ?spawnfeel)
    }
    // M34: where each Hollow last stood (the sim drops a dead one at once; its dispersal plays from here)
    lastAt.current.clear(); for (const h of C.hollows) lastAt.current.set(h.id, { x: h.x, y: h.y, z: h.z })
    lastHp.current.clear(); for (const h of C.hollows) lastHp.current.set(h.id, h.hp)   // M291
    // M36: a Hollow's tell sounds once, on the edge into its windup (shambler) / charge (floater); guests read the host's states too
    { const was = lastState.current, now = new Map<number, string>()
      for (const h of C.hollows) { now.set(h.id, h.state); if ((h.state === 'windup' || h.state === 'charge') && was.get(h.id) !== h.state) sfx('hollow-windup', { at: { x: h.x, y: h.y + 0.8, z: h.z } }) }
      lastState.current = now }
    // keep the list of drawn bodies in step with the sim
    if (C.hollows.length !== ids.length || C.hollows.some((h, i) => h.id !== ids[i].id || (h.root ? rootKey(h.root) : h.form ?? h.kind) !== ids[i].kind)) setIds(C.hollows.map(h => ({ id: h.id, kind: h.root ? rootKey(h.root) : h.form ?? h.kind })))   // M358 s3: a brood that formed is redrawn as its body
    const sm = spitsMesh.current
    if (sm) {
      const n = Math.min(C.spits.length, 32)
      for (let i = 0; i < n; i++) { const sp = C.spits[i]; p.set(sp.x, sp.y, sp.z); m4.compose(p, q.identity(), sp.fling || sp.lob ? s.set(0, 0, 0) : s.set(1, 1, 1)); sm.setMatrixAt(i, m4) }   // M357 model s2: flung / lobbed grey is champion-view's (goop, no glow)
      sm.count = n; sm.instanceMatrix.needsUpdate = true
    }
    // rounds as streaks
    const rm = roundsMesh.current
    if (rm) {
      const n = Math.min(C.rounds.length, 64)
      for (let i = 0; i < n; i++) {
        // M177: each gun's needle (shared/round-look.ts), its FRONT on the round, grown out of the barrel; thin, never sub-pixel
        const r = C.rounds[i], v = Math.hypot(r.vx, r.vy, r.vz) || 1, ux = r.vx / v, uy = r.vy / v, uz = r.vz / v
        const st = streakOf(roundLook(r.gun ?? C.gun.id), r.from ? Math.hypot(r.x - r.from.x, r.y - r.from.y, r.z - r.from.z) : 9, camera.position.distanceTo(p.set(r.x, r.y, r.z)))
        p.set(r.x - ux * st.len / 2, r.y - uy * st.len / 2, r.z - uz * st.len / 2); q.setFromUnitVectors(fwd, s.set(ux, uy, uz))
        m4.compose(p, q, s.set(st.w, st.w, st.len)); rm.setMatrixAt(i, m4)
      }
      rm.count = n; rm.instanceMatrix.needsUpdate = true
    }
    const dm = dropsMesh.current
    if (dm) {
      const n = Math.min(C.drops.length, 64), t = performance.now() / 1000
      for (let i = 0; i < n; i++) {
        const d = C.drops[i]
        p.set(d.x, d.y + 0.45 + Math.sin(t * 2.4 + d.id) * 0.12, d.z); q.setFromAxisAngle(s.set(0, 1, 0), t * 1.5 + d.id)
        m4.compose(p, q, s.set(1, 1, 1).multiplyScalar(0.8 + d.amount * 0.15)); dm.setMatrixAt(i, m4)
      }
      dm.count = n; dm.instanceMatrix.needsUpdate = true
    }
    hudT.current -= dt
    if (hudT.current <= 0) {
      hudT.current = 0.08
      const k = C.keeper
      const ch = offFight(C, feet) ? undefined : C.champs?.length ? nearestChamp(C, feet) : C.champ   // M156 s5: no bar for a fight a mate holds far off; M348 s6: the nearest of several
      onHud({ ...hud.current, ...skinOf(C), gun: C.gun.name, hp: k.hp, maxHp: k.maxHp, ammo: k.ammo, clip: C.gun.clip, reloading: k.reloading > 0, reloadable: canReload(C),
        firing: armedRef.current && !frozen.current && (held.current || trigger.current || touch.fire),   // raw input; morel.ts adds a wall-clock grace per round
        champ: ch ? { bar: ch.bar, hp: ch.hp, barHp: barOf(C, ch), bars: CHAMP.bars, open: ch.state !== 'rise' && ch.state !== 'submerge' && ch.state !== 'home' } : null,
        engaged: C.hollows.filter(h => h.hp > 0 && h.state !== 'wander' && Math.hypot(h.x - feet.x, h.z - feet.z) < ENGAGED_R).length })
      setAmmoFeed({ ammo: k.ammo, clip: C.gun.clip, reloading: k.reloading > 0, firing: armedRef.current && !frozen.current && (held.current || trigger.current || touch.fire) })
    }
  })

  if (!active) return null
  return (
    <>
      <FogCull>{nodes.filter(n => !spent.current.has(n.id)).map(n => <NodeMound key={n.id} n={n} y={T.heightAt(n.x, n.z)} c={c} />)}</FogCull>{/* M293 s5 */}
      {nodes.map(n => <InfectMask key={'m' + n.id} n={n} T={T} c={c} cleared={id => spent.current.has(id) || probeSpent.current.has(id)} />)}
      <CrumbleBits c={c} />
      <ChampionBody c={c} />
      <Champ2Bodies c={c} world={goopWorld} heightAt={T.heightAt} />{/* M357 model s2; ooze: the pool lies on the slope */}
      {bubOn && MORE_SLOTS.map(k => <ChampionBody key={'cb' + k} c={c} slot={k} />)}{/* M348 s6 */}
      <CastFlash fx={fx} />
      <CastBolts c={c} />
      <StuckGlow c={c} />
      <HitFeelLayer />{/* M291 */}
      <FieldDiscs c={c} />
      <DecoyPillar c={c} />
      {channel && <ChannelBeam channel={channel} T={T} />}
      <PieceBlocks c={c} />
      <Tells c={c} heightAt={T.heightAt} />
      <VolleyMarks c={c} heightAt={T.heightAt} />{/* M357 s3 */}
      {bubOn && MORE_SLOTS.map(k => <Tells key={'tl' + k} c={c} heightAt={T.heightAt} slot={k} />)}{/* M348 s6 */}
      <FogCull>{ids.map(h => <CrumbleWrap key={h.id} c={c} id={h.id}>{h.kind === 'root' ? <RootwalkerBody c={c} id={h.id} /> : h.kind === 'root-vine' ? <VineBody c={c} id={h.id} /> : h.kind === 'root-roller' ? <RollerBody c={c} id={h.id} /> : h.kind === 'floater' ? <FlitBody c={c} id={h.id} world={goopWorld} /> : h.kind === 'shambler' || h.kind === 'stalker' || h.kind === 'warden' ? <WalkerBody c={c} id={h.id} world={goopWorld} /> : <SproutBody c={c} id={h.id} kind={h.kind as SproutKind} world={goopWorld} />}</CrumbleWrap>)}</FogCull>
      {c.current.roots && <RootSettles />}
      <Dispersals list={dispersals} />
      <instancedMesh ref={spitsMesh} args={[undefined, undefined, 32]} frustumCulled={false}>
        <icosahedronGeometry args={[0.3, 0]} /><meshPhongMaterial color="#3a3c40" emissive="#8a8d92" specular="#ffffff" shininess={90} flatShading />
      </instancedMesh>
      <instancedMesh ref={roundsMesh} args={[undefined, undefined, 64]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#fff2c4" />
      </instancedMesh>
      <instancedMesh ref={dropsMesh} args={[undefined, undefined, 64]} frustumCulled={false}>
        <octahedronGeometry args={[0.22, 0]} /><meshPhongMaterial color="#9a9ca0" specular="#ffffff" shininess={90} flatShading emissive="#3a3c40" />
      </instancedMesh>
    </>
  )
}
