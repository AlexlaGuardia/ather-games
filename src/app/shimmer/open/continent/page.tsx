'use client'

// /shimmer/open/continent — the Darter on REAL ground: a region of the Athernyx continent (OPEN_WORLD_PLAN.md › P4/P5).
// The land is the painted map made terrain (tools/worldmap/derive_height.py); the roads are the Atlas's, edited in
// akatskii /canon World and cut into the ground by export_region.py; the handling is open/courser.ts. First region:
// the Ashfeld → Millbrook → Rune Hold corridor, 2.0 × 2.9 km.
//
// Terrain streams as CHUNKS whose detail follows distance (5 m near, 10 m, 20 m far), with skirts so LOD seams never
// show sky. Houses and trees are placeholder geometry: towns read as towns, nothing more is claimed.
// Desktop only for now (keys). ?region=<name> picks another exported region.

import { LoadScreen } from '../shared/load-screen'
import { frameStats } from '../shared/keeper-look'
import { getLook } from '../shared/look-store'
import { OwnerReady } from '../shared/owner-ready'
import { tuneAllowed } from '../shared/tune-gate'
import { GateRings } from '../shared/gate-rings'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useMenuLock } from '../shared/menu-lock'
import { useInv, hotbarEntries, getInv, setInv } from '../shared/bag'
import { useChainYard, getChain, chainVeyraSend, useChain } from '../shared/opening-chain-store'   // M73 s3
import { veyraDue, veyraOpen, veyraOptions, veyraPick, shipRepair, type VeyraTalk } from '../shared/opening-chain'
import { VEYRA_UNIT1, VEYRA_PICK, VEYRA_NAME } from '../shared/veyra-lines'
import { inKaelYard } from './kael-yard'
import { STOWED, HOLD_MS, tapR, holdR, selectSlot, equipSlot, heldOf, litSlot, settle, weapons, type Stance } from '../shared/stance'
import { heldGunMove, heldGunWalk } from '../shared/held-gun-move'   // M93 s5: a sigil's mobility while a gun is out; M369: its Handling in the sights
import { itemDef, giveHousing, take, countOf } from '../shared/inventory'
import { PackMenu, PACK_KEYS, type PackTab } from '../pack'
import { QuestGuide } from '../quest-guide'
import { roadGraph } from '../shared/gps-route'
import { subscribeCompanion, takeJoined, perkLabel } from '../shared/companion'
import { VesselShop, VesselCounter } from '../vessel-shop'
import { BirthGate, getBirth, useBirth, useBirthRitualUp } from '../birth-gate'
import { OpenOptions, useOptionsKeys, useOptionsOpen, setOptionsOpen, spendEsc, WALK_KEYS, type KeyRow } from '../options'
import { getSettings, useSettings, pixelRatioCap } from '../shared/settings'
import { useJournal, postEntries, questMarks } from '../shared/journal'
import { GameHud, useGameHudSize, openMapBox, hudSay, type CompassPose, type Mana } from '../shared/game-hud'
import { objectiveLift } from '../shared/hud-prompt'   // BETA M402 s8d
import { ECON } from '../shared/vitals-economy'
import { useSkinCharge, type SkinPool } from '../shared/use-skin-charge'
import type { SkinVitals } from '../../ui/hearth-hud'
import type { Vitals } from '../../engine/vitals'
import { ContinentMap, ContinentMiniMap, makeMapState, reveal, persist, type Track } from './map'
import { pitstopsUnlocked, visitNear } from './pitstops'
import { startOnRoad, startOnRoute } from './start-spot'
import { tickIdleCam, installIdleInput, noteKeeperAt } from '../shared/idle-mode'
import { Towns } from '../towns/Towns'
import { MarketView, DeedCard, takeDoorLineBack } from '../business/market-view'
import { ShipyardPlots, parkedCourserSpot, type DeedYardState, type CarLink } from './shipyard-plot'
import { inShipyardPlot } from '../business/shipyards'
import { useIsOwner } from '@/app/_components/useIsOwner'
import { peekMapUnlock } from '../ather/map-unlock'   // M403 s1: the map's Ather tab waits for Greg
import { extraGround, extraCarGround, carPush, aabbToOBox, allCarBoxes } from '../foot-extras'
import { DRIVE_DIALS, driveDialsFrom, wallSlide, railScrubFor, lerpPose, camClipT, nfsChaseShape, nfsLeanTarget, chaseAngle, speedFx, newRush, tickRush, rushPunch, rushDrive } from '../drive-feel'
import { useTycoon } from '../business/use-tycoon'
import { ShopPanel } from '../business/shop-panel'
import { CardTableView } from './card-table-view'   // M345: a card table sits you down at Magii
import { MugHall } from './mug-hall-view'   // M359: behind ?mugroom=1 the Kindled Mug's door opens into the hall
import { mugDoorOpens } from './mug-hall'
import { InteriorPause } from '../shared/interior-pause'   // M359 perf: the world sleeps under the Mug hall / the Lantern Well
import { play as sfx } from '../shared/sfx'   // M339: start-card-tap
import { DestinationMapPanel } from './destination-map-panel'
import { shipGateFlag, shipGateOpen, shipGateOverride, shipReach, repairChainOn } from './destination-map'
import { getShipRepairFlag } from '../shared/opening-chain-store'
import { RunesmithPanel, IdonyPanel, commitImbue } from '../business/smith-panel'
import { IdrisPanel } from '../business/idris-panel'   // M93 s3
import { TalkBubble, TalkChoices } from '../shared/npc-talk'
import { HOLLIS_NAME, HOLLIS_FIRST, HOLLIS_QUOTE, HOLLIS_BARK, LEDGER_CELL_LINE, LEDGER_CELL_MARGIN, ENTRY_TAKE_PAGE, ENTRY_EARN_MARKS } from '../shared/hollis-lines'   // M108 s1
import { repairStep, onQuote, payHousing, fitHousing, chargeCells, shipBoard, CELL_HOUSING, CELL_HOUSING_PRICE, RAW_SHARD, FIRST_CHARGE_SHARDS, LEDGER_CHARGE_LINE, LEDGER_CHARGE_MARGIN, LEDGER_CHARGED_MARGIN, LEDGER_GIFT_LINE, LEDGER_FITTED_MARGIN, LABEL as REPAIR_LABEL } from '../shared/ship-repair'
import { useRepair, getRepair, putRepair } from '../shared/ship-repair-store'
import { ACT4_HOLLIS_SCENE, ACT4_HOLLIS_ASK, ACT4_HOLLIS_TALK, ACT4_HOLLIS_BARK, act4Hollis } from '../shared/act4-hollis-lines'   // M523 s3
import { smithTalk, templeTalk, beatTalk } from './door-talk'
import { DoorFolk } from './door-folk-scene'
import { standOf, headOf, faceOf, talkerOf, talkAnchorOf } from './door-folk'
import { useOpenMultiplayer, RemoteKeepers, OPEN_CONTINENT } from '../shared/open-mp'
import { OpenSocial } from '../shared/play-together'
import { CrucibleQueue } from '../ather/crucible-queue-view'   // BETA M493 s7b
import { coTalk, boardLine, refusalLine, paidLine, byeLine, loadCoSeen, saveCoSeen, CO_BARK } from '../business/co-lines'
import type { Beat } from '../business/errand-lines'
import type { Seat } from '../business/letters'
import { useFirstSteps } from '../ather/use-first-steps'
import { stageOf, errandEntries, birthSeat, gemsGiven, BRACELET_ERRAND_RETIRED } from '../business/errand'
import { allOffers } from '../business/market'
import { deedsTold, markDeedsTold, deedPointerEntries, TOLD_RADIUS } from '../business/deed-pointer'
import { doorByKey, doorsCached, type Door } from '../business/doors'
import { useLoadout } from '../shared/loadout'
import { useCasts } from '../shared/use-casts'
import { startDash, dashStep, DASH_EXIT_SPEED, type Dash } from '../shared/lance-dash'   // M441: Pressure Lance's dash
import { CAST_KEY } from '../shared/casting'
import type { CastSpec } from '../../play3d/cast'
import { useNyxRinning } from './nyx-rinning'
import { veradynFerry } from '../towns/veradyn'
import { townDiscs, townRadius } from '../towns/plan'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { VoxelDayNight } from '../shared/day-night'
import { createCourser, tickCourser, bodySpeeds, slipAngle, type Courser, type CourserInput, type CourserTune } from '../courser'
import { GaragePanel, useCourserBuild } from '../garage'
import { BoardPanel, TradeHud, useLedger } from '../trade-ui'
import { postBoard, accept, arrive, abandon, buy, GOODS, type Contract, type Supply } from '../trade'
import { tuneFromSpec } from '../courser'
import { tickCourserAudio } from '../courser-audio'   // M321: the courser's voice (engine, tyres, tunnel echo, wall thumps; M425 wind removed)
import { courserSurface } from '../shared/audio-engine'   // M425: the wheels' ground, for the terrain-switch sound
import { tickRadio } from '../radio/radio-player'   // M332: the courser radio (?radio=1)
import { RadioHud } from '../radio/radio-hud'
import { carPropsOn, carHitProps, newPropRun, PostFall, signGrid, postGrid, treeGridOf, type PropGrid } from '../car-props'   // M334 ?carprops=1
import { modelById, pickCourser } from '../business/courser-lot'
import { useFleet, getFleet, setFleet } from '../shared/fleet'
import { buildSpec, type Slot, type Tier } from '../courser-build'
import { buildCavern, caveRoomAt, type Cavern } from '../cavern'
import { CavernView } from '../cavern-view'
import { GROUND, useGroundMaterial, cycleLook, LookChip, setGroundPaint } from '../ather/ground-look'
import { pathNear, FLORA_PATH_MARGIN, type GroundPaint } from '../ather/ground-paint'   // M456
import { GunRange, useGunHud, rangeHolds, rangeFov, rangeLookScale, rangeAds, rangeGun, AIM_CODE } from '../gun-range'
import { mouseLook, lockPointer } from '../shared/mouse-look'   // BETA M459 s1
import { ClickToPlayCard, centrePrompt, markClickPlayed, useClickPlayed } from '../shared/click-to-play'   // BETA M515
import { ResumePill } from '../shared/resume-pill'   // BETA M537: the paused pill under the compass, off the talk/face band
import { OpenHands, type OpenHandsApi } from '../shared/open-hands'   // BETA M420: the Ather walker's hands, on the continent (spine)
import { FpGun, type FpGunApi } from '../shared/fp-gun'
import { HeldItem } from '../ather/held-item'
import { RANGE_GUNS } from '../shared/gunplay'
import { fpRigView, CONTINENT_FP_ON } from './fp-rig'
import { footWorld, tickFoot, exitSpot, canEnter, stepOut, EXIT_MAX_SPEED } from '../on-foot'
import { eyeY, WALK_SPEED, SPEED_CAP, type LocoState } from '../shared/locomotion'
import { DarterModel, DriftFx, RoadPosts, SpeedStreaks, SpeedBlur, chaseShape, speedRumble } from '../darter-view'
import { applyPublishedNyxLayer } from './nyx-layer'   // M83 s3: the World Builder's published continent edits
import { NyxZones } from './nyx-zones'   // M84 s3b + M114 s3: published zone builds + tags on the continent
import { PropPois } from './prop-pois'
import { Mailbox, MailboxPanel, MAIL_DEED } from './mailbox'   // M405 s1: the mailbox at Kael's yard
import { zonesShown, nyxClearOn } from '../../world/nyx-clear'   // M448: Nyx's buildings off but the Station
import { fitBoreMouths, boreHole, nearestStation } from './passage-fit'   // M448: the Passage under Alex's sculpt (s2: the portal at the outermost hole)
import { theStation, stationDoor, stationLanding, STATION_DOOR, MAGII_DEED } from '../../world/prop-roles'   // M336 s2: the Travelers Station piece
import { StationCourse, CourseRunHud, courseHand } from './station-course-view'
import { cutStationFor, stationCutOf, hallVeyra, hallGround } from './station-cut'   // M423: the Station cut into the hill + its walk-in hall
import { levelPadsOnce, stationKeep } from '../../world/nyx-ground'   // M486: the Nyx pads level the ground under them
import { nyxPadsOn } from '../../world/nyx-foundations'
import { StationHall, atVeyraCounter } from './station-hall'
import { StationOpening, StationOpenHud, type OpenUi } from './station-open-view'
import { openingHoldsDoor } from './station-open'   // BETA M521
import { OPEN_EXIT_1, OPEN_EXIT_2, OPEN_EXIT_3 } from '../shared/station-open-lines'
import { layCourse, courseBoxes, coursePieces, isCoursePiece } from './station-course'   // BETA M402 s1: the spine's act 1 (behind ?spine=1)
import { settleTipsFor, isTipsNewborn } from '../shared/hud-tips'   // BETA M517 s2: HUD first-view tips, newborns only
import { spineSandboxOn } from '@/lib/save-slot'
import { spineEntry, useSpine, putSpine, setSpineSpot, useSpineGuide, getSpine as spineNow0, spineFlagOn } from '../shared/spine-store'
import { heardIntro, runAgain, runLater, leaveSpineTalk, advance, fmtTime, sceneFor, spineQuest, openGaleHaven, spineLoadStart, spineSkipsStartCard, metHollis } from '../shared/spine'
import { courserTick, spineMayDrive, courserWheelWas, ownCourserSpot, courserLate, courserAtLoad } from './spine-courser'   // BETA M402 s3: act 3, the Courser home
import { T9_RETURN, T10_GATE, T10_MAP, T10_BARK, GALE_HAVEN_ID, type StationLine } from '../shared/spine-station-lines'
import { T8_QUEST } from '../shared/spine-yard-lines'
import { SpineYard, SpineNote, useSpineNoteOpen } from './spine-yard'   // BETA M402 s2: act 2, Kael's yard
import { SpineGate, GATE_E, gateFace } from './spine-gate'   // BETA M402 s4: act 4, the Rune Hold gate into the Glade
import { spineKeeperName, spineSpot, spineNow as spineTargetNow } from '../shared/spine-store'
import { shipyardSites as spineYards, KAEL_SHIPYARD as SPINE_KAEL_YARD } from '../business/shipyards'
import { KEYS_HAND } from '../shared/act2-courser-lines'   // BETA M522
import { T1_BARK, T2_DONE, T3_SLOW, T3_AGAIN, T3_LATER, COURSE_LATER, T4_MARKER, T4_BARK, COURSE_NEXT, type CourseLine } from '../shared/station-course-lines'
import { setStationPitstop } from './pitstops'   // M335: placed pieces with a role (a cash register) are E points
import { sceneryPlaced, sceneryBoxes } from '../ather/scenery'   // M330: scenery placed on Nyx in the World Builder (drawn + solid)
import { SceneryView } from '../ather/scenery-view'
import type { Prop } from '../../world/builder-props'
import { ConcertVenue } from './concert-view'   // M317 s1: the Nyx concert venue (Fernhollow), built silent
import { concertTalk } from './concerts'
import { SORBZ_STALL } from '../shared/sorbz'   // BETA M333
import { NYX_REGION } from '../../world/nyx-builder'
import { SupplierPanel } from '../business/supplier-panel'   // M205 s1: a supplier zone's buy panel
import { zoneParts, zonePartBoxes, zoneClearRects, zoneKeepOut, type ZonePart } from '../ather/zone-parts'
import type { Zone } from '../../world/builder-zones'
import type { Box } from '../terrain-world'
import { TUNNEL_H, TUNNEL_WALK, boreAt, tunnelWall, bridgeRail, drivable, ferryLanding, guardrails, loadRegion, roadRail, nearPad, nearestRoad, roadside, routeBetween, type Region, type RegionJunction, type RegionRoad } from '../region'
import { touch, TOUCH_LOOK_SENS, isTouchOnly } from '../shared/touch'
import { courserControls } from '../shared/drive-input'   // M386: keys + pad triggers -> the courser's input
import { PadBridge, usePadKind, usePadGlyph, padPrompt } from '../shared/pad-bridge'   // BETA M186: the controller (s2: prompts name its button)
import { poll as padPoll } from '@/lib/input/gamepad'   // BETA M433: a pad press passes 'Press any key to drive'
import { TouchControls, PHONE_ROW_TOP, SKIN_HOLDS, type TouchAction } from '../shared/touch-controls'
import { useMorelHints } from '../shared/morel-hints'   // BETA M33 S2: Morel's stuck hints on the errand
import { groundMat, groundOrder, type GroundLayer } from '../shared/ground-layers'
import { ribbonXZ, drape, ribbonsOn } from '../shared/road-ribbon'
import { roadsV2On } from '../shared/road-kit'   // M325: ?roads=v2 road surface (road-kit-view.tsx)
import { RoadKit, RoadProbe } from './road-kit-view'
const ROAD_V2 = roadsV2On()

const STEP = 1 / 120
const FOV = 64
const CHUNK = 40                         // cells per chunk side (200 m)
const FOG_NEAR = 380, FOG_FAR = 1300
/** M330: placed scenery on Nyx is packed into its instances only this near the camera (past the fog is fog colour) */
const NYX_SCENERY_R = FOG_FAR + 100

const hash = (a: number, b: number) => {
  let h = (a * 374761393 + b * 668265263) ^ 0x5bd1e995
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

// ── terrain colour: sand at the water, grass, darker on steep, rock past a cart's grade, pale high ground ──
const COL = {
  sand: new THREE.Color('#cdb98a'), grass: new THREE.Color('#6f9a45'), grass2: new THREE.Color('#82ab4e'),
  dark: new THREE.Color('#4e7a38'), rock: new THREE.Color('#8b7f70'), high: new THREE.Color('#a9a69a'), bed: new THREE.Color('#5d7f78'),
}
/** The ground tile (ather/ground-look.tsx, Alex 11-15: "the tiles + toon is the best of the three"), off the same
 *  reading as tint: sand by the water, stone where tint paints rock, grass the rest. */
const groundLayer = (y: number, slope: number) => y < 1.6 ? GROUND.sand : slope > 0.75 ? GROUND.stone : GROUND.grass
function tint(out: THREE.Color, y: number, slope: number, x: number, z: number) {
  if (y < -0.3) return out.copy(COL.bed)
  if (y < 1.6) return out.copy(COL.sand)
  if (slope > 0.75) return out.copy(COL.rock)
  out.copy(COL.grass).lerp(COL.grass2, hash(Math.floor(x / 23), Math.floor(z / 23)) * 0.8)
  if (slope > 0.35) out.lerp(COL.dark, Math.min(1, (slope - 0.35) * 2.5))
  if (y > 180) out.lerp(COL.high, Math.min(1, (y - 180) / 120))
  return out
}

// boreHole (a terrain quad left out at a bore's mouth) lives in ./passage-fit (M448 s2), beside nearestStation
function chunkGeometry(R: Region, ci: number, cj: number, step: number): THREE.BufferGeometry {
  const { nx, nz, cell, sizeX, sizeZ } = R.meta
  const i0 = ci * CHUNK, j0 = cj * CHUNK
  const i1 = Math.min(nx - 1, i0 + CHUNK), j1 = Math.min(nz - 1, j0 + CHUNK)
  const is: number[] = [], js: number[] = []
  for (let i = i0; i < i1; i += step) is.push(i); is.push(i1)
  for (let j = j0; j < j1; j += step) js.push(j); js.push(j1)
  const W = is.length, H = js.length
  const pos = new Float32Array((W * H + 2 * (W + H)) * 3), col = new Float32Array(pos.length), lay = new Float32Array(pos.length / 3)
  const c = new THREE.Color()
  const put = (k: number, i: number, j: number, drop: number) => {
    const x = i * cell - sizeX / 2, z = j * cell - sizeZ / 2, y = R.vertex(i, j)
    const sx = (R.vertex(Math.min(nx - 1, i + 1), j) - R.vertex(Math.max(0, i - 1), j)) / (2 * cell)
    const sz = (R.vertex(i, Math.min(nz - 1, j + 1)) - R.vertex(i, Math.max(0, j - 1))) / (2 * cell)
    pos[k * 3] = x; pos[k * 3 + 1] = y - drop; pos[k * 3 + 2] = z
    tint(c, y, Math.hypot(sx, sz), x, z)
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b
    lay[k] = drop > 0 ? GROUND.soil : groundLayer(y, Math.hypot(sx, sz))
  }
  for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) put(b * W + a, is[a], js[b], 0)
  const idx: number[] = []
  // a bore's mouth: the quads where the hill's face crosses the portal opening are left out, at FULL detail only. A
  // coarse quad is 10-20 m: holing one opened a gap far bigger than the portal (Alex 11-14: "huge gaps above the
  // entrance"); from that far off the face simply stays shut and the portal stands in front of it.
  const bored = step === 1 && (R.meta.network?.tunnels?.length ?? 0) > 0
  const hole = (a: number, b: number) => !!boreHole(R, is[a], js[b], is[a + 1], js[b + 1])
  for (let b = 0; b < H - 1; b++) for (let a = 0; a < W - 1; a++) {
    const p00 = b * W + a, p10 = p00 + 1, p01 = p00 + W, p11 = p01 + 1
    if (bored && hole(a, b)) continue
    // ★ the same diagonal heightAt interpolates (00→11), wound to face up
    idx.push(p00, p11, p10, p00, p01, p11)
  }
  // skirts: each edge vertex dropped 6 m, so a coarser neighbour never opens a crack to the sky
  let k = W * H
  const edges: number[][] = [
    Array.from({ length: W }, (_, a) => a), Array.from({ length: W }, (_, a) => (H - 1) * W + a),
    Array.from({ length: H }, (_, b) => b * W), Array.from({ length: H }, (_, b) => b * W + W - 1),
  ]
  for (const e of edges) {
    const start = k
    for (const v of e) { const a = v % W, b = Math.floor(v / W); put(k++, is[a], js[b], 6) }
    for (let n = 0; n < e.length - 1; n++) { const t0 = e[n], t1 = e[n + 1], s0 = start + n, s1 = start + n + 1; idx.push(t0, s0, t1, t1, s0, s1, t0, t1, s0, t1, s1, s0) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, k * 3), 3))
  g.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, k * 3), 3))
  g.setAttribute('aLayer', new THREE.BufferAttribute(lay.subarray(0, k), 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

/** Streams the land: every 0.4 s each chunk picks a detail from its distance; at most 3 rebuilds a frame. */
function Terrain({ R, focus }: { R: Region; focus: React.MutableRefObject<THREE.Vector3> }) {
  const group = useRef<THREE.Group>(null)
  const mat = useGroundMaterial()   // the shared ground look (tiles + toon by default; K flips it on desktop)
  const chunks = useRef(new Map<string, { mesh: THREE.Mesh; step: number }>())
  const queue = useRef<{ key: string; ci: number; cj: number; step: number; d: number }[]>([])
  const t = useRef(0)
  const nci = Math.ceil((R.meta.nx - 1) / CHUNK), ncj = Math.ceil((R.meta.nz - 1) / CHUNK)
  useEffect(() => () => { for (const c of chunks.current.values()) c.mesh.geometry.dispose() }, [])
  useEffect(() => { for (const c of chunks.current.values()) c.mesh.material = mat }, [mat])   // a look flip re-dresses built chunks
  useFrame((_, dt) => {
    const g = group.current; if (!g) return
    t.current -= dt
    if (t.current <= 0) {
      t.current = 0.4
      const f = focus.current, span = CHUNK * R.meta.cell
      const want: typeof queue.current = []
      for (let cj = 0; cj < ncj; cj++) for (let ci = 0; ci < nci; ci++) {
        const cx = (ci + 0.5) * span - R.meta.sizeX / 2, cz = (cj + 0.5) * span - R.meta.sizeZ / 2
        const d = Math.max(0, Math.hypot(cx - f.x, cz - f.z) - span * 0.7)
        const key = `${ci},${cj}`, have = chunks.current.get(key)
        if (d > FOG_FAR + 100) { if (have) { g.remove(have.mesh); have.mesh.geometry.dispose(); chunks.current.delete(key) } continue }
        const step = d < 260 ? 1 : d < 650 ? 2 : 4
        if (!have || have.step !== step) want.push({ key, ci, cj, step, d })
      }
      queue.current = want.sort((a, b) => a.d - b.d)
    }
    for (let n = 0; n < 3 && queue.current.length; n++) {
      const q = queue.current.shift()!
      const geo = chunkGeometry(R, q.ci, q.cj, q.step)
      const have = chunks.current.get(q.key)
      if (have) { have.mesh.geometry.dispose(); have.mesh.geometry = geo; have.step = q.step }
      else { const mesh = new THREE.Mesh(geo, mat); g.add(mesh); chunks.current.set(q.key, { mesh, step: q.step }) }
    }
  })
  return <group ref={group} />
}

// ── roads: a ribbon laid on the ground the car drives, coloured by canon tier ──
const ROAD_COL: Record<RegionRoad['kind'], string> = { paved: '#b9b2a2', road: '#a08a68', trail: '#7d6447', pass: '#8a7462' }
function Roads({ R }: { R: Region }) {
  const geos = useMemo(() => {
    const byKind = new Map<string, { pos: number[] }>()
    // the proposer's shared trunks arrive as near-parallel copies a few metres apart; the GROUND is already one
    // surface (export_region.py), so paint one ribbon too: skip centre-line points another road already covers
    const drawn = new Set<string>()
    const cellOf = (x: number, z: number) => `${Math.round(x / 4)},${Math.round(z / 4)}`
    const covered = (x: number, z: number) => {
      const cx = Math.round(x / 4), cz = Math.round(z / 4)
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (drawn.has(`${cx + dx},${cz + dz}`)) return true
      return false
    }
    // junction pads paint themselves (Junctions): stop each ribbon at the pad's edge, and never across an island
    const pads = (R.meta.network?.junctions ?? []).filter(j => j.r > 0)
    const onPad = (x: number, z: number) => pads.some(j => Math.hypot(x - j.x, z - j.z) < j.r - 1.5)
    // only the bore's own road takes its floor; the pass crossing over the bore's roof rides the hill
    const surf = (x: number, z: number, id: string) => { const t = R.tunnelAt(x, z); return t && t.cover > 0.3 && t.tunnel.edge === id ? t.y : R.groundAt(x, z) }
    const widest = [...drivable(R)].sort((a, b) => b.width - a.width)
    for (const r of widest) {
      const out = byKind.get(r.kind) ?? { pos: [] }; byKind.set(r.kind, out)
      // densify the centre line to 2.5 m
      const line: [number, number][] = []
      for (let k = 0; k < r.pts.length - 1; k++) {
        const [ax, az] = r.pts[k], [bx, bz] = r.pts[k + 1]
        const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.5))
        for (let s = 0; s < n; s++) line.push([ax + (bx - ax) * s / n, az + (bz - az) * s / n])
      }
      line.push([r.pts[r.pts.length - 1][0], r.pts[r.pts.length - 1][1]])
      const hw = r.width / 2
      const mine: [number, number][] = []
      let prevL: number[] | null = null, prevR: number[] | null = null
      for (let k = 0; k < line.length; k++) {
        const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)]
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1
        const nx = -dz / L, nz = dx / L
        const [x, z] = line[k]
        const lx = x + nx * hw, lz = z + nz * hw, rx = x - nx * hw, rz = z - nz * hw
        // the highest surface: on a bridge that is the deck, not the river under it
        // ...and in a bore, its floor, not the mountain over it
        const Lp = [lx, surf(lx, lz, r.id) + 0.07, lz], Rp = [rx, surf(rx, rz, r.id) + 0.07, rz]
        // off the region's edge there is no ground (−∞): never let such a point into a quad, or the whole mesh's
        // bounds go NaN and three.js culls every road of that kind
        if (!Number.isFinite(Lp[1]) || !Number.isFinite(Rp[1])) { prevL = prevR = null; continue }
        if (onPad(x, z)) { prevL = prevR = null; continue }
        if (covered(x, z) && k > 0 && k < line.length - 1) { prevL = prevR = null; mine.push([x, z]); continue }
        mine.push([x, z])
        if (prevL && prevR) out.pos.push(...prevL, ...Lp, ...prevR, ...prevR, ...Lp, ...Rp)
        prevL = Lp; prevR = Rp
      }
      for (const [x, z] of mine) drawn.add(cellOf(x, z))
    }
    return [...byKind.entries()].map(([kind, { pos }]) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.computeVertexNormals()
      return { kind, g }
    })
  }, [R])
  return (
    <>
      {geos.map(({ kind, g }) => (
        <mesh key={kind} geometry={g} renderOrder={groundOrder('road')}>
          <meshLambertMaterial color={ROAD_COL[kind as RegionRoad['kind']]} side={THREE.DoubleSide} {...groundMat('road', { factor: -2, units: -2 })} />
        </mesh>
      ))}
    </>
  )
}

// ── M58 (2) ROAD RIBBONS (DEFAULT since 12-02, Alex; ?roads=legacy = the old strips; road-ribbon.ts). Each road is one continuous ribbon from
// its densified centre line, run all the way into its junctions (the end caps fill the corners; pads still paint over
// squares and roundabouts). Two passes: an edge strip a little wider, then the surface, so where a smaller road meets a
// bigger one the bigger one's surface covers the smaller's edge across the mouth. The old drawer skipped centre-line points
// another road already covered and stopped short of every pad, which is where its gaps came from; a ribbon needs neither,
// because overlaps inside one layer cannot show (no depth write, one colour) and the kinds draw in a fixed width order. ──
const ROAD_RIBBONS = ribbonsOn()
if (typeof window !== 'undefined') (window as unknown as { __nyxRoads?: string }).__nyxRoads = ROAD_RIBBONS ? 'ribbon' : 'legacy'   // checks read what was drawn
const ROAD_EDGE = 0.5
const KIND_RANK: Record<RegionRoad['kind'], number> = { trail: 0, pass: 1, road: 2, paved: 3 }   // wider kinds paint over narrower
const shade = (hex: string, f: number) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return `#${c.getHexString()}` }
function RoadRibbons({ R }: { R: Region }) {
  const geos = useMemo(() => {
    const by = new Map<string, { edge: number[]; surf: number[] }>()
    const surf = (x: number, z: number, id: string) => { const t = R.tunnelAt(x, z); return t && t.cover > 0.3 && t.tunnel.edge === id ? t.y : R.groundAt(x, z) }
    for (const r of drivable(R)) {
      const o = by.get(r.kind) ?? { edge: [], surf: [] }; by.set(r.kind, o)
      const line: [number, number][] = []
      for (let k = 0; k < r.pts.length - 1; k++) {
        const [ax, az] = r.pts[k], [bx, bz] = r.pts[k + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.5))
        for (let i = 0; i < n; i++) line.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n])
      }
      line.push([r.pts[r.pts.length - 1][0], r.pts[r.pts.length - 1][1]])
      const y = (x: number, z: number) => surf(x, z, r.id) + 0.07
      drape(ribbonXZ(line, r.width / 2 + ROAD_EDGE), y, o.edge)
      drape(ribbonXZ(line, r.width / 2), y, o.surf)
    }
    const mk = (pos: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g }
    return [...by.entries()].map(([kind, { edge, surf: s }]) => ({ kind: kind as RegionRoad['kind'], edge: mk(edge), surf: mk(s) }))
  }, [R])
  useEffect(() => () => geos.forEach(g => { g.edge.dispose(); g.surf.dispose() }), [geos])
  return (
    <>
      {geos.map(({ kind, edge, surf }) => (
        <group key={kind}>
          <mesh geometry={edge} renderOrder={groundOrder('edge', true) + KIND_RANK[kind] * 0.01}><meshLambertMaterial color={shade(ROAD_COL[kind], 0.72)} side={THREE.DoubleSide} {...groundMat('edge', undefined, true)} /></mesh>
          <mesh geometry={surf} renderOrder={groundOrder('road', true) + KIND_RANK[kind] * 0.01}><meshLambertMaterial color={ROAD_COL[kind]} side={THREE.DoubleSide} {...groundMat('road', undefined, true)} /></mesh>
        </group>
      ))}
    </>
  )
}

// ── junctions: each pad painted in its top road's colour; a roundabout is a ring around a planted island with a
// kerb; a town square is pale paving. (Signs, paint and right of way are canon, asked of Magii 11-14: none yet.) ──
const SQUARE_COL = '#cfc6b2', ISLAND_COL = '#5d7a43', KERB_COL = '#ddd6c6'
function Junctions({ R }: { R: Region }) {
  const parts = useMemo(() => {
    const out: { key: string; g: THREE.BufferGeometry; col: string; layer: GroundLayer }[] = []
    const ring = (j: RegionJunction, r0: number, r1: number, lift: number) => {
      const seg = Math.max(24, Math.ceil(2 * Math.PI * r1 / 2)), rings = Math.max(1, Math.ceil((r1 - r0) / 2))
      const pos: number[] = []
      const P = (r: number, a: number) => { const x = j.x + Math.cos(a) * r, z = j.z + Math.sin(a) * r; return [x, R.heightAt(x, z) + lift, z] }
      for (let i = 0; i < rings; i++) for (let k = 0; k < seg; k++) {
        const ra = r0 + (r1 - r0) * i / rings, rb = r0 + (r1 - r0) * (i + 1) / rings
        const a0 = 2 * Math.PI * k / seg, a1 = 2 * Math.PI * (k + 1) / seg
        const A = P(ra, a0), B = P(rb, a0), C = P(rb, a1), D = P(ra, a1)
        if (![A, B, C, D].every(v => Number.isFinite(v[1]))) continue
        pos.push(...A, ...B, ...C, ...A, ...C, ...D)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.computeVertexNormals()
      return g
    }
    const roads = drivable(R)
    for (const j of R.meta.network?.junctions ?? []) {
      if (j.r <= 0) continue
      const top = j.arms.map(a => roads.find(r => r.id === a.edge)).filter(Boolean).sort((a, b) => b!.width - a!.width)[0]
      const col = j.kind === 'square' ? SQUARE_COL : ROAD_COL[top?.kind ?? 'road']
      if (j.island) {
        out.push({ key: `${j.id}-ring`, g: ring(j, j.island, j.r, 0.09), col, layer: 'junction' })
        out.push({ key: `${j.id}-kerb`, g: ring(j, j.island - 0.6, j.island, 0.12), col: KERB_COL, layer: 'kerb' })
        out.push({ key: `${j.id}-island`, g: ring(j, 0, j.island - 0.6, 0.1), col: ISLAND_COL, layer: 'island' })
      } else out.push({ key: j.id, g: ring(j, 0, j.r, 0.09), col, layer: 'junction' })
    }
    return out
  }, [R])
  return (
    <>
      {parts.map(({ key, g, col, layer }) => (
        // with ribbons on, the pads MUST join the table too: a ribbon runs under the pad, and a pad still on its old offset
        // fought it in shards (road-shot j7, 11-21)
        <mesh key={key} geometry={g} renderOrder={groundOrder(layer, ROAD_RIBBONS || undefined)}>
          <meshLambertMaterial color={col} side={THREE.DoubleSide} {...groundMat(layer, { factor: -3, units: -3 }, ROAD_RIBBONS || undefined)} />
        </mesh>
      ))}
    </>
  )
}

// ── bridges: the deck's stone body (the road ribbon is painted on top by Roads), parapets on both edges, and piers
// down to the riverbed every ~16 m where the deck stands clear of the ground ──
const STONE_COL = '#a39c8d', PARAPET_COL = '#c2baa8'
function Bridges({ R }: { R: Region }) {
  const geos = useMemo(() => {
    const body: number[] = [], para: number[] = []
    const quad = (out: number[], a: number[], b: number[], c: number[], d: number[]) => out.push(...a, ...b, ...c, ...a, ...c, ...d)
    const box = (out: number[], cx: number, cz: number, ux: number, uz: number, hl: number, hw: number, y0: number, y1: number) => {
      const vx = -uz, vz = ux
      const C = (sl: number, sw: number, y: number) => [cx + ux * hl * sl + vx * hw * sw, y, cz + uz * hl * sl + vz * hw * sw]
      const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
      for (let i = 0; i < 4; i++) { const [a, b] = [s[i], s[(i + 1) % 4]]; quad(out, C(a[0], a[1], y0), C(b[0], b[1], y0), C(b[0], b[1], y1), C(a[0], a[1], y1)) }
      quad(out, C(-1, -1, y1), C(1, -1, y1), C(1, 1, y1), C(-1, 1, y1))
    }
    for (const b of R.meta.network?.bridges ?? []) {
      const p = b.pts, hw = b.width / 2
      let acc = 0
      for (let k = 0; k < p.length - 1; k++) {
        const [ax, az, ay] = p[k], [bx, bz, by] = p[k + 1]
        const L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux
        for (const side of [1, -1]) {
          const o = hw * side, o2 = (hw + 0.45) * side
          // the deck's face, 1.1 m deep, from the rail's outer edge down
          quad(body, [ax + nx * o2, ay + 0.05, az + nz * o2], [bx + nx * o2, by + 0.05, bz + nz * o2], [bx + nx * o2, by - 1.1, bz + nz * o2], [ax + nx * o2, ay - 1.1, az + nz * o2])
          // the parapet: inner face, top, outer face
          quad(para, [ax + nx * o, ay, az + nz * o], [bx + nx * o, by, bz + nz * o], [bx + nx * o, by + 0.75, bz + nz * o], [ax + nx * o, ay + 0.75, az + nz * o])
          quad(para, [ax + nx * o, ay + 0.75, az + nz * o], [bx + nx * o, by + 0.75, bz + nz * o], [bx + nx * o2, by + 0.75, bz + nz * o2], [ax + nx * o2, ay + 0.75, az + nz * o2])
          quad(para, [ax + nx * o2, ay + 0.75, az + nz * o2], [bx + nx * o2, by + 0.75, bz + nz * o2], [bx + nx * o2, by, bz + nz * o2], [ax + nx * o2, ay, az + nz * o2])
        }
        // the underside
        quad(body, [ax + nx * (hw + 0.45), ay - 1.1, az + nz * (hw + 0.45)], [bx + nx * (hw + 0.45), by - 1.1, bz + nz * (hw + 0.45)], [bx - nx * (hw + 0.45), by - 1.1, bz - nz * (hw + 0.45)], [ax - nx * (hw + 0.45), ay - 1.1, az - nz * (hw + 0.45)])
        acc += L
        if (acc >= 16 && k > 0 && k < p.length - 2) {
          const g = R.heightAt(ax, az)
          if (ay - g > 2.2) { box(body, ax, az, ux, uz, 1.2, hw * 0.8, Math.min(g, 0) - 2, ay - 1.1); acc = 0 }
        }
      }
    }
    return [body, para].map(pos => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g })
  }, [R])
  return (
    <>
      <mesh geometry={geos[0]}><meshLambertMaterial color={STONE_COL} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={geos[1]}><meshLambertMaterial color={PARAPET_COL} side={THREE.DoubleSide} /></mesh>
    </>
  )
}

// ── tunnels: the bore's lining (walls springing into a round crown, dark worked stone), a mana lamp every 16 m
// alternating sides, and a stone PORTAL face at each mouth where the hill first stands a bore's height over the
// floor. The road ribbon is painted on the floor by Roads. ──
const BORE_COL = '#5b554b', PORTAL_COL = '#9a9282', LAMP_COL = '#9fe8d4'
function boreProfile(hw: number): [number, number][] {
  // (offset, height) round the lining, left wall foot → crown → right wall foot
  const spring = 4.2, rise = TUNNEL_H - spring, out: [number, number][] = [[-hw, -0.2], [-hw, spring]]
  for (let k = 1; k < 8; k++) { const a = Math.PI * k / 8; out.push([-Math.cos(a) * hw, spring + Math.sin(a) * rise]) }
  out.push([hw, spring], [hw, -0.2])
  return out
}
// M461 fix: ?mouthcollar=0 = the old 1.6 m slab only (the A/B for m461-mouth-sky-check)
const MOUTH_COLLAR = typeof window === 'undefined' || new URLSearchParams(window.location.search).get('mouthcollar') !== '0'
function Tunnels({ R, cave }: { R: Region; cave: Cavern | null }) {
  // M461 fix test hook (scripts/m461-mouth-sky-check.mts): from an origin, a ray to each target; the ones that hit NOTHING drawn (or only
  // something 60 m past the target: the sky / the void under the ground) are sky seen through the mouth's top
  const { scene } = useThree()
  useEffect(() => {
    ;(window as unknown as { __mouthSky?: unknown }).__mouthSky = (o: [number, number, number], targets: [number, number, number][]) => {
      const ms: THREE.Object3D[] = []
      scene.traverse(ob => {
        const m = ob as THREE.Mesh
        if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return
        for (let a: THREE.Object3D | null = ob; a; a = a.parent) if (!a.visible) return
        ms.push(ob)
      })
      const rc = new THREE.Raycaster(), O = new THREE.Vector3(...o), out: { t: [number, number, number]; d: number; hit: number | null }[] = []
      for (const t of targets) {
        const T = new THREE.Vector3(...t), d = T.distanceTo(O)
        rc.set(O, T.clone().sub(O).normalize()); rc.far = d + 60
        const h = rc.intersectObjects(ms, false)[0]
        out.push({ t, d, hit: h ? h.distance : null })
      }
      return out
    }
  }, [scene])
  const built = useMemo(() => {
    const lining: number[] = [], lamps: number[] = [], floor: number[] = []   // M448 s2: the floor its own mesh (drawn over coplanar ground)
    const portals: { x: number; y: number; z: number; yaw: number; hw: number; top: number }[] = []
    const collar: number[] = []   // M461 fix: each portal's stone block, back into the hill (roof + cheeks + a back face)
    const quad = (out: number[], a: number[], b: number[], c: number[], d: number[]) => out.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (const t of R.meta.network?.tunnels ?? []) {
      const hw = t.width / 2 + TUNNEL_WALK, prof = boreProfile(hw)
      // densify to 2.5 m and read the cover at each station: the lining runs only where the hill is a roof
      const st: { x: number; z: number; y: number; ux: number; uz: number; cover: number; s: number }[] = []
      let sAcc = 0
      for (let k = 0; k < t.pts.length - 1; k++) {
        const [ax, az, ay] = t.pts[k], [bx, bz, by] = t.pts[k + 1]
        const L = Math.hypot(bx - ax, bz - az) || 1, n = Math.max(1, Math.round(L / 2.5))
        for (let i = 0; i < n; i++) {
          const f = i / n, x = ax + (bx - ax) * f, z = az + (bz - az) * f, y = ay + (by - ay) * f
          st.push({ x, z, y, ux: (bx - ax) / L, uz: (bz - az) / L, cover: R.heightAt(x, z) - y, s: sAcc + L * f })
        }
        sAcc += L
      }
      // the holes the terrain leaves at each mouth (boreHole, 5 m quads): the portal stands at the OUTERMOST one and
      // rises past the tallest, so the stone covers every gap (v1 sized the face from the cover at one station and
      // the hill's quads stood open above and beside it)
      const { cell, sizeX, sizeZ, nx, nz } = R.meta
      let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity
      for (const p of t.pts) { xa = Math.min(xa, p[0]); xb = Math.max(xb, p[0]); za = Math.min(za, p[1]); zb = Math.max(zb, p[1]) }
      const m = hw + 6
      const ia0 = Math.max(0, Math.floor((xa - m + sizeX / 2) / cell)), ia1 = Math.min(nx - 2, Math.ceil((xb + m + sizeX / 2) / cell))
      const ja0 = Math.max(0, Math.floor((za - m + sizeZ / 2) / cell)), ja1 = Math.min(nz - 2, Math.ceil((zb + m + sizeZ / 2) / cell))
      const mouth = [{ s: Infinity, top: 0, inn: -Infinity }, { s: -Infinity, top: 0, inn: Infinity }]
      for (let j = ja0; j <= ja1; j++) for (let i = ia0; i <= ia1; i++) {
        const hq = boreHole(R, i, j, i + 1, j + 1)
        if (!hq || hq.tunnel !== t) continue
        const w = hq.s < hq.len / 2 ? 0 : 1, half = cell * 0.75          // the quad reaches ~half a cell past its centre
        if (w === 0) { mouth[0].s = Math.min(mouth[0].s, hq.s - half); mouth[0].inn = Math.max(mouth[0].inn, hq.s + half) }
        else { mouth[1].s = Math.max(mouth[1].s, hq.s + half); mouth[1].inn = Math.min(mouth[1].inn, hq.s - half) }
        mouth[w].top = Math.max(mouth[w].top, hq.top)
      }
      const roofA = st.findIndex(q => q.cover >= TUNNEL_H)
      let roofB = st.length - 1
      while (roofB > 0 && st[roofB].cover < TUNNEL_H) roofB--
      if (roofA < 0 || roofB <= roofA) continue
      const station = (sAlong: number) => nearestStation(st, sAlong)   // M448 s2: by real distance (the bore's steps are not all 2.5 m)
      const i0 = Number.isFinite(mouth[0].s) ? Math.min(roofA, station(mouth[0].s)) : Math.max(0, roofA - 1)
      const i1 = Number.isFinite(mouth[1].s) ? Math.max(roofB, station(mouth[1].s)) : Math.min(st.length - 1, roofB + 1)
      // offset o is measured to the LEFT of travel (−x of the direction's right hand): (uz, −ux) is the right normal
      const at = (q: typeof st[0], o: number, hgt: number) => [q.x + q.uz * o, q.y + hgt, q.z - q.ux * o]
      let lampAcc = 0, side = 1
      for (let k = i0; k < i1; k++) {
        const A = st[k], B = st[k + 1]
        // the Passage market's side door: the wall on that side is cut away exactly across doorS (the arch above
        // the springline stays), so the lining never stands in front of the walk-only passage
        const door = cave && cave.tunnel === t ? cave.doorS : null
        const doorM = cave ? (cave.side > 0 ? prof.length - 2 : 0) : -1
        const lerpSt = (f: number) => ({ ...A, x: A.x + (B.x - A.x) * f, z: A.z + (B.z - A.z) * f, y: A.y + (B.y - A.y) * f })
        for (let m = 0; m < prof.length - 1; m++) {
          const [o0, h0] = prof[m], [o1, h1] = prof[m + 1]
          if (door && m === doorM && B.s > door[0] && A.s < door[1]) {
            const fa = (door[0] - A.s) / (B.s - A.s), fb = (door[1] - A.s) / (B.s - A.s)
            if (fa > 0) { const P = lerpSt(fa); quad(lining, at(A, o0, h0), at(P, o0, h0), at(P, o1, h1), at(A, o1, h1)) }
            if (fb < 1) { const P = lerpSt(fb); quad(lining, at(P, o0, h0), at(B, o0, h0), at(B, o1, h1), at(P, o1, h1)) }
            continue
          }
          quad(lining, at(A, o0, h0), at(B, o0, h0), at(B, o1, h1), at(A, o1, h1))
        }
        // the floor, wall to wall: the road ribbon is only the carriageway, and the walkways either side had nothing
        // under them (Alex 11-14: "where the road meets the wall i can see right through")
        quad(floor, at(A, -hw, 0.03), at(B, -hw, 0.03), at(B, hw, 0.03), at(A, hw, 0.03))
        lampAcc += 2.5
        if (lampAcc >= 16) {
          lampAcc = 0; side = -side
          const o = side * (hw - 0.05), y0 = 3.4, y1 = 3.9
          const p = (dl: number, hh: number) => [A.x + A.ux * dl + A.uz * o, A.y + hh, A.z + A.uz * dl - A.ux * o]
          quad(lamps, p(-0.6, y0), p(0.6, y0), p(0.6, y1), p(-0.6, y1))
        }
      }
      for (const [q, dir, mo, k0] of [[st[i0], 1, mouth[0], i0], [st[i1], -1, mouth[1], i1]] as const) {
        const top = Math.min(48, Math.max(TUNNEL_H + 2.5, mo.top + 1))
        portals.push({ x: q.x, y: q.y, z: q.z, yaw: Math.atan2(-q.ux * dir, -q.uz * dir), hw, top })
        // ── M461 fix (Alex 12-06 "the top has gaps"): the portal was a 1.6 m slab, and the quads holed behind it (out to the face,
        // where seatBoreMouths sets the hill) were open from above and beside, so the sky showed through over and round its top.
        // The stone now runs back to a cell past the innermost hole: a roof at its top edge, a cheek down each side and a second
        // slab at the back (the bore's own profile cut out, on that station's floor), so every hole is under stone; where the hill
        // stands higher the block is buried in it. Alex's sculpt is not touched.
        const inn = Number.isFinite(mo.inn) ? mo.inn + dir * cell : q.s + dir * 2 * cell
        const kr = station(inn), kb = dir > 0 ? Math.min(st.length - 1, Math.max(k0 + 1, Math.min(kr, k0 + 12))) : Math.max(0, Math.min(k0 - 1, Math.max(kr, k0 - 12)))   // 2.5 m..30 m back
        if (!MOUTH_COLLAR) continue
        const B = st[kb], wide = hw + 6.5
        const P = (Q: typeof st[0], o: number, h: number, dl: number) => [Q.x + Q.uz * o + Q.ux * dl * dir, Q.y + h, Q.z - Q.ux * o + Q.uz * dl * dir]
        quad(collar, P(q, -wide, top, 1.6), P(q, wide, top, 1.6), P(B, wide, top, 0), P(B, -wide, top, 0))
        for (const o of [-wide, wide]) quad(collar, P(q, o, -1.5, 1.6), P(q, o, top, 1.6), P(B, o, top, 0), P(B, o, -1.5, 0))
        portals.push({ x: B.x, y: B.y, z: B.z, yaw: Math.atan2(-B.ux * dir, -B.uz * dir), hw, top: top + (q.y - B.y) })
      }
    }
    const mk = (pos: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g }
    // a portal: a stone slab with the bore's profile cut out of it, extruded 1.6 m back into the hill (local −z)
    const portalGeo = (hw: number, top: number) => {
      const wide = hw + 6.5, prof = boreProfile(hw)
      const sh = new THREE.Shape([new THREE.Vector2(-wide, -1.5), new THREE.Vector2(wide, -1.5), new THREE.Vector2(wide, top), new THREE.Vector2(-wide, top)])
      sh.holes.push(new THREE.Path(prof.map(([o, hh]) => new THREE.Vector2(o, hh))))
      const g = new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false })
      g.translate(0, 0, -1.6)
      return g
    }
    return { lining: mk(lining), floor: mk(floor), lamps: mk(lamps), collar: mk(collar), portals: portals.map(p => ({ ...p, geo: portalGeo(p.hw, p.top) })) }
  }, [R, cave])
  useEffect(() => () => { built.lining.dispose(); built.floor.dispose(); built.lamps.dispose(); built.collar.dispose(); for (const p of built.portals) p.geo.dispose() }, [built])
  return (
    <>
      <mesh geometry={built.lining}><meshLambertMaterial color={BORE_COL} side={THREE.DoubleSide} /></mesh>
      {/* M448 s2 (Alex 12-05 "glitched patches near it on the floor"): where the fitted floor meets the sculpted ground at a mouth the
          two lie within a few cm of each other and z-fought; the floor wins the depth test by a polygon offset, no ground is moved */}
      <mesh geometry={built.floor}><meshLambertMaterial color={BORE_COL} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} /></mesh>
      <mesh geometry={built.lamps}><meshBasicMaterial color={LAMP_COL} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={built.collar} userData={{ portalCollar: true }}><meshLambertMaterial color={PORTAL_COL} side={THREE.DoubleSide} /></mesh>
      {built.portals.map((p, i) => (
        <mesh key={i} geometry={p.geo} position={[p.x, p.y, p.z]} rotation={[0, p.yaw, 0]}>
          <meshLambertMaterial color={PORTAL_COL} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  )
}

// ── waystones (rune-cut, one per km) and fingerposts (carved arms, runes that glow faintly after dark) ──
const WAYSTONE_COL = '#8f8a80', POST_COL = '#6b4f33', RUNE_COL = '#9fe8d4'
function Roadside({ R }: { R: Region }) {
  const { waystones, fingerposts } = useMemo(() => roadside(R), [R])
  return (
    <>
      {waystones.map((w, i) => (
        <group key={`w${i}`} position={[w.x, w.y, w.z]} rotation={[0, w.yaw, 0]}>
          <mesh position={[0, 0.7, 0]}><boxGeometry args={[0.32, 1.4, 0.55]} /><meshLambertMaterial color={WAYSTONE_COL} /></mesh>
          <mesh position={[0, 1.42, 0]}><boxGeometry args={[0.36, 0.08, 0.6]} /><meshLambertMaterial color={WAYSTONE_COL} /></mesh>
          {[1, -1].map(sd => (
            <mesh key={sd} position={[0.17 * sd, 1.0, 0]}><boxGeometry args={[0.02, 0.32, 0.22]} /><meshBasicMaterial color={RUNE_COL} transparent opacity={0.85} /></mesh>
          ))}
        </group>
      ))}
      {fingerposts.map(f => (
        <group key={f.junction} position={[f.x, f.y, f.z]}>
          <mesh position={[0, 1.4, 0]}><boxGeometry args={[0.16, 2.8, 0.16]} /><meshLambertMaterial color={POST_COL} /></mesh>
          {f.arms.map((a, k) => (
            // an arm points down its road: world angle atan2(z, x) → a y-rotation of −ang
            <group key={k} position={[0, 2.5 - k * 0.24, 0]} rotation={[0, -a.ang, 0]}>
              <mesh position={[0.55, 0, 0]}><boxGeometry args={[1.0, 0.18, 0.05]} /><meshLambertMaterial color={POST_COL} /></mesh>
              <mesh position={[0.95, 0, 0]}><boxGeometry args={[0.1, 0.1, 0.07]} /><meshBasicMaterial color={RUNE_COL} transparent opacity={0.8} /></mesh>
            </group>
          ))}
        </group>
      ))}
    </>
  )
}

// ── guardrails: timber rails on posts every 4 m where the land falls away beside the road ──
const RAIL_COL = '#7a5d40'
function Guardrails({ R }: { R: Region }) {
  const geo = useMemo(() => {
    const pos: number[] = []
    const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (const g of guardrails(R)) {
      let acc = 4
      for (let k = 0; k < g.pts.length - 1; k++) {
        const [ax, az, ay] = g.pts[k], [bx, bz, by] = g.pts[k + 1]
        const L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L * 0.06, nz = (bx - ax) / L * 0.06
        // the rail: a plank 0.28 m tall, its top at 0.85 m
        for (const s of [1, -1]) quad([ax + nx * s, ay + 0.57, az + nz * s], [bx + nx * s, by + 0.57, bz + nz * s], [bx + nx * s, by + 0.85, bz + nz * s], [ax + nx * s, ay + 0.85, az + nz * s])
        quad([ax + nx, ay + 0.85, az + nz], [bx + nx, by + 0.85, bz + nz], [bx - nx, by + 0.85, bz - nz], [ax - nx, ay + 0.85, az - nz])
        for (let s = 0; s < L; s += 0.5) {
          acc += 0.5
          if (acc < 4) continue
          acc = 0
          const t = s / L, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = R.groundAt(x, z)
          const ux = (bx - ax) / L * 0.09, uz = (bz - az) / L * 0.09, vx = nx * 1.5, vz = nz * 1.5
          const C = (su: number, sv: number, yy: number) => [x + ux * su + vx * sv, yy, z + uz * su + vz * sv]
          const sq = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
          for (let i = 0; i < 4; i++) { const [p, q] = [sq[i], sq[(i + 1) % 4]]; quad(C(p[0], p[1], y - 0.3), C(q[0], q[1], y - 0.3), C(q[0], q[1], y + 0.95), C(p[0], p[1], y + 0.95)) }
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.computeVertexNormals()
    return g
  }, [R])
  return <mesh geometry={geo}><meshLambertMaterial color={RAIL_COL} side={THREE.DoubleSide} /></mesh>
}

// ── roadside posts every 25 m on both edges of every road (one row where trunks share; none in water) ──
// M334: the list is shared with the Driver (the posts a courser knocks over, ?carprops=1), so it is made once per region
const postSpotsCache = new WeakMap<Region, [number, number][]>()
/** M334: the roadside posts lying down (knocked by the courser, ?carprops=1); stand again after car-props POST_DOWN_S or a reload */
const ROAD_POST_FALL = new PostFall()
function roadPostSpots(R: Region): [number, number][] {
  let spots = postSpotsCache.get(R)
  if (!spots) { spots = makeRoadPostSpots(R); postSpotsCache.set(R, spots) }
  return spots
}
function Posts({ R }: { R: Region }) {
  const posts = useMemo(() => roadPostSpots(R), [R])
  return <RoadPosts posts={posts} ground={R.heightAt} fall={ROAD_POST_FALL} />
}
function makeRoadPostSpots(R: Region): [number, number][] {
  {
    const out: [number, number][] = []
    const taken = new Set<string>()
    const key = (x: number, z: number) => `${Math.round(x / 8)},${Math.round(z / 8)}`
    for (const r of [...drivable(R)].sort((a, b) => b.width - a.width)) {
      let acc = 0
      for (let k = 0; k < r.pts.length - 1; k++) {
        const [ax, az] = r.pts[k], [bx, bz] = r.pts[k + 1]
        const L = Math.hypot(bx - ax, bz - az); if (L < 1e-3) continue
        const nx = -(bz - az) / L, nz = (bx - ax) / L
        for (let s = 0; s < L; s += 2.5) {
          acc += 2.5
          if (acc < 25) continue
          acc = 0
          const x = ax + (bx - ax) * s / L, z = az + (bz - az) * s / L
          for (const side of [1, -1]) {
            const px = x + nx * side * (r.width / 2 + 1.8), pz = z + nz * side * (r.width / 2 + 1.8)
            const y = R.heightAt(px, pz), kk = key(px, pz)
            if (!Number.isFinite(y) || y < 0.6 || taken.has(kk)) continue
            const under = nearestRoad(R, px, pz)
            if (under.d < r.width / 2 + 0.5 || under.junction) continue     // inside another road's surface, or a junction
            taken.add(kk); out.push([px, pz])
          }
        }
      }
    }
    return out
  }
}

// ── towns: open/towns (street plans + the building kit, Jin play lane 11-15) ──

// ── trees: a seeded scatter over grass, off the roads, away from the towns' middles, STREAMED in 256 m blocks
// around the car. (The corridor-era scan ran from the north-west corner and stopped at 7000: on the continent every
// tree would have stood in the top rows.) A block is generated once, cached, and joins the instanced set while it is
// within sight. Same seeded scatter as before, so the corridor's woods did not move. ──
const TREE_BLOCK = 256, TREE_MAX = 14000
/** M334: the scene's streamed tree blocks, read by the Driver (?carprops=1: the trunks a courser hits). Set by <Trees>. */
let LIVE_TREES: Map<string, ReturnType<typeof treeBlock>> | null = null
// the woods keep out of the towns' streets (was: 40 m round each Atlas dot, when a town was 9 boxes)
const discCache = new WeakMap<Region, ReturnType<typeof townDiscs>>()
const townDiscsOf = (R: Region) => { let d = discCache.get(R); if (!d) { d = townDiscs(R); discCache.set(R, d) } return d }
function treeBlock(R: Region, bi: number, bj: number, keepOut?: (x: number, z: number) => boolean) {
  const out: { x: number; y: number; z: number; s: number }[] = []
  const { sizeX, sizeZ } = R.meta
  const x0 = -sizeX / 2 + 6, z0 = -sizeZ / 2 + 6
  // the same 14 m lattice the corridor used, clipped to this block
  const gxa = x0 + Math.ceil((bi * TREE_BLOCK - x0) / 14) * 14, gza = z0 + Math.ceil((bj * TREE_BLOCK - z0) / 14) * 14
  for (let gz = gza; gz < (bj + 1) * TREE_BLOCK && gz < sizeZ / 2 - 6; gz += 14) for (let gx = gxa; gx < (bi + 1) * TREE_BLOCK && gx < sizeX / 2 - 6; gx += 14) {
    const i = Math.round(gx), j = Math.round(gz)
    const wood = hash(Math.floor(gx / 90), Math.floor(gz / 90))
    if (hash(i, j) > (wood > 0.55 ? 0.6 : 0.08)) continue
    const x = gx + (hash(j, i) - 0.5) * 12, z = gz + (hash(i + 3, j) - 0.5) * 12, y = R.heightAt(x, z)
    if (!Number.isFinite(y) || y < 2 || y > 230) continue
    if (Math.abs(R.heightAt(x + 4, z) - R.heightAt(x - 4, z)) > 5) continue
    if ((nearestRoad(R, x, z).d < 9 && !((R.tunnelAt(x, z)?.cover ?? 0) > TUNNEL_H + 4)) || nearPad(R, x, z, 5)) continue
    if (townDiscsOf(R).some(t => Math.hypot(t.x - x, t.z - z) < t.r)) continue
    if (inShipyardPlot(R, x, z, 6)) continue   // M49 s4: no tree through a shipyard's terrace (or its landing)
    if (keepOut?.(x, z)) continue   // M84 11-30: none on a published zone's ground + margin (zone-parts.ts zoneKeepOut)
    out.push({ x, y, z, s: 0.8 + hash(i, j + 9) * 0.7 })
  }
  return out
}
function Trees({ R, focus, keepOut }: { R: Region; focus: React.MutableRefObject<THREE.Vector3>; keepOut?: (x: number, z: number) => boolean }) {
  const trunk = useRef<THREE.InstancedMesh>(null), crown = useRef<THREE.InstancedMesh>(null)
  const cache = useRef(new Map<string, ReturnType<typeof treeBlock>>())
  const shown = useRef('')
  // M84 11-30: a new set of published zones re-scatters every block (the same seeded trees, minus those on a zone's ground)
  const ko = useRef(keepOut)
  useEffect(() => { LIVE_TREES = cache.current; return () => { if (LIVE_TREES === cache.current) LIVE_TREES = null } }, [])
  useEffect(() => { ko.current = keepOut; cache.current.clear(); shown.current = ''; t.current = 0 }, [keepOut])
  // read-only probe (m84-anchor-check): the trees the scene holds in the square of half-side r round (x, z); `full` = every block
  // that square touches has been scattered, so an empty list means none stands there (not "not generated yet")
  useEffect(() => {
    (window as unknown as { __nyxTrees?: unknown }).__nyxTrees = (x: number, z: number, r: number) => {
      const out: { x: number; z: number }[] = []; let full = true
      for (let bj = Math.floor((z - r) / TREE_BLOCK); bj <= Math.floor((z + r) / TREE_BLOCK); bj++) for (let bi = Math.floor((x - r) / TREE_BLOCK); bi <= Math.floor((x + r) / TREE_BLOCK); bi++) {
        const blk = cache.current.get(`${bi},${bj}`); if (!blk) { full = false; continue }
        for (const tr of blk) if (Math.abs(tr.x - x) <= r && Math.abs(tr.z - z) <= r) out.push({ x: tr.x, z: tr.z })
      }
      return { trees: out, full }
    }
  }, [])
  const t = useRef(0)
  // make the colour attribute exist before the first draw, or the shader compiles without instance colours
  useEffect(() => { crown.current?.setColorAt(0, new THREE.Color('#4a7536')) }, [])
  useFrame((_, dt) => {
    t.current -= dt
    if (t.current > 0 || !trunk.current || !crown.current) return
    t.current = 0.5
    const f = focus.current, bi0 = Math.floor(f.x / TREE_BLOCK), bj0 = Math.floor(f.z / TREE_BLOCK)
    const reach = Math.ceil((FOG_FAR + 150) / TREE_BLOCK)
    const want: { key: string; bi: number; bj: number; d: number }[] = []
    for (let bj = bj0 - reach; bj <= bj0 + reach; bj++) for (let bi = bi0 - reach; bi <= bi0 + reach; bi++) {
      const cx = (bi + 0.5) * TREE_BLOCK, cz = (bj + 0.5) * TREE_BLOCK
      if (Math.abs(cx) > R.meta.sizeX / 2 + TREE_BLOCK || Math.abs(cz) > R.meta.sizeZ / 2 + TREE_BLOCK) continue
      const d = Math.hypot(cx - f.x, cz - f.z)
      if (d < FOG_FAR + 150) want.push({ key: `${bi},${bj}`, bi, bj, d })
    }
    want.sort((a, b) => a.d - b.d)
    const sig = want.map(w => w.key).join('|')
    if (sig === shown.current) return
    // generate at most a few new blocks per pass so a fresh load never hitches a whole frame
    let made = 0
    for (const w of want) if (!cache.current.has(w.key)) { if (made++ >= 6) break; cache.current.set(w.key, treeBlock(R, w.bi, w.bj, ko.current)) }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color()
    let n = 0, complete = true
    for (const w of want) {
      const blk = cache.current.get(w.key)
      if (!blk) { complete = false; continue }
      for (const tr of blk) {
        if (n >= TREE_MAX) break
        p.set(tr.x, tr.y + 1.4 * tr.s, tr.z); sc.set(tr.s, 2.8 * tr.s, tr.s); trunk.current.setMatrixAt(n, m.compose(p, q, sc))
        p.set(tr.x, tr.y + 5.2 * tr.s, tr.z); sc.set(tr.s * 1.1, 6.5 * tr.s, tr.s * 1.1); crown.current.setMatrixAt(n, m.compose(p, q, sc))
        const hk = Math.round(tr.x * 7 + tr.z * 13)
        crown.current.setColorAt(n, col.set('#4a7536').offsetHSL((hash(hk, 4) - 0.5) * 0.05, 0, (hash(hk, 5) - 0.5) * 0.12))
        n++
      }
    }
    trunk.current.count = crown.current.count = n
    for (const r of [trunk, crown]) { r.current!.instanceMatrix.needsUpdate = true; if (r.current!.instanceColor) r.current!.instanceColor.needsUpdate = true }
    if (complete) shown.current = sig
    else t.current = 0.05          // more blocks to make: come back next frame
    // forget blocks far behind
    if (cache.current.size > 400) for (const k of cache.current.keys()) {
      const [bi, bj] = k.split(',').map(Number)
      if (Math.hypot((bi + 0.5) * TREE_BLOCK - f.x, (bj + 0.5) * TREE_BLOCK - f.z) > FOG_FAR * 2.5) cache.current.delete(k)
    }
  })
  return (
    <>
      <instancedMesh frustumCulled={false} ref={trunk} args={[undefined, undefined, TREE_MAX]} count={0}><cylinderGeometry args={[0.2, 0.3, 1, 5]} /><meshLambertMaterial color="#5e4630" flatShading /></instancedMesh>
      <instancedMesh frustumCulled={false} ref={crown} args={[undefined, undefined, TREE_MAX]} count={0}><coneGeometry args={[1.9, 1, 6]} /><meshLambertMaterial flatShading /></instancedMesh>
    </>
  )
}

function Water({ R }: { R: Region }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.15}>
      <planeGeometry args={[R.meta.sizeX + 4000, R.meta.sizeZ + 4000]} />
      <meshLambertMaterial color="#3f8aa3" transparent opacity={0.86} />
    </mesh>
  )
}

function FogRig() {
  const { scene } = useThree()
  useEffect(() => { scene.fog = new THREE.Fog('#a9c6d6', FOG_NEAR, FOG_FAR); return () => { scene.fog = null } }, [scene])
  return null
}

export interface RideHud { x: number; z: number; yaw: number; mph: number; frac: number; drift: boolean; air: number; gearR: boolean; place: string | null; road: string | null; sign: string | null
  /** On foot (the courser parked); prompt = the F verb on offer right now, if any. */
  foot?: boolean; prompt?: string | null
  /** M326 RUSH (?rush=1): the meter 0..1, the burst's punch 0..1, and no road under the car */
  rush?: number; rushOn?: number; off?: boolean
  /** M402 s2: where the PLAYER stands (the walker on foot, else the car) and the view's heading: quest lines point from here */
  fx?: number; fz?: number; fyaw?: number }
// on foot: the walker's own feel numbers (open/hillside/page.tsx), and the get-in/get-out glide
/** Where the Hallway lets you out when the asked-for door is not yours yet: the 08-12 public landing (gates.md). */
const LANDING = 'rune-hold'
/** BETA M402 s1: what Veyra says on the spine right now (null = not on the spine's act 1-2 desk beats: her old talk / panel) */
type SpineEnd = 'intro' | 'again' | 'advance' | 'close' | 'gale' | 'quest'
function spineTalk(): { lines: readonly StationLine[]; i: number; end: SpineEnd } | null {
  const s = spineNow0()
  if (!s) return null
  if (s.act === 1) {
    // M432: the opening (station-open.ts) says the course on the course; at the counter before it ended, her exit lines say it
    if (!s.intro) return { lines: [{ line: OPEN_EXIT_1 }, { line: OPEN_EXIT_2 }, { line: OPEN_EXIT_3 }], i: 0, end: 'intro' }
    if (s.verdict === 'slow') return { lines: T3_SLOW(fmtTime(s.last ?? 0)), i: 0, end: 'again' }
    if (s.verdict === 'pass') return { lines: [...T2_DONE(fmtTime(s.last ?? 0)), KEYS_HAND, ...T4_MARKER], i: 0, end: 'advance' }   // M522: Veyra hands the Courser keys (lark 12-09c)
    return { lines: [{ line: T1_BARK }], i: 0, end: 'close' }
  }
  if (s.act === 2) return { lines: [{ line: T4_BARK }], i: 0, end: 'close' }
  // M402 s3: act 3 = T9 + T10 once the Courser is home (before that the quest line says what is owed); act 4 = T10's bark
  if (s.act === 3) return s.drove ? { lines: [...T9_RETURN, ...T10_GATE], i: 0, end: 'gale' } : { lines: [], i: 0, end: 'quest' }
  if (s.act === 4) return { lines: [{ line: T10_BARK }], i: 0, end: 'close' }
  return null
}
/** the yard's E verbs as the desktop prompt reads them (place: a tap sets it, holding E turns it; the touch row has its own turn pill) */
const YARD_PROMPT: Record<NonNullable<DeedYardState['action']>, string> = { 'take out': 'E · Take out', board: 'E · Board', place: 'E · Place · hold E to turn', 'pick up': 'E · Pick up', look: 'E · Change the look' }
const hudDir = new THREE.Vector3()   // M402 s2: the view's heading for the HUD (scratch)
const FOOT_FOV = 75, FOOT_FOV_KICK = 8, SENS = 0.0022, SEAT_GLIDE = 0.38

interface DriverCtl { /** M432: stand the walker (on foot) */ footTp?: (x: number, z: number, yaw: number) => void; /** M432: the load has seated her (spineSeatAtLoad done) */ seated?: () => boolean; /** M80: another E target holds the key right now (a ferry while driving, the yard / a deed on foot): E leaves the car alone */ eTaken?: () => boolean; tp?: (x: number, z: number, yaw: number) => void; car?: () => { x: number; y: number; z: number; yaw: number; speed: number; foot: boolean } }
function Driver({ R, cave, onHud, focus, tuneRef, ctl, track, castFx, talkFocus, zoneBoxes, landing, fp }: { /** BETA M420: the first-person hands + held gun (null = none: off the spine) */ fp?: FpRig | null; /** M336 s2: the published Travelers Station piece's landing spot (null = Rune Hold's square, as before) */ landing?: { x: number; z: number; yaw: number } | null; zoneBoxes?: readonly Box[]; talkFocus?: React.MutableRefObject<{ x: number; y: number; z: number } | null>; castFx: { surge: React.MutableRefObject<{ until: number; mult: number }>; impulse: React.MutableRefObject<CastSpec | null>; gateStep: (lc: Parameters<ReturnType<typeof useCasts>['gateStep']>[0], yaw: number, dt: number, groundAt: (x: number, z: number) => number) => void }; track: React.MutableRefObject<Track>; R: Region; cave: Cavern | null; onHud: (h: RideHud) => void; focus: React.MutableRefObject<THREE.Vector3>; tuneRef: React.MutableRefObject<CourserTune>; ctl: React.MutableRefObject<DriverCtl> }) {
  const { camera, gl } = useThree()
  const isOwnerK = useIsOwner(), ownerK = useRef(false); ownerK.current = isOwnerK   // M563 s2: K (ground look) is the owner's
  // M49 s5: the courser's ground = the region's, raised where a shipyard plot stands (its floor + ramps: foot-extras.ts)
  const cg = (x: number, z: number, y?: number) => Math.max(R.groundAt(x, z, y), extraCarGround(x, z))
  // M331: on the NETWORK road just out of Ashfeld's square, facing Millbrook (start-spot.ts; the old route-dot spot was 71 m off it)
  const spawn = useMemo(() => startOnRoad(R) ?? startOnRoute(R), [R])
  const car = useRef<Courser>(createCourser(spawn.x, spawn.z, spawn.yaw, R.groundAt))
  const driven = modelById(useFleet().active)   // the courser's blockout (M14 lots); its feel arrives through tuneRef
  const model = useRef<THREE.Group | null>(null)
  const steerVis = useRef(0)
  const keys = useRef(new Set<string>())
  const scripted = useRef<Partial<CourserInput> | null>(null)
  const acc = useRef(0), hudT = useRef(0), safeT = useRef(0)
  const safe = useRef({ ...spawn })
  // drive-feel.ts (11-30): walls you slide along, a camera that follows in the car's frame, the car drawn between steps. ?drive=old = before
  const dials = useMemo(() => (typeof window === 'undefined' ? DRIVE_DIALS : driveDialsFrom(window.location.search)), [])
  const railScrub = useMemo(() => railScrubFor(dials), [dials])
  useEffect(() => () => tickRadio(false, null, 0), [])   // M332 s2: leaving the continent: the radio off, the area music un-ducked
  const prevPose = useRef<{ car: Courser | null; x: number; y: number; z: number; yaw: number }>({ car: null, x: 0, y: 0, z: 0, yaw: 0 })
  const shown = useRef({ x: 0, y: 0, z: 0, yaw: 0 })
  const camOff = useRef<{ car: Courser | null; v: THREE.Vector3 }>({ car: null, v: new THREE.Vector3() })
  const nfsCam = useRef<{ car: Courser | null; head: number; roll: number }>({ car: null, head: 0, roll: 0 })   // M320 ?drive=nfs
  const rush = useRef(newRush())   // M326 ?rush=1: the Mana Core's charge (drift + air fill it, Shift burns it)
  const camMode = useRef<'chase' | 'hood'>('chase')
  const camPos = useMemo(() => new THREE.Vector3(spawn.x, R.heightAt(spawn.x, spawn.z) + 4, spawn.z + 8), [R, spawn])
  const signs = useMemo(() => roadside(R), [R])
  const look = useMemo(() => new THREE.Vector3(), [])
  const shake = useRef(0)
  // ── ON FOOT (Alex 11-14): F steps out of the courser and back in, the camera GLIDING between the chase pose and the
  // eye in SEAT_GLIDE seconds (never a cut), the courser parked on its handbrake where you left it ──
  const fw = useMemo(() => footWorld(R, cave, zoneBoxes), [R, cave, zoneBoxes])   // M84 s3b: + the published zone builds
  const lanceDash = useRef<Dash | null>(null)   // M441: the running Pressure Lance dash
  const zoneCarBoxes = useMemo(() => (zoneBoxes ?? []).map(aabbToOBox), [zoneBoxes])   // M84: the courser stops at the same zone parts the walker does
  // M334 ?carprops=1: trees, waystones and fingerposts are solid (slide / stop, M318); the roadside posts break away
  const propGrids = useMemo(() => (typeof window !== 'undefined' && carPropsOn(window.location.search) ? { signs: signGrid(signs), posts: postGrid(roadPostSpots(R), R.heightAt) } : null), [R, signs])
  const propRun = useRef(newPropRun())
  /** the prop grids round (x, z) ± r: the signs, the posts, and the tree grid of each streamed block that square touches */
  const gridsAt = (x: number, z: number, r: number): PropGrid[] => {
    if (!propGrids) return []
    const out = [propGrids.signs, propGrids.posts], T = LIVE_TREES
    if (T) for (let bj = Math.floor((z - r) / TREE_BLOCK); bj <= Math.floor((z + r) / TREE_BLOCK); bj++) for (let bi = Math.floor((x - r) / TREE_BLOCK); bi <= Math.floor((x + r) / TREE_BLOCK); bi++) {
      const blk = T.get(`${bi},${bj}`); if (blk) out.push(treeGridOf(blk))
    }
    return out
  }
  const mode = useRef<'drive' | 'foot'>('drive')
  // M402 s8c: a load with no ?at= owes the spine its seat (spineSeatAtLoad, first HUD tick). Read from the URL HERE: the frame loop
  // ticks before the scene's mount effect runs (prod 12-04: courserTick had already noted 'at the wheel' by then)
  const loadSeat = useRef(typeof window !== 'undefined')
  // BETA M422: an ?at= arrival is not seated, but its courser is placed too (none worn = it waits parked, not by the Station)
  const arrived = useRef(typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('at'))
  const loco = useRef<LocoState | null>(null)
  const view = useRef({ yaw: 0, pitch: -0.08 })
  const glide = useRef<{ t: number; pos: THREE.Vector3; quat: THREE.Quaternion } | null>(null)
  const tmpQ = useMemo(() => new THREE.Quaternion(), [])
  const lock = () => lockPointer(gl.domElement)   // M459 s1: raw input when Options asks, plain when the browser refuses
  const shotCam = useRef<[number, number, number, number, number, number] | null>(null)
  const startGlide = () => { glide.current = { t: 0, pos: camera.position.clone(), quat: camera.quaternion.clone() } }
  const seat = () => {
    const c = car.current
    if (ctl.current.eTaken?.()) return   // M80: E is shared; the nearer target (ferry / yard / deed) wins
    if (mode.current === 'drive') {
      if (Math.hypot(c.vx, c.vz) > EXIT_MAX_SPEED || c.airborne) return
      const spot = exitSpot(fw, R, c)
      if (!spot) return
      startGlide()
      loco.current = stepOut(spot, c)
      view.current = { yaw: c.yaw, pitch: -0.08 }
      mode.current = 'foot'
      lock()
    } else {
      const s = loco.current
      if (!s || !canEnter(s, c) || !spineMayDrive()) return   // M402 s3: on the spine the wheel waits for act 3 + Kael's keys
      startGlide()
      // the chase camera picks up from right behind the car, not from wherever it was left
      const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw)
      camPos.set(c.x - fx * 6, c.y + 2.6, c.z - fz * 6)
      mode.current = 'drive'
      loco.current = null
      if (document.pointerLockElement === gl.domElement) document.exitPointerLock()
    }
  }

  ctl.current.tp = (x: number, z: number, yaw: number) => place(x, z, yaw)
  ctl.current.seated = () => !loadSeat.current && !(arrived.current && new URLSearchParams(window.location.search).has('at'))
  /** BETA M402 s8c: a spine keeper's RELOAD (no ?at=) in acts 1-3 stands ON FOOT (the continent's own start put her at the wheel);
   *  act 3 before the drive: on foot by Kael's Courser at his gate, where T8's prompt waits (unless she was already at the wheel) */
  const spineSeatAtLoad = (): boolean => {
    const atCar = () => { const c = car.current; courserAtLoad(R, { x: c.x, z: c.z, yaw: c.yaw }, place) }   // M422: worn keys = it stays by her; none = parked away
    if (arrived.current) {   // M422: an ?at= arrival: wait for the mount to place it at the pitstop (it strips ?at=), then the courser
      if (new URLSearchParams(window.location.search).has('at')) return false
      courserLate(R); atCar(); return true
    }
    courserLate(R)   // M402 s3c: a keeper past act 3 owns her courser before the seat is decided
    const how = spineLoadStart(spineNow0(), courserWheelWas())
    if (how === 'by-courser') { const k = ownCourserSpot(R, spineSpot('veyra')); if (k) place(k.x, k.z, k.yaw) }   // s3b: the keeper's own courser, where she parked it
    if (how === 'as-ever') return true
    const c = car.current, sx = Math.cos(c.yaw) * 2.6, sz = -Math.sin(c.yaw) * 2.6
    const spot = exitSpot(fw, R, c) ?? { x: c.x + sx, y: R.groundAt(c.x + sx, c.z + sz) + 0.05, z: c.z + sz }
    loco.current = stepOut(spot, { vx: 0, vz: 0 }); view.current = { yaw: c.yaw, pitch: -0.08 }; mode.current = 'foot'
    if (how === 'on-foot') atCar()   // M422: acts 1-2: she stands where she did; the courser is not by her unless the keys are worn
    return true
  }
  ctl.current.car = () => { const c = car.current; return { x: c.x, y: c.y, z: c.z, yaw: c.yaw, speed: Math.hypot(c.vx, c.vz), foot: mode.current === 'foot' } }
  const place = (x: number, z: number, yaw: number, speed = 0) => {
    // a spot inside a bore is ON ITS FLOOR (a teleport or an R-respawn there put the car on the summit above it)
    const bore = R.tunnelAt(x, z), hint = bore && bore.cover > 2 ? bore.y : undefined
    const gnd = (gx: number, gz: number) => cg(gx, gz, hint)
    const c = createCourser(x, z, yaw, gnd); c.vx = -Math.sin(yaw) * speed; c.vz = -Math.cos(yaw) * speed
    car.current = c; camPos.set(x + Math.sin(yaw) * 8, gnd(x, z) + 3, z + Math.cos(yaw) * 8)
  }

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (getBirth() === null) return   // the birth ritual has the keys (its arrows must not roll the courser)
      keys.current.add(e.code)
      if (e.code === 'KeyE' && !e.repeat) seat()   // M80: E gets in / out (F holds the mana skin now)
      if (e.code === 'KeyK' && !e.repeat && ownerK.current) cycleLook()   // the ground look (dev, desktop): tiles + toon / toon / flat; M563 s2: owner only
      // R at the WHEEL is back to the road (recovery); on foot R is the stance (the page's handler, shared/stance.ts)
      if (e.code === 'KeyR' && mode.current === 'drive') place(safe.current.x, safe.current.z, safe.current.yaw)
      if (e.code === 'KeyC' && mode.current === 'drive') camMode.current = camMode.current === 'chase' ? 'hood' : 'chase'
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.code)
    const blur = () => keys.current.clear()
    const move = (e: MouseEvent) => {
      if (mode.current !== 'foot' || document.pointerLockElement !== gl.domElement) return
      const st = getSettings()
      // Options sensitivity (M459 s1: H/V split + ADS multiplier, shared/mouse-look.ts); ADS slows the look with the zoom (gun-range.tsx)
      const [dy, dp] = mouseLook(e.movementX, e.movementY, SENS, rangeLookScale(st.fov), st)
      view.current.yaw -= dy
      view.current.pitch = Math.max(-1.5, Math.min(1.5, view.current.pitch - dp))
    }
    const click = () => { markClickPlayed(); if (mode.current === 'foot' && document.pointerLockElement !== gl.domElement) lock() }   // M515: the first click retires 'Click to play'
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    const offIdle = installIdleInput()
    window.addEventListener('mousemove', move); gl.domElement.addEventListener('click', click)
    ;(window as unknown as { __drive: unknown }).__drive = {
      ground: (x: number, z: number) => R.heightAt(x, z),   // M83 s3: the terrain (with the builder's published layer), for builder-nyx-check
      tune: () => tuneRef.current,   // the live drive feel (M14 lots: a bought model changes it)
      // M334 (?carprops=1): the run's counters, and the props round a spot (kind, size, a post's down state) for drive-check
      props: () => ({ on: !!propGrids, ...propRun.current, down: ROAD_POST_FALL.count }),
      propsNear: (x: number, z: number, r: number) => {
        const t = performance.now() / 1000
        return gridsAt(x, z, r).flatMap(g => g.near(x, z, r)).filter(p => Math.hypot(p.x - x, p.z - z) <= r)
          .map(p => ({ x: p.x, z: p.z, y: p.y, r: p.r, kind: p.kind, id: p.id, down: p.kind === 'post' && ROAD_POST_FALL.isDown(p.id, t) }))
      },
      dials: () => dials, shown: () => ({ ...shown.current }),   // drive-feel.ts: this load's dials; the car as DRAWN this frame
      rush: () => ({ ...rush.current }), rushFill: (m: number) => { rush.current.meter = Math.max(0, Math.min(1, m)) },   // M326 (drive-check)
      camAt: () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z }),
      camDir: () => { const v = camera.getWorldDirection(new THREE.Vector3()); return { x: v.x, y: v.y, z: v.z } },   // M535 s4 (m523 --body: the talk camera points at Hollis)
      toScreen: (x: number, y: number, z: number) => { const v = new THREE.Vector3(x, y, z).project(camera), r = gl.domElement.getBoundingClientRect()   // M535 s6: a world point in CSS px (m523 --body: the talk UI off his sign)
        return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, front: v.z < 1 } },
      state: () => ({ ...car.current, ...bodySpeeds(car.current), slip: slipAngle(car.current), road: nearestRoad(R, car.current.x, car.current.z).d }),
      tp: (x: number, z: number, yaw = 0, speed = 0) => place(x, z, yaw, speed),
      place: (id: string, speed = 0) => {
        const p = R.meta.places.find(q => q.id === id); if (!p) return
        const r = R.meta.roads.find(q => q.from === id || q.to === id)
        if (!r) return place(p.x, p.z, 0, speed)
        const pts = r.from === id ? r.pts : [...r.pts].reverse()
        const [ax, az] = pts[1], [bx, bz] = pts[3]
        place(ax, az, Math.atan2(-(bx - ax), -(bz - az)), speed)
      },
      input: (i: Partial<CourserInput> | null) => { scripted.current = i },
      cam: (m: 'chase' | 'hood') => { camMode.current = m },
      seat: () => seat(),
      foot: () => (loco.current ? { mode: mode.current, ...loco.current } : { mode: mode.current }),
      look: (yaw: number, pitch = -0.08) => { view.current = { yaw, pitch } },
      // scripted shots: stand a walker anywhere (on the Passage market's floor when the spot is in it)
      shot: (q: [number, number, number, number, number, number] | null) => { shotCam.current = q },
      stance: () => continentStance.current, speedMult: () => loco.current?.speedMult ?? null,
      footTp: (x: number, z: number, yaw = 0, pitch = -0.08) => {
        // on raised ground the town plan does not know (foot-extras.ts: the shipyard yard's deck) the walker lands ON it
        const y = cave && cave.inside(x, z) ? cave.y : Math.max(R.groundAt(x, z), extraGround(x, z))
        loco.current = stepOut({ x, y: y + 0.05, z }, { vx: 0, vz: 0 }); view.current = { yaw, pitch }; mode.current = 'foot'
      },
    }
    ctl.current.footTp = (x: number, z: number, yaw: number) => (window as unknown as { __drive: { footTp: (a: number, b: number, c: number) => void } }).__drive.footTp(x, z, yaw)
    // ?at= : arriving through the Hallway (gates.md › THE HALLWAY, 11-14). You come out of a PITSTOP door: any city
    // you have visited, or Rune Hold's square (the 08-12 landing, always open). An id that is not an unlocked
    // pitstop lands at Rune Hold: a door onto an unbound place stays refused. The courser waits parked at the edge of
    // town; you stand in the square on foot, facing it.
    const at = new URLSearchParams(window.location.search).get('at')
    if (at !== null) {
      const dest = pitstopsUnlocked(R.meta.places).find(q => q.id === at)?.id ?? LANDING
      const p = R.meta.places.find(q => q.id === dest)
      if (p) {
        const r = R.meta.roads.find(q => q.from === dest || q.to === dest)
        const pts = r ? (r.from === dest ? r.pts : [...r.pts].reverse()) : null
        const [cx, cz] = pts ? pts[1] : [p.x + 8, p.z]
        const [nx, nz] = pts ? pts[3] : [p.x + 20, p.z]
        place(cx, cz, Math.atan2(-(nx - cx), -(nz - cz)))
        safe.current = { x: cx, z: cz, yaw: Math.atan2(-(nx - cx), -(nz - cz)) }
        // M336 s2: Rune Hold's landing with a published Travelers Station piece: in front of it, facing it (the courser stays on the road)
        const st = dest === LANDING ? landing : null
        const fx = st ? st.x : p.x, fz = st ? st.z : p.z
        const y = cave && cave.inside(fx, fz) ? cave.y : R.groundAt(fx, fz)
        loco.current = stepOut({ x: fx, y: y + 0.05, z: fz }, { vx: 0, vz: 0 })
        view.current = { yaw: st ? st.yaw : Math.atan2(-(cx - p.x), -(cz - p.z)), pitch: -0.08 }; mode.current = 'foot'
      }
      const u = new URL(window.location.href); u.searchParams.delete('at'); window.history.replaceState(null, '', u)
    }
    // M49 s5: a courser parked in a shipyard's garage waits in its bay (the plot mounts later: stand it on the floor now)
    const pk = parkedCourserSpot(R, getFleet().active)
    if (pk) { place(pk.x, pk.z, pk.yaw); car.current.y = pk.y }
    // BETA M402 s8c: a spine keeper's RELOAD (no ?at=) in acts 1-3 stands ON FOOT (the continent's own start put her at the wheel);
    // act 3 before the drive: on foot by Kael's Courser at his gate, where T8's prompt waits (unless she was already at the wheel)
    // (decided on the first HUD tick, spineSeatAtLoad: at this mount the spine store does not read the save yet, prod 12-04)
    // (M422: loadSeat is set at the ref for every load; an ?at= arrival places its courser there too, `arrived`)
    return () => {
      offIdle()
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur)
      window.removeEventListener('mousemove', move); gl.domElement.removeEventListener('click', click)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [R])

  useEffect(() => { (camera as THREE.PerspectiveCamera).far = 2500; camera.updateProjectionMatrix() }, [camera])
  const { renderScale } = useSettings()
  useEffect(() => { gl.setPixelRatio(pixelRatioCap()) }, [gl, renderScale])   // Options › Video › sharpness

  useFrame((_, frameDt) => {
    const k = keys.current, sc = scripted.current, onFoot = mode.current === 'foot'
    // on foot the keys are the walker's: the parked courser gets no throttle and its handbrake on
    // a phone's left stick (shared/touch.ts) adds in: up = throttle, down = brake/reverse, sideways = steer, analog.
    // M386: a PAD's left stick only steers; its triggers are the pedals (RT gas, LT brake then reverse, both analog)
    const clamp1 = (v: number) => Math.max(-1, Math.min(1, v))
    const hands = courserControls({ keys: k, move: touch.move, held: touch.held, pedals: touch.pedal })
    const throttle = onFoot ? 0 : sc?.throttle ?? hands.throttle
    const steer = onFoot ? 0 : sc?.steer ?? hands.steer
    const handbrake = onFoot ? true : sc?.handbrake ?? hands.handbrake

    acc.current = Math.min(acc.current + frameDt, 0.1)
    let c = car.current
    // the surface, read off the map: paved Citadel stone grips best, the frontier's packed dirt less, grass least
    const under = nearestRoad(R, c.x, c.z, c.y)
    const surface = under.road && under.d < under.road.width / 2 + 1 ? SURFACE[under.road.kind] : SURFACE.off
    // M326 RUSH (?rush=1, drive-feel dials): Shift releases the charge; off road drags the top speed down
    const offRoad = !(under.road && under.d < under.road.width / 2 + 1)
    const rushKey = !onFoot && !!(sc?.rush ?? (k.has('ShiftLeft') || k.has('ShiftRight')))
    while (acc.current >= STEP) {
      acc.current -= STEP
      // the ground the car is ON: told its own height, so under a hill it drives the bore's floor, not the summit
      const cc = c
      prevPose.current = { car: c, x: c.x, y: c.y, z: c.z, yaw: c.yaw }
      const slip = slipAngle(c)
      tickRush(rush.current, { key: rushKey, dt: STEP, drift: c.drift || (slip > 0.26 && !c.airborne), slip, speed: Math.hypot(c.vx, c.vz), airborne: c.airborne, airT: c.airT }, dials)
      tickCourser(c, { throttle, steer, handbrake, dt: STEP, surface, ...rushDrive(rush.current, offRoad, dials) }, (x, z) => cg(x, z, cc.y), tuneRef.current)
      const wx0 = c.x, wz0 = c.z
      tunnelWall(R, c, railScrub) || bridgeRail(R, c, railScrub) || roadRail(R, c, railScrub)
      carPush(c)   // M49 s5: a shipyard's fence, retaining walls and garage walls
      if (zoneCarBoxes.length) carPush(c, zoneCarBoxes)   // M84: + the published zone builds (carPush's height rule: a floor slab under the wheels does not stop it)
      if (propGrids) carHitProps(c, gridsAt(c.x, c.z, 4), ROAD_POST_FALL, propRun.current, performance.now() / 1000, STEP)   // M334: trees, signs (solid), posts (break away)
      wallSlide(c, wx0, wz0, STEP, dials)   // a slanted hit turns the nose along the wall and keeps the speed; head on is still a stop
      const lx = R.meta.sizeX / 2 - 3, lz = R.meta.sizeZ / 2 - 3
      if (Math.abs(c.x) > lx) { c.x = Math.sign(c.x) * lx; c.vx *= -0.3 }
      if (Math.abs(c.z) > lz) { c.z = Math.sign(c.z) * lz; c.vz *= -0.3 }
    }
    // into the water: no boats yet, so back to the last place you were safely on a road
    if (c.y < -0.6 && !onFoot) { place(safe.current.x, safe.current.z, safe.current.yaw); c = car.current }
    // the DRAWN car: between its last two physics steps (a 1/120 s step clock under an uneven frame clock drew 0, 1 or 2 steps a frame: a stutter)
    const pp = prevPose.current
    const sh = dials.interp && pp.car === c ? lerpPose(pp, c, Math.min(1, acc.current / STEP)) : { x: c.x, y: c.y, z: c.z, yaw: c.yaw }
    shown.current = sh
    // the walker: same tick as /shimmer/open, on the region's ground at the walker's own height
    const lc = loco.current
    // M91: ~25 s of nothing on foot and the view drifts about, the follower naps; any input hands it back exactly. Never while driving, in a menu (mouse free) or talking.
    if (onFoot && lc) noteKeeperAt(lc.px, lc.pz)   // M132: a keeper who moves (by any means) is not idle (as ather/walker.tsx)
    tickIdleCam(frameDt, view.current, !(onFoot && lc) || !!talkFocus?.current || (!isTouchOnly() && document.pointerLockElement !== gl.domElement))
    if (onFoot && lc) {
      if (touch.look.dx || touch.look.dy) {
        const st = getSettings(), ts = TOUCH_LOOK_SENS * st.touchSens * rangeLookScale(st.fov)
        view.current.yaw -= touch.look.dx * ts
        view.current.pitch = Math.max(-1.5, Math.min(1.5, view.current.pitch - touch.look.dy * ts * (st.invertY ? -1 : 1)))
      }
      const fc = talkFocus?.current
      if (fc) {   // a talk (M13): turn to the counter the way the Ather's walker turns to Greg (ather/walker.tsx), shortest way round
        const dx = fc.x - lc.px, dz = fc.z - lc.pz, dy = fc.y - (lc.py + 1.6)
        const ty = Math.atan2(-dx, -dz), tp = Math.max(-0.6, Math.min(0.6, Math.atan2(dy, Math.hypot(dx, dz))))
        const a = Math.min(1, frameDt * 6), dYaw = Math.atan2(Math.sin(ty - view.current.yaw), Math.cos(ty - view.current.yaw))
        view.current.yaw += dYaw * a; view.current.pitch += (tp - view.current.pitch) * a
      }
      const { yaw } = view.current
      const fwx = -Math.sin(yaw), fwz = -Math.cos(yaw), rtx = Math.cos(yaw), rtz = -Math.sin(yaw)
      const still = fc ? 0 : 1   // the keeper stands still while talking (W/S and the arrows pick answers)
      const f = still * clamp1((k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + touch.move.y)
      const r = still * clamp1((k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + touch.move.x)
      let mx = fwx * f + rtx * r, mz = fwz * f + rtz * r
      const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml }
      lc.speedMult = heldGunWalk(continentStance.current, rangeAds(), rangeGun()) * frameStats(getLook()).speed   // M369 (A): hands free = STOWED_SPEED; a gun (a shop range's rack gun first) x its hipMove, in the sights x its adsMove (play3d); M29 frame
        * heldGunMove(continentStance.current)   // M93 s5: the drawn gun's sigil mobility
        * (performance.now() < castFx.surge.current.until ? castFx.surge.current.mult : 1)   // a surge cast (Static Burst)
      if (castFx.impulse.current) {   // an impulse cast (Quickform): up, keeping the run (same as the Ather's walker)
        const sp = castFx.impulse.current; castFx.impulse.current = null
        if (sp.motion === 'dash') lanceDash.current = startDash(view.current.yaw, sp.dashDist, sp.dashSpeed)   // M441: Pressure Lance
        else {
          lc.vy = Math.max(lc.vy, sp.impulseUp || 8); lc.airborne = true
          if (!sp.keepMomentum) { lc.hvx = 0; lc.hvz = 0 }
        }
      }
      if (lanceDash.current) {   // M441: the dash moves the body itself (shared/lance-dash.ts); the first wall stops it short
        const d = lanceDash.current, on = dashStep(d, lc, Math.min(frameDt, 0.05), fw.world)
        if (on) { lc.hvx = 0; lc.hvz = 0 } else { lanceDash.current = null; const v = d.blocked ? 0 : DASH_EXIT_SPEED; lc.hvx = d.dirX * v; lc.hvz = d.dirZ * v }
      }
      castFx.gateStep(lc, view.current.yaw, Math.min(frameDt, 0.05), R.groundAt)   // a standing Gate (M15c): bills, and carries the keeper through an end
      tickFoot(fw, R, lc, { mvX: mx, mvZ: mz, fwdX: fwx, fwdZ: fwz, rightX: rtx, rightZ: rtz,
        jumpKey: k.has('Space') || touch.held.has('Space'), crouchKey: k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyC') || touch.held.has('ShiftLeft'), dt: Math.min(frameDt, 0.05) })
      // fell off the world (or into it): back beside the courser
      if (lc.py < -40) { const sp = exitSpot(fw, R, c); if (sp) loco.current = stepOut(sp, { vx: 0, vz: 0 }) }
    }
    touch.look.dx = 0; touch.look.dy = 0          // consumed (on foot) or dropped (driving: the chase camera steers itself)
    safeT.current -= frameDt
    if (safeT.current <= 0) {
      safeT.current = 0.5
      if (!c.airborne && nearestRoad(R, c.x, c.z).d < 3 && Math.hypot(c.vx, c.vz) > 2) safe.current = { x: c.x, z: c.z, yaw: c.yaw }
    }
    if (onFoot && loco.current) focus.current.set(loco.current.px, loco.current.py, loco.current.pz)
    else focus.current.set(c.x, c.y, c.z)

    const g = model.current
    const { fwd, lat } = bodySpeeds(c)
    // M321: the courser's voice, eased toward the car each frame (silent on foot; gated: sounds.json yay or ?carsound=1)
    { const tA = R.tunnelAt(c.x, c.z)
      // M425: what the wheels are on (the grip's own road reading; off road the ground layer: sand / rock / grass), for the switch sound
      const gy = R.groundAt(c.x, c.z), sl = offRoad ? Math.hypot(R.groundAt(c.x + 2, c.z) - R.groundAt(c.x - 2, c.z), R.groundAt(c.x, c.z + 2) - R.groundAt(c.x, c.z - 2)) / 4 : 0
      const surf = tA && c.y < tA.y + TUNNEL_H ? 'paved' as const : courserSurface(offRoad ? null : under.road!.kind, gy, sl)
      tickCourserAudio({ driving: !onFoot, speed: fwd, top: tuneRef.current.top, throttle, slip: slipAngle(c), vx: c.vx, vz: c.vz, airborne: c.airborne, inTunnel: !!tA && c.y < tA.y + TUNNEL_H, dt: frameDt, surface: surf }) }
    // M332: the courser radio (?radio=1): tuned stations, the host, static on the frontier; silent on foot
    tickRadio(!onFoot, under.road && under.d < 150 ? under.road.kind : null, frameDt)
    if (g) {
      const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw)
      let pitch = 0, roll = 0
      if (!c.airborne) {
        const g = (x: number, z: number) => cg(x, z, c.y)     // the surface the car is ON (a deck, not the river; a shipyard's floor)
        pitch = Math.atan2(g(c.x + fx * 1.3, c.z + fz * 1.3) - g(c.x - fx * 1.3, c.z - fz * 1.3), 2.6)
        roll = Math.atan2(g(c.x + rx * 0.9, c.z + rz * 0.9) - g(c.x - rx * 0.9, c.z - rz * 0.9), 1.8)
      } else pitch = Math.atan2(c.vy, Math.max(4, Math.hypot(c.vx, c.vz))) * 0.6
      const lean = Math.max(-0.07, Math.min(0.07, c.yawRate * fwd * 0.006))
      g.position.set(sh.x, sh.y, sh.z)
      g.rotation.set(pitch, sh.yaw, 0, 'YXZ')
      const body = g.getObjectByName('body')
      if (body) body.rotation.z = -roll + lean
      g.userData.wheelAngle = c.wheelAngle
    }
    steerVis.current = c.steer

    const cam = camera as THREE.PerspectiveCamera
    const fx = -Math.sin(sh.yaw), fz = -Math.cos(sh.yaw)
    shake.current = Math.max(shake.current * Math.exp(-frameDt * 9), Math.min(1, c.landed / 12))
    const sk = shake.current * 0.18
    if (onFoot && loco.current) {
      const s = loco.current, { yaw, pitch } = view.current
      cam.position.set(s.px, eyeY(s), s.pz)
      cam.rotation.set(pitch, yaw, 0, 'YXZ')
    } else if (camMode.current === 'chase') {
      const sp = Math.hypot(c.vx, c.vz)
      const tx = sp > 3 ? c.vx / sp : fx, tz = sp > 3 ? c.vz / sp : fz
      let bx = fx * 0.65 + tx * 0.35, bz = fz * 0.65 + tz * 0.35, bl = Math.hypot(bx, bz) || 1
      const nfs = dials.chase === 'nfs', sfrac = Math.abs(fwd) / tuneRef.current.top
      const shape = nfs ? nfsChaseShape(sfrac, dials) : chaseShape(sfrac)
      if (nfs) {
        // ★ M320 NFS: the camera's heading LAGS the car's (a turn swings the car round in the frame, a drift shows its
        // flank), it rolls into the turn, and the pose pulls in + drops with speed (nfsChaseShape)
        const nc = nfsCam.current, dr = fwd < 0 ? 0 : dials.nfsDrift, dB = fx * (1 - dr) + tx * dr, dBz = fz * (1 - dr) + tz * dr
        const wantH = Math.atan2(dB, dBz)
        if (nc.car !== c) { nc.car = c; nc.head = wantH; nc.roll = 0 }
        nc.head = chaseAngle(nc.head, wantH, frameDt, dials.nfsYawFollow)
        nc.roll += (nfsLeanTarget(c.yawRate, sfrac, dials) - nc.roll) * (1 - Math.exp(-frameDt * 4))
        bx = Math.sin(nc.head); bz = Math.cos(nc.head); bl = 1
      }
      const back = shape.back
      const want = new THREE.Vector3(sh.x - (bx / bl) * back, sh.y + shape.height, sh.z - (bz / bl) * back)
      // ★ TIGHT SPACES LOCK THE CAMERA (Alex 11-14: "the camera glitched into the wall"). In a bore, or its mouth
      // cutting, the free chase is replaced by a rail: on the bore's centre line, a fixed distance behind the car along
      // the bore (not along the car's heading, which swings it into a wall), under the crown, and only a little of the
      // car's lane offset. Nothing the car does can put it inside the stone.
      const tb = R.tunnelAt(c.x, c.z), bored = !!tb && c.y < tb.y + TUNNEL_H
      if (bored) {
        const t = tb!.tunnel, here = boreAt(t, tb!.s), sg = fx * here.ux + fz * here.uz >= 0 ? 1 : -1
        const rail = boreAt(t, tb!.s - sg * 6.5), wall = t.width / 2 + TUNNEL_WALK - 1.4
        const lat = Math.max(-wall, Math.min(wall, tb!.off * 0.5))
        want.set(rail.x + rail.uz * lat, rail.y + 2.9, rail.z - rail.ux * lat)
        camPos.lerp(want, 1 - Math.exp(-frameDt * 14))
        camOff.current.car = c; camOff.current.v.set(camPos.x - sh.x, camPos.y - sh.y, camPos.z - sh.z)   // out of the bore the follow picks up from here
      } else {
        want.y = Math.max(want.y, R.groundAt(want.x, want.z, c.y) + 1.4)
        if (dials.camMode === 'offset') {
          // follow in the CAR's frame: the lag is in the offset, so the camera sits the same distance behind at any speed
          // (the world chase trailed v / 7 further: +7 m at top speed) and the turn still swings it round smoothly
          const co = camOff.current
          if (co.car !== c) { co.car = c; co.v.set(camPos.x - sh.x, camPos.y - sh.y, camPos.z - sh.z) }
          co.v.lerp(new THREE.Vector3(want.x - sh.x, want.y - sh.y, want.z - sh.z), 1 - Math.exp(-frameDt * dials.camFollow))
          camPos.set(sh.x + co.v.x, sh.y + co.v.y, sh.z + co.v.z)
        } else camPos.lerp(want, 1 - Math.exp(-frameDt * dials.camFollow))
        camPos.y = Math.max(camPos.y, R.groundAt(camPos.x, camPos.z, c.y) + 1.0)
      }
      const tNow = performance.now() / 1000
      let [rx2, ry2] = speedRumble(Math.abs(fwd) / tuneRef.current.top, tNow)
      if (dials.rush && offRoad && !c.airborne) {   // M326: off road the ground shakes the camera (smooth, faster than the speed rumble)
        const a = dials.offRumble * Math.min(1, Math.hypot(c.vx, c.vz) / 15)
        rx2 += a * (Math.sin(tNow * 71) + 0.6 * Math.sin(tNow * 113 + 0.4)); ry2 += a * (Math.sin(tNow * 89 + 1.1) + 0.6 * Math.sin(tNow * 131))
      }
      cam.position.set(camPos.x + (Math.random() - 0.5) * sk + rx2, camPos.y + (Math.random() - 0.5) * sk + ry2, camPos.z)
      if (dials.camClip && !bored) {
        // a wall (a zone part, a yard wall) between the car and the camera: draw the camera just in front of it
        const boxes = zoneCarBoxes.length ? [...zoneCarBoxes, ...allCarBoxes()] : allCarBoxes()
        const ct = boxes.length ? camClipT(sh.x, sh.y + 1.0, sh.z, cam.position.x, cam.position.y, cam.position.z, boxes) : 1
        if (ct < 1) { const k = Math.max(0.12, ct - 0.04); cam.position.set(sh.x + (cam.position.x - sh.x) * k, sh.y + 1.0 + (cam.position.y - sh.y - 1.0) * k, sh.z + (cam.position.z - sh.z) * k) }
      }
      look.set(sh.x + fx * dials.camLook, sh.y + 1.0, sh.z + fz * dials.camLook)
      cam.lookAt(look)
      if (nfs && !bored) cam.rotateZ(nfsCam.current.roll)
    } else {
      cam.position.set(sh.x + fx * 0.4, sh.y + 1.25, sh.z + fz * 0.4)
      look.set(sh.x + fx * 20, sh.y + 1.0, sh.z + fz * 20)
      cam.lookAt(look)
    }
    // ★ THE GLIDE: whichever pose the camera just computed is where it is GOING; for SEAT_GLIDE seconds it travels
    // there from where it was when you pressed F (eased both ends). A step out swoops from behind the car down to the
    // eye at the door; a step in rises back to the chase. No cut, no fade.
    const gd = glide.current
    if (gd) {
      gd.t += frameDt
      const u = Math.min(1, gd.t / SEAT_GLIDE), e = u * u * (3 - 2 * u)
      tmpQ.copy(cam.quaternion)
      cam.position.lerpVectors(gd.pos, cam.position, e)
      cam.quaternion.slerpQuaternions(gd.quat, tmpQ, e)
      if (u >= 1) glide.current = null
    }
    // harness only (scripts/town-tour.mts): a fixed establishing camera, set by __drive.shot, cleared by shot(null)
    if (shotCam.current) { const q = shotCam.current; cam.position.set(q[0], q[1], q[2]); cam.lookAt(q[3], q[4], q[5]) }
    const footSpeed = onFoot && loco.current ? Math.hypot(loco.current.hvx, loco.current.hvz) : 0
    const stv = getSettings()   // Options › Video: the walk FOV and the speed kick
    const fov = onFoot ? stv.fov + (stv.speedFov ? FOOT_FOV_KICK : 0) * Math.min(1, Math.max(0, (footSpeed - WALK_SPEED) / (SPEED_CAP - WALK_SPEED)))
      : (dials.chase === 'nfs' ? nfsChaseShape(Math.abs(fwd) / tuneRef.current.top, dials).fov : chaseShape(Math.abs(fwd) / tuneRef.current.top).fov)
        + rushPunch(rush.current, dials) * dials.rushFov   // M326: the burst's FOV punch (0 without ?rush=1)
    // aiming down sights (gun-range.tsx) owns the zoom while it is in: its own ease, applied directly (the 5/s lag
    // below would turn a 0.15 s ADS into half a second of mush)
    const ads = onFoot ? rangeFov(stv.fov) : null
    if (ads !== null) { if (Math.abs(cam.fov - ads) > 0.01) { cam.fov = ads; cam.updateProjectionMatrix() } }
    else if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * (1 - Math.exp(-frameDt * 5)); cam.updateProjectionMatrix() }
    if (fp) stepFpRig(fp, onFoot ? loco.current : null, frameDt)   // BETA M420: posed against THIS frame's camera (placed above)

    // the map's "you": every frame, so the minimap turns with you rather than at the HUD's 8 Hz
    if (onFoot && loco.current) { track.current.x = loco.current.px; track.current.z = loco.current.pz; track.current.yaw = view.current.yaw }
    else { track.current.x = c.x; track.current.z = c.z; track.current.yaw = c.yaw }
    hudT.current -= frameDt
    if (hudT.current <= 0) {
      hudT.current = 0.12
      let near: string | null = null, nd = 260
      // the HUD reads where YOU are: the walker on foot, the courser when driving (v1 kept reading the parked car)
      const me = onFoot && loco.current ? { x: loco.current.px, y: loco.current.py, z: loco.current.pz } : { x: c.x, y: c.y, z: c.z }
      for (const p of R.meta.places) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (p.name && d < nd) { nd = d; near = p.name } }
      const nr = nearestRoad(R, me.x, me.z, me.y)
      // a carving in reach reads out: the waystone's two faces, or the fingerpost's arms
      let sign: string | null = null
      for (const w of signs.waystones) if (Math.hypot(w.x - me.x, w.z - me.z) < 18) sign = 'Waystone · ' + w.faces.map(f => `${f.name} ${f.km} km`).join(' · ')
      for (const f of signs.fingerposts) if (Math.hypot(f.x - me.x, f.z - me.z) < 26) sign = f.arms.map(a => `${a.name} ${a.km} km`).join(' · ')
      // on foot in the Passage market: the room you are standing in reads out (a shelf, the teachers, Lowen's bay)
      if (onFoot && loco.current && cave && Math.abs(loco.current.py - cave.y) < 4) {
        const room = caveRoomAt(cave, loco.current.px, loco.current.pz)
        sign = room ? `${room.label} · ${room.detail}` : sign
      }
      const reach = loco.current && canEnter(loco.current, c)
      const taken = !!ctl.current.eTaken?.()
      if (loadSeat.current && spineNow0()) { if (spineSeatAtLoad()) loadSeat.current = false }   // M402 s8c: once the store has the save; before courserTick notes the wheel
      else courserTick({ R, onFoot, reach: !!reach, car: { x: c.x, z: c.z, speed: Math.hypot(c.vx, c.vz), yaw: c.yaw }, place, foot: onFoot && loco.current ? { x: loco.current.px, z: loco.current.pz, yaw: view.current.yaw } : null })   // M402 s3 (spine only); M422 the walker (keys worn = the courser comes)
      const prompt = taken ? null : onFoot ? (reach && spineMayDrive() ? 'E · Get in' : null) : Math.hypot(c.vx, c.vz) < 1.5 && !c.airborne ? 'E · Get out' : null
      camera.getWorldDirection(hudDir)
      onHud({ fx: focus.current.x, fz: focus.current.z, fyaw: Math.atan2(-hudDir.x, -hudDir.z), foot: onFoot, prompt, x: c.x, z: c.z, yaw: c.yaw, mph: Math.hypot(fwd, lat) * 2.23694, frac: Math.abs(fwd) / tuneRef.current.top, drift: c.drift || (slipAngle(c) > 0.26 && !c.airborne), air: c.airborne ? c.airT : 0, gearR: fwd < -0.5,
        rush: rush.current.meter, rushOn: rushPunch(rush.current, dials), off: offRoad,
        sign, place: near, road: nr.junction && JUNCTION_LABEL[nr.junction.kind] ? `j:${nr.junction.kind}` : nr.d < (nr.road?.width ?? 7) / 2 + 1 ? nr.road!.kind : null })
    }
  })

  return (
    <>
      <DarterModel car={model} steer={steerVis} look={driven.look} />
      <DriftFx car={car} ground={(x, z) => R.groundAt(x, z, car.current.y)} slip={() => slipAngle(car.current)} />
    </>
  )
}

/** M326 the Rush meter under MPH (?rush=1): a thin bar, bright when full, glowing while it burns. HUD word 'Rush'
 *  (Magii #20678; never 'Surge', that is the dial). Also carries the off-road HUD shake keyframes. */
function RushMeter({ meter, on, shakePx }: { meter: number; on: number; shakePx: number }) {
  const full = meter >= 0.999, pct = Math.round(meter * 100)
  return (
    <div data-rush-meter={meter.toFixed(3)} data-rush-on={on.toFixed(2)} style={{ margin: '5px auto 0', width: 120 }}>
      <style>{`@keyframes atherOffRumble { 0% { transform: translate(0, 0) } 50% { transform: translate(${shakePx}px, -${shakePx / 2}px) } 100% { transform: translate(-${shakePx / 2}px, ${shakePx / 2}px) } }`}</style>
      <div style={{ height: 6, borderRadius: 3, background: 'rgba(0,0,0,0.35)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.25)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, borderRadius: 3, background: on > 0 ? '#ffd27a' : full ? '#9fe8ff' : '#6fc3e0',
          boxShadow: on > 0 || full ? `0 0 ${6 + 8 * on}px rgba(160,232,255,0.9)` : 'none', transition: 'width 0.12s linear' }} />
      </div>
      <div style={{ font: '600 10px var(--font-game), system-ui', letterSpacing: '0.25em', opacity: full || on > 0 ? 0.95 : 0.65, marginTop: 3 }}>RUSH</div>
    </div>
  )
}

// grip by surface (1 = paved). Build numbers, Alex tunes them; the tiers themselves are canon (transportation.md).
const SURFACE: Record<RegionRoad['kind'] | 'off', number> = { paved: 1, road: 0.93, pass: 0.88, trail: 0.84, off: 0.75 }

// ── trade v1 in the corridor (ECONOMY.md). Placement is build: Rune Hold's square is the gate-landing, so the
// Ather's goods (and the Spine's ore and gold) are had there; Millbrook on the water has timber and sea Rinn;
// Ashfeld's fields have grain. Contract pay is by ROAD distance through the network (routeBetween); straight
// distance × ROAD_FACTOR is only the fallback when two towns are not connected. ──
const SUPPLY: Supply[] = [
  { place: 'rune-hold', goods: ['crystal', 'sap', 'cord', 'ore', 'gold'] },
  { place: 'millbrook', goods: ['timber', 'searinn'] },
  { place: 'ashfeld', goods: ['grain'] },
]
const TOWNS = ['ashfeld', 'millbrook', 'rune-hold', 'passage']
const ROAD_FACTOR = 1.3
/** the page's stance, read by Driver's frame (stowed = quicker on foot) */
const continentStance: { current: Stance } = { current: STOWED }

// ── BETA M420 (Alex 12-04 spine walk: "the keeper has no hands"): THE ATHER WALKER'S HANDS, ON THE CONTINENT ──
// Reuse, not a rebuild: the same OpenHands (two mitts, the held item floated over the right) and FpGun (a drawn gun in
// both mitts) the Ather page mounts, stepped the way it steps them: from the frame loop AFTER the camera is placed.
// Hidden at the wheel, with a gun drawn (FpGun draws its own mitts) and while a shop rack gun is in hand (gun-range.tsx).
// On the continent nothing is shot yet, so the gun only rides: no aim, no recoil, no reload.
type FpRig = { hands: React.MutableRefObject<OpenHandsApi | null>; gun: React.MutableRefObject<FpGunApi | null> }
function stepFpRig(fp: FpRig, lc: LocoState | null, dt: number) {
  // M432 s7: the spine course's Repeater (Veyra's hand-over through act 1) is drawn like a drawn gun, aimed / kicked by the course
  const ch = courseHand()
  const now = performance.now(), st = continentStance.current, v = fpRigView(st, heldOf(st, getInv()), !!lc, rangeHolds(), ch?.id ?? null)
  const speed = lc ? Math.hypot(lc.hvx, lc.hvz) : 0, airborne = !!lc?.airborne
  fp.hands.current?.step({ now, speed, airborne, hidden: v.hidden, castAt: -Infinity, working: false, holding: v.holding }, dt)
  const gun = v.gunId ? RANGE_GUNS.find(g => g.id === v.gunId) ?? null : null
  const cg = ch && v.gunId === ch.id ? ch : null
  fp.gun.current?.step({ gun, aiming: !!cg?.aiming, speed, firedAt: cg?.firedAt ?? -Infinity, reloading: !!cg?.reloading, now }, dt)
}
const FERRY_FARE = 8
// the Veradyn crossing is a RINNING BOAT (transportation.md: short coastal or island hops), ~2 km against a river's
// width, so it costs more; everything else on the network is a Shellback ferry
const ferryName = (id: string) => (id === 'veradyn-rinning' ? 'rinning boat to the isles' : 'Shellback ferry')
const ferryFare = (id: string) => (id === 'veradyn-rinning' ? 14 : FERRY_FARE)

/** The continent's keys for Options › Controls: the walk set plus the courser's. */
const CONTINENT_KEYS: KeyRow[] = [...WALK_KEYS, ['E (shipyard yard)', 'piece in hand: tap set · hold turn — empty hand: pick up — at the board: next look'], ['R (on foot)', 'tap: draw · swap · reload — hold: stow'], ['R (driving)', 'back to the road'], ['↑ ↓ ← →', 'drive (alongside the bound keys)'], ['Left mouse', 'fire a held gun'], ['Right mouse', 'aim a held gun']]

const JUNCTION_LABEL: Record<string, string> = { square: 'Town square', roundabout: 'Roundabout', cross: 'Crossroads', stop4: 'Four-way', tee: 'Junction', merge: 'Junction' }
const ROAD_LABEL: Record<string, string> = { paved: 'Paved road', road: 'Road', trail: 'Trail', pass: 'Mountain pass',
  ...Object.fromEntries(Object.entries(JUNCTION_LABEL).map(([k, v]) => [`j:${k}`, v])) }

// ★ held until the save owner is known (shared/owner-ready.tsx: the 11-18 'rooms vanished on refresh' fix)
export default function ContinentRide() { return <OwnerReady><ContinentRideGame /></OwnerReady> }
function ContinentRideGame() {
  const [R, setR] = useState<Region | null>(null)
  // M63 s2: the roads the quest trail walks along (built once per region; ferry crossings dropped)
  const questRoads = useMemo(() => (R ? roadGraph(R.meta.network) : null), [R])
  const [err, setErr] = useState<string | null>(null)
  const rideDials = useMemo(() => (typeof window === 'undefined' ? DRIVE_DIALS : driveDialsFrom(window.location.search)), [])   // M320: streaks + blur follow ?drive=nfs
  const [hud, setHud] = useState<RideHud>({ x: 0, z: 0, yaw: 0, mph: 0, frac: 0, drift: false, air: 0, gearR: false, place: null, road: null, sign: null })
  const { build, setBuild } = useCourserBuild()
  const [ledger, setLedger] = useLedger()
  // THE BUSINESSES (business/*): the keeper's places, run on the clock; deed = the lot whose card is open
  const tycoon = useTycoon(ledger, setLedger)
  const [deed, setDeed] = useState<string | null>(null)
  const [deedReach, setDeedReach] = useState<string | null>(null)
  // M84 s3b + M114 s3: the published building zones (nyx-layer.ts, with the region): their parts stand on the region's ground,
  // their boxes stop the walker (the Driver's footWorld), their tags give E points (nyx-zones.tsx)
  const [nyxZones, setNyxZones] = useState<Zone[]>([])
  const [zoneReach, setZoneReach] = useState<string | null>(null)
  const [poiReach, setPoiReach] = useState<string | null>(null)   // M335: the E chip's word at a placed register
  const [mailReach, setMailReach] = useState(false)   // M405: at the mailbox
  const [gateReach, setGateReach] = useState(false)   // M402 s8: in the Rune Hold gate (spine act 4+)
  const closeMailForNote = useCallback(() => setDeed(d => (d === MAIL_DEED ? null : d)), [])   // M402 s2: the note opens over the box
  const nyxParts = useMemo<ZonePart[]>(() => R && nyxZones.length ? zoneParts(nyxZones, (x, z) => R.groundAt(x, z)) : [], [R, nyxZones])
  // M330: the pieces placed on Nyx (World Builder Place mode): on the region's ground, drawn, and the solid ones block the walker
  const [nyxProps, setNyxProps] = useState<Prop[]>([])
  const nyxScenery = useMemo(() => R && nyxProps.length ? sceneryPlaced(nyxProps.filter(p => !isCoursePiece(p)), (x, z) => R.groundAt(x, z)) : [], [R, nyxProps])   // M431 s1: the course's pieces are drawn live by StationCourse
  const nyxBoxes = useMemo(() => [...zonePartBoxes(nyxParts), ...sceneryBoxes(nyxScenery)], [nyxParts, nyxScenery])
  // M336 s2: THE Travelers Station piece (one, inside Rune Hold: world/prop-roles.ts theStation). With one: the Rune Hold landing stands in
  // front of it, Veyra stands at it and E there is the Station's door, Rune Hold's pitstop points at it, the old Station door is not lit.
  const station = useMemo(() => (R ? theStation(nyxScenery, R.meta.places.map(q => ({ id: q.id, x: q.x, z: q.z, r: townRadius(q) }))) : null), [R, nyxScenery])
  const stationD = useMemo(() => (station ? stationDoor(station) : null), [station])
  const stationTalker = useMemo(() => (stationD ? standOf(stationD as unknown as Door) : null), [stationD])
  const hallTalker = useMemo(() => { const c = R ? stationCutOf(R) : null; return c ? hallVeyra(c.frame) : null }, [R])   // M423: Veyra behind her counter
  const hallTalkerRef = useRef(hallTalker); hallTalkerRef.current = hallTalker
  const stationLand = useMemo(() => (station ? stationLanding(station) : null), [station])
  const stationDRef = useRef(stationD); stationDRef.current = stationD
  useEffect(() => { setStationPitstop(station); return () => setStationPitstop(null) }, [station])
  useEffect(() => { const w = window as unknown as { __station?: unknown }; w.__station = { piece: () => station && { id: station.id, x: station.x, z: station.z, q: station.q }, land: () => stationLand, veyra: () => stationTalker && { x: stationTalker.x, z: stationTalker.z } } }, [station, stationLand, stationTalker])
  // BETA M402 s1: THE SPINE (?spine=1). A newborn on it starts here, at act 1; Veyra's course lies just outside Rune Hold
  useEffect(() => { const sp = spineEntry(); settleTipsFor(isTipsNewborn(sp, spineSandboxOn())) }, [])   // M517 s2: HUD tips for NEWBORNS ONLY, decided once here
  const spine = useSpine()
  useSpineGuide('continent')
  const course = useMemo(() => {
    const q = R?.meta.places.find(p => p.id === LANDING)
    // M431 s1 (Alex 12-07): the course pieces he placed in the World Builder build the course; any kind unplaced keeps today's
    const base = R && spine && stationCutOf(R) ? stationCutOf(R)!.course   // M423: on the strip cut along the Station's left
      : R && q && spine ? layCourse(q.x, q.z, townRadius(q), R.meta.roads.map(r => r.pts.map(q => [q[0], q[1]] as [number, number]))) : null
    return base ? coursePieces(base, nyxProps) : null
  }, [R, !!spine, nyxProps])   // eslint-disable-line react-hooks/exhaustive-deps
  const courseGround = useCallback((x: number, z: number) => (R ? R.groundAt(x, z) : 0), [R])
  // BETA M432: THE GAME OPENING. A keeper on act 1 who has not heard Veyra yet spawns on the course beside her (station-open.ts)
  const [opening, setOpening] = useState(false)
  const [openUi, setOpenUi] = useState<OpenUi | null>(null)
  useEffect(() => { if (spine?.act === 1 && !spine.intro && course?.spawn) setOpening(true) }, [spine?.act, spine?.intro, course])
  const endOpening = useCallback(() => { setOpening(false); setOpenUi(null) }, [])
  // M432 s5 F9: the opening is on, or due (act 1, Veyra not heard, a course to wake on): no place toasts, no car prompt over it
  const openingDue = opening || (spine?.act === 1 && !spine.intro && !!course?.spawn)
  const openingDueRef = useRef(false); openingDueRef.current = openingDue
  const openGround = useCallback((x: number, z: number) => { const F = R ? stationCutOf(R)?.frame : null; return F ? Math.max(courseGround(x, z), hallGround(F)(x, z)) : courseGround(x, z) }, [R, courseGround])
  const driverBoxes = useMemo(() => (course && spine?.act === 1 ? [...nyxBoxes, ...courseBoxes(course, courseGround)] : nyxBoxes), [nyxBoxes, course, spine?.act, courseGround])
  useEffect(() => {
    const st = hallTalker ?? stationTalker ?? (R ? (() => { const d = doorByKey(R, 'front:station'); return d ? standOf(d) : null })() : null)
    setSpineSpot('veyra', st ? { zone: 'continent', x: st.x, z: st.z } : null)
    return () => setSpineSpot('veyra', null)
  }, [R, stationTalker, hallTalker])   // M523 F1: the opening's walking figure rides an overlay (setSpineSpotOver), so its unmount no longer clears this
  // M402 s3: act 4's marker, the Rune Hold gate = the square's Ather gate (ruling af389ff): Rune Hold's square (s4: E there = SpineGate)
  const runeGate = useMemo(() => { const q = R?.meta.places.find(p => p.id === LANDING); return q ? { x: q.x, z: q.z } : null }, [R])
  const runeGateFace = useMemo(() => (R && runeGate ? gateFace(runeGate, R.meta.roads) : 0), [R, runeGate])   // M402 gate model: faces the road in
  useEffect(() => {
    setSpineSpot('rune-gate', runeGate ? { zone: 'continent', ...runeGate } : null)
    return () => setSpineSpot('rune-gate', null)
  }, [runeGate])
  useEffect(() => {   // M523 F4 (Magii 41acff3): act 4's first marker, Hollis's manatech door (E there opens his talk = metHollis)
    const d = R ? doorByKey(R, 'front:manatech') : null, h = R && d ? talkerOf(R, d) : null   // M535 s4: behind his counter
    setSpineSpot('hollis', h ? { zone: 'continent', x: h.x, z: h.z } : null)
    return () => setSpineSpot('hollis', null)
  }, [R])
  useEffect(() => {   // act 2's marker: Kael's yard (the plot's centre); the act-2 slice may point it at the mailbox instead
    const y = R ? spineYards(R).find(q => q.key === SPINE_KAEL_YARD) : null
    setSpineSpot('yard', y ? { zone: 'continent', x: y.plot.frame.x, z: y.plot.frame.z } : null)
    return () => setSpineSpot('yard', null)
  }, [R])
  const [nyxPaint, setNyxPaint] = useState<GroundPaint | null>(null)   // M456: the published path paint (no tree on a painted road)
  const nyxKeepOut = useMemo(() => {   // M84 11-30: no tree on a published zone's ground; M456: nor on (or right beside) a painted path
    const zk = zoneKeepOut(zoneClearRects(nyxZones))
    return nyxPaint ? (x: number, z: number) => pathNear(nyxPaint, x, z, FLORA_PATH_MARGIN) || !!zk?.(x, z) : zk
  }, [nyxZones, nyxPaint])
  const openZoneShop = useCallback((id: string) => setDeed(`zone:${id}`), [])
  // M205 s1: a supplier zone with a kind opens its buy panel, titled with the zone's own tag name
  const [supplierName, setSupplierName] = useState('')
  const openZoneSupplier = useCallback((kind: string, doorId: string) => {
    const z = nyxZones.find(q => q.id === doorId); setSupplierName(z?.tag?.name?.trim() || ''); setDeed(`supplier:${kind}`)
  }, [nyxZones])
  // M49: the shipyard plot (continent/shipyard-plot.tsx) tells the phone pill what E does there
  const [yardState, setYardState] = useState<DeedYardState>({ inYard: false, atBoard: false, action: null })
  // M49 s3: ?own=all holds every shipyard (the OWNER's dev flag only; a player buys them, business/shipyards.ts)
  const isOwner = useIsOwner()
  const [ownAllFlag, setOwnAllFlag] = useState(false)
  useEffect(() => { setOwnAllFlag(new URLSearchParams(location.search).get('own') === 'all') }, [])
  // M108: Franky at Kael's yard (owner-only ?ship=gate). shipOn = E at her does something (board / fit / "not ready");
  // shipGate = the destination map opens, which FOLLOWS THE REPAIR RECORD (s2: stage 1 = the housing fitted at the yard,
  // ship-repair-store.ts › getRepairStage1); ?ship=open = the owner's test override (destination-map.ts › shipGateOpen)
  const [shipFlag, setShipFlag] = useState(false), [shipOverride, setShipOverride] = useState(false)
  useEffect(() => { setShipFlag(shipGateFlag(location.search)); setShipOverride(shipGateOverride(location.search)) }, [])
  // M498 s2: ...or ANY keeper whose repair is done (Franky is theirs then); shipOn is set below, once the record is read
  // M108 s1: repair stage 1 (the cell housing at Hollis's manatech shop, shared/ship-repair.ts). M498 s3 (Alex RULED 12-07): the
  // door + Kael's ledger stand for EVERY keeper (was owner + ?ship=gate); inside it, M73's ship-repair flag gates the order.
  const manatechOn = repairChainOn({ flag: shipFlag, owner: isOwner })
  const [mugHallOn] = useState(() => typeof window !== 'undefined' && mugDoorOpens('front:kindled-mug', window.location.search))   // M359
  const hideDoor = useCallback((k: string) => (k === 'front:manatech' && !manatechOn) || (k === STATION_DOOR && !!station), [manatechOn, station])   // M336: one station: the piece
  const repair = useRepair(), chainNow = useChain()
  const shards = countOf(useInv(), RAW_SHARD)   // M108 s3: the first charge's shards (traded from a Digger in the Ather)
  // ★ M108 s3: the map opens once the cells hold their FIRST CHARGE (was: once the housing was fitted)
  const shipOn = shipReach({ flag: shipFlag, owner: isOwner, repaired: repair.charged, onRepair: shipRepair(chainNow) || repair.made })   // M498 s3
  const shipGate = shipGateOpen({ flag: shipFlag, owner: isOwner, repaired: repair.charged, override: shipOverride })
  const shipAct = shipOn ? shipBoard(repair, shipOverride, shards) : null
  /** E at Franky: the map (charged / override), fit the housing, charge the cells, or "not ready" (no map) */
  const onShip = useCallback(() => {
    const r = getRepair(), act = shipBoard(r, shipOverride, countOf(getInv(), RAW_SHARD))
    if (act === 'map') { setDeed('ship:franky'); return }
    if (act === 'fit') { const n = fitHousing(r); if (!n) return
      putRepair(n); const inv = take(getInv(), CELL_HOUSING, 1); if (inv) setInv(inv)
      hudSay(REPAIR_LABEL.fitted, 'info', 6); return }
    if (act === 'charge') { const inv = take(getInv(), RAW_SHARD, FIRST_CHARGE_SHARDS), n = chargeCells(r, FIRST_CHARGE_SHARDS); if (!inv || !n) return
      setInv(inv); putRepair(n); hudSay(REPAIR_LABEL.charged, 'info', 6); return }
    hudSay(act === 'empty' ? REPAIR_LABEL.empty : REPAIR_LABEL.notReady, 'info', 5)
  }, [shipOverride])
  // ?tune=1: ] gives 100k Marks, to try the businesses without grinding contracts (the Ather's ?tune=1 convention).
  // OWNER ONLY (shared/tune-gate.ts): since M368 s3 these Marks land in the real server purse.
  useEffect(() => {
    if (!tuneAllowed(location.search, isOwner)) return
    const k = (e: KeyboardEvent) => { if (e.code === 'BracketRight') { setLedger({ ...ledgerRef.current, marks: ledgerRef.current.marks + 100_000 }); hudSay('tune · +100,000 Marks', 'info') } }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [setLedger, isOwner])
  // the continent's garage is REAL: a part you have not bought does not fit, whatever the test track remembers
  const eff = useMemo(() => ({ ...build, core: Math.min(build.core, ledger.owned.core) as Tier, trim: Math.min(build.trim, ledger.owned.trim) as Tier, rune: Math.min(build.rune, ledger.owned.rune) as Tier }), [build, ledger.owned])
  // the courser driven (M14 lots): a bought model's own feel, with the parts bought at the yard stacked on it
  const fleet = useFleet(), courser = modelById(fleet.active)
  const tune = useMemo(() => tuneFromSpec(buildSpec(courser.spec, eff)), [eff, courser])
  const tuneRef = useRef<CourserTune>(tune)
  tuneRef.current = tune
  // THE CO.'S CONTRACT BOARD is a place you walk into (Alex 11-18: "the player shouldnt be able to reach it through a hot key but
  // by visiting the citadels trade co"). Magii 49d8a0f (AFK, world/gates.md › The Co.'s Citadel office): the door reads the house's
  // own name, an Alkin clerk keeps the counter; Lingston stays the HQ (not on the map yet). The office's door is `front:trade-co`;
  // the board is open exactly while that door is.
  const board = deed === 'front:trade-co' ? 'office' : null
  const [boardMsg, setBoardMsg] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  // toasts speak on the template's message line (game-hud.tsx), under the hotbar
  const flash = (t: string) => hudSay(t, 'info')
  // the town you are stopped at (within 45 m), if any
  const atTown = useMemo(() => {
    if (!R || hud.mph > 4 || hud.foot) return null
    let best: { id: string; d: number } | null = null
    for (const t of TOWNS) { const p = R.meta.places.find(q => q.id === t); if (!p) continue; const d = Math.hypot(p.x - hud.x, p.z - hud.z); if (d < 45 && (!best || d < best.d)) best = { id: t, d } }
    return best?.id ?? null
  }, [R, hud.x, hud.z, hud.mph])
  const placeName = (id: string) => R?.meta.places.find(p => p.id === id)?.name ?? id
  const kmBetween = useMemo(() => {
    const cache = new Map<string, number>()
    return (a: string, b: string) => {
      const key = a < b ? `${a}|${b}` : `${b}|${a}`
      if (!cache.has(key)) {
        const pa = R?.meta.places.find(p => p.id === a), pb = R?.meta.places.find(p => p.id === b)
        const road = R ? routeBetween(R, a, b) : null
        cache.set(key, road ? road.length / 1000 : pa && pb ? Math.hypot(pa.x - pb.x, pa.z - pb.z) * ROAD_FACTOR / 1000 : Infinity)
      }
      return cache.get(key)!
    }
  }, [R])
  // the Citadel office posts EVERY supply town's work (Jin's call, Magii (3)): each town's three; a row names its pickup town
  const contracts: Contract[] = useMemo(() => (board ? SUPPLY.flatMap(s => postBoard(s.place, SUPPLY, TOWNS.filter(t => R?.meta.places.some(p => p.id === t)), kmBetween, ledger.deeds + 1, courser.crates))
    .filter((c, k, all) => all.findIndex(d => d.from === c.from && d.to === c.to && d.good === c.good && d.qty === c.qty) === k) : []), [board, R, kmBetween, ledger.deeds, courser.crates])   // the filter: one roll can repeat itself
  // arriving: stopped at the contract's pickup loads it, at its drop pays it
  useEffect(() => {
    if (!atTown || !ledger.active) return
    const r = arrive(ledger, atTown, performance.now() / 1000)
    if (!r.event) return
    setLedger(r.ledger)
    if (r.event.kind === 'loaded') flash(`Loaded ${ledger.active.qty} ${GOODS[ledger.active.good].name}`)
    else flash(`${paidLine(ledger.deeds + 1)} +${r.event.marks} Marks · +${r.event.deeds} deed${r.event.spoiled > 0.05 ? ` (${Math.round(r.event.spoiled * 100)}% spoiled)` : ''}`)
  }, [atTown, ledger, setLedger])
  // THE FIRST ERRAND (business/errand.ts): the same journal line as the Ather, with the continent doors as its waymarks
  const errBirth = useBirth(), errLoadout = useLoadout(), errInv = useInv()
  const fsOn = useFirstSteps()   // M146: no errand before First Steps is done
  const errStage = fsOn ? 'none' as const : stageOf(errBirth, errInv, errLoadout, typeof window !== 'undefined' && gemsGiven())
  useEffect(() => {
    if (!R) return
    const seat = birthSeat(errBirth)
    const smith = seat === 'enchant' ? doorByKey(R, 'front:enchant-temple') : seat ? doorByKey(R, `smith:${seat}`) : undefined
    const temple = doorByKey(R, 'front:enchant-temple')
    const word = errLoadout.vessels.find(v => v.id === 'starter-bracelet')?.label.replace(/ bracelet$/, '') ?? null
    postEntries('errand', errandEntries(errStage, errBirth, { smith: smith ? { x: smith.at.x, z: smith.at.z } : null, temple: temple ? { x: temple.at.x, z: temple.at.z } : null }, word))
  }, [R, errStage, errBirth, errLoadout])
  // BETA M6d, deeds are told: the first time a town is in reach (on foot or riding, stopped or not), the deeds line joins the
  // journal for good; struck once the garden owns a place (business/deed-pointer.ts)
  const [told, setTold] = useState(false)
  useEffect(() => setTold(deedsTold()), [])
  // ...or near ANY For Sale door (deeds sell in unnamed villages too: the cheapest, Kettlemoor Farm, is in one)
  const saleDoors = useMemo(() => (R ? allOffers(R).map(o => o.lot.door) : []), [R])
  const nearTown = useMemo(() => !!R && (TOWNS.some(t => { const p = R.meta.places.find(q => q.id === t); return !!p && Math.hypot(p.x - hud.x, p.z - hud.z) < TOLD_RADIUS })
    || saleDoors.some(d => Math.hypot(d.x - hud.x, d.z - hud.z) < TOLD_RADIUS)), [R, saleDoors, hud.x, hud.z])
  useEffect(() => { if (nearTown && !told) { markDeedsTold(); setTold(true) } }, [nearTown, told])
  const ownsAny = (tycoon.t?.owned.length ?? 0) > 0
  useEffect(() => { postEntries('deeds', deedPointerEntries(told, ownsAny)) }, [told, ownsAny])
  // the journal: a Co. contract in hand is the keeper's open line on the continent (pack.tsx › Journal)
  useEffect(() => {
    const a = ledger.active
    const target = a && R ? R.meta.places.find(p => p.id === (a.loaded ? a.to : a.from)) : null
    postEntries('continent-contract', a && target ? [{ id: `contract-${a.id}`, hand: 'keeper',
      title: a.loaded ? `Deliver ${a.qty} ${GOODS[a.good].name} to ${placeName(a.to)}` : `Load ${a.qty} ${GOODS[a.good].name} at ${placeName(a.from)}`,
      note: `Co. haul, ${placeName(a.from)} to ${placeName(a.to)}, ${Math.round(a.km)} km by road. Pays ${a.pay} Marks and ${a.deeds} deed${a.deeds === 1 ? '' : 's'}. Goods spoil the longer they ride.`,
      where: { zone: 'continent', x: target.x, z: target.z } }] : [])
  }, [ledger.active, R])
  // M108 s1: Kael's ledger, stage 1 (the cell housing), once M73's ship-repair flag is set; every keeper since M498 s3
  useEffect(() => {
    const step = manatechOn ? repairStep(shipRepair(chainNow), repair) : 'off'
    const shop = R && step !== 'off' ? doorByKey(R, 'front:manatech') : undefined
    const where = shop ? { zone: 'continent' as const, x: shop.at.x, z: shop.at.z } : null
    postEntries('repair', step === 'off' ? [] : [
      { id: 'repair-cell-housing', hand: 'kael', title: LEDGER_CELL_LINE, note: step === 'stage1' || step === 'charged' ? LEDGER_FITTED_MARGIN : LEDGER_CELL_MARGIN, where, struck: step === 'stage1' || step === 'charged' },
      // M108 s3: the fit leaves the cells empty; Kael's ledger turns to its next line (signed 11-23b › C)
      ...(step === 'stage1' || step === 'charged' ? [{ id: 'repair-cell-charge', hand: 'kael' as const, title: LEDGER_CHARGE_LINE, note: step === 'charged' ? LEDGER_CHARGED_MARGIN : LEDGER_CHARGE_MARGIN, where: null, struck: step === 'charged' }] : []),
      // M498 s4: the cells first charged -> the charge line strikes ('Full. Good.') and Kael's gift stands beneath it, the last
      // open line of the page (signed 12-07d › A MAIN; no margin, never struck)
      ...(step === 'charged' ? [{ id: 'repair-gift', hand: 'kael' as const, title: LEDGER_GIFT_LINE, note: '', where: null, last: true, notAPlace: true }] : []),
      ...(step === 'stage1' ? [{ id: 'repair-charge-entry', hand: 'keeper' as const, title: shards >= FIRST_CHARGE_SHARDS ? REPAIR_LABEL.chargeEntryReady : REPAIR_LABEL.chargeEntry, note: `Raw Mana Shards ${Math.min(shards, FIRST_CHARGE_SHARDS)} / ${FIRST_CHARGE_SHARDS}`, where: null }] : []),
      ...(step === 'stage1' || step === 'charged' ? [] : [{ id: 'repair-cell-entry', hand: 'keeper' as const, title: step === 'open' ? ENTRY_TAKE_PAGE : step === 'made' ? REPAIR_LABEL.fitEntry : ENTRY_EARN_MARKS, note: REPAIR_LABEL.price, where }]),
    ])
  }, [R, manatechOn, repair, chainNow, Math.min(shards, FIRST_CHARGE_SHARDS)])   // eslint-disable-line react-hooks/exhaustive-deps
  const journal = useJournal()
  const questMarksRef = useRef<{ x: number; z: number; color: string; title?: string }[]>([])
  questMarksRef.current = useMemo(() => questMarks('continent'), [journal])  // eslint-disable-line react-hooks/exhaustive-deps
  const objective = useMemo(() => {
    const a = ledger.active
    if (!a && spine) {   // M402 s2: the spine's quest line (signed), pointed at the marker's spot
      const text = spineQuest(spine), t = spineTargetNow(), at = t ? spineSpot(t) : null
      if (!text) return null
      if (!at || at.zone !== 'continent') return { text, km: null, turn: 0 }   // M521: no spot = no distance (it read '· here')
      const mx = hud.fx ?? hud.x, mz = hud.fz ?? hud.z
      let d = Math.atan2(-(at.x - mx), -(at.z - mz)) - (hud.fyaw ?? hud.yaw); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI
      return { text, km: Math.hypot(at.x - mx, at.z - mz) / 1000, turn: -d }
    }
    if (!a || !R) return null
    const target = R.meta.places.find(p => p.id === (a.loaded ? a.to : a.from)); if (!target) return null
    const bearing = Math.atan2(-(target.x - hud.x), -(target.z - hud.z))
    let d = bearing - hud.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI
    return { text: a.loaded ? `Deliver ${a.qty} ${GOODS[a.good].name} to ${placeName(a.to)}` : `Load ${a.qty} ${GOODS[a.good].name} at ${placeName(a.from)}`,
      km: Math.hypot(target.x - hud.x, target.z - hud.z) / 1000, turn: -d }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ledger.active, R, hud.x, hud.z, hud.yaw, hud.fx, hud.fz, hud.fyaw, spine])
  // ── SHELLBACK FERRIES (canon: Shellbacks pull ferries across rivers). Stop at a landing, E, pay the fare, and the
  // ferry carries you to the far landing. The crossing itself is a fade for now: the ferry's look is a brief for later.
  const ctl = useRef<DriverCtl>({})
  // M49 s5: the shipyard garages read the courser and switch which one is driven
  const carLink = useMemo<CarLink>(() => ({
    pose: () => ctl.current.car?.() ?? null,
    active: () => getFleet().active,
    take: (id, x, z, yaw) => { const f = pickCourser(getFleet(), id); if (f) setFleet(f); ctl.current.tp?.(x, z, yaw) },
  }), [])
  const [ferrying, setFerrying] = useState(false)
  const ferryAt = useMemo(() => (R && hud.mph < 4 ? ferryLanding(R, hud.x, hud.z, 14) : null), [R, hud.x, hud.z, hud.mph])
  const ferryRef = useRef(ferryAt); ferryRef.current = ferryAt
  // M80: E is shared between the car and the page's own E targets; the page tells the Driver when one of them has it
  const yardActRef = useRef(yardState.action); yardActRef.current = yardState.action
  const deedReachRef = useRef(deedReach); deedReachRef.current = deedReach
  const poiReachRef = useRef(poiReach); poiReachRef.current = poiReach   // M335
  const mailReachRef = useRef(mailReach); mailReachRef.current = mailReach   // M405
  ctl.current.eTaken = () => (!footRef.current && !!ferryRef.current) || (footRef.current && (!!yardActRef.current || !!deedReachRef.current || !!poiReachRef.current || mailReachRef.current))
  const ledgerRef = useRef(ledger); ledgerRef.current = ledger
  const takeFerry = useCallback(() => {
    const f = ferryRef.current; if (!f || ferrying) return
    const fare = ferryFare(f.ferry.id)
    if (ledgerRef.current.marks < fare) { flash(`The ${ferryName(f.ferry.id)} is ${fare} Marks`); return }
    setLedger({ ...ledgerRef.current, marks: ledgerRef.current.marks - fare })
    setFerrying(true)
    const dx = f.to[0] - f.from[0], dz = f.to[1] - f.from[1], L = Math.hypot(dx, dz) || 1
    setTimeout(() => {
      // roll off on the far side, facing on across (away from the water), a few metres up the quay
      ctl.current.tp?.(f.to[0] + dx / L * 6, f.to[1] + dz / L * 6, Math.atan2(-dx, -dz))
      setTimeout(() => setFerrying(false), 500)
    }, 1300)
    flash(`${ferryName(f.ferry.id)[0].toUpperCase()}${ferryName(f.ferry.id).slice(1)} · −${fare} Marks`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ferrying])
  useEffect(() => {
    const e = (ev: KeyboardEvent) => {
      if (ev.code !== 'KeyE' || footRef.current) return
      if (ferryRef.current) takeFerry()
    }
    window.addEventListener('keydown', e); return () => window.removeEventListener('keydown', e)
  }, [takeFerry])
  const footRef = useRef(false)
  footRef.current = !!hud.foot
  // Phone (11-15): the same keys this page handles, as taps. In reach (big pill): E at a ferry, F to get
  // out / in. Standing: map, back to the road, and while driving the camera and the garage.
  const touchActions: TouchAction[] = [
    ...(!hud.foot && ferryAt && !ferrying ? [{ code: 'KeyE', key: 'E', label: 'ferry', near: true }]
      : []),
    ...(hud.foot && yardState.action && !deed ? [{ code: 'KeyE', key: 'E', label: yardState.action === 'board' && shipAct === 'fit' ? 'fit' : yardState.action === 'board' && shipAct === 'charge' ? 'charge' : yardState.action, near: true }, ...(yardState.action === 'place' ? [{ code: 'DeedTurn', key: 'E', label: 'turn' }] : [])] : []),
    ...(hud.foot && zoneReach && !deed ? [{ code: 'KeyE', key: 'E', label: zoneReach === 'shop' ? 'go in' : zoneReach === 'buy' ? 'buy' : 'door', near: true }] : []),   // M114 s3 (+ M205 'buy')
    ...(hud.foot && poiReach && !deed ? [{ code: 'KeyE', key: 'E', label: poiReach, near: true }] : []),   // M335
    ...(hud.foot && deedReach && !deed ? [{ code: 'KeyE', key: 'E', label: deedReach.startsWith('front:') || deedReach.startsWith('smith:') ? 'go in' : 'deed', near: true }] : []),
    ...(hud.prompt && !openingDue ? [{ code: 'KeyE', key: 'E', label: hud.foot ? 'get in' : 'get out', near: true }] : []),   // M516: not over the opening
    { code: 'KeyM', key: 'M', label: 'map' },
    { code: 'KeyO', key: 'O', label: 'options' },
    { code: 'KeyI', key: 'I', label: 'pack' },
    ...(!hud.foot ? [{ code: 'KeyC', key: 'C', label: 'camera' }, { code: 'KeyG', key: 'G', label: 'garage' }] : []),
    ...(!hud.foot ? [{ code: 'KeyR', key: 'R', label: 'road' }]
      : [...(rangeHolds() ? [{ code: 'Reload', key: 'E', label: 'reload', near: true }] : continentStance.current.kind !== 'weapon' || weapons(getInv()).length > 1 ? [{ code: 'KeyR', key: 'R', label: continentStance.current.kind === 'weapon' ? 'swap' : 'draw' }] : []), ...(continentStance.current.kind !== 'stowed' ? [{ code: 'Stow', key: 'R', label: 'stow' }] : [])]),
  ]
  const [garage, setGarage] = useState(false)
  useEffect(() => {
    const g = (e: KeyboardEvent) => { if (e.code === 'KeyG' && !footRef.current) setGarage(v => !v) }
    window.addEventListener('keydown', g)
    return () => window.removeEventListener('keydown', g)
  }, [])
  const [started, setStarted] = useState(false)
  const startedRef = useRef(false); startedRef.current = started   // M433: the start card's pad poll stops once the drive is on (two pollers would split poll()'s edges with the PadBridge)
  // the start card ("You start on the road out of Ashfeld") is for a real first start on the road. A door / travel arrival
  // (?at=: the Hallway, Rune Hold's door in M73's chain, the map's pitstops) lands the keeper on foot in a town square,
  // so the card would be wrong: the drive is already started. Read at mount, before the scene strips ?at= from the URL.
  useEffect(() => { if (new URLSearchParams(window.location.search).has('at') || spineSkipsStartCard(spineNow0())) setStarted(true) }, [])   // M402 s8c: never on the spine (it hid the HUD after a reload)
  const [isTouch, setIsTouch] = useState(false)
  useEffect(() => setIsTouch(isTouchOnly()), [])
  // a Mana'mal companion joins at a skill's 15 / 100 (shared/companion.ts): say so (rinning here can bring Wakepup)
  useEffect(() => {
    const say = () => { for (const c of takeJoined()) hudSay(`${c.name} has joined you (${perkLabel(c)}). Character tab to call it out.`, 'chat') }
    say(); return subscribeCompanion(say)
  }, [])
  // ── THE HUD (shared/game-hud.tsx): the same hearth HUD as the Ather. Nothing on the continent can hurt you yet and
  // nothing casts, so health and mana stand full; the bar is dimmed at the wheel (hands are busy) ──
  const hudSize = useGameHudSize(isTouch)
  // ── BETA M13 part 3: a runesmith's door and the Enchant Temple TALK first (door-talk.ts), the way Greg does on the Ather:
  // the counter's line in a bubble over its door, the camera turns to it, each answer opens ONE thing. Idony's imbue beat
  // plays in the same bubble. Other doors (shops, deeds, the Co.'s board) still open straight to their panel.
  type Talk = { key: string; name: string; at: { x: number; y: number; z: number }; face?: { x: number; y: number; z: number }; beat?: { steps: Beat[]; at: number; vesselId: string; wordId: string }; greet?: number | null; visit?: number; asked?: 'idris'
    /** M73 s3: Veyra at the Travelers Station (opening-chain.ts › VeyraTalk) */ veyra?: VeyraTalk
    /** M108 s1: Hollis at the manatech shop. phase: first (Unit 3 shop:first, line i) · quote (shop:quote, line i) · counter (pay or leave) · short (refused) · idle (ambient) */
    hollis?: { phase: 'first' | 'quote' | 'counter' | 'short' | 'idle' | 'act4' | 'act4bark'; i: number }
    /** M317: a concert act's line for this talk (concerts.ts concertLine) */ concert?: string
    /** M402 s1: Veyra on the spine (signed lark 12-03i): the lines, where we are, what the last line does */ spine?: { lines: readonly StationLine[]; i: number; end: SpineEnd } }
  const [talk, setTalk] = useState<Talk | null>(null)
  const galeRef = useRef<() => void>(() => {})   // M402 s3: set below, once the map state exists
  const talkFocus = useRef<{ x: number; y: number; z: number } | null>(null)
  const openDoor = useCallback((key: string) => {
    // M73 s3: the Travelers Station TALKS while Veyra has something for the keeper (Unit 1 v2, then her bark); else its panel
    // M402 s1: on the spine Veyra speaks the course's lines first (T1 intro, T3 run again, T2 + T4 the pass, the barks)
    if (openingHoldsDoor({ station: key === 'front:station' || key === STATION_DOOR, due: openingDueRef.current })) return   // M521: not over the opening
    const sp = (key === 'front:station' || key === STATION_DOOR) ? spineTalk() : null
    const due = !sp && key === 'front:station' ? veyraDue(getChain()) : null
    const sd = key === STATION_DOOR ? stationDRef.current : null   // M336 s2: the Travelers Station piece is the Station's door
    const d = R && (key.startsWith('smith:') || key === 'front:enchant-temple' || key === 'front:trade-co' || key === 'front:manatech' || due || sp) ? (sd ? sd as unknown as Door : doorByKey(R, key)) : undefined
    if (!d) { setDeed(key); return }
    if (sp?.end === 'quest') { hudSay(T8_QUEST, 'caption'); return }   // M402 s3: the Courser is not home yet
    if (sp && d) { const st = (key === 'front:station' && hallTalkerRef.current) || standOf(d); setTalk({ key, name: VEYRA_NAME, at: headOf(st), face: faceOf(st), spine: sp }); return }
    if (due) { const st = (key === 'front:station' && hallTalkerRef.current) || standOf(d); setTalk({ key, name: VEYRA_NAME, at: headOf(st), face: faceOf(st), veyra: veyraOpen(due) }); return }
    if (key === 'front:manatech') {   // M108 s1: Hollis talks (every keeper since M498 s3)
      const step = repairStep(getShipRepairFlag(), getRepair()), st = R ? talkerOf(R, d) : standOf(d), sp0 = spineNow0()   // M535 s4: the camera turns to him behind his counter
      // M523 s3 (lark 12-10c, signed): a newborn on act 4 with the order off: his act-4 talk (once, line 4 = metHollis), then the bark
      const a4 = act4Hollis(sp0, step), hAt = R ? talkAnchorOf(R, d, st) : headOf(st)   // M535 s6: his bubble over his sign, off its words
      if (a4) { setTalk({ key, name: HOLLIS_NAME, at: hAt, face: faceOf(st), hollis: { phase: a4 === 'talk' ? 'act4' : 'act4bark', i: 0 } }); return }
      if (sp0) { const n = metHollis(sp0); if (n !== sp0) putSpine(n) }   // M523 F4: the order open (his shop scenes): the door = the step
      const phase = step === 'open' ? 'first' : step === 'quoted' ? (ledgerRef.current.marks >= CELL_HOUSING_PRICE ? 'counter' : 'short') : 'idle'
      setTalk({ key, name: HOLLIS_NAME, at: hAt, face: faceOf(st), hollis: { phase, i: 0 } }); return
    }
    // the Co. clerk (business/co-lines.ts, signed 11-18): the greeting once per garden, then a flavour line per visit
    let co: { greet: number | null; visit: number } = { greet: null, visit: 0 }
    if (key === 'front:trade-co') { const s = loadCoSeen(); co = { greet: s.greeted ? null : 0, visit: s.visits }; saveCoSeen({ ...s, visits: s.greeted ? s.visits + 1 : s.visits }) }
    // over the door itself: the step stone, a step back toward the building, above the lintel
    const bx = d.b.x - d.at.x, bz = d.b.z - d.at.z, bl = Math.hypot(bx, bz) || 1
    // M26: the talker stands beside the door (door-folk.ts); the bubble sits over their head, the camera looks at their face
    const st = standOf(d)
    setTalk({ key, name: st.name, at: headOf(st), face: faceOf(st), ...(key === 'front:trade-co' ? co : {}) })
  }, [R])
  // M407: with the first errand retired nobody waits on Idony's bench, so she is never hushed for it
  const bracelet = BRACELET_ERRAND_RETIRED || !errLoadout.vessels.some(x => x.id === 'starter-bracelet' && x.word === null)
  const talkNode = useMemo(() => {
    if (!talk) return null
    const acts = { open: (k: string) => { setTalk(t => (t ? { ...t, beat: undefined, asked: undefined } : t)); setDeed(k) }, bye: () => setTalk(null),
      ask: (w: 'idris' | null) => setTalk(t => (t ? { ...t, asked: w ?? undefined } : t)) }
    if (talk.beat) {
      const b = talk.beat
      return beatTalk(b.steps, b.at, () => {
        if (b.steps[b.at].keeper) commitImbue(b.vesselId, b.wordId, ledger, setLedger)   // the keeper says it: the last stone closes
        setTalk(t => t && t.beat ? (b.at + 1 >= b.steps.length ? null : { ...t, beat: { ...b, at: b.at + 1 } }) : t)
      })
    }
    if (deed) return null   // a counter's panel is open: the talk waits behind it
    if (talk.spine) {   // M402 s1: Veyra's course lines word for word (station-course-lines.ts); the last line moves the spine
      const v = talk.spine, b = v.lines[v.i], lastLine = v.i + 1 >= v.lines.length
      const end = () => {
        const s = spineNow0()
        if (s && v.end === 'intro') putSpine(heardIntro(s))
        if (s && v.end === 'again') putSpine(runAgain(s))
        if (s && v.end === 'advance') putSpine(advance(s, 1))
        if (s && v.end === 'gale') { const g = openGaleHaven(s); if (g !== s) { galeRef.current(); putSpine(advance(g, 3)) } }   // M402 s3: T10 -> the map, once
        setTalk(null)
      }
      const go = { label: b.reply ?? (lastLine && v.end === 'again' ? T3_AGAIN : COURSE_NEXT), pick: () => {
        if (lastLine) { end(); return }
        setTalk(t => (t && t.spine ? { ...t, spine: { ...t.spine, i: t.spine.i + 1 } } : t))
      } }
      // M432 s6 (lark 12-09a (e), signed): a slow run's last line offers "> Again." / "> Later."; Later = free to leave, the
      // verdict is heard (the course opens, the quest line reads 'Run the course.' again), and she answers course-later
      const later = { label: T3_LATER, pick: () => {
        const s = spineNow0(); if (s) putSpine(runLater(s))
        setTalk(t => (t && t.spine ? { ...t, spine: { lines: [{ line: COURSE_LATER }], i: 0, end: 'close' } } : t))
      } }
      return { line: b.line, scene: b.scene && sceneFor(b.scene, spineKeeperName()), options: lastLine && v.end === 'again' ? [go, later] : [go] }
    }
    if (talk.veyra) {   // M73 s3: Veyra's lines word for word (veyra-lines.ts); the send line sets the ship-repair flag
      const v = talk.veyra, b = VEYRA_UNIT1[v.at]
      return { line: b.line, scene: b.scene, options: veyraOptions(v).map(p => ({ label: VEYRA_PICK[p], pick: () => {
        const n = veyraPick(v, p)
        if (n === 'done') { setTalk(null); if (v.at === 'bark') setDeed('front:station'); return }
        if (n.at === 'send') chainVeyraSend()
        setTalk(t => (t ? { ...t, veyra: n } : t))
      } })) }
    }
    if (talk.hollis) {   // M108 s1: Hollis's lines word for word (hollis-lines.ts, SIGNED Unit 3); Pay / Leave / the price = functional labels
      const h = talk.hollis, to = (n: typeof h) => setTalk(t => (t ? { ...t, hollis: n } : t)), bye = () => setTalk(null)
      const price = <div data-repair-price style={{ justifySelf: 'center', padding: '4px 12px', borderRadius: 8, background: 'rgba(20,22,26,.78)', color: '#f3e3c3', font: '700 13px system-ui' }}>{REPAIR_LABEL.price}</div>
      const pay = { label: REPAIR_LABEL.pay, disabled: ledgerRef.current.marks < CELL_HOUSING_PRICE, tag: ledgerRef.current.marks < CELL_HOUSING_PRICE ? 'short' : undefined, pick: () => {
        const r = payHousing(getShipRepairFlag(), getRepair(), ledgerRef.current.marks)
        if (!r.ok) { to({ phase: r.why === 'short' ? 'short' : 'idle', i: 0 }); return }
        // s2: the shop builds it and hands it over (a bag item); the keeper fits it at the yard. No room = no sale, nothing taken.
        const inv = giveHousing(getInv())
        if (!inv) { hudSay(REPAIR_LABEL.bagFull, 'info', 5); return }
        setInv(inv); setLedger({ ...ledgerRef.current, marks: r.marks }); putRepair(r.repair); hudSay(REPAIR_LABEL.made, 'info', 6); bye()
      } }
      const leave = { label: REPAIR_LABEL.leave, pick: bye }
      if (h.phase === 'act4') {   // M523 s3 (lark 12-10c (a), SIGNED): the scene + the keeper's ask, then his four lines; line 4 shown = the gate
        if (h.i === 0) return { line: '', scene: ACT4_HOLLIS_SCENE, options: [{ label: ACT4_HOLLIS_ASK, pick: () => to({ phase: 'act4', i: 1 }) }] }
        return { line: ACT4_HOLLIS_TALK[h.i - 1], options: [h.i >= ACT4_HOLLIS_TALK.length ? leave : { label: REPAIR_LABEL.next, pick: () => {
          if (h.i + 1 === ACT4_HOLLIS_TALK.length) { const s = spineNow0(); if (s) { const m = metHollis(s); if (m !== s) putSpine(m) } }
          to({ phase: 'act4', i: h.i + 1 })
        } }] }
      }
      if (h.phase === 'act4bark') return { line: ACT4_HOLLIS_BARK, options: [leave] }   // 12-10c (b)
      if (h.phase === 'first') { const b = HOLLIS_FIRST[h.i]
        return { line: b.line, scene: b.scene, options: [{ label: REPAIR_LABEL.next, pick: () => {
          if (h.i + 1 < HOLLIS_FIRST.length) { to({ phase: 'first', i: h.i + 1 }); return }
          putRepair(onQuote(getShipRepairFlag(), getRepair())); to({ phase: 'quote', i: 0 })   // shop:quote fires: the price shows, the entry turns
        } }] } }
      if (h.phase === 'quote') return { line: HOLLIS_QUOTE[h.i].line, panel: price,
        options: h.i + 1 < HOLLIS_QUOTE.length ? [{ label: REPAIR_LABEL.next, pick: () => to({ phase: 'quote', i: h.i + 1 }) }] : [pay, leave] }
      if (h.phase === 'counter') return { line: HOLLIS_QUOTE[0].line, panel: price, options: [pay, leave] }
      if (h.phase === 'short') return { line: HOLLIS_BARK.short, panel: price, options: [pay, { label: REPAIR_LABEL.next, pick: () => to({ phase: 'idle', i: 1 }) }] }
      return { line: h.i === 1 ? HOLLIS_BARK.materials : HOLLIS_BARK.ambient, options: [leave] }
    }
    if (talk.key === 'front:trade-co') return coTalk(talk.greet ?? null, talk.visit ?? 0, {
      next: () => setTalk(t => (t ? { ...t, greet: (t.greet ?? 0) + 1 } : t)),
      board: () => { const s = loadCoSeen(); if (!s.greeted) saveCoSeen({ ...s, greeted: true }); setTalk(t => (t ? { ...t, greet: null } : t)); setDeed('front:trade-co') },
      bye: () => { hudSay(byeLine(!!ledger.active), 'info'); setTalk(null) },
    })
    if (talk.key.startsWith('concert:')) return concertTalk(talk.concert ?? '', () => setTalk(null), () => { setTalk(null); setDeed(`front:${SORBZ_STALL}`) })   // M317: a performer; M333: the Sorbz stall
    return talk.key === 'front:enchant-temple' ? templeTalk(bracelet, acts, talk.asked ?? null) : smithTalk(talk.key, acts)
  }, [talk, deed, bracelet, ledger, setLedger, repair])
  useEffect(() => { talkFocus.current = talkNode && talk ? talk.face ?? talk.at : null }, [talkNode, talk])
  // M432 s7 (hub 12-09): leaving Veyra's slow verdict without an answer (Esc, or off foot) is "> Later.": runLater + her
  // course-later line on the caption (the bubble is gone with the talk), so the quest line resets the same way
  const talkNow = useRef<Talk | null>(null); talkNow.current = talk
  const leftTalk = useCallback(() => {
    const t = talkNow.current, n = leaveSpineTalk(spineNow0(), t?.spine?.end)
    if (n) { putSpine(n); hudSay(`${VEYRA_NAME}: ${COURSE_LATER}`, 'caption', 5) }
  }, [])
  useEffect(() => {   // Esc leaves the talk (the beat cannot be walked out of halfway: she is writing)
    const k = (e: KeyboardEvent) => { if (e.code === 'Escape' && !deed && talkNow.current && !talkNow.current.beat) { spendEsc(e); leftTalk(); setTalk(null) } }   // M521: spent, not Options' too
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [deed, leftTalk])
  // walking off (or driving) ends it, like a panel
  useEffect(() => { if (!hud.foot && talkNow.current) { leftTalk(); setTalk(null) } }, [hud.foot, leftTalk])
  const gunHud = useGunHud()    // the gun shop's held gun → the template's hotbar + an ammo chip
  // approaching a place speaks on the message line (was a banner)
  const lastPlace = useRef<string | null>(null)
  useEffect(() => { if (hud.place && hud.place !== lastPlace.current && !openingDueRef.current) hudSay(`Approaching ${hud.place}`, 'zone'); lastPlace.current = hud.place ?? null }, [hud.place])   // M432 s5 F9: not over the opening
  const vitalsRef = useRef<SkinVitals>({ hp: 100, hpMax: 100, shield: 0, shieldMax: 0, skin: true })   // M80: the shield drawn as the Mana Skin (hold F)
  const skinRef = useRef<SkinPool>({ cur: 0 })
  const manaRef = useRef<Mana>({ cur: 100, max: 100, regen: ECON.manaRegen })
  // Q / X on foot (BETA M15b): the same shared hook as the Ather. No fight here yet, so a fight cast resolves against nothing.
  const casts = useCasts({ manaRef, vitalsRef, fightHere: () => false, gateHere: () => true })
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.repeat || (e.code !== CAST_KEY.tactical && e.code !== CAST_KEY.signature)) return
      if (!footRef.current) { hudSay('Your hands are busy at the wheel.', 'info'); return }
      if (stanceBlocked.current) return
      casts.castSlot(e.code === CAST_KEY.tactical ? 'tactical' : 'signature')
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [casts.castSlot])
  const cave = useMemo(() => (R ? buildCavern(R) : null), [R])
  // ── THE MAP (./map.tsx): ink in what you drive, minimap top-right, M opens it whole ──
  const track = useRef<Track>({ x: 0, z: 0, yaw: 0 })
  const mapState = useMemo(() => (R ? makeMapState(R) : null), [R])
  const [showMap, setShowMap] = useState(false)
  // M402 s3: T10 heard: Gale Haven uncovered on the Nyx map (the walked-ground bitmap, a SEE_M disc round the town)
  galeRef.current = () => {
    const g = R?.meta.places.find(p => p.id === GALE_HAVEN_ID)
    if (mapState && g) { reveal(mapState, g.x, g.z); persist(mapState) }
    hudSay(T10_MAP, 'item')   // BETA M553 F3 (walks 3-7): uncovered, NOT opened: the map opens on M / the minimap, never by itself
  }
  useEffect(() => {
    if (!mapState) return
    let dirty = false
    const ink = setInterval(() => {
      if (!started) return
      if (reveal(mapState, track.current.x, track.current.z)) dirty = true
      const door = visitNear(mapState.R.meta.places, track.current.x, track.current.z)
      if (door) flash(`Pitstop unlocked · ${door.name} (a door off your Hallway)`)
    }, 250)
    const save = setInterval(() => { if (dirty) { persist(mapState); dirty = false } }, 3000)
    const out = () => persist(mapState)
    window.addEventListener('pagehide', out)
    return () => { clearInterval(ink); clearInterval(save); window.removeEventListener('pagehide', out); out() }
  }, [mapState, started])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'KeyM' && !showMap) setShowMap(true) }   // useMenuLock frees the mouse
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [showMap])
  const focus = useRef(new THREE.Vector3())
  // M73 s3: standing in Kael's yard lands the chain's yard step and the journal page is found there (opening-chain-store.ts)
  const yardR = useRef(R); yardR.current = R
  useChainYard({ inYard: () => !!yardR.current && inKaelYard(yardR.current, focus.current.x, focus.current.z), getInv, setInv })
  // M27: others on the continent (shared/open-mp.tsx): where you stand (or your courser), facing as the walker/driver faces
  const mp = useOpenMultiplayer(OPEN_CONTINENT, () => ({ x: focus.current.x, y: focus.current.y, z: focus.current.z, yaw: track.current.yaw }),
    () => continentStance.current.kind === 'weapon' ? heldOf(continentStance.current, getInv()) : null)   // M27 slice 4: the party sees my gun
  // menus free the mouse (on foot it is locked); closing one takes the camera back (shared/menu-lock.ts)
  const canvasEl = useRef<HTMLCanvasElement | null>(null)
  const getCanvas = useCallback(() => canvasEl.current, [])
  // the pack (pack.tsx): I bag · J journal · P character, the same bag as the Ather (shared/bag.tsx), one keeper
  const [pack, setPack] = useState<PackTab | null>(null)
  const bagOpen = pack !== null
  const inv = useInv()
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = PACK_KEYS[e.code]
      if (t && !showMap && !garage && !board) setPack(p => (p === t ? null : t))
      if (e.code === 'Escape') setPack(null)
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [showMap, garage, board])
  const [vesselShop, setVesselShop] = useState(false)   // the Passage's vessel counter (vessel-shop.tsx)
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Escape') setVesselShop(false) }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])
  const optionsOpen = useOptionsOpen()   // Options (options.tsx): O, Esc once the mouse is free, the pack's gear
  // M510 N7 (12-12 prod run: the door line stood one frame under Veyra's talk; MarketView's frame loop takes it back a frame late,
  // the canvas commits after the page): a talk / card / panel that turns the doors off takes the door line back before it paints
  const doorsOff = !!(deed || talk || showMap || garage || bagOpen || vesselShop || optionsOpen || openingDue)
  useLayoutEffect(() => { if (doorsOff) takeDoorLineBack() }, [doorsOff])
  const padGlyph = usePadGlyph()   // M186 s2: with a pad in hand the prompts name its button, not 'E'
  // M80: hold F (phone: SHIELD) charges the keeper's own Mana Skin, on foot and out of every menu
  const skinOk = useRef(false); skinOk.current = !!hud.foot && !bagOpen && !vesselShop && !deed && !optionsOpen && !showMap && !garage && !ferrying
  useSkinCharge({ mana: manaRef, skin: skinRef, active: () => skinOk.current, vitals: vitalsRef })
  useOptionsKeys(showMap || garage || !!board || bagOpen || vesselShop || !!deed || !!talk)   // M521 / M516: the Esc that leaves a talk is not an Options Esc
  // M448 s4: a TALK frees the mouse too (its answers are buttons): with the pointer locked a click on an answer went to the canvas,
  // so a runesmith's / Idony's / the Co.'s answer could only be picked by key
  // M522 s2: Kael's note too: it opens as the mailbox (a deed) closes; without it here that close relocked the pointer under the note
  const kaelNote = useSpineNoteOpen()
  useMenuLock(showMap || garage || !!board || bagOpen || vesselShop || !!deed || optionsOpen || !!talk || kaelNote, getCanvas)
  useMorelHints({ stage: errStage, zone: 'continent', pos: () => ({ x: focus.current.x, z: focus.current.z }),
    busy: () => showMap || garage || !!board || bagOpen || vesselShop || !!deed || optionsOpen || !!talk })
  // ★ THE STANCE on the continent (shared/stance.ts, Alex 11-15, the same rules as the Ather): on foot you are STOWED
  // by default and a little quicker; R taps draw the primary / swap, a hold stows; 1-8 and the wheel pick a
  // hotbar item while no weapon is drawn. At the wheel the hands are busy: R is back to the road there. In the gun shop
  // a rack gun is in hand (gun-range.tsx) and E reloads it, so the stance stands aside while you hold one.
  const [stance, setStance] = useState<Stance>(STOWED)
  continentStance.current = stance
  // BETA M420: the hands + held gun, on every continent walk (Alex 12-04: hands everywhere, not only on the spine)
  const fpHands = useRef<OpenHandsApi | null>(null), fpGun = useRef<FpGunApi | null>(null)
  const fpRig = useMemo<FpRig>(() => ({ hands: fpHands, gun: fpGun }), [])
  const fpOn = CONTINENT_FP_ON
  useEffect(() => { setStance(st => settle(st, inv)) }, [inv])
  const slot = litSlot(stance, inv)
  const setSlot = (i: number) => setStance(st => selectSlot(st, i, getInv()))
  // R on foot: a TAP draws / swaps, a HOLD (HOLD_MS) stows, timed off down → up like the Ather. Not at the
  // wheel (Driver's R is the road there), not in a menu, not with a rack gun in hand (R does nothing there: E reloads it, M176)
  const stanceBlocked = useRef(false)
  stanceBlocked.current = !hud.foot || showMap || garage || !!board || bagOpen || vesselShop || !!deed || optionsOpen
  // RINNING on the waking continent (Jin 2's continent/nyx-rinning.tsx): bait in hand, left mouse casts at aimed water
  const rin = useNyxRinning(R, heldOf(stance, inv), !stanceBlocked.current)
  useEffect(() => { (window as unknown as { __rin?: unknown }).__rin = { hold: rin.hold, act: rin.act, view: () => rin.api.current?.view() ?? null } })
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null, held = false
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Stow') { setStance(st => holdR(st)); return }   // the phone's stow button
      if (e.code !== 'KeyR' || e.repeat || stanceBlocked.current || rangeHolds() || getBirth() === null) return
      held = false
      t = setTimeout(() => { held = true; setStance(st => holdR(st)) }, HOLD_MS)
    }
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'KeyR' || !t) return
      clearTimeout(t); t = null
      if (held) return
      const next = tapR(continentStance.current, getInv())
      if (next.kind === 'weapon' && continentStance.current.kind !== 'weapon') {
        const id = heldOf(next, getInv())
        // nothing on the continent can be shot at yet (the Wilds and the shop's lane are where guns fire): say so once
        if (id) hudSay(`${itemDef(id).name} drawn · nothing to aim at out here`, 'item')
      }
      setStance(next)
    }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); if (t) clearTimeout(t) }
  }, [])
  // stepping into the courser stows (hands on the wheel)
  useEffect(() => { if (!hud.foot) setStance(STOWED) }, [hud.foot])
  const [ptrLocked, setPtrLocked] = useState(false)
  const birthRitual = useBirthRitualUp()   // M517: the look + kit still open (the tips wait)
  const clickPlayed = useClickPlayed()   // M515: the session's first unlocked screen is the 'Click to play' card, after that the resume pill
  const padKind = usePadKind()   // controller (Alex 12-05 spine walk): a pad in use never needs pointer lock, so no 'Click to resume' over its play
  useEffect(() => {
    const ch = () => { setPtrLocked(!!document.pointerLockElement); if (document.pointerLockElement) markClickPlayed() }   // M515
    document.addEventListener('pointerlockchange', ch); return () => document.removeEventListener('pointerlockchange', ch)
  }, [])
  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get('region') ?? 'continent'
    loadRegion(name).then(async r => {
      // M83 s3: the World Builder's published edits go into the height grid before anything reads it (continent/nyx-layer.ts)
      const { moved, zones, props, gpaint } = await applyPublishedNyxLayer(r)
      const fits = fitBoreMouths(r)   // M448: the Passage's bore meets Alex's sculpted ground at both mouths (passage-fit.ts)
      ;(window as unknown as { __passageFit?: unknown }).__passageFit = fits
      const stCut = spineFlagOn() ? cutStationFor(r) : null   // M423 (Alex 12-04 "cut the hill"): the Station's terrace + course strip, into the grid before the first read
      // M486 (Alex 12-06 "buildings effecting the ground like the roads do"): each Nyx foundation pad levels the ground under it (a
      // runtime layer into the grid, after his layer and the Station's cut, before the first read: his sculpt is never touched)
      if (nyxClearOn() && nyxPadsOn()) (window as unknown as { __nyxGround?: unknown }).__nyxGround = levelPadsOnce(r, r.meta.places.flatMap(p => doorsCached(r, p.id)), stationKeep(stCut, r))
      setGroundPaint(gpaint); setNyxPaint(gpaint)   // M367 s2: the continent's comic-ground paint (comic ground only; a no-op otherwise); M456: the trees keep off its paths
      ;(window as unknown as { __nyxLayer?: number }).__nyxLayer = moved
      setNyxZones(zonesShown(zones)); setNyxProps(props)   // M448: no builder zone while Nyx's buildings are off (world/nyx-clear.ts)   // M330   // M84 s3b (M317 s2: the concert venue is one of them, published through the World Builder)
      // the rinning boat to Veradyn's isles joins the network's ferries (towns/veradyn.ts); the exported map stays as is
      const vf = veradynFerry(r)
      if (vf && r.meta.network && !(r.meta.network.ferries ?? []).some(f => f.id === vf.id)) r.meta.network.ferries = [...(r.meta.network.ferries ?? []), vf]
      setR(r)
    }).catch(e => setErr(String(e)))
    // BETA M433: a pad press passes the card too (the PadBridge mounts only once started, so the card polls the pad itself;
    // the press's edge is spent here, so it does not also act in the drive)
    let padT: ReturnType<typeof setInterval> | null = null
    const go = () => { if (padT) { clearInterval(padT); padT = null } window.removeEventListener('keydown', go); setStarted(true); sfx('start-card-tap') }   // M339
    window.addEventListener('keydown', go, { once: true })
    padT = setInterval(() => { if (startedRef.current) { if (padT) clearInterval(padT); padT = null; return } const pad = padPoll(); if (pad && pad.pressed.size > 0) go() }, 50)
    return () => { window.removeEventListener('keydown', go); if (padT) clearInterval(padT) }
  }, [])
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#a9c6d6' }}>
      {R && (
        <Canvas camera={{ fov: FOV, near: 0.1, far: 2500 }} gl={{ antialias: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => { canvasEl.current = gl.domElement; gl.debug.checkShaderErrors = process.env.NODE_ENV !== 'production' /* M44: no sync shader-log wait per link in prod */ }}>
          <InteriorPause />
          <VoxelDayNight />
          <FogRig />
          <Terrain R={R} focus={focus} />
          {ROAD_V2 ? <RoadKit R={R} /> : <>{ROAD_RIBBONS ? <RoadRibbons R={R} /> : <Roads R={R} />}<Junctions R={R} /></>}
          <RoadProbe v2={ROAD_V2} />
          <Bridges R={R} />
          <Tunnels R={R} cave={cave} />
          {cave && <CavernView cave={cave} R={R} />}
          {cave && <GunRange cave={cave} mana={manaRef.current} />}
          {course && spine?.act === 1 && <StationCourse course={course} ground={courseGround} focus={focus} />}
          {R && stationCutOf(R) && <StationHall cut={stationCutOf(R)!} focus={focus} hurdles={spine?.act === 1} enabled={!!hud.foot && !deed && !talk && !showMap && !bagOpen && !vesselShop && !optionsOpen && !openingDue} onOpen={openDoor} onReach={setPoiReach} />}
          {cave && <VesselCounter cave={cave} enabled={!vesselShop && !bagOpen && !showMap} onOpen={() => setVesselShop(true)} />}
          {R && <QuestGuide zone="continent" ground={(x, z) => (cave && cave.inside(x, z) ? cave.y : R.groundAt(x, z))} water={(x, z) => R.heightAt(x, z) < -0.15 && !R.deckAt(x, z)} roads={questRoads} />}
          {/* the Mana'mal companion walks with you on foot; in a vessel it rides along and steps out beside you after.
              The ground hint is the keeper's own height, so on a deck or a bridge it walks the deck, not the river */}
          <Guardrails R={R} />
          <Water R={R} />
          {rin.fx}
          <Towns R={R} focus={focus} />
          <DoorFolk R={R} focus={focus} talking={talk?.key ?? null} station={hallTalker ?? stationTalker} hideStation={opening} hideHollis={!manatechOn && spine?.act !== 4} />
          {opening && course?.spawn && R && stationCutOf(R) && <StationOpening spawn={course.spawn} F={stationCutOf(R)!.frame} ground={openGround} focus={focus}
            place={(x, z, yaw) => ctl.current.footTp?.(x, z, yaw)} seated={() => !!ctl.current.seated?.() && !!ctl.current.car?.().foot} onUi={setOpenUi} onDone={endOpening} menu={optionsOpen || showMap || bagOpen} />}
          {R.meta.name === NYX_REGION && <ConcertVenue zones={nyxZones} ground={(x, z) => R.groundAt(x, z)} focus={focus} talking={talk?.key ?? null} onTalk={c => setTalk({ key: `concert:${c.id}`, name: c.name, at: c.at, face: c.face, concert: c.line })}
            enabled={!!hud.foot && !deed && !talk && !showMap && !garage && !bagOpen && !vesselShop && !optionsOpen && !pack} />}
          <RemoteKeepers peers={mp.peers} me={() => focus.current} />
          <NyxZones zones={nyxZones} parts={nyxParts} ground={(x, z) => R.groundAt(x, z)} open={deed} onShop={openZoneShop} onSupplier={openZoneSupplier} onReach={u => setZoneReach(u?.kind === 'supplier' && u.sells ? 'buy' : u?.kind ?? null)} onWalkOff={() => setDeed(null)}
            enabled={!!hud.foot && !deed && !talk && !showMap && !garage && !bagOpen && !vesselShop && !optionsOpen && !pack} />   {/* M84 s3b + M114 s3 */}
          {nyxScenery.length > 0 && <SceneryView items={nyxScenery} drawR={NYX_SCENERY_R} />}   {/* M330: past the fog not drawn */}
          {nyxScenery.length > 0 && <PropPois items={nyxScenery} open={deed} onOpen={k => (k === STATION_DOOR ? openDoor(k) : setDeed(k))} onReach={u => setPoiReach(u?.chip ?? null)} onWalkOff={() => setDeed(null)}
            enabled={!!hud.foot && !deed && !talk && !showMap && !garage && !bagOpen && !vesselShop && !optionsOpen && !pack} />}   {/* M335: a register opens its shop */}
          <Mailbox R={R} focus={focus} isOwner={isOwner} open={deed} onOpen={setDeed} onReach={setMailReach} onWalkOff={() => setDeed(null)}
            enabled={!!hud.foot && !deed && !talk && !showMap && !garage && !bagOpen && !vesselShop && !optionsOpen && !pack} />   {/* M405 s1 */}
          {spine?.act === 2 && <SpineYard R={R} focus={focus} mailOpen={deed === MAIL_DEED}
            enabled={!!hud.foot && !deed && !talk && !showMap && !garage && !bagOpen && !vesselShop && !optionsOpen && !pack} />}   {/* M402 s2 */}
          {spine && spine.act >= 4 && runeGate && <SpineGate at={runeGate} groundY={R.groundAt(runeGate.x, runeGate.z)} face={runeGateFace} focus={focus} onReach={setGateReach}
            enabled={!!hud.foot && !deed && !talk && !showMap && !garage && !bagOpen && !vesselShop && !optionsOpen && !pack} />}   {/* M402 s4 */}
          <MarketView R={R} focus={focus} owned={tycoon.t?.owned ?? []} enabled={!!hud.foot && !deed && !talk && !showMap && !garage && !bagOpen && !vesselShop && !optionsOpen && !pack && !openingDue} onOpen={openDoor} onReach={setDeedReach} open={deed} onWalkOff={() => setDeed(null)} hide={hideDoor} skip={atVeyraCounter} />
          <ShipyardPlots R={R} focus={focus} track={track} held={hud.foot ? heldOf(stance, inv) : null} onState={setYardState} owned={ledger.shipyards} ownAll={isOwner && ownAllFlag} car={carLink} shipGate={shipOn} onShip={onShip}
            enabled={!!hud.foot && !deed && !talk && !showMap && !garage && !bagOpen && !vesselShop && !optionsOpen && !pack} />
          <Posts R={R} />
          <Roadside R={R} />
          <Trees R={R} focus={focus} keepOut={nyxKeepOut} />
          <Driver castFx={casts} R={R} cave={cave} onHud={setHud} focus={focus} tuneRef={tuneRef} ctl={ctl} track={track} talkFocus={talkFocus} zoneBoxes={driverBoxes} landing={stationLand} fp={fpOn ? fpRig : null} />
          {fpOn && <OpenHands ref={fpHands} held={<HeldItem id={hud.foot && stance.kind === 'item' ? heldOf(stance, inv) : null} />} />}
          {fpOn && <FpGun ref={fpGun} />}
          {talk && talkNode && <TalkBubble at={[talk.at.x, talk.at.y, talk.at.z]} name={talk.name} line={talkNode.line} scene={(talkNode as { scene?: string }).scene} />}
          <GateRings gate={casts.gate} />
        </Canvas>
      )}
      <StationOpenHud ui={openUi} />   {/* BETA M432: the game opening's caption + card */}
      {spine?.act === 1 && <CourseRunHud />}   {/* M432 s5 F2: the course's run HUD (time, par, stops, 3-2-1, the Repeater hint) */}
      <LookChip />
      {rin.bar}
      <SpeedBlur px={speedFx(hud.frac, rideDials).blur} />
      <SpeedStreaks frac={hud.frac} level={Math.max(speedFx(hud.frac, rideDials).streak, (hud.rushOn ?? 0) * rideDials.rushStreak)} />
      {isTouch && started && !showMap && !garage && !board && !ferrying && (
        <TouchControls showFire={!!hud.foot && (gunHud.holding || rin.baitHeld)} actions={touchActions}
          holds={hud.foot ? (gunHud.holding ? [{ code: AIM_CODE, label: 'aim' }, { code: 'ShiftLeft', label: 'slide' }, { code: 'Space', label: 'jump' }, { code: 'KeyF', label: 'shield' }] : SKIN_HOLDS) : [{ code: 'Space', label: 'drift' }]}
          stickHint={hud.foot ? 'thumb here to move' : 'thumb here to drive'} row={{ side: 'left', top: hudSize === 'phone' ? PHONE_ROW_TOP : hud.foot ? 48 : 148 }} />
      )}
      {started && <PadBridge menuOpen={showMap || garage || !!board || bagOpen || vesselShop || !!deed || optionsOpen || !!talk} driving={!hud.foot} />}
      {started && <RadioHud />}
      {started && <GameHud size={hudSize} pose={track as React.RefObject<CompassPose>} marks={questMarksRef} vitals={vitalsRef} mana={manaRef} casts={casts.castHud} entries={gunHud.holding ? gunHud.entries : hotbarEntries(inv)} sel={slot} onSelect={setSlot} onEquip={gunHud.holding ? undefined : (i: number) => setStance(st => equipSlot(st, i, getInv()))}
        dimmed={!hud.foot} input={!!hud.foot && !showMap && !garage && !board && !bagOpen && !vesselShop && !deed && !optionsOpen}
        minimap={mapState && <ContinentMiniMap map={mapState} track={track} onExpand={() => setShowMap(true)} box={openMapBox(hudSize)} />}
        status={[
          { label: R?.meta.name === 'continent' ? 'Athernyx · 1672' : 'Ashfeld to Rune Hold', ...(R?.meta.name === 'continent' ? { tip: 'where' as const } : {}) },   // M517: the first-view tips
          { label: 'Marks', value: ledger.marks, accent: true, tip: 'marks' },
          { label: ledger.deeds === 1 ? 'Deed' : 'Deeds', value: ledger.deeds, tip: 'deeds' },
          ...gunHud.status.map(s => ({ ...s, tip: 'gun' as const })),
        ]}
        // M517: the HUD first-view tips wait out the opening (Veyra, M432), the birth gate + creator (M516), a talk box, the Click-to-play card (M515)
        tipsHold={openingDue || !!talk || errBirth === null || birthRitual || !clickPlayed}
        // M218: the world prompt (F) and the yard's E verb sat at 62% of the height, in the middle of the view; the template places
        // them now. The yard verb is desktop-only (11-22: phones have it as a touch pill) and stacks above the world prompt
        promptLift={objective ? objectiveLift() : 0}   // M402 s8d: 'E · Get in' drew over the quest line (spine + a contract's)
        prompts={[
          ...(hud.prompt && !openingDue && !bagOpen && !vesselShop && !deed && !optionsOpen ? [{ text: padPrompt(hud.prompt, padGlyph), tone: 'verb' as const }] : []),   // never over a menu
          ...(gateReach && spine && spine.act >= 4 && hud.foot && !deed && !talk && !showMap && !bagOpen && !vesselShop && !optionsOpen ? [{ text: padPrompt(GATE_E, padGlyph), tone: 'verb' as const, data: { 'gate-prompt': '1' } }] : []),   // M402 s8: the gate's E, held while in reach
          ...(!isTouch && hud.foot && yardState.action && !deed && !showMap && !garage && !bagOpen && !vesselShop && !optionsOpen
            ? [{ text: padPrompt(yardState.action === 'board' && shipAct === 'fit' ? REPAIR_LABEL.fitPrompt : yardState.action === 'board' && shipAct === 'charge' ? REPAIR_LABEL.chargePrompt : YARD_PROMPT[yardState.action], padGlyph), tone: 'verb' as const, data: { 'yard-prompt': yardState.action } }] : []),
        ]} />}
      {optionsOpen && <OpenOptions onClose={() => setOptionsOpen(false)} keys={CONTINENT_KEYS} />}
      <OpenSocial />   {/* M27: presence + invites + the Play together panel */}
      <CrucibleQueue />   {/* BETA M493 s7b: ?crucibleq=1 a chordmate's Crucible invite prompt */}
      <BirthGate />
      {talkNode && <TalkChoices node={talkNode} phone={hudSize === 'phone'} />}
      {deed?.startsWith('smith:') && <RunesmithPanel seat={deed.slice(6) as Seat} ledger={ledger} setLedger={setLedger} onClose={() => { setDeed(null); setTalk(null) }} onBack={talk ? () => setDeed(null) : undefined} />}
      {deed === 'idony' && <IdonyPanel ledger={ledger} setLedger={setLedger} onClose={() => { setDeed(null); setTalk(null) }} onBack={talk ? () => setDeed(null) : undefined}
        onBeat={b => { setDeed(null); setTalk(t => (t ? { ...t, beat: { ...b, at: 0 } } : t)) }} />}
      {deed === 'idris' && <IdrisPanel ledger={ledger} setLedger={setLedger} onClose={() => { setDeed(null); setTalk(null) }} onBack={talk ? () => setDeed(null) : undefined} />}
      {deed === 'front:kindled-mug' && mugHallOn && <MugHall onClose={() => setDeed(null)} />}   {/* M359: the Kindled Mug, open (?mugroom=1) */}
      {deed?.startsWith('front:') && !board && !(deed === 'front:kindled-mug' && mugHallOn) && <ShopPanel id={deed.slice(6)} ledger={ledger} setLedger={setLedger} onClose={() => setDeed(null)} isTouch={isTouch} />}
      {deed === MAGII_DEED && <CardTableView onClose={() => setDeed(null)} />}   {/* M345: a placed card table: Magii over the world */}
      {deed?.startsWith('zone:') && <ShopPanel id={deed.slice(5)} ledger={ledger} setLedger={setLedger} onClose={() => setDeed(null)} isTouch={isTouch} />}   {/* M114 s3: a Shop zone's storefront panel */}
      {deed?.startsWith('supplier:') && <SupplierPanel kind={deed.slice(9)} name={supplierName || 'Supplier'} ledger={ledger} setLedger={setLedger} onClose={() => setDeed(null)} />}   {/* M205 s1 */}
      {deed === MAIL_DEED && <MailboxPanel onClose={() => setDeed(null)} />}   {/* M405 s1 */}
      {spine?.act === 2 && <SpineNote onShow={closeMailForNote} />}   {/* M402 s2: Kael's note, opened as it is taken */}
      {deed === 'ship:franky' && shipGate && R && <DestinationMapPanel places={R.meta.places} onClose={() => setDeed(null)} ledger={ledger} setLedger={setLedger} />}
      {deed && deed !== 'idony' && deed !== 'idris' && !deed.startsWith('front:') && !deed.startsWith('smith:') && !deed.startsWith('ship:') && deed !== MAIL_DEED && R && tycoon.t && (
        <DeedCard R={R} lotId={deed} t={tycoon.t} marks={ledger.marks} onClose={() => setDeed(null)}
          onBuy={o => { const r = tycoon.buy(o.lot.id, o.kind, o.lot.tier); if (r.ok) hudSay(`${o.name} is yours · −${o.price.toLocaleString()} Marks`, 'item'); return r }}
          onSell={o => { const r = tycoon.sell(o.lot.id); if (r.ok) { hudSay(`${o.name} sold · +${(r.refund ?? 0).toLocaleString()} Marks`, 'item'); setDeed(null) } return r }} />
      )}
      {vesselShop && <VesselShop ledger={ledger} setLedger={setLedger} onClose={() => setVesselShop(false)} isTouch={isTouch} />}
      {pack && <PackMenu tab={pack} onTab={setPack} onClose={() => setPack(null)} sel={slot} isTouch={isTouch} />}
      {mapState && showMap && <ContinentMap map={mapState} track={track} onClose={() => setShowMap(false)} atherTab={peekMapUnlock(isOwner).toggle} />}
      <GaragePanel open={garage} onClose={() => setGarage(false)} build={eff} setBuild={setBuild}
        fleet={{ owned: fleet.owned.map(modelById), active: courser, pick: (id: string) => { const f = pickCourser(getFleet(), id); if (f) { setFleet(f); flash(`Driving the ${modelById(id).name}`) } } }}
        shop={{ ledger, buy: (slot: Slot, t: Tier) => { const r = buy(ledger, slot, t); if (r.ok) setLedger(r.ledger); else flash(r.why ?? 'Not yet') } }} />
      <TradeHud ledger={ledger} objective={talk ? null : objective} toast={null} purse={false} />   {/* M432 s6: a talk's choices sit where the quest line draws (it covered '> Later.'); the line waits out the talk */}
      {board && (
        <BoardPanel town="Ather Trading Co." contracts={contracts} ledger={ledger} capacity={courser.crates} msg={boardMsg} clerk={boardLine(!!ledger.active, contracts.length)}
          onAccept={c => { const r = accept(ledger, c, courser.crates); if (r.ok) { setLedger(r.ledger); setDeed(null); setTalk(null); flash(`${CO_BARK.taken} ${GOODS[c.good].name} to ${placeName(c.to)}.`) } else setBoardMsg(refusalLine(!!ledger.active)) }}
          onAbandon={() => setLedger(abandon(ledger))} onClose={() => { if (talk) hudSay(byeLine(!!ledger.active), 'info'); setDeed(null); setTalk(null); setBoardMsg(null) }} />
      )}
      {!R && (err ? <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#1d2a33', font: '600 14px system-ui' }}>{err}</div> : <LoadScreen side="nyx" label="Loading the continent…" />)}

      {hud.foot && (
        <div style={{ position: 'absolute', left: '50%', top: '50%', width: 4, height: 4, margin: -2, borderRadius: 2, background: 'rgba(255,255,255,0.85)', boxShadow: '0 0 0 1px rgba(0,0,0,0.35)', pointerEvents: 'none' }} />
      )}
      {hud.foot && !ptrLocked && !isTouch && !padKind && !showMap && !garage && !board && !bagOpen && !vesselShop && !deed && !optionsOpen && errBirth !== null && centrePrompt({ unlocked: true, played: clickPlayed }) === 'card' && <ClickToPlayCard />}
      {hud.foot && !ptrLocked && !isTouch && !padKind && !showMap && !garage && !board && !bagOpen && !vesselShop && !deed && !optionsOpen && !talk && centrePrompt({ unlocked: true, played: clickPlayed }) === 'resume' && (
        <ResumePill />   /* BETA M537: under the compass, off the talk/face band (shared/click-to-play.tsx); M535 s7: not under a talk (its bubble sits there now, 'CLICK TO RESUME' ghosted through it) */
      )}
      <div hidden={!!hud.foot} style={{ position: 'absolute', ...(isTouch ? { left: 14, top: 64, textAlign: 'left' as const } : { left: '50%', transform: 'translateX(-50%)', bottom: 16, /* bottom-centre is free in the template */ textAlign: 'center' as const }), color: '#f4efe2', pointerEvents: 'none', textShadow: '0 2px 8px rgba(0,0,0,0.55)' }}>
        <div style={{ font: '700 54px var(--font-game), system-ui', fontVariantNumeric: 'tabular-nums', lineHeight: 1,
          ...(rideDials.rush && hud.off && hud.mph > 10 ? { animation: 'atherOffRumble 0.09s steps(2) infinite' } : {}) }}>{Math.round(hud.mph)}</div>
        <div style={{ font: '600 11px var(--font-game), system-ui', letterSpacing: '0.25em', opacity: 0.75 }}>MPH {hud.gearR ? '· R' : ''}</div>
        {rideDials.rush ? <RushMeter meter={hud.rush ?? 0} on={hud.rushOn ?? 0} shakePx={rideDials.offHudPx} /> : null}
        <div style={{ font: '600 10px var(--font-game), system-ui', letterSpacing: '0.25em', opacity: 0.65, marginTop: 4 }}>{hud.road ? ROAD_LABEL[hud.road].toUpperCase() : 'OFF ROAD'}</div>
      </div>
      {ferryAt && !ferrying && (
        <div style={{ position: 'absolute', left: '50%', top: '30%', transform: 'translateX(-50%)', padding: '8px 16px', borderRadius: 6, background: 'rgba(28,24,18,0.66)',
          color: '#f4efe2', font: '600 12px var(--font-game), system-ui', letterSpacing: '0.18em', textTransform: 'uppercase', pointerEvents: 'none' }}>
          E · {ferryName(ferryAt.ferry.id)}{ferryAt.ferry.id === 'veradyn-rinning' ? '' : ' across'} · {ferryFare(ferryAt.ferry.id)} Marks
        </div>
      )}
      <div style={{ position: 'absolute', inset: 0, background: '#0d0b08', opacity: ferrying ? 1 : 0, transition: 'opacity 0.5s', pointerEvents: 'none',
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#e9e2d0', font: 'italic 500 18px var(--font-display), Georgia, serif' }}>
        {ferrying ? (ferryRef.current?.ferry.id === 'veradyn-rinning' ? 'The rinning boat carries you out to the isles…' : 'The Shellback hauls you across…') : ''}
      </div>
      {hud.sign && (
        <div style={{ position: 'absolute', left: '50%', bottom: 22, transform: 'translateX(-50%)', maxWidth: 'calc(100% - 200px)', padding: '7px 14px', borderRadius: 6,
          background: 'rgba(28,24,18,0.62)', border: '1px solid rgba(160,230,210,0.35)', color: '#e9f6ef', pointerEvents: 'none',
          font: '600 11px var(--font-game), system-ui', letterSpacing: '0.14em', textAlign: 'center', textTransform: 'uppercase', textShadow: '0 1px 6px rgba(0,0,0,0.6)' }}>
          {hud.sign}
        </div>
      )}
      {(hud.drift || hud.air > 0.25) && (
        <div style={{ position: 'absolute', left: '50%', top: '24%', transform: 'translateX(-50%)', font: '700 15px var(--font-game), system-ui', letterSpacing: '0.35em', color: '#d4a843', textShadow: '0 2px 10px rgba(0,0,0,0.6)', pointerEvents: 'none' }}>
          {hud.air > 0.25 ? `AIR ${hud.air.toFixed(1)}s` : 'DRIFT'}
        </div>
      )}
      {R && !started && (
        <div onPointerDown={isTouch ? () => { setStarted(true); sfx('start-card-tap') } : undefined} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: isTouch ? 'auto' : 'none', zIndex: 30 }}>
          <div style={{ padding: '18px 24px', borderRadius: 10, background: 'rgba(12,16,20,0.72)', color: '#eef3f6', font: '14px system-ui, sans-serif', lineHeight: 1.65, textAlign: 'center', maxWidth: 460 }}>
            <div style={{ font: '600 13px system-ui', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: 6 }}>The Darter · Ashfeld</div>
            You start on the road out of Ashfeld. It runs down to Millbrook on the river; the trunk south ends at Rune Hold under the Spine.
            {isTouch ? <div style={{ marginTop: 8 }}>Left thumb drives: push up for throttle, down to brake, sideways to steer. Hold drift for the handbrake. On foot, drag on the right to look.</div> : <div style={{ marginTop: 8 }}>W / ↑ throttle · S / ↓ brake, then reverse · A D steer · Space handbrake · C camera · R back to the road · G garage · E get out / in · Controller: left stick steers · RT gas (squeeze gently to feather) · LT brake, then reverse · A drift · Y back to the road (on foot: mouse look, Space jump, Shift slide, R draw / swap, hold R to stow, 1-8 hold an item) · M map</div>}
            <div style={{ marginTop: 8, fontWeight: 600 }}>{isTouch ? 'Tap to drive' : 'Press any key to drive'}</div>
          </div>
        </div>
      )}
    </div>
  )
}
