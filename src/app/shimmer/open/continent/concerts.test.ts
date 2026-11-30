// M317 s1: the venue, schedule and audio hook. Run: npx tsx src/app/shimmer/open/continent/concerts.test.ts
import { readFileSync, existsSync } from 'fs'
import { gunzipSync } from 'zlib'
import { ARTISTS, setAt, SET_H, CHANGE_H, standings, musicPlaceAt, EAR_R, concertPlace, VENUE_ZONE, withVenue, STAGE_SPOT, concertTalk, concertLine, GREET, SILENT_SET, VENUE_TOWN } from './concerts'
import { FURNITURE } from '../ather/furniture'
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

// the schedule: a rotation by the day clock, each artist a slot in turn, a changeover at the end of each slot
const seen = new Set<string>()
for (let h = 0; h < 24; h += SET_H) { const s = setAt(h + 0.1); seen.add(s.artist.id); ok(s.live, `a set is on just after ${h}:00`); ok(!setAt(h + SET_H - CHANGE_H / 2).live, `the changeover before ${h + SET_H}:00`) }
ok(seen.size === 3, 'every artist gets a slot each day')
ok(setAt(1).artist.id === 'juniper-wells' && setAt(5).artist.id === 'lantern-hour' && setAt(9).artist.id === 'ivory-ash' && setAt(13).artist.id === 'juniper-wells', 'the rotation order')
ok(setAt(25).artist.id === setAt(1).artist.id && setAt(-1).artist.id === setAt(23).artist.id, 'hours wrap')
for (const s of [setAt(1), setAt(9)]) ok(s.slot === Math.floor((s.start + 0.1) / SET_H), 'slot and start agree')

// standings: the live artist on stage, the other two in the wings; nobody on stage in a changeover
const st = standings(9)
ok(st.length === ARTISTS.reduce((n, a) => n + a.members.length, 0), 'every member stands somewhere')
ok(st.filter(s => s.onStage).every(s => s.act === 'ivory-ash') && st.some(s => s.onStage && s.role === 'front'), 'the live act is the one on stage')
ok(st.find(s => s.onStage)!.x === STAGE_SPOT.x && st.find(s => s.onStage)!.z === STAGE_SPOT.z, 'on stage = centre stage')
ok(standings(SET_H - 0.1).every(s => !s.onStage), 'the changeover: an empty stage')
const wings = st.filter(s => !s.onStage)
ok(wings.length === 2 && Math.hypot(wings[0].x - wings[1].x, wings[0].z - wings[1].z) > 5, 'the two waiting stand apart, one each side')

// the audio hook: near the stage in a set = that set's place; away, or in the changeover = the Nyx's area
ok(musicPlaceAt(9, 10) === concertPlace('ivory-ash') && concertPlace('ivory-ash') === 'concert-ivory-ash', 'near the stage in a set: the set plays')
ok(musicPlaceAt(9, EAR_R + 1) === 'nyx', 'walked off: the area again')
ok(musicPlaceAt(SET_H - 0.1, 5) === 'nyx', 'the changeover: the area again')

// the talk: the greet once per visit, then the silent-set line from the act on a silent stage (an act in the wings greets again)
const g = new Set<string>()
ok(concertLine('ivory-ash', 9, g) === GREET['ivory-ash'], 'first E: the greet')
ok(concertLine('ivory-ash', 9, g) === SILENT_SET, 'E again while the set is silent: the silent-set line')
ok(concertLine('lantern-hour', 9, g) === GREET['lantern-hour'] && concertLine('lantern-hour', 9, g) === GREET['lantern-hour'], 'an act in the wings greets each time')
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
