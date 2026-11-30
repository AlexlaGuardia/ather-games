// M317 s1: the venue, schedule and audio hook. Run: npx tsx src/app/shimmer/open/continent/concerts.test.ts
import { readFileSync, existsSync } from 'fs'
import { gunzipSync } from 'zlib'
import { ARTISTS, setAt, dayIndex, SET_H, SET_STARTS, whenOf, CHANGE_H, standings, musicPlaceAt, EAR_R, concertPlace, VENUE_ZONE, VENUE_ID, venueOf, STAGE_SPOT, WING_SPOTS, LAMPS, concertTalk, concertLine, GREET, SILENT_SET, VENUE_TOWN } from './concerts'
import { FURNITURE } from '../ather/furniture'
import { CYCLE_MS } from '../../voxel/clock'
import { cleanZones } from '../../world/builder-zones'
import { zoneParts, zonePartBoxes, zoneKeepOut, zoneClearRects } from '../ather/zone-parts'
import { makeRegion } from '../region'
import { planTowns, footprint } from '../towns/plan'
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }

// the three performers, each with an empty track list (built silent until Alex picks takes)
ok(ARTISTS.map(a => a.name).join('|') === 'Lantern Hour|Ivory Ash|Juniper Wells', 'the three artists, by name')
ok(ARTISTS.every(a => a.tracks.length === 0), 'built SILENT: every track list is empty')
ok(ARTISTS.every(a => a.members.length >= 1 && a.members[0].role === 'front' && a.members.slice(1).every(m => m.role === 'band')), 'every act: a frontperson first, then any band')
ok(new Set(ARTISTS.flatMap(a => a.members.map(m => m.id))).size === ARTISTS.reduce((n, a) => n + a.members.length, 0), 'member ids are unique')

// the schedule (day 0 pinned: the rotation moves by game day): a changeover at the end of each slot
const seen = new Set<string>()
SET_STARTS.forEach(({ h }, i) => { const nx = SET_STARTS[i + 1]?.h ?? 24, s = setAt(h + 0.1, 0); seen.add(s.artist.id); ok(s.live && s.start === h, `a set is on just after ${h}:00`); ok(!setAt(nx - CHANGE_H / 2, 0).live, `the changeover before ${nx}:00`) })
// M332 s2 (Magii #20812): FIVE sets a day on the calendar words, the first light set dropped
ok(SET_STARTS.length === 5, 'five sets a day')
ok(SET_STARTS.map(s => `${s.h}:${s.when}`).join(',') === '0:deep night,4:Lastdark,12:Highsun,16:Lowsun,18:Duskfall', 'set starts: 00, 04, 12, 16, 18 (no first light)')
ok(whenOf(18) === 'Duskfall' && whenOf(5) === null && whenOf(8) === null && whenOf(20) === null, 'no set starts at 05, 08 or 20')
ok(seen.size === 3, 'every artist gets a slot each day')
// day 0 = the old six-set day without its first light set
ok(SET_STARTS.map(s => setAt(s.h + 0.1, 0).artist.id).join(',') === 'juniper-wells,lantern-hour,juniper-wells,lantern-hour,ivory-ash', 'day 0: the old order, first light gone')
ok(setAt(1, 0).artist.id === 'juniper-wells' && setAt(4.2, 0).artist.id === 'lantern-hour' && setAt(9, 0).artist.id === 'lantern-hour' && setAt(13, 0).artist.id === 'juniper-wells' && setAt(19, 0).artist.id === 'ivory-ash', 'the rotation order')
// the rotation by day: every act plays every day, and over a week no act is lost (over each 3 days: 5 sets each)
for (let d = -3; d < 11; d++) ok(new Set(SET_STARTS.map(s => setAt(s.h + 0.1, d).artist.id)).size === ARTISTS.length, `day ${d}: every act plays`)
const week = new Map<string, number>()
for (let d = 0; d < 7; d++) for (const s of SET_STARTS) { const a = setAt(s.h + 0.1, d).artist.id; week.set(a, (week.get(a) ?? 0) + 1) }
ok(ARTISTS.every(a => (week.get(a.id) ?? 0) >= 11), `the week: every act ${[...week].map(([a, n]) => `${a} ${n}`).join(', ')} (35 sets)`)
for (let d = 0; d < 7; d++) { const c = new Map<string, number>(); for (let e = d; e < d + 3; e++) for (const s of SET_STARTS) { const a = setAt(s.h + 0.1, e).artist.id; c.set(a, (c.get(a) ?? 0) + 1) } ok(ARTISTS.every(a => c.get(a.id) === 5), `days ${d}..${d + 2}: 5 sets each`) }
ok(setAt(19, 1).artist.id !== setAt(19, 0).artist.id, 'the next day, the same set holds the next act')
// hours past midnight are the next day's (the radio reads 'the next set' across midnight)
ok(setAt(25, 4).artist.id === setAt(1, 5).artist.id && setAt(25, 4).day === 5 && setAt(-1, 4).artist.id === setAt(23, 3).artist.id, 'hours wrap into the next/previous day')
ok(dayIndex(0) === 0 && dayIndex(CYCLE_MS - 1) === 0 && dayIndex(CYCLE_MS) === 1, 'a game day = one CYCLE_MS')
for (const s of [setAt(1, 0), setAt(9, 0), setAt(19, 0)]) ok(SET_STARTS[s.slot].h === s.start, 'slot and start agree')

// standings: the live artist on stage, the other two in the wings; nobody on stage in a changeover
const st = standings(19, undefined, 0)
ok(st.length === ARTISTS.reduce((n, a) => n + a.members.length, 0), 'every member stands somewhere')
ok(st.filter(s => s.onStage).every(s => s.act === 'ivory-ash') && st.some(s => s.onStage && s.role === 'front'), 'the live act is the one on stage')
ok(st.find(s => s.onStage)!.x === STAGE_SPOT.x && st.find(s => s.onStage)!.z === STAGE_SPOT.z, 'on stage = centre stage')
ok(standings(SET_H - 0.1).every(s => !s.onStage), 'the changeover: an empty stage')
const wings = st.filter(s => !s.onStage)
ok(wings.length === 2 && Math.hypot(wings[0].x - wings[1].x, wings[0].z - wings[1].z) > 5, 'the two waiting stand apart, one each side')

// the audio hook: near the stage in a set = that set's place; away, or in the changeover = the Nyx's area
ok(musicPlaceAt(19, 10, 0) === concertPlace('ivory-ash') && concertPlace('ivory-ash') === 'concert-ivory-ash', 'near the stage in a set: the set plays')
ok(musicPlaceAt(19, EAR_R + 1, 0) === 'nyx', 'walked off: the area again')
ok(musicPlaceAt(SET_H - 0.1, 5) === 'nyx', 'the changeover: the area again')

// the talk: the greet once per visit, then the silent-set line from the act on a silent stage (an act in the wings greets again)
const g = new Set<string>()
ok(concertLine('ivory-ash', 19, g, 0) === GREET['ivory-ash'], 'first E: the greet')
ok(concertLine('ivory-ash', 19, g, 0) === SILENT_SET, 'E again while the set is silent: the silent-set line')
ok(concertLine('lantern-hour', 19, g, 0) === GREET['lantern-hour'] && concertLine('lantern-hour', 19, g, 0) === GREET['lantern-hour'], 'an act in the wings greets each time')
let bye = 0
const t = concertTalk('x', () => bye++)
ok(t.line === 'x' && t.options.length === 1, 'the talk: the line and one answer'); t.options[0].pick(); ok(bye === 1, 'goodbye ends it')
// SIGNED, word for word: the canon file's item 3 (MAIN code block + the silent-set line)
const BATCH = '/root/athernyx/CANON/game/shimmer-lines-batch-2026-11-30c.md'
if (existsSync(BATCH)) {
  const doc = readFileSync(BATCH, 'utf8'), sec = doc.slice(doc.indexOf('## 3. The concert venue'), doc.indexOf('## 4.'))
  const block = /```\n([\s\S]*?)```/.exec(sec)?.[1] ?? ''
  for (const a of ARTISTS) ok(block.split('\n').includes(`${a.name.toUpperCase()}: ${GREET[a.id]}`), `${a.name}'s greet = the canon MAIN line`)
  ok(sec.includes(`[any act]: ${SILENT_SET}`), 'the silent-set line = canon')
} else console.log('SKIP canon diff: athernyx not on this machine')

// the venue: real World Builder parts, through the zone readers (drawn, collided, tree keep-out)
ok((VENUE_ZONE.build ?? []).every(p => FURNITURE[p.item]), 'every venue part is a furniture.ts part')
const parts = zoneParts([VENUE_ZONE], () => 5)
ok(parts.length === VENUE_ZONE.build!.length, 'every part is placed')
const col = parts.find(p => p.key.endsWith(':colNW'))!
ok(Math.abs(col.y - 5.6) < 0.05, `a column stands ON the stage, not in it (y ${col.y})`)
const boxes = zonePartBoxes(parts)
ok(boxes.some(b => b.x0 <= STAGE_SPOT.x && b.x1 >= STAGE_SPOT.x && b.z0 <= STAGE_SPOT.z && b.z1 >= STAGE_SPOT.z), 'the stage blocks the walker / the courser (a box under centre stage)')
ok(!!zoneKeepOut(zoneClearRects([VENUE_ZONE]))?.(STAGE_SPOT.x, STAGE_SPOT.z), 'no generated tree on the stage')

// M317 s2: the venue is a PUBLISHED zone; the show finds it by zone id, the stage = its foundations, the front = the tag front
ok(Math.abs(STAGE_SPOT.x - (VENUE_ZONE.x0 + 11)) < 1e-9 && Math.abs(STAGE_SPOT.z - (VENUE_ZONE.z0 + 4)) < 1e-9 && STAGE_SPOT.yaw === 0, 'the seed stage = the s1 centre stage')
ok(WING_SPOTS.length === 2 && Math.abs(WING_SPOTS[0].x - (VENUE_ZONE.x0 + 4.6)) < 1e-9 && Math.abs(WING_SPOTS[1].x - (VENUE_ZONE.x0 + 17.4)) < 1e-9 && Math.abs(WING_SPOTS[0].z - (VENUE_ZONE.z0 + 4.5)) < 1e-9 && WING_SPOTS[0].yaw === 0.5, 'the seed wings = the s1 wings')
ok(LAMPS.length === 4 && LAMPS.some(l => Math.abs(l.x - (VENUE_ZONE.x0 + 7.3)) < 1e-9 && Math.abs(l.z - (VENUE_ZONE.z0 + 2.3)) < 1e-9), 'the seed lamps = the columns')
ok(venueOf([]) === null && venueOf([{ ...VENUE_ZONE, id: 'z1' }]) === null, 'no venue zone (by id) = no show')
ok(venueOf([{ ...VENUE_ZONE, build: VENUE_ZONE.build!.filter(p => p.item !== 'foundation_low') }]) === null, 'no stage foundation = no show')
const pub = cleanZones({ zones: [JSON.parse(JSON.stringify(VENUE_ZONE))] })
ok(pub.length === 1 && pub[0].id === VENUE_ID && JSON.stringify(pub[0].build) === JSON.stringify(VENUE_ZONE.build), 'the seed survives the publish reader (cleanZones) whole')
const moved = venueOf([{ ...VENUE_ZONE, x0: VENUE_ZONE.x0 + 30, x1: VENUE_ZONE.x1 + 30 }])!
ok(Math.abs(moved.stage.x - STAGE_SPOT.x - 30) < 1e-9 && standings(9, moved).find(s => s.onStage)!.x === moved.stage.x, 'a moved zone moves the show')
const shifted = venueOf([{ ...VENUE_ZONE, build: VENUE_ZONE.build!.map(p => p.item === 'foundation_low' ? { ...p, z: p.z + 2 } : p) }])!
ok(Math.abs(shifted.stage.z - STAGE_SPOT.z - 2) < 1e-9, 'stage parts moved in the builder move centre stage')
const east = venueOf([{ ...VENUE_ZONE, tag: { kind: 'other', front: 'e' } }])!
ok(Math.abs(east.stage.yaw - Math.PI / 2) < 1e-9 && Math.abs(east.wings[0].x - east.wings[1].x) < 1 && Math.abs(east.wings[0].z - east.wings[1].z) > 5, 'a front turned east faces the show east, the wings along z')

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
