// M317 s1: the venue, schedule and audio hook. Run: npx tsx src/app/shimmer/open/continent/concerts.test.ts
import { readFileSync } from 'fs'
import { gunzipSync } from 'zlib'
import { ARTISTS, setAt, SET_H, CHANGE_H, standings, musicPlaceAt, EAR_R, concertPlace, VENUE_ZONE, withVenue, STAGE_SPOT, concertTalk, GREET_PLACEHOLDER, VENUE_TOWN } from './concerts'
import { FURNITURE } from '../ather/furniture'
import { zoneParts, zonePartBoxes, zoneKeepOut, zoneClearRects } from '../ather/zone-parts'
import { makeRegion } from '../region'
import { planTowns, footprint } from '../towns/plan'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// the three performers, each with an empty track list (built silent until Alex picks takes)
ok(ARTISTS.map(a => a.name).join('|') === 'Lantern Hour|Ivory Ash|Juniper Wells', 'the three artists, by name')
ok(ARTISTS.every(a => a.tracks.length === 0), 'built SILENT: every track list is empty')

// the schedule: a rotation by the day clock, each artist a slot in turn, a changeover at the end of each slot
const seen = new Set<string>()
for (let h = 0; h < 24; h += SET_H) { const s = setAt(h + 0.1); seen.add(s.artist.id); ok(s.live, `a set is on just after ${h}:00`); ok(!setAt(h + SET_H - CHANGE_H / 2).live, `the changeover before ${h + SET_H}:00`) }
ok(seen.size === 3, 'every artist gets a slot each day')
ok(setAt(1).artist.id === 'juniper-wells' && setAt(5).artist.id === 'lantern-hour' && setAt(9).artist.id === 'ivory-ash' && setAt(13).artist.id === 'juniper-wells', 'the rotation order')
ok(setAt(25).artist.id === setAt(1).artist.id && setAt(-1).artist.id === setAt(23).artist.id, 'hours wrap')
for (const s of [setAt(1), setAt(9)]) ok(s.slot === Math.floor((s.start + 0.1) / SET_H), 'slot and start agree')

// standings: the live artist on stage, the other two in the wings; nobody on stage in a changeover
const st = standings(9)
ok(st.filter(s => s.onStage).length === 1 && st.find(s => s.onStage)!.id === 'ivory-ash', 'the live artist is the one on stage')
ok(st.find(s => s.onStage)!.x === STAGE_SPOT.x && st.find(s => s.onStage)!.z === STAGE_SPOT.z, 'on stage = centre stage')
ok(standings(SET_H - 0.1).every(s => !s.onStage), 'the changeover: an empty stage')
const wings = st.filter(s => !s.onStage)
ok(wings.length === 2 && Math.hypot(wings[0].x - wings[1].x, wings[0].z - wings[1].z) > 5, 'the two waiting stand apart, one each side')

// the audio hook: near the stage in a set = that set's place; away, or in the changeover = the Nyx's area
ok(musicPlaceAt(9, 10) === concertPlace('ivory-ash') && concertPlace('ivory-ash') === 'concert-ivory-ash', 'near the stage in a set: the set plays')
ok(musicPlaceAt(9, EAR_R + 1) === 'nyx', 'walked off: the area again')
ok(musicPlaceAt(SET_H - 0.1, 5) === 'nyx', 'the changeover: the area again')

// the talk: a placeholder greeting, then goodbye
let bye = 0
const t = concertTalk('juniper-wells', () => bye++)
ok(t.line === GREET_PLACEHOLDER['juniper-wells'] && t.options.length === 1, 'the talk: a greeting and one answer'); t.options[0].pick(); ok(bye === 1, 'goodbye ends it')

// the venue: real World Builder parts, through the zone readers (drawn, collided, tree keep-out)
ok((VENUE_ZONE.build ?? []).every(p => FURNITURE[p.item]), 'every venue part is a furniture.ts part')
const parts = zoneParts([VENUE_ZONE], () => 5)
ok(parts.length === VENUE_ZONE.build!.length, 'every part is placed')
const col = parts.find(p => p.key.endsWith(':colNW'))!
ok(Math.abs(col.y - 5.6) < 0.05, `a column stands ON the stage, not in it (y ${col.y})`)
const boxes = zonePartBoxes(parts)
ok(boxes.some(b => b.x0 <= STAGE_SPOT.x && b.x1 >= STAGE_SPOT.x && b.z0 <= STAGE_SPOT.z && b.z1 >= STAGE_SPOT.z), 'the stage blocks the walker / the courser (a box under centre stage)')
ok(!!zoneKeepOut(zoneClearRects([VENUE_ZONE]))?.(STAGE_SPOT.x, STAGE_SPOT.z), 'no generated tree on the stage')
ok(withVenue([VENUE_ZONE, { ...VENUE_ZONE, id: 'z1' }]).filter(z => z.id === VENUE_ZONE.id).length === 1 && withVenue([]).length === 1, 'withVenue adds it once')

// the site, on the real continent: flat enough, off the town's lots and lanes, on land
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8'))
const buf = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(buf.buffer, buf.byteOffset, buf.byteLength / 2))
const town = R.meta.places.find(p => p.id === VENUE_TOWN)!
ok(town.name === 'Fernhollow' && Math.hypot(town.x - STAGE_SPOT.x, town.z - STAGE_SPOT.z) < 80, 'the venue is in Fernhollow')
let lo = Infinity, hi = -Infinity, wet = false
for (let x = VENUE_ZONE.x0; x <= VENUE_ZONE.x1; x += 1) for (let z = VENUE_ZONE.z0; z <= VENUE_ZONE.z1; z += 1) { const g = R.groundAt(x, z); lo = Math.min(lo, g); hi = Math.max(hi, g); if (R.heightAt(x, z) < 0.3) wet = true }
ok(!wet && hi - lo < 1.0, `level dry ground (${(hi - lo).toFixed(2)} m across)`)
const plan = planTowns(R).find(p => p.place === VENUE_TOWN)!
const inV = (x: number, z: number) => x > VENUE_ZONE.x0 - 2 && x < VENUE_ZONE.x1 + 2 && z > VENUE_ZONE.z0 - 2 && z < VENUE_ZONE.z1 + 2
ok(!plan.buildings.some(b => footprint(b, 1).some(([x, z]) => inV(x, z))), 'no house of the town on it')
ok(!plan.lanes.some(l => l.pts.some(([x, , z]) => inV(x, z))), 'no lane through it')

console.log(`concerts: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  FAIL', f)
if (fails.length) process.exit(1)
