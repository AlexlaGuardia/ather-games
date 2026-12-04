// Run: npx tsx src/app/shimmer/open/shared/waypoints.test.ts   (BETA M399 s1: player waypoints)
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { addWaypoint, renameWaypoint, removeWaypoint, pickWaypoint, pickedWaypoint, parseWaypoints, defaultWaypointName, cleanWaypointName,
  waypointMarks, NO_WAYPOINTS, MAX_WAYPOINTS, WAYPOINT_NAME_MAX, WAYPOINTS_KEY, WAYPOINT_COLOUR } from './waypoints'
import { KEEPER_KEY_SPECS } from '../../../../lib/keeper-key-specs'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// add: default name, picked, capped
let s = addWaypoint(NO_WAYPOINTS, 10, -20, 'a')
ok(s.list.length === 1 && s.list[0].name === 'Waypoint 1' && s.picked === 'a', 'add: Waypoint 1, picked')
s = addWaypoint(s, 30, 40, 'b')
ok(s.list[1].name === 'Waypoint 2' && s.picked === 'b', 'add: Waypoint 2 picks the new one')
ok(addWaypoint(s, 1, 1, 'a') === s, 'add: a repeated id is refused')
ok(addWaypoint(s, NaN, 1, 'c') === s, 'add: a non-finite point is refused')
let full = NO_WAYPOINTS
for (let i = 0; i < MAX_WAYPOINTS + 3; i++) full = addWaypoint(full, i, i, `f${i}`)
ok(full.list.length === MAX_WAYPOINTS, `add: capped at ${MAX_WAYPOINTS} (${full.list.length})`)
// default names fill the lowest gap
ok(defaultWaypointName([{ id: 'x', name: 'Waypoint 2', x: 0, z: 0 }]) === 'Waypoint 1', 'default: the lowest unused N')
ok(defaultWaypointName([{ id: 'x', name: 'Waypoint 1', x: 0, z: 0 }, { id: 'y', name: 'Home', x: 0, z: 0 }]) === 'Waypoint 2', 'default: skips a used N')

// rename
const r = renameWaypoint(s, 'a', '  Big   oak  ')
ok(r.list[0].name === 'Big oak' && r.list[1].name === 'Waypoint 2', 'rename: cleaned, only that one')
ok(renameWaypoint(s, 'a', '   ') === s, 'rename: blank is refused (old name stays)')
ok(renameWaypoint(s, 'zz', 'Nope') === s, 'rename: an unknown id is a no-op')
ok(cleanWaypointName('x'.repeat(60)).length === WAYPOINT_NAME_MAX, 'rename: capped length')
ok(cleanWaypointName('a\u0007b\nc') === 'a b c', 'rename: control characters become spaces')

// pick + compass mark
const p = pickWaypoint(r, 'a')
ok(pickedWaypoint(p)?.name === 'Big oak', 'pick: the picked waypoint')
const m = waypointMarks(p)
ok(m.length === 1 && m[0].x === 10 && m[0].z === -20 && m[0].title === 'Big oak' && m[0].color === WAYPOINT_COLOUR, 'compass: one mark at the picked waypoint, by its name')
ok(waypointMarks(pickWaypoint(p, null)).length === 0, 'compass: none picked = no mark')
ok(pickWaypoint(p, 'zz').picked === null, 'pick: an unknown id = none')

// delete
const d = removeWaypoint(p, 'a')
ok(d.list.length === 1 && d.list[0].id === 'b' && d.picked === null, 'delete: gone, and the pick with it')
ok(removeWaypoint(p, 'b').picked === 'a', 'delete: another one keeps the pick')

// parse: round trip + junk
ok(JSON.stringify(parseWaypoints(JSON.parse(JSON.stringify(p)))) === JSON.stringify(p), 'parse: round trip')
ok(parseWaypoints(null) === NO_WAYPOINTS && parseWaypoints({ v: 2, list: [] }) === NO_WAYPOINTS && parseWaypoints('x') === NO_WAYPOINTS, 'parse: junk = none')
const pj = parseWaypoints({ v: 1, picked: 'gone', list: [{ id: 'a', name: 'A', x: 1, z: 2 }, { id: 'a', name: 'dup', x: 1, z: 1 }, { id: 'b', x: 'no', z: 1 }, { id: 'c', name: '', x: 3, z: 4 }, null] })
ok(pj.list.length === 2 && pj.list[1].name === 'Waypoint 1' && pj.picked === null, 'parse: dupes/junk dropped, blank name defaulted, a gone pick cleared')

// ★ PLAYERS ONLY: the waypoints view lists only the keeper's own waypoints (no settlement/place/NPC source is read there)
const view = readFileSync(join(__dirname, 'waypoint-map.tsx'), 'utf8')
ok(!/getMapSettlements|settlement|pitstop|LINGSTON|GREG_WAYMARK|standing/i.test(view.replace(/\/\/.*$/gm, '')), 'the waypoint view reads no settlement / place / NPC source (players only)')
ok(/data-waypoint-select/.test(view) && /useWaypoints\(\)/.test(view), 'the dropdown is fed by the keeper\'s waypoints store')

// saved per keeper (rides the cloud save)
ok(KEEPER_KEY_SPECS.some(k => k.base === WAYPOINTS_KEY), `${WAYPOINTS_KEY} is a keeper key (KEEPER_KEY_SPECS)`)

console.log(`waypoints: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  x ' + f)
if (fails.length) process.exit(1)
