// Run: npx tsx src/app/shimmer/open/shared/sounds-inventory.test.ts
// BETA M298: sounds.json is a valid registry with the 'needed' (audio inventory) status: schema, no duplicate ids, every needed row has
// area + description + NO source, music/ambience slots carry a place and no invented mood, and the spec block sits next to sfx.ts.
import { readFileSync, existsSync } from 'fs'
import { join } from 'path'
import { LOOP_PLACES } from './audio-engine'   // M519
const dir = join(process.cwd(), 'src/app/shimmer/open/shared')
const rows = JSON.parse(readFileSync(join(dir, 'sounds.json'), 'utf-8')) as Record<string, unknown>[]
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) pass++; else fails.push(m) }
const STATUSES = ['needed', 'proposed', 'yay', 'nay']
ok(Array.isArray(rows) && rows.length > 0, 'sounds.json is a non-empty array')
const ids = rows.map(r => r.id as string)
ok(ids.every(i => typeof i === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(i)), 'every id is a lowercase-dash string')
const dup = ids.filter((i, k) => ids.indexOf(i) !== k); ok(dup.length === 0, 'no duplicate ids: ' + dup.slice(0, 5))
ok(rows.every(r => STATUSES.includes(r.status as string) && typeof r.area === 'string' && r.area && typeof r.note === 'string'), 'every row: known status, area, note')
const needed = rows.filter(r => r.status === 'needed')
// M337: the inventory was walked at 300+ needed rows; sourcing (Kenney/Sonniss/ElevenLabs takes) turns them into proposed rows, so the walk is asserted on the whole registry
ok(rows.length >= 450, `the inventory is walked: ${rows.length} rows (${needed.length} still needed)`)
ok(needed.every(r => typeof r.desc === 'string' && (r.desc as string).trim().length > 3), 'every needed row has a description')
ok(needed.every(r => !r.source && !r.files && !r.licence), 'a needed row has no source, files or licence')
ok(rows.filter(r => r.status !== 'needed').every(r => ['synth', 'cc0', 'suno', 'sonniss', 'elevenlabs'].includes(r.source as string)), 'every other row keeps its source')
// M298 s3: music TRACK rows (Suno, Alex 11-29): one row per take, a slot, a place, a streamed file under /open/music/ that exists
const tracks = rows.filter(r => r.source === 'suno')
ok(tracks.length >= 27 && tracks.every(r => r.area === 'music' && typeof r.slot === 'string' && /^music-/.test(r.slot as string) && typeof r.place === 'string' && r.licence), `${tracks.length} music track rows carry slot, place, licence`)
ok(tracks.every(r => Array.isArray(r.files) && (r.files as string[]).length === 1 && /^\/open\/music\/[a-z0-9-]+\.ogg$/.test((r.files as string[])[0]) && existsSync(join(process.cwd(), 'public', (r.files as string[])[0]))), 'every track is one /open/music/*.ogg that exists in public/')
// M519: a LOOP place (audio-engine LOOP_PLACES: shop, crucible) has one slot music-<place>, its files <place>-<n>.ogg
ok(tracks.every(r => r.slot === (r.place === 'menus' ? 'music-menus' : LOOP_PLACES.has(r.place as string) && new RegExp(`/${r.place}-\\d+\\.ogg$`).test((r.files as string[])[0]) ? `music-${r.place}` : `music-${r.place}-${/-(day|night|combat)-\d+\.ogg$/.exec((r.files as string[])[0])?.[1]}`)), 'a track file name matches its slot (<place>-<day|night|combat>-<n>, or <loop place>-<n>)')
const covered = (slot: string) => ids.includes(slot) || tracks.some(r => r.slot === slot)
ok(!tracks.some(r => ids.includes(r.slot as string)), 'a filled slot has no leftover needed placeholder')
// the areas Alex asked for are all covered
const areas = new Set(rows.map(r => r.area as string))   // M337: a sourced area has no needed rows left, so check the whole registry
for (const a of ['movement', 'guns', 'moves-tactical', 'moves-ultimate', 'spirits', 'combat', 'ui', 'multiplayer', 'stations', 'music', 'ambience']) ok(areas.has(a), 'registry covers area ' + a)
// music + ambience slots: a place each; the mood stays blank (canon states none; Alex/Magii write the direction)
const slots = rows.filter(r => (r.area === 'music' || r.area === 'ambience') && /^(music|ambience)-/.test(r.id as string) && r.source !== 'suno')   // needed slots + sourced ambience beds (tracks are checked above)
ok(slots.length > 0 && slots.every(r => typeof r.place === 'string' && r.place), 'music + ambience slots carry a place')
ok(slots.every(r => !r.mood), 'no invented mood on a music/ambience slot')
for (const p of ['garden', 'wilds-water', 'wilds-shore', 'wilds-meadow', 'wilds-woods', 'wilds-rock', 'settlements', 'nyx', 'crucible']) {
  for (const k of ['day', 'night', 'combat']) ok(covered(`music-${p}-${k}`), `music-${p}-${k}`)
  ok(ids.includes(`ambience-${p}-bed`), `amb-${p}-bed`)
}
ok(covered('music-menus'), 'music-menus')
// every species and every gun
for (const sp of ['vulnyx', 'manalotl', 'dewbear', 'shellmere', 'athowl', 'croakling', 'luminara', 'lepara', 'hovari', 'noctyx']) for (const e of ['call', 'step', 'attack', 'hurt', 'evolve']) ok(ids.includes(`spirit-${sp}-${e}`), `spirit-${sp}-${e}`)
for (const g of ['repeater', 'spitter', 'lance', 'twins', 'backbone', 'roar', 'charred-rifle', 'grinder']) for (const e of ['fire', 'reload', 'empty']) ok(ids.includes(`gun-${g}-${e}`), `gun-${g}-${e}`)
// the cheap-audio rules sit next to sfx.ts as the spec for slice 2
const sfx = readFileSync(join(dir, 'sfx.ts'), 'utf-8')
for (const w of ['CHEAP-AUDIO RULES', 'VOICE CAP 16-24', 'REMOTE PLAYERS', 'BUFFERS DECODED ONCE', 'MUSIC IS STREAMED', 'CROSSFADE 3-5 s']) ok(sfx.includes(w), 'sfx.ts spec has: ' + w)
console.log(`sounds inventory: ${pass} pass, ${fails.length} fail`); for (const f of fails) console.log('  FAIL ' + f)
process.exit(fails.length ? 1 : 0)
