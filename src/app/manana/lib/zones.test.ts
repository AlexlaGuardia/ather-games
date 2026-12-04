// M416 s6 zone backdrops — run: npx tsx src/app/manana/lib/zones.test.ts
import { readFileSync } from 'fs'
import { ZONES, zoneForLevel, zoneForEndless, zoneForDay, boardZone, zoneOverride } from './zones'
import { LEVELS } from './quests'

let ok = 0, bad = 0
const chk = (n: string, c: boolean, x = '') => { c ? ok++ : (bad++, console.error('  FAIL:', n, x)) }

chk('8 zones', ZONES.length === 8)
chk('zone ids unique', new Set(ZONES.map(z => z.id)).size === 8)
// every Story level sits in exactly one zone, in ladder order
for (let i = 0; i < LEVELS.length; i++) chk(`level ${i} in exactly one zone`, ZONES.filter(z => z.levels.includes(i)).length === 1)
const flat = ZONES.flatMap(z => z.levels)
chk('zone levels run 0..N-1 in order', flat.every((l, i) => l === i) && flat.length === LEVELS.length, JSON.stringify(flat))
chk('Story level 1 = Moonwell', ZONES[zoneForLevel(0)].id === 'moonwell')
chk('Story ladder 11 + 12 = Voranyx Caverns', ZONES[zoneForLevel(11)].id === 'caverns' && ZONES[zoneForLevel(12)].id === 'caverns')
chk('Story last level = Ather Winds', ZONES[zoneForLevel(13)].id === 'winds')
chk('Story past the ladder stays on the last zone', zoneForLevel(99) === 7 && zoneForLevel(-1) === 0)
// Endless: Moonwell, one on per target, wrap after Ather Winds
chk('Endless starts on Moonwell', zoneForEndless(0) === 0)
for (let t = 0; t < 7; t++) chk(`Endless target ${t + 1} moves one zone on`, zoneForEndless(t + 1) === zoneForEndless(t) + 1)
chk('Endless wraps after Ather Winds', zoneForEndless(7) === 7 && zoneForEndless(8) === 0 && zoneForEndless(17) === 1)
// Daily: fixed per day, all 8 over 8 days
chk('Daily same day = same zone', zoneForDay(412) === zoneForDay(412))
chk('Daily walks all 8 zones over 8 days', new Set(Array.from({ length: 8 }, (_, d) => zoneForDay(300 + d))).size === 8)
chk('Daily handles any int', zoneForDay(-3) >= 0 && zoneForDay(-3) < 8)
chk('boardZone routes by mode', boardZone('quests', { level: 11, targetsHit: 3, day: 5 }) === 6
  && boardZone('endless', { level: 11, targetsHit: 3, day: 5 }) === 3 && boardZone('daily', { level: 11, targetsHit: 3, day: 5 }) === 5)
chk('?zone= pins a known zone only', zoneOverride('?zone=caverns') === 6 && zoneOverride('?zone=nope') === null && zoneOverride('') === null)
// the trail draws the same zone map (Roadmap derives its bands from ZONES)
const road = readFileSync(new URL('../Roadmap.tsx', import.meta.url), 'utf8')
chk('Roadmap bands come from ZONES', /BANDS[^=]*= ZONES\.map/.test(road))
// the backdrop draws a scene for every zone, one animation each at most
const bd = readFileSync(new URL('../ZoneBackdrop.tsx', import.meta.url), 'utf8')
for (const z of ZONES) {
  const m = bd.match(new RegExp(`\\n  ${z.id}: \\(\\) => \\(([\\s\\S]*?)\\n  \\),`))
  chk(`backdrop has a ${z.id} scene`, !!m)
  if (m) chk(`${z.id} scene runs at most one animation`, (m[1].match(/animation:/g) ?? []).length <= 1)
}
chk('reduced motion stops scene + fade animations', /prefers-reduced-motion: reduce\)\{ \.mz-in,\.mz-anim\{ animation:none/.test(bd))

console.log(`zones.test: ${ok} ok, ${bad} fail`)
process.exit(bad ? 1 : 0)
