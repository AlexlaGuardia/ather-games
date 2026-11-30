// BETA M336 s2: props as POI, the TRAVELERS STATION piece. Run: npx tsx src/app/shimmer/world/station-prop.test.ts
import { readFileSync } from 'node:fs'
import { KIND_ROLE, STATION_DOOR, STATION_KIND, STATION_ROLE, STATION_LAND_OUT, inStationTown, propPois, poiPrompt, stationDoor, stationFront, stationLanding, stationProp, stationRefusal, theStation, type PlaceAt } from './prop-roles'
import { cleanProps, type Prop } from './builder-props'
import { FRONT_SHOPS } from '../open/business/doors'
import { SCENERY_BY, isSolid, paletteOf, placeableOn, sceneryBoxes, sceneryPlaced } from '../open/ather/scenery'
import { FILLER_IDS, fillerGeometry } from '../open/ather/scenery-filler'
import { nyxLayerProps, nyxTestStation } from '../open/continent/nyx-layer'
import { standOf, talkersWith, type Talker } from '../open/continent/door-folk'
import { allPitstops, setStationPitstop, FIRST_PITSTOP } from '../open/continent/pitstops'
import type { Door } from '../open/business/doors'

let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
// Rune Hold (continent.json: 255, 53, a settlement: townRadius 150) and one more town
const PLACES: PlaceAt[] = [{ id: 'rune-hold', x: 255, z: 53, r: 150 }, { id: 'ashfeld', x: 300, z: -2000, r: 260 }]
const st = (o: Partial<Prop> = {}): Prop => ({ id: 'p1', k: STATION_KIND, x: 260, z: 60, q: 0, s: 1, ...o })

// the piece: code-built, solid at its posts, Nyx only, role station by kind, named the Station's canon name
const K = SCENERY_BY.get(STATION_KIND)
ok(!!K && K.label === FRONT_SHOPS.station.name && K.label === 'Travelers Station' && K.only === 'nyx' && K.role === STATION_ROLE, 'Travelers Station: a Nyx-only piece, role station')
ok(FILLER_IDS.includes('station') && fillerGeometry('station').getAttribute('position').count > 0, 'built in code (scenery-filler station)')
ok(isSolid(st()) && KIND_ROLE[STATION_KIND] === STATION_ROLE, 'it blocks; it goes down a station')
ok(placeableOn('nyx', STATION_KIND) && !placeableOn('wilds', STATION_KIND) && !placeableOn('glade', STATION_KIND) && paletteOf('nyx').some(s => s.k === STATION_KIND), 'in the Nyx kit only')
{ const bx = sceneryBoxes(sceneryPlaced([st()], () => 0)); ok(bx.length === 2, `blocks at its two posts, the pad is walkable (${bx.length} boxes)`) }

// the game: E at it = the Station's own door
const pois = propPois([st()])
ok(pois.length === 1 && pois[0].open === STATION_DOOR && STATION_DOOR === 'front:station' && poiPrompt(pois[0]) === 'E · Travelers Station', `E · Travelers Station -> front:station (${JSON.stringify(pois[0])})`)

// one station: the first one; a piece with role station counts too
ok(stationProp([{ id: 'a', k: 'filler:sign', x: 0, z: 0, q: 0, s: 1 }, st({ id: 'b' }), st({ id: 'c' })])?.id === 'b', 'the first station piece is THE station')
ok(stationProp([{ id: 'a', k: 'filler:sign', x: 0, z: 0, q: 0, s: 1, role: STATION_ROLE }])?.id === 'a' && stationProp([{ id: 'a', k: 'filler:sign', x: 0, z: 0, q: 0, s: 1 }]) === null, 'any piece with role station is one; none = null')

// Magii 11-30: Rune Hold only, one only
ok(inStationTown(st(), PLACES) && !inStationTown(st({ x: 255 + 151, z: 53 }), PLACES) && inStationTown(st({ x: 255 + 149, z: 53 }), PLACES), 'Rune Hold = 150 m round its point (inside 149, outside 151)')
ok(stationRefusal(st(), [], PLACES) === null, 'a first station inside Rune Hold: fine')
ok(stationRefusal(st({ x: 300, z: -2000 }), [], PLACES) === 'Travelers Station: Rune Hold only', 'outside Rune Hold: refused')
ok(stationRefusal(st({ id: 'p2' }), [st()], PLACES) === 'one Travelers Station only', 'a second one: refused')
ok(stationRefusal(st({ x: 270 }), [st()], PLACES, 'p1') === null, 'moving the one station inside Rune Hold: fine')
ok(stationRefusal({ k: 'filler:rock-large', x: 9999, z: 9999 }, [st()], PLACES) === null, 'any other piece: never refused here')
ok(theStation([st({ id: 'far', x: 300, z: -2000 }), st({ id: 'in' })], PLACES)?.id === 'in' && theStation([st({ x: 300, z: -2000 })], PLACES) === null, 'the game reads only a station inside Rune Hold')

// where things stand: front = +z turned by q; the door at the pad's front edge; the keeper lands in front, facing it
const f0 = stationFront({ q: 0 }), f1 = stationFront({ q: 1 })
ok(Math.abs(f0[0]) < 1e-9 && Math.abs(f0[1] - 1) < 1e-9 && Math.abs(f1[0] + 1) < 1e-9 && Math.abs(f1[1]) < 1e-9, 'front: q0 = +z, q1 = -x (ather/scenery turned())')
const L = stationLanding(st({ q: 1 }))
ok(Math.abs(L.x - (260 - STATION_LAND_OUT)) < 1e-9 && Math.abs(L.z - 60) < 1e-9, `lands ${STATION_LAND_OUT} m in front (${L.x}, ${L.z})`)
ok(Math.abs(-Math.sin(L.yaw) - 1) < 1e-9 && Math.abs(Math.cos(L.yaw)) < 1e-9, 'facing the piece (heading (-sin, -cos) points at it)')
const D = stationDoor({ ...st(), y: 7 }), V = standOf(D as unknown as Door)
ok(D.key === STATION_DOOR && D.at.y === 7 && D.at.z > 60 && V.look === 'veyra' && V.name === 'Veyra', `Veyra stands at the piece (${V.x.toFixed(1)}, ${V.z.toFixed(1)})`)
ok(Math.hypot(V.x - 260, V.z - 60) < 3 && Math.hypot(V.x - L.x, V.z - L.z) < STATION_LAND_OUT + 2, 'beside it, near where the keeper lands')
const old: Talker = { key: STATION_DOOR, look: 'veyra', name: 'Veyra', x: 0, y: 0, z: 0, yaw: 0 }, smith: Talker = { ...old, key: 'smith:x', look: 'runesmith-x' }
ok(talkersWith([old, smith], V).filter(t => t.key === STATION_DOOR).length === 1 && talkersWith([old, smith], V).find(t => t.key === STATION_DOOR)!.x === V.x, 'one Veyra: at the piece, not the building')
ok(JSON.stringify(talkersWith([old, smith], null)) === JSON.stringify([old, smith]), 'no piece: everyone where they were')

// the first pitstop points at it; none = Rune Hold's own point
const places = [{ id: FIRST_PITSTOP, name: 'Rune Hold', kind: 'settlement', x: 255, z: 53 }]
ok(allPitstops(places)[0].x === 255, 'no piece: Rune Hold pitstop at its point')
setStationPitstop({ x: 260, z: 60 }); ok(allPitstops(places)[0].x === 260 && allPitstops(places)[0].z === 60, 'a piece: the pitstop points at it')
setStationPitstop(null); ok(allPitstops(places)[0].x === 255, 'cleared: back')

// the published layer + the dev hook
ok(nyxLayerProps({ props: [st()] })[0]?.k === STATION_KIND && cleanProps({ props: [st()] }).length === 1, 'the published Nyx layer keeps it')
const t = nyxTestStation(260, 61, 2)
ok(!!t && t.k === STATION_KIND && t.q === 2 && propPois([t])[0]?.open === STATION_DOOR && nyxTestStation(NaN, 1) === null, '?nyxteststation=x,z,q makes one station')

// the wiring
const rd = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const page = rd('../open/continent/page.tsx')
ok(/const st = dest === LANDING \? landing : null/.test(page) && /landing=\{stationLand\}/.test(page), 'page: the Rune Hold landing stands at the station piece')
ok(/station=\{stationTalker\}/.test(page) && /sd \? sd as unknown as Door : doorByKey\(R, key\)/.test(page), 'page: Veyra at it, her talk opens there')
ok(/k === STATION_DOOR && !!station/.test(page) && /setStationPitstop\(station\)/.test(page), 'page: the old Station door unlit; the pitstop points at it')
const ed = rd('../dev/editors/TerrainEditor.tsx')
ok(/nyx \? nyxRefusal : undefined/.test(ed) && /stationRefusal\(p, propList/.test(ed), 'builder: a station is refused outside Rune Hold or a second time')
// no landing text (Magii 11-30: no line may say the keeper landed or arrived by ship)
ok(!/arriv|landed|by ship/i.test(rd('./prop-roles.ts').split('\n').filter(l => /['`]/.test(l) && !/^\s*(\/\/|\/\*\*|\*)/.test(l)).join('\n').replace(/\/\/.*$/gm, '')), 'no player text about arriving')

if (fails) { console.log(`\n${fails} FAILED`); process.exit(1) }
console.log('\nALL PASS')
