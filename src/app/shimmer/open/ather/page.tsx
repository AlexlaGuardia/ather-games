'use client'

// /shimmer/open/ather — THE ATHER SIDE of the open world (Alex 11-14, Jin/world).
//
//   · THE HOME PLOT — a full-size floating island cut into a 9×9 garden grid. The corner 3×3 by the gate is yours; the rest is
//     under fold-mist until you buy it from GREGORY with grey matter, ring by ring as the grimoire fills (plot.ts).
//     ONE GATE: its face is the fold map. The Ather side shows the Wilds you have walked and your waymarks; Tab flips
//     to Athernyx, where the gate steps you out to a place on the continent. Walk off the edge and the fold brings
//     you back to the threshold.
//   · THE WILDS — the continent's land in the Ather's state (world/ather.md 09-07), one 1 km tile cut from the same
//     height map the coursers drive. A held waymark plants where you stand (click / E); standing at one, E opens the fold map too.
//
// The Ather revamp (no holds, Hollows + grey matter, the grimoire's tiers) is Alex's direction, logged [OPEN] in
// CANON_GAPS for Magii; UI copy stays plain until it is authored. Desktop: pointer lock + keys. Phone (11-15): shared/
// touch-controls (stick, drag-look, jump/slide/fire, context taps that press the same keys this page handles).

import { shopName } from '../business/gun-shop'   // M152 s2: the gun pill reads the shop's name casing
import { OwnerReady } from '../shared/owner-ready'
import { tuneAsked, tuneAllowed } from '../shared/tune-gate'
import { PerfGauge, PerfGaugeProbe } from '../shared/perf-gauge'   // M283: the owner's perf gauge (Backquote)
import { LoadScreen } from '../shared/load-screen'
import { ClickToPlayCard, markClickPlayed, useClickPlayed } from '../shared/click-to-play'   // BETA M515 s3: the plot's first-load card = the shared Hearth card (signed lark 12-09d)
import { ResumePill } from '../shared/resume-pill'   // BETA M537: the paused pill under the compass, off the talk/face band
import { loadMeter, hintFor, TILE_BYTES } from '../shared/load-progress'   // M187
import { outcomeOf } from '../shared/zone-champ'   // BETA M348 s5: a mate's outcome of a settlement's infection
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { subscribeVisit, currentVisit, isVisiting, startVisit, endVisit, noteVisit, shownOwned, lobbyZoneOf, visitVerdict, VISIT_ASK_MS, guestRefuses, snapMoglins, type PlotSnap } from './plot-visit'   // BETA M61
import { usePlotVisitNet } from './plot-visit-net'
import { usePartyBrew } from './party-brew-net'   // M57 s3b
import { BrewingPanel } from './brewing-panel'
import { FURNITURE } from './furniture'
import { AnemonyxIfHere, anemonyxPick, anemonyxHere, meetToday } from './anemonyx-view'   // M76 s2
import { Chordstone } from './chordstone-view'   // M188 s2
import { GreenDressing } from './green-view'   // BETA M208: the Centre Green, dressed
import { FavOnGreen } from './manamal-fav-view'   // BETA M273 s2: the keeper's fav Mana'mal idles on the Green
import { SwimmerView, type SwimAt } from '../shared/swimmer-view'   // BETA M273 s4: the picked swimmer tows / carries the keeper in water
import { BlobShadows } from '../shared/blob-shadows-view'   // BETA M286 s1: one soft disc under every body, one draw call
import type { SwimmerDef } from '../shared/swimmer'
import { WorkroomIdlers } from './workroom-idlers-view'   // BETA M273 s3: Sporeling/Sporehound by the alchemy table, Dustwhisker/Tuskroot in the Farm
import { ChordstonePanel } from './chordstone-panel'
import { CHORDSTONE, CHORDSTONE_H, CHORDSTONE_R } from './chordstone'
import { useBook, getPots } from './spirit-panels'
import { seenCount } from './grimoire-book'
import type { AlcStation } from './alchemy-set'
import { useParty, storedParty } from '@/lib/party'
import { selfPlayerId } from '../../play3d/multiplayer'
import { clusterFrame, relQuarter, type Quarter } from './cluster'
import { openZoneFor } from './glade-room'   // BETA M275 s1: chord mates see each other in the Glade
import { clusterParty, toCluster, fromCluster, mergeLanding, plotRoom, sameCluster, besideHost, type Pose as RoomPose } from './cluster-room'   // BETA M262 s2: one room per cluster
import { guestLanding, freeLanding, quarterLanding, type Seat, type Spot } from './green-landing'   // M208 s2: four landing spots on the Green
import { setLobbyZone, setVisitHandler, hostHome, hostRoom } from '../shared/play-together'
import { chordFull, visitRefusal } from '../shared/chord'   // M217: a chord holds four; the fifth hears why
import { Canvas } from '@react-three/fiber'
import { ProgramKeeper } from './program-keeper-view'
import { GlLossGuard } from '../shared/gl-loss-guard'   // BETA M492: no white canvas after a context loss
import { WarmProxies } from './warm-proxies'
import { OpenHands, type OpenHandsApi } from '../shared/open-hands'
import { HeldRod } from '../shared/held-rod'   // M82 s2: the rinstick in the mitt
import { ACTIONS, oneShot } from '../shared/fp-actions'
import { FpGun, fpGunAds, ADS_TIGHT, setLensVeil, lensVeilIdle, type FpGunApi } from '../shared/fp-gun'
import { RANGE_GUNS } from '../shared/gunplay'
import { ThirdPersonBody, dollAction, pullBack, newDrive, THIRD } from '../shared/third-person'
import { clipForLocal } from '../shared/keeper-clips'   // BETA M295: the doll's placeholder clips (the peers play the same)
import { Vector3, type Camera, type Scene, type WebGLRenderer } from 'three'
import { VoxelDayNight } from '../shared/day-night'
import { sunShadowWanted } from '../shared/sun-shadow-view'   // BETA M286 s4
import { terrainWorld } from '../terrain-world'
import { withPieces } from './dynamic-solids'
import { startDash, dashStep, DASH_EXIT_SPEED, type Dash, type DashWorld } from '../shared/lance-dash'   // M441: Pressure Lance's dash
import { withSolidWalls } from '../shared/solid-wall'   // M435: a standing SOLID line wall stops the walker
import { wildsStructures, setWildsPartBoxes, bodyBlocked } from './obstacles'   // M117 s3: Hollows steer round buildings, shots stop on walls
import { GateRings } from '../shared/gate-rings'
import { Walker, verbOf, type Loco } from './walker'
import {
  plotShape, plotHeightAt, mistWalls, THRESHOLD, HOME_LANDING, GATE, GREG, FALL_Y, REACH, squareAt, sqId, canBuy,
  loadGarden, saveGarden, freshGarden, type Garden,
} from './plot'
import { PlotScene } from './plot-scene'
import { HeldItem } from './held-item'
import { heldUse, placesFromHand, useLabel } from './held-use'
import { plotAlbumAt, plotEar, sorbzPlace, playlistOf, ALBUMS } from '../shared/sorbz'   // BETA M333
import { plotSorbz } from './sorbz-cradle'
// BETA M333: the plot's Sorbz, as the last music tick read it (the check's probe: window.__sorbz)
const sorbzNow: { album: string | null; ear: number; set: string | null } = { album: null, ear: 0, set: null }
for (const a of ALBUMS) for (const v of ['day', 'night']) registerPlaylist(`music-${sorbzPlace(a.id)}-${v}`, playlistOf(a))
if (typeof window !== 'undefined') (window as unknown as { __sorbz?: unknown }).__sorbz = { state: () => ({ ...sorbzNow }) }
import { WorkshopScene, WorkshopPanel, PlacingBar, BuildBar, usePlacingKeys, isPlacing, holdFromHand, useWorks, workWalls, workPrompt, currentWorks, currentBank, setWorks, openShut } from './workshop'
import { bankCount } from './garden-bank'
import { currentFarm, setFarm, currentWater, setWater, farmNow } from './farm-room'
import { farmsByRoom, withFarms } from './farmroom'
import { BuildPointer, stepBuildCam, useBuildMode, useBuildKeys, isBuilding, exitBuild } from './build-mode'
import { tick as villageTick, loadVillage, saveVillage } from './moglins'
import { workPickables, tableAt, type WorkNear } from './rooms'
import { callNearest, withLifts } from './lift'
import { ClusterScene } from './cluster-scene'
import { cycleLook, LookChip, setGroundPaint } from './ground-look'
import { setMapStreets } from './tile-picture'   // BETA M398 s1: the painted cities' streets on the maps
import { GroundCover, coverFromUrl, COVER_DEFAULT } from './ground-cover'
import { WildsBladeGrass } from './blade-grass-view'   // BETA M285: the blade-grass test patch (owner preview)
import { coverClear } from './cover-clear'
import { useOpenMultiplayer, RemoteKeepers, openNet, type OpenRoom } from '../shared/open-mp'
import { pickState, encodeState } from '../shared/mp-state'   // BETA M248: others see me jump
import { lastPunchAt } from '../shared/boop'
import { OpenSocial } from '../shared/play-together'
import { ClusterPanel, useCluster } from './cluster-panel'
import { clusterGained } from './cluster-poll'   // P1 11-30: a failed cluster poll is not a merge
import { clusterGround, mateWalls, mateAt, inMiddle, onPath, onMeadow } from './cluster'
import { WildsScene } from './wilds-scene'
import { buildTower, pickTowerSite, towerFromUrl, withTower, roofHole, towerSeedFromUrl, towerShapeFromUrl, towerFacadeFromUrl, type Tower } from './tower'   // M360 s1: ?tower=1 graybox tower (s8: &tseed= another seed)
import { roofOf, roofTerrain, type RoofZone } from '../shared/zone-roof'   // M360 s2: its roof = its own Hollow zone
import { TowerView } from './tower-view'
import { buildCrucible, crucibleAllowed, crucibleGround, crucibleFightTerrain, crucibleFightNodes, dropUnderCrucible, crucibleLift, crucibleSpawnPad, withCrucible, CRUCIBLE_SEED, type Crucible } from './crucible-map'   // BETA M493 s2: ?crucible=1 (owner) the Crucible's City floor graybox
import { crucibleDressFromUrl } from './crucible-dress'   // BETA M493 s10: cover + props (&cdress=0 = s9's bare graybox)
import { CrucibleView, CrucibleAir } from './crucible-view'
import { hudZoneOf, sayAllowed, placeNamesOn, minimapOf, drawsWilds, atherSkyOn, crucibleWhere, CRUCIBLE_AIR } from './crucible-zone'   // BETA M493 s9: the Crucible is its own zone
import { liveClockLine } from './crucible-airlock'   // BETA M493 s12: the airlock clock on the status line
import { setSayGate } from '../shared/hud-say'
import { InteriorPause } from '../shared/interior-pause'   // M520 s2b: the world sleeps under the Crucible lobby
import { CrucibleQueue } from './crucible-queue-view'   // BETA M493 s7: ?crucibleq=1 the queue panel (every keeper)
import { matchCode, matchParty, matchSearch } from './crucible-match'   // BETA M493 s6: the match room
import { crucibleSquads } from './crucible-squads'
import { buildCity, cityFromUrl, cityTerrain, withCity, cityFootprint, cityKeepOut, cityTowerSites, towersKeepOut, siteRect, CITY_TOWERS, type CityTowerSite, paintedLots, buildLotCity, releaseCity, onLot, lotCityFromUrl, LOT_CITY_SETTLEMENT_R, LOT_CITY_CHAMP_R, type City, type LotGrid } from './city'   // M360 s6: the graybox city round the tower (s7: its ground grows no Wilds tree)
import { pathKeepOut } from './ground-paint'   // M525: no Wilds tree on (or within 1.5 m of) a painted path
import { paintMarks, markGrid, markTowerSites, gateOffSquares, rectOnSquare, marksFromUrl, fillSquares, sqFillFromUrl, plazaRect, clearsOffPlazas, type PaintMarks } from './city-marks'   // BETA M360 s14: ?tower=1 = towers on Alex's square marks, buildings on his round spots
import { CityView } from './city-view'
import { pickLostGrounds, buildLostRuin, withLostGrounds, lostGroundsFromUrl, lostAtHub, lostGroundLabel, wakeRide, wakeAngle, awake, WAKE_MANA, type LostGround as LostSite, type LostRuin, type Wake } from './lost-grounds'   // M384 s1: ?lostgrounds=1
import { LostGroundsView } from './lost-grounds-view'
import { onCarnivalGround, carnivalTentAt, carnivalCentre, carnivalTentsLocal, carnivalSpokes, carnivalClashes, CARNIVAL_PLOTS, CARNIVAL_HUB, carnivalEventAt } from './carnival'   // M384 carnival s1: ?carnival=1
import { fairWeekNow, variantOf, nextOnPlot, FAIR_WEEK_UI, type FairWeek, type EventPlot } from './fair-events'   // M384 s2: the weekly rotation
import { CarnivalView, carnivalDrawn } from './carnival-view'
import { WILDS_RIM } from './wilds-rim'
import { wildsBase, ather2FromUrl, v2Spot } from './wilds-base'   // M396 s1: ?ather2=1 = the v2 Ather map
import { stageIdle } from '../shared/staged-mount'   // M44: the veil waits for staged pieces
import { FogCull } from '../shared/fog-cull-group'   // M293 s5
import { LingstonHall } from './lingston-hall'   // M228 s1: the Grand Exchange's trade hall (stand-in spot)
import { LINGSTON, LINGSTON_NAME, EXCHANGE_NAME, attendantAt, attendantSpots, onLingston, keptPoints, ATC, WEND, atcWorld } from './lingston'
import { ExchangeHallPanel } from './exchange-hall-panel'
import { HALL_TALK, counterName } from './exchange-hall-lines'
import { FoldMap, GregPanel, LANDING, type Dest } from './panels'
import { gregTalk } from './greg-talk'
import { tutStart, tutNode, grimoireGift, pedestalOwed, grimoireOwed, GRIMOIRE_AT, handGrimoire, seedPicked, SEEDS_REACT, bedGiven, type TutCursor } from './glade-greg-talk'   // M68 s2 (+ M123 s1 pedestalOwed; M282 s3 the seed bag, s4 the spirit bed)
import { drawSeedBag, type SeedSpot } from './seed-pick'   // M282 s3: Greg's seed bag
import { SeedPickPanel } from './seed-pick-view'
import { SEED_NAME } from './seed-items'
import { gardenCentre, dewbearLook, youngNow } from './glade-dewbears'   // M282 s3: the Spirits? branch looks at the Dewbears
import { armArrow } from '../shared/first-arrow'   // BETA M145: the first-time arrow at the grimoire's slot
import { useSpiritsDev } from './spirit-model'   // M123: Greg's grimoire hand-over for a legacy keeper (every keeper since s2)
import { loadTut, saveTut, freshTut, TUT_EVENT, gift as tutGift, allHeard, tessPacket, type Tut, type Gift as TutGift } from './glade-tutorial'
import { gardenOpen, foldOffered, foldNode, buyPick, FOLD_TEXT, type FoldStep } from './garden-fold'   // M71 s1: Greg folds the first garden
import { mapUnlock, mapToggleOpen } from './map-unlock'   // M403 s1: the fold map's toggle + places open in story order
import { friendStart, friendNode, nodeBeside, guideTalks, isGuideId, FRIEND_NAME, moglinPrompt, gregPrompt, GARDEN_FRIENDS, type FriendCursor, type GardenFriend, type Talker } from './glade-friend-talk'   // M68 s3a
import { line as gladeLine } from './glade-tutorial-lines'
import { endFirstSteps, peekFirstSteps, skipTried } from './glade-tutorial'   // M72: skipTried = the skip path's tool quests' try step
import { firstStepsHello } from './glade-greg-talk'
import { walkedTour, type Stop } from './glade-tutorial'   // M155: the guided tour
import { FIRST_STEPS_ID, firstStepsEntries, firstStepsUnderSpine, mapSpots, type FirstStepsWorld } from './first-steps'   // M146: the one opening quest
import { useFirstSteps, useGregMark } from './use-first-steps'
import { gregSpot, gladeSpots, GLADE } from './moonwell-glade'   // M30 part 2: Greg lives at the Glade
import { GladeLots } from './glade-lots-view'
import { padGround } from './glade-pads'   // M153 s1c-2
import { GladeCluster, gladeFolkDrawn } from './glade-cluster-view'   // M67 s1a: the closed Glade's keepers, Moglins, Greg's marker
import { GLADE_FRAME, GLADE_OWNED, GLADE_TILE, GLADE_ZONE_NAME, GLADE_GATE, gladeGateHopSpot, gladeNewbornSpot, gladeWhere, gregInGlade, gladeKeepers, gladeClusterSpot, GREG_E_REACH } from './glade-cluster'   // M40: the green, the five's lots + stations, Greg's jetty
import { whenGladePeopleKnown } from './glade-people'
import { gladeLayerGround, gladeLift, gladeFrame, gladeWaterAt } from './glade-layer'
import { useGladeLayer, GladeWater } from './glade-layer-view'   // M83 s2b: the Glade's published builder layer
import { zoneParts, zonePartBoxes, withZoneParts, publishedZones, zoneClearRects, zoneKeepOut } from './zone-parts'   // M84 s3: published zone builds (drawn + solid)
import { ZonePartsView } from './zone-parts-view'
import { sceneryPlaced, sceneryBoxes, wildsPublishedProps } from './scenery'   // M153 s1a: the Glade's published scenery (drawn + solid); M85 s1 the Wilds'
import { SceneryView } from './scenery-view'
import { drawR, drawMul } from './draw-range'   // M293; M310 s2: the tier's ring + fog reach, read live
import { useGreenLayer } from './green-layer-view'   // M272 s1b: the home Green's published scenery (Creative map 'green'); M367 s2 + its paint
import { isNode } from '../../world/builder-props'
import { gladeNodes, WILDS_NODE, withOttoStone, OTTO_STONE_ID } from './glade-nodes'   // M153 s1b: the Glade's tutorial nodes (M504: + Otto's stone)
import { wildSpots, shoreSpots, placedSpots, nightbeadSpots, NIGHTBEAD_CANOPY, FORAGE_REGROW_MS, type ForageSpot } from './forage'   // M241: wild Moonberry + Firewort; M261: + Sunfruit, Stonemelon, shore Moonberry
import { ForageView, pickForage, foragePrompt, bushProps, getPicks, setPicks } from './forage-view'
import { isPicked as foragePicked } from './forage'
import { isKeeperNode } from './keeper-nodes'
import { GladeNodesView } from './glade-nodes-view'
import { zoneDoor, zoneUse, zonePrompt, zoneSay, homeTalk, type ZoneUse } from './zone-tags'   // M114 s2: a published zone's tag = one E point
import { ShopPanel } from '../business/shop-panel'   // M114 s2: a Shop zone opens its storefront's own panel
import { useLedger } from '../trade-ui'
import { loadSpot, saveSpot, clearSpot, makeSpot, resumeFrom, gateHopLoad } from './last-spot'   // where you were (a reload in the Wilds resumes there)
import { GladeGreg, type GregTourState, type GregLive, type GregEscort } from './glade-greg'
import { walkPlan, gladeTalkPick, walkQuest, walkEndsAtDone } from './greg-walk'   // BETA M554: Greg walks the newborn to Bonn (s7: + who E talks to round Bonn)
import { gregWalkPlaces, walkFree, nearestFree } from './greg-walk-places'
import { WALK_LINES, WALK_SPEAKER, WALK_SETOFF, type WalkTrigger } from './greg-walk-lines'
import { biomeGround } from './hollow-goop'   // M34: what a Hollow's sheen borrows
import { tourStops, giveGloveWord, TABLE_STOP, TABLE_KEEPER, GLOVE_GIVE, TOUR_NEXT, TOUR_SKIP, TOUR_DONE } from './greg-tour'
import { GregModel } from '../shared/greg-model'
import { getLoadout, setLoadout } from '../shared/loadout'
import { setTalkAt, clearTalkAt } from '../shared/npc-face'   // M282 s4: Greg faces the keeper while his box is on the HUD
import { TalkBubble, TalkBox, TalkChoices, type TalkNode } from '../shared/npc-talk'   // M282 s4: + TalkBox (Greg's box on the HUD during the Dewbear turn)
import { GregWildsMap } from './greg-wilds-map'   // M236: Greg's Wilds map
import { gregMapCutscene, GREG_MAP_PANEL, GREG_MAP_CUTSCENE, GREG_PLATE } from './greg-map-cutscene'   // M251 s3a: ...as a cutscene
import { useCutscene } from '../shared/cutscene-overlay'
import { SCRIPT, cutsceneAt, currentBeat, guideHere, seedTutAt, type Ctx as TutCtx, type Target as TutTarget } from './tutorial-script'   // M251 s2: the tutorial director
import { WalkLayer, useWalkStep } from './walk-layer'   // M351 s1: the guided walkthrough's lock-step (walkthrough.ts)
import { walkNext, walkCalm, afterLine, WALK_BLOCKS, type WalkBlockId } from './walkthrough'   // M351 s2: W6-W12's triggers
import { getKeymap, keyFor, keyName } from '../shared/keymap'   // M351: Morel's F line names the bound skin key
import { setTutGuide, useTutGuide, tutGuide, markDrawn, TUT_OFF } from '../shared/tut-guide'
import { getArrows, retireArrow, pinArrow } from '../shared/first-arrow'
import { setBigOneNode } from './champion'
/** the director's cutscenes by id (one start path: tutorial-script.ts beat.cutscene) */
const CUTSCENE_OF: Readonly<Record<string, typeof gregMapCutscene>> = { [GREG_MAP_CUTSCENE]: gregMapCutscene }
import { atherNodesTitle, atherNodesNote } from './ather-nodes-line'   // SIGNED 11-28a
import { useIsOwner } from '@/app/_components/useIsOwner'
import { ANSWERS } from './greg-talk'
import type { GregMapStage } from './greg-map'
import { gemsGiven, markGemsGiven, stageOf, gregsGems, errandEntries, birthSeat } from '../business/errand'
import { skillPointerEntries } from '../business/skill-pointers'
import { SEATS } from '../business/letters'
import { useBirth } from '../birth-gate'
import { CAST_KEY } from '../shared/casting'
import { useCasts } from '../shared/use-casts'
import { pickAnchor, startReel, stepReel, releaseReel, type Reel as GrappleReel } from '../shared/grapple'   // BETA M440: Tidal Arms reels the keeper
import { GrappleLine, GRAPPLE_LINE } from '../shared/grapple-line'
import { grappleOf, savedMoveFx } from '../shared/move-fx'
import { type CastSpec } from '../../play3d/cast'
import type { CastHit } from './combat-casts'
import { useLoadout } from '../shared/loadout'
import { pitstopsUnlocked, type PlaceLike, type Pitstop } from '../continent/pitstops'
import { mapDoors, runeHoldOpen } from './map-doors'   // M181: Rune Hold's door waits for its unlock
import { tileCentreWorld, BIOME, BIOME_NAME, type Wilds, type Tree, type Crystal } from './wilds'
import { loadIndex, makeWorld, stream, releaseTo, releasesAt, tileOf, zonesOf, wanted, TILE_M, WILDS_RELEASE_MS, type WildsWorld } from './wilds-world'
import { makeVoids, FALL_LIP, type VoidField } from './wilds-voids'
import { ensureEdits, voidEditsLive, zonesJsonLive, propsJsonLive, groundPaintLive, districtEditsLive } from './wilds-edits'   // M104: the void brush layer
import { startFall, stepFall, type FallState } from './void-fall'
import { loadNetwork, clearing, roadField, settlementAt, SEASON, tentLabel, FAIR_NAME, CONTEST_LABEL, type Network, type Settlement, type ClashLevel } from './network'
import { SmashPanel } from './smash-panel'   // M233 s1
import { DashPanel } from './dash-panel'   // M233 s2
import { ClashPanel } from './clash-panel'   // M233 s3
import { useFolkTalk } from './use-folk-talk'
import { useSpiritTalk, feedSpirit, type SpiritTalkState } from './spirit-talk'   // M109 s1: E at a garden spirit (owner + ?spirits=3d)
import { setGardenGround } from './garden-follow'   // M126: what a following spirit may walk in the garden
import { liveSpirits, spiritLive, setKeeperAt, followIds, spiritPickR } from './spirit-follow'
import { FOLLOW_E_REACH } from '../shared/follow-roam'
import { inParty } from './spirit-party'   // M118 s1: party spirits walking with the keeper grow from her fights
import { fightExp } from './spirit-stats'
import { GROWTH, grownLine } from './spirit-growth'
import { TRAIN_UI } from './training-lines'
import { speciesOf } from './seed-items'
import { SPECIES_NAMES } from '../../spirits/spirit'
import { useMeleeReady, lastSwingAt, lastSwingAction } from './melee-view'
import { reportAway } from './away-report'
import { folkOf } from './settlement-folk'   // M84 s3b: a Wilds Home zone's resident -> their settlement's talk
import { TilePaths, Settlements, folkDrawn, stallDrawn, gleanerPost, FirstSettlement, campDrawn } from './network-scene'
import { CAMP_POSTS, burrfolkOf as burrOf, idleDue, BURRFOLK_BARKS as BURR_BARKS } from './burrfolk'   // M112 s3: the camp's stalls + idle bark
import { SETTLERS, settlerAt, speakerOf, inSettlement, settlerStart, settlerNode, pickTarget, m70Down, m70Quest, M70_GIFT, SETTLEMENT, type SettlerId, type SettlerCursor } from './first-settlement'   // M70 s1
import { angelicaTalks, deskOpen, angelicaStart, angelicaNode, bottleToHand, brewed, sideQuest, M70SIDE_TEXT, ALC_SET_ITEMS, ANGELICA_DESK, type AngelicaCursor } from './m70-alchemist'   // M70 s3
import { AngelicaDeskPanel, sideItemName, haveOf } from './m70-desk-panel'   // M70 s3
import { GLEANER_POST, GLEANER_POST_R, BURR_CAMP, CAMP_LABEL } from './gleaner'   // M112 s2
import { aimPick, lookDir, type Pickable } from '../shared/aim-pick'
import { MOGLIN_HEIGHT } from '../shared/moglin-model'
import { useInfections } from './use-infection'   // M128 s1
import { infectNodes, NO_NODES, infectedGround, championSpot } from './infection'
import { allGates, gateArrival, withCleared, champTowerSite, BRIGHTSTEAD_TOWER_AT, CHAMP_TOWER_SIZE, BRIGHTSTEAD_PLAZA_TOWER, plazaTowerClear, plazaTowerFromUrl } from './settlement-gates'   // BETA M399 s2: Greg's portal -> Brightstead's gate; s3: a settlement's gate opens when its Hollows are cleared
import { loadCleared, saveCleared } from './settlement-gates-save'   // BETA M399 s3
import { GATE_REFUSED } from './settlement-gate-words'
import { SettlementGateView } from './settlement-gate-view'
import { infectId, INFECT_R } from './infect-id'
import { guestInfection, guestMap } from './guest-wilds'   // M156 s2
import { useGuestWilds } from './use-guest-wilds'
import { builtFolkSpots, settlementSolids } from './settlement-lots'
import { live as liveSolids } from './dynamic-solids'
import { canPlant, plant, lift, loadWaymarks, loadAllWaymarks, saveWaymarks, setStranded, activeWaymarks, strandedOn, biomeSampler, groundOf, canTravel, isLit, lastLit, WAY_TEXT, besideStone, plantSpot, GREG_WAYMARK, MAX_WAYMARKS, type Waymark, type PlantVerdict } from './waymarks'
import { loadFog, saveFog, reveal, isRevealed, type Fog } from './explored'
import { fogDriftOn, seedFog } from './fog-drift'   // BETA M398 s2
import { WildsSpirits, useSpiritFight } from './wilds-spirits'   // M127 s1
import { useShareTrio, RemoteSpirits } from './remote-spirits'   // M259 s1: every keeper's spirits on everyone's screen
import { CombatLayer, type CombatHud, type SightLink } from './combat-layer'
import { canReload, type CombatEvent, type Terrain } from './combat'
import { ownerOf, nodeRegions, GAME_DAY_MS, SUB, type WildsNode } from './nodes'
import { hasSpread, loadSpread, saveSpread, loadSkew, saveSkew, type SpreadState } from './spread'
import { useClusterLedger } from './use-cluster-ledger'   // BETA M161: a cluster shares the Wilds and the clue count
import { fuseZones, mergeRegions } from './zones'
import { CITIES as BAKED_CITIES, districtIdAt, migrateZones, rollCreep, type ZoneState, type City as DCity } from './districts'   // BETA M445 s2: DISTRICTS ARE THE ZONES (Alex 12-05)
import { cityPlaceStep, cityName, cityBuiltFields, groundToastStep, type BuiltField, type GroundToast } from './city-place'   // BETA M527: a city's own name on the message line; s2 its built bound + the ground toast's hysteresis
import { applyDistrictEdits, type DistrictEdits } from './district-edits'   // BETA M445 s3: Alex's published district lines over the proposal
import { zoneModel, cleanOf, downAt, absorb, greyAt, settlementLedgerNode, districtFirst, loadZones, saveZones } from './district-wire'
import { loadMap, saveMap, freshMap, startRule, toZones, ZONE_RULE, areaState, uncover, tend, firstLook, changes, growLine, clearLine, firstLine, type SpreadMap, type AreaState } from './spread-map'   // M70 s2
import { TouchControls, type TouchAction } from '../shared/touch-controls'
import { isTouchOnly, pressKey, touch } from '../shared/touch'
import { PadBridge, usePadKind, usePadGlyph, padPrompt } from '../shared/pad-bridge'
import { BoopLayer } from './boop-layer'   // M232
import { useMenuLock } from '../shared/menu-lock'
import { lockPointer } from '../shared/mouse-look'   // BETA M459 s1: raw mouse
import { BirthGate, BirthBackdrop, useBirthGateUp, useBirthRitualUp, BORN_EVENT } from '../birth-gate'
import { spineRoute, spineFlagOn, getSpine, putSpine, useSpine, setSpineSpot, spineSpot, useSpineGuide, spineJump, spineKeeperName, setSpineAway, spineNow } from '../shared/spine-store'
import { gateUse, gatesNear, wildsWayBack, GATE_PICK_R, GATE_PICK_H } from './gate-way-back'   // BETA M399 FIX: the way back from Brightstead
import { inAtc, openAtcMap, WEND_FRONT, wendT7Start, wendT7Node, hallHello, finishAtc, atcLanding, wendSale } from './spine-atc'   // BETA M402 s7: act 7, Lingston
import { onSale } from './exchange-sale'   // BETA M402 s7b
import { MAP_LINGSTON, ATC_QUEST } from '../shared/spine-atc-lines'   // BETA M402 s7   // BETA M402 s1 (+ s6: act 6's fold, the garden pieces, ?spinejump)
import { spineFoldStart, spineFoldNode, spineFoldPay, FOLD_GIFT, PIECE_REACH, type SFoldCursor } from './spine-fold'   // BETA M402 s6
import { PIECES, advance as spineAdvance, giveFoldGifts, heardFoldClose, reachPiece, spineQuest } from '../shared/spine'   // BETA M402 s6; M536 spineQuest
import { SpineQuestLine } from '../shared/quest-line'   // BETA M536
import { objectiveLift } from '../shared/hud-prompt'   // BETA M536
import { teachPadSpots, type PadId, type PadSpot } from './glade-teach-pads'   // BETA M404 s1: the Glade pads (?spine=1)
import { spineGregStart, spineGregNode, type SGregCursor } from './spine-greg'   // BETA M402 s4: act 4 at Greg (T11-T14, the split)
import { throughGate, chooseSplit, spineLeadsGuide } from '../shared/spine'   // BETA M402 s4 (+ s8d spineLeadsGuide)
import { heardWelcome } from './glade-tutorial'   // BETA M402 s4: "Lead on." hands into the live Beat 1 hub
import { GladeTeachPads, GladePadPanel, gpadPrompt } from './glade-teach-pads-view'
import { loadPads } from './glade-teach-pads-view'   // BETA M402 s5: Otto's pad done = the tour's end (read-only)
import { padVisited } from './glade-teach-pads'   // M404 s5: Otto's teach line heard = the Smith pad visited (ruling A)
import { tourDone } from './glade-tutorial'
import { champEnter, heardAsk, reachDoor, reachRoof, fellBigOne, heardBack, champTowerOn, brightsteadGo, champTowerSeed, onTowerRoof, doorSpot, topSpot, spineChampStart, spineChampNode, type SChampCursor } from './spine-champion'   // BETA M402 s5: act 5, Brightstead's tower
import { MAP_BRIGHTSTEAD, QUEST_FIND, QUEST_CLIMB, QUEST_DEFEAT, QUEST_BACK, ZONE_CLEARED, GROUND_CLEAR } from '../shared/spine-champion-lines'
import { openMapPlace } from './map-unlock'
import { saveOwner } from '@/lib/save-slot'
import { gladePeople } from './glade-cluster'
import { isRoom } from '../../world/builder-props'
import { MorelBubble } from '../shared/morel-bubble'   // BETA M33: the glove's gem speaks (ammo)
import { markMet } from '../shared/met'
import { morelAtNode, useMorelHints } from '../shared/morel-hints'   // BETA M33 S2: stuck hints on the errand
import { OpenOptions, useOptionsKeys, useOptionsOpen, setOptionsOpen, escForOptions, isOptionsOpen } from '../options'
import { useInv, setInv, getInv, hotbarEntries } from '../shared/bag'
import { DeathPack, fallAndDrop, packLying } from './death-pack'
import { withDewls } from './dewl'   // M159
import { dropLoot, lootSpots, pilesOf } from './ground-loot'   // BETA M141
import { GroundLoot } from './ground-loot-view'
import { WaymarkGhost } from './waymark-ghost'   // M147
import { useOpeningChain, useChain, chainDeath, chainGateOpen, chainFlip } from '../shared/opening-chain-store'   // BETA M73: Ather to Nyx
import { flipPulse, runeHoldPulse } from '../shared/opening-chain'
import { CloudReefs, CloudDeck, HorizonRing } from '../shared/cloud-edge'
import { wildsReefPuffs, deckSquares } from './edge-clouds'
import { STOWED, HOLD_MS, tapR, holdR, selectSlot, equipSlot, heldOf, litSlot, settle, weapons, drawOnArrival, type Stance } from '../shared/stance'
import { heldGunMove, heldGunWalk } from '../shared/held-gun-move'   // M93 s5: a sigil's mobility while a gun is out; M369: its Handling in the sights
import { runAtFor } from '../shared/run-pose'   // M369: the held gun's low ready while sprinting
import { ensureBasicTools, type EquippedTools } from '../../engine/tools'
import { xpForSkillLevel, type SkillSet } from '../../engine/skills'
import { PackMenu, PACK_KEYS, type PackTab } from '../pack'
import { QuestGuide } from '../quest-guide'
import { useJournal, postEntries, questMarks } from '../shared/journal'
import { give, take, itemDef, countOf, NO_BAIT_LINE } from '../shared/inventory'
import { momentsOf, type HudTipId } from '../shared/hud-tips'   // BETA M540: the old first-load hints as first-view moment tips
import { isDish } from './cooking'
import { DISH_UI, handFeedOf } from './spirit-dishes'   // M234 s2: food feeds spirits, potions heal keepers
import { loadTools, saveTools, easeOf, xpOf, TOOLS_EVENT } from './rinsticks'
import { edgeDial, wearEdge, EDGE_TEXT, EDGE_CALL_MS } from './edges'   // BETA M134 s1 · M417
import { useRinQuest, fennelTalk, FENNEL_NAME } from './use-rinquest'
import { noStickLine, hasStick, fennelHere } from './rinquest'
import { Fennel, fennelSpot, FENNEL_HEAD } from './fennel'
import { useGladeFennel, FENNEL_FOLK_ID } from './glade-fennel-view'
import { IdleMoglins, idleDrawn, useIdleTalk } from './moglins-idle-view'   // P1 11-23
import type { IdleScreen } from './moglins-idle'   // M68 s3b: Fennel's talk in the Glade
import type { FennelCursor } from './glade-fennel-talk'
import { MoonwellPool } from './moonwell-quest'
import { frameStats } from '../shared/keeper-look'
import { getLook } from '../shared/look-store'
import { rungOf, bonusXp } from './focuses'
import { isPotion, drink, buffOn, loadBuffs, saveBuffs, BUFF_NAME, STARLIGHT_XP, WISDOM_XP, flowMult, type Buffs, type BuffId } from './alchemy'
import { BAIT, rollRinn, type Rinn } from './rinning'
import { RinningFX, type RinningApi } from '../shared/rinning-fx'
import type { Reel } from '../shared/reel'
import { ReelBar } from '../shared/reel-bar'
import { play as sfx } from '../shared/sfx'
import { genericPanelSound } from '../shared/ui-sounds'   // M339
import { setMusicScene, stopMusic, registerPlaylist, placeHasMusic } from '../shared/music'   // M298 s2: streamed area music
import { fightOn, bossOn, musicPlaceOf } from '../shared/music-scene'   // M518: a champion is a fight (the boss cue); M519: shop / Crucible loops
/** the Wilds' water surface (the rinning float rides it) */
const WILDS_WATER_Y = 0.02
import { nodePrompt } from './node-prompt'   // M446
import { prunePlan, pruneCommit, pruneCheck, regrowIn as treeRegrow, startShake, openSkills, openLevel, addOpenXp, setOpenXpMult, TREE_NAME, ZONE_NAME, type Zone as WildsZone } from './forestry'
import { ForestryFX, type Aim, type ForestryFx } from './forestry-fx'
import { ProspectingFX, crystalCentre, type CrystalAim, type ProspectFx } from './prospecting-fx'
import { subscribeCompanion, takeJoined, perkLabel, perkBonus } from '../shared/companion'
import { nodeEffOf, NODE_EFF_COLOR, type NodeEff } from './node-eff'   // M352: the node nametag's mana colour
import { nodeAskLine, NODE_ASK_GO, NODE_ASK_BACK } from './lines-01b'   // M352 s1b: lark 12-01b
import { HearthFrame, HearthButton } from '../../ui/hearth'
import { _forceSeepRoll, _forceKeepstoneRoll, minePlan, mineCommit, mineCheck, regrowIn as crystalRegrow, CRYSTAL_NAME, CRYSTAL_ITEM, TIER as CRYSTAL_TIER, crystalDial as crystalDialOf, type CrystalKind } from './prospecting'
import { beginWork, stepWork, finishWork, saveWork, workOf, manaLeft, manaShown, type Work } from './channel'
import { TREE_DIAL, HOLD_RANGE, PULSE_GAP_MS, manaNeed, skillDial } from './gather-dials'
import { GatherBar, type GatherView } from './gather-bar'
import { ChannelFocus, focusAt, freshFocus, type FocusState } from './channel-fx'
import { GatherTether, type TetherApi } from './gather-tether'
import { GameHud, useGameHudSize, hudSay, type CompassMark, type CompassPose, type Mana } from '../shared/game-hud'
import { useWaypoints, waypointMarks } from '../shared/waypoints'   // BETA M399 s1
import { hudSayHeld } from '../shared/hud-say'   // M402 s8
import { subscribeXp } from '../shared/xp-feed'
import { knowsKind, nodeNameAt, learnDial, learnYield, learnedBetween, learnName, teacherLinesBetween, TEACHER, LEARN_TEXT } from './prospect-learn'   // M501 s4: learn the trade
import { morelMessage } from '../shared/morel-ping'   // M501 s6: Otto's milestone lines come as a text through Morel
import { ECON, potionCdLeft, potionWaitLine, RELOAD_DRY_LINE } from '../shared/vitals-economy'
import { useSkinCharge, type SkinPool } from '../shared/use-skin-charge'
import { SKIN_HOLDS } from '../shared/touch-controls'
import { AtherMiniMap } from './minimap'
import { CrucibleMiniMap } from './crucible-minimap-view'   // BETA M493 s11
import { ThroneCue } from './crucible-throne-cue'   // BETA M493 s13c: the guards' turn, on the screen
import { PartyPings, pingMarks } from '../shared/party-ping-view'   // BETA M347 s1: party pings
import { MendOrbs } from '../shared/mend-orbs-view'   // BETA M434: Mend's heal drops as orbs the chord can take
import { BubbleView } from '../shared/bubble-view'   // BETA M451: Threshold's bubble on a keeper
import { setAimSource } from '../shared/party-ping'   // BETA M364 s1: aim pings land on gather nodes
import { nodeAimBalls, spiritAimBalls } from './aim-sources'
import type { SkinVitals } from '../../ui/hearth-hud'
const aimDirV = new Vector3()   // M60: the camera's forward, reused every frame


// M67 s1a: 'glade' = the closed tutorial cluster a newborn opens their eyes in (glade-cluster.ts); its one way out is the gate
type Zone = { kind: 'plot' } | { kind: 'wilds'; tile: string } | { kind: 'glade' }
type Spawn = { x: number; z: number; yaw: number }
/** the Wilds' safe ground round the arrival: where the Glade's green stood until M67 s1b-2 (30.75 m north of Greg's waymark) */
const WILDS_SAFE = { x: GREG_WAYMARK.x, z: GREG_WAYMARK.z - 30.75, r: 50 }
const gregAt = gregSpot()   // at load only (gregLive's first frame); M153 s1c-1: anything later asks gregSpot(). BETA M30 part 2: where Gregory sits (Moonwell Glade); the plot keeps only its old anchor numbers (plot.ts GREG)
type Panel = null | { kind: 'smash' } | { kind: 'dash' } | { kind: 'clash'; tier: ClashLevel; tent: number } | { kind: 'map'; view: 'ather' | 'athernyx'; travel: boolean } | { kind: 'greg' } | { kind: 'talk'; step: number } | { kind: 'pack'; tab: PackTab } | { kind: 'cluster' } | { kind: 'work'; near: WorkNear } | { kind: 'folk'; s: Settlement } | { kind: 'fennel'; page: number } | { kind: 'brew'; station: AlcStation } | { kind: 'friend'; c: FriendCursor } | { kind: 'gfennel'; c: FennelCursor } | { kind: 'idlemog'; c: { id: string; screen: IdleScreen } } | { kind: 'spirit'; c: SpiritTalkState } | { kind: 'shop'; id: string } | { kind: 'settler'; c: SettlerCursor | AngelicaCursor } | { kind: 'adesk' } | { kind: 'chordstone' } | { kind: 'hall'; i: number } | { kind: 'wend7'; step: number } | { kind: 'exchange'; tab: 'offers' | 'search' | 'mine' } | { kind: 'nodeask'; node: 'tree' | 'crystal'; id: string; name: string; unknown?: boolean } | { kind: 'gpad'; pad: PadId }
  | { kind: 'seedpick'; bag: SeedSpot[] }   // M282 s3: Greg's seed bag, the pick panel
type Near = null | { kind: 'gate'; id?: string } | { kind: 'greg' } | { kind: 'friend'; f: GardenFriend } | { kind: 'fennel' } | { kind: 'gfennel' } | { kind: 'idlemog'; id: string; name: string } | { kind: 'anemonyx' } | { kind: 'work'; near: WorkNear } | { kind: 'waymark'; w: Waymark; own: boolean } | { kind: 'folk'; s: Settlement; id?: string } | { kind: 'spirit'; id: string; name: string } | { kind: 'zone'; u: ZoneUse } | { kind: 'forage'; s: ForageSpot } | { kind: 'settler'; id: SettlerId; name: string } | { kind: 'adesk' } | { kind: 'chordstone' } | { kind: 'gpad'; pad: PadId }

// ★ held until the save owner is known (shared/owner-ready.tsx: the 11-18 'rooms vanished on refresh' fix)
/** M61: a mate's island alone on the Green (the frame nobody is linked into) */
const SOLO_FRAME = clusterFrame(null, [])
/** M208 s2: a ?visit link's host, kept across the one cloud-adoption reload (sessionStorage, this tab only) */
const VISIT_LINK_KEY = 'ather:visit:link'
const gladeFriendsAt = () => gladeKeepers().filter((k): k is typeof k & { id: GardenFriend } => (GARDEN_FRIENDS as readonly string[]).includes(k.id))   // M68 s3a: Otto, Tess, Bonn
/** M155: where someone of the tour stands now, as drawn (a Moglin: their placed spot until the Glade is drawn) */
const gladeTalkerAt = (f: Talker): { x: number; z: number } | null => isGuideId(f) ? gladeFolkDrawn.find(k => k.id === `${GLADE.id}:${f}`) ?? gladeClusterSpot(`${GLADE.id}:${f}`) : gladeFriendsAt().find(k => k.id === f) ?? null
/** M70 s3: may Angelica talk / does her Desk work now (re-read with the journal, every 3 s and after a talk) */
const m70sideNow = { angelica: false, desk: false }
const VISIT_WAIT_MS = 45_000   // M61 s3: a backstop for a socket that never relays; the real give-up counts asks (plot-visit GIVE_UP_ASKS)
/** M61: who you are visiting, and the way home (game-UI rule: text on a plate, never raw on the scene) */
function VisitPill({ name, ready, onHome }: { name: string; ready: boolean; onHome: () => void }) {
  return (
    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[30] pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-lg"
      style={{ background: 'linear-gradient(#f3e6c8, #e6d3ab)', border: '2px solid #6b4a2e', boxShadow: '0 1px 4px rgba(0,0,0,.45)', color: '#3a2716', font: '700 12px ui-sans-serif, system-ui, sans-serif' }} data-visit-pill>
      <span>{ready ? `Visiting ${name}'s plot` : `Walking over to ${name}'s plot…`}</span>
      <button onClick={onHome} className="hk-btn px-2 py-0.5 text-[11px]" data-act="visit-home">Home (H)</button>
    </div>
  )
}
/** M61 s3: the host's side: who is on your plot, and a way to send each one home */
function GuestsPill({ guests, onSend }: { guests: { id: string; name: string }[]; onSend: (id: string) => void }) {
  if (!guests.length) return null
  return (
    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[30] pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3 py-1 rounded-lg max-w-[92vw]"
      style={{ background: 'linear-gradient(#f3e6c8, #e6d3ab)', border: '2px solid #6b4a2e', boxShadow: '0 1px 4px rgba(0,0,0,.45)', color: '#3a2716', font: '700 12px ui-sans-serif, system-ui, sans-serif' }} data-guests-pill>
      <span>On your plot:</span>
      {guests.map(g => (
        <span key={g.id} className="flex items-center gap-1">
          <span>{g.name}</span>
          <button onClick={() => onSend(g.id)} className="hk-btn px-2 py-0.5 text-[11px]" data-act="send-home" data-guest={g.id}>Send home</button>
        </span>
      ))}
    </div>
  )
}
export default function AtherSlice() { return <OwnerReady><AtherSliceGame /></OwnerReady> }
/** M360 s1: the tower's site near Greg's waymark (the Wilds arrival), off the busy land (s7: read once, before the city clears it) */
function towerSiteOf(ww: WildsWorld): { x: number; z: number } {
  const o = ww.offsetOf(GREG_WAYMARK.tile), gx = o.x + GREG_WAYMARK.x, gz = o.z + GREG_WAYMARK.z
  const busy = (x: number, z: number, r: number) => ww.treesNear(x, z, r).length + ww.shape.solids(x - r, -1e3, z - r, x + r, 1e3, z + r).length
  return pickTowerSite(gx, gz, ww.heightAt, busy)
}
/** M396 s4 -> M438 s1 (Alex 12-05: his painted city IS Brightstead): the spine's act 5 tower site. v2: centred on the painted
 *  city's biggest square (settlement-gates champTowerSite); null until the tiles under it are loaded, so the tower never stands on
 *  half-streamed ground. The ?wilds1=1 fallback keeps the old site beside Greg (v1 has no Brightstead). */
function champSiteOf(ww: WildsWorld, net: Network | null): { x: number; z: number } | null {
  if (!ather2FromUrl(location.search)) return towerSiteOf(ww)
  if (!net) return null
  const s = champTowerSite(), m = CHAMP_TOWER_SIZE + 8
  const a = tileOf(s.x - 8, s.z - 8), b = tileOf(s.x + m, s.z + m)
  for (let ty = a.ty; ty <= b.ty; ty++) for (let tx = a.tx; tx <= b.tx; tx++) { const e = ww.at(tx, ty); if (e && !ww.loaded.has(e.name)) return null }
  return s
}
/** M445 s3: the cities as the game plays them = the baked proposal + the published layer's district edits (read after ensureEdits,
 *  which loadNetwork awaits before `net` exists; memoised on the layer's array so every reader shares one object) */
let citiesMemo: { e: DistrictEdits; c: readonly DCity[] } | null = null
let builtMemo: { gp: unknown; c: readonly DCity[]; f: Record<string, BuiltField> } | null = null   // BETA M527 s2: each city's built field, once per paint layer
const liveBuilt = (): Record<string, BuiltField> => { const gp = groundPaintLive(), c = liveCities(); if (builtMemo?.gp !== gp || builtMemo.c !== c) builtMemo = { gp, c, f: cityBuiltFields(c, gp) }; return builtMemo.f }
const liveCities = (): readonly DCity[] => { const e = districtEditsLive(); if (citiesMemo?.e !== e) citiesMemo = { e, c: applyDistrictEdits(BAKED_CITIES, e) }; return citiesMemo.c }
function AtherSliceGame() {
  const locked = useRef(false), frozen = useRef(false)
  const [isLocked, setLocked] = useState(false)
  const [isTouch, setIsTouch] = useState(false)
  const [introSeen, setIntroSeen] = useState(false)
  const [lockedOnce, setPlayed] = useState(false)   // locked once: after that an unlocked screen says 'click to resume', not the whole intro
  const clickPlayed = useClickPlayed()   // BETA M515 s3: the tab session's first click/lock (sessionStorage): the card shows once a session, on the plot or the continent
  const played = lockedOnce || clickPlayed
  useEffect(() => setIsTouch(isTouchOnly()), [])
  const padKind = usePadKind()   // M186: a controller in use hides the click-to-play card (a pad never takes pointer lock)
  const padGlyph = usePadGlyph()   // M186 s2: with a pad in hand the prompts name its button, not 'E'
  // BETA M539: the Rune Hold gate hop (?spinegate=1, spine act 4+) starts the page IN the Glade: no plot frame, no 'Your plot' first
  // (client-only: OwnerReady mounts this after the save owner is known, so window + the spine store are readable here)
  const [gateHop] = useState(() => typeof window !== 'undefined' && gateHopLoad(window.location.search, getSpine()?.act))
  const [zone, setZone] = useState<Zone>(() => (gateHop ? { kind: 'glade' } : { kind: 'plot' }))
  const [spawn, setSpawn] = useState<Spawn>(() => (gateHop ? gladeGateHopSpot() : HOME_LANDING))   // M208: load in on the Green at the gate; M545: a gate hop lands with the arch past Greg
  const [epoch, setEpoch] = useState(0)
  // THE WILDS, STREAMED (wilds-world.ts, Alex 11-15): `ww` is the whole continent's Wilds as one ground, its tiles
  // loading round you; `W` is the tile you stand in (the fold map, its borders). One space: first-wilds local = world.
  const [ww, setWw] = useState<WildsWorld | null>(null)
  const moreSites = useRef<CityTowerSite[]>([])   // M360 s13: the ?tower=1 city's other towers' sites, read with the first's
  const towerSite = useRef<{ x: number; z: number } | null>(null)   // M360 s7: ?tower=1's site, read before the city's trees went
  const champSite = useRef<{ x: number; z: number } | null>(null)   // M396 s4: the spine's act 5 tower site (Brightstead), read once
  const markSites = useRef<{ x: number; z: number; w: number; d: number }[]>([])   // M360 s15: the marks plan's tower sites (the plaza probe)
  const paintMarksRef = useRef<PaintMarks | null>(null)   // BETA M360 s14 (?tower=1, v2): Alex's painted marks (city-marks.ts), read at load
  const markTowers = useRef(new Map<string, Tower>())   // s14: each square's tower, built once the land under it is in, then kept
  const lotGrid = useRef<LotGrid | null>(null)   // BETA M502 s1 (?city=1): Brightstead's painted-lot grid, read from the published paint at load
  // M24 the sea turns to cloud past the map: reef layout off the tile INDEX (not what is loaded), so it never flickers as tiles stream
  const reefLayout = useCallback((cx: number, cz: number) => (ww ? wildsReefPuffs(cx, cz, (tx, ty) => ww.at(tx, ty)?.land ?? 0, WILDS_WATER_Y, TILE_M) : []), [ww])
  const deckLayout = useCallback((cx: number, cz: number) => (ww ? deckSquares(cx, cz, (tx, ty) => !!ww.at(tx, ty), TILE_M) : []), [ww])
  const [wrev, setWrev] = useState(0)
  const [hereTile, setHereTile] = useState('first-wilds')
  const W: Wilds | null = ww?.loaded.get(hereTile) ?? null
  const streamAt = useCallback(async (x: number, z: number) => { if (ww && await stream(ww, x, z)) setWrev(ww.rev) }, [ww])
  const [fog, setFog] = useState<Fog | null>(null)
  const [waymarks, setWaymarks] = useState<Waymark[]>([])
  const [garden, setGarden] = useState<Garden>(freshGarden)
  const spiritFight = useSpiritFight()   // M127: every keeper since 11-24
  const book = useBook(), pagesNow = garden.pages + seenCount(book)   // M76: bloomed spirits fill the grimoire; garden.pages = older grants
  const [panel, setPanel] = useState<Panel>(null)
  // M36 (Alex 11-19 'yes wire the page.tsx sfx hooks'): a panel opening / closing swishes; any button tap ticks. Only yay sounds play.
  // M339: a panel with its OWN open / close sound (the bag, a shop, the map: played where it mounts) skips the generic one, and
  //   a button inside [data-sfx-own] (a bag slot, a Buy, a creator chip...) makes its own sound instead of the tap
  const panelWas = useRef<string | null>(null)
  useEffect(() => { const k = panel?.kind ?? null, was = panelWas.current; panelWas.current = k; if (!k === !was) return; const own = genericPanelSound(k, was); if (own) sfx(own) }, [panel])
  useEffect(() => { const tap = (e: PointerEvent) => { const t = e.target as Element | null; if (t?.closest?.('button') && !t.closest('[data-sfx-own]')) sfx('ui-tap') }; document.addEventListener('pointerdown', tap, true); return () => document.removeEventListener('pointerdown', tap, true) }, [])   // pointerdown: some buttons act (and unmount) on press, so a click never lands
  // BETA M32: Greg's walking tour (greg-tour.ts). Not a panel: the keeper walks along with him; only a stop's talk freezes them.
  const [tour, setTour] = useState<GregTourState | null>(null)
  const tourRef = useRef(tour); tourRef.current = tour
  const gregLive = useRef<GregLive>({ x: gregAt.x, z: gregAt.z, seated: true })   // where Greg is NOW (glade-greg.tsx writes it)
  const [prompt, setPrompt] = useState<string | null>(null)
  const [moments, setMoments] = useState<HudTipId[]>([])   // BETA M540: the first-view MOMENT tips this keeper is at now (shared/hud-tips.ts)
  const bagBase = useRef<number | null>(null)   // M540: the bag's item count at the first HUD tick; more than it = something landed (the bag tip)
  const [promptEff, setPromptEff] = useState<NodeEff | null>(null), nodeLineRef = useRef<{ text: string; eff: NodeEff } | null>(null)   // M352
  const [toast, setToast] = useState<string | null>(null)
  // a Mana'mal companion joins at a skill's 15 / 100 (shared/companion.ts): say so, including any met before this page loaded.
  //   hudSay straight, not the toast state: a join lands mid-mine, and the mine's own toast would replace it
  useEffect(() => {
    const say = () => { const j = takeJoined(); for (const c of j) hudSay(`${c.name} has joined you (${perkLabel(c)}). Character tab to call it out.`, 'chat') }
    say(); return subscribeCompanion(say)
  }, [])
  const [fade, setFade] = useState(0)
  const [hud, setHud] = useState(() => ({ verb: 'idle', where: gateHop ? gladeWhere(spawn.x, spawn.z) : 'your plot' }))   // M539: a gate hop starts in the Glade
  const pos = useRef({ x: HOME_LANDING.x, z: HOME_LANDING.z, grounded: true, swimming: false })
  const handsApi = useRef<OpenHandsApi>(null)
  const rodOutRef = useRef(false)   // M82 s2: the rinstick is out in the mitt (set at render, read by the walker tick)
  // THE GUN IN HAND + ITS SIGHTS (Alex 11-18; shared/fp-gun.tsx): drawn whenever R has a gun out (the gloves hold it now), right-click
  // aims (combat-layer sets `aiming`), the cone tightens past ADS_TIGHT, and recoil + the etched mark's flare read firedAt / charge
  const gunApi = useRef<FpGunApi>(null)
  const sightRef = useRef<SightLink>({ aiming: false, ads: false, firedAt: -Infinity, charge: 0 })
  const near = useRef<Near>(null)
  const hereRef = useRef('first-wilds'), nearRef = useRef('')
  const hudT = useRef(0), fogT = useRef(0), fogDirty = useRef(false)
  const [chud, setChud] = useState<CombatHud | null>(null)
  const chudRef = useRef(chud); chudRef.current = chud
  // ── THE HUD (shared/game-hud.tsx): the same hearth HUD as every open-world page ──
  const hudSize = useGameHudSize(isTouch)
  const feetY = useRef(0)   // BETA M402 s5
  const poseRef = useRef<CompassPose>({ x: HOME_LANDING.x, z: HOME_LANDING.z, yaw: HOME_LANDING.yaw })
  const marksRef = useRef<CompassMark[]>([])
  const compassMarks = useMemo(() => ({ get current() { const pm = pingMarks(poseRef.current); return pm.length ? [...marksRef.current, ...pm] : marksRef.current } }) as React.RefObject<readonly CompassMark[]>, [])   // M347 s1: + the party's pings
  const journal = useJournal()   // re-marks the compass when a journal waymark is toggled
  const vitalsRef = useRef<SkinVitals>({ hp: 100, hpMax: 100, shield: 0, shieldMax: 0, skin: true })   // M59: the shield drawn as the Mana Skin
  // ★ mana is real now: pruning from a distance spends it (forestry.ts › MANA_COST), it refills slowly (M78: 0.4/s, paused 3 s after any spend; shared/vitals-economy.ts)
  const manaRef = useRef<Mana>({ cur: 100, max: 100, regen: ECON.manaRegen })
  const skinRef = useRef<SkinPool>({ cur: 0 })   // M80: hold F charges the keeper's own Mana Skin (shared/use-skin-charge.ts)
  const drankAt = useRef<number | null>(null)   // M78: the one potion cooldown every bottle shares (seconds, performance clock)
  const [potionCool, setPotionCool] = useState(0)   // whole seconds left, for the status chip
  useEffect(() => { if (potionCool <= 0) return; const t = setTimeout(() => setPotionCool(Math.ceil(potionCdLeft(drankAt.current, performance.now() / 1000))), 1000); return () => clearTimeout(t) }, [potionCool])
  const dryAt = useRef(-99)   // M78: the last 'not enough mana to reload' line (said at most every 2 s)
  const buffsRef = useRef<Buffs>({})   // potion buffs (ather/alchemy.ts), loaded per keeper on mount
  useEffect(() => { buffsRef.current = loadBuffs(); toolsRef.current = loadTools() }, [])   // per keeper, after mount (localStorage)
  useEffect(() => { const on = () => { toolsRef.current = loadTools() }; window.addEventListener(TOOLS_EVENT, on); return () => window.removeEventListener(TOOLS_EVENT, on) }, [])   // a rinstick made at the Rinnshop
  // THE GARDEN VILLAGE AT WORK (moglins.ts): on load the village catches up on the time you were away (capped at 12 h) and
  // says what it made; then it ticks every minute while you play. The product lands in each room's own store.
  const runVillage = useCallback((say: boolean) => {
    if (isVisiting()) return {}   // M61: on a mate's plot your village waits (it catches up at home)
    const v = loadVillage()
    if (!v.moglins.some(m => m.room)) { saveVillage({ ...v, lastTick: Date.now() }); return {} }
    // the farm's own clock (farm-room.tsx › farmNow; equals Date.now() but for a check's skew), so a farmer tends on the
    // same time the beds grow on
    const w0 = currentWorks(), farms0 = farmsByRoom(currentFarm(), w0)   // M377: each Farm room's own beds
    const t = villageTick(v, w0, farmNow(), { farms: farms0, water: currentWater() })
    saveVillage(t.village)
    if (Object.keys(t.made).length) setWorks(t.works)
    if (t.tended && t.grounds) { setFarm(withFarms(currentFarm(), w0, farms0, t.grounds.farms)); setWater(t.grounds.water) }
    // one 'while you were away' line with the stations' catch-up (away-report.ts joins both reports)
    if (say && Object.keys(t.made).length) reportAway(t.made)
    return t.made
  }, [])
  useEffect(() => { runVillage(true); const id = setInterval(() => runVillage(false), 60_000); return () => clearInterval(id) }, [runVillage])
  const eatQueue = useRef<number[]>([])   // meals spent, healed on the combat layer's next frame (ather/cooking.ts)
  const [net, setNet] = useState<Network | null>(null), netRef = useRef<Network | null>(null), placeRef = useRef<string | null>(null), cityPlaceRef = useRef<string | null>(null), groundToastRef = useRef<GroundToast>({ said: null, x: 0, z: 0 })
  /** BETA M399 s2+s3: the v2 Wilds' gates now (settlement-gates.ts): open = Brightstead's + every settlement whose Hollows THIS keeper cleared (the per-keeper list, settlement-gates-save.ts; every keeper, not owner-only). v1 = none. */
  const [gatesCleared, setGatesCleared] = useState<readonly string[]>(() => (typeof window === 'undefined' ? [] : loadCleared())), gatesClearedRef = useRef(gatesCleared); gatesClearedRef.current = gatesCleared
  // BETA M399 FIX: kept per (network, cleared list, url) so the frame loop can offer gates as E points without re-walking every road
  const gatesMemo = useRef<{ n: Network | null; c: readonly string[]; q: string; pm: PaintMarks | null; g: ReturnType<typeof allGates> } | null>(null)
  const gatesNow = () => { const n = netRef.current, c = gatesClearedRef.current, q = location.search, m = gatesMemo.current, pm = paintMarksRef.current
    if (m && m.n === n && m.c === c && m.q === q && m.pm === pm) return m.g
    // BETA M360 s14 (?tower=1): nothing but a tower on one of Alex's square marks: a gate standing on one moves off it
    const g0 = n && ather2FromUrl(q) ? allGates(n, c) : [], g = pm ? g0.map(x => gateOffSquares(pm, x)) : g0; gatesMemo.current = { n, c, q, pm, g }; return g }
  const zoneRef0 = useRef<string>('plot')
  const aimRef = useRef<Aim>({ tree: null, dist: Infinity }), fxRef = useRef<ForestryFx | null>(null)
  const cAimRef = useRef<CrystalAim>({ crystal: null, dist: Infinity }), cFxRef = useRef<ProspectFx | null>(null)
  // ★ THE STANCE (shared/stance.ts, Alex 11-15): stowed by default; R draws / swaps / (held) stows; 1-8 / the wheel pick
  // a hotbar item while not holding a weapon; stowed, a node is worked with the socket's tool
  const [stance, setStance] = useState<Stance>(STOWED)
  const stanceRef = useRef(stance); stanceRef.current = stance
  const stowedNow = useCallback(() => stanceRef.current.kind === 'stowed', [])   // M42: melee swings only with empty hands
  const [reloadTick, setReloadTick] = useState(0)
  const eReloaded = useRef(false)   // M176: this E press was a reload
  const toolsRef = useRef<EquippedTools>(ensureBasicTools({})), skillsRef = useRef<SkillSet>(openSkills())
  const onCombatHud = useCallback((h: CombatHud) => { vitalsRef.current = { hp: h.hp, hpMax: h.maxHp, shield: h.skin ?? 0, shieldMax: h.skinMax ?? 0, skin: true, popAt: h.skinPopAt }; setChud(h) }, [])
  const [pitstops, setPitstops] = useState<Pitstop[]>([LANDING])
  const [reviveKey, setReviveKey] = useState(0)
  const rinQuest = useRinQuest(), rinQuestRef = useRef(rinQuest); rinQuestRef.current = rinQuest   // M22 the first rinstick (use-rinquest.ts)
  const [spread, setSpread] = useState<SpreadState | null>(null)
  const spreadRef = useRef<SpreadState | null>(null); spreadRef.current = spread
  // tuning (Alex 11-15: feel the raw spread before any brakes): ?tune=1 → ] skips a game day; skew is kept so a reload stays put
  const [tuneAsk, setTuneAsk] = useState(false)   // the URL asked; `tune` (below, beside isOwner) is the owner-gated answer
  const skew = useRef(0)
  const clock = () => Date.now() + skew.current

  useEffect(() => { setWaymarks(loadWaymarks()); setGarden(loadGarden()); setFog(loadFog()); skew.current = loadSkew(); setTuneAsk(tuneAsked(location.search)) }, [])
  // M396 s2b (Alex 12-04 FREE + RESET): on the v2 Wilds a stone from the old map on a tile v2 lacks, or in v2 water, is stranded:
  // no slot, not drawn, no fold to it. Read time only (waymarks.ts setStranded); the ledger keeps it as stored for ?wilds1=1.
  useEffect(() => {
    if (!ww || !ather2FromUrl(location.search)) return
    let live = true
    const base = wildsBase()
    strandedOn(loadAllWaymarks(), n => ww.byName.has(n), async n => {
      const [m, b] = await Promise.all([fetch(`${base}/${n}.json`).then(r => (r.ok ? r.json() : null)), fetch(`${base}/${n}.biome`).then(r => (r.ok ? r.arrayBuffer() : null))])
      return m && b ? biomeSampler(m, new Uint8Array(b)) : null
    }).then(ids => { if (!live || !ids.size) return; setStranded(ids); setWaymarks(cur => activeWaymarks(cur, ids)) })
    return () => { live = false }
  }, [ww])
  // the Hallway's city doors: the ones the keeper has unlocked by visiting (hub's continent/pitstops.ts)
  useEffect(() => {
    fetch('/open/continent.json').then(r => r.json()).then(m => setPitstops(pitstopsUnlocked(m.places as PlaceLike[])))
      .catch(() => { /* Rune Hold alone */ })
  }, [])
  useEffect(() => {
    // the season's path network first (network.ts): no tree may stand on a path, so it must be known before a tile parses
    Promise.all([loadIndex(), loadNetwork()]).then(async ([idx, nw]) => {
      // (M396 s2: the M395 s2 ?athercret=1 avenues network was removed with the old Wilds' paving; git history keeps it)
      const w = makeWorld(idx); if (nw) { w.clear = clearing(nw); w.roads = roadField(nw); setNet(nw); netRef.current = nw }
      if (w.clear) { const base = w.clear; w.clear = (x, z) => base(x, z) || onCarnivalGround(x, z) }   // M384 carnival s1: no tree on the fair's ground
      await ensureEdits()   // M104: the live layer BEFORE the voids (its void brush cells are applied over the generated field)
      w.keepOut = zoneKeepOut(zoneClearRects(publishedZones(zonesJsonLive())))   // M84 11-30: a published zone's ground grows no tree / node
      w.keepOut = pathKeepOut(groundPaintLive, w.keepOut)   // BETA M525 (Alex 12-10): nor a painted path (+1.5 m), Brightstead's streets and the Wilds' alike
      // BETA M502 s1 (?city=1, v2 map): Brightstead's lots = the unpainted blocks between Alex's painted streets (city.ts paintedLots);
      // like ?tower=1's city (M360 s7) the lots grow no Wilds tree / crystal / stone. M502 s6 (Alex 12-08): ON by default, ?city=0 = nothing here runs.
      if (lotCityFromUrl(location.search) && ather2FromUrl(location.search)) {
        const bs = liveCities().find(c => c.id === 'brightstead')
        if (bs) { const g = lotGrid.current = paintedLots(groundPaintLive(), bs.ring), base = w.keepOut; w.keepOut = (x: number, z: number) => onLot(g, x, z) || !!base?.(x, z) }
      }
      // BETA M360 s14 (Alex 12-10: "the round spots are normal buildings, the big square marks are towers"): ?tower=1 on the v2 map
      // reads his paint's marks (city-marks.ts): a tower centred on each square (the one nearest Greg's arrival = the first tower,
      // ?tower=1's seed), the graybox buildings on the 8 m cells inside each round spot (the lot city's builder on markGrid), and
      // no s13 maze. Their ground grows no Wilds tree / crystal / stone. &marks=0 = s13's maze round Greg instead.
      if (towerFromUrl(location.search) && cityFromUrl(location.search) && marksFromUrl(location.search) && ather2FromUrl(location.search)) {
        const bs = liveCities().find(c => c.id === 'brightstead')
        if (bs) {
          const pm = paintMarksRef.current = paintMarks(groundPaintLive(), bs.ring)
          let g = lotGrid.current = markGrid(pm)
          const o = w.offsetOf(GREG_WAYMARK.tile), seed0 = towerSeedFromUrl(location.search), opt = { shape: towerShapeFromUrl(location.search), facade: towerFacadeFromUrl(location.search) }
          const sites = markTowerSites(pm, { x: o.x + GREG_WAYMARK.x, z: o.z + GREG_WAYMARK.z }, k => k ? `${seed0}-sq${k + 1}` : seed0, sd => { const t = buildTower(sd, { x: 0, z: 0 }, () => 0, opt); return { w: t.w, d: t.d } })
          if (sites.length) { towerSite.current = { x: sites[0].x, z: sites[0].z }; moreSites.current = sites.slice(1) }
          // s15 (Alex 12-10 "fill the square"): the ring round each tower = streets + lots (a plaza at its foot); &sqfill=0 = s14's bare squares
          if (sqFillFromUrl(location.search)) { g = lotGrid.current = fillSquares(pm, g, sites); markSites.current = sites }
          const gg = g, base = w.keepOut; w.keepOut = towersKeepOut((x: number, z: number) => onLot(gg, x, z) || !!base?.(x, z), sites)
        }
      }
      // BETA M396 s5: Brightstead's plaza tower's ground (its footprint + 6 m: a clear walk all round it) grows no Wilds tree / crystal / stone (v2, ?btower=1)
      if (ather2FromUrl(location.search) && plazaTowerFromUrl(location.search)) {
        const P = BRIGHTSTEAD_PLAZA_TOWER, base = w.keepOut
        w.keepOut = (x: number, z: number) => (x > P.x0 - 6 && x < P.x0 + P.w + 6 && z > P.z0 - 6 && z < P.z0 + P.d + 6) || !!base?.(x, z)
      }
      w.voids = voidsRef.current = makeVoids(idx, nw ?? null, [], voidEditsLive())   // M41: the cloud voids between zones, carved as each tile parses
      await stream(w, GREG_WAYMARK.x, GREG_WAYMARK.z)
      // M360 s7: ?tower=1 with its city: the site is read on the trees as they first stood (s6's pick), then the city's ground
      // keeps out every Wilds tree / crystal / stone and the tiles under it parse again. No flag = nothing here runs.
      if (towerFromUrl(location.search) && cityFromUrl(location.search) && !paintMarksRef.current && w.byName.has(GREG_WAYMARK.tile)) {
        const site = towerSiteOf(w), fp = cityFootprint(buildTower(towerSeedFromUrl(location.search), site, w.heightAt, { shape: towerShapeFromUrl(location.search), facade: towerFacadeFromUrl(location.search) }))
        towerSite.current = site; w.keepOut = cityKeepOut(w.keepOut, fp)
        // M360 s13: the zone's other atherscrapers (canon: three per zone) just outside the maze, read on the same first trees;
        // their ground keeps out the Wilds trees too, and its tiles re-parse with the city's
        const opt = { shape: towerShapeFromUrl(location.search), facade: towerFacadeFromUrl(location.search) }, first = buildTower(towerSeedFromUrl(location.search), site, w.heightAt, opt)
        const tbusy = (x: number, z: number, r: number) => w.treesNear(x, z, r).length * 0.05 + w.shape.solids(x - r, -1e3, z - r, x + r, 1e3, z + r).filter(b => b.x0 < x + r && b.x1 > x - r && b.z0 < z + r && b.z1 > z - r && b.y1 - b.y0 < 300).length
        const more = moreSites.current = cityTowerSites(first, w.heightAt, sd => { const t = buildTower(sd, { x: 0, z: 0 }, () => 0, opt); return { w: t.w, d: t.d } }, { busy: tbusy, paths: nw?.paths })
        w.keepOut = towersKeepOut(w.keepOut, more)
        for (const r of more.map(siteRect)) { const a = tileOf(r.x0 - 6, r.z0 - 6), b = tileOf(r.x1 + 6, r.z1 + 6); for (let ty = a.ty; ty <= b.ty; ty++) for (let tx = a.tx; tx <= b.tx; tx++) { const e = w.at(tx, ty); if (e) w.loaded.delete(e.name) } }
        const a = tileOf(fp.x0, fp.z0), b = tileOf(fp.x1, fp.z1)
        for (let ty = a.ty; ty <= b.ty; ty++) for (let tx = a.tx; tx <= b.tx; tx++) { const e = w.at(tx, ty); if (e) w.loaded.delete(e.name) }
        await stream(w, GREG_WAYMARK.x, GREG_WAYMARK.z)
      }
      setWw(w); setWrev(w.rev)
    })
      .catch(e => setToast(`The Wilds would not load: ${e.message}`))
  }, [])
  // the anchor tile's centre in continent coords (the fog grid and the continent map add it to world coords)
  const tileOff = useMemo(() => tileCentreWorld({ source: { x0: 770, y0: 420, x1: 870, y1: 520, mPerPx: 10 } } as Wilds['meta']), [])
  useEffect(() => {
    const ch = () => { locked.current = !!document.pointerLockElement; setLocked(locked.current); if (locked.current) { setPlayed(true); markClickPlayed() } }
    document.addEventListener('pointerlockchange', ch)
    return () => document.removeEventListener('pointerlockchange', ch)
  }, [])
  const optionsOpen = useOptionsOpen()   // Options (options.tsx): O, Esc once the mouse is free, the pack's gear
  // the birth gate (Jin 1's birth-gate.tsx): a keeper with no birth rune is born on first entry; Play lands here, so the
  // ritual must be here too. Its screen drives on arrows/Enter/Space, so the walker freezes under it.
  const birthUp = useBirthGateUp()
  // BETA M402 s1: THE SPINE (M457: every newborn, ?spine=0 = off): a newborn on it starts at Veyra's Travelers Station (act 1), not in the Glade
  useEffect(() => { spineJump() }, [])   // BETA M402 s6: ?spinejump=N (owner only, checks)
  // BETA M457: no flag needed any more: every newborn goes to the Station course (spine.ts › newbornRoute); a returning keeper's save decides
  const ritualUp = useBirthRitualUp()   // M457: the look + kit close first (the rune alone is saved before them)
  const [hopping, setHopping] = useState(false)   // BETA M516: the ritual's dark stays up while the page hops (no Glade between)
  const hopRef = useRef(false)   // BETA M546 (walk-5 N3): set in the same commit the hop starts, so the zone toast below stays quiet
  useEffect(() => { if (birthUp || ritualUp) return; if (spineRoute() === 'station') { hopRef.current = true; setHopping(true); window.location.replace('/shimmer/open/continent?at=rune-hold') } }, [birthUp, ritualUp])   // BETA M402 s7: the owner's ?spinejump runs first (it reloads)
  // BUILD MODE (build-mode.tsx, Alex 11-18): the planning table's flying planner. The keeper freezes where they stand,
  // the mouse is freed (you click the ground), and the lens flies from the walker's tick below
  const building = useBuildMode()
  useBuildKeys(isPlacing)
  const [cutOn, setCutOn] = useState(false)   // M251 s3a: a cutscene holds the input (useCutscene below)
  // BETA M446 s6: Greg's tour (walking or talking: Esc skips it) and a cutscene (Esc skips it) are open things too, so the Esc
  // that ends them does not also open Options
  useOptionsKeys(panel !== null || birthUp || building || !!tour || cutOn)
  // M72: frozen is DERIVED, never latched: the panel/menu inputs (as rendered) OR the cutscene's live hold (a ref the runner sets
  // both ways at once, so a hold(true)+hold(false) in one batch, where cutOn never changes, cannot leave the keeper frozen)
  const freezeUi = useRef(false), cutHeld = useRef(false)
  useEffect(() => { freezeUi.current = panel !== null || optionsOpen || birthUp || building || !!tour?.talk; frozen.current = freezeUi.current || cutHeld.current }, [panel, optionsOpen, birthUp, building, tour, cutOn])
  // panels are clicked, so they free the mouse; closing one takes the camera back (shared/menu-lock.ts)
  const canvasEl = useRef<HTMLCanvasElement | null>(null)
  const getCanvas = useCallback(() => canvasEl.current, [])
  useMenuLock(panel !== null || optionsOpen || building, getCanvas)
  // toasts speak on the template's message line (under the hotbar), then clear
  useEffect(() => { if (!toast) return; hudSay(toast, 'info'); setToast(null) }, [toast])
  // persist the walked fog every few seconds and on the way out
  useEffect(() => {
    const flush = () => { if (fog && fogDirty.current) { saveFog(fog); fogDirty.current = false } }
    const t = setInterval(flush, 3000); window.addEventListener('beforeunload', flush)
    return () => { clearInterval(t); window.removeEventListener('beforeunload', flush); flush() }
  }, [fog])
  // BETA M398 s2 (?fog=1): seed the walked fog round where the keeper has plainly stood (Greg's waymark, her waymarks); additive only
  useEffect(() => { if (fog && ww && fogDriftOn(location.search) && seedFog(fog, [GREG_WAYMARK, ...waymarks].filter(w => ww.byName.has(w.tile)).map(w => { const o = ww.offsetOf(w.tile); return { x: w.x + o.x + tileOff.x, z: w.z + o.z + tileOff.z } })) > 0) fogDirty.current = true }, [fog, ww, waymarks, tileOff])

  // BETA M61 PLOT VISITS (plot-visit.ts): visiting a party mate's plot shows THEIR squares and works, read-only
  const visitNow = useSyncExternalStore(subscribeVisit, currentVisit, () => null)
  const owned = useMemo(() => new Set(shownOwned(garden.owned)), [garden.owned, visitNow])   // eslint-disable-line react-hooks/exhaustive-deps
  const ownedRef = useRef(owned); ownedRef.current = owned   // BETA M333: the plot the Sorbz Cradle is heard across
  // GARDEN CLUSTERS (cluster.ts + meadow.ts, Alex 11-15, his sketch): alone, the plot as ever; linked, the meadow
  // round us all (the square, the paths, the hills) and my mates' plots (turned to face the square, fenced by their own
  // mist) become ground
  const cl0 = useCluster(garden.owned)
  // M61: on a mate's plot their island stands alone on the Green (your own cluster mates are not theirs)
  const cl = useMemo(() => (visitNow ? { ...cl0, frame: SOLO_FRAME } : cl0), [cl0, visitNow])
  const clusterRef = useRef(cl.frame); clusterRef.current = cl.frame
  const works = useWorks()   // the workshop rooms (workshop.tsx): their walls are solid
  const worksRef = useRef(works); worksRef.current = works
  usePlacingKeys(owned)
  // M272 s1b: the Green's placed pieces (Alex's decor): drawn on the ground the keeper walks there; a solid one (a tree's trunk) blocks
  const greenLayer = useGreenLayer(zone.kind === 'plot'), greenProps = greenLayer.props
  const greenScenery = useMemo(() => sceneryPlaced(greenProps, (x, z) => Math.max(plotHeightAt(x, z), clusterGround(cl.frame, x, z))), [greenProps, cl.frame])
  const plotWorld = useMemo(() => terrainWorld(withLifts(cl.frame.linked
    ? plotShape(owned, [...mistWalls(owned), ...mateWalls(cl.frame), ...workWalls(works), ...sceneryBoxes(greenScenery)], (x, z) => clusterGround(cl.frame, x, z))
    : plotShape(owned, [...mistWalls(owned), ...workWalls(works), ...sceneryBoxes(greenScenery)]))), [owned, cl.frame, works, greenScenery])
  useEffect(() => { setGardenGround(zone.kind === 'plot' ? { owned, works, walls: workWalls(works), frame: cl.frame } : null); return () => setGardenGround(null) }, [zone.kind, owned, works, cl.frame])   // M126
  const gladeLayer = useGladeLayer(zone.kind === 'glade')   // M83 s2b: refetched on each Glade entry, so a publish shows next visit
  // M367 s2: the comic ground wears the paint of the map you stand on (one paint at a time, world cells): home = the Green's layer, the
  // Glade = its layer, the Wilds = the live Wilds layer once it has loaded. Comic ground only; a no-op otherwise (setGroundPaint).
  useEffect(() => {
    if (zone.kind === 'plot') { setGroundPaint(greenLayer.gpaint); return }
    if (zone.kind === 'glade') { setGroundPaint(gladeLayer.gpaint); return }
    let live = true
    void ensureEdits().then(() => { if (live) setGroundPaint(groundPaintLive()) })
    return () => { live = false }
  }, [zone.kind, greenLayer, gladeLayer])
  useEffect(() => { let live = true; void ensureEdits().then(() => { if (live) setMapStreets(groundPaintLive()) }); return () => { live = false } }, [])   // M398 s1: the Wilds maps draw the live layer's painted streets
  const gladeLand = useMemo(() => gladeLayerGround(gladeLayer.edits), [gladeLayer]), gladeZoneGround = useMemo(() => padGround(gladeLayer.props, gladeLand), [gladeLayer, gladeLand])   // M153 s1c-2: the land; what stands also stands on a moved house's pad
  const gladeMeshLift = useMemo(() => gladeLift(gladeLayer.edits), [gladeLayer])
  const gladeParts = useMemo(() => zoneParts(gladeLayer.zones ?? [], gladeLand), [gladeLayer, gladeLand])   // M84 s3
  const gladePadsOn = zone.kind === 'glade' && spineFlagOn()   // BETA M404 s1: the flag hides the old Glade rooms (never deleted from the layer) and sets a pad beside each teaching Moglin
  const gladePadSpots = useMemo<PadSpot[]>(() => gladePadsOn ? teachPadSpots(gladePeople()) : [], [gladePadsOn, gladeLayer])
  const gladePadsRef = useRef<PadSpot[]>([]); gladePadsRef.current = gladePadSpots
  const gladeScenery = useMemo(() => sceneryPlaced((gladeLayer.props ?? []).filter(p => !gladePadsOn || !isRoom(p)), gladeZoneGround, gladeLand, gladeWaterAt(gladeLayer)), [gladeLayer, gladeZoneGround, gladeLand, gladePadsOn])   // M153 s1a
  const gladeForage = useMemo(() => placedSpots(gladeScenery, 'g'), [gladeScenery])   // M241: the Glade's placed moonberry bush(es)
  const gladeOwnNodes = useMemo(() => withOttoStone(gladeNodes(gladeLayer.props ?? [], gladeZoneGround), gladeKeepers().find(k => k.id === 'otto') ?? null, gladeZoneGround), [gladeLayer, gladeZoneGround]), gladeDecor = useMemo(() => gladeScenery.filter(p => !isNode(p)), [gladeScenery])   // M153 s1b
  // M114 s2: each tagged zone's ONE E point (zone-tags.ts: front edge; locked / shop panel / home label + talk / supplier line)
  const gladeDoors = useMemo(() => (gladeLayer.zones ?? []).flatMap(z => { const u = zoneUse(z); return u ? [{ id: z.id, ...zoneDoor(z), u }] : [] }), [gladeLayer])
  const gladeDoorsRef = useRef(gladeDoors); gladeDoorsRef.current = gladeDoors
  const gladeShape = useMemo(() => withZoneParts(withPieces({ ...plotShape(GLADE_OWNED, [...mistWalls(GLADE_OWNED), ...mateWalls(GLADE_FRAME)]), ground: gladeLand }, undefined, true), [...zonePartBoxes(gladeParts), ...sceneryBoxes(gladeScenery)]), [gladeLand, gladeParts, gladeScenery]), gladeWorld = useMemo(() => terrainWorld(gladeShape), [gladeShape])   // M67 s1a; s1b-2: the pond's bowl + Greg's home, lots, jetty
  // M554 (walk 8 N7/N8): clear Glade ground for a body (the walker's solids, r 0.35) and, for Greg's way into Bonn's garden, off her fence
  const gladeBodyFree = useCallback((x: number, z: number) => !bodyBlocked((x0, z0, x1, z1) => gladeShape.solids(x0, -50, z0, x1, 90, z1), x, gladeShape.ground(x, z), z, 0.35), [gladeShape])
  const gregWalkFreeRef = useRef(gladeBodyFree); gregWalkFreeRef.current = useMemo(() => walkFree(gladeScenery.filter(p => p.k === 'piece:fence'), gladeBodyFree), [gladeScenery, gladeBodyFree])
  const gladeBodyFreeRef = useRef(gladeBodyFree); gladeBodyFreeRef.current = gladeBodyFree
  const momoBlocked = useCallback((x: number, z: number) => bodyBlocked((x0, z0, x1, z1) => gladeShape.solids(x0, -50, z0, x1, 90, z1), x, gladeShape.ground(x, z), z, 0.2), [gladeShape])   // M155 s2
  const updateGarden = useCallback((g: Garden) => { setGarden(g); saveGarden(g) }, [])

  const fading = useRef(false)
  const rendererRef = useRef<{ gl: WebGLRenderer; scene: Scene; camera: Camera } | null>(null)
  // M67 s1b fix (hub 11-22, glade-cluster-check red on edesk): a second arrive() while the veil is still up was DROPPED with no
  // word, so the Glade's gate pressed in the last moments of an earlier arrival did nothing. `wait` queues it behind that veil
  // (latest one wins) instead; the fall and the spawn-type arrivals keep the old drop, so they never stack an extra fade.
  const queued = useRef<{ z: Zone; s: Spawn } | null>(null)
  const arrive = useCallback((z: Zone, s: Spawn, wait = false) => {
    if (fading.current) { if (wait) queued.current = { z, s }; return }
    fading.current = true; setFade(1); setPanel(null); exitBuild()
    setTimeout(() => {
      setZone(z); setSpawn(s); setEpoch(e => e + 1)
      setLensVeil(true)   // BETA M509 s3: the lens gun's pipelines warm behind this veil (shared/fp-gun.tsx LENS_VEIL)
      // M44: let the new zone mount, WARM its shaders behind the veil, then lift; capped so it never traps
      const lift = () => { setLensVeil(false); setFade(0); fading.current = false; const q = queued.current; if (q) { queued.current = null; arriveRef.current(q.z, q.s) } }
      const r = rendererRef.current
      if (!r) { lift(); return }
      let done = false; const once = () => { if (!done) { done = true; lift() } }
      const cap = setTimeout(once, 2500)
      // M44: staged pieces (shared/staged-mount.tsx: tile water/haze/trees/paths, settlement houses + rigs) mount one per commit;
      // hold the veil until they have all committed (cap 6 s, the row's max veil), so the compile below sees them and nothing pops in after the lift
      const t0 = performance.now()
      let idle = 0   // idle on 3 frames running: the houses/folk queue on the zone's first useFrame, a frame after the mount
      const settled = (go: () => void) => { const f = () => { idle = stageIdle() ? idle + 1 : 0; if ((idle >= 3 || performance.now() - t0 > 6000) && lensVeilIdle(true)) go(); else requestAnimationFrame(f) }; f() }   // M509 s3: + the lens warm (holds at most 1 s past the stage or its 6 s cap)
      // SYNC compile, not compileAsync: three's async poll reads currentProgram.isReady on a timer, and a zone that disposes a
      // material mid-poll threw an uncaught 'reading isReady' page error on prod (folk-check 11-20). The veil is up; blocking is fine.
      // 12-01: the 6.5 s fallback compiles too (on a loaded box its rAF ran late, it won, and the veil lifted with NOTHING warmed: 17 late in the Glade)
      const warmLift = () => { if (!done) { try { r.gl.compile(r.scene, r.camera) } catch { /* warm-up is best effort */ } } once() }
      requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(cap); setTimeout(warmLift, 7500); settled(warmLift)   /* M509 s3: 6.5 -> 7.5 s, room for the lens hold */ }))   // the timer = a hidden tab's rAF never coming back
    }, 380)
  }, [])
  const arriveRef = useRef(arrive); arriveRef.current = arrive
  // M153 s1c-1: every arrival on the newborn spot waits for the published one (asked at page load, 4 s at most)
  const arriveGlade = useCallback(() => whenGladePeopleKnown(() => arrive({ kind: 'glade' }, gladeNewbornSpot())), [arrive])
  // M71 s1: a keeper Greg has not folded a garden for has no home yet: 'home' (H, the map, a fall, the Hollows) is the Glade
  const goHome = useCallback(() => { if (gardenOpen(loadTut())) arrive({ kind: 'plot' }, HOME_LANDING); else arriveGlade() }, [arrive])   // M208: home = the Green, at the gate
  const goHomeRef = useRef(goHome); goHomeRef.current = goHome
  // ★ BETA M262 (Alex 11-28: "it should have sent involved parties to a loadscreen while the two gardens are merged"): when my
  // cluster GAINS a keeper while I play (my friend said yes to my ask, I said yes to theirs, a mate's ask was answered), the
  // load screen goes up, I walk home through the veil (the M44 arrival: new ground built, shaders warmed behind it) and it
  // lifts on the merged cluster, my mates' gardens drawn round the Green. The first read at page load is not a merge.
  const [merging, setMerging] = useState(false)
  const mergeKey = cl0.loaded ? (cl0.view?.members ?? []).map(m => m.user_id).sort().join('|') : null
  const lastMerge = useRef<string | null>(null), mergeTimer = useRef(0)
  useEffect(() => {
    if (mergeKey === null) return
    const prev = lastMerge.current
    lastMerge.current = mergeKey
    if (!clusterGained(prev, mergeKey)) return   // P1 11-30: the rule lives in cluster-poll.ts (a failed poll no longer reads as a gain)
    setMerging(true)
    // ★ M262 s2 (Alex 11-28): both land TOGETHER on the ASKER's Green (the first keeper in: the Chordstone's asker sits ne): the asker
    // on her spot 5 m before the gate, everyone else a step beside it, all in the cluster's one room (plotMp above)
    if (!visitNow) {
      const v = cl0.view, meQ = v?.members.find(m => m.user_id === cl0.me)?.quarter as Quarter | undefined, first = v?.members[0]
      if (gardenOpen(loadTut()) && v && meQ && first) arrive({ kind: 'plot' }, mergeLanding(quarterLanding(relQuarter(meQ, first.quarter as Quarter)), first.user_id === cl0.me))
      else goHome()
    }
    clearTimeout(mergeTimer.current)
    mergeTimer.current = window.setTimeout(() => { cl0.refresh(); setMerging(false) }, 2600)   // a fresh read (the mate's garden picture) before it lifts
  }, [mergeKey])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(mergeTimer.current), [])
  // M61: going visiting (or coming home) = a walk through the veil to the plot's threshold. Play together's Visit button calls the
  // handler; ?visit=<host>&vn=<name> is how the continent page hands a visit over.
  const visitHost = visitNow?.host ?? null, lastHost = useRef<string | null>(null)
  // ★ M208 s2 (Alex 11-26, four keepers never land on each other): my cluster seat (sent to guests in the plot snapshot), and a
  // guest's landing: a free spot first, then, once the host's snapshot names its seat, the side of the gate facing MY plot when
  // we share a cluster (green-landing.ts). The re-seat is skipped if I already walked off the spot.
  const mySeat = useMemo<Seat | null>(() => { const m = cl0.view?.members.find(x => x.user_id === cl0.me); return cl0.view && m ? { cluster: cl0.view.cluster_id, quarter: m.quarter as Seat['quarter'] } : null }, [cl0.view, cl0.me])
  const mySeatRef = useRef(mySeat); mySeatRef.current = mySeat
  const guestSpot = useRef<{ host: string; at: Spot; seated: boolean } | null>(null)
  const hostPoseRef = useRef<() => RoomPose | null>(() => null)   // M217 s2: the host's pose in the room (set once mp is up, below)
  const myClusterRef = useRef<string | null>(null)   // M217 s2: my linked cluster's room party (null = none)
  const hostSeat = visitNow?.snap?.seat
  useEffect(() => {
    const g = guestSpot.current
    if (!g || g.seated || !visitNow?.snap || visitNow.host !== g.host || fading.current) return
    const seat = (s: Spot) => {
      g.seated = true
      if (Math.hypot(s.x - g.at.x, s.z - g.at.z) < 0.01 || Math.hypot(pos.current.x - g.at.x, pos.current.z - g.at.z) > 2.5) return
      g.at = s; setSpawn(s); setEpoch(e => e + 1)
    }
    if (!visitNow.room) { seat(guestLanding(hostSeat, mySeat, selfPlayerId())); return }
    // ★ M217 s2: a visit to a cluster member = her cluster's room: a step beside HER once the room has her pose (4 s at most)
    let n = 0
    const t = setInterval(() => { const h = hostPoseRef.current(); if (!h && ++n < 20) return; clearInterval(t); seat(h ? besideHost(h) : guestLanding(hostSeat, mySeat, selfPlayerId())) }, 200)
    return () => clearInterval(t)
  }, [visitNow, hostSeat, mySeat, fade, epoch])   // eslint-disable-line react-hooks/exhaustive-deps -- fade/epoch: a snapshot that beat the veil is seated once it lifts
  useEffect(() => {
    if (visitHost === lastHost.current) return
    lastHost.current = visitHost
    if (visitHost) { const s = freeLanding(selfPlayerId()); guestSpot.current = { host: visitHost, at: s, seated: false }; arrive({ kind: 'plot' }, s) } else { guestSpot.current = null; goHome() }   // M208: a guest lands on the host's Green; s2: on a free spot until the host's seat says which side is theirs   // M71 s1: home from a visit = the Glade until the fold
  }, [visitHost, arrive, goHome])
  useEffect(() => {
    // only a party mate visits (the party instance is the only door); a visit link without one says so and goes nowhere
    let asking: ReturnType<typeof setInterval> | undefined
    const go = (host: string, name: string) => {
      if (host === selfPlayerId()) return
      if (!storedParty()) { noteVisit('refused:no-party'); hudSay('Join their chord first: only chordmates can visit a plot.', 'info', 5); return }
      // M156: nobody leaves for a plot its keeper is not standing on (no garden folded, in the Glade or the Wilds, offline)
      clearInterval(asking)
      let asks = 0
      const ask = () => {
        const v = visitVerdict(hostHome(host), VISIT_ASK_MS * asks++)
        if (v === 'wait' && !chordFull()) return   // M217: no seat in the chord = no roster will ever answer: refuse now
        clearInterval(asking)
        try { sessionStorage.removeItem(VISIT_LINK_KEY) } catch { /* private mode */ }   // M208 s2: the link's visit is answered
        if (v === 'go') {
          const r = hostRoom(host)
          if (sameCluster(r, myClusterRef.current)) { noteVisit('together:' + host); if (zoneRef0.current !== 'plot') goHomeRef.current(); return }   // M217 s2: cluster mates share the Green
          startVisit(host, name, r); return
        }
        const r = visitRefusal(name, chordFull()); noteVisit(r.log); hudSay(r.line, 'info', 5)
      }
      asking = setInterval(ask, VISIT_ASK_MS); ask()
    }
    setVisitHandler(go)
    // M208 s2 fix: a signed-in keeper's first load can RELOAD once to adopt the account's cloud save (cloud-sync.tsx), and the
    // link's ?visit was already stripped: the visit was lost. The link's visit is kept in sessionStorage for that one reload.
    const q = new URLSearchParams(window.location.search)
    let h = q.get('visit'), vn = q.get('vn') ?? ''
    try {
      if (h) sessionStorage.setItem(VISIT_LINK_KEY, JSON.stringify({ h, vn, t: Date.now() }))
      else { const p = JSON.parse(sessionStorage.getItem(VISIT_LINK_KEY) ?? 'null') as { h?: unknown; vn?: unknown; t?: unknown } | null; if (p && typeof p.h === 'string' && typeof p.t === 'number' && Date.now() - p.t < 30_000) { h = p.h; vn = typeof p.vn === 'string' ? p.vn : '' } }
      if (!h) sessionStorage.removeItem(VISIT_LINK_KEY)
    } catch { /* private mode: the link works without the reload guard */ }
    if (h) {
      go(h, vn)
      const url = new URL(window.location.href); url.searchParams.delete('visit'); url.searchParams.delete('vn'); window.history.replaceState(null, '', url)
    }
    return () => { clearInterval(asking); setVisitHandler(null); endVisit() }
  }, [])
  // no plot from the host in VISIT_WAIT_MS (they left their plot, went offline, or this is not their party) = home, with one line
  const visitReady = !!visitNow?.snap
  useEffect(() => {
    if (!visitHost || visitReady) return
    const t = setTimeout(() => { const v = currentVisit(); if (v && !v.snap) { hudSay(`Could not reach ${v.name}'s plot. They may have left it.`, 'info', 5); endVisit('timeout') } }, VISIT_WAIT_MS)
    return () => clearTimeout(t)
  }, [visitHost, visitReady])
  // ── M41 CLOUD VOIDS: a fall costs time, never gore. Over the edge -> a short fade -> set down at the last crossing you used,
  // else the last waymark (Greg's stone when you hold none).
  const voidsRef = useRef<VoidField | null>(null)
  const lastCross = useRef<{ x: number; z: number } | null>(null)
  const wwRef = useRef<WildsWorld | null>(null); wwRef.current = ww
  const wayRef = useRef<Waymark[]>([]); wayRef.current = waymarks
  const infRef = useRef<ReadonlySet<string>>(new Set())   // M75 s2: the spread's infected nodes (set below), for the fall's lit waymark
  // void v2: the FALL before the cost (void-fall.ts). Over the lip, the page takes the body from the walker (sinkRef), it drops
  // into the fog column under gravity while a black veil closes (voidDark), and only once the view is black does voidFall run.
  /** M147: ground the keeper may be set down on / plant a stone on: walkable, dry, no cloud void, nothing standing in it */
  const openAtRef = useRef<(x: number, z: number) => boolean>(() => false)
  openAtRef.current = (x, z) => {
    if (!ww || !ww.walkable(x, z, 0.35) || (voidsRef.current?.weight(x, z) ?? 0) >= FALL_LIP / 2) return false
    const y = ww.heightAt(x, z)
    if (!Number.isFinite(y) || ww.shape.water(x, y, z, x, y, z).some(b => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && y < b.y1)) return false
    return !bodyBlocked(wildsStructures, x, y, z, 0.35)
  }
  const sinkRef = useRef<((lc: Loco, dt: number) => void) | null>(null)
  const speedLive = useRef(1)   // M93 s6: the walker's lc.speedMult as last set (the speedMult probe reads it, never a re-derivation)
  const fallSt = useRef<FallState | null>(null), voidDark = useRef<HTMLDivElement | null>(null)
  const setDark = (d: number) => { const el = voidDark.current; if (el) el.style.opacity = String(d) }
  /** the arrival's veil is up (arrive() set it this frame): hand the body back, lift the black under the veil */
  const endSink = () => { sinkRef.current = null; fallSt.current = null; setTimeout(() => setDark(0), 450) }
  useEffect(() => { sinkRef.current = null; fallSt.current = null; setDark(0) }, [epoch])   // any arrival: the new body is the walker's
  // an arrival places the keeper NOW: the walker's first frame is later, and the spread's tick (M121) would uncover the section
  // under the OLD zone's coordinates, ground the keeper never stood in
  useEffect(() => { pos.current = { ...pos.current, x: spawn.x, z: spawn.z } }, [epoch]) // eslint-disable-line react-hooks/exhaustive-deps
  const voidFall = useCallback(() => {
    const w = wwRef.current; if (!w || fading.current) return
    const way = lastLit(wayRef.current, infRef.current), o = way ? w.offsetOf(way.tile) : { x: 0, z: 0 }
    const at = lastCross.current ?? (way ? { x: way.x + o.x + 2.2, z: way.z + o.z + 2.2 } : { x: GREG_WAYMARK.x + 2.2, z: GREG_WAYMARK.z + 2.2 })
    const { tx, ty } = tileOf(at.x, at.z), t = w.at(tx, ty); if (!t) return
    fading.current = true   // arrive() below takes it over once the tile is in
    stream(w, at.x, at.z).then(() => { fading.current = false; setWrev(w.rev); setHereTile(t.name); arrive({ kind: 'wilds', tile: t.name }, { x: at.x, z: at.z, yaw: Math.PI * 0.75 }); endSink(); setToast(lastCross.current ? 'You went over the edge. You are back at the last crossing.' : 'You went over the edge. You are back at your last waymark.') })
  }, [arrive])

  // ── combat in the Wilds ──
  // M131 s2c: voidAt = the page's own stand rule (a Rootwalker never stands, wakes, drifts or raids over the void / a lost zone)
  const terrain = useMemo<Terrain | null>(() => ww ? { heightAt: ww.heightAt, walkable: (x, z) => ww.walkable(x, z), structures: wildsStructures, voidAt: (x, z) => (voidsRef.current?.weight(x, z) ?? 0) >= FALL_LIP / 2 } : null, [ww])
  // THE NODE MAP (nodes.ts: one node per land subsection) and THE SPREAD (spread.ts: Alex's raw numbers, no brakes).
  // The world catches up on load (the clock ran while you were away), then ticks live every 20 s.
  // every node on the continent, from the tile index (placed at export by the same placeNodes), in world coords: the
  // spread must know them all, loaded or not, or a streamed-out tile would forget what you cleared
  const rawNodes = useMemo<WildsNode[]>(() => ww ? ww.index.tiles.flatMap(t => t.nodes.map(n => ({ ...n, tile: t.name, x: n.x + t.tx * TILE_M, z: n.z + t.ty * TILE_M, gi: t.tx * SUB + n.i, gj: t.ty * SUB + n.j }))) : [], [ww])
  // M235 s1: the old sections fused 2 x 2 into ZONES (zones.ts): one champion, one map state, uncovered whole. From here on every
  // id the spread, the map, the fight and a guest's ledger use is a ZONE id; ownership is still the fine per-tile section rule.
  const fused = useMemo(() => fuseZones(rawNodes), [rawNodes])
  const zoneId = (id: string | undefined | null) => (id ? fused.zoneOf.get(id) ?? id : id ?? null)
  const nodesByTile = useMemo(() => { const m = new Map<string, WildsNode[]>(); for (const n of rawNodes) { const a = m.get(n.tile) ?? []; a.push(n); m.set(n.tile, a) } return m }, [rawNodes])
  // M70 s2 + M121: THE SPREAD MAP (spread-map.ts): uncovered sections + the ones the grey took. The daily roll below is the one
  // rule that turns a section (map + ledger together); sections holding a settlement are never rolled (canon: a settlement is
  // kept ground, never grey). The first section's opening grey is the story's, not the roll's.
  const [smap, setSmapState] = useState<SpreadMap>(() => (typeof window === 'undefined' ? freshMap() : loadMap()))
  const smapRef = useRef(smap); smapRef.current = smap
  const setSmap = (m: SpreadMap) => { if (m === smapRef.current) return; smapRef.current = m; saveMap(m); setSmapState(m) }
  const ownerAt = (x: number, z: number) => { const w = wwRef.current; if (!w) return null; const { tx, ty } = tileOf(x, z), t = w.at(tx, ty); return t ? zoneId(ownerOf(nodesByTile.get(t.name) ?? [], x, z)?.id) : null }
  // BETA M445 s2 DISTRICTS ARE THE ZONES (districts.ts rules, district-wire.ts bridge): the zone state is the truth, the spread
  // ledger's `clean` is derived from it. A city's districts are nodes at their champion spots (allNodes); the old zones inside a ring
  // are city ground (always clean, no champion); wilds start clear and only the creep from a city with an uncleared district greys them.
  const zmodel = useMemo(() => (net && fused.zones.length ? zoneModel(fused.zones, liveCities(), net.settlements, ownerAt) : null), [fused, net, ww]) // eslint-disable-line react-hooks/exhaustive-deps
  const allNodes = useMemo(() => (zmodel ? [...fused.zones, ...zmodel.districts] : fused.zones), [fused, zmodel])
  const zonesRef = useRef<ZoneState | null>(null), zmodelRef = useRef(zmodel); zmodelRef.current = zmodel
  /** the zone state changed: save it, derive the ledger, save + show that (no new ledger when nothing moved) */
  const putZones = (zs: ZoneState) => {
    const m = zmodelRef.current; if (!m) return
    if (zs !== zonesRef.current) { zonesRef.current = zs; saveZones(zs) }
    const cur = spreadRef.current ?? loadSpread(clock()), clean = cleanOf(zs, m)
    if (spreadRef.current && clean.join() === cur.clean.join()) return
    const s = { ...cur, at: Math.max(cur.at, clock()), clean }; saveSpread(s); spreadRef.current = s; setSpread(s)
  }
  /** a champion went down on node `id` (or a mate's / a check's clear): the zone rules decide what it clears */
  const zoneDown = (id: string) => { const zs = zonesRef.current, m = zmodelRef.current; if (zs && m) putZones(downAt(zs, m, id, clock())) }
  // M156 s2: in a party, a guest's Wilds is the HOST's (guest-wilds.ts). `ledger` null = my own Wilds, every value below as it was.
  const ownInf = useRef<{ held: string | null; lost: readonly string[] }>({ held: null, lost: [] })
  const guest = useGuestWilds(allNodes, () => { const s = spreadRef.current, n = netRef.current; return s && n ? { clean: s.clean, grey: Object.keys(smapRef.current.grey), season: n.season, held: ownInf.current.held, lost: [...ownInf.current.lost] } : null }, zone.kind === 'wilds' && !!ww)
  const guestRef = useRef(guest); guestRef.current = guest
  const visited = useRef<string[]>([])   // sections stood in on this visit (shown, never saved)
  useEffect(() => { visited.current = []; smapPrev.current = null }, [guest.host])
  const viewMap = useCallback((m: SpreadMap): SpreadMap => guest.ledger ? guestMap(m, guest.ledger, visited.current) : m, [guest.ledger])
  const catchUp = useCallback((cur: SpreadState) => {
    void cur
    // BETA M445 s2: THE CREEP (districts.ts rollCreep) replaces the old return roll + neglect: only a city with an uncleared district
    // greys wilds, outward from its ring; districts, camps and city ground never grey. Never the zone the keeper stands in, the
    // Glade's, a settlement's or Lingston's (kept).
    const now = clock(), zs = zonesRef.current, m = zmodelRef.current, nw = netRef.current
    if (!zs || !m || !nw) return [] as string[]   // no network read = no roll (it could not know the settlements)
    const exempt = new Set([SETTLEMENT, ...nw.settlements, ...(zoneRef0.current === 'wilds' ? [pos.current] : []), ...keptPoints()].map(k => ownerAt(k.x, k.z)).filter((k): k is string => !!k))
    const r = guestRef.current.still() ? { s: zs, turned: [] as string[] } : rollCreep(zs, liveCities(), m.wilds, now, exempt)
    if (r.turned.length) setSmap({ ...smapRef.current, grey: { ...smapRef.current.grey, ...Object.fromEntries(r.turned.map(id => [id, now])) } })   // the guest view + the grow toast read it
    putZones(r.s)
    return r.turned
  }, [nodesByTile]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!allNodes.length || !zmodel || !net) return
    let cur = loadSpread(clock())
    // M235 s1: an old save (keyed by sections) converts onto zones once (spread-map.ts toZones), with Lamps Out's picked node
    if (!smapRef.current.zones || cur.clean.some(id => fused.zoneOf.has(id))) {
      const z = toZones(smapRef.current, cur.clean, fused); cur = { ...cur, clean: z.clean }
      if (hasSpread()) saveSpread(cur)
      setSmap(z.m)
      const t0 = loadTut(); if (t0.m70node && fused.zoneOf.has(t0.m70node)) saveTut({ ...t0, m70node: fused.zoneOf.get(t0.m70node)! })
    }
    setSmap(startRule(smapRef.current, { now: clock(), seed: Math.floor(Math.random() * 4294967296) }))   // once per save
    // BETA M445 s2: the zone state, once per save: an existing save migrates (districts.ts migrateZones: every gate it opened stays
    // open, a settlement whose old zone was clean counts its district / camp cleared; the wilds start clear)
    if (!zonesRef.current) {
      const z0 = loadZones()
      zonesRef.current = z0 ?? migrateZones({ clean: cur.clean, gates: gatesClearedRef.current, now: clock(), seed: Math.floor(Math.random() * 4294967296) }, liveCities(), net.settlements, ownerAt)
      if (!z0) saveZones(zonesRef.current)
    }
    putZones(zonesRef.current)
    const n = catchUp(cur).length
    if (n) hudSay(`While you were away, the grey spread to ${n} place${n === 1 ? '' : 's'}.`, 'info', 6)
    const id = setInterval(() => { const c = spreadRef.current; if (c && !guestRef.current.still()) catchUp(c) }, 20000)   // live: the tick below says the grow toast
    return () => clearInterval(id)
  }, [allNodes, catchUp, zmodel, net]) // eslint-disable-line react-hooks/exhaustive-deps
  const skipDays = useCallback((d: number) => {
    const cur = spreadRef.current; if (!cur) return
    skew.current += d * GAME_DAY_MS; saveSkew(skew.current)
    const turned = catchUp(cur), s = spreadRef.current!
    hudSay(`Day ${Math.floor((clock() - s.epoch) / GAME_DAY_MS)} · ${allNodes.length - s.clean.length}/${allNodes.length} infected${turned.length ? ` · +${turned.length} spread` : ''}`, 'info', 5)
  }, [allNodes, catchUp]) // eslint-disable-line react-hooks/exhaustive-deps
  // ★ BETA M161 (canon 4bdec6b; Alex 11-28 join = union, leave = keep everything): a cluster's ONE Wilds ledger (cluster-ledger.ts).
  // While she stands in a cluster her clears + clue count go up and the cluster's come back into her own save, so leaving keeps it all.
  useClusterLedger({ on: !!cl0.view?.members.some(m => m.user_id === cl0.me), spread: () => spreadRef.current, smap: () => smapRef.current, season: () => netRef.current?.season ?? null,
    apply: (s, m) => { setSmap(m); const zs = zonesRef.current, zm = zmodelRef.current; if (zs && zm) putZones(absorb(zs, zm, s.clean, clock())); else { saveSpread(s); spreadRef.current = s; setSpread(s) } }, rev: spread?.clean.join() ?? '' })
  const ownNodes = useMemo(() => spread ? allNodes.filter(n => !spread.clean.includes(n.id)) : [], [allNodes, spread])
  const nodes = useMemo(() => { if (!guest.ledger) return ownNodes; const c = new Set(guest.ledger.clean); return allNodes.filter(n => !c.has(n.id)) }, [allNodes, ownNodes, guest.ledger])
  // ownership is per tile (a node owns the nearest ground in ITS tile), the same rule the tile's borders are drawn with
  const nodeOwner = useMemo(() => ww && allNodes.length ? (x: number, z: number) => {
    const { tx, ty } = tileOf(x, z), t = ww.at(tx, ty); if (!t) return undefined
    return zoneId(ownerOf(nodesByTile.get(t.name) ?? [], x, z)?.id) ?? undefined
  } : undefined, [ww, allNodes, nodesByTile, fused])
  // BETA M399 s3: a settlement's Hollows = the zone its middle stands in; that zone clean in the keeper's OWN ledger (champion down) =
  // the settlement cleared, saved in the keeper's list (only grows: a gate once open stays open). A guest in a party writes none.
  useEffect(() => {
    if (!spread || !net || !zmodel || guest.ledger) return
    // BETA M445 s2: a settlement's Hollows = its node (district-wire.ts settlementLedgerNode: its district inside a city, else its camp's zone)
    const nodeAt = (x: number, z: number) => { const p = net.settlements.find(q => q.x === x && q.z === z); return p ? settlementLedgerNode(zmodel, liveCities(), p)?.id : null }
    const next = withCleared(net, gatesClearedRef.current, nodeAt, spread.clean)
    if (next !== gatesClearedRef.current) { gatesClearedRef.current = next; saveCleared(next); setGatesCleared(next) }
  }, [spread, net, zmodel, guest.ledger])
  // what the fight and the plumes need: the infected nodes near you (963 mounds would sink the frame rate)
  const [nearKey, setNearKey] = useState('')
  const nearNodes = useMemo(() => { const p = pos.current; return nodes.filter(n => Math.abs(n.x - p.x) < 450 && Math.abs(n.z - p.z) < 450) }, [nodes, nearKey]) // eslint-disable-line react-hooks/exhaustive-deps
  // the countries on the fold map, and which one the keeper stands in (HUD), off the same nearest-node rule
  // M128 s1: THE WEEKLY INFECTIONS (infection.ts; owner-only: use-infection.tsx). A held settlement = a champion + Hollow ground round
  // its homes; a lost one = the ground alone. With none, every value below IS the old one (same object).
  const ownInfection = useInfections({ away: () => guestRef.current.still(), guest: !!guest.ledger, host: guest.host, net, fog, tileOff, clock, pos, inWilds: zone.kind === 'wilds', fighting: () => liveSolids.combat?.champ?.nodeId ?? null, walkable: (x, z) => !!ww && ww.walkable(x, z), canRead: () => !frozen.current && !fading.current })
  ownInf.current = ownInfection
  const infection = useMemo(() => { if (!guest.ledger || !net) return ownInfection; const state = guestInfection(guest.ledger, net.season); return { ...ownInfection, state, held: state.active?.id ?? null, lost: state.lost } }, [ownInfection, guest.ledger, net])
  const infectionRef = useRef(infection); infectionRef.current = infection
  const infKey = `${infection.held ?? ''}|${infection.lost.join()}`
  const infAll = useMemo(() => net && ww ? infectNodes(infectionRef.current.state, net.settlements, p => championSpot(p, builtFolkSpots(p, folkOf(p, net.season), net.season), (x, z) => ww.walkable(x, z)), (x, z) => { const { tx, ty } = tileOf(x, z); return ww.at(tx, ty)?.name ?? '' }, BIOME.meadow) : NO_NODES, [net, ww, wrev, infKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const infNodes = infAll
  /** the settlements that stand (a lost one is gone until the season purge) */
  const standing = useMemo(() => net && infection.lost.length ? { ...net, settlements: net.settlements.filter(p => !infection.lost.includes(p.id)) } : net, [net, infKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const standingRef = useRef(standing); standingRef.current = standing
  const fightNodes = useMemo(() => { if (!infNodes.length) return nearNodes; const p = pos.current; return [...nearNodes, ...infNodes.filter(n => Math.abs(n.x - p.x) < 450 && Math.abs(n.z - p.z) < 450)] }, [nearNodes, infNodes])
  // M445 s4: the GROUND (HUD tag, waymarks, __ather.ownerAt) asks the district first: inside a ring the old zones are always clean, so an
  // uncleared district read 'cleared ground'. M445 s5 (Alex 12-07): the fight's strays read the same ground, so Hollows pool in an
  // uncleared district until it is cleared (combat.ts strayGround); cleared districts stay quiet, the wilds outside rings are unchanged.
  const groundNode = useMemo(() => nodeOwner && districtFirst(liveCities, nodeOwner), [nodeOwner])
  const groundOwner = useMemo(() => !groundNode || !infNodes.length || !net ? groundNode : (x: number, z: number) => infectedGround(infectionRef.current.state, net.settlements, x, z) ?? groundNode(x, z), [groundNode, infNodes, net])
  // M235: + each infected zone's old section ids, so a waymark bound on a section before the fuse still reads its zone (M75)
  const infectedSet = useMemo(() => new Set([...nodes, ...infNodes].flatMap(n => [n.id, ...(fused.members.get(n.id) ?? [])])), [nodes, infNodes, fused])
  infRef.current = infectedSet
  // M70 s2: the spread map's tick, every 4 s: uncover where you stand, grow toasts for watched sections that turned Hollow ground.
  // The first read after a load only records (no toast on reload).
  const [smapTick, setSmapTick] = useState(0)
  const smapPrev = useRef<Record<string, AreaState> | null>(null)
  const nodesRef0 = useRef<WildsNode[]>([]); nodesRef0.current = ownNodes   // M70 s1: Chamomile's ask aims at the nearest
  // each loaded tile's borders in its LOCAL coords (the minimap composes per tile; the fold map shows the tile you are in)
  const regionsByTile = useMemo(() => {
    const m = new Map<string, { id: string; poly: { x: number; z: number }[]; state: AreaState }[]>()
    if (!ww) return m
    for (const name of ww.loaded.keys()) {
      const t = ww.byName.get(name)!, ox = t.tx * TILE_M, oz = t.ty * TILE_M
      const local = (nodesByTile.get(name) ?? []).map(n => ({ ...n, x: n.x - ox, z: n.z - oz }))
      m.set(name, mergeRegions(nodeRegions(local, TILE_M, TILE_M), id => fused.zoneOf.get(id) ?? id).map(r => ({ ...r, state: areaState(viewMap(smap), r.id, infectedSet.has(r.id)) })))   // M70 s2, M235: one outline + one of three states per zone
      for (const n of infNodes) { const st = n.tile === name && net?.settlements.find(p => infectId(p.id) === n.id); if (st) m.get(name)!.push({ id: n.id, state: 'hollow', poly: Array.from({ length: 24 }, (_, k) => ({ x: st.x - ox + Math.cos(k * Math.PI / 12) * INFECT_R, z: st.z - oz + Math.sin(k * Math.PI / 12) * INFECT_R })) }) }   // M128
    }
    return m
  }, [ww, wrev, nodesByTile, fused, infectedSet, smap, smapTick, infNodes, net, viewMap]) // eslint-disable-line react-hooks/exhaustive-deps
  const regions = regionsByTile.get(hereTile) ?? []
  useEffect(() => {   // M70 s2: the spread map's tick
    if (zone.kind !== 'wilds' || !ww || !nodeOwner) return
    const placeOf = (id: string) => { const n = allNodes.find(x => x.id === id); return n ? ZONE_NAME[zonesOf(ww, n.tile)(n.i, n.j)] : 'the Wilds' }
    const tick = () => {
      const p = pos.current, here = nodeOwner(p.x, p.z), now = clock()
      if (here) { if (guestRef.current.still()) { if (guestRef.current.ledger && !visited.current.includes(here)) visited.current.push(here) } else setSmap(uncover(smapRef.current, here, now)) }
      const m = viewMap(smapRef.current), next: Record<string, AreaState> = {}
      for (const id of Object.keys(m.seen)) next[id] = areaState(m, id, infectedSet.has(id))
      if (smapPrev.current) { const c = changes(smapPrev.current, next); if (c.grew.length) hudSay(growLine(placeOf(c.grew[0])), 'info', 6); else if (c.cleared.length) hudSay(clearLine(), 'info', 4) }
      const moved = !smapPrev.current || Object.keys(next).some(k => smapPrev.current![k] !== next[k])
      smapPrev.current = next
      if (moved) setSmapTick(k => k + 1)   // the regions re-tint only when a state moved
    }
    ;(window as unknown as { __spreadMap?: unknown }).__spreadMap = () => ({ first: smapRef.current.first, seen: Object.keys(smapRef.current.seen), here: nodeOwner(pos.current.x, pos.current.z) ?? null,
      state: (id: string) => areaState(viewMap(smapRef.current), id, infectedSet.has(id)), place: placeOf, grey: () => Object.keys(viewMap(smapRef.current).grey), rule: smapRef.current.rule ?? null,
      infected: (id: string) => infectedSet.has(id), zones: allNodes.length, sections: rawNodes.length, zoneOf: (id: string) => fused.zoneOf.get(id) ?? null,
      members: (id: string) => fused.members.get(id) ?? [], clean: () => [...(spreadRef.current?.clean ?? [])], exempt: () => ZONE_RULE,
      height: (x: number, z: number) => wwRef.current?.heightAt(x, z) ?? null, loaded: (x: number, z: number) => !!wwRef.current?.tileAtPoint(x, z) })   // checks read it (m70-spread-check, m235-zones-check)
    tick(); const id = setInterval(tick, 4000); return () => clearInterval(id)
  }, [zone.kind, ww, nodeOwner, infectedSet, allNodes, viewMap]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {   // M70 s2: spread.map.first, Chamomile's line the first time the spread map is opened with ground uncovered (once)
    if (panel?.kind !== 'map' || guestRef.current.still()) return   // M156 s2: not over another keeper's Wilds
    const f = firstLook(smapRef.current); if (f.fire) { setSmap(f.m); if (walkBlockRef.current !== 'map') hudSay(`Chamomile: ${firstLine()}`, 'info', 7) }   // M351 s2: W10 says it under the lock
  }, [panel?.kind]) // eslint-disable-line react-hooks/exhaustive-deps
  const hereOff = useMemo(() => { const t = ww?.byName.get(hereTile); return t ? { x: t.tx * TILE_M, z: t.ty * TILE_M } : { x: 0, z: 0 } }, [ww, hereTile])
  const groundRef = useRef<(x: number, z: number) => string | null>(() => null)
  groundRef.current = (x, z) => { const id = groundOwner?.(x, z); return id ? (infectedSet.has(id) ? 'infected ground' : 'cleared ground') : null }
  const gardenRef = useRef(garden); gardenRef.current = garden
  const onCombat = useCallback((evs: CombatEvent[]) => {
    let got = 0
    // M118 s1: Hollows dispersed with party spirits walking beside the keeper fill their growth bars (canon c01931e/05f3d0d)
    const exp = evs.reduce((n, e) => n + (e.kind === 'hit' && e.killed ? GROWTH.KILL_EXP : e.kind === 'champ-down' && e.here !== false ? GROWTH.CHAMP_EXP : 0), 0)
    if (exp > 0) {
      const beside = followIds().filter(inParty), grew = fightExp(beside, exp)
      if (grew.length) { const pots = getPots(); setToast(grew.map(id => { const p = pots[id]; return grownLine(p ? SPECIES_NAMES[speciesOf(p.seed)] : TRAIN_UI.unknown) }).join(' ')) }
    }
    for (const e of evs) {
      if (e.kind === 'pickup') { got += e.amount; sfx('pickup-grey-matter') }
      if (e.kind === 'reload-dry') { const t = performance.now() / 1000; if (t - dryAt.current > 2) { dryAt.current = t; hudSay(RELOAD_DRY_LINE, 'info') } }   // M78
      if (e.kind === 'champ-break') setToast(e.bar === 0 ? 'It sinks into the ooze, and more come crawling out.' : 'It sinks again. When it rises it moves wrong, wild.')
      if (e.kind === 'zone-clear' && outcomeOf(e.nodeId) === 'infection') { infectionRef.current.down(e.nodeId); continue }   // M348 s5: a mate's kill of a settlement's infection: the world host's infection, saved once
      if (e.kind === 'zone-clear') { const cur = spreadRef.current; if (cur && !cur.clean.includes(e.nodeId) && !guestRef.current.ledger) zoneDown(e.nodeId); continue }   // M348 s4: a mate's kill, told the world host: its ONE ledger, once
      if (e.kind === 'champ-down' && guestRef.current.ledger) guestRef.current.noteDown(e.nodeId)   // M156 s3: one kill, the host's ground
      if (e.kind === 'champ-down' && infectionRef.current.down(e.nodeId)) { hudSay(clearLine(), 'info', 4); continue }   // M128: a settlement's infection, never the spread's ledger
      if (e.kind === 'champ-down') {
        setToast('The grey thins here. For now.')
        { const t0 = loadTut(), t1 = m70Down(t0, e.nodeId, pickTarget(nodesRef0.current)?.id ?? null); if (t1 !== t0) saveTut(t1) }   // M70 s1: Lamps Out's big one
        const cur = spreadRef.current, had = !!guestRef.current.ledger && !!cur?.clean.includes(e.nodeId)   // M156 s3: a guest whose own node is already clear: nothing to write
        { if (!had) setSmap(tend(smapRef.current, e.nodeId, clock())); smapPrev.current = smapPrev.current && { ...smapPrev.current, [e.nodeId]: 'clear' }; hudSay(clearLine(), 'info', 4) }   // M70 s2: its area reads Clear
        if (cur && !had) zoneDown(e.nodeId)   // M445 s2: the zone rules (a district / camp: cleared for good)
      }
      if (e.kind === 'down') {
        { const p = pos.current; fallAndDrop(p.x, heightRef.current(p.x, p.z), p.z) }   // M20: the bag stays where they fell (death-pack.tsx)
        chainDeath()   // M73: the first death arms Morel's ping (it waits for the pack; opening-chain.ts)
        setToast('The Hollows dragged you under. The fold caught you and set you down at home.')
        setTimeout(() => setReviveKey(k => k + 1), 400)
        goHome()   // M71 s1: the plot, or the Glade before Greg folds one
      }
    }
    if (got) { const g = { ...gardenRef.current, grey: gardenRef.current.grey + got }; setGarden(g); saveGarden(g) }
  }, [arrive, allNodes, goHome])

  /** P1 11-30: stream round (x, z) until `tile` is in (a failed fetch is swallowed by stream and retried only on the next tile change) */
  const streamIn = async (w: WildsWorld, x: number, z: number, tile: string) => { for (let k = 0; k < 4; k++) { await stream(w, x, z); if (w.loaded.has(tile)) return true; await new Promise(r => setTimeout(r, 1500)) } return false }
  const travel = useCallback((d: Dest) => {
    if (d.kind === 'home') { goHome(); return }
    if (d.kind === 'glade') { arriveGlade(); return }   // M67 s1b: a visit lands where a newborn wakes, facing Greg
    if (d.kind === 'waymark') {
      if (!ww) { setToast('The Wilds are still loading.'); return }
      // M75 s2 (Magii d3bf5e9): a waymark whose ground went grey again is DARK: no travel until the ground is cleared again
      const v = canTravel(d.w, infectedSet, infectionRef.current.lost); if (!v.ok) { setToast(v.why); return }
      // M396 s1 (?ather2=1): a waymark bound on v1 land that is not on the v2 map lands at Greg's stone (§A4 respawn rule)
      const v2 = ather2FromUrl(location.search), w0 = v2Spot(v2, d.w, ww.byName.has(d.w.tile), GREG_WAYMARK)
      // a waymark is saved in its tile's own coords; the world is one space, so place it, load round it, then arrive
      const o = ww.offsetOf(w0.tile), x0 = w0.x + o.x, z0 = w0.z + o.z
      // M147: beside the stone on clear ground, facing it, never in it
      // P1 11-30: a tile fetch that failed (a deploy's restart window) left the stone's tile unloaded and the keeper under the map:
      // retry the stream, and never arrive on ground that is not in (the walker also holds a spawn until its ground answers)
      streamIn(ww, x0, z0, w0.tile).then(async ok => {
        setWrev(ww.rev); if (!ok) { setToast('The Wilds are still loading.'); return }
        const g = ww.offsetOf(GREG_WAYMARK.tile), w = v2Spot(v2, w0, ww.walkable(x0, z0), GREG_WAYMARK), x = w === w0 ? x0 : GREG_WAYMARK.x + g.x, z = w === w0 ? z0 : GREG_WAYMARK.z + g.z
        if (w !== w0) { await streamIn(ww, x, z, w.tile); setWrev(ww.rev) }
        setHereTile(w.tile); arrive({ kind: 'wilds', tile: w.tile }, besideStone({ x, z }, openAtRef.current, ww.heightAt))
      })
      return
    }
    if (d.kind === 'brightstead') {   // BETA M402 s5 (spine act 5 only): the map's Brightstead stop sets the keeper down at the tower's door
      if (!ww) { setToast('The Wilds are still loading.'); return }
      // M396 s4: v2 = Brightstead's tower square (M438 s1: in the painted city, settlement-gates BRIGHTSTEAD_TOWER_AT): stream ITS tile; ?wilds1=1 = beside Greg's stone as before
      const v2 = ather2FromUrl(location.search), o = ww.offsetOf(GREG_WAYMARK.tile), gx = v2 ? BRIGHTSTEAD_TOWER_AT.x : o.x + GREG_WAYMARK.x, gz = v2 ? BRIGHTSTEAD_TOWER_AT.z : o.z + GREG_WAYMARK.z
      const bt = v2 ? ww.at(tileOf(gx, gz).tx, tileOf(gx, gz).ty)?.name : GREG_WAYMARK.tile
      if (!bt) return
      streamIn(ww, gx, gz, bt).then(ok => {
        setWrev(ww.rev); if (!ok) { setToast('The Wilds are still loading.'); return }
        const site = champSite.current ?? (champSite.current = champSiteOf(ww, netRef.current))
        if (!site) { setToast('The Wilds are still loading.'); return }
        const t = buildTower(champTowerSeed(saveOwner() ?? spineKeeperName()), site, ww.heightAt), out = t.route[0], dr = t.door
        const tile = ww.at(tileOf(out.x, out.z).tx, tileOf(out.x, out.z).ty)?.name ?? GREG_WAYMARK.tile
        setHereTile(tile); arrive({ kind: 'wilds', tile }, { x: out.x, z: out.z, yaw: Math.atan2(out.x - dr.x, out.z - dr.z) })
      })
      return
    }
    if (d.kind === 'gate') {   // BETA M399 s2: a gate: Brightstead's (Greg's portal) or a cleared settlement's. A shut one refuses.
      if (!ww) { setToast('The Wilds are still loading.'); return }
      const g = gatesNow().find(q => q.id === d.id), at = g && gateArrival(g)
      if (!at) { setToast(GATE_REFUSED); return }
      const tile = ww.at(tileOf(at.x, at.z).tx, tileOf(at.x, at.z).ty)?.name
      if (!tile) return
      streamIn(ww, at.x, at.z, tile).then(ok => { setWrev(ww.rev); if (!ok) { setToast('The Wilds are still loading.'); return } setHereTile(tile); arrive({ kind: 'wilds', tile }, at) })
      return
    }
    if (d.kind === 'lingston') {   // BETA M402 s7 (spine only): the map's Lingston stop sets the keeper down on the ATC's Green
      if (!ww) { setToast('The Wilds are still loading.'); return }
      const l = atcLanding(), tile = ww.at(tileOf(l.x, l.z).tx, tileOf(l.x, l.z).ty)?.name
      if (!tile) return
      streamIn(ww, l.x, l.z, tile).then(ok => { setWrev(ww.rev); if (!ok) { setToast('The Wilds are still loading.'); return } setHereTile(tile); arrive({ kind: 'wilds', tile }, l) })
      return
    }
    // Athernyx: out through a city's door off the hall (hub's ?at= sets you down at that pitstop).
    setPanel(null); setFade(1)
    setTimeout(() => { window.location.href = `/shimmer/open/continent?at=${encodeURIComponent(d.id)}` }, 380)
  }, [ww, arrive, goHome, infectedSet])

  // THE HALLWAY (gates.md, ruled 11-14): any door to any door. Arriving from the continent map with ?waymark=<id>
  // sets the keeper down at that bound waymark. An id the keeper has not bound is refused (the threshold instead).
  const landed = useRef(false)
  // BETA M402 s4 (?spine=1, act 4): through the Rune Hold gate (continent/spine-gate.tsx sends ?spinegate=1): the keeper steps out
  // in the Glade (glade:arrive), the spine records it, and Greg's T11 opens (below). Off the spine the param is dropped.
  const [gateArrived, setGateArrived] = useState(false)
  useEffect(() => {   // M539: no wait on the Wilds (the Glade needs none; the wait was the ~3 s the plot showed)
    if (landed.current) return
    const q = new URLSearchParams(window.location.search)
    if (q.get('spinegate') !== '1') return
    landed.current = true
    const url = new URL(window.location.href); url.searchParams.delete('spinegate'); window.history.replaceState(null, '', url)
    const s = getSpine(); if (!s || s.act < 4) return
    if (s.act === 4) putSpine(throughGate(s))
    whenGladePeopleKnown(() => arrive({ kind: 'glade' }, gladeGateHopSpot())); setGateArrived(true)   // M545: T12's arch in frame past Greg (glade-cluster gladeGateHopSpot)
  }, [arrive])
  useEffect(() => {
    if (landed.current || !ww) return
    const id = new URLSearchParams(window.location.search).get('waymark')
    if (!id) return
    landed.current = true
    const url = new URL(window.location.href); url.searchParams.delete('waymark'); window.history.replaceState(null, '', url)
    const w = id === GREG_WAYMARK.id ? GREG_WAYMARK : loadWaymarks().find(k => k.id === id)
    if (!w) { setToast('That door is not bound to anything you have walked to. You are home.'); return }
    travel({ kind: 'waymark', w })
  }, [ww, travel])

  // WHERE YOU WERE (last-spot.ts, Alex 11-19: "if the page refreshes i should still be in the same spot"). A load with a
  // saved Wilds spot sets the keeper back down there (after the Hallway's ?waymark=, which wins; ?home=1 goes home). While
  // out in the Wilds the spot is saved every 3 s and as the page hides; arriving HOME (epoch > 0: a real arrival, not the
  // page's first plot frame) clears it, so dying or folding home starts the next load at home.
  // ★ NO HOME FLASH (Alex 11-20: "if i refresh the screen the game takes me to the homeplot for a sec, then the last location"):
  // the page's first zone is the plot, and the Wilds stream in after it. When a resume is coming, the veil is UP before the
  // first paint (layout effect, no fade-in) and stays up until arrive() takes over its own fade; a resume that turns out
  // void (tile unknown) or never lands lifts it.
  const [resuming, setResuming] = useState(false)
  useLayoutEffect(() => {
    // M67 s1a: a keeper who left off in the closed Glade wakes there (its spot carries GLADE_TILE, never a Wilds tile)
    const gs = resumeFrom(window.location.search, loadSpot(), n => n === GLADE_TILE)
    if (gs) { landed.current = true; arrive({ kind: 'glade' }, { x: gs.x, z: gs.z, yaw: gs.yaw }); return }
    if (!resumeFrom(window.location.search, loadSpot(), () => true)) return
    setResuming(true)
    // M187: the load screen's percent = the Wilds bytes this resume fetches (shared/load-progress.ts): the index, the ring
    // at Greg's waymark the page always streams, the ring at the spot. Reserved now; what is not fetched is released below.
    loadMeter.reserve('wilds', hintFor(`${wildsBase()}/tiles.json`) + 18 * TILE_BYTES)   // M396 s1: the v2 index under ?ather2=1
    const cap = setTimeout(() => { loadMeter.release('wilds'); setResuming(false) }, 20000)
    return () => { clearTimeout(cap); loadMeter.release('wilds') }
  }, [])
  useEffect(() => {
    if (landed.current || !ww) return
    const v2 = ather2FromUrl(window.location.search)   // M396 s1: on the v2 map a v1 spot off its land wakes at Greg's stone (§A4)
    const sp = resumeFrom(window.location.search, loadSpot(), n => v2 ? n !== GLADE_TILE : !!ww.byName.get(n))
    if (!sp || sp.tile === GLADE_TILE) { loadMeter.release('wilds'); setResuming(false); return }
    landed.current = true
    // M187: Greg's ring is in; what is left is exactly the spot's tiles not loaded yet, so the budget becomes that
    loadMeter.budgetTo('wilds', wanted(ww, sp.x, sp.z).filter(n => !ww.loaded.has(n)).length * TILE_BYTES)
    stream(ww, sp.x, sp.z).then(() => {
      loadMeter.release('wilds'); setWrev(ww.rev)
      const ok = ww.byName.has(sp.tile) && ww.walkable(sp.x, sp.z), g = GREG_WAYMARK
      const at = v2Spot(v2, { tile: sp.tile, x: sp.x, z: sp.z, yaw: sp.yaw }, ok, { tile: g.tile, ...besideStone({ x: g.x, z: g.z }, openAtRef.current, ww.heightAt) })
      const go = () => { setHereTile(at.tile); arrive({ kind: 'wilds', tile: at.tile }, { x: at.x, z: at.z, yaw: at.yaw }); setResuming(false) }
      if (at.tile === sp.tile) go(); else stream(ww, at.x, at.z).then(() => { setWrev(ww.rev); go() })
    })
  }, [ww, arrive])
  const hereTileRef = useRef(hereTile); hereTileRef.current = hereTile
  const fadeRef = useRef(fade); fadeRef.current = fade
  // M71 s1 backstop: any other way onto your own plot before Greg folds it (the routes above already go to the Glade) lands in the Glade
  useEffect(() => { if (zone.kind === 'plot' && epoch > 0 && !visitNow && !gardenOpen(loadTut())) arriveGlade() }, [zone, epoch])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // M156: not for a guest with no garden of their own: a reload on a mate's plot must wake them where they came from, not on ground Greg has not folded
    if (zone.kind === 'plot') { if (epoch > 0 && gardenOpen(loadTut())) clearSpot(); return }
    const glade = zone.kind === 'glade'   // M67 s1a: the closed Glade keeps a spot too, so a reload wakes you in it
    // M67 s1b fix: write the arrival point NOW. The tick below only saves once the veil is down (up to ~2.5 s) and then every
    // 3 s, so a reload in the first seconds after the Glade's gate read the OLD spot and woke the keeper back in the Glade.
    saveSpot(makeSpot(glade ? GLADE_TILE : hereTileRef.current, spawn.x, spawn.z, spawn.yaw))
    const save = () => { if (fadeRef.current === 0) { const p = poseRef.current; saveSpot(makeSpot(glade ? GLADE_TILE : hereTileRef.current, p.x, p.z, p.yaw)) } }
    const hide = () => { if (document.visibilityState === 'hidden') save() }
    const t = setInterval(save, 3000)
    window.addEventListener('pagehide', save); document.addEventListener('visibilitychange', hide)
    return () => { clearInterval(t); window.removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', hide) }
  }, [zone, epoch])   // eslint-disable-line react-hooks/exhaustive-deps -- spawn changes with every arrival (epoch)

  // BORN AT MOONWELL (BETA M31, Alex 11-19: 'the start loses new keepers'). A keeper born on this page (the rune chosen)
  // opens their eyes at Moonwell Glade beside Greg, not on the plot: set down at his waymark (~6.6 m from his bench) behind
  // the Born beat + the creator, turned to FACE him (the waymark's own yaw looks past him). Waits for the Wilds if they are
  // still streaming. A returning keeper never fires it (born already), so they load as today; the plot stays theirs.
  const [bornPending, setBornPending] = useState(false)
  useEffect(() => { const on = () => setBornPending(true); window.addEventListener(BORN_EVENT, on); return () => window.removeEventListener(BORN_EVENT, on) }, [])
  useEffect(() => {
    if (!bornPending) return
    setBornPending(false)
    { const s = gladeNewbornSpot(); saveSpot(makeSpot(GLADE_TILE, s.x, s.z, s.yaw)) }   // M156: a reload before the veil lifts still wakes in the Glade
    // ★ M67 s1a (Alex 11-22, docs/tutorial-cluster.md): a newborn opens their eyes in the CLOSED Glade, in Greg's garden, facing
    // him (glade-cluster.ts gladeNewbornSpot), no longer at Moonwell in the open Wilds. The Glade needs no streaming.
    arriveGlade()
  }, [bornPending, arrive])
  // M67 s1a: out of the Glade by its gate to the Wilds at Greg's waymark. M172 (Alex 11-25): the gate opens the fold map like every
  // other Ather gate, and THIS is what its Gregory's waymark stop does from the Glade (travel, below in gladeTravel).
  // M67 s1b fix: picked before the Wilds have loaded, the exit WAITS for them (one pending exit) instead of asking for a retry
  const [gatePending, setGatePending] = useState(false)
  const leaveGlade = useCallback(() => {
    if (!ww) { setPanel(null); setGatePending(true); hudSay('The gate opens onto the Wilds...', 'info', 3); return }
    const o = ww.offsetOf(GREG_WAYMARK.tile), x = GREG_WAYMARK.x + o.x, z = GREG_WAYMARK.z + o.z
    stream(ww, x, z).then(() => { setWrev(ww.rev); setHereTile(GREG_WAYMARK.tile); arrive({ kind: 'wilds', tile: GREG_WAYMARK.tile }, besideStone({ x, z }, openAtRef.current, ww.heightAt), true); hudSay('The Wilds', 'zone') })
  }, [ww, arrive])
  useEffect(() => { if (gatePending && ww) { setGatePending(false); if (zone.kind === 'glade') leaveGlade() } }, [gatePending, ww, zone, leaveGlade])
  const gladeTravel = useCallback((d: Dest) => {
    setGatePending(false)   // the latest pick wins over an exit still waiting for the Wilds
    if (zone.kind === 'glade' && d.kind === 'waymark' && d.w.id === GREG_WAYMARK.id && canTravel(d.w, infectedSet, infectionRef.current.lost).ok) leaveGlade(); else travel(d)
  }, [zone, infectedSet, leaveGlade, travel])
  // M172: E at the Glade's gate under an arrival veil opens the map once the veil is down, if the keeper still stands at the gate
  const gateQueued = useRef(false)
  useEffect(() => {
    if (fade || !gateQueued.current) return
    gateQueued.current = false
    if (zone.kind === 'glade' && near.current?.kind === 'gate') { if (tutGuide().on) leaveGlade(); else setPanel(p => p ?? { kind: 'map', view: 'ather', travel: true }) }   // M251 s2: straight out in the tutorial
  }, [fade, zone])
  const gladeFall = arriveGlade

  // M84 s3b: the Wilds read published zone builds + tags the way the Glade does (zone-parts.ts / zone-tags.ts). The layer came with
  // ensureEdits (before ww exists); a part stands only once its tile is loaded (heightAt is -Infinity off the loaded land), so the
  // parts re-derive as tiles stream (wrev) and only re-key the world when the set of placed parts actually changes
  const wildsZones = useMemo(() => ww ? publishedZones(zonesJsonLive()) : [], [ww])
  const wildsPartsNow = useMemo(() => ww && wildsZones.length ? zoneParts(wildsZones, ww.heightAt) : [], [ww, wrev, wildsZones])   // eslint-disable-line react-hooks/exhaustive-deps
  const wildsPartsSig = wildsPartsNow.map(p => `${p.key}@${p.y.toFixed(2)}`).join()
  const wildsParts = useMemo(() => wildsPartsNow, [wildsPartsSig])   // eslint-disable-line react-hooks/exhaustive-deps
  // M85 s1: the Wilds' published scenery (World Builder Scenery mode): stands on the ground, drawn, solid where it blocks
  // M241: the wild forage spots of the loaded tiles (woodland Moonberry bushes, Firewort at the Scald's edge) + the owner's placed bushes
  const wildsForage = useMemo(() => { if (!ww) return [] as ForageSpot[]
    const tiles = [...ww.loaded.keys()].map(n => ww.byName.get(n)).filter((t): t is NonNullable<typeof t> => !!t)
    const water = (x: number, z: number) => Number.isFinite(ww.heightAt(x, z)) && ww.biomeAt(x, z) === BIOME.water   // M261: shore Moonberry where land meets open water (an unloaded tile is not water)
    const shaded = (x: number, z: number) => ww.biomeAt(x, z) === BIOME.woods && ww.canopyAt(x, z) >= NIGHTBEAD_CANOPY && ww.walkable(x, z) && !ww.keepOut?.(x, z)   // M112: wild Nightbead under canopy
    return [...[...wildSpots(tiles, ww.index.tiles), ...shoreSpots(tiles, water), ...nightbeadSpots(tiles, shaded)].filter(s => Number.isFinite(ww.heightAt(s.x, s.z)) && ww.biomeAt(s.x, s.z) !== BIOME.water && ww.walkable(s.x, s.z) && !ww.keepOut?.(s.x, s.z)), ...placedSpots(wildsPublishedProps(propsJsonLive()), 'w')] }, [ww, wrev])   // eslint-disable-line react-hooks/exhaustive-deps
  const wildsSceneryNow = useMemo(() => ww ? sceneryPlaced([...wildsPublishedProps(propsJsonLive()), ...bushProps(wildsForage)], ww.heightAt) : [], [ww, wrev, wildsForage])   // eslint-disable-line react-hooks/exhaustive-deps
  const forageRef = useRef<readonly ForageSpot[]>([]); forageRef.current = zone.kind === 'wilds' ? wildsForage : zone.kind === 'glade' ? gladeForage : []   // M241: read by the aim loop
  const wildsScenerySig = wildsSceneryNow.map(p => `${p.id}:${p.k}@${p.x},${p.z},${p.q},${p.s},${p.y.toFixed(2)},${p.solid ?? ''}`).join()
  const wildsScenery = useMemo(() => wildsSceneryNow, [wildsScenerySig])   // eslint-disable-line react-hooks/exhaustive-deps
  const wildsSceneryBoxes = useMemo(() => sceneryBoxes(wildsScenery), [wildsScenery])
  // M135 s1: a placed Wilds node (Tensacia's coves, scenery.ts › WILDS_NODES) is a real tree there: drawn by the Wilds' meshes, aimed + worked by ForestryFX
  const wildsOwnNodes = useMemo(() => gladeNodes(wildsScenery, ww ? ww.heightAt : () => NaN, WILDS_NODE), [wildsScenery, ww])   // WILDS_NODE ids: the Wilds' own trees (timer, loot, zone), not the keeper's
  const wildsDecor = useMemo(() => wildsScenery.filter(p => !isNode(p)), [wildsScenery])
  const wildsTrees = useMemo(() => ww && { treesNear: (x: number, z: number, r: number) => { const a = ww.treesNear(x, z, r); return wildsOwnNodes.trees.length ? [...a, ...wildsOwnNodes.treesNear(x, z, r)] : a } }, [ww, wildsOwnNodes])
  useEffect(() => {   // BETA M364 s1: the gather nodes (crystals + trees) a tap of the mana-skin key can ping, this zone's
    const src = zone.kind === 'wilds' ? (ww && wildsTrees ? { c: ww, t: wildsTrees } : null) : zone.kind === 'glade' ? { c: gladeOwnNodes, t: gladeOwnNodes } : null
    if (!src) return
    setAimSource('nodes', (x, z, r) => nodeAimBalls(src.c.crystalsNear(x, z, r), src.t.treesNear(x, z, r)))
    return () => setAimSource('nodes', null)
  }, [zone.kind, ww, wildsTrees, gladeOwnNodes])
  useEffect(() => { setAimSource('spirits', (x, z, r) => spiritAimBalls(liveSpirits().filter(sp => !followIds().includes(sp.id)), x, z, r)); return () => setAimSource('spirits', null) }, [])   // M364 s1: never your own followers (they stand in your sight line)
  useEffect(() => { setWildsPartBoxes([...zonePartBoxes(wildsParts), ...wildsSceneryBoxes]); return () => setWildsPartBoxes([]) }, [wildsParts, wildsSceneryBoxes])   // M117 s3
  useEffect(() => { (window as unknown as { __wildsScenery?: unknown }).__wildsScenery = () => ({ items: wildsScenery.map(p => ({ id: p.id, k: p.k, x: p.x, z: p.z, y: p.y, q: p.q, s: p.s })), boxes: wildsSceneryBoxes }) }, [wildsScenery, wildsSceneryBoxes])   // read-only probe (m85-scenery-check)
  const wildsDoors = useMemo(() => wildsZones.flatMap(z => { const u = zoneUse(z); return u ? [{ id: z.id, ...zoneDoor(z), u }] : [] }), [wildsZones])
  const wildsDoorsRef = useRef(wildsDoors); wildsDoorsRef.current = wildsDoors
  // M360 s1: ?tower=1 stands ONE generated graybox tower near Greg's waymark (the Wilds arrival): its parts are the walker's solids
  const [towerOn, setTowerOn] = useState(false)
  useEffect(() => setTowerOn(towerFromUrl(location.search)), [])
  // BETA M493 s2: ?crucible=1 (owner, shared/tune-gate rule): the Crucible's City floor floats over Greg's waymark, the keeper set
  // down on a team pad (&pad=0..19). Graybox only (crucible-map.ts); the site is set once, after the owner answer (below isOwner)
  const [crucibleSite, setCrucibleSite] = useState<{ x: number; z: number; y: number } | null>(null)
  const crucible = useMemo<Crucible | null>(() => crucibleSite && zone.kind === 'wilds' ? buildCrucible(CRUCIBLE_SEED, crucibleSite, { dress: crucibleDressFromUrl(location.search) }) : null, [crucibleSite, zone.kind])
  // BETA M493 s9: with the Crucible up the page IS the Crucible (crucible-zone.ts): no Ather place toasts / minimap / biome line /
  // sky / Wilds scenery. hz = the zone the HUD + scene speak for; crucibleRef for the per-frame loop.
  const hz = hudZoneOf(zone.kind, !!crucible), wildsDraw = drawsWilds(hz)
  const crucibleRef = useRef<Crucible | null>(null); crucibleRef.current = crucible
  useEffect(() => { if (!crucible) return; setSayGate((_t, k) => sayAllowed('crucible', k)); return () => setSayGate(null) }, [crucible])
  // BETA M493 s14 (Alex 12-12): a keeper entering the Crucible arrives with the primary DRAWN (stance.ts drawOnArrival; R still stows)
  useEffect(() => { if (hz === 'crucible') setStance(st => drawOnArrival(st, getInv())) }, [hz])
  // BETA M402 s5 (?spine=1): once Greg has asked (act 5), BRIGHTSTEAD'S TOWER stands at this same site (reused, not a second one),
  // seeded per keeper (spine-champion.ts champTowerSeed); ?tower=1 keeps its own seed. No city with it (that is ?tower=1's look).
  const champOn = champTowerOn(useSpine())
  // BETA M360 s14: a square mark's tower (seed at corner), built once every tile under it (+8 m) is loaded, then kept (heightAt is
  // -Infinity off the loaded land: never a tower on half-streamed ground)
  const markTower = (seed: string, at: { x: number; z: number } | null): Tower | null => {
    if (!at || !ww) return null
    const hit = markTowers.current.get(seed); if (hit) return hit
    const a = tileOf(at.x - 8, at.z - 8), b = tileOf(at.x + 64, at.z + 64)
    for (let ty = a.ty; ty <= b.ty; ty++) for (let tx = a.tx; tx <= b.tx; tx++) { const e = ww.at(tx, ty); if (e && !ww.loaded.has(e.name)) return null }
    const t = buildTower(seed, at, ww.heightAt, { shape: towerShapeFromUrl(location.search), facade: towerFacadeFromUrl(location.search) })
    markTowers.current.set(seed, t); return t
  }
  const tower = useMemo<Tower | null>(() => {
    if (!(towerOn || champOn) || zone.kind !== 'wilds' || !ww || !ww.byName.has(GREG_WAYMARK.tile)) return null
    if (towerOn && paintMarksRef.current) return markTower(towerSeedFromUrl(location.search), towerSite.current)   // s14: the first square's, once its land is in
    if (towerOn) return buildTower(towerSeedFromUrl(location.search), towerSite.current ?? towerSiteOf(ww), ww.heightAt, { shape: towerShapeFromUrl(location.search), facade: towerFacadeFromUrl(location.search) })   // M360 s7: the site picked before the city cleared its trees; s9: the seed's silhouette (&tshape=0 = the s8 box)
    // M396 s4: the champion's tower stands by Brightstead's plaza (v2), once its tiles are in (the site is read once, then kept)
    const site = champSite.current ?? (champSite.current = champSiteOf(ww, netRef.current))
    return site ? buildTower(champTowerSeed(saveOwner() ?? spineKeeperName()), site, ww.heightAt) : null
  }, [towerOn, champOn, zone.kind, ww, champSite.current ? 0 : wrev])   // eslint-disable-line react-hooks/exhaustive-deps
  // M360 s13: the ?tower=1 city's other atherscrapers (city.ts cityTowerSites), each a whole tower dungeon; [] without the city
  const moreNow = useMemo<Tower[]>(() => {
    if (!towerOn || !ww || !cityFromUrl(location.search)) return []
    if (paintMarksRef.current) return moreSites.current.flatMap(s => markTower(s.seed, s) ?? [])   // s14: every other square's tower whose land is in
    if (!tower) return []
    const opt = { shape: towerShapeFromUrl(location.search), facade: towerFacadeFromUrl(location.search) }
    return moreSites.current.map(s => buildTower(s.seed, { x: s.x, z: s.z }, ww.heightAt, opt))
  }, [towerOn, tower, ww, paintMarksRef.current ? wrev : 0])   // eslint-disable-line react-hooks/exhaustive-deps
  const moreSig = moreNow.map(t => t.seed).join()
  const moreTowers = useMemo(() => moreNow, [moreSig, tower, ww])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!tower || !towerOn) return
    const w = window as unknown as Record<string, unknown>, all = [tower, ...moreTowers]
    w.__towers = { want: CITY_TOWERS, city: cityFromUrl(location.search) ? cityFootprint(tower) : null, list: all.map(t => ({ seed: t.seed, x0: t.x0, z0: t.z0, w: t.w, d: t.d, floors: t.floors, roofY: t.roofY })) }
    return () => { delete w.__towers }
  }, [tower, moreTowers, towerOn])
  // BETA M396 s5 (Alex 12-08): Brightstead's PLAZA TOWER, every keeper, v2 only, behind ?btower=1 (+0.66 ms read on prod: over the default-on bar): the M360 generator at a fixed seed
  // and corner (settlement-gates BRIGHTSTEAD_PLAZA_TOWER), graybox, no survivors / roof zone; built once the tiles under it are in, then kept
  const [btowerOn, setBtowerOn] = useState(false)
  useEffect(() => setBtowerOn(ather2FromUrl(location.search) && plazaTowerFromUrl(location.search)), [])
  const btowerRef = useRef<Tower | null>(null)
  const btower = useMemo<Tower | null>(() => {
    if (!btowerOn || zone.kind !== 'wilds' || !ww) return null
    if (btowerRef.current) return btowerRef.current
    const P = BRIGHTSTEAD_PLAZA_TOWER, a = tileOf(P.x0 - 8, P.z0 - 8), b = tileOf(P.x0 + P.w + 8, P.z0 + P.d + 8)
    for (let ty = a.ty; ty <= b.ty; ty++) for (let tx = a.tx; tx <= b.tx; tx++) { const e = ww.at(tx, ty); if (!e || !ww.loaded.has(e.name)) return null }
    return (btowerRef.current = buildTower(P.seed, { x: P.x0, z: P.z0 }, ww.heightAt))
  }, [btowerOn, zone.kind, ww, btowerRef.current ? 0 : wrev])   // eslint-disable-line react-hooks/exhaustive-deps
  // M360 s6: the graybox CITY round the tower (?tower=1; &city=0 = the tower alone): a street maze of 1-3 storey blocks, Greg's
  // arrival and busy land kept open, the first gate the one nearest the arrival
  const city = useMemo<City | null>(() => {
    // BETA M502 s1 (?city=1): the graybox buildings on Brightstead's PAINTED lots (no maze); the champion's tower square and Greg's
    // arrival stay open, busy land (a placed solid, land not loaded yet) stays a yard; rebuilt as the city's tiles stream in
    if (lotGrid.current && ww && zone.kind === 'wilds') {
      const o = ww.offsetOf(GREG_WAYMARK.tile), gx = o.x + GREG_WAYMARK.x, gz = o.z + GREG_WAYMARK.z
      const busy = (x: number, z: number, r: number) => ww.treesNear(x, z, r).length + ww.shape.solids(x - r, -1e3, z - r, x + r, 1e3, z + r).filter(b => b.x0 < x + r && b.x1 > x - r && b.z0 < z + r && b.z1 > z - r && b.y1 - b.y0 < 300).length
      const act5 = { x: BRIGHTSTEAD_TOWER_AT.x, z: BRIGHTSTEAD_TOWER_AT.z, r: CHAMP_TOWER_SIZE }, H = CHAMP_TOWER_SIZE / 2 + 8
      // M360 s15b: on a filled square the act 5 tower's clear circle is the plaza's job (its footprint + 8 m sits inside the plaza): drop it, or it yards that tower's north face
      const clear = clearsOffPlazas([{ x: gx, z: gz, r: 24 }, act5, plazaTowerClear(), ...(tower ?[{ x: tower.x0 + tower.w / 2, z: tower.z0 + tower.d / 2, r: Math.hypot(tower.w, tower.d) / 2 + 8 }] : [])], markSites.current, c => c === act5 ? { x0: c.x - H, z0: c.z - H, x1: c.x + H, z1: c.z + H } : null)
      // M502 s2: the lots stay off what already stands in the city, loaded or not: every settlement's ground (Plantainbank,
      // Bryonydell: its houses' ring + a house), each district champion's spot, every published zone build (its clear rect)
      const bs = liveCities().find(c => c.id === 'brightstead')
      for (const st of net?.settlements ?? []) if (!bs || Math.hypot(st.x - bs.ring.x, st.z - bs.ring.z) < bs.ring.r + 60) clear.push({ x: st.x, z: st.z, r: LOT_CITY_SETTLEMENT_R })
      for (const d of bs?.districts ?? []) clear.push({ x: d.champ.x, z: d.champ.z, r: LOT_CITY_CHAMP_R })
      // the walker's shape carries a city's parts (withCity, any build of it): a CityPart (kind + b) is never counted
      const cityPart = (b: object) => 'kind' in b && 'b' in b
      // M502 s3: what stands on the live land over a rect, NAMED (a Wilds trunk box is noClimb; a settlement house; else its size)
      const G0 = lotGrid.current, gx1 = G0.x0 + G0.nx * 8, gz1 = G0.z0 + G0.nz * 8, inGrid = (b: { x0: number; z0: number; x1: number; z1: number }) => b.x1 > G0.x0 && b.x0 < gx1 && b.z1 > G0.z0 && b.z0 < gz1
      const zoneB = zonePartBoxes(wildsParts).filter(inGrid), propB = wildsSceneryBoxes.filter(inGrid)
      const liveHits = (x0: number, z0: number, x1: number, z1: number) => {
        const meets = (b: { x0: number; z0: number; x1: number; z1: number }) => b.x0 < x1 && b.x1 > x0 && b.z0 < z1 && b.z1 > z0
        const at = (b: { x0: number; z0: number; x1: number; z1: number }) => `@${Math.round((b.x0 + b.x1) / 2)},${Math.round((b.z0 + b.z1) / 2)}`
        return [...settlementSolids(x0, z0, x1, z1).filter(meets).map(b => `house${at(b)}`), ...zoneB.filter(meets).map(b => `zone build${at(b)}`), ...propB.filter(meets).map(b => `prop${at(b)}`),
          ...ww.shape.solids(x0, -1e3, z0, x1, 1e3, z1).filter(b => !cityPart(b) && meets(b) && b.y1 - b.y0 < 300).map(b => `${(b as { noClimb?: boolean }).noClimb ? 'tree' : `box ${(b.x1 - b.x0).toFixed(1)}x${(b.y1 - b.y0).toFixed(1)}x${(b.z1 - b.z0).toFixed(1)}`}${at(b)}`)]
      }
      // M502 s3: a wing's 2 m street cell stays off busy land too (s2 grew wings onto the street cells' trees: 385 on prod)
      const busyRect = (x0: number, z0: number, x1: number, z1: number) => ![[x0, z0], [x1, z1]].every(([a, b]) => Number.isFinite(ww.heightAt(a, b))) || liveHits(x0, z0, x1, z1).length > 0
      const c = buildLotCity('brightstead', lotGrid.current, ww.heightAt, { busy, busyRect, clear, rects: zoneClearRects(wildsZones) })
      c.liveHits = liveHits
      c.liveSolids = (x0, z0, x1, z1) => liveHits(x0, z0, x1, z1).length
      return c
    }
    if (!tower || !ww || !towerOn || !cityFromUrl(location.search)) return null
    const o = ww.offsetOf(GREG_WAYMARK.tile), gx = o.x + GREG_WAYMARK.x, gz = o.z + GREG_WAYMARK.z
    // ★ solids() may return boxes that only share a bucket with the query (the Shape contract): count only the ones that touch the lot
    const busy = (x: number, z: number, r: number) => ww.treesNear(x, z, r).length + ww.shape.solids(x - r, -1e3, z - r, x + r, 1e3, z + r).filter(b => b.x0 < x + r && b.x1 > x - r && b.z0 < z + r && b.z1 > z - r && b.y1 - b.y0 < 300).length
    return buildCity(tower.seed, tower, ww.heightAt, { busy, clear: [{ x: gx, z: gz, r: 24 }], from: { x: gx, z: gz } })
  }, [tower, ww, towerOn, lotGrid.current ? wrev : 0, zone.kind, lotGrid.current ? net : null, wildsZones, lotGrid.current ? wildsParts : null, lotGrid.current ? wildsSceneryBoxes : null])   // eslint-disable-line react-hooks/exhaustive-deps
  // BETA M446 s45: the city a memo moved on from is emptied (releaseCity: an old render's closures keep the object, ~25 MB at home).
  // The previous one, not a cleanup: a StrictMode re-run of a cleanup would empty the LIVE city.
  const prevCity = useRef<City | null>(null)
  useEffect(() => { const old = prevCity.current; if (old && old !== city) releaseCity(old); prevCity.current = city }, [city])
  // BETA M360 s14: the marks plan's probe (?tower=1, v2): Alex's squares / rounds, the towers standing, and every NON-tower thing on a
  // square (a building or its wing, a gate): the check wants that last list empty
  useEffect(() => {
    const pm = paintMarksRef.current; if (!pm || !towerOn) return
    const w = window as unknown as Record<string, unknown>
    w.__marks = () => {
      const sq = pm.marks.filter(m => m.kind === 'square'), rd = pm.marks.filter(m => m.kind === 'round')
      const onSq: string[] = []
      for (const b of city?.buildings ?? []) for (const r of [b, ...(b.wings ?? [])]) if (rectOnSquare(pm, r.x0, r.z0, r.x1, r.z1)) { onSq.push(`building ${b.id}@${Math.round(b.x0)},${Math.round(b.z0)}`); break }
      // s15: the squares are filled round their towers; what must stay clear is each tower's PLAZA (footprint + SQUARE_PLAZA)
      const plazas = markSites.current.map(plazaRect), onPlaza: string[] = [], bySquare = new Map<number, number>()
      for (const b of city?.buildings ?? []) for (const r of [b, ...(b.wings ?? [])]) if (plazas.some(q => q.x0 < r.x1 && q.x1 > r.x0 && q.z0 < r.z1 && q.z1 > r.z0)) { onPlaza.push(`building ${b.id}@${Math.round(b.x0)},${Math.round(b.z0)}`); break }
      for (const b of city?.buildings ?? []) { const i = Math.floor(((b.x0 + b.x1) / 2 - pm.x0) / 2), j = Math.floor(((b.z0 + b.z1) / 2 - pm.z0) / 2), id = pm.label[i + j * pm.nx]; if (id && pm.marks[id - 1].kind === 'square') bySquare.set(id, (bySquare.get(id) ?? 0) + 1) }
      for (const g of gatesNow()) if (rectOnSquare(pm, g.x - 1, g.z - 1, g.x + 1, g.z + 1)) onSq.push(`gate ${g.id}@${Math.round(g.x)},${Math.round(g.z)}`)
      const byRound = new Map<number, number>()
      for (const b of city?.buildings ?? []) { const i = Math.floor(((b.x0 + b.x1) / 2 - pm.x0) / 2), j = Math.floor(((b.z0 + b.z1) / 2 - pm.z0) / 2), id = pm.label[i + j * pm.nx]; if (id) byRound.set(id, (byRound.get(id) ?? 0) + 1) }
      // the bare ring: per tower, the faces with no building within 28 m (s15 wants none)
      const ring = markSites.current.map(t => { const R = 28, bs = city?.buildings ?? [], hit = (x0: number, z0: number, x1: number, z1: number) => bs.some(b => b.x0 < x1 && b.x1 > x0 && b.z0 < z1 && b.z1 > z0)
        return { x: t.x + t.w / 2, z: t.z + t.d / 2, gaps: [hit(t.x, t.z - R, t.x + t.w, t.z) ? '' : 'n', hit(t.x, t.z + t.d, t.x + t.w, t.z + t.d + R) ? '' : 's', hit(t.x - R, t.z, t.x, t.z + t.d) ? '' : 'w', hit(t.x + t.w, t.z, t.x + t.w + R, t.z + t.d) ? '' : 'e'].filter(Boolean) } })
      return { filled: markSites.current.length > 0, onPlaza, ring, squares: sq.map(m => ({ id: m.id, x: m.x, z: m.z, r: m.r, buildings: bySquare.get(m.id) ?? 0 })), rounds: rd.map(m => ({ id: m.id, x: m.x, z: m.z, r: m.r, buildings: byRound.get(m.id) ?? 0 })),
        sites: [towerSite.current, ...moreSites.current].map(s => s && { x: s.x, z: s.z }), towers: [tower, ...moreTowers].flatMap(t => t ? [{ seed: t.seed, x0: t.x0, z0: t.z0, w: t.w, d: t.d }] : []),
        buildings: city?.buildings.length ?? 0, onSquare: onSq }
    }
    return () => { delete w.__marks }
  }, [towerOn, city, tower, moreTowers])   // eslint-disable-line react-hooks/exhaustive-deps
  // ★ BETA M384 s1 (?lostgrounds=1): THE LOST GROUNDS, five abandoned carnival sites laid out by the SEASON (lost-grounds.ts: the
  // design's spot rules on the real Wilds data, never hard-coded; Magii 1a7e0d8: they share the cities' fate). A ruin stands once
  // its tile is loaded (heightAt is -Infinity off the loaded land) and is then kept; the two far ones nest Hollows.
  const [lostOn, setLostOn] = useState(false)
  useEffect(() => setLostOn(lostGroundsFromUrl(location.search)), [])
  const lostSites = useMemo<LostSite[]>(() => {
    if (!lostOn || !ww || !net || !ww.byName.has(GREG_WAYMARK.tile)) return []
    const o = ww.offsetOf(GREG_WAYMARK.tile), site = towerSite.current
    return pickLostGrounds(net.season, { tiles: ww.index.tiles, paths: net.paths, settlements: net.settlements, rim: WILDS_RIM, lingston: { x: ATC.x, z: ATC.z },
      greg: { x: o.x + GREG_WAYMARK.x, z: o.z + GREG_WAYMARK.z }, cities: site ? [site] : [] })
  }, [lostOn, ww, net])
  const lostCache = useRef(new Map<string, LostRuin>())
  const lostNow = useMemo(() => { if (!ww || !net) return [] as LostRuin[]
    for (const g of lostSites) if (!lostCache.current.has(g.id) && Number.isFinite(ww.heightAt(g.x, g.z))) lostCache.current.set(g.id, buildLostRuin(net.season, g, ww.heightAt))
    return lostSites.flatMap(g => lostCache.current.get(g.id) ?? [])
  }, [lostSites, ww, net, wrev])   // eslint-disable-line react-hooks/exhaustive-deps
  const lostSig = lostNow.map(r => r.site.id).join()
  const lostRuins = useMemo(() => lostNow, [lostSig])   // eslint-disable-line react-hooks/exhaustive-deps
  const lostSitesRef = useRef(lostSites); lostSitesRef.current = lostSites
  const [lostWakes, setLostWakes] = useState<Record<string, Wake>>({})
  const lostWakesRef = useRef(lostWakes); lostWakesRef.current = lostWakes
  const lostClock = useCallback(() => performance.now() / 1000, [])
  // ★ BETA M384 carnival s1 (?carnival=1): THE THISTLEDOWN FAIR SETTLED IN LINGSTON (Magii df89e8c / c4d30b9; Alex's layout: plots
  // joined to a centre with the CLASH / DASH / SMASH tents; reserved weekly event plots). carnival.ts lays it out, carnival-view draws it.
  const [carnivalOn, setCarnivalOn] = useState(false)
  const carnivalOnRef = useRef(false); carnivalOnRef.current = carnivalOn
  useEffect(() => setCarnivalOn(true), [])   // M384 s3: the carnival is the game for everyone (s4: the ?carnival=0 debug path is gone)
  // M384 s2: THIS WEEK'S ROTATION (fair-events.ts: UTC week, Monday 00:00), re-read every minute so a week rolls in a live session
  const [fairWk, setFairWk] = useState<FairWeek | null>(null)
  const fairWkRef = useRef<FairWeek | null>(null); fairWkRef.current = fairWk
  useEffect(() => {
    if (!carnivalOn) return
    const tick = () => setFairWk(w => { const now = fairWeekNow(); return w && w.week === now.week ? w : now })
    tick(); const id = setInterval(tick, 60_000); return () => clearInterval(id)
  }, [carnivalOn])
  useEffect(() => {   // read-only probe (scripts/m384-carnival-check.mts): the plan in the ATC frame + what is drawn
    const w = window as unknown as { __carnival?: unknown }
    if (!carnivalOn) return
    w.__carnival = () => ({ hub: { ...CARNIVAL_HUB, world: carnivalCentre() }, tents: carnivalTentsLocal().map(t => ({ contest: t.contest, label: t.label, x: t.x, z: t.z, door: t.door })),
      plots: CARNIVAL_PLOTS.map(p => ({ ...p })), spokes: carnivalSpokes(), clashes: carnivalClashes(), drawn: { ...carnivalDrawn },
      week: fairWkRef.current })   // M384 s2
    return () => { delete w.__carnival }
  }, [carnivalOn])
  const lostNests = useMemo(() => lostSites.filter(g => g.nest), [lostSites])
  useEffect(() => {   // read-only probe (scripts/m384-lost-grounds-check.mts): the season's sites and each ride's turn
    const w = window as unknown as { __lostSites?: unknown }
    if (!lostOn) return
    w.__lostSites = () => ({ season: net?.season ?? null, sites: lostSitesRef.current.map(g => ({ ...g, label: lostGroundLabel(g.n) })),
      wake: (id: string) => { const k = lostWakesRef.current[id], t = lostClock(); return { angle: k ? wakeAngle(k, t) : 0, awake: awake(k, t) } } })
    return () => { delete w.__lostSites }
  }, [lostOn, net, lostClock])
  const wakeLost = useCallback((g: LostSite) => {   // E at a hub: the keeper's mana briefly wakes the dead cell (no reward)
    const r = wakeRide(lostWakesRef.current[g.id], lostClock(), manaRef.current.cur)
    if (!r.ok) { hudSay(r.why === 'mana' ? 'Out of mana.' : `${lostGroundLabel(g.n)} · the ride is turning.`, 'info', 3); return }
    manaRef.current.cur -= r.cost
    setLostWakes(w => ({ ...w, [g.id]: r.wake }))
  }, [lostClock])   // eslint-disable-line react-hooks/exhaustive-deps
  // M360 s2: the roof is a zone of its own (first in holds it, M348); the fight stands its Hollows on it
  const roofs = useMemo<RoofZone[]>(() => tower ? [tower, ...moreTowers].map((t, k) => roofOf(t, roofHole(t), k)) : [], [tower, moreTowers])   // M360 s13: each tower its own roof zone (the first keeps id k=0)
  const strayTowerList = useMemo(() => tower ? [tower, ...moreTowers] : [], [tower, moreTowers])   // M360 s12b: the city's extra strays stand round its towers, never in them
  const fightTerrain = useMemo(() => { const t = terrain && roofs.length ? roofTerrain(terrain, roofs) : terrain; const u = t && city ? cityTerrain(t, city) : t; return u && crucibleFightTerrain(u, crucible) }, [terrain, roofs, city, crucible])   // M360 s6: no Hollow in a building, a shot stops on its walls
  const fightNodesC = useMemo(() => crucibleFightNodes(fightNodes, crucible), [fightNodes, crucible])   // BETA M493 s2b: no champion / sump under the City (null City = fightNodes)
  useEffect(() => { if (!crucible) return; const t = setInterval(() => { const C = liveSolids.combat; if (C) C.hollows = dropUnderCrucible(C.hollows, crucible) }, 1000); return () => clearInterval(t) }, [crucible])   // M493 s2b: and none left under it (raised before the City went up)
  const world = useMemo(() => zone.kind === 'plot' ? plotWorld : zone.kind === 'glade' ? gladeWorld : ww ? withSolidWalls(terrainWorld(withCrucible(withLostGrounds(withCity(moreTowers.reduce((sh, t) => withTower(sh, t), withTower(withTower(withZoneParts(withPieces(ww.shape), [...zonePartBoxes(wildsParts), ...wildsSceneryBoxes]), tower), btower)), city), lostRuins), crucible))) : null, [zone, ww, plotWorld, gladeWorld, wildsParts, wildsSceneryBoxes, tower, btower, moreTowers, city, lostRuins, crucible])   // ww.shape reads the live tiles
  // ground cover preview (ground-cover.tsx, ?cover=): nothing on a path, the gate's pad or at Greg's feet
  const [cover, setCover] = useState<'none' | 'tufts' | 'meadow' | 'lush'>(COVER_DEFAULT)   // M272 s1: none
  useEffect(() => setCover(coverFromUrl()), [])
  const placedClear = useMemo(() => coverClear(works), [works])   // M23: every placed room / piece / chest / the table clears its floor
  const coverSkip = useCallback((x: number, z: number) => placedClear(x, z) || (cl.frame.linked && onPath(cl.frame, x, z)) || Math.hypot(x - GATE.x, z - GATE.z) < 5 || Math.hypot(x - GREG.x, z - GREG.z) < 2.5 || Math.hypot(x - THRESHOLD.x, z - THRESHOLD.z) < 2, [cl.frame, placedClear])
  const ground = useMemo(() => zone.kind === 'glade' ? gladeZoneGround : zone.kind === 'plot' ? (cl.frame.linked ? (x: number, z: number) => Math.max(plotHeightAt(x, z), clusterGround(cl.frame, x, z)) : plotHeightAt) : ww ? crucibleGround(crucible, ww.heightAt) : () => 0, [zone, ww, cl.frame, gladeZoneGround, crucible])   // M493 s2: the City's floor over the Wilds
  // BETA M286 s4: the sun shadow's box follows the keeper's feet (a stable function: the rig reads it every frame)
  const sunGround = useRef(ground); sunGround.current = ground
  const sunShadows = useMemo(() => sunShadowWanted(), [])
  const sunFocus = useMemo(() => { const o = { x: 0, y: 0, z: 0 }; return () => { const q = poseRef.current; o.x = q.x; o.z = q.z; o.y = sunGround.current(q.x, q.z); return o } }, [])
  // M27: others in the Wilds (shared/open-mp.tsx); the plot is personal, no socket. Feet on the ground the page knows.
  // M61: on a plot IN A PARTY there is a socket now: your own plot = open:plot:<you> (you host), a mate's = open:plot:<them>.
  // The party instance is the only way in (strangers never match into one); no party = no socket on the plot, as before.
  const { party } = useParty()
  // ★ BETA M262 s2 (Alex 11-28): a member of a linked cluster on her own ground is in the CLUSTER'S room (cluster-room.ts: the
  // cluster's party code, poses sent in the cluster's frame and turned into mine on arrival), chord or no chord; a visit is as before
  const myQ = (cl0.view?.members.find(m => m.user_id === cl0.me)?.quarter ?? null) as Quarter | null
  const myCluster = myQ && (cl0.view?.members.length ?? 0) >= 2 ? clusterParty(cl0.view?.cluster_id) : null
  myClusterRef.current = myCluster
  // ★ M217 s2: the room choice lives in ONE place (cluster-room.ts plotRoom): a visit to a cluster member joins her cluster's room
  const mineRoom = useMemo(() => (myCluster && myQ ? { party: myCluster, quarter: myQ } : null), [myCluster, myQ])
  const room = plotRoom({ onPlot: zone.kind === 'plot', self: selfPlayerId(), chord: party, mine: visitNow ? null : mineRoom, visit: visitNow })
  const roomParty = room?.party ?? null, roomQ = room?.quarter ?? null
  const clusterRoom = useMemo<OpenRoom | null>(() => roomParty && roomQ ? { party: roomParty, mapIn: p => fromCluster(p, roomQ) } : null, [roomParty, roomQ])
  const clusterRoomRef = useRef(clusterRoom); clusterRoomRef.current = clusterRoom
  // BETA M493 s6: ?crucible=1&squads=N&match=<code>, the City up: every keeper with the code shares the match's own relay room
  // (party CRU<code>: no chord and no stranger lands in it). A cluster's room wins (it never coincides: the Crucible is the Wilds).
  const matchRoomCode = useMemo(() => matchCode(matchSearch()), [])
  const matchRoom = useMemo<OpenRoom | null>(() => crucible && matchRoomCode && crucibleSquads(matchSearch()) > 0 ? { party: matchParty(matchRoomCode), mapIn: p => p } : null, [crucible, matchRoomCode])
  const myQRef = useRef(roomQ); myQRef.current = roomQ   // the frame my pose is sent in (the host's, on a cluster visit)
  const plotMp = room?.zone ?? null
  const hostingPlot = !!room?.hosting
  // M248: the REAL feet height + a state code (mpBody, set in onTick); before the first tick, the ground as before
  const mpBody = useRef<{ y: number; s: number } | null>(null), mpLand = useRef({ air: false, at: -1e9, punch: -1e9 })
  const mpZone = openZoneFor(zone.kind, party, plotMp)   // BETA M275 s1: + the chord's Glade room (glade-room.ts)
  const mp = useOpenMultiplayer(mpZone, () => { const p0 = poseRef.current, b = mpBody.current, y = b && Number.isFinite(b.y) ? b.y : ground(p0.x, p0.z), q = myQRef.current, p = clusterRoomRef.current && q ? toCluster(p0, q) : p0; return { x: p.x, y: Number.isFinite(y) ? y : 0, z: p.z, yaw: p.yaw, ...(b ? { s: b.s } : {}) } },   // M262 s2: a cluster room hears the cluster's frame
    () => (stanceRef.current.kind === 'weapon' ? heldRef.current : null), clusterRoom ?? matchRoom)   // M27 slice 4: the party sees my gun
  hostPoseRef.current = () => { const h = visitNow?.host ? mp.peers.current.get(visitNow.host) : undefined; return h ? { x: h.tx, z: h.tz, yaw: h.tyaw } : null }   // M217 s2
  useShareTrio(mp, !!mpZone)   // M259 s1: say what walks with me, hear theirs (M275 s1: in the chord's Glade too)
  const heightRef = useRef(ground); heightRef.current = ground
  const visitRev = useMemo(() => ({ works, owned: garden.owned }), [works, garden.owned])   // stable until the plot changes
  const plotNet = usePlotVisitNet({ relay: mp.relay, onRelay: mp.onRelay, hosting: hostingPlot, visit: visitNow,
    snapOf: (): PlotSnap => ({ works: currentWorks(), owned: [...garden.owned], moglins: snapMoglins(loadVillage().moglins), farm: currentFarm(), water: currentWater(), seat: mySeatRef.current ?? undefined }),   // M208 s2: seat   // leftovers: the host's Moglins, beds + tanks
    live: () => openNet()?.live() ?? [], rev: visitRev,   // M61 s2: a new works / owned = a re-send
    say: m => hudSay(m, 'info', 5) })   // s3: sent home / the host left
  usePartyBrew({ relay: mp.relay, onRelay: mp.onRelay, hosting: hostingPlot, visit: visitNow, guests: plotNet.guests, works: currentWorks })
  const guestsHere = plotNet.guests.map(id => ({ id, name: mp.peers.current.get(id)?.name || 'A friend' }))
  useEffect(() => { setLobbyZone(lobbyZoneOf({ kind: zone.kind, folded: gardenOpen(loadTut()), arriving: resuming, visiting: visitNow?.host ?? null, self: selfPlayerId(), room: mineRoom })) }, [zone.kind, visitNow, resuming, epoch, mineRoom])   // M156
  // third person (V): your own keeper, the segmented doll (open/shared/third-person.tsx), driven from the tick below
  const thirdRef = useRef(false), dollDrive = useRef(newDrive()), camRef = useRef<Camera | null>(null), tetherHand = useRef(new Vector3()), tetherTo = useRef(new Vector3())

  const gateStepRef = useRef<(lc: Loco, yaw: number, dt: number, g: (x: number, z: number) => number) => void>(() => {})
  const dashRef = useRef<Dash | null>(null), dashWorld = useRef<DashWorld | null>(null)   // M441: the running lance dash + the walker's world it collides with
  dashWorld.current = world
  useEffect(() => { (window as unknown as { __lanceProbe?: unknown }).__lanceProbe = {   // M441 read-only probe (m441-lance-dash-check): the walker's world + the keeper's pose
    free: (x: number, z: number, y: number) => dashWorld.current?.bodyFree(x, z, y) ?? null, pose: () => ({ ...poseRef.current, y: feetY.current }), dashing: () => !!dashRef.current } }, [])
  const swimDef = useRef<SwimmerDef | null>(null), swimAt = useRef<SwimAt | null>(null)   // M273 s4: SwimmerView sets the def, the tick reports back
  const onTick = useCallback((lc: Loco, yaw: number, dt: number) => {
    pos.current = { x: lc.px, z: lc.pz, grounded: !lc.airborne, swimming: lc.swimming }
    { const sd = swimDef.current; lc.swimHold = sd ? sd.hold : null; lc.swimMult = sd ? sd.mult : 1   // M273 s4: the swimmer (none = she bobs)
      swimAt.current = { x: lc.px, y: lc.py, z: lc.pz, yaw, vx: lc.hvx, vz: lc.hvz, held: !!lc.swimHeld, swimming: lc.swimming, top: lc.swimTop ?? lc.py } }
    { const v = voidsRef.current   // M41: on a crossing = the place to come back to; in a void = over the edge
      if (v && zoneRef0.current === 'wilds') {
        if (sinkRef.current) return   // falling: the sink owns the body (void v2)
        const c = v.crossingNear(lc.px, lc.pz, 7); if (c) lastCross.current = { x: c.x, z: c.z }
        if (!fading.current && v.weight(lc.px, lc.pz) >= FALL_LIP) {   // over the lip: fall into the fog, THEN the cost
          const gx = v.weight(lc.px + 1, lc.pz) - v.weight(lc.px - 1, lc.pz), gz = v.weight(lc.px, lc.pz + 1) - v.weight(lc.px, lc.pz - 1), gl = Math.hypot(gx, gz)
          const st = startFall({ px: lc.px, py: lc.py, pz: lc.pz }, lc.vy, lc.hvx, lc.hvz, gl > 1e-6 ? { x: gx / gl, z: gz / gl } : undefined); fallSt.current = st
          let paid = false
          sinkRef.current = (b, dt) => {
            const d = stepFall(st, b, dt, heightRef.current)
            b.vy = st.vy; b.hvx = st.hvx; b.hvz = st.hvz; b.airborne = true
            setDark(d)
            if (st.done && !paid) { paid = true; voidFall(); if (!fading.current) endSink() }   // voidFall bailed (no world): hand back
          }
          return
        }
      } }
    stepChannel(lc.px, lc.pz)   // gathering by channel: the next chip, or let go
    { // the body, read once: posed against THIS frame's camera (the walker placed it just before calling us), off its own state
      const now = performance.now(), h = heldRef.current, third = thirdRef.current
      const speed = Math.hypot(lc.hvx, lc.hvz), working = !!chanRef.current || !!fxRef.current?.busy() || !!cFxRef.current?.busy()
      // the first-person hands (hidden in third person: the doll's own hands are what you see)
      handsApi.current?.step({ now, speed, airborne: lc.airborne, hidden: frozen.current || stanceRef.current.kind === 'weapon' || third || isBuilding(),
        castAt: handsCastAt.current, working, holding: stanceRef.current.kind === 'item' && !!h && !rodOutRef.current,   // M45: the mitt turns to present (not the rinstick: it is held, not shown)
        actionR: rodOutRef.current ? oneShot(ACTIONS['rinstick.cast'], now - (rinApi.current?.castAt() ?? -Infinity))   // M82 s2: a cast plays the authored cast
          : stanceRef.current.kind === 'stowed' ? oneShot(lastSwingAction() ?? ACTIONS['melee.swing'], now - lastSwingAt()) : undefined }, dt)   // M82 s3: and a swing the swing
      handsApi.current?.seat(now - handsCastAt.current < 640 ? 1 : 0)
      { // the held gun: out only with a gun drawn, first person, nothing owning the screen
        const sg = sightRef.current, gun = stanceRef.current.kind === 'weapon' && !third && !frozen.current && !isBuilding() ? RANGE_GUNS.find(g => g.id === h) ?? null : null
        if (!gun) sg.aiming = false
        gunApi.current?.step({ gun, aiming: sg.aiming, speed, firedAt: sg.firedAt, hand: sg.hand, reloading: !!chudRef.current?.reloading, charging: sg.charge, now, runAt: runAtFor(speedLive.current), reload: sg.reload }, dt)
        sg.ads = fpGunAds().t > ADS_TIGHT
      }
      // the doll: where the keeper stands, facing where the camera looks (the doll faces +z, the lens looks down -z)
      const d = dollDrive.current, a = dollAction({ speed, airborne: lc.airborne, working, castAgoMs: now - handsCastAt.current, gun: stanceRef.current.kind === 'weapon' })
      const ch = chudRef.current, c = clipForLocal({ speed, airborne: lc.airborne, vy: lc.vy, working, castAgoMs: now - handsCastAt.current, hurtAgoS: ch ? now / 1000 - ch.hurtAt : Infinity,
        gun: stanceRef.current.kind === 'weapon', walkAt: 0.3, runAt: THIRD.RUN_AT, walkSpeed: THIRD.WALK, runSpeed: THIRD.RUN })
      d.clip = c.id; d.clipRate = c.rate   // M295
      d.action = a.action; d.rate = a.rate; d.x = lc.px; d.y = lc.py; d.z = lc.pz; d.yaw = yaw + Math.PI; d.visible = third || isBuilding()
      if (third && camRef.current) pullBack(camRef.current, heightRef.current, lc.py)
      const tc = chanRef.current, hand = third ? d.handR : handsApi.current?.right(tetherHand.current)   // M136: the light runs from the right hand to the focus
      if (tc && hand && camRef.current && focusRef.current.node && (tc.node === 'tree' ? fxRef : cFxRef).current?.busy()) tetherRef.current?.step(hand, focusAt(focusRef.current, camRef.current.position, now, tetherTo.current), tc.node, now)
      else tetherRef.current?.off()
      if (isBuilding() && camRef.current) stepBuildCam(camRef.current, dt)   // the flying planner owns the lens
    }
    { const b = buffsRef.current, t = Date.now()   // a potion buff that has run out says so, once, and leaves the save
      setOpenXpMult(Math.max(buffOn(b, 'starlight', t) ? STARLIGHT_XP : 1, buffOn(b, 'wisdom', t) ? WISDOM_XP : 1))   // the stronger of the two, never stacked
      for (const k of Object.keys(b) as BuffId[]) if (!buffOn(b, k, t)) { const nb = { ...b }; delete nb[k]; buffsRef.current = nb; saveBuffs(nb); hudSay(`${BUFF_NAME[k]} fades.`, 'info') } }
    lc.speedMult = heldGunWalk(stanceRef.current, sightRef.current.ads) * frameStats(getLook()).speed   // M369 (A): hands free = STOWED_SPEED; a gun x its hipMove, in the sights x its adsMove (play3d); M29 frame (Small +5%)
      * heldGunMove(stanceRef.current)   // M93 s5: the drawn gun's sigil mobility
      * (performance.now() < surge.current.until ? surge.current.mult : 1)      // a surge cast (Static Burst)
    speedLive.current = lc.speedMult
    if (impulse.current) {   // an impulse cast (Quickform): up, keeping the run
      const sp = impulse.current; impulse.current = null
      if (sp.motion === 'dash') {   // M441: Pressure Lance, a straight dash along the aim (shared/lance-dash.ts)
        dashRef.current = startDash(yaw, sp.dashDist, sp.dashSpeed)
        if (dashRef.current) (window as unknown as { __lanceDash?: unknown }).__lanceDash = { from: { x: lc.px, z: lc.pz }, dist: sp.dashDist, speed: sp.dashSpeed, went: 0, blocked: false, done: false }
      } else {
        lc.vy = Math.max(lc.vy, sp.impulseUp || 8); lc.airborne = true
        if (!sp.keepMomentum) { lc.hvx = 0; lc.hvz = 0 }
      }
    }
    if (dashRef.current) {   // M441: the dash owns the body's run this frame; the first wall stops it short
      const d = dashRef.current, on = !!dashWorld.current && dashStep(d, lc, dt, dashWorld.current)
      if (on) { lc.hvx = 0; lc.hvz = 0 }   // moved here, not by the walker: it would add its own step on top
      else { dashRef.current = null; const v = d.blocked ? 0 : DASH_EXIT_SPEED; lc.hvx = d.dirX * v; lc.hvz = d.dirZ * v }   // runs out of the lance; a wall stops it dead
      const h = (window as unknown as { __lanceDash?: { went: number; blocked: boolean; done: boolean } }).__lanceDash
      if (h) { h.went = Math.round(d.went * 100) / 100; h.blocked = d.blocked; h.done = !on }
    }
    gateStepRef.current(lc, yaw, dt, heightRef.current)   // a standing Gate (shared/use-casts.ts): bills, and carries the keeper through an end
    poseRef.current = { x: lc.px, z: lc.pz, yaw }; feetY.current = lc.py   // BETA M402 s5: the roof check reads the feet's height
    { const now = performance.now(), L = mpLand.current   // M248: what the others see (real feet height + a state code)
      if (L.air && !lc.airborne) L.at = now
      L.air = lc.airborne
      const pa = Math.max(lastSwingAt(), lastPunchAt()), fresh = pa > L.punch; L.punch = pa   // a punch since the last tick counts as now (a slow frame never drops it)
      mpBody.current = { y: lc.py, s: encodeState(pickState({ airborne: lc.airborne, vy: lc.vy, landAgoMs: now - L.at, climbing: lc.climbing, sliding: lc.sliding, crouching: lc.crouching,
        punchAgoMs: fresh ? 0 : now - pa, aiming: sightRef.current.aiming, speed: Math.hypot(lc.hvx, lc.hvz), runAt: THIRD.RUN_AT,
        castAgoMs: now - handsCastAt.current, hurtAgoMs: chudRef.current ? now - chudRef.current.hurtAt * 1000 : undefined })) } }   // M295: + cast, hit
    setKeeperAt(lc.px, lc.pz, yaw, lc.py, !lc.airborne)   // M109: a following spirit trails this (M126: feet + standing, for their trail)
    let n: Near = null
    // BETA M60 (Alex 11-21): E acts only on what the CROSSHAIR is on, within 3 m of the keeper (shared/aim-pick.ts); each kind keeps
    // its own E action. Every interactable is a capsule here; the camera's centre ray picks (the same on a phone).
    const cam = camRef.current, from = { x: lc.px, z: lc.pz }
    const eye = cam ? { x: cam.position.x, y: cam.position.y, z: cam.position.z } : { x: lc.px, y: lc.py + 1.6, z: lc.pz }
    const dir = cam ? (() => { const v = cam.getWorldDirection(aimDirV); return { x: v.x, y: v.y, z: v.z } })() : lookDir(yaw, 0)
    const g = heightRef.current
    const cap = (x: number, z: number, r: number, h: number, item: Near): Pickable<Near> => { const y = g(x, z); return { x, z, y0: y - 0.2, y1: y + h, r, item } }
    if (zone.kind === 'glade') {   // M67 s1a: the gate; s1b-2: Greg + the five talk here (they left the Wilds)
      const cands: Pickable<Near>[] = [cap(GLADE_GATE.x, GLADE_GATE.z, 1.4, 3.2, { kind: 'gate' })]
      const gl = gregLive.current
      // M554 s7 (walk 8 N5): sent to Bonn = Greg off his bench takes no E and Bonn's reach grows (the prompt read `E · talk to Greg` at her)
      const tp = gladeTalkPick({ sentToBonn: !!gwalkLog.current.was, gregSeated: gl.seated, walking: !!gwalkRef.current, touring: !!tourRef.current })
      if (tp.greg) cands.push({ ...cap(gl.x, gl.z, 0.45, 1.8, { kind: 'greg' }), reach: GREG_E_REACH })   // M551 N1: E reaches him from where his talk leaves you
      for (const k of gladeFriendsAt()) cands.push({ ...cap(k.x, k.z, 0.45, 1.8, { kind: 'friend', f: k.id }), ...(k.id === 'bonn' && tp.bonnReach ? { reach: tp.bonnReach } : {}) })   // M68 s3a
      for (const p of gladePadsRef.current) cands.push(cap(p.x, p.z, 0.9, 1.3, { kind: 'gpad', pad: p.pad }))   // M404 s1
      if (tourRef.current && !tourRef.current.talk && Math.hypot(gl.x - lc.px, gl.z - lc.pz) > 30) setTour(null)   // M32: walked off = the tour is skipped
      for (const f of gladeFolkDrawn) cands.push(cap(f.x, f.z, 0.4, MOGLIN_HEIGHT + 0.1, f.id === FENNEL_FOLK_ID ? { kind: 'gfennel' } : { kind: 'folk', s: GLADE, id: f.id }))   // M68 s3b
      for (const s of forageRef.current) if (Math.abs(s.x - lc.px) < 6 && Math.abs(s.z - lc.pz) < 6 && !foragePicked(getPicks(), s.id, Date.now())) cands.push(cap(s.x, s.z, 0.55, 1.1, { kind: 'forage', s }))   // M241
      for (const d of gladeDoorsRef.current) { const y = g(d.x, d.z); if (Number.isFinite(y)) cands.push(cap(d.x, d.z, 0.6, 2.4, { kind: 'zone', u: d.u })) }   // M114 s2
      n = aimPick(cands, eye, dir, from)
    }
    else if (zone.kind === 'plot') {
      const cands: Pickable<Near>[] = [cap(GATE.x, GATE.z, 1.4, 3.2, { kind: 'gate' }), cap(CHORDSTONE.x, CHORDSTONE.z, CHORDSTONE_R, CHORDSTONE_H + 0.3, { kind: 'chordstone' })]   // M188 s2
      if (fennelRef.current) cands.push(cap(fennelRef.current.x, fennelRef.current.z, 0.45, 1.1, { kind: 'fennel' }))   // M22
      if (!visitNow) for (const m of idleDrawn) cands.push(cap(m.x, m.z, 0.4, MOGLIN_HEIGHT + 0.1, { kind: 'idlemog', id: m.id, name: m.name }))   // P1: E on a recruit waiting for a room
      // M109 s1: a drawn 3D garden spirit (owner + ?spirits=3d only: nothing is live otherwise), a capsule round her as she stands
      if (!visitNow) for (const s of liveSpirits()) cands.push({ x: s.x, z: s.z, y0: s.y - 0.1, y1: s.y + s.h + 0.15, r: spiritPickR(s.sp, s.h), soft: true, ...(followIds().includes(s.id) ? { reach: FOLLOW_E_REACH } : {}), item: { kind: 'spirit', id: s.id, name: SPECIES_NAMES[s.sp] } })   // M254 fix: a follower keeps her personal space (M259), E reaches past it
      if (anemonyxHere(clock())) cands.push(anemonyxPick<Near>({ kind: 'anemonyx' }))   // M76 s2: her day at the Green's edge
      for (const w of workPickables(worksRef.current, g)) cands.push({ ...w, item: { kind: 'work', near: w.item } })
      n = aimPick(cands, eye, dir, from)
    } else {
      const cands: Pickable<Near>[] = []
      for (const { w, own } of [{ w: GREG_WAYMARK, own: false }, ...waymarks.map(w => ({ w, own: true }))]) { const o = ww?.byName.has(w.tile) ? ww.offsetOf(w.tile) : null; if (o) cands.push(cap(w.x + o.x, w.z + o.z, 0.55, 1.7, { kind: 'waymark', w, own })) }
      // (M30's Gregory + the Glade's five stood here until M67 s1b-2 moved them into the closed Glade, above)
      // a settlement's folk: each Moglin standing in it (nobody home = the settlement's own anchor, where the talk camera falls back)
      // ...but a node under the crosshair with hands stowed keeps E for the work (Alex 11-19: at Moonwell Glade the folk ate E, no mining)
      const workAim = (aimRef.current.tree || cAimRef.current.crystal) && stanceRef.current.kind === 'stowed'
      if (!workAim && standingRef.current) { const st = settlementAt(standingRef.current, lc.px, lc.pz); if (st) { const figs = folkDrawn.get(st.id)
        if (figs?.length) for (const f of figs) cands.push(cap(f.x, f.z, 0.4, MOGLIN_HEIGHT + 0.1, { kind: 'folk', s: st }))
        else cands.push(cap(st.x, st.z, 0.8, 2, { kind: 'folk', s: st }))
        const stall = stallDrawn.get(st.id); if (stall) cands.push(cap(stall.x, stall.z, 0.6, MOGLIN_HEIGHT + 0.4, { kind: 'folk', s: st })) } }   // M112: the Burrfolk's stall (the talk opens on the nearest)
      if (!workAim && gleanerPost.on && Math.hypot(lc.px - GLEANER_POST.x, lc.pz - GLEANER_POST.z) < GLEANER_POST_R) { const g = stallDrawn.get(GLEANER_POST.id); if (g) cands.push(cap(g.x, g.z, 0.6, MOGLIN_HEIGHT + 0.4, { kind: 'folk', s: GLEANER_POST })) }   // M112 s2: Gleaner (owner-only post)
      if (!workAim && campDrawn.y !== null && Math.hypot(lc.px - BURR_CAMP.x, lc.pz - BURR_CAMP.z) < BURR_CAMP.r * 2) for (const c of CAMP_POSTS) cands.push(cap(c.x, c.z, 0.6, MOGLIN_HEIGHT + 0.4, { kind: 'folk', s: c }))   // M112 s3: the camp's three stalls
      if (!workAim && inSettlement(lc.px, lc.pz)) for (const st of SETTLERS) if (st.talks || (st.id === 'angelica' && m70sideNow.angelica)) cands.push(cap(st.x, st.z, 0.45, MOGLIN_HEIGHT + 0.1, { kind: 'settler', id: st.id, name: st.name }))   // M70 s1 (+ s3 Angelica)
      if (!workAim && m70sideNow.desk && Math.hypot(lc.px - ANGELICA_DESK.x, lc.pz - ANGELICA_DESK.z) < 12) cands.push(cap(ANGELICA_DESK.x, ANGELICA_DESK.z, 0.7, 1.2, { kind: 'adesk' }))   // M70 s3: Angelica's Desk
      for (const s of forageRef.current) if (Math.abs(s.x - lc.px) < 6 && Math.abs(s.z - lc.pz) < 6 && !foragePicked(getPicks(), s.id, Date.now())) cands.push(cap(s.x, s.z, 0.55, 1.1, { kind: 'forage', s }))   // M241
      for (const d of wildsDoorsRef.current) { const y = g(d.x, d.z); if (Number.isFinite(y)) cands.push(cap(d.x, d.z, 0.6, 2.4, { kind: 'zone', u: d.u })) }   // M84 s3b: a tagged zone's E point (only where its tile is loaded)
      for (const gt of gatesNear(gatesNow(), lc.px, lc.pz)) cands.push(cap(gt.x, gt.z, GATE_PICK_R, GATE_PICK_H, { kind: 'gate', id: gt.id }))   // BETA M399 FIX: an open gate = a travel point (Brightstead's = the way back)
      n = aimPick(cands, eye, dir, from)
      // streaming: crossing into another tile loads round you and re-aims everything that is per tile
      const t = ww ? ww.at(tileOf(lc.px, lc.pz).tx, tileOf(lc.px, lc.pz).ty) : undefined
      if (t && t.name !== hereRef.current) { hereRef.current = t.name; setHereTile(t.name); streamAt(lc.px, lc.pz) }
      const nk = `${Math.round(lc.px / 150)},${Math.round(lc.pz / 150)}`; if (nk !== nearRef.current) { nearRef.current = nk; setNearKey(nk) }
      fogT.current -= dt
      if (fog && fogT.current <= 0) { fogT.current = 0.25; if (reveal(fog, lc.px + tileOff.x, lc.pz + tileOff.z)) fogDirty.current = true }
    }
    near.current = n
    hudT.current -= dt
    if (hudT.current <= 0) {
      hudT.current = 0.12
      // M67 fix (hub 11-22): no E prompt (nor the phone's Use button, which is built from it) while the veil is up: the keys are
      // ignored under it (`if (panel || fade) return`), so a prompt there promised a press that did nothing. On a slow GPU the
      // veil after an arrival lasts seconds; the gate's E pressed in that window was the edesk's 'through the gate' red.
      const p = fadeRef.current ? null
        : tourRef.current?.talk ? null   // M32: Greg is talking at a stop; E answers him, nothing else
        : n?.kind === 'gate' ? ((zone.kind === 'glade' && tutGuide().on) || (zone.kind === 'wilds' && n.id && gateUse({ id: n.id, open: true }, spineNow()) === 'glade') ? 'E · the gate' : 'E · the gate (fold map)')   // M251 s2; M399 FIX: Brightstead's gate straight back
        : n?.kind === 'chordstone' ? 'E · the Chordstone'   // M188 s2
        : n?.kind === 'greg' ? gregPrompt(!!getSpine() && !getSpine()!.done)   // M553 N1: on the spine E opens a talk, say so
        : n?.kind === 'gfennel' ? moglinPrompt('fennel') : n?.kind === 'fennel' ? 'E · Fennel'
        : n?.kind === 'gpad' ? gpadPrompt(n.pad)   // M404 s1
        : n?.kind === 'spirit' && handFeedOf(heldRef.current, n) ? DISH_UI.handFeed(itemDef(heldRef.current!).name)   // M240: a dish in hand feeds her
        : n?.kind === 'idlemog' || n?.kind === 'spirit' || n?.kind === 'settler' ? `E · ${n.name}`
        : n?.kind === 'friend' ? `E · ${FRIEND_NAME[n.f]}`
        : n?.kind === 'anemonyx' ? 'E · the Anemonyx'
        : n?.kind === 'adesk' ? `E · ${M70SIDE_TEXT.deskTitle}`
        : n?.kind === 'work' ? workPrompt(n.near)
        : n?.kind === 'waymark' ? (n.own ? 'E · fold map · L lift this waymark' : 'E · fold map')
        : n?.kind === 'folk' ? (n.id && moglinPrompt(n.id)) || `E · talk to the folk of ${n.s.name}`
        : n?.kind === 'zone' ? zonePrompt(n.u)   // M114 s2
        : n?.kind === 'forage' ? foragePrompt(n.s)   // M241
        : zone.kind === 'wilds' && carnivalOnRef.current && carnivalTentAt(lc.px, lc.pz) ? `E · ${FAIR_NAME} · ${carnivalTentAt(lc.px, lc.pz) === 'clash' && fairWkRef.current ? tentLabel({ contest: 'clash', level: fairWkRef.current.clash.level }) : CONTEST_LABEL[carnivalTentAt(lc.px, lc.pz)!]}`   // M384 carnival s1; s2: this week's Clash bracket
        : zone.kind === 'wilds' && carnivalOnRef.current && carnivalEventAt(lc.px, lc.pz) ? `E · ${FAIR_NAME} · read the board`   // M384 s2 (UNSIGNED, @lark)
        : zone.kind === 'wilds' && lostAtHub(lostSitesRef.current, lc.px, lc.pz) ? `E · ${lostGroundLabel(lostAtHub(lostSitesRef.current, lc.px, lc.pz)!.n)} · feed the cell (${WAKE_MANA} mana)`   // M384 s1 (UNSIGNED, @lark)
        : zone.kind === 'wilds' && attendantAt(lc.px, lc.pz) >= 0 ? `E · ${counterName(attendantAt(lc.px, lc.pz))}`   // M228 s1; M383: Benji by name
        : rinPrompt() ?? (cAimRef.current.crystal && cAimRef.current.dist < aimRef.current.dist ? crystalPrompt() : treePrompt())
      setPrompt(p); setPromptEff(p && nodeLineRef.current?.text === p ? nodeLineRef.current.eff : null)   // M352: a node's own line only
      {   // BETA M540: the old first-load paragraph's hints, each at the moment it matters (once, newborns only: shared/hud-tips.ts)
        const bagN = getInv().slots.reduce((a, st) => a + (st?.n ?? 0), 0)
        if (bagBase.current === null) bagBase.current = bagN
        const tr = aimRef.current.tree
        const mo = momentsOf({ zone: zone.kind, crucible: !!crucibleRef.current, near: n?.kind ?? null, prompt: p, treePrompt: !!tr && atNode(tr.id) && !!toolsRef.current.forestry, bagGrew: bagN > bagBase.current, heldWaymark: heldRef.current === 'waymark', gregDist: Math.hypot(lc.px - gregLive.current.x, lc.pz - gregLive.current.z) })   // lark 12-10d F2; M546 N4: Greg by distance
        setMoments(m => (m.join() === mo.join() ? m : mo))
      }
      let where = 'your plot'
      if (zone.kind === 'wilds' && ww) {
        // the zone you stand in (this season's, RULED 11-15), then the ground's state
        const g = groundRef.current(lc.px, lc.pz), tt = ww.at(tileOf(lc.px, lc.pz).tx, tileOf(lc.px, lc.pz).ty)
        let zn: string = BIOME_NAME[ww.biomeAt(lc.px, lc.pz)]
        if (tt) { const o = ww.offsetOf(tt.name); zn = ZONE_NAME[zonesOf(ww, tt.name)(Math.min(4, Math.floor((lc.px - o.x + 500) / 200)), Math.min(4, Math.floor((lc.pz - o.z + 500) / 200)))] }
        where = zn + (g ? ` · ${g}` : '')
        // the path network: a settlement or the fair names itself on the message line as you walk in
        const nw = placeNamesOn(hudZoneOf('wilds', !!crucibleRef.current)) ? standingRef.current : null   // M493 s9: none in the Crucible
        if (nw) {
          const st = settlementAt(nw, lc.px, lc.pz)
          const camp = !st && Math.hypot(lc.px - BURR_CAMP.x, lc.pz - BURR_CAMP.z) < BURR_CAMP.r * 2   // M112 s2: the Burrfolk camp
          const ling = !st && !camp && onLingston(lc.px, lc.pz)   // M228 s1
          const place = st ? st.name : camp ? CAMP_LABEL : ling ? LINGSTON_NAME : null
          // BETA M527 (Alex 12-10): a city of the city system (districts.ts ring, v2 map) says its own name walking in, and the zone
          // line again walking out (city-place.ts, with a 30 m margin so its edge never says it twice). Not the settlement music flag.
          const cs = ather2FromUrl(location.search) ? cityPlaceStep(liveCities(), lc.px, lc.pz, cityPlaceRef.current, where, liveBuilt()) : { city: null, say: null }   // s2: the city's built area (its paint + 25 m), not its ring
          cityPlaceRef.current = cs.city
          if (cs.say) hudSay(cs.say, 'zone')
          if (!place && cs.city) where = cityName(cs.city) + (g ? ` · ${g}` : '')
          if (place && place !== placeRef.current) hudSay(st ? `${st.name} · a free Moglin settlement` : ling ? `${LINGSTON_NAME} · ${EXCHANGE_NAME}` : CAMP_LABEL, 'zone')
          placeRef.current = place
          // M112 s3: a Burrfolk calls its signed idle bark as the keeper walks into earshot (once per approach, never mid-talk)
          if (!panelRef.current) {
            const near0: { s: (typeof CAMP_POSTS)[number]; x: number; z: number }[] = camp ? CAMP_POSTS.map(c => ({ s: c, x: c.x, z: c.z })) : []
            if (st) { const sp = stallDrawn.get(st.id); if (sp) near0.push({ s: st, x: sp.x, z: sp.z }) }
            if (!near0.length) burrIdleRef.current.clear()   // walked away from every stall: each may call again
            for (const q of near0) if (idleDue(burrIdleRef.current, q.s.id, Math.hypot(lc.px - q.x, lc.pz - q.z))) { const b = burrOf(q.s, SEASON); if (b) { hudSay(`${b.name}: ${BURR_BARKS.idle}`, 'info', 4); break } }
          }
          if (place) where = st ? `${st.name} · free Moglins` : place
        }
        // BETA M527 s2: the ground line ('Cleared ground' / 'Infected ground') once per crossing, not on every step along a district
        // border: a different ground is said only GROUND_TOAST_GAP m from where the last one was (city-place.ts groundToastStep)
        const gt = groundToastStep(groundToastRef.current, where.includes('infected') ? 'Infected ground' : where.includes('cleared') ? 'Cleared ground' : null, lc.px, lc.pz)
        groundToastRef.current = gt.st
        if (gt.say) hudSay(gt.say, 'zone')
      }
      else if (zone.kind === 'glade') where = gladeWhere(lc.px, lc.pz)
      else if (!squareAt(lc.px, lc.pz)) {
        // off your own grid: in a linked cluster that is somewhere real (a friend's plot, the Green, the valley, a path).
        // Names RULED 2026-11-15 (CANON_GAPS › Garden clusters come BACK): the Green, the valley.
        const f = clusterRef.current, onMate = f.linked ? mateAt(f, lc.px, lc.pz) : undefined
        where = Number.isFinite(plotHeightAt(lc.px, lc.pz)) ? 'your plot'
          : onMate ? `${onMate.name}'s plot`
          : inMiddle(f, lc.px, lc.pz) ? 'the Green'
          : f.linked && onPath(f, lc.px, lc.pz) ? 'the path'
          : f.linked && onMeadow(f, lc.px, lc.pz) ? 'the valley' : 'the edge'
      }
      if (zone.kind === 'wilds' && crucibleRef.current) where = crucibleWhere(crucibleRef.current.floors, lc.px, lc.py, lc.pz, liveClockLine)   // M493 s9: the floor, no biome / infection (+s12 the airlock clock)
      setHud({ verb: verbOf(lc), where })
      // M298 s2: the music bus follows where you are (garden / wilds-<biome> / settlements) and any Hollow on you. No sourced track = no-op.
      // BETA M333: a Sorbz set in a Sorbz Cradle REPLACES the area music anywhere on the plot (the bus crossfades the garden track out
      // and back in past the edge: shared/sorbz.ts plotAlbumAt, EDGE_FADE). An album with no audio yet keeps the garden track.
      const sorbzAlbum = zone.kind === 'plot' ? plotAlbumAt(lc.px, lc.pz, ownedRef.current, plotSorbz(currentWorks())) : null
      sorbzNow.album = sorbzAlbum; sorbzNow.ear = zone.kind === 'plot' ? plotEar(lc.px, lc.pz, ownedRef.current) : 0; sorbzNow.set = zone.kind === 'plot' ? plotSorbz(currentWorks()) : null
      const sorbzOn = !!sorbzAlbum && placeHasMusic(sorbzPlace(sorbzAlbum))
      setMusicScene({ place: musicPlaceOf({ zone: zone.kind, sorbz: sorbzOn ? sorbzPlace(sorbzAlbum!) : null, shop: panelRef.current?.kind === 'shop', crucible: zone.kind === 'wilds' && !!crucibleRef.current,
        settlement: !!placeRef.current, biome: zone.kind === 'wilds' && ww ? BIOME_NAME[ww.biomeAt(lc.px, lc.pz)] : null }), combat: fightOn(liveSolids.combat), boss: bossOn(liveSolids.combat) })
    }
  }, [zone, waymarks, ww, fog, tileOff, streamAt, voidFall])
  useEffect(() => () => stopMusic(), [])   // M298 s2: leaving the page fades the music out

  const buy = useCallback((i: number, j: number) => {
    const v = canBuy(owned, i, j, pagesNow, garden.grey)
    if (!v.ok) { setToast(v.why); return }
    updateGarden({ ...garden, owned: [...garden.owned, sqId(i, j)], grey: garden.grey - v.cost })
    setToast(`Ground opened. ${garden.grey - v.cost} grey matter left.`)
  }, [owned, garden, pagesNow, updateGarden])

  // Probes for scripted shots and for testing the economy before the Hollows land.
  useEffect(() => {
    const g = window as unknown as { __ather?: Record<string, unknown> }
    g.__ather = {
      ...(g.__ather ?? {}),
      // read-only probe (owner-race-check): the plot the page is DRAWING, from the live store
      works: () => { const w = currentWorks(); return { rooms: w.rooms.map(r => r.kind), pieces: w.pieces.map(p => p.item) } },
      zone: () => zone.kind,
      seepRoll: (u: number | null) => _forceSeepRoll(u),   // CHECK-ONLY (m281-seep-drops-check): force the large-seep rare roll
      keepstoneRoll: (u: number | null) => _forceKeepstoneRoll(u),   // CHECK-ONLY (m547-keepstone-trophy-check): force the Keepstone find roll
      // CHECK-ONLY (glade-cluster-check): set the keeper down somewhere in the closed Glade (only while in it), to walk the last steps to the gate
      gladeAt: (x: number, z: number, yaw: number) => { if (zone.kind === 'glade') { const c = nearestFree(gladeBodyFreeRef.current, { x, z }); arrive({ kind: 'glade' }, { x: c.x, z: c.z, yaw }) } },   // M554 N7: never inside a solid (a set-down skips the walker's walls)
      // CHECK-ONLY (BETA M402 s6 m402s6-fold-check): set the keeper down on her own plot (only while on it), and where the planning table stands
      plotAt: (x: number, z: number, yaw: number) => { if (zone.kind === 'plot') arrive({ kind: 'plot' }, { x, z, yaw }) }, tableSpot: () => tableAt(currentWorks()),
      placeAt: (item: string, x: number, z: number) => { if (zone.kind !== 'plot') return false; const inv = take(getInv(), item, 1); if (!inv) return false; setInv(inv); const w = currentWorks(); setWorks({ ...w, pieces: [...w.pieces, { id: `chk-${item}-${Date.now()}`, item, x, z, q: 0, placedAt: Date.now() }] }); return true },   // CHECK-ONLY (M402 s6): stand a bag piece
      zoneDoors: () => zoneRef0.current === 'wilds' ? wildsDoorsRef.current : gladeDoorsRef.current, near: () => near.current, panel: () => panelRef.current?.kind ?? null,   // read-only probes (M114 s2 zone-tags-check): the tagged zones' E points, what E would act on
      falling: () => (fallSt.current ? { t: fallSt.current.t, done: fallSt.current.done } : null),   // read-only probe (void-fall-check): the fall into a void
      // read-only probe (M131 s2b fix): the void weight under (x, z) (cloud voids + the lost zones, M235) and the fall lip, so a check
      // never stands a keeper where the game drops her into the fog (12-03: the rim spot by Greg's waymark went lost, she fell home)
      voidAt: (x: number, z: number) => ({ w: voidsRef.current?.weight(x, z) ?? 0, lip: FALL_LIP }),
      marks: () => marksRef.current.map(m => ({ x: m.x, z: m.z, title: m.title })),   // read-only probe (M383 atc-check): the compass + map marks
      wildsLoaded: () => [...(wwRef.current?.loaded.keys() ?? [])],
      open: (k: 'gate' | 'greg' | 'athernyx') => { if (k === 'greg') openGreg(); else setPanel({ kind: 'map', view: k === 'athernyx' ? 'athernyx' : 'ather', travel: true }) },
      travel: (d: Dest) => travel(d),
      gates: () => gatesNow().map(g => ({ id: g.id, x: g.x, z: g.z, ox: g.ox, oz: g.oz, open: g.open })),   // READ (BETA M399 s2 m399-gates-check)
      gatesCleared: () => [...gatesClearedRef.current],   // READ (BETA M399 s3)
      clusterMates: () => clusterRef.current.mates.map(m => m.name),   // M262 check: whose gardens stand round my Green
      grant: (grey = 0, pages = 0) => updateGarden({ ...garden, grey: garden.grey + grey, pages: garden.pages + pages }),
      resetGarden: () => updateGarden(freshGarden()),
      // M241 probes (m241-forage-check): the forage spots of this zone nearest the keeper (+ picked), and CHECK-ONLY forageAge: age every pick by ms (fast-forward the regrow)
      forage: (n = 12) => { const p = pos.current, pk = getPicks(), t = Date.now(); return forageRef.current.map(s => ({ ...s, picked: foragePicked(pk, s.id, t), d: Math.hypot(s.x - p.x, s.z - p.z) })).sort((a, b) => a.d - b.d).slice(0, n) },
      forageAll: () => forageRef.current.map(s => ({ id: s.id, kind: s.kind, x: s.x, z: s.z })),
      forageAge: (ms = FORAGE_REGROW_MS) => { const pk = getPicks(); setPicks(Object.fromEntries(Object.entries(pk).map(([k, v]) => [k, v - ms]))) },
      spread: () => spreadRef.current, skipDays, ownerAt: (x: number, z: number) => groundOwner?.(x, z),
      // BETA M445 s2 (m445-districts-check): READ the zone state + the model (districts / city ground / wilds / camps)
      zones: () => { const zm = zmodelRef.current; return { state: zonesRef.current, districts: zm?.districts.map(d => ({ id: d.id, x: d.x, z: d.z, clean: !!spreadRef.current?.clean.includes(d.id) })) ?? [], ringed: zm ? [...zm.ringed] : [], wilds: zm?.wilds.length ?? 0, camps: zm?.camps.map(c => c.id) ?? [], infected: allNodes.filter(q => !spreadRef.current?.clean.includes(q.id)).map(q => q.id) } },
      // M501 s4: READ the aimed node's shown name; CHECK-ONLY skillTo: add XP to an open-world skill until it reaches `lv` (m501-learn-check)
      crystalName: () => { const c = cAimRef.current.crystal; return c ? cName(c.kind) : null },
      skillTo: (id: 'prospecting' | 'forestry', lv: number) => { for (let i = 0; i < 200 && openLevel(id) < lv; i++) { const sk = openSkills()[id]; addOpenXp(id, Math.max(1, xpForSkillLevel(sk.level) - sk.xp)) } return openLevel(id) },
      chan: () => (chanRef.current ? { id: chanRef.current.w.id, done: chanRef.current.w.p, of: 1 } : null), gather: () => gatherView(), tether: () => tetherRef.current?.now() ?? null, prune: () => pruneAimed(), aim: () => aimRef.current.tree?.id ?? null, mine: () => mineAimed(), crystal: () => { const c = cAimRef.current.crystal; return c ? { id: c.id, kind: c.kind, x: c.x, y: c.y, z: c.z } : null }, mana: () => manaRef.current.cur,
      stance: () => stanceRef.current, speedMult: () => speedLive.current,
      village: () => loadVillage(), villageTick: () => runVillage(false), fennelAt: () => fennelRef.current,
      eat: () => eatHeld(), hp: () => vitalsRef.current.hp, drink: () => drinkHeld(), buffs: () => buffsRef.current, flow: () => flowMult(buffsRef.current), tools: () => toolsRef.current, setMana: (n: number) => { manaRef.current.cur = n },
      rin: () => rinApi.current?.view() ?? null, cast: () => castOrAnswer(), hold: (h: boolean | 'track') => { reelHold.current = h === 'track' ? (r: Reel) => (r.zone - r.bob) * 6 + (r.zoneV - r.bobV) * 1.6 > 0 : h },
    }
  }, [zone, travel, garden, updateGarden, skipDays, nodeOwner, groundOwner, arrive])

  // M147: the verdict at a spot (the ghost's, plantSpot: a few steps ahead), the plant's and the ghost's alike
  const plantVerdict = useCallback((at: { x: number; z: number }) => {
    if (zone.kind !== 'wilds' || !ww) return { ok: false as const, why: 'not in the Wilds' }
    // a waymark belongs to the tile it stands in, in that tile's own coords (the fold map, the spacing rules, saves)
    const me = pos.current, p = at, biome = ww.biomeAt(p.x, p.z), t = ww.at(tileOf(p.x, p.z).tx, tileOf(p.x, p.z).ty)
    if (!t) return { ok: false as const, why: 'no tile' }
    const lx = p.x - t.tx * TILE_M, lz = p.z - t.ty * TILE_M
    const st0 = standingRef.current ? settlementAt(standingRef.current, p.x, p.z) : null, st = st0 && infectionRef.current.held === st0.id ? null : st0   // a settlement is kept ground (Alex 11-18), but not while an infection holds it (M128)
    // M75: so is ground the keeper cleared (canon: a waymark exists only once the place is kept); it links home, so not pre-fold
    const owner = groundOwner?.(p.x, p.z) ?? null, ground = groundOf(owner, infectedSet)
    const v = canPlant(waymarks, { tile: t.name, x: lx, z: lz, biome, grounded: me.grounded && openAtRef.current(p.x, p.z), swimming: me.swimming, settlement: st?.id ?? null, ground, folded: gardenOpen(loadTut()) })
    return v.ok ? { ...v, t, lx, lz, biome, st, owner } : v
  }, [zone, ww, waymarks, groundOwner, infectedSet])
  const plantPose = () => ({ x: pos.current.x, z: pos.current.z, yaw: poseRef.current.yaw })
  const plantHere = useCallback((): PlantVerdict => {
    const p = plantSpot(plantPose()), v = plantVerdict(p)
    if (!v.ok) { setToast(v.why); return v }
    const { t, lx, lz, biome, st, owner } = v
    const spent = take(getInv(), 'waymark', 1)          // a waymark is a thing in the bag now: planting spends one
    if (!spent) { const why = WAY_TEXT.none; setToast(why); return { ok: false, why } }
    setInv(spent)
    const next = plant(waymarks, { tile: t.name, x: lx, y: ww!.heightAt(p.x, p.z), z: lz, biome, ...(st ? { settlement: st.id } : owner ? { node: owner } : {}) })
    setWaymarks(next); saveWaymarks(next)
    setToast(WAY_TEXT.planted(st?.name ?? 'the Wilds'))
    return { ok: true }
  }, [ww, waymarks, plantVerdict])   // eslint-disable-line react-hooks/exhaustive-deps
  const [wmWhy, setWmWhy] = useState<string | null>(null)   // M147: why the ghost is red
  const liftWaymark = useCallback((id: string) => {
    const next = lift(wayRef.current, id); setWaymarks(next); saveWaymarks(next)
    const back = give(getInv(), 'waymark', 1); setInv(back.inv)
    setToast(back.left ? WAY_TEXT.liftedFull : WAY_TEXT.lifted)
  }, [])
  // M75 probes (m75-waymark-check): the ledger, plant/lift through the same paths as click/L, the ground word where the keeper
  // stands, kept/infected ground nearby. wmGoto + wmClearHere + wmGrey/wmClear (M75 s2) are CHECK-ONLY (like grant): set down at a Wilds point, clear its node.
  useEffect(() => {
    const g = window as unknown as { __ather?: Record<string, unknown> }
    g.__ather = {
      ...(g.__ather ?? {}),
      yaw: () => poseRef.current.yaw,   // READ (m147)
      wm: () => wayRef.current, wmBag: () => countOf(getInv(), 'waymark'), wmPlant: () => plantHere(), wmLift: (id: string) => liftWaymark(id),
      wmGround: () => { const p = pos.current; return { ground: groundOf(groundOwner?.(p.x, p.z) ?? null, infectedSet), settlement: standingRef.current ? settlementAt(standingRef.current, p.x, p.z)?.id ?? null : null, x: p.x, z: p.z, grounded: p.grounded } },
      wmNodes: (tile?: string, max = 40) => { const p = pos.current; return allNodes.filter(n => tile === '*' || n.tile === (tile ?? GREG_WAYMARK.tile)).map(n => ({ id: n.id, tile: n.tile, x: n.x, z: n.z, infected: infectedSet.has(n.id), d: Math.hypot(n.x - p.x, n.z - p.z) })).sort((a, b) => a.d - b.d).slice(0, max) },   // READ; M446: tile '*' = every tile (Greg's tile is all ring/camp ground since M445 s2), max = how many nearest
      wmGoto: (x: number, z: number) => { if (!ww) return false; const { tx, ty } = tileOf(x, z), t = ww.at(tx, ty); if (!t) return false; const o = ww.offsetOf(t.name); travel({ kind: 'waymark', w: { id: 'probe', tile: t.name, x: x - o.x - 2.2, y: 0, z: z - o.z - 2.2, biome: BIOME.meadow, made: 0 } }); return true },
      wmLit: () => wayRef.current.map(w => ({ id: w.id, node: w.node ?? null, lit: isLit(w, infectedSet) })),
      wmGrey: (id: string) => { const zs = zonesRef.current, zm = zmodelRef.current; if (!zs || !zm) return false; const z1 = greyAt(zs, zm, id, clock()); if (z1 === zs) return false; putZones(z1); setSmap({ ...smapRef.current, grey: { ...smapRef.current.grey, [id]: clock() } }); return true },   // M445 s2: wilds only (districts / camps are isolated)
      wmClear: (id: string) => { const cur = spreadRef.current; if (!cur || !allNodes.some(n => n.id === id)) return false; zoneDown(id); setSmap(tend(smapRef.current, id, clock())); return true },
      gateZone: (id: string) => { const st = netRef.current?.settlements.find(q => q.id === id), zm = zmodelRef.current, n = st && zm ? settlementLedgerNode(zm, liveCities(), st) : null; return n ? { id: n.id, x: n.x, z: n.z, clean: !!spreadRef.current?.clean.includes(n.id) } : null },   // M445 s2: its district node / its camp's zone   // READ (BETA M399 s3): the zone that holds a settlement's Hollows
      wmClearHere: () => { const p = pos.current, id = districtIdAt(liveCities(), p.x, p.z) ?? nodeOwner?.(p.x, p.z), cur = spreadRef.current; if (!id || !cur) return null; zoneDown(id); setSmap(tend(smapRef.current, id, clock())); return id },
    }
  }, [plantHere, liftWaymark, nodeOwner, groundOwner, infectedSet, allNodes, ww, travel])
  // what you hold is what the stance says (a drawn gun, a picked hotbar item, or nothing): a waymark plants on click,
  // the Repeater fires (combat-layer only fires while armed), stowed hands work a node
  const inv = useInv()
  const held = heldOf(stance, inv)
  useEffect(() => { setStance(st => settle(st, inv)) }, [inv])   // the last waymark planted empties the hand
  const heldRef = useRef(held); heldRef.current = held
  // M45: what E does with it (held-use.ts). Furniture / a Keepstone in hand stands its ghost in front of you on the plot
  // (workshop holdFromHand: E taps set it, an E hold turns it); it goes when a panel, the planner or a fade is up.
  const heldUseNow = zone.kind === 'glade' ? null : heldUse(held, zone.kind === 'plot' ? 'plot' : 'wilds')   // M67: nothing placed or cast in the Glade (not your ground)
  useEffect(() => { holdFromHand(placesFromHand(heldUseNow) && !panel && !building && !fade ? held : null) }, [held, heldUseNow, panel, building, fade])
  useEffect(() => { (window as unknown as { __held?: unknown }).__held = () => ({ id: heldRef.current, use: heldUse(heldRef.current, zoneRef0.current === 'wilds' ? 'wilds' : 'plot') }) }, [])
  // ── forestry from a distance (forestry.ts + forestry-fx.tsx): stowed, click (or E) a tree within 10 m; the Forestry
  //    socket's tool does the work
  // ── GATHERING BY MANA PER SECOND (channel.ts + gather-dials.ts; BETA M136, Alex 11-24): stowed, E or click LATCHES on to a
  //    tree / crystal in reach → the right focus hangs at the node and drains mana per second by itself. E / click again, out
  //    of reach, a weapon drawn or a dry bar lets go and the node keeps its progress till its reset (timed from the first
  //    touch); all of the roll and the XP land at the end.
  type Chan = ({ node: 'tree'; t: Tree } | { node: 'crystal'; c: Crystal }) & { w: Work; at: number; nextAt: number; savedAt: number }
  const tetherRef = useRef<TetherApi | null>(null), chanRef = useRef<Chan | null>(null), focusRef = useRef<FocusState>(freshFocus())
  // M417: the edge's wear warning / break, also as a centre toast (the prompt stack, where 'Starwillow, regrowing' shows) for a while
  const [edgeCall, setEdgeCall] = useState<{ text: string; broke: boolean } | null>(null), edgeCallT = useRef<number | undefined>(undefined)
  const edgeCallSay = useCallback((text: string, broke: boolean) => {
    setEdgeCall({ text, broke }); window.clearTimeout(edgeCallT.current)
    edgeCallT.current = window.setTimeout(() => setEdgeCall(null), EDGE_CALL_MS)
  }, [])
  useEffect(() => () => window.clearTimeout(edgeCallT.current), [])
  // ★ M501 s4 LEARN THE TRADE: a Prospecting level that teaches a kind says so (the field note is on the skill ruler), and a big
  //   milestone (25 / 50 / 75 / 100) brings Otto's signed line as a TEXT through Morel (prospect-learn.ts › TEACHER_LINE; M501 s6,
  //   Alex 12-08 "a ping through morel from Otto like a text msg"; intro: Otto taught the trade, so no talk bubble is needed first)
  useEffect(() => subscribeXp(g => {
    if (g.skill !== 'prospecting' || !g.leveledTo) return
    const from = g.from ?? g.leveledTo - 1, learned = learnedBetween(from, g.leveledTo)
    if (learned.length) hudSay(LEARN_TEXT.learned(learned.map(learnName)), 'info', 6)
    for (const line of teacherLinesBetween(from, g.leveledTo)) morelMessage(TEACHER, line, true)
  }), [])
  const stopChannel = useCallback((why?: string) => {
    if (!chanRef.current) return
    chanRef.current = null; focusRef.current = { ...focusRef.current, node: null }
    fxRef.current?.stop(); cFxRef.current?.stop(); tetherRef.current?.off()   // the light is gone with the work (Alex 11-24)
    saveWork()
    if (why) setToast(why)
  }, [])
  useEffect(() => {   // what is done is written down as the tab hides or the page goes (a reload keeps it)
    const flush = () => { if (chanRef.current) saveWork() }
    window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', flush)
    return () => { flush(); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', flush) }
  }, [])
  const cName = (k: CrystalKind) => nodeNameAt(k, openLevel('prospecting'))   // M501 s4: '???' till Prospecting learns it
  const chanName = (ch: Chan) => (ch.node === 'tree' ? TREE_NAME[ch.t.kind] : cName(ch.c.kind))
  // M185 s1: the gem's own dial; M134 s1: with the fitted edge / tip (Venium faster, Eurleen cheaper)
  // M353: the node's own skill takes 0.15%/level off its mana (to 15% at 100): Forestry for trees, Prospecting for crystals
  const treeDial = (t: Tree) => skillDial(edgeDial(TREE_DIAL[t.kind], toolsRef.current.forestry), openLevel('forestry')), crystalDial = (c: Crystal) => learnDial(skillDial(edgeDial(crystalDialOf(c.kind), toolsRef.current.prospecting), openLevel('prospecting')), c.kind, openLevel('prospecting'))   // M501 s4: an unknown node drains UNKNOWN_DRAIN x
  const atNode = (id: string) => (isKeeperNode(id) ? zoneRef0.current === 'glade' : zoneRef0.current === 'wilds')   // M153 s1b: the Glade's own nodes there, the Wilds' there
  const rung = (node: 'tree' | 'crystal') => rungOf(toolsRef.current[node === 'tree' ? 'forestry' : 'prospecting'])
  const nodeTry = (id: string, node: 'tree' | 'crystal', regrowMs: number, need: number) => ({ held: tutGuide().hold, firstSteps: peekFirstSteps(), tutorial: isKeeperNode(id), tool: !!toolsRef.current[node === 'tree' ? 'forestry' : 'prospecting'], regrowMs, need, rung: rung(node) })   // M155 s2
  // M352 s1b (Alex 12-01): a RED node (it takes more mana than the bar holds) asks first; 'Start anyway' once per node a session
  const askedOk = useRef(new Set<string>())
  const askFirst = (node: 'tree' | 'crystal', id: string, name: string, eff: NodeEff) => {
    if (eff !== 'red' || askedOk.current.has(id)) return false
    setPanel({ kind: 'nodeask', node, id, name }); return true
  }
  const pruneAimed = useCallback(() => {
    const t = aimRef.current.tree
    if (!t || !atNode(t.id)) return
    if (chanRef.current?.w.id === t.id) { stopChannel(`Let go. The ${TREE_NAME[t.kind]} keeps what is done.`); return }
    if (stanceRef.current.kind !== 'stowed') { setToast('Stow first (hold R): stowed hands use the right tool.'); return }
    const nt = nodeTry(t.id, 'tree', treeRegrow(t.id), treeDial(t).need)   // M155: Morel's word to a newborn, in the toast's place
    if (!toolsRef.current.forestry) { if (!morelAtNode(nt)) setToast('You have no Forestry focus.'); return }
    const c = pruneCheck(t.kind, t.id); if (!c.ok) { if (!morelAtNode(nt)) setToast(c.why); return }
    morelAtNode(nt)
    if (manaRef.current.cur < Math.min(1, manaLeft(treeDial(t), rung('tree'), workOf('tree', t.id)))) { setToast('Out of mana.'); return }
    if (askFirst('tree', t.id, TREE_NAME[t.kind], nodeEffOf(treeDial(t), rung('tree'), workOf('tree', t.id), manaRef.current.cur))) return   // M352 s1b
    stopChannel()
    const w = beginWork('tree', t.id, () => { const d = prunePlan(t.kind); const perk = perkBonus('forestry'); if (perk) d[0].n += 1; return { drops: d, extra: perk } }, t.waitMs ?? treeDial(t).respawnMs)
    chanRef.current = { w, node: 'tree', t, at: performance.now(), nextAt: 0, savedAt: performance.now() }
  }, [zone.kind, stopChannel])
  const mineAimed = useCallback(() => {
    const c = cAimRef.current.crystal
    if (!c || !atNode(c.id)) return
    if (chanRef.current?.w.id === c.id) { stopChannel(`Let go. The ${cName(c.kind)} keeps what is done.`); return }
    if (stanceRef.current.kind !== 'stowed') { setToast('Stow first (hold R): stowed hands use the right tool.'); return }
    const nt = nodeTry(c.id, 'crystal', crystalRegrow(c.id), crystalDial(c).need)
    if (!toolsRef.current.prospecting) { if (!morelAtNode(nt)) setToast('You have no Prospecting focus.'); return }
    const v = mineCheck(c.kind, c.id, Date.now(), cName(c.kind)); if (!v.ok) { if (!morelAtNode(nt)) setToast(v.why); return }
    morelAtNode(nt)
    if (manaRef.current.cur < Math.min(1, manaLeft(crystalDial(c), rung('crystal'), workOf('crystal', c.id)))) { setToast('Out of mana.'); return }
    // M501 s4 (Alex RULED 12-07): an UNIDENTIFIED node warns first (too much mana, maybe nothing); 'Start anyway' tries it
    if (!knowsKind(c.kind, openLevel('prospecting')) && !askedOk.current.has(c.id)) { setPanel({ kind: 'nodeask', node: 'crystal', id: c.id, name: cName(c.kind), unknown: true }); return }
    if (askFirst('crystal', c.id, cName(c.kind), nodeEffOf(crystalDial(c), rung('crystal'), workOf('crystal', c.id), manaRef.current.cur))) return   // M352 s1b
    stopChannel()
    const w = beginWork('crystal', c.id, () => { const p = minePlan(c.kind); return { drops: p.drops, extra: p } }, c.waitMs ?? crystalDial(c).respawnMs)
    chanRef.current = { w, node: 'crystal', c, at: performance.now(), nextAt: 0, savedAt: performance.now() }
  }, [zone.kind, stopChannel])
  /** the light at the node: one pulse of the fx */
  const pulse = (ch: Chan) => {
    const gap = () => { ch.nextAt = performance.now() + PULSE_GAP_MS }
    focusRef.current.pulseAt = performance.now()
    if (ch.node === 'tree') { if (fxRef.current?.start(ch.t, gap)) startShake(ch.t.id) }
    else cFxRef.current?.start(ch.c, gap)
  }
  const knock = (ch: Chan, last: boolean) => {   // M36: the knock of the work; the end is the snip / the glassy ring
    if (ch.node === 'tree') sfx(last ? 'hit-prune-tree' : 'hit-axe-tree', { at: { x: ch.t.x, y: 1, z: ch.t.z } })
    else sfx(last ? 'hit-prospect-crystal' : 'hit-pick-crystal', { at: { x: ch.c.x, y: ch.c.y, z: ch.c.z } })
  }
  /** one frame of the work (called from onTick): let go when it should, else drain into the node; at the end, pay it all */
  const stepChannel = useCallback((px: number, pz: number) => {
    const ch = chanRef.current; if (!ch) return
    const at = ch.node === 'tree' ? ch.t : ch.c, now = performance.now(), dt = Math.min(0.25, (now - ch.at) / 1000)
    ch.at = now
    if (!atNode(ch.w.id)) { stopChannel(); return }
    if (stanceRef.current.kind !== 'stowed') { stopChannel(`Let go of the ${chanName(ch)}: your hands are full.`); return }
    if (Math.hypot(at.x - px, at.z - pz) > HOLD_RANGE) { stopChannel(`Too far. The ${chanName(ch)} keeps what is done.`); return }
    if (frozen.current) return
    focusRef.current = ch.node === 'tree'
      ? { ...focusRef.current, node: 'tree', x: ch.t.x, y: ch.t.y + 1.5, z: ch.t.z }
      : { ...focusRef.current, node: 'crystal', x: ch.c.x, y: crystalCentre(ch.c) + 0.75 * ch.c.s + 0.35, z: ch.c.z }
    const r = stepWork(ch.w, ch.node === 'tree' ? treeDial(ch.t) : crystalDial(ch.c), rung(ch.node), dt, manaRef.current)
    if (r === 'reset') { stopChannel(`The ${chanName(ch)} grew back.`); return }
    if (r === 'dry') { stopChannel(`Out of mana. The ${chanName(ch)} keeps what is done.`); return }
    const fx = ch.node === 'tree' ? fxRef.current : cFxRef.current
    if (r === 'working') {
      if (fx && !fx.busy() && now >= ch.nextAt) { knock(ch, false); pulse(ch) }
      if (now - ch.savedAt > 1000) { ch.savedAt = now; saveWork() }
      return
    }
    // done: the whole roll on the ground beside the node (M141, ground-loot.ts); XP and the level land now, the goods on pick-up
    const fin = finishWork(ch.w); if (!fin) { stopChannel(); return }
    const own = isKeeperNode(ch.w.id), hAt = own ? gladeShape.ground : (x: number, z: number) => ww?.heightAt(x, z) ?? -Infinity
    const V = voidsRef.current, dry = (x: number, z: number) => { const y = ww?.heightAt(x, z) ?? -Infinity; return Number.isFinite(y) && !ww!.shape.water(x, y, z, x, y, z).some(b => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && y < b.y1) }
    const free = (x: number, z: number) => own ? hAt(x, z) > 0.1 && !bodyBlocked((x0, z0, x1, z1) => gladeShape.solids(x0, -50, z0, x1, 90, z1), x, hAt(x, z), z, 0.35) : !!ww && ww.walkable(x, z, 0.35) && (V?.weight(x, z) ?? 0) < FALL_LIP / 2 && dry(x, z) && !bodyBlocked(wildsStructures, x, ww.heightAt(x, z), z, 0.35)
    const feet = { x: px, y: dollDrive.current.y, z: pz }, lvP = openLevel('prospecting'), unknown = ch.node === 'crystal' && !knowsKind(ch.c.kind, lvP)
    // M501 s4: an unidentified node gives NOTHING; a known one drops what Prospecting has not learned yet (dewls < 3, pure, ather)
    const yieldNow = (ch.node === 'crystal' ? learnYield(ch.c.kind, withDewls(ch.w.drops, CRYSTAL_TIER[ch.c.kind]), lvP) : ch.w.drops).filter(d => d.n > 0)
    dropLoot(ch.node, ch.w.id, fin.until, yieldNow, lootSpots(at, feet, pilesOf(yieldNow).length, free, hAt))
    knock(ch, true)
    const x = ch.node === 'tree' ? pruneCommit(ch.t.kind, ch.t.id, Date.now(), fin.until) : mineCommit(ch.c.kind, ch.c.id, Date.now(), fin.until, !unknown)
    const skill = ch.node === 'tree' ? 'Forestry' : 'Prospecting', sk = ch.node === 'tree' ? 'forestry' : 'prospecting'
    // M17: the focus's xpBonus on top of the node's XP (M133: tools are permanent, nothing wears)
    const extraXp = unknown ? 0 : bonusXp(toolsRef.current[sk], x.xp); if (extraXp > 0) { const up2 = addOpenXp(sk, extraXp); if (up2 && !x.levelUp) x.levelUp = up2 }
    x.xp += extraXp
    // M134 s1: only the fitted edge / tip wears, one use per finished node; it warns near the end and breaks away at 0
    let edgeSay = ''
    { const cur = toolsRef.current[sk]; const wr = cur ? wearEdge(cur) : null
      if (wr && wr.event !== 'none') { toolsRef.current = { ...toolsRef.current, [sk]: wr.tool }; saveTools(toolsRef.current, true)
        // M417: its own clause in the log line (' · ', it ran into the '+N Forestry' before) AND a centre toast (the prompt stack)
        const said = wr.event === 'warn' ? EDGE_TEXT.warn(wr.metal!, wr.left) : wr.event === 'broke' ? EDGE_TEXT.broke(wr.metal!) : ''
        if (said) { edgeSay = ` · ${said}`; edgeCallSay(said, wr.event === 'broke') } } }
    const ex = ch.w.extra as { found?: string; perk?: string } | string | undefined
    const perk = typeof ex === 'string' ? ex : ex?.perk
    const egg = ch.node === 'crystal' && ch.c.kind === 'egg' && !unknown && typeof ex === 'object' && ex?.found ? `It was ${CRYSTAL_NAME[ex.found as keyof typeof CRYSTAL_NAME]}! ` : ''
    if (ch.node === 'crystal') { const found = (ch.w.extra as { found: Exclude<CrystalKind, 'egg'> }).found; cFxRef.current?.burst(ch.c, { found }) }
    { const tq = skipTried(loadTut(), sk); if (tq.f) { setTut(tq.t); hudSay(`${FRIEND_NAME[tq.f]}: ${gladeLine(`${tq.f}.b1.skip.done`)}`, 'chat') } }   // M72: the first cut / break closes the tool quest (signed done line)
    if (unknown) { stopChannel(`${LEARN_TEXT.unknownBroke}${edgeSay}`); return }   // M501 s4: nothing, no XP
    stopChannel(`${egg}${perk ? `${perk}! ` : ''}+${x.xp} ${skill}${x.levelUp ? `. ${skill} ${x.levelUp}!` : ''}${edgeSay}`)
  }, [stopChannel, ww, gladeShape])
  const lootKeeper = useCallback(() => dollDrive.current, []), lootCan = useCallback(() => fadeRef.current === 0 && !sinkRef.current && !(vitalsRef.current.hp <= 0), [])   // M141
  /** what the bar shows: the node being worked, else the aimed node if it is part done (null = no bar) */
  const gatherView = (): GatherView | null => {
    if (zone.kind === 'plot') return null
    const ch = chanRef.current, near = cAimRef.current.crystal && cAimRef.current.dist < aimRef.current.dist
    const c = ch ? (ch.node === 'crystal' ? ch.c : null) : near ? cAimRef.current.crystal : null, t = ch ? (ch.node === 'tree' ? ch.t : null) : near ? null : aimRef.current.tree
    const node = c ? 'crystal' : 'tree', id = (c ?? t)?.id, w = id ? workOf(node, id) : undefined
    if (!w || !id || !atNode(id)) return null
    const d = c ? crystalDial(c) : treeDial(t!)
    return { id, p: w.p, left: manaShown(d, rung(node), w), need: manaNeed(d, rung(node)), resetMs: Math.max(0, w.until - Date.now()), working: !!ch }
  }
  /** stowed hands work whichever node is nearer under the crosshair: a tree or a crystal */
  const workAimed = useCallback(() => {
    if (cAimRef.current.crystal && cAimRef.current.dist < aimRef.current.dist) mineAimed(); else pruneAimed()
  }, [mineAimed, pruneAimed])
  const crystalPrompt = () => {
    const c = cAimRef.current.crystal
    if (!c || !atNode(c.id)) return null
    // M352 (Alex 12-01): the node does not say its cost; its name line is red / yellow / white by the keeper's mana (node-eff.ts)
    const w = workOf('crystal', c.id), eff = nodeEffOf(crystalDial(c), rung('crystal'), w, manaRef.current.cur)
    const line = (text: string) => { nodeLineRef.current = { text, eff }; return text }
    // M446: the verb only with the spike (a newborn before Otto's spike sees just the name), node-prompt.ts
    const p = nodePrompt({ name: cName(c.kind), verb: 'prospect', hasTool: !!toolsRef.current.prospecting, stowed: stanceRef.current.kind === 'stowed', working: chanRef.current?.w.id === c.id, started: !!w, check: mineCheck(c.kind, c.id, Date.now(), cName(c.kind)) })
    return p.named ? line(p.text) : p.text
  }
  // ── rinning (rinning.ts + rinning-fx.tsx): bait in hand → the rinstick is out; click the water to cast (one bait),
  //    click the take to answer, hold to reel while the rinn rests, let go while it pulls
  const rinApi = useRef<RinningApi | null>(null), reelHold = useRef<boolean | ((r: Reel) => boolean)>(false)
  const zoneAtWorld = useCallback((x: number, z: number): WildsZone => {
    if (!ww) return 'meadows'
    const tt = ww.at(tileOf(x, z).tx, tileOf(x, z).ty); if (!tt) return 'meadows'
    const o = ww.offsetOf(tt.name)
    return zonesOf(ww, tt.name)(Math.min(4, Math.floor((x - o.x + 500) / 200)), Math.min(4, Math.floor((z - o.z + 500) / 200)))
  }, [ww])
  // EAT (the cooking room, 11-17) -> ★ M234 s2 (THE RECIPES SIT-DOWN 11-27): FOOD FEEDS SPIRITS, POTIONS HEAL KEEPERS. A held
  // roast no longer heals the keeper: nothing is taken, the HUD says where it goes (a garden spirit's panel, spirit-dishes.ts).
  const eatHeld = useCallback(() => {
    if (!isDish(heldRef.current)) return
    hudSay(DISH_UI.notForKeeper, 'info', 4)
  }, [])
  // DRINK (the alchemy room, 11-17): a held potion, clicked, anywhere: a tonic refills mana (refused at a full bar), a buff
  // potion starts or refreshes its clock (ather/alchemy.ts).
  const drinkHeld = useCallback(() => {
    const id = heldRef.current
    if (!isPotion(id)) return
    const left = potionCdLeft(drankAt.current, performance.now() / 1000)
    if (left > 0) { hudSay(potionWaitLine(left), 'info'); return }   // M78: one 15 s cooldown for every bottle
    const d = drink(id, manaRef.current, buffsRef.current, Date.now(), vitalsRef.current.hpMax)
    if (!d.ok) { if (d.why) hudSay(d.why, 'info'); return }
    if (d.heal !== undefined) {   // M57 health potion: the same rules as a roast (Wilds only, not at full health, not while down)
      if (zoneRef0.current !== 'wilds') { hudSay('Save it for the Wilds. It heals you mid-fight.', 'info'); return }
      const v = vitalsRef.current
      if (v.hp <= 0) return
      if (v.hp >= v.hpMax) { hudSay('You are whole. Keep it for a fight.', 'info'); return }
    }
    const out = take(getInv(), id, 1); if (!out) return
    setInv(out)
    if (d.heal !== undefined) eatQueue.current.push(d.heal)
    if (d.mana !== undefined) manaRef.current.cur = d.mana
    if (d.buffs !== buffsRef.current) { buffsRef.current = d.buffs; saveBuffs(d.buffs) }
    drankAt.current = performance.now() / 1000; setPotionCool(ECON.potionCd)
    hudSay(d.line, 'item')
  }, [])
  const castOrAnswer = useCallback(() => {
    const r = rinApi.current; if (!r || zone.kind !== 'wilds') return
    const v = r.view()
    if (v.phase === 'waiting' || v.phase === 'rising' || v.phase === 'taking') { r.answer(); return }   // a click off the take costs nothing
    if (v.phase !== 'idle' && v.phase !== 'landed' && v.phase !== 'gone') return
    if (!toolsRef.current.rinning) { setToast(noStickLine(rinQuestRef.current)); return }   // M22: the first one is earned
    if (!v.aim) { setToast('Aim at open water to cast.'); return }
    const spent = take(getInv(), BAIT, 1)
    if (!spent) { setToast(NO_BAIT_LINE); return }
    if (r.cast()) { setInv(spent); if (!countOf(spent, BAIT)) setToast(NO_BAIT_LINE) }   // the last bait: say where more comes from
  }, [zone.kind])
  const onCatch = useCallback((rn: Rinn) => {
    const perk = perkBonus('rinning')   // Truesight (Wakepup / Deepsail): a second of the same rinn
    const g = give(getInv(), rn.id, perk ? 2 : 1); setInv(g.inv)
    const xp = xpOf(toolsRef.current.rinning, rn.xp), up = addOpenXp('rinning', xp)
    setToast(`${perk ? `${perk}! 2 × ` : ''}${rn.name}${g.left ? ' (bag full)' : ''} · +${xp} Rinning${up ? `. Rinning ${up}!` : ''}`)
  }, [])
  // 11-16: the rinn can get away. The bait is spent; nothing else is lost.
  const onGone = useCallback((rn: Rinn) => setToast(`It got away. A ${rn.name.toLowerCase()}, by the way it moved.`), [])
  const rinWaterAt = useCallback((x: number, z: number) => !!ww && ww.biomeAt(x, z) === BIOME.water && ww.heightAt(x, z) < WILDS_WATER_Y - 0.1, [ww])
  const rinRoll = useCallback((x: number, z: number) => rollRinn(openLevel('rinning'), zoneAtWorld(x, z), Math.random), [zoneAtWorld])
  const rinRarer = useCallback((x: number, z: number) => zoneAtWorld(x, z) === 'springs', [zoneAtWorld])
  const rinPrompt = () => {
    if (heldRef.current !== BAIT || zone.kind !== 'wilds') return null
    const v = rinApi.current?.view(); if (!v) return null
    const left = countOf(getInv(), BAIT)
    if (v.phase === 'idle' || v.phase === 'landed' || v.phase === 'gone') return v.aim ? `${isTouch ? 'Fire' : 'Click'} · cast (${left} bait left)` : 'Aim at open water to cast'
    if (v.phase === 'casting' || v.phase === 'waiting') return 'Watch the water…'
    if (v.phase === 'rising') return 'Something is coming…'
    if (v.phase === 'taking') return `${isTouch ? 'Fire' : 'Click'} to answer it`
    return null   // reeling: the reel bar speaks
  }
  const treePrompt = () => {
    const t = aimRef.current.tree
    if (!t || !atNode(t.id)) return null
    const w = workOf('tree', t.id), eff = nodeEffOf(treeDial(t), rung('tree'), w, manaRef.current.cur)   // M352
    const line = (text: string) => { nodeLineRef.current = { text, eff }; return text }
    // M446: the verb only with the pruner (node-prompt.ts)
    const p = nodePrompt({ name: TREE_NAME[t.kind], verb: 'prune', hasTool: !!toolsRef.current.forestry, stowed: stanceRef.current.kind === 'stowed', working: chanRef.current?.w.id === t.id, started: !!w, check: pruneCheck(t.kind, t.id) })
    return p.named ? line(p.text) : p.text
  }
  useEffect(() => {
    const down = (e: MouseEvent) => {
      if (e.button !== 0) return
      reelHold.current = true
      if (!locked.current || frozen.current) return
      if (held === 'waymark') plantHere()
      else if (held === BAIT) castOrAnswer()
      else if (isDish(held)) eatHeld()
      else if (isPotion(held)) drinkHeld()
      else if (stanceRef.current.kind === 'stowed') workAimed()   // stowed: the click works the node in front of you
    }
    const up = (e: MouseEvent) => { if (e.button === 0) reelHold.current = false }
    window.addEventListener('mousedown', down); window.addEventListener('mouseup', up)
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('mouseup', up) }
  }, [held, plantHere, workAimed, castOrAnswer, eatHeld, drinkHeld])
  // PHONE (BETA M6a, 11-17): the FIRE button is the click. With bait in hand it casts, answers the take, and is the reel's
  // hold, the same three jobs the mouse has above. (Polled on a timer, not rAF: a tap shorter than a frame still counts.)
  useEffect(() => {
    if (!isTouch || held !== BAIT) return
    let was = touch.fire
    const id = setInterval(() => {
      const f = touch.fire; if (f === was) return
      was = f; reelHold.current = f
      if (f && !frozen.current) castOrAnswer()
    }, 30)
    return () => { clearInterval(id); reelHold.current = false }
  }, [isTouch, held, castOrAnswer])
  // PHONE: with a roast or a potion in hand, the FIRE button eats / drinks it (one per press).
  useEffect(() => {
    if (!isTouch || !(isDish(held) || isPotion(held))) return
    let was = touch.fire
    const id = setInterval(() => { const f = touch.fire; if (f === was) return; was = f; if (f && !frozen.current) (isDish(held) ? eatHeld : drinkHeld)() }, 30)
    return () => clearInterval(id)
  }, [isTouch, held, eatHeld, drinkHeld])
  // R: a TAP draws the primary / swaps, a HOLD (HOLD_MS) stows (shared/stance.ts). Timed off down → up so a
  // hold stows the moment it qualifies, without waiting for the release.
  const panelRef = useRef(panel); panelRef.current = panel
  const burrIdleRef = useRef(new Map<string, boolean>())   // M112 s3: which stalls may call their idle bark again (burrfolk.ts › idleDue)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null, held = false
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Stow') { setStance(st => holdR(st)); return }   // the phone's stow button (pressKey('Stow'))
      if (e.code === 'Reload') { if (stanceRef.current.kind === 'weapon' && !panelRef.current && !frozen.current) setReloadTick(n => n + 1); return }   // M176: the phone's reload button
      if (e.code !== 'KeyR' || e.repeat || panelRef.current || frozen.current) return
      held = false
      t = setTimeout(() => { held = true; setStance(st => holdR(st)) }, HOLD_MS)
    }
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'KeyR' || !t) return
      clearTimeout(t); t = null
      if (held) return
      setStance(tapR(stanceRef.current, getInv()))
    }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); if (t) clearTimeout(t) }
  }, [])
  // compass marks: what the keeper might be heading for, by zone
  const gregMark = useGregMark()   // M155: one marker at a time
  const fsOn = useFirstSteps()   // M146: First Steps is on: the current step's marks and nothing else
  const tg = useTutGuide()   // M251 s2: the director's one guide (tutorial-script.ts); while on, no compass marks at all
  const wps = useWaypoints()   // BETA M399 s1: player waypoints; the picked one is a compass mark
  useEffect(() => { markDrawn('diamond', gregMark && zone.kind === 'glade') }, [gregMark, zone.kind])
  useEffect(() => {
    marksRef.current = fsOn || tg.on || crucible ? [] : zone.kind === 'glade'   // M493 s9: no Ather marks in the Crucible
      ? [{ x: gregInGlade().x, z: gregInGlade().z, color: '#f2cf63', title: GREG_PLATE }   /* BETA M546: the signed nameplate, the talk bubble's own */, { x: GLADE_GATE.x, z: GLADE_GATE.z, color: '#e7c766', title: 'the gate' }]
      : zone.kind === 'plot'
      ? [{ x: GATE.x, z: GATE.z, color: '#e7c766', title: 'the gate' }]
      : [
          // ★ NO NODE MARKS (Alex 11-18: "the nodes really dont even need to be on the map.. as long as the section gets an
          // infected theme its up to the player to track the champion"). Greg's waymark, settlements, the fair, your waymarks:
          { x: GREG_WAYMARK.x, z: GREG_WAYMARK.z, color: '#e7c766', title: "Gregory's waymark" },
          ...(standing ? [...standing.settlements].sort((a, b) => Math.hypot(a.x - pos.current.x, a.z - pos.current.z) - Math.hypot(b.x - pos.current.x, b.z - pos.current.z)).slice(0, 4)
            .map(st => ({ x: st.x, z: st.z, color: '#d9c39a', title: st.name })) : []),
          ...(carnivalOn ? [{ ...carnivalCentre(), color: '#b37fd6', title: `${FAIR_NAME} · ${LINGSTON_NAME}` }] : []),   // M384 carnival s1: ONE Fair mark
          ...(carnivalOn && fairWk ? fairWk.live.map(l => { const p = CARNIVAL_PLOTS.find(q => q.id === l.plot)!; return { ...atcWorld(p.x, p.z), color: '#e7c766', title: FAIR_WEEK_UI.pin(variantOf(l.variant).label) } }) : []),   // M384 s2: this week's live event plots
          { x: LINGSTON.x, z: LINGSTON.z, color: '#e2b552', title: `${LINGSTON_NAME} · ${EXCHANGE_NAME}` },   // M228 s1
          ...waymarks.filter(w => ww?.byName.has(w.tile)).map(w => { const o = ww!.offsetOf(w.tile); return { x: w.x + o.x, z: w.z + o.z, color: '#6fd3c4', title: 'your waymark' } }),
        ]
    marksRef.current = [...marksRef.current, ...questMarks(zone.kind === 'plot' ? 'ather' : zone.kind)]   // the journal's waymarks (pack.tsx); M67 s1b-2: the Glade has its own (the pool, Greg)
    if (zone.kind === 'wilds' && !crucible) marksRef.current = [...marksRef.current, ...waypointMarks(wps)]   // BETA M399 s1: the keeper's picked waypoint (fold map dropdown): the player's own pick, so it shows under First Steps + the director too (None clears it)
    markDrawn('compass', marksRef.current.some(m => (m as { glare?: boolean }).glare))   // M251 s2 probe
  }, [zone, nearNodes, waymarks, journal, ww, net, standing, fsOn, gladeLayer, tg, carnivalOn, fairWk, wps, crucible])
  // THE FIRST ERRAND (business/errand.ts, Magii + Alex 11-16): Greg hands the birth letter's gems; the journal points to
  // the school's runesmith, then the Enchant Temple in the Citadel (those waymarks light on the continent page)
  const birth = useBirth(), loadoutNow = useLoadout()
  // ── the keeper's hands (open/shared/open-hands.tsx): stepped from the walker's onTick, after the camera moved ─────────
  const zoneRef = useRef(zone.kind); zoneRef.current = zone.kind; zoneRef0.current = zone.kind
  // Q / X + mana refill + the cast chips: ONE shared hook (shared/use-casts.ts), the same on the continent
  const { castSlot, gate: castGate, gateStep, closeGate, channel: castChannel, castQueue, castHud, surge, impulse, handsCastAt, grapple } = useCasts({ manaRef, vitalsRef, fightHere: () => zoneRef.current === 'wilds', flow: () => flowMult(buffsRef.current), gateHere: () => true, grappleHere: () => true })
  // BETA M440 TIDAL ARMS GRAPPLE (shared/grapple.ts): a bolt that caught no Hollow latches the first solid thing on the aim within
  // reach and the Walker hands the body to the reel (its `reel` slot) until it arrives, is blocked, times out or is let go
  const reelRun = useRef<GrappleReel | null>(null), reelLog = useRef({ casts: 0, latched: 0, yanks: 0, ends: [] as string[], lip: null as number | null, anchor: null as null | { x: number; y: number; z: number; face: boolean } })
  const grappleReelRef = useRef<((lc: Loco, dt: number, jump: boolean) => boolean) | null>(null)
  grappleReelRef.current = (lc, dt, jump) => {
    const G = grapple.current, W = world
    if (G.req) {
      const sp = G.req, aim = G.aim; G.req = null; G.aim = null; reelLog.current.casts++
      const cam = camRef.current
      if (cam && W && !frozen.current) {
        const tune = grappleOf(savedMoveFx(`keeper:${sp.moveId}`)), d = aim ? aimDirV.set(aim.dir.x, aim.dir.y, aim.dir.z) : cam.getWorldDirection(aimDirV)
        const a = pickAnchor(aim?.eye ?? cam.position, d, tune.reach, W), r = a ? startReel({ x: lc.px, y: lc.py, z: lc.pz }, a, tune, jump) : null   // M442: along the line the bolt flew, from where it left
        if (a) reelLog.current.anchor = { x: a.x, y: a.y, z: a.z, face: a.face }
        if (r) { reelRun.current = r; G.live = true; reelLog.current.latched++; GRAPPLE_LINE.colour = savedMoveFx(`keeper:${sp.moveId}`)?.fx.color?.[0] ?? '#7fd4ff' }
        else if (!a) hudSay(`${sp.label} · nothing caught`, 'item')
      }
    }
    const r = reelRun.current
    if (!r || !W) { G.live = false; G.letGo = false; GRAPPLE_LINE.on = false; return false }
    const end = G.letGo ? 'cancel' : stepReel(r, lc, dt, W, jump)
    if (end) {
      reelLog.current.lip = releaseReel(r, lc, end); reelLog.current.ends.push(end)
      reelRun.current = null; G.live = false; G.letGo = false; GRAPPLE_LINE.on = false
    } else {
      const A = r.anchor, ox = A.x - lc.px, oz = A.z - lc.pz, ol = Math.hypot(ox, oz) || 1
      GRAPPLE_LINE.on = true; GRAPPLE_LINE.to = { x: A.x, y: A.y, z: A.z }
      GRAPPLE_LINE.from = { x: lc.px + (ox / ol) * 0.45, y: lc.py + 1.25, z: lc.pz + (oz / ol) * 0.45 }   // the casting hand, out in front of the chest
    }
    return true
  }
  useEffect(() => { reelRun.current = null; grapple.current.live = false; grapple.current.req = null; GRAPPLE_LINE.on = false }, [epoch, grapple])   // any arrival drops the line
  const grappleWorld = useRef(world); grappleWorld.current = world
  useEffect(() => { (window as unknown as { __grapple?: unknown }).__grapple = {   // M440 harness handle (m440-grapple-check): READ only
    log: () => ({ ...reelLog.current, ends: [...reelLog.current.ends], live: !!reelRun.current }),
    // what the line would latch from the eye along (yaw, pitch), at the saved reach (nothing is cast)
    probe: (yaw: number, pitch: number) => { const cam = camRef.current, W = grappleWorld.current; if (!cam || !W) return null
      const d = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) }
      const a = pickAnchor(cam.position, d, grappleOf(savedMoveFx('keeper:tidal-arms')).reach, W)
      return a && { x: a.x, y: a.y, z: a.z, face: a.face, lip: a.lip, dist: Math.hypot(a.x - cam.position.x, a.y - cam.position.y, a.z - cam.position.z) } },
    feet: () => ({ x: poseRef.current.x, y: feetY.current, z: poseRef.current.z }) } }, [])
  // M80: hold F charges the keeper's own skin, anywhere on foot; the combat layer draws it in the Wilds, this hook elsewhere
  useSkinCharge({ mana: manaRef, skin: skinRef, active: () => !frozen.current, vitals: vitalsRef, drawn: () => zoneRef.current !== 'wilds' })
  gateStepRef.current = gateStep
  useEffect(() => { closeGate() }, [zone.kind, closeGate])   // a Gate never leaves the zone
  // M9 (11-22): a minute at home gives the Wilds' tiles back (back to the boot set round Greg's waymark); a hop back sooner keeps them
  useEffect(() => {
    if (!releasesAt(zone.kind) || !ww) return   // M514: the Glade is home too for a newcomer
    const id = setTimeout(() => { if (releaseTo(ww, GREG_WAYMARK.x, GREG_WAYMARK.z)) setWrev(ww.rev) }, WILDS_RELEASE_MS)
    return () => clearTimeout(id)
  }, [zone.kind, ww])
  const onCast = useCallback((sp: CastSpec, hit: CastHit | null) => {
    if (!hit) return
    const n = hit.hit
    if (sp.grapple && n) reelLog.current.yanks++   // M440 harness count: a bolt that caught a Hollow (it is yanked, combat-casts.ts)
    if (sp.grapple && !n) { grapple.current.req = sp; grapple.current.aim = hit.eye && hit.dir ? { eye: hit.eye, dir: hit.dir } : null; return }   // M442: on arrival, along the line it flew   // M440: no Hollow caught: the line latches what the aim meets (the reel says its own)
    hudSay(sp.archetype === 'restore' ? `${sp.label} · +${sp.heal}` : sp.archetype === 'infusion' ? `${sp.label} · the gun hits harder` : sp.archetype === 'field' || sp.archetype === 'terrain' ? `${sp.label} · set down` : n ? `${sp.label} · ${n} held` : `${sp.label} · nothing caught`, 'item')
  }, [grapple])
  const [given, setGiven] = useState(false)
  useEffect(() => setGiven(gemsGiven()), [])
  const errandStage = fsOn || tg.on ? 'none' as const : stageOf(birth, inv, loadoutNow, given)   // M146: no errand, gems or glove before First Steps is done
  const errandToHold = errandStage === 'smith' || errandStage === 'temple'   // M32 trail: the next step is through Rune Hold
  // M32 trail (hub 11-19): the way on to the runesmith is continuous. On the plot it is the gate; in the Wilds it is the Glade's
  // waymark stone (both open the fold map, which then opens on Rune Hold for an errand keeper); on the continent, the door.
  const errandGate = useMemo(() => {
    if (zone.kind === 'glade') return { x: GLADE_GATE.x, z: GLADE_GATE.z, zone: 'glade' as const }   // M67: the Glade's one way out
    if (zone.kind !== 'wilds') return { x: GATE.x, z: GATE.z, zone: 'ather' as const }
    if (!ww || !ww.byName.has(GREG_WAYMARK.tile)) return null
    const o = ww.offsetOf(GREG_WAYMARK.tile); return { x: GREG_WAYMARK.x + o.x, z: GREG_WAYMARK.z + o.z, zone: 'wilds' as const }
  }, [zone.kind, ww, wrev])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { postEntries('errand', errandEntries(errandStage, birth, { greg: { x: gregSpot().x, z: gregSpot().z }, gate: errandGate })) }, [errandStage, birth, errandGate, gladeLayer])
  // BETA M73 the opening chain: the note handed once, Morel's ping after the first death + pack, the gate hint, the flip
  useOpeningChain({ packLying, getInv, setInv })
  const chain = useChain()
  const mapOpen = panel?.kind === 'map' ? `${panel.travel ? 'gate' : 'look'}:${panel.view}` : ''
  useEffect(() => {
    if (!mapOpen) return
    if (mapOpen.startsWith('gate:')) chainGateOpen()
    if (mapOpen.endsWith(':athernyx')) chainFlip('athernyx')
  }, [mapOpen])
  useMorelHints({ stage: errandStage, zone: zone.kind === 'plot' ? 'ather' : zone.kind, pos: () => poseRef.current,
    busy: () => frozen.current || (!!chudRef.current && performance.now() / 1000 - chudRef.current.hurtAt < 10) })   // a fight is not 'stuck'
  // BETA M6a/M6b: the rinning + prospecting pointers, struck once used (re-read on every pack change: a catch/cut lands in it)
  useEffect(() => {
    const k = openSkills(), used = (id: 'rinning' | 'prospecting') => k[id].level > 1 || k[id].xp > 0
    postEntries('skills', skillPointerEntries({ rinning: used('rinning'), prospecting: used('prospecting') }, hasStick(rinQuest)))
  }, [inv, rinQuest])
  const seat = birthSeat(birth)
  const gregErrand = {
    stage: errandStage, seatName: seat ? SEATS[seat].name : '', where: seat ? SEATS[seat].where : '', citadel: seat === 'enchant',
    onTake: () => {
      if (!birth || gemsGiven()) return
      const g = gregsGems(getInv(), birth)
      if (g.left) { hudSay('Your bag is full. Make room for the gems.', 'info'); return }
      setInv(g.inv); markGemsGiven(); setGiven(true)
      lightGlove()   // M32 (hub rule): any route that reaches the gems also lights the glove (empty seat only)
      hudSay(`Gregory's gems · cut your letter at the ${seat ? SEATS[seat].name : ''} runesmith`, 'item')
    },
  }
  // BETA M13: E at Greg is a conversation (greg-talk.ts): his line in a bubble, one screen per answer; the camera turns to him
  // M68 s2: a live tutorial keeper hears Greg's Beat 1 first (glade-greg-talk.ts), then his ordinary talk with the pending bark
  //   as its hello until the four are heard. The tutorial is re-read at every E (a sign-in switches keeper).
  const [tut, setTutState] = useState<Tut | null>(null)
  const [tutC, setTutC] = useState<TutCursor | null>(null)
  const [sgregC, setSgregC] = useState<SGregCursor | null>(null)   // BETA M402 s4: the spine's act 4 talk (spine-greg.ts), in front of all his talk
  const [schampC, setSchampC] = useState<SChampCursor | null>(null)   // BETA M402 s5: act 5's ask / bark, act 6's welcome back (spine-champion.ts)
  const [sfoldC, setSfoldC] = useState<SFoldCursor | null>(null)   // BETA M402 s6: the spine's act 6 fold talk (spine-fold.ts), in front of all his talk
  const spine = useSpine()
  const [foldC, setFoldC] = useState<FoldStep | null>(null)   // M71 s1: Greg's fold offer (garden-fold.ts), in front of his usual talk
  const setTut = (t: Tut) => { saveTut(t); setTutState(t) }
  const [gregSaid, setGregSaid] = useState<string | null>(null)   // M123 s1: his line after handing the grimoire over
  const spiritsDev = useSpiritsDev()
  const openGreg = () => { setGregSaid(null); const t0 = loadTut(), t = endFirstSteps(t0); if (t !== t0) saveTut(t); setTutState(t)
    // BETA M402 s5: on the tour, the tour walked + Otto's pad done -> act 5 (the ask); act 5 / act 6's first E talk here first
    { const s0 = getSpine(); if (s0) { const s1 = champEnter(s0, tourDone(t), padVisited(loadPads(), 'smith')); if (s1 !== s0) putSpine(s1) } }
    const sch = spineChampStart(getSpine()); setSchampC(sch)
    if (sch) { setSgregC(null); setSfoldC(null); setTutC(null); setFoldC(null); setPanel({ kind: 'talk', step: 0 }); return }
    const sg = spineGregStart(getSpine()); setSgregC(sg); const sc = sg ? null : spineFoldStart(getSpine(), t); setSfoldC(sc); const c = sc || sg ? null : tutStart(t); setTutC(c); setFoldC(!sg && !sc && !c && foldOffered(t) ? 'offer' : null); setPanel({ kind: 'talk', step: 0 }) }
  /** Hub call (M68): ONE Grimoire Pedestal per keeper. One already crafted (the old recipe) or placed or banked counts. */
  const ownsPedestal = () => countOf(getInv(), 'grimoire_pedestal') > 0 || currentWorks().pieces.some(p => p.item === 'grimoire_pedestal') || bankCount(currentBank(), 'grimoire_pedestal') > 0
  /** M71 s2: a bought waymark: into the bag first (a full bag refuses, nothing spent), then the garden's grey */
  const buyWaymark = (grey: number) => {
    const r = give(getInv(), 'waymark', 1); if (r.left) { hudSay('Your bag is full. Make room for the waymark.', 'info'); return false }
    setInv(r.inv); const g = { ...gardenRef.current, grey }; setGarden(g); saveGarden(g); hudSay(FOLD_TEXT.buyBag(grey), 'item'); return true
  }
  const talkStep = panel?.kind === 'talk' ? panel.step : -1
  const talkNode = useMemo(() => {
    if (talkStep < 0) return null
    // BETA M402 s4 (?spine=1, act 4): Greg surprised (T11), Gale Haven (T12), THE SPLIT (T13 / T14); "Lead on." -> the live Beat 1 hub
    // BETA M402 s5 (?spine=1, act 5): the ask (the map opens Brightstead), the bark; act 6's first E: the welcome back, then the fold
    if (schampC) return spineChampNode(schampC, {
      go: c => { setSchampC(c); if (!c) setPanel(null) },
      asked: () => {
        const s = getSpine(); if (!s || s.asked) return
        putSpine(heardAsk(s)); const t0 = loadTut(), t = openMapPlace(t0, 'brightstead'); if (t !== t0) setTut(t)
        hudSay(MAP_BRIGHTSTEAD, 'info', 6); hudSay(QUEST_FIND, 'caption')
      },
      back: () => { const s = getSpine(); if (s) putSpine(heardBack(s)); const t = loadTut(); setTutState(t); setSchampC(null); const sc = spineFoldStart(getSpine(), t); setSfoldC(sc); if (!sc) setPanel(null) },
    })
    if (sgregC) return spineGregNode(sgregC, {
      go: c => { setSgregC(c); if (!c) setPanel(null) },
      split: w => { const s = getSpine(); if (s) putSpine(chooseSplit(s, w)) },
      hub: b => { const t = heardWelcome(loadTut()); setTut(t); setSgregC(null); setTutC({ b, i: 0 }) },
      hubLabels: { a: gladeLine('greg.b1.choice.a'), b: gladeLine('greg.b1.choice.b') },
    })
    // BETA M402 s6 (?spine=1, act 6): Greg folds the garden with the 12-03k lines, hands the starter gifts once, then the M282 chain
    if (tut && sfoldC) return spineFoldNode(sfoldC, {
      pay: () => { const r = spineFoldPay(loadTut(), gardenRef.current.grey); if (!r) return; const g = { ...gardenRef.current, grey: r.grey }; setGarden(g); saveGarden(g); setTut(r.t); hudSay(FOLD_TEXT.folded(r.grey), 'item') },
      gifts: () => {
        const s = getSpine(); if (!s || s.gifted) return true
        let inv = getInv()
        for (const st of FOLD_GIFT) { const r = give(inv, st.id, st.n); if (r.left) { hudSay('Your bag is full. Make room for the bundle.', 'info'); return false } inv = r.inv }
        setInv(inv); hudSay('Health Salve ×3 · a bundle of bits and pieces · in your bag', 'item'); hudSay(`${ALC_SET_ITEMS.map(id => itemDef(id).name).join(' · ')} · in your bag`, 'item')
        putSpine(giveFoldGifts(s)); return true
      },
      told: () => { const s = getSpine(); if (s) putSpine(heardFoldClose(s)) },
      go: c => { setSfoldC(c); if (!c) setPanel(null) },
      chain: () => { const t = loadTut(); setTutState(t); const c = tutStart(t); setSfoldC(null); setTutC(c); if (!c) setPanel(null) },
      home: () => goHome(),
    })
    if (tut && tutC) return tutNode(tut, tutC, {
      set: setTut,
      go: c => {
        // M251 s3a (beat sheet beat 5): after "The Wilds?" line 1, Greg's narrated map plays as a cutscene (his talk closes under
        // it), then (timer end or Skip) his talk resumes on wilds.2, map-free. s2's director will start it by id.
        // M251 s2: the director starts the beat's cutscene by id (tutorial-script.ts cutsceneAt: beat 5 = Greg's map, after wilds.1)
        const sb = cutsceneAt(c)
        if (c && sb && !cut.active() && CUTSCENE_OF[sb.cutscene!]) { setTutC(null); setPanel(null); cut.start(CUTSCENE_OF[sb.cutscene!](() => { setTutC(c); setPanel({ kind: 'talk', step: 0 }) })); return }
        setTutC(c); if (!c) setPanel(null)
      },
      grimoire: () => {
        const g = grimoireGift(tut.gifts.includes('grimoire'), ownsPedestal())
        if (!g.record) return true
        if (g.give) {
          const r = give(getInv(), 'grimoire_pedestal', 1)
          if (r.left) { hudSay('Your bag is full. Make room for the grimoire.', 'info'); return false }
          setInv(r.inv); hudSay(`${FURNITURE.grimoire_pedestal.name} · in your bag`, 'item'); armArrow('grimoire')   // M145: the grimoire beat only (a legacy keeper's hand-over never arms)
        }
        setTut(handGrimoire(tut)); return true   // M282 s3: + Greg's seed bag owed from the hand-over
      },
      home: () => goHome(),   // M282 s2: the grimoire beat's last answer, "To my garden"
      pickSeed: () => setPanel({ kind: 'seedpick', bag: drawSeedBag() }),   // M282 s3: greg.seeds.2 answered: six Mana Seeds on the table
      bed: () => {   // M282 s4: Greg's spirit bed (the spirit_planter piece, M124's bed) into the bag, once; a full bag refuses
        const r = give(getInv(), 'spirit_planter', 1)
        if (r.left) { hudSay(`Your bag is full. Make room for the ${FURNITURE.spirit_planter.name}.`, 'info'); return false }
        setInv(r.inv); hudSay(`${FURNITURE.spirit_planter.name} · in your bag`, 'item'); setTut(bedGiven(tut)); return true
      },
      // BETA M402 s6: under the spine's act 6, greg.bed.2 runs on into greg.t6.bed.3 / .close / act 7's by-the-way
      afterBed: spine && spine.act === 6 && !spine.told ? () => { setTutC(null); setSfoldC({ seg: 'close', i: 0 }) } : undefined,
    })
    if (tut && foldC) return foldNode(tut, foldC, {
      grey: () => gardenRef.current.grey,
      pay: (t, grey) => { const g = { ...gardenRef.current, grey }; setGarden(g); saveGarden(g); setTut(t); hudSay(FOLD_TEXT.folded(grey), 'item') },   // garden first, then the flag
      go: s => { setFoldC(s); if (!s) setPanel(null) },
      home: () => goHome(),
      buy: grey => buyWaymark(grey),
      next: grimoireOwed(tut) ? () => { setFoldC(null); setTutC({ b: 'grimoire', i: 0 }) } : undefined,   // M282 s2: the garden is open: the grimoire beat
    })
    const open = !tut || gardenOpen(tut)   // M71 s1: no ground screen and no tour (it ends at your table) before the fold
    return gregTalk(gregErrand, talkStep, {
      ground: open ? () => setPanel({ kind: 'greg' }) : undefined, bye: () => setPanel(null), goto: step => setPanel({ kind: 'talk', step }),
      tour: open ? () => { setPanel(null); const s = tourStops(); setStops(s); setTour({ i: tut && walkedTour(tut) ? s.findIndex(x => x.zone === 'plot') : 0, talk: false }) } : undefined,
      hello: tut ? firstStepsHello(tut) : undefined,
      // M123 s1: a keeper with no grimoire pedestal (a legacy keeper never heard Beat 1) asks 'Spirits?' and Greg hands it over
      grimoire: spiritsDev && pedestalOwed(tut, ownsPedestal()) ? { label: gladeLine('greg.b1.choice.b'), pick: () => {
        const r = give(getInv(), 'grimoire_pedestal', 1)
        if (r.left) { hudSay('Your bag is full. Make room for the grimoire.', 'info'); return }
        setInv(r.inv); hudSay(`${FURNITURE.grimoire_pedestal.name} · in your bag`, 'item'); setGregSaid(gladeLine('greg.grimoire.2'))   // M282 s2: the hand-over line moved (b1.spirits.3 retired)
      } } : undefined,
      said: gregSaid ?? undefined,
      buy: tut && open ? { label: FOLD_TEXT.buyAsk, pick: () => buyPick(tut, { grey: () => gardenRef.current.grey, pay: () => {}, go: s => { setFoldC(s); if (!s) setPanel(null) }, home: () => goHome(), buy: grey => buyWaymark(grey) }) } : undefined,
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talkStep, errandStage, birth, given, tut, tutC, foldC, spiritsDev, gregSaid, ww, sfoldC, sgregC, schampC, spine])
  // BETA M402 s4 (?spine=1, act 4): the marker's Glade spots (Greg, then his garden gate on the main line), and T11 at glade:arrive
  useEffect(() => {
    if (!spine) return
    const g = gregInGlade()
    setSpineSpot('greg', { zone: 'glade', x: g.x, z: g.z }); setSpineSpot('greg-gate', { zone: 'glade', x: GLADE_GATE.x, z: GLADE_GATE.z })
    return () => { setSpineSpot('greg', null); setSpineSpot('greg-gate', null) }
  }, [!!spine])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!gateArrived || zone.kind !== 'glade' || epoch === 0) return   // M539: a gate hop STARTS in the Glade (epoch 0): wait for the arrival itself
    const id = setTimeout(() => { setGateArrived(false); const s = getSpine(); if (s && s.act === 4 && s.glade && !s.split && !panelRef.current) openGreg() }, 1500)
    return () => clearTimeout(id)
  }, [gateArrived, zone.kind, epoch])   // eslint-disable-line react-hooks/exhaustive-deps
  // BETA M402 s6 (?spine=1, act 6 after Greg's talk): the marker walks the garden pieces in turn, the planning table, the grimoire
  // tablet (its pedestal, once placed), the spirit planter (once placed); reaching each moves it on; the third closes act 6 (act 7)
  useSpineGuide(zone.kind === 'plot' ? 'ather' : zone.kind)
  // BETA M536 (walk 4 N1): the spine's quest line, up unless a talk / panel / cutscene / the builder / a fade is (the line waits out a talk)
  const questUp = !!spine && (!!spineQuest(spine) || (!spine.done && spine.act === 4 && spine.split === 'tour')) && !panel   // M551 N2: + the tour's First Steps line (tourQuest) && !fade && !building && !cutOn && !optionsOpen
  // BETA M399 FIX: in the Wilds, the spine's way back to Greg ('greg': act 6 after the tower, act 4 before the split) = Brightstead's gate
  useEffect(() => {
    if (!spine || zone.kind !== 'wilds' || !net) return
    const tick = () => setSpineAway('greg', 'wilds', wildsWayBack('greg', gatesNow()))
    tick(); const id = setInterval(tick, 1000)
    return () => { clearInterval(id); setSpineAway('greg', 'wilds', null) }
  }, [!!spine, zone.kind, net])   // eslint-disable-line react-hooks/exhaustive-deps
  const spineAct6 = !!spine && spine.act === 6 && spine.told && zone.kind === 'plot' && !visitNow
  useEffect(() => {
    if (!spineAct6) return
    const tick = () => {
      const w = currentWorks(), tb = tableAt(w), at = (id: string) => w.pieces.find(p => p.item === id)
      const tablet = at('grimoire_pedestal'), bed = at('spirit_planter')
      setSpineSpot('table', tb ? { zone: 'ather', x: tb.x, z: tb.z } : null)
      setSpineSpot('tablet', tablet ? { zone: 'ather', x: tablet.x, z: tablet.z } : null)
      setSpineSpot('planters', bed ? { zone: 'ather', x: bed.x, z: bed.z } : null)
      const s = getSpine(); if (!s || s.act !== 6 || !s.told) return
      const k = PIECES[s.piece], sp = k ? spineSpot(k) : null, p = poseRef.current
      if (k && sp && Math.hypot(p.x - sp.x, p.z - sp.z) <= PIECE_REACH) putSpine(spineAdvance(reachPiece(s, k), 6))
    }
    tick(); const id = setInterval(tick, 500)
    return () => { clearInterval(id); for (const k of PIECES) setSpineSpot(k, null) }
  }, [spineAct6])   // eslint-disable-line react-hooks/exhaustive-deps
  // BETA M402 s5 (?spine=1, act 5 asked): the marker on the tower's door, then its roof; reaching each moves the quest on (signed
  // 12-03k 5.2 lines on the HUD); the big one's fall on the roof (CombatLayer onRoofFell) closes act 5 -> act 6, marker on Greg
  const spineAct5 = !!spine && !spine.done && spine.act === 5 && spine.asked && zone.kind === 'wilds' && !!tower
  useEffect(() => {
    if (!spineAct5 || !tower) return
    setSpineSpot('champion', { zone: 'wilds', ...doorSpot(tower) }); setSpineSpot('tower-top', { zone: 'wilds', ...topSpot(tower) })
    const tick = () => {
      const s = getSpine(); if (!s || s.act !== 5) return
      const p = poseRef.current, d = doorSpot(tower)
      // the roof first (a keeper up there found the tower too); the door: near it, or already inside the footprint
      if (!s.climbed && onTowerRoof(tower, p.x, feetY.current, p.z)) { putSpine(reachRoof(s)); hudSay(QUEST_DEFEAT, 'caption'); return }
      const inside = p.x >= tower.x0 && p.x <= tower.x0 + tower.w && p.z >= tower.z0 && p.z <= tower.z0 + tower.d
      if (!s.found) { const n = reachDoor(s, inside ? 0 : Math.hypot(p.x - d.x, p.z - d.z)); if (n !== s) { putSpine(n); hudSay(QUEST_CLIMB, 'caption') } }
    }
    tick(); const id = setInterval(tick, 500)
    return () => { clearInterval(id); setSpineSpot('champion', null); setSpineSpot('tower-top', null) }
  }, [spineAct5, tower])   // eslint-disable-line react-hooks/exhaustive-deps
  const onRoofFell = useCallback(() => {
    const s = getSpine(); if (!s || s.act !== 5 || !s.asked || s.felled) return
    putSpine(fellBigOne(s)); hudSay(ZONE_CLEARED, 'info', 6); hudSay(GROUND_CLEAR, 'info', 6); hudSay(QUEST_BACK, 'caption')
  }, [])
  // BETA M402 s7 (?spine=1, act 7): the act opens friends + Lingston on the places list (once: 'Map updated. Lingston.' and the
  // quest line), the marker stands at Wend's counter in the Wilds (spine-atc.ts)
  const spineAct7 = inAtc(spine)
  useEffect(() => {
    if (!spineAct7) return
    setSpineSpot('atc', { zone: 'wilds', x: WEND_FRONT.x, z: WEND_FRONT.z })
    const t0 = loadTut(), t = openAtcMap(t0)
    if (t !== t0) { setTut(t); hudSayHeld(MAP_LINGSTON, 'info', 6); hudSayHeld(ATC_QUEST, 'caption') }   // M402 s8: said at mount: held until the page is interactive
    return () => setSpineSpot('atc', null)
  }, [spineAct7])   // eslint-disable-line react-hooks/exhaustive-deps
  /** M282 s3: a Mana Seed picked from Greg's bag: into the bag (a full bag refuses, the panel stays), the bag done, then
   *  greg.seeds.react. Closing the panel instead leaves the bag owed: his next E starts on greg.seeds.1. */
  const pickGregSeed = (sp: SeedSpot) => {
    const r = give(getInv(), sp.seed, 1)
    if (r.left) { hudSay(`Your bag is full. Make room for the ${SEED_NAME}.`, 'info'); return }
    setInv(r.inv); hudSay(`${SEED_NAME} · in your bag`, 'item')
    setTut(seedPicked(loadTut())); setTutC({ b: 'seeds', i: SEEDS_REACT }); setPanel({ kind: 'talk', step: 0 })
  }
  // M282 s2: on greg.grimoire.2 ("right down here") the hotbar arrow points at the grimoire's slot over the talk box
  useEffect(() => { pinArrow(talkStep >= 0 && tutC?.b === 'grimoire' && tutC.i === GRIMOIRE_AT ? 'grimoire' : null) }, [talkStep, tutC])
  useEffect(() => () => pinArrow(null), [])
  // M68 s3a: Otto, Tess, Bonn (glade-friend-talk.ts). Greet + gift once Greg has sent you; their bark otherwise.
  // M155: and the tour's Moglins. A friend names the tutorial node beside them only where one stands (Place mode, the owner's).
  // ── BETA M554 (Alex 12-11): GREG WALKS THE NEWBORN TO BONN (greg-walk.ts). The moment Greg's Beat 1 sends the keeper to Bonn
  // (greg.wilds heard, Bonn not yet), in THIS session (a reload mid-way walks alone, as before), once the screen is free, he gets
  // up and walks them there. The rig runs the rules on game time and calls back here to speak (lark 12-11j, signed) / end.
  const [gwalk, setGwalk] = useState<GregEscort | null>(null)
  const gwalkRef = useRef(gwalk); gwalkRef.current = gwalk
  const gwalkLog = useRef<{ said: { id: string; at: number }[]; armed: boolean; started: boolean; was: boolean | null }>({ said: [], armed: false, started: false, was: null })
  const gwalkSay = useCallback((id: WalkTrigger) => {
    const L = gwalkLog.current; L.said.push({ id, at: performance.now() })
    WALK_LINES[id].forEach((l, k) => { if (k === 0) hudSay(`${WALK_SPEAKER}: ${l}`, 'chat'); else setTimeout(() => hudSay(`${WALK_SPEAKER}: ${l}`, 'chat'), 1600 * k) })
  }, [])
  // lark 12-12e glade:walk-setoff (M510 walk 9 N2): his line the moment he moves off, once a walk (the rig calls it at his real set-off)
  const gwalkSetoff = useCallback(() => { gwalkLog.current.said.push({ id: 'walk-setoff', at: performance.now() }); hudSay(`${WALK_SPEAKER}: ${WALK_SETOFF}`, 'chat') }, [])
  useEffect(() => {
    const W = window as unknown as { __gwalk?: unknown }
    const tick = () => {
      const t = loadTut(), L = gwalkLog.current
      const sent = t.live && t.greg.wilds && !t.gifts.includes('pruner') && !t.heard.includes('bonn') && t.m70 === 'none'
      if (L.was === false && sent) L.armed = true   // sent to Bonn while we watched (not a reload that was already past it)
      L.was = sent
      if (!sent && gwalkRef.current) setGwalk(null)   // Bonn talked to (or the skip path): the walk is over
      // M554 s7 (walk 8 N1): no longer gated on the walkthrough's lock (W1-W5, the pack tour, came between his send and his walk and he
      // sat on, 480 game s in run 1, with nothing saying why): he starts at once and STANDS facing the keeper while a block is up
      // (GladeGreg `wait`: the rules do not run, no line prints over the lock), then sets off the moment it closes
      if (L.armed && !L.started && sent && zoneRef.current === 'glade' && !tutPanel.current && !cut.active()) {
        const g = gregLive.current, k = poseRef.current
        if (Math.hypot(g.x - k.x, g.z - k.z) < 40) {
          L.started = true
          setGwalk({ plan: walkPlan(gregWalkPlaces({ x: g.x, z: g.z }, gregWalkFreeRef.current)), onSay: gwalkSay, onSetoff: gwalkSetoff, onDone: w => { if (walkEndsAtDone(w)) setGwalk(null) } })   // smalls 12-12b: past the handoff he stays at her shoulder until she is heard (`!sent` above)
        }
      }
      // checks: read the walk; again() = a second walk from where Greg stands (the check's run-ahead leg, without a second newborn)
      W.__gwalk = { ...L, on: !!gwalkRef.current, route: gwalkRef.current?.plan.route ?? null, again: () => { L.started = false; L.armed = true; L.said = []; setGwalk(null) } }
    }
    tick(); const id = setInterval(tick, 400)
    return () => { clearInterval(id); delete W.__gwalk }
  }, [gwalkSay, gwalkSetoff])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (zone.kind !== 'glade') setGwalk(null) }, [zone.kind])
  const openFriend = (f: Talker) => {
    // M554: lark 12-11j, the handoff fires before Bonn's own welcome: E at Bonn with Greg still walking you = his handoff first
    if (f === 'bonn' && gwalkRef.current && !gwalkLog.current.said.some(x => x.id === 'walk-handoff') && Math.hypot(gregLive.current.x - poseRef.current.x, gregLive.current.z - poseRef.current.z) < 25) { gwalkSay('walk-handoff'); setGwalk(null) }
    if (f === 'bonn') gwalkLog.current.said.push({ id: 'bonn-welcome', at: performance.now() })
    openFriendNow(f)
  }
  const openFriendNow = (f: Talker) => { const t = loadTut(), at = gladeTalkerAt(f); setTutState(t); setPanel({ kind: 'friend', c: friendStart(t, f, !!at && nodeBeside(f, at, gladeOwnNodes)) }) }
  /** E at a Glade Moglin: their tour talk while it is due, else their own talk */
  const openGladeFolk = (id: string) => { const g = id.split(':').pop()!; if (isGuideId(g) && guideTalks(loadTut(), g)) openFriend(g); else setPanel({ kind: 'folk', s: GLADE }) }
  /** Hand a friend's gift once (the tutorial's gift guard). Tools: recording the gift lights the socket (rinsticks.ts › loadTools). */
  const friendGive = (t: Tut, g: TutGift): boolean => {
    if (t.gifts.includes(g)) return true
    if (g === 'seeds') {
      let inv = getInv()
      for (const st of tessPacket(Math.random())) { const r = give(inv, st.id, st.n); if (r.left) { hudSay('Your bag is full. Make room for the seeds.', 'info'); return false } inv = r.inv }
      setInv(inv); hudSay('Starter seeds · in your bag', 'item')
    }
    setTut(tutGift(t, g).t)
    if (g === 'spike' || g === 'pruner') { toolsRef.current = loadTools(); hudSay(`${g === 'spike' ? 'Worn Spike' : 'Worn Pruner'} · lit in your hand`, 'item') }
    return true
  }
  const friendC = panel?.kind === 'friend' ? panel.c : null
  const friendTalkNode = useMemo(() => !friendC || !tut ? null : friendNode(tut, friendC, {
    set: setTut,
    go: i => setPanel(i === null ? null : { kind: 'friend', c: { ...friendC, i } }),
    give: g => friendGive(tut, g),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [friendC, tut])
  // M70 s1: the first settlement's folk (first-settlement.ts). The tutorial is re-read at every E.
  const openSettler = (id: SettlerId) => { const t = loadTut(); setTutState(t); const c = id === 'angelica' ? angelicaStart(t, !!bottleToHand(haveOf(getInv()))) : settlerStart(t, id); if (c) setPanel({ kind: 'settler', c }) }
  const settlerC = panel?.kind === 'settler' ? panel.c : null
  const settlerGive = (): boolean => {
    let inv = getInv()
    for (const st of M70_GIFT) { const r = give(inv, st.id, st.n); if (r.left) { hudSay('Your bag is full. Make room for the bundle.', 'info'); return false } inv = r.inv }
    setInv(inv); hudSay('Health Salve ×3 · a bundle of bits and pieces · in your bag', 'item'); return true
  }
  // M70 s3: the bottle goes to Angelica and the alchemy set comes back, together or not at all
  const angelicaHand = (withSet: boolean): boolean => {
    const b = bottleToHand(haveOf(getInv())); if (!b) return false
    let inv = take(getInv(), b, 1); if (!inv) return false
    if (withSet) for (const id of ALC_SET_ITEMS) { const r = give(inv, id, 1); if (r.left) { hudSay(M70SIDE_TEXT.bagFull, 'info'); return false } inv = r.inv }
    setInv(inv); if (withSet) hudSay(`${ALC_SET_ITEMS.map(id => itemDef(id).name).join(' · ')} · in your bag`, 'item'); return true
  }
  const settlerTalkNode = useMemo(() => !settlerC || !tut ? null : settlerC.who === 'angelica' ? angelicaNode(tut, settlerC as AngelicaCursor, {
    set: t => { setTut(t); m70sideNow.angelica = angelicaTalks(t); m70sideNow.desk = deskOpen(t) },
    go: i => setPanel(i === null ? null : { kind: 'settler', c: { ...(settlerC as AngelicaCursor), i } }),
    hand: angelicaHand,
  }) : settlerNode(tut, settlerC as SettlerCursor, {
    set: setTut,
    go: i => setPanel(i === null ? null : { kind: 'settler', c: { ...(settlerC as SettlerCursor), i } }),
    target: () => pickTarget(nodesRef0.current)?.id ?? null,
    give: settlerGive,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [settlerC, tut])
  const settlerSpeaker = settlerC ? (settlerC.mode === 'bark' ? speakerOf(settlerC.script[0]) : settlerAt(settlerC.who)) : null
  const settlerHead = settlerSpeaker && zone.kind === 'wilds' && ww ? { x: settlerSpeaker.x, y: ww.heightAt(settlerSpeaker.x, settlerSpeaker.z) + MOGLIN_HEIGHT, z: settlerSpeaker.z } : null
  const hallGround = useCallback((x: number, z: number) => (ww ? ww.heightAt(x, z) : 0), [ww])   // M228 s1: stable, the hall lays its paving once
  const hallNode = useMemo<TalkNode>(() => ({ line: HALL_TALK.hello, options: [   // M228 s1: an attendant's answers (one node: TalkChoices keeps its pick)
    { label: HALL_TALK.offers, pick: () => setPanel({ kind: 'exchange', tab: 'offers' }) }, { label: HALL_TALK.search, pick: () => setPanel({ kind: 'exchange', tab: 'search' }) },
    { label: HALL_TALK.mine, pick: () => setPanel({ kind: 'exchange', tab: 'mine' }) }, { label: HALL_TALK.bye, pick: () => setPanel(null) }] }), [])
  const wend7Step = panel?.kind === 'wend7' ? panel.step : null
  const wend7Node = useMemo<TalkNode | null>(() => wend7Step === null ? null : wendT7Node(wend7Step, {   // BETA M402 s7: Wend's act-7 greeting
    go: k => setPanel(k === null ? null : { kind: 'wend7', step: k }),
    trade: () => { const s = getSpine(); if (s) putSpine(finishAtc(s)); setPanel({ kind: 'exchange', tab: 'offers' }) },
  }, spineKeeperName()), [wend7Step])
  // BETA M402 s7b (?spine=1): the keeper's FIRST sale at the Exchange (exchange-sale.ts) -> Wend says wend.t7.sale over his counter,
  // once (the spine keeps it heard). Without the flag getSpine() is null: nothing.
  const [wendSaid, setWendSaid] = useState<string | null>(null)
  useEffect(() => { let t: ReturnType<typeof setTimeout> | undefined
    const off = onSale(() => { const r = wendSale(getSpine()); if (!r) return; putSpine(r.spine); setWendSaid(r.line); clearTimeout(t); t = setTimeout(() => setWendSaid(null), 7000) })
    return () => { off(); clearTimeout(t) } }, [])
  const [ledger, setLedger] = useLedger()   // M114 s2: a Shop zone's panel buys with the keeper's purse (the continent's own hook)
  const gFennel = useGladeFennel(panel?.kind === 'gfennel' ? panel.c : null, c => setPanel(c ? { kind: 'gfennel', c } : null), () => setPanel({ kind: 'folk', s: GLADE }), gladeZoneGround)   // M68 s3b
  const spiritTalk = useSpiritTalk(panel?.kind === 'spirit' ? panel.c : null, useCallback((c: SpiritTalkState | null) => setPanel(c ? { kind: 'spirit', c } : null), []), hudSize === 'phone')   // M109 s1
  const idleTalk = useIdleTalk(panel?.kind === 'idlemog' ? panel.c : null, c => setPanel(c ? { kind: 'idlemog', c } : null))   // P1
  const friendAt = friendC ? gladeTalkerAt(friendC.f) : null
  const friendHead = friendAt && zone.kind === 'glade' ? { x: friendAt.x, y: gladeZoneGround(friendAt.x, friendAt.z) + (friendC && isGuideId(friendC.f) ? MOGLIN_HEIGHT : 1.75), z: friendAt.z } : null
  const talkFocus = useRef<{ x: number; y: number; z: number } | null>(null)
  // M251 s3a: cutscenes (shared/cutscene.ts). hold = the same freeze a panel gives (walker, camera, pad, hotbar); a camera step
  // borrows the talk focus and hands back whatever it held before
  const camWas = useRef<{ v: typeof talkFocus.current } | null>(null)
  const cut = useCutscene({
    hold: on => { cutHeld.current = on; frozen.current = freezeUi.current || on; setCutOn(on) },
    camera: p => { if (p) { camWas.current ??= { v: talkFocus.current }; talkFocus.current = p } else if (camWas.current) { talkFocus.current = camWas.current.v; camWas.current = null } },
  })
  const cutPanels = useMemo(() => ({
    [GREG_MAP_PANEL]: (pr: Readonly<Record<string, unknown>>) => (ww ? <GregWildsMap stage={pr.stage as GregMapStage} world={ww} tileOff={tileOff} full /> : null),
  }), [ww, tileOff])
  // M32 (Magii 944ad1d): Greg lights the starter glove with the birth's ruled word, only while its seat is empty
  function lightGlove() {
    const r = giveGloveWord(getLoadout(), birth); if (!r) return
    setLoadout(r.loadout); hudSay(`Gregory: ${GLOVE_GIVE}`, 'chat'); hudSay(`${r.name} · lit in your glove`, 'item')
  }
  const gl0 = gregLive.current   // M32: he may be standing anywhere on the Glade (tour); seated = his bench (M30)
  const gregHead = useMemo(() => zone.kind === 'plot'   // M32: on the plot he is only ever at the planning table (the tour's end)
    ? { x: TABLE_STOP.at.x, y: plotHeightAt(TABLE_STOP.at.x, TABLE_STOP.at.z) + 1.75, z: TABLE_STOP.at.z }
    : { x: gl0.x, y: (zone.kind === 'glade' ? gladeZoneGround(gl0.x, gl0.z) : 0) + (gl0.seated ? 1.55 : 1.75), z: gl0.z },   // M67 s1b-2: he lives in the Glade
    [zone.kind, ww, hereTile, gl0.x, gl0.z, gl0.seated, panel, tour])   // eslint-disable-line react-hooks/exhaustive-deps
  // BETA M32: a tour stop's talk (lines are @lark placeholders, greg-tour.ts). Skip at every stop; the last one ends it, and a
  // keeper still on the first errand goes straight into his send-off (the gems), where he stands.
  // The Glade stops, then the keeper's own planning TABLE (Magii: Greg visits the plot for it, then goes home). A skip at a Glade
  // stop jumps to the table (the tour's END: the glove word, then the gems for a keeper still on the first errand).
  const [stops, setStops] = useState(() => tourStops())   // re-read at each tour start (who of the five is home)
  const tableIdx = stops.findIndex(x => x.zone === 'plot')
  const [tableVisit, setTableVisit] = useState(false)     // Greg standing at the keeper's table (plot), until his talk ends
  const endTour = useCallback(() => {
    setTour(null); lightGlove()
    if (errandStage === 'greg') setPanel({ kind: 'talk', step: 0 })
  }, [errandStage, birth])   // eslint-disable-line react-hooks/exhaustive-deps
  const tourNode = useMemo<TalkNode | null>(() => {
    if (!tour?.talk) return null
    if (tour.i >= tableIdx) return { line: stops[tour.i].line, options: [{ label: TOUR_DONE, pick: endTour }] }
    return { line: stops[tour.i].line, options: [{ label: TOUR_NEXT, pick: () => setTour({ i: tour.i + 1, talk: false }) }, { label: TOUR_SKIP, pick: () => setTour({ i: tableIdx, talk: false }) }] }
  }, [tour, stops, tableIdx, endTour])
  const onTourArrive = useCallback((i: number) => setTour(t => t && t.i === i ? { i, talk: true } : t), [])
  // to the table: the fade home, set down facing Greg; on the plot his talk opens at once (he is already there)
  useEffect(() => {
    if (!tour || tour.i !== tableIdx) return
    if (zone.kind === 'glade' && !tour.talk) {   // M67 s1b-2: the tour's Glade stops are in the closed Glade now
      const k = TABLE_KEEPER, g = TABLE_STOP.at
      setTableVisit(true); arrive({ kind: 'plot' }, { x: k.x, z: k.z, yaw: Math.atan2(-(g.x - k.x), -(g.z - k.z)) })   // walker: forward = (-sin, -cos)
    } else if (zone.kind === 'plot' && !tour.talk) setTour({ i: tour.i, talk: true })
  }, [tour, tableIdx, zone.kind, arrive])
  // the tour lives in the Glade and at the table; anywhere else ends it. Greg leaves the table once his talk is over.
  useEffect(() => { if (tourRef.current && zone.kind === 'plot' && tourRef.current.i !== tableIdx) setTour(null) }, [zone.kind, tableIdx])
  useEffect(() => { if (!tour && panel?.kind !== 'talk' && panel?.kind !== 'greg') setTableVisit(false) }, [tour, panel])
  // BETA M13: E in a settlement talks to ONE Moglin (folk-talk.ts); the settlement's heart is its anchor (no Moglin models are drawn yet)
  const folkTalk = useFolkTalk(panel?.kind === 'folk' ? panel.s : null, useCallback((x: number, z: number) => zone.kind === 'glade' ? gladeZoneGround(x, z) : ww && ww.tileAtPoint(x, z) ? ww.heightAt(x, z) : 0, [ww, zone.kind, gladeZoneGround]), () => setPanel(null), panel?.kind === 'folk' && panel.s.id === infection.held, infection.talk)
  // BETA M22: Fennel at the Rinnshop while the first-rinstick quest is open (fennel.tsx, use-rinquest.ts › fennelTalk)
  const fennelAt = useMemo(() => (!visitNow && fennelHere(rinQuest) ? fennelSpot(works) : null), [rinQuest, works, visitNow])   // M61: your Fennel stays on YOUR plot
  const fennelRef = useRef(fennelAt); fennelRef.current = fennelAt
  const fennelHead = useMemo(() => (fennelAt ? { x: fennelAt.x, y: plotHeightAt(fennelAt.x, fennelAt.z) + FENNEL_HEAD, z: fennelAt.z } : null), [fennelAt])
  const fennelNode = panel?.kind === 'fennel' ? fennelTalk(rinQuest, panel.page, inv, { goto: page => setPanel({ kind: 'fennel', page }), close: () => setPanel(null) }) : null
  useEffect(() => { const m = tour && tourNode ? stops[tour.i]?.meets : undefined; if (m) markMet(m) }, [tour, tourNode, stops])   // BETA M33: Greg's introduction = met
  // M282 s3 (Alex 11-29): through the Spirits? branch's spirit talk (.1, .2) the camera turns to the young Dewbears in Greg's garden
  // (the biggest bunch of them out past the keeper's feet, read as the line opens; Greg's side a little, so his bubble stays near);
  // the closer (.6) turns it back to him
  const dewOn = zone.kind === 'glade' && tutC?.b === 'spirits' && tutC.i < 2
  const dewLook = useMemo(() => { if (!dewOn) return null
    const d = dewbearLook(youngNow.at, poseRef.current) ?? gardenCentre(gregSpot()), dy = gladeZoneGround(d.x, d.z)
    return Number.isFinite(dy) ? { x: d.x * 0.8 + gregHead.x * 0.2, y: (dy + 0.3) * 0.8 + gregHead.y * 0.2, z: d.z * 0.8 + gregHead.z * 0.2 } : null
  }, [dewOn, tutC?.i])   // eslint-disable-line react-hooks/exhaustive-deps
  // M282 s4: his box moves to the HUD for these two lines (the 3D bubble would sit half off-screen); he still faces the keeper
  const dewTalk = dewOn && !!talkNode
  useEffect(() => { if (!dewTalk) return; const tok = setTalkAt(gregHead.x, gregHead.z); return () => clearTalkAt(tok) }, [dewTalk, gregHead.x, gregHead.z])
  // while the camera is on them they let the keeper be and wander their garden; the aim follows their biggest bunch (1 s, eased)
  useEffect(() => {
    if (!dewOn) return
    youngNow.shy = true
    const id = setInterval(() => {
      const d = dewbearLook(youngNow.at, poseRef.current), f = talkFocus.current; if (!d || !f) return
      const dy = gladeZoneGround(d.x, d.z); if (!Number.isFinite(dy)) return
      const to = { x: d.x * 0.8 + gregHead.x * 0.2, y: (dy + 0.3) * 0.8 + gregHead.y * 0.2, z: d.z * 0.8 + gregHead.z * 0.2 }
      talkFocus.current = { x: f.x + (to.x - f.x) * 0.6, y: f.y + (to.y - f.y) * 0.6, z: f.z + (to.z - f.z) * 0.6 }
    }, 1000)
    return () => { clearInterval(id); youngNow.shy = false }
  }, [dewOn])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { talkFocus.current = talkNode ? dewLook ?? gregHead : tourNode && tour ? (() => { const L = stops[tour.i].look, ly = (stops[tour.i].zone === 'plot' ? plotHeightAt(L.x, L.z) : gladeZoneGround(L.x, L.z)) + 1.0
    // M32: between what he shows and his head (his side heavier: his bubble must stay on screen), so a phone frames both (aimed at the station alone, his bubble left the screen)
    return { x: L.x * 0.4 + gregHead.x * 0.6, y: ly * 0.4 + (gregHead.y + 0.6) * 0.6, z: L.z * 0.4 + gregHead.z * 0.6 } })() : fennelNode && fennelHead ? fennelHead : friendTalkNode && friendHead ? friendHead : settlerTalkNode && settlerHead ? settlerHead : gFennel.node && gFennel.head ? gFennel.head : idleTalk.node && idleTalk.head ? idleTalk.head : spiritTalk.node && spiritTalk.head ? spiritTalk.head : folkTalk.focus }, [spiritTalk.node, spiritTalk.head?.x, talkNode, gregHead, dewLook?.x, dewLook?.z, tourNode, tour, stops, ww, fennelNode, fennelHead, folkTalk.focus, friendTalkNode, friendHead?.x, friendHead?.z, settlerTalkNode, settlerHead?.x, gFennel.node, gFennel.head?.x, gFennel.head?.z, idleTalk.node, idleTalk.head?.x])   // eslint-disable-line react-hooks/exhaustive-deps
  // M282 s3: where the talk camera looks, for the prod check (the Dewbears' garden + Greg's head beside it)
  useEffect(() => { (window as unknown as { __talkLook?: unknown }).__talkLook = { at: talkFocus.current, dew: zone.kind === 'glade' ? dewbearLook(youngNow.at, poseRef.current) ?? gardenCentre(gregSpot()) : null, young: youngNow.at.map(b => ({ x: b.x, z: b.z })), keeper: { x: poseRef.current.x, z: poseRef.current.z }, greg: gregHead, branch: tutC?.b ?? null, i: tutC?.i ?? null } })
  // the journal: the nearest infected node is the keeper's open line on this side (re-aimed as you move; unchanged posts are free)
  useEffect(() => {
    const post = () => {
      const open = nodes
      if (!open.length) { postEntries('ather-nodes', []); return }
      const p = poseRef.current
      const n = open.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a))
      postEntries('ather-nodes', [{ id: 'ather-node', hand: 'keeper', title: atherNodesTitle(BIOME_NAME[n.biome].toLowerCase()),   // SIGNED 11-28a § 2
        note: atherNodesNote(BIOME_NAME[n.biome].toLowerCase(), nodes.length),
        where: { zone: 'wilds', x: n.x, z: n.z } }])
    }
    post(); const id = setInterval(post, 3000); return () => clearInterval(id)
  }, [nodes])
  // M146: First Steps in the journal, its marks and its pins (re-read every second and at every move of the tutorial's save)
  const fsWorld = useRef<() => FirstStepsWorld>(() => { throw new Error('first steps') })
  fsWorld.current = () => {
    const t = loadTut(), at = (s: Stop) => (s === 'fennel' ? gladeFolkDrawn.find(f => f.id === FENNEL_FOLK_ID) ?? gladeSpots([FENNEL_FOLK_ID])[0] : gladeTalkerAt(s)) ?? gregInGlade()
    return { greg: gregInGlade(), gate: GLADE_GATE, stone: GREG_WAYMARK, stops: { bonn: at('bonn'), hazel: at('hazel'), otto: at('otto'), sax: at('sax'), tess: at('tess'), yarrow: at('yarrow'), mallow: at('mallow'), fennel: at('fennel') },
      bigone: t.m70node ? allNodes.find(n => n.id === t.m70node) ?? null : null, ottoStone: gladeOwnNodes.crystals.find(c => c.id === OTTO_STONE_ID) ?? null }   // M504
  }
  // BETA M551 (walk 6 N2): on act 4's tour the spine has no quest line of its own (the tour leads), so after Greg's Bonn handoff the
  // pill sat empty; it now shows First Steps' current step (the SIGNED quest.b1.step.* line, e.g. 'Talk to Bonn.'), pointed at its stop
  const tourZone = useRef(zone.kind); tourZone.current = zone.kind
  const tourQuest = useCallback(() => {
    const s = getSpine(), z = tourZone.current
    if (!s || s.done || s.act !== 4 || s.split !== 'tour' || z === 'plot') return null
    const e = firstStepsEntries(loadTut(), fsWorld.current()).find(x => x.id === FIRST_STEPS_ID)
    if (!e?.note) return null
    const at = [e.where, ...(e.also ?? [])].find(w => !!w && w.zone === z) ?? null
    // M554 s7 (walk 8 N2): while Greg walks the keeper to Bonn the arrow points at HIM (the distance stays hers): the marker and Greg agree
    const g = gwalkRef.current && z === 'glade' ? gregLive.current : null
    // lark 12-12e quest.walk.follow (M510 walk 9 N2): while his walk is on (glade:walk-start, 'Lead on.') through the stops 'Follow
    // Greg.'; back to the First Steps step ('Talk to Bonn.') at glade:walk-handoff (or when the walk ends: a let-go walks alone)
    return { text: walkQuest(e.note, !!g, gwalkLog.current.said), at: at ? { x: at.x, z: at.z } : null, lead: g ? { x: g.x, z: g.z } : null }
  }, [])
  useEffect(() => {
    const post = () => postEntries('first-steps', firstStepsUnderSpine(getSpine()) ? firstStepsEntries(loadTut(), fsWorld.current()) : [])   // off = [] (M72: the tool quests stay until tried; M402 s8: none beside the spine)
    post(); const id = setInterval(post, 1000); return () => clearInterval(id)
  }, [allNodes, fsOn])
  // ── M251 s2: THE TUTORIAL DIRECTOR. Twice a second: the current beat (tutorial-script.ts, read off the save + where you stand), and
  // its ONE guide into shared/tut-guide.ts, which every guide reads. Also: the big one's 100 grey matter, the grimoire arrow's 8 s,
  // and beat 24's walk into the garden. Nothing here says a word.
  const mapSeen = useRef(false), cutWas = useRef(false), beat3At = useRef<number | null>(null)
  useEffect(() => { if (cutWas.current && !cutOn) mapSeen.current = true; cutWas.current = cutOn }, [cutOn])
  const tutPanel = useRef(panel); tutPanel.current = panel
  useEffect(() => {
    const spotOf = (tt: TutTarget | undefined, w: FirstStepsWorld) => {
      if (!tt) return null
      const g = (p: { x: number; z: number } | null) => (p ? { zone: 'glade' as const, x: p.x, z: p.z } : null), o = (p: { x: number; z: number } | null) => (p ? { zone: 'wilds' as const, x: p.x, z: p.z } : null)
      switch (tt.at) {
        case 'greg': return g(w.greg)
        case 'gate': case 'garden': return g(w.gate)
        case 'stop': return g(w.stops[tt.stop])
        case 'stone': return o(w.stone)
        case 'ottostone': return g(w.ottoStone ?? w.stops.otto)   // M504: Otto's try step
        case 'settlement': return o(settlerAt('chamomile'))
        case 'bigone': return o(w.bigone)
        default: return null
      }
    }
    const tick = () => {
      const t = loadTut(), zk = zoneRef.current
      const c: TutCtx = { zone: zk === 'glade' || zk === 'wilds' || zk === 'plot' ? zk : 'other', cutscene: !!cut.active(), mapSeen: mapSeen.current, arrowDone: getArrows().done.includes('grimoire') }
      if (t.garden === 'owed' && t.folded && zk === 'plot') { saveTut({ ...t, garden: 'done' }); return }   // beat 24: home
      const b = currentBeat(t, c)
      setBigOneNode(b && t.m70 !== 'down' && t.m70 !== 'thanked' ? (t.m70node ?? pickTarget(nodesRef0.current)?.id ?? null) : null)
      // BETA M402 s4: while the spine's marker has a spot here (spine-store useSpineGuide, beat 'spine:*') it owns the pointer
      if (tutGuide().beat?.startsWith('spine:')) return
      // BETA M402 s8d: and where the spine leads but has no spot on this page (act 5 after the ask: the tower), the old beats yield
      // too ('gate-ask' put its '!' back over Greg): no marker in the Glade, the map's Brightstead stop + the quest line lead
      if (spineFlagOn() && spineLeadsGuide(getSpine())) { if (tutGuide().on) setTutGuide(TUT_OFF); return }
      if (!b) { setTutGuide(TUT_OFF); return }
      // beat 3: the arrow at the grimoire's slot, 8 s of free play at most (Part B), then it retires for good
      if (b.id === 'grimoire' && !tutPanel.current && !c.cutscene) { beat3At.current ??= Date.now(); if (Date.now() - beat3At.current > 8000) retireArrow('grimoire') } else beat3At.current = null
      const gh = guideHere(b, c, !!tutPanel.current || c.cutscene)   // a talk / panel / cutscene has the screen: no pointer behind it; a talk left half-way points back
      setTutGuide({ on: true, beat: b.id, n: b.n, hold: b.camera !== 'play', kind: gh.kind, spot: gh.kind === 'bang' || gh.kind === 'trail' ? spotOf(gh.target, fsWorld.current()) : null })
    }
    tick(); const id = setInterval(tick, 500); addEventListener(TUT_EVENT, tick)
    return () => { clearInterval(id); removeEventListener(TUT_EVENT, tick); setTutGuide(TUT_OFF); setBigOneNode(null) }
  }, [allNodes])   // eslint-disable-line react-hooks/exhaustive-deps
  // ── M351 s2: WHICH WALKTHROUGH BLOCK IS OWED (walkthrough.ts walkOwed, pure + tested). Twice a second, off the director's beat
  // and the world: a skill that rose this session (W7, the row W8 lights), the big one in reach with nothing in hand (W11), a gun
  // out on an empty clip (W12). The layer starts the block once the screen is free.
  const [walkBlock, setWalkBlock] = useState<WalkBlockId | null>(null), [risenSkill, setRisenSkill] = useState<string | null>(null)
  const walkBlockRef = useRef(walkBlock); walkBlockRef.current = walkBlock
  const [fightCalm, setFightCalm] = useState(true)   // M351 s3: no lock in a fight (walkthrough.ts walkCalm)
  const hurtSeen = useRef<number | null>(null)   // M351 s3: the last hurt the walkthrough has seen (W11 = the first damage, F = a later one)
  const skillBase = useRef<Record<string, number> | null>(null)
  useEffect(() => {
    const tick = () => {
      const k = openSkills() as unknown as Record<string, { level: number; xp: number }>, score = (id: string) => k[id].level * 1e9 + k[id].xp
      if (!skillBase.current) skillBase.current = Object.fromEntries(Object.keys(k).map(id => [id, score(id)]))
      const rose = Object.keys(k).find(id => score(id) > (skillBase.current![id] ?? 0)) ?? null
      if (rose) setRisenSkill(r => r ?? rose)
      const t = loadTut(), g = tutGuide(), zk = zoneRef.current, p = poseRef.current, c = chudRef.current
      const hurt = !!c && hurtSeen.current !== null && c.hurtAt > hurtSeen.current; if (c) hurtSeen.current = c.hurtAt
      setWalkBlock(prev => walkNext(t, prev, {
        beat: g.on ? g.beat : null, zone: zk === 'glade' || zk === 'wilds' || zk === 'plot' ? zk : 'other', risen: !!rose,
        hurt, handsFree: stanceRef.current.kind === 'stowed',
        dry: stanceRef.current.kind === 'weapon' && !!c && !c.reloading && c.ammo === 0,
      }))
      setFightCalm(walkCalm(zk === 'wilds' && c ? { hurtAt: c.hurtAt, hitAt: c.hitAt, engaged: c.engaged ?? 0, champ: !!c.champ } : null, performance.now() / 1000))
    }
    tick(); const id = setInterval(tick, 500); addEventListener(TUT_EVENT, tick)
    return () => { clearInterval(id); removeEventListener(TUT_EVENT, tick) }
  }, [allNodes])   // eslint-disable-line react-hooks/exhaustive-deps
  const walkStep = useWalkStep()
  const walkPause = useRef(false); walkPause.current = !!walkBlock && !!WALK_BLOCKS[walkBlock].pausesFight && walkStep !== null   // M351 s3: W11 pauses the fight
  const anyTalk = !!(talkNode ?? friendTalkNode ?? settlerTalkNode ?? tourNode)   // a talk up = the block waits for it to close
  // ?tut=debug (owner or dev only): the beat now, jump to a beat (the save as it stands when that beat begins), reset
  const isOwner = useIsOwner()
  const tune = tuneAsk && tuneAllowed('?tune=1', isOwner)   // ?tune=1 is the OWNER's (shared/tune-gate.ts): ] / [ change the keeper's world
  // BETA M493 s2: ?crucible=1 once the owner answer is in: site the City over Greg's waymark (CLEAR above the loaded land) and set the
  // keeper down on the asked pad. Once per page. No flag (or not the owner) = nothing here runs.
  const crucibleDone = useRef(false)
  useEffect(() => {
    if (crucibleDone.current || !ww || !crucibleAllowed(location.search, isOwner) || !ww.byName.has(GREG_WAYMARK.tile)) return
    crucibleDone.current = true
    const o = ww.offsetOf(GREG_WAYMARK.tile), gx = o.x + GREG_WAYMARK.x, gz = o.z + GREG_WAYMARK.z
    const site = { x: gx, z: gz, y: crucibleLift({ x: gx, z: gz }, ww.heightAt, ww.heightAt(gx, gz)) }
    setCrucibleSite(site)
    const pad = buildCrucible(CRUCIBLE_SEED, site, { dress: false }).pads[crucibleSpawnPad(location.search)]
    const tile = ww.at(tileOf(pad.x, pad.z).tx, tileOf(pad.x, pad.z).ty)?.name ?? GREG_WAYMARK.tile
    setHereTile(tile); arrive({ kind: 'wilds', tile }, { x: pad.x, z: pad.z, yaw: pad.yaw }, true)   // queued behind a veil already up
  }, [ww, isOwner, arrive])
  const [tutDebug, setTutDebug] = useState(false)
  useEffect(() => { setTutDebug(new URLSearchParams(location.search).get('tut') === 'debug') }, [])
  const tutJump = (id: string) => {
    const s = seedTutAt(id); if (!s) return
    const n = SCRIPT.find(b => b.id === id)!.n
    if (n > 23.2) retireArrow('grimoire')   // M282 s2: the arrow's beat moved after the fold
    mapSeen.current = n > 5
    saveTut(n >= 20 && s.m70 === 'open' ? { ...s, m70node: pickTarget(nodesRef0.current)?.id ?? null } : s)
    setPanel(null)
  }
  useEffect(() => { if (tutDebug && (isOwner || process.env.NODE_ENV !== 'production')) (window as unknown as { __tutJump?: unknown }).__tutJump = tutJump })   // the check's handle on the strip's own jump
  // M70 s1: Lamps Out in the journal (signed quest-log lines; re-read every 3 s, the tutorial save moves in talks and fights)
  useEffect(() => {
    const post = () => {
      const t = loadTut(), q = m70Quest(t)
      if (!q) { postEntries('m70', []); return }
      const n = t.m70 === 'open' && t.m70node ? allNodes.find(x => x.id === t.m70node) : undefined
      const where = t.m70 === 'open' ? (n ? { zone: 'wilds' as const, x: n.x, z: n.z } : null)
        : t.m70 === 'down' ? { zone: 'wilds' as const, x: SETTLEMENT.x, z: SETTLEMENT.z }
        : { zone: 'glade' as const, x: gregInGlade().x, z: gregInGlade().z }
      postEntries('m70', [{ id: 'm70', hand: 'keeper', title: gladeLine(q.title), note: gladeLine(q.step), where }])
    }
    post(); const id = setInterval(post, 3000); return () => clearInterval(id)
  }, [allNodes])
  // M70 s3: A Proper Batch in the journal (signed title + done line; the step text is a placeholder for @lark)
  useEffect(() => {
    const post = () => {
      const t = loadTut(), have = haveOf(getInv()), q = sideQuest(t, have, sideItemName)
      m70sideNow.angelica = angelicaTalks(t); m70sideNow.desk = deskOpen(t)
      ;(window as unknown as { __m70side?: unknown }).__m70side = () => ({ side: loadTut().m70side, step: sideQuest(loadTut(), haveOf(getInv()), sideItemName)?.step ?? null, desk: ANGELICA_DESK })   // read-only probe (m70-alchemist-check)
      if (!q) { postEntries('m70side', []); return }
      const where = q.step === 'done' ? null : { zone: 'wilds' as const, x: q.step === 'brew' ? ANGELICA_DESK.x : settlerAt('angelica').x, z: q.step === 'brew' ? ANGELICA_DESK.z : settlerAt('angelica').z }
      postEntries('m70side', [{ id: 'm70side', hand: 'keeper', title: q.title, note: q.note, where }])
    }
    post(); const id = setInterval(post, 3000); return () => clearInterval(id)
  }, [])
  // entering somewhere says so on the message line: the zone, and crossing a node border
  const zoneName0 = zone.kind === 'plot' ? 'Your plot' : zone.kind === 'glade' ? GLADE_ZONE_NAME : 'The Wilds'
  // BETA M546 (walk-5 N3): not under the birth gate / ritual / the newborn's hop: a newborn's plot said 'Your plot' then 'Moonwell
  // Glade' (the M71 backstop) behind the rune screen, places they never stand in (the hop takes them to the Station course)
  const zoneQuiet = birthUp || ritualUp || hopping
  useEffect(() => { if (zoneQuiet || hopRef.current) return; hudSay(zoneName0, 'zone') }, [zoneName0, zoneQuiet])
  const hotbar = useMemo(() => hotbarEntries(inv, { repeater: chud?.ammo ?? 12 }), [inv, chud?.ammo])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (escForOptions(e)) return   // BETA M446 s6: the Options menu's Esc (closes the menu only; the talk under it stays)
      if (e.code === 'Escape' && panel) { setPanel(null); return }
      if (e.code === 'Escape' && tourRef.current) { setTour(null); return }   // M32: Esc skips Greg's tour, walking or talking
      if (isOptionsOpen() && (e.code === 'Tab' || e.code === 'KeyM' || e.code === 'KeyC' || PACK_KEYS[e.code])) return   // M446: the Options menu open = no panel key (map / pack / friends) opens anything under it
      if (e.code === 'Tab' && panel?.kind === 'map') { e.preventDefault(); if (mapToggleOpen(loadTut(), isOwner)) setPanel({ ...panel, view: panel.view === 'ather' ? 'athernyx' : 'ather' }); return }
      if (e.code === 'KeyM') { setPanel(p => p ? null : { kind: 'map', view: 'ather', travel: false }); return }
      // third person is a TEST VIEW, not part of the game (Alex 11-18: "the game is meant to be played in 1st person"): only
      // under ?tune=1, to check the doll other keepers will see. Driving / emote pull-backs are their own thing, later.
      if (e.code === 'KeyV' && tune) { thirdRef.current = !thirdRef.current; hudSay(thirdRef.current ? 'Test view: third person · V back' : 'First person', 'info'); return }
      if (e.code === 'KeyK' && isOwner) { cycleLook(); return }   // the ground-look A/B (ground-look.tsx); M563 s2: owner only
      if (e.code === 'KeyC' && zone.kind === 'plot') { setPanel(p => p?.kind === 'cluster' ? null : p ? p : { kind: 'cluster' }); return }
      if (e.code === 'BracketRight' && tune) { skipDays(e.shiftKey ? 5 : 1); return }
      if (e.code === 'BracketLeft' && tune && spreadRef.current) {   // tuning: wipe the map clean to watch it grow back
        const zs = zonesRef.current, zm = zmodelRef.current; if (zs && zm) putZones(absorb(zs, zm, zm.wilds.map(n => n.id), clock()))   // M445 s2: the creep's grey only (districts stay as they are)
        hudSay(`Tune · every node cleared (${allNodes.length}). ] to let days pass.`, 'info', 5); return
      }
      const packTab = PACK_KEYS[e.code]   // I bag · J journal · P character: same key again closes; another switches tab
      if (packTab) { setPanel(p => p?.kind === 'pack' ? (p.tab === packTab ? null : { kind: 'pack', tab: packTab }) : p ? p : { kind: 'pack', tab: packTab }); return }
      if (panel || isOptionsOpen()) return   // M446: the Options menu open = no world E (a tent / door / talk never opens under it)
      const n = near.current
      if ((fade || fading.current) && e.code === 'KeyE' && !e.repeat && zone.kind === 'glade' && n?.kind === 'gate') { gateQueued.current = true; return }   // M172
      if (fade) return
      // M176: a gun out and a reload to make = E reloads, before any interact (full clip / running / no mana = E interacts as always).
      // A HELD E stays the reload's: its repeats must not talk or open. A phone has its own reload button, so its USE never reloads.
      if (e.code === 'KeyE') {
        if (e.repeat && eReloaded.current) return
        eReloaded.current = !isTouchOnly() && !frozen.current && stanceRef.current.kind === 'weapon' && !!heldRef.current && !!liveSolids.combat && canReload(liveSolids.combat)
        if (eReloaded.current) { setReloadTick(n => n + 1); return }
      }
      // M45: E uses what is in hand first (a placing from the hand is caught earlier, by workshop's usePlacingKeys)
      if (e.code === 'KeyE' && !e.repeat) {
        const u = zone.kind === 'glade' ? null : heldUse(heldRef.current, zone.kind === 'plot' ? 'plot' : 'wilds')
        if (u === 'eat') { eatHeld(); return }
        if (u === 'drink') { drinkHeld(); return }
        if (u === 'plant') { plantHere(); return }
      }
      if (e.code === 'KeyE' && !n && (aimRef.current.tree || cAimRef.current.crystal) && stanceRef.current.kind === 'stowed') { workAimed(); return }
      if (e.code === 'KeyE' && !n && zone.kind === 'wilds' && carnivalOnRef.current && carnivalTentAt(pos.current.x, pos.current.z)) {   // M384 carnival s1: the centre's tents open the contests
        const c = carnivalTentAt(pos.current.x, pos.current.z)!
        if (c === 'smash') { setPanel({ kind: 'smash' }); return }
        if (c === 'dash') { setPanel({ kind: 'dash' }); return }
        const br = fairWkRef.current?.clash ?? { tent: 0, level: 'easy' as const }
        setPanel({ kind: 'clash', tier: br.level, tent: br.tent }); return   // s1: the first bracket; s2: THIS WEEK'S bracket (fair-events.ts)
      }
      if (e.code === 'KeyE' && !n && zone.kind === 'wilds' && carnivalOnRef.current && fairWkRef.current && carnivalEventAt(pos.current.x, pos.current.z)) {   // M384 s2: an event plot's board
        const plot = carnivalEventAt(pos.current.x, pos.current.z) as EventPlot, wk = fairWkRef.current, live = wk.live.find(l => l.plot === plot), nx = live ? null : nextOnPlot(plot, wk.week)
        hudSay(live ? FAIR_WEEK_UI.liveBoard(variantOf(live.variant).label) : FAIR_WEEK_UI.comingBoard(nx ? variantOf(nx.variant).label : null), 'info', 6); return
      }
      if (e.code === 'KeyE' && !n && zone.kind === 'wilds' && lostAtHub(lostSitesRef.current, pos.current.x, pos.current.z)) { wakeLost(lostAtHub(lostSitesRef.current, pos.current.x, pos.current.z)!); return }   // M384 s1
      if (e.code === 'KeyE' && !n && zone.kind === 'wilds' && attendantAt(pos.current.x, pos.current.z) >= 0) { const i = attendantAt(pos.current.x, pos.current.z), w7 = wendT7Start(getSpine(), i); setPanel(w7 !== null ? { kind: 'wend7', step: w7 } : { kind: 'hall', i }); return }   // M228 s1; BETA M402 s7: Wend's act-7 greeting first (spine only)
      if (e.code === 'KeyE' && n) {
        if (n.kind === 'greg') openGreg()
        else if (n.kind === 'friend') openFriend(n.f)
        else if (n.kind === 'fennel') setPanel({ kind: 'fennel', page: 0 })
        else if (n.kind === 'gfennel') gFennel.open()   // M68 s3b
        else if (n.kind === 'gpad') setPanel({ kind: 'gpad', pad: n.pad })   // M404 s1
        else if (n.kind === 'settler') openSettler(n.id)   // M70 s1
        else if (n.kind === 'adesk') setPanel({ kind: 'adesk' })   // M70 s3
        else if (n.kind === 'chordstone') setPanel({ kind: 'chordstone' })   // M188 s2
        else if (n.kind === 'idlemog') setPanel({ kind: 'idlemog', c: { id: n.id, screen: 'hello' } })   // P1: the go-home talk
        else if (n.kind === 'spirit' && handFeedOf(heldRef.current, n)) { const sp = spiritLive.get(n.id)?.sp; if (sp) feedSpirit(n.id, sp, heldRef.current!) }   // M240: fed by hand
        else if (n.kind === 'spirit') setPanel({ kind: 'spirit', c: { id: n.id, screen: 'talk' } })   // M109 s1
        else if (n.kind === 'anemonyx') meetToday(clock())   // M76 s2
        else if (n.kind === 'forage') pickForage(n.s)   // M241: wild Moonberry / Firewort into the bag
        else if (n.kind === 'work' && n.near.kind === 'piece' && currentWorks().pieces.some(x => x.id === (n.near as { id: string }).id && x.item === 'lift') && callNearest()) return   // M61 s3: a guest calls a mate's lift too (a local ride, never saved)
        else if (n.kind === 'work' && n.near.kind === 'piece' && isVisiting() && (() => { const pc = currentWorks().pieces.find(x => x.id === (n.near as { id: string }).id), st = pc && FURNITURE[pc.item]?.alc; if (st) setPanel({ kind: 'brew', station: st }); return !!st })()) return   // M57 s3b: a guest takes brewing steps at a mate's alchemy set
        else if (n.kind === 'work' && guestRefuses(m => hudSay(m, 'info', 4))) return   // M61: a guest opens no station, store or piece
        else if (n.kind === 'work' && n.near.kind === 'piece' && !isVisiting() && openShut(n.near.id, poseRef.current)) return   // M169 s2: E opens / shuts a door or shutters (the keeper's own plot)
        else if (n.kind === 'work') { if (n.near.kind !== 'raising') setPanel({ kind: 'work', near: n.near }) }
        else if (n.kind === 'folk') { if (n.id) openGladeFolk(n.id); else setPanel({ kind: 'folk', s: n.s }) }
        else if (n.kind === 'zone') {   // M114 s2: a tagged zone's E point
          const u = n.u, line = zoneSay(u); if (line) hudSay(line, 'info', 4)
          if (u.kind === 'shop') setPanel({ kind: 'shop', id: u.id })
          else if (u.kind === 'home' && zone.kind === 'wilds') {   // M84 s3b: a Wilds resident = a settlement's Moglin: that settlement's talk
            const net = standingRef.current, st = net && u.ref ? net.settlements.find(s => folkOf(s, net.season).some(f => f.id === u.ref)) : undefined
            if (st) setPanel({ kind: 'folk', s: st })
          }
          else if (u.kind === 'home') {
            const t = homeTalk(u.ref, { greg: !tourRef.current, friends: gladeFriendsAt().map(k => k.id), fennel: FENNEL_FOLK_ID, folk: gladeFolkDrawn.map(f => f.id) })
            if (t?.kind === 'greg') openGreg(); else if (t?.kind === 'friend') openFriend(t.f as GardenFriend); else if (t?.kind === 'fennel') gFennel.open(); else if (t?.kind === 'folk') openGladeFolk(u.ref!)
          }
        }
        else if (n.kind === 'gate' && zone.kind === 'glade' && tutGuide().on) leaveGlade()   // M251 s2 (Alex 11-28): in the tutorial the gate goes STRAIGHT to the Wilds
        else if (n.kind === 'gate' && zone.kind === 'wilds' && n.id && gateUse({ id: n.id, open: true }, spineNow()) === 'glade') arriveGlade()   // BETA M399 FIX: Brightstead's gate = the other end of Greg's portal: while the spine leads back to Greg, straight to the Glade
        else setPanel({ kind: 'map', view: 'ather', travel: true })   // Alex 11-20: the map opens on the side you stand on (the Ather here); an errand keeper's Rune Hold goal waits one Tab away
        return
      }
      if (!e.repeat && e.code === CAST_KEY.tactical) castSlot('tactical')
      if (!e.repeat && e.code === CAST_KEY.signature) castSlot('signature')

      if (e.code === 'KeyL' && n?.kind === 'waymark' && n.own) liftWaymark(n.w.id)
      if (e.code === 'KeyH' && zone.kind === 'wilds') goHome()
      else if (e.code === 'KeyH' && currentVisit()) endVisit()   // M61: H on a mate's plot = home
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [panel, fade, zone, waymarks, ww, goHome, tune, skipDays, allNodes, plantHere, liftWaymark, castSlot, errandToHold, eatHeld, drinkHeld, isOwner])

  const zoneName = zone.kind === 'plot' ? 'Your plot' : zone.kind === 'glade' ? GLADE_ZONE_NAME : 'The Wilds'
  // Phone taps: only what applies here and now, each the key this page already handles.
  const meleeReady = useMeleeReady()
  const rodOut = zone.kind === 'wilds' && !!ww && held === BAIT && !!toolsRef.current.rinning; rodOutRef.current = rodOut   // M82 s2: exactly when RinningFX is out
  const touchActions: TouchAction[] = [
    ...(useLabel(heldUseNow) ? [{ code: 'KeyE', key: 'E', label: useLabel(heldUseNow)!, near: true }]   // M45: the Use button for what is in hand
      : prompt ? [{ code: 'KeyE', key: 'E', label: prompt.startsWith('E · Gregory') ? 'Gregory' : 'use', near: true }] : []),
    ...(prompt?.includes('L lift') ? [{ code: 'KeyL', key: 'L', label: 'lift', near: true }] : []),
    { code: 'KeyM', key: 'M', label: 'map' },
    { code: 'KeyO', key: 'O', label: 'options' },
    ...(zone.kind === 'plot' ? [{ code: 'KeyC', key: 'C', label: 'friends' }] : []),
    { code: 'KeyI', key: 'I', label: 'pack' },
    // a phone button sends down + up at once, so it cannot HOLD R: stowing gets its own button while something is in hand
    ...(stance.kind !== 'stowed' ? [{ code: 'Stow', key: 'R', label: 'stow' }] : []),
    ...(zone.kind === 'plot' && stance.kind === 'stowed' && meleeReady ? [{ code: 'Melee', key: '✊', label: 'hit', near: true }] : []),   // M42: three hits pop it into the bag
    ...(zone.kind === 'wilds' ? [
      ...(stance.kind === 'weapon' ? [{ code: 'Reload', key: 'E', label: 'reload', near: true }] : []),   // M176: reload and swap are two buttons
      ...(stance.kind !== 'weapon' || weapons(inv).length > 1 ? [{ code: 'KeyR', key: 'R', label: stance.kind === 'weapon' ? 'swap' : 'draw', near: true }] : []),
      { code: 'KeyH', key: 'H', label: 'home' },
    ] : stance.kind === 'weapon' && chud?.reloadable ? [{ code: 'Reload', key: 'E', label: 'reload', near: true }] : []),
  ]
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#bcd6e6' }}>
      {tutDebug && (isOwner || process.env.NODE_ENV !== 'production') && (
        <div data-tut-debug style={{ position: 'fixed', top: 4, left: '50%', transform: 'translateX(-50%)', zIndex: 90, background: 'rgba(20,14,8,.85)', color: '#f3e3c3', font: '12px monospace', padding: '4px 8px', borderRadius: 6, display: 'flex', gap: 6, alignItems: 'center', maxWidth: 'calc(100vw - 32px)', flexWrap: 'wrap' }}>
          <span data-tut-beat={tg.beat ?? ''}>{tg.on ? `beat ${tg.n} ${tg.beat} · ${tg.kind}` : 'tutorial off'}</span>
          <select data-tut-jump aria-label="jump to beat" value="" onChange={e => { if (e.target.value) tutJump(e.target.value) }}>
            <option value="">jump to beat</option>
            {SCRIPT.map(b => <option key={b.id} value={b.id}>{b.n} {b.id}</option>)}
          </select>
          <button type="button" data-tut-reset onClick={() => { saveTut(freshTut()); mapSeen.current = false; setPanel(null) }}>reset tutorial</button>
        </div>
      )}
      <Canvas
        camera={{ fov: 75, near: 0.05, far: 900, position: [HOME_LANDING.x, 3, HOME_LANDING.z] }}
        onClick={(e) => { if (!panel && !isTouch && !isBuilding()) { markClickPlayed(); lockPointer(e.target as HTMLCanvasElement) } }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        shadows={sunShadows ? 'percentage' : false}   // BETA M286 s4: the ONE sun shadow (shared/sun-shadow-view.ts); r3f owns shadowMap.enabled
        // M44 (profile dcff05b4): three's checkShaderErrors reads getProgramInfoLog/getShaderInfoLog after EVERY link, a SYNC
        // GPU wait (up to 1.3 s in one arrival frame). Dev keeps the check so a broken shader still shouts.
        onCreated={({ gl, scene, camera }) => { rendererRef.current = { gl, scene, camera }; canvasEl.current = gl.domElement; gl.debug.checkShaderErrors = process.env.NODE_ENV !== 'production' }}
      >
        <GlLossGuard />
        <ProgramKeeper />
        <PerfGaugeProbe />
        <InteriorPause />
        {zone.kind === 'wilds' && <WarmProxies key={epoch} />}   {/* M44: late-mounting shader variants, compiled behind the arrival veil */}
        {wildsDraw && <ZonePartsView parts={wildsParts} />}   {/* M84 s3b */}
        {wildsDraw && wildsDecor.length > 0 && <SceneryView items={wildsDecor} drawR={drawR} />}   {/* M293: past the fog not drawn */}
        {wildsDraw && ww && <ForageView spots={wildsForage} ground={ww.heightAt} focus={pos} />}   {/* M241 */}
        {zone.kind === 'glade' && gladeForage.length > 0 && <ForageView spots={gladeForage} ground={gladeZoneGround} focus={pos} />}   {/* M241 */}
        {wildsDraw && wildsOwnNodes.trees.length > 0 && <GladeNodesView nodes={wildsOwnNodes} focus={poseRef} />}   {/* M85 s1 */}
        <OpenHands ref={handsApi} held={rodOut ? <HeldRod /> : <HeldItem id={stance.kind === 'item' ? held : null} />} />
        <FpGun ref={gunApi} />
        <ThirdPersonBody drive={dollDrive} camRef={camRef} />
        {zone.kind === 'plot' && <BuildPointer />}
        {!atherSkyOn(hz) && <CrucibleAir {...CRUCIBLE_AIR} />}   {/* M493 s9: the Crucible's own air, not the Ather sky */}
        {atherSkyOn(hz) && <VoxelDayNight gloomAt={zone.kind === 'wilds' && ww ? (x, z) => ww.canopyAt(x, z) * 0.7 : undefined} shadowFocus={sunFocus} farMul={drawMul} />}
        {zone.kind === 'plot' && <PlotScene owned={owned} pages={pagesNow} linked={cl.frame.linked} />}
        {zone.kind === 'plot' && <Chordstone />}   {/* M188 s2 */}
        {zone.kind === 'plot' && <GreenDressing />}   {/* M208 */}
        {zone.kind === 'plot' && !visitNow && <FavOnGreen ground={ground} props={greenProps} />}   {/* M273 s2: home only (visiting, the host's Green) */}
        <SwimmerView def={swimDef} at={swimAt} />   {/* M273 s4: in any water */}
        {zone.kind === 'plot' && !visitNow && <WorkroomIdlers ground={ground} works={works} />}   {/* M273 s3: home only */}
        {zone.kind === 'plot' && greenScenery.length > 0 && <SceneryView items={greenScenery} />}   {/* M272 s1b */}
        {zone.kind === 'plot' && <AnemonyxIfHere clock={clock} />}
        {zone.kind === 'plot' && <WorkshopScene pose={poseRef} owned={owned} stowed={stowedNow} />}
        {zone.kind === 'plot' && <ClusterScene frame={cl.frame} />}
        {zone.kind === 'glade' && gladePadSpots.length > 0 && <GladeTeachPads pads={gladePadSpots} ground={ground} />}   {/* M404 s1 */}
        {zone.kind === 'glade' && <><PlotScene owned={GLADE_OWNED} pages={0} linked lift={gladeMeshLift} gate={false} /><ClusterScene frame={gladeFrame(gladeLayer)} lift={gladeMeshLift} /><GladeCluster ground={ground} blocked={momoBlocked} marker={gregMark} greg={gregLive} /><GladeWater layer={gladeLayer} /><ZonePartsView parts={gladeParts} /><SceneryView items={gladeDecor} /></>}   {/* M67 s1a */}
        {zone.kind === 'glade' && <><GladeNodesView nodes={gladeOwnNodes} focus={poseRef} /><ForestryFX ww={gladeOwnNodes} aim={aimRef} fx={fxRef} ground={ground} /><ChannelFocus focus={focusRef} /><GatherTether ref={tetherRef} /><ProspectingFX ww={gladeOwnNodes} aim={cAimRef} fx={cFxRef} ground={ground} mineable={c => mineCheck(c.kind, c.id).ok} /><GroundLoot place="glade" keeper={lootKeeper} ground={ground} can={lootCan} /></>}   {/* M153 s1b */}
        {!!mpZone && <RemoteKeepers peers={mp.peers} me={() => poseRef.current} ground={ground} />}
        {!!mpZone && !!party && !clusterRoom && <PartyPings key={party} ground={ground} me={() => poseRef.current} blocked={() => freezeUi.current} />}   {/* M347 s1 */}
        {!!mpZone && <RemoteSpirits peers={mp.peers} me={() => poseRef.current} ground={ground} />}   {/* M259 s1 */}
        <MendOrbs me={() => poseRef.current} ground={ground} vitals={() => vitalsRef.current} net={!!mpZone && !clusterRoom}
          heal={n => { if (zoneRef.current === 'wilds') eatQueue.current.push(n); else { const v = vitalsRef.current; v.hp = Math.min(v.hpMax, v.hp + n) } }} />   {/* M434: Mend's orbs */}
        <BubbleView me={() => poseRef.current} ground={ground} net={!!mpZone && !clusterRoom} chord={!!party} />   {/* M451: Threshold's bubble */}
        {zone.kind === 'plot' && cover !== 'none' && <GroundCover cover={cover} ground={ground} skip={coverSkip} focus={poseRef} />}
        {wildsDraw && ww && <WildsBladeGrass ww={ww} net={net} focus={poseRef} />}   {/* BETA M285 */}
        {zone.kind === 'wilds' && wildsTrees && <ForestryFX ww={wildsTrees} aim={aimRef} fx={fxRef} ground={ground} />}
        {zone.kind === 'wilds' && <><ChannelFocus focus={focusRef} /><GatherTether ref={tetherRef} /></>}
        {zone.kind === 'wilds' && ww && <ProspectingFX ww={ww} aim={cAimRef} fx={cFxRef} ground={ground} mineable={c => mineCheck(c.kind, c.id).ok} />}
        {zone.kind === 'wilds' && ww && <RinningFX ease={easeOf(toolsRef.current.rinning)} waterY={WILDS_WATER_Y} isWater={rinWaterAt} roll={rinRoll} rarer={rinRarer} api={rinApi} holding={reelHold} out={held === BAIT && !!toolsRef.current.rinning} onCatch={onCatch} onGone={onGone} />}
        {wildsDraw && ww && [...ww.loaded].map(([name, T]) => { const t = ww.byName.get(name)!; return <group key={name} position={[t.tx * TILE_M, 0, t.ty * TILE_M]}><WildsScene W={T} waymarks={waymarks} infected={infectedSet} focus={poseRef} off={{ x: t.tx * TILE_M, z: t.ty * TILE_M }} />{net && <TilePaths net={net} W={T} off={{ x: t.tx * TILE_M, z: t.ty * TILE_M }} />}</group> })}
        {wildsDraw && ww && net && ather2FromUrl(location.search) && <SettlementGateView gates={gatesNow()} heightAt={ww.heightAt} focus={pos} />}
        {ww && <DeathPack active={zone.kind === 'wilds'} />}
        {zone.kind === 'wilds' && ww && held === 'waymark' && !panel && <WaymarkGhost pose={plantPose} height={ww.heightAt} verdict={(x, z) => plantVerdict({ x, z })} onWhy={setWmWhy} />}
        {zone.kind === 'wilds' && ww && <GroundLoot keeper={lootKeeper} ground={ground} can={lootCan} />}
        {wildsDraw && tower && <TowerView tower={tower} />}   {/* M360 s1 */}
        {wildsDraw && moreTowers.map((t, k) => <TowerView key={t.seed} tower={t} probe={`__tower${k + 2}`} name={`m360-tower-${k + 2}`} />)}   {/* M360 s13: the city's other towers */}
        {wildsDraw && btower && <TowerView tower={btower} survivors={false} probe="__btower" name="m396-btower" shadowR={40} />}   {/* BETA M396 s5: Brightstead's plaza tower */}
        {crucible && <CrucibleView c={crucible} />}   {/* M493 s2 */}
        {wildsDraw && city && <CityView city={city} />}   {/* M360 s6 */}
        {wildsDraw && lostRuins.length > 0 && <LostGroundsView ruins={lostRuins} wakes={lostWakes} now={lostClock} />}   {/* M384 s1 */}
        {wildsDraw && ww && <><CloudReefs layout={reefLayout} /><CloudDeck squares={deckLayout} size={TILE_M} y={WILDS_WATER_Y - 0.1} /><HorizonRing y={WILDS_WATER_Y} /></>}   {/* M24: the sea turns to cloud past the map */}
        {zone.kind === 'glade' && <><MoonwellPool ground={ground} stowed={() => stanceRef.current.kind === 'stowed'} /><GladeLots ground={gladeLand} /></>}   {/* M67 s1b-2: the Glade's backdrop in Greg's garden */}
        {zone.kind === 'glade' && <GladeGreg land={gladeLand} loaded={(x, z) => { const y = gladeZoneGround(x, z); return Number.isFinite(y) ? y : null }} tour={tour} hold={panel?.kind === 'talk' || panel?.kind === 'greg'} wait={!!walkBlock} keeper={poseRef} onArrive={onTourArrive} live={gregLive} escort={gwalk} />}
        {wildsDraw && ww && <FogCull>{/* M293 s5: each settlement / tent / house / figure past the fog is not drawn (shared/fog-cull.ts) */}
        {standing && <Settlements net={standing} loaded={(x, z) => ww.tileAtPoint(x, z) ? ww.heightAt(x, z) : null} />}
        <FirstSettlement loaded={(x, z) => ww.tileAtPoint(x, z) ? ww.heightAt(x, z) : null} />   {/* M70 s1 */}
        {ww.tileAtPoint(LINGSTON.x, LINGSTON.z) && <LingstonHall ground={hallGround} />}   {/* M228 s1 */}
        {carnivalOn && ww.tileAtPoint(LINGSTON.x, LINGSTON.z) && <CarnivalView ground={hallGround} week={fairWk} />}   {/* M384 carnival s1 */}
        </FogCull>}
        {panel?.kind === 'hall' && ww && (() => { const a = attendantSpots()[panel.i]; return <TalkBubble at={[a.x, ww.heightAt(a.x, a.z) + 1.7, a.z]} name={counterName(panel.i)} line={hallHello(spine, panel.i)} /> })()}
        {panel?.kind === 'wend7' && ww && wend7Node && (() => { const a = attendantSpots()[WEND]; return <TalkBubble at={[a.x, ww.heightAt(a.x, a.z) + 1.7, a.z]} name={counterName(WEND)} line={wend7Node.line} scene={wend7Node.scene} /> })()}   {/* BETA M402 s7 */}
        {terrain && (
          <CombatLayer spirits={spiritFight} T={fightTerrain!} roofs={roofs} strayCity={tower ? city : null} strayTowers={tower && towerOn ? strayTowerList : undefined} onRoofFell={onRoofFell} nests={lostNests} locked={locked} frozen={frozen} active={zone.kind === 'wilds' && fade === 0}
            groundAt={ww ? (x: number, z: number) => biomeGround(ww.biomeAt(x, z)) : undefined}
            paused={walkPause} safe={WILDS_SAFE} onEvents={onCombat} onHud={onCombatHud} reviveKey={reviveKey} armed={stance.kind === 'weapon' && !!held} gunId={stance.kind === 'weapon' ? held : null} reloadTick={reloadTick} mana={manaRef.current} skin={skinRef.current} nodes={fightNodesC} ownerOf={groundOwner} casts={castQueue} onCast={onCast} eats={eatQueue} sight={sightRef} channel={castChannel} />
        )}
        {folkTalk.node && folkTalk.bubbleAt && zone.kind !== 'plot' && <TalkBubble at={folkTalk.bubbleAt} name={folkTalk.name} line={folkTalk.node.line} scene={(folkTalk.node as { scene?: string }).scene} />}
        {zone.kind === 'plot' && tableVisit && !visitNow && (() => {   /* M61: your Greg never stands at a mate's table */ const g = TABLE_STOP.at, p = poseRef.current; return (
          <group position={[g.x, plotHeightAt(g.x, g.z), g.z]} rotation-y={Math.atan2(p.x - g.x, p.z - g.z)}><GregModel action={tourNode || talkNode ? 'talk' : 'idle'} /></group>) })()}
        {(talkNode ?? tourNode) && !(talkNode && dewOn) && (zone.kind === 'glade' || (tableVisit && !visitNow)) && <TalkBubble at={[gregHead.x, gregHead.y + 0.95, gregHead.z]} name={(talkNode ?? tourNode)!.narrator ? '' : GREG_PLATE} line={(talkNode ?? tourNode)!.line} scene={(talkNode ?? tourNode)!.scene} />}
        {zone.kind === 'plot' && fennelAt && <Fennel spot={fennelAt} y={plotHeightAt(fennelAt.x, fennelAt.z)} talking={!!fennelNode} />}
        {zone.kind === 'plot' && !visitNow && <IdleMoglins w={works} />}   {/* P1 11-23: recruits with no room wait by the planning table */}
        {spiritTalk.node && spiritTalk.head && zone.kind === 'plot' && <TalkBubble at={[spiritTalk.head.x, spiritTalk.head.y + 0.5, spiritTalk.head.z]} name={spiritTalk.name} line={spiritTalk.node.line} />}   {/* M109 s1 */}
        {idleTalk.node && idleTalk.head && zone.kind === 'plot' && <TalkBubble at={[idleTalk.head.x, idleTalk.head.y + 0.5, idleTalk.head.z]} name={idleTalk.name} line={idleTalk.node.line} />}
        {friendTalkNode && friendHead && friendC && <TalkBubble at={[friendHead.x, friendHead.y + 0.5, friendHead.z]} name={FRIEND_NAME[friendC.f]} line={friendTalkNode.line} scene={friendTalkNode.scene} />}   {/* M68 s3a */}
        {settlerTalkNode && settlerHead && settlerSpeaker && <TalkBubble at={[settlerHead.x, settlerHead.y + 0.5, settlerHead.z]} name={settlerSpeaker.name} line={settlerTalkNode.line} />}   {/* M70 s1 */}
        {gFennel.node && gFennel.head && zone.kind === 'glade' && <TalkBubble at={[gFennel.head.x, gFennel.head.y + 0.5, gFennel.head.z]} name="Fennel" line={gFennel.node.line} scene={gFennel.node.scene} />}   {/* M68 s3b */}
        {fennelNode && fennelHead && zone.kind === 'plot' && <TalkBubble at={[fennelHead.x, fennelHead.y + 0.5, fennelHead.z]} name={FENNEL_NAME} line={fennelNode.line} />}
        <QuestGuide zone={zone.kind === 'plot' ? 'ather' : zone.kind} ground={ground} water={zone.kind === 'wilds' ? rinWaterAt : undefined} />   {/* M67 s1b-2: the Glade's quest steps (the Moonwell wait, Greg) point here too */}
        {spiritFight && terrain && zone.kind === 'wilds' && fade === 0 && !visitNow && <WildsSpirits T={terrain} keeper={poseRef} />}   {/* M127 s1 */}
        <GateRings gate={castGate} />
        <GrappleLine />   {/* M440 */}
        <BlobShadows ground={ground} />
        {world && (
          <Walker
            key={epoch} world={world} ground={ground} spawn={spawn} locked={locked} frozen={frozen} focus={talkFocus}
            fallY={zone.kind !== 'wilds' ? FALL_Y : -60}
            onFall={zone.kind === 'glade' ? gladeFall : goHome}
            onTick={onTick} sink={sinkRef} reel={grappleReelRef}
          />
        )}
      </Canvas>
      <PerfGauge />
      <CrucibleQueue />   {/* M493 s7: renders only with ?crucibleq=1 */}
      {crucible && <ThroneCue />}   {/* M493 s13c */}
      {!building && <div style={{ position: 'absolute', left: '50%', top: '50%', width: 4, height: 4, margin: -2, borderRadius: 2, background: 'rgba(255,255,255,0.85)', boxShadow: '0 0 0 1px rgba(0,0,0,0.35)', pointerEvents: 'none' }} />}
      <GameHud size={hudSize} pose={poseRef} marks={compassMarks} vitals={vitalsRef} mana={manaRef} entries={hotbar} sel={litSlot(stance, inv)} onSelect={i => setStance(st => selectSlot(st, i, getInv()))} onEquip={i => setStance(st => equipSlot(st, i, getInv()))} tools={toolsRef} skills={skillsRef} casts={hz === 'crucible' ? undefined : castHud}
        arena={hz === 'crucible'}   // BETA M493 s13c: the Crucible's own HUD only (no Ather hotbar / day clock / kit / Grey matter + Grimoire)
        // never dimmed in the Ather (Alex 11-17: 'the hotbar stays greyed out and doesnt highlight'): the plot uses the bar now
        // (Keepstones, furniture, bait), and HearthHotbar drops the selected slot's light while dimmed (selected = i === sel && !dimmed)
        dimmed={false} input={!panel && !fade && !optionsOpen && !building && !cutOn} fight={!!chud?.champ}
        promptLift={questUp ? objectiveLift() : 0}   // M536: the E prompt lifts over the spine's quest line (as the continent's)
        tipsHold={!played || !!tour?.talk || birthUp} moments={moments}   // BETA M540: the moment tips (M517 system); held under Click-to-play, Greg's talk, the creator
        cutscene={cut.view ? { view: cut.view, panels: cutPanels, next: cut.next, skip: cut.skip, words: { more: ANSWERS.more, done: ANSWERS.bye, skip: 'Skip' }, phone: hudSize === 'phone' } : undefined}
        minimap={ww && minimapOf(hz) === 'ather' && zone.kind !== 'glade' && <AtherMiniMap size={hudSize} zone={zone.kind} world={ww} wrev={wrev} fog={fog} tileOff={tileOff} pose={poseRef} waymarks={waymarks} regionsByTile={regionsByTile} cluster={cl.frame}
          owned={owned} onExpand={() => setPanel({ kind: 'map', view: 'ather', travel: false })} quest={fsOn} />
          || (crucible && minimapOf(hz) === 'crucible' /* BETA M493 s11: the Crucible's own map */ && <CrucibleMiniMap size={hudSize} c={crucible} pose={poseRef} feetY={feetY} />)}
        status={[
          { label: hud.where },
          ...(zone.kind === 'wilds' && chud ? [{ label: shopName(chud.gun),   /* M152 s2: the shop's casing (a word with a digit kept: 'DB2 Twins', ruled b9d6897) */ value: chud.reloading ? 'reloading' : `${chud.ammo} / ${chud.clip}` }] : []),
          ...(potionCool > 0 ? [{ label: 'Potion', value: `${potionCool} s` }] : []),   // M78: the shared cooldown
          ...(hz === 'crucible' ? [] : [   // M493 s13c: the Ather's purse + book stay in the Ather
            { label: 'Grey matter', value: garden.grey, accent: true, tip: 'greyMatter' as const },   // lark 12-10d D7: first-view tips
            { label: 'Grimoire', value: pagesNow, tip: 'grimoire' as const }]),
          ...(tune && spread && hz !== 'crucible' ? [{ label: `Tune · day ${Math.floor((clock() - spread.epoch) / GAME_DAY_MS)}`, value: `${allNodes.length - spread.clean.length}/${allNodes.length} grey · [ clear all · ] +1d · ⇧] +5d`, accent: true }] : []),
        ]}
        // M218: the E prompt + the waymark refusal used to sit at 58% / 64%, in the middle of the view; the template places them now
        prompts={[
          ...(prompt && !panel && !building ? [(!isTouch && stance.kind === 'weapon' && chud?.reloadable) || !promptEff ? { text: padPrompt(!isTouch && stance.kind === 'weapon' && chud?.reloadable ? 'E · reload' : prompt, padGlyph) }
            : { text: padPrompt(prompt, padGlyph), color: NODE_EFF_COLOR[promptEff], data: { 'node-eff': promptEff } }] : []),   // M352: the node's mana colour
          ...(wmWhy && !panel && !fade ? [{ text: wmWhy, tone: 'warn' as const, data: { 'waymark-why': '' } }] : []),
          ...(edgeCall && !panel ? [{ text: edgeCall.text, tone: 'warn' as const, data: { 'edge-call': edgeCall.broke ? 'broke' : 'warn' } }] : []),   // M417
        ]} />
      <SpineQuestLine spine={spine} zone={zone.kind === 'plot' ? 'ather' : zone.kind} pose={poseRef} hidden={!questUp || walkStep !== null} alt={tourQuest} />   {/* BETA M536: the spine's quest line on this page too; M554 (walk 8): never beside a walkthrough card (W6 'Click the glowing dial' sat under 'Visit Hazel's Woodwork Pad': two asks at once), back when the card closes */}
      {zone.kind === 'wilds' && chud && <MorelBubble feed={chudRef} />}
      {zone.kind === 'wilds' && chud && (() => {
        const now = performance.now() / 1000, hurt = Math.max(0, 1 - (now - chud.hurtAt) / 0.6), hit = now - chud.hitAt < 0.12
        return (
          <>
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', boxShadow: `inset 0 0 ${120 + hurt * 80}px rgba(70,74,80,${(hurt * 0.75 + (1 - chud.hp / chud.maxHp) * 0.35).toFixed(3)})` }} />
            {chud.champ && (
              <div style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: hudSize === 'phone' ? 66 : 80, width: 'min(420px, 62vw)', pointerEvents: 'none', color: '#eef3f6', textAlign: 'center', font: '600 11px system-ui', letterSpacing: '0.24em', textShadow: '0 1px 2px rgba(0,0,0,0.7)' }}>
                HOLLOW
                <div style={{ display: 'flex', gap: 4, marginTop: 4, opacity: chud.champ.open ? 1 : 0.45 }}>
                  {Array.from({ length: chud.champ.bars }, (_, k) => {
                    const ch = chud.champ!, f = k < ch.bar ? 0 : k > ch.bar ? 1 : Math.max(0, ch.hp / ch.barHp)
                    return (
                      <div key={k} style={{ flex: 1, height: 9, borderRadius: 3, background: 'rgba(12,16,20,0.65)', outline: '1px solid rgba(238,243,246,0.35)', overflow: 'hidden' }}>
                        <div style={{ width: `${f * 100}%`, height: '100%', background: '#d9dcdf', transition: 'width 0.12s' }} />
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
            {hit && <div style={{ position: 'absolute', left: '50%', top: '50%', width: 18, height: 18, margin: -9, border: '2px solid rgba(255,255,255,0.9)', transform: 'rotate(45deg)', borderRadius: 2, pointerEvents: 'none' }} />}
          </>
        )
      })()}
      {panel?.kind === 'map' && (
        <FoldMap view={panel.view} travel={panel.travel} W={W} fog={fog} waymarks={waymarks} infected={infectedSet} here={{ x: pos.current.x - hereOff.x, z: pos.current.z - hereOff.z }}
          inWilds={zone.kind === 'wilds'} onTravel={gladeTravel} hasPlot={gardenOpen(loadTut())} unlock={mapUnlock(loadTut(), isOwner)} lingstonGo={spineFlagOn()} brightsteadGo={brightsteadGo(spine)} districts={zmodel && ather2FromUrl(location.search) ? liveCities() : undefined} gates={(() => { const n = netRef.current; if (!n || !ather2FromUrl(location.search)) return undefined; const name = (id: string) => id === 'brightstead' ? 'Brightstead' : n.settlements.find(q => q.id === id)?.name ?? id; return gatesNow().map(g => ({ id: g.id, name: name(g.id), x: g.x, z: g.z, open: g.open, seen: g.open || (!!fog && isRevealed(fog, g.x + tileOff.x, g.z + tileOff.z)) })) })()} tile={hereTile} pitstops={mapDoors(pitstops, runeHoldOpen({ errand: errandStage, chain, cityDoors: pitstops.length - 1 }))}
          nodes={allNodes.filter(n => n.tile === hereTile && infectedSet.has(n.id)).map(n => ({ ...n, x: n.x - hereOff.x, z: n.z - hereOff.z }))} regions={regions}
          area={ww ? { world: ww, regionsByTile, cx: hereOff.x, cz: hereOff.z, tileOff, nodes: nodes.filter(n => Math.abs(n.x - hereOff.x) < 1600 && Math.abs(n.z - hereOff.z) < 1600), here: { x: pos.current.x, z: pos.current.z, yaw: poseRef.current.yaw } } : undefined}
          onClose={() => setPanel(null)} quest={fsOn ? mapSpots(loadTut(), fsWorld.current()) : undefined} lost={lostSites.map(g => ({ id: g.id, x: g.x, z: g.z, label: lostGroundLabel(g.n) }))}
          goal={errandToHold || runeHoldPulse(chain, fsOn) ? LANDING.id : undefined} flipPulse={flipPulse(chain, fsOn)} digGoal={runeHoldPulse(chain, fsOn) && !errandToHold} onFlip={() => setPanel(p => p?.kind === 'map' ? { ...p, view: p.view === 'ather' ? 'athernyx' : 'ather' } : p)} />
      )}
      {folkTalk.node && <TalkChoices node={folkTalk.node} phone={hudSize === 'phone'} />}
      {/* M282 s4: while the camera is on the Dewbears (Spirits? .1-.2) Greg's head is off to the side, so his box sits on the HUD
          above the answers (the cutscene's place, same TalkBox), always whole on screen; back over his head on .6 */}
      {talkNode && dewOn && <div data-talk-hud style={{ position: 'absolute', left: 0, right: 0, bottom: hudSize === 'phone' ? 230 : 160, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 30 }}>
        <div style={{ transform: 'translateY(50%)' }}><TalkBox name="Greg" line={talkNode.line} scene={talkNode.scene} /></div>
      </div>}
      {(talkNode ?? fennelNode ?? friendTalkNode ?? settlerTalkNode ?? gFennel.node ?? idleTalk.node ?? tourNode) && <TalkChoices node={(talkNode ?? fennelNode ?? friendTalkNode ?? settlerTalkNode ?? gFennel.node ?? idleTalk.node ?? tourNode)!} phone={hudSize === 'phone'} />}
      {spiritTalk.node && <TalkChoices node={spiritTalk.node} phone={hudSize === 'phone'} />}
      {spiritTalk.panel}
      {panel?.kind === 'greg' && <GregPanel garden={{ ...garden, pages: pagesNow }} onBuy={buy} onClose={() => setPanel(null)} />}
      {panel?.kind === 'cluster' && <ClusterPanel c={cl} onClose={() => setPanel(null)} />}
      {panel?.kind === 'hall' && <TalkChoices node={hallNode} phone={hudSize === 'phone'} />}   {/* M228 s1 */}
      {panel?.kind === 'wend7' && wend7Node && <TalkChoices node={wend7Node} phone={hudSize === 'phone'} />}   {/* BETA M402 s7 */}
      {panel?.kind === 'smash' && <SmashPanel onClose={() => setPanel(null)} />}{/* M233 s1 */}
      {panel?.kind === 'dash' && <DashPanel onClose={() => setPanel(null)} />}{/* M233 s2 */}
      {panel?.kind === 'clash' && <ClashPanel tier={panel.tier} tent={panel.tent} ledger={ledger} setLedger={setLedger} onClose={() => setPanel(null)} />}{/* M233 s3 */}
      {panel?.kind === 'seedpick' && <SeedPickPanel bag={panel.bag} onClose={() => setPanel(null)} onPick={pickGregSeed} />}   {/* M282 s3 */}
      {panel?.kind === 'exchange' && <ExchangeHallPanel ledger={ledger} setLedger={setLedger} startTab={panel.tab} onClose={() => setPanel(null)} say={wendSaid ? { name: counterName(WEND), line: wendSaid } : null} />}
      {panel?.kind === 'shop' && <ShopPanel id={panel.id} ledger={ledger} setLedger={setLedger} onClose={() => setPanel(null)} isTouch={isTouch} />}   {/* M114 s2: a Shop zone */}
      {panel?.kind === 'brew' && <BrewingPanel station={panel.station} onClose={() => setPanel(null)} />}
      {panel?.kind === 'chordstone' && <ChordstonePanel cluster={cl} onClose={() => setPanel(null)} />}   {/* M188 s2 */}
      {panel?.kind === 'gpad' && <GladePadPanel pad={panel.pad} onClose={() => setPanel(null)} />}   {/* M404 s1 */}
      {panel?.kind === 'nodeask' && (() => { const a = panel; return (   /* M352 s1b: a red node asks first (lark 12-01b) */
        <HearthFrame maxWidth={420} onClose={() => setPanel(null)} fixed dataPanel="nodeask">
          <p data-node-ask data-unknown={a.unknown ? '1' : undefined} style={{ margin: '4px 0 14px', lineHeight: 1.45 }}>{a.unknown ? LEARN_TEXT.unknownAsk : nodeAskLine(`the ${a.name}`)}</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <HearthButton onClick={() => setPanel(null)}>{NODE_ASK_BACK}</HearthButton>
            <HearthButton primary onClick={() => { askedOk.current.add(a.id); setPanel(null); if (a.node === 'tree') pruneAimed(); else mineAimed() }}>{NODE_ASK_GO}</HearthButton>
          </div>
        </HearthFrame>) })()}
      {panel?.kind === 'adesk' && <AngelicaDeskPanel onClose={() => setPanel(null)} say={s => hudSay(s, 'item')} onBrewed={() => { const t = loadTut(), t1 = brewed(t); if (t1 !== t) setTut(t1) }} />}   {/* M70 s3 */}
      {panel?.kind === 'work' && !visitNow && <WorkshopPanel near={panel.near} owned={owned} onClose={() => setPanel(null)} />}
      {zone.kind === 'plot' && <PlacingBar owned={owned} />}
      {zone.kind === 'plot' && !visitNow && <BuildBar owned={owned} />}
      {visitNow && <VisitPill name={visitNow.name} ready={!!visitNow.snap} onHome={() => endVisit()} />}
      {!visitNow && <GuestsPill guests={guestsHere} onSend={id => { if (plotNet.sendHome(id)) hudSay('Sent home.', 'info', 3) }} />}
      <LookChip />
      {zone.kind !== 'plot' && <GatherBar view={gatherView} />}
      {zone.kind === 'wilds' && held === BAIT && <ReelBar api={rinApi} />}
      {optionsOpen && <OpenOptions onClose={() => setOptionsOpen(false)} inGarden={zone.kind === 'plot'} />}
      <OpenSocial />   {/* M27: presence + invites + the Play together panel */}
      <BirthGate />
      {hopping && <BirthBackdrop />}
      <WalkLayer block={walkBlock} skill={risenSkill} ready={!panel && !tour && !cut.active() && !anyTalk && !optionsOpen} calm={fightCalm}
        onEnd={(how, id) => { if (id === 'pack' || id === 'skills' || id === 'map') setPanel(null); const a = afterLine(WALK_BLOCKS[id], c => keyName(keyFor(getKeymap(), c))); if (how === 'done' && a) hudSay(a, 'morel') }} />   {/* M351 s1-s2 */}
      {panel?.kind === 'pack' && <PackMenu tab={panel.tab} onTab={t => setPanel({ kind: 'pack', tab: t })} onClose={() => setPanel(null)} sel={litSlot(stance, inv)} isTouch={isTouch} />}
      {resuming && <LoadScreen side="ather" />}
      {merging && !resuming && <div data-cluster-merge style={{ position: 'absolute', inset: 0 }}><LoadScreen side="ather" /></div>}
      <div ref={voidDark} data-veil="void" style={{ position: 'absolute', inset: 0, background: '#000', opacity: 0, pointerEvents: 'none' }} />
      <div data-veil={resuming ? 'resume' : 'fade'} style={{ position: 'absolute', inset: 0, background: '#f6f1e4', opacity: resuming ? 1 : fade, transition: resuming ? 'none' : 'opacity 0.35s', pointerEvents: 'none' }} />
      {isTouch && !panel && !building && (
        <TouchControls showFire={zone.kind === 'wilds'} actions={touchActions} holds={SKIN_HOLDS} />
      )}
      <PadBridge menuOpen={panel !== null || optionsOpen || birthUp || building || !!tour?.talk || cutOn} />
      <BoopLayer stowed={() => stanceRef.current.kind === 'stowed'} holding={() => stanceRef.current.kind === 'item'} pose={() => poseRef.current} />{/* M232: R2 / right-click punch, the boop */}
      {/* M179: the card closes on the CLICK, not on pointerdown: closing on pointerdown let the tap's click land on the pill
          under it (E · use at the waymark opened the fold map, gun-fit-check phone leg, 11-25) */}
      {isTouch && !introSeen && !panel && !building && (
        <div onClick={() => { setIntroSeen(true); sfx('start-card-tap') }} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 16, zIndex: 30, background: 'rgba(5,6,14,0.35)' }}>
          <div style={{ padding: '18px 20px', borderRadius: 10, background: 'rgba(12,16,20,0.82)', color: '#eef3f6', font: '14px system-ui, sans-serif', lineHeight: 1.6, textAlign: 'center', maxWidth: 420 }}>
            <div style={{ font: '600 13px system-ui', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: 6 }}>Ather · your plot and the Wilds</div>
            Left thumb moves. Drag on the right to look.<br />Buttons for jump, slide, and whatever is in reach.
            <div style={{ opacity: 0.7, fontSize: 12, marginTop: 6 }}>
              The gate ahead is the fold map: travel to the Wilds, your waymarks, or out through a city's door. Gregory, at Moonwell Glade in the Wilds, sells the ground under the mist. In the Wilds the Hollows wander: hold fire to shoot.
            </div>
            <div style={{ marginTop: 12, color: '#d4a843', font: '600 12px system-ui', letterSpacing: '0.2em', textTransform: 'uppercase' }}>Tap to start</div>
          </div>
        </div>
      )}
      {!isLocked && !panel && !optionsOpen && !isTouch && !padKind && played && !building && !walkStep && (   /* M351 s2: never under a walkthrough lock */   /* M210 s1: not over the planning table's builder */
        <ResumePill />   /* BETA M537: under the compass, off the talk/face band (shared/click-to-play.tsx) */
      )}
      {!isLocked && !panel && !isTouch && !padKind && !played && !building && !walkStep && (   /* BETA M531 s1b: never over the builder either (keys walk + E opens it unlocked) */
        <div data-intro-card style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}><ClickToPlayCard /></div>   /* BETA M515 s3: the Hearth card, signed words; was a dark box + a paragraph of controls */
      )}
    </div>
  )
}

const panelBtn: React.CSSProperties = { padding: '12px 20px', borderRadius: 8, border: '1px solid rgba(244,239,226,0.4)', background: 'rgba(12,16,20,0.8)', color: '#f4efe2', font: '600 13px system-ui', letterSpacing: '0.12em', textTransform: 'uppercase', touchAction: 'manipulation' }
