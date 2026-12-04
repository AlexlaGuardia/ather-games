// M416 s6: Mana'nana's 8 garden zones (canon order, home -> edge; CANON/game/shimmer-geography.md) and which
// backdrop a board shows. Story = the level's zone (the same level->zone map the trail draws), Endless = Moonwell
// Glade, one zone on per Extra Moves target hit (wraps after Ather Winds), Daily = one zone per day (date-seeded).

export type ZoneId = 'moonwell' | 'mycelial' | 'springs' | 'meadows' | 'gloview' | 'outfields' | 'caverns' | 'winds'

export const ZONES: { id: ZoneId; name: string; levels: number[]; accent: string }[] = [
  { id: 'moonwell', name: 'Moonwell Glade', levels: [0, 1], accent: '#8fb7ff' },
  { id: 'mycelial', name: 'Mycelial Path', levels: [2, 3], accent: '#7fd6a0' },
  { id: 'springs', name: 'Mana Springs', levels: [4, 5], accent: '#5fe0d0' },
  { id: 'meadows', name: 'Spirit Meadows', levels: [6], accent: '#c79bff' },
  { id: 'gloview', name: 'Gloview Village', levels: [7, 8], accent: '#ffcf7a' },
  { id: 'outfields', name: 'The Outfields', levels: [9, 10], accent: '#ff9f6a' },
  { id: 'caverns', name: 'Voranyx Caverns', levels: [11, 12], accent: '#9a8cff' },
  { id: 'winds', name: 'Ather Winds', levels: [13], accent: '#ffe9a8' },
]

const N = ZONES.length

/** zone index of a Story level (0-based ladder index); past the last band stays on the last zone */
export function zoneForLevel(level: number): number {
  const i = ZONES.findIndex(z => z.levels.includes(level))
  return i >= 0 ? i : level < 0 ? 0 : N - 1
}

/** Endless: Moonwell first, one zone on per Extra Moves target hit, wrapping after Ather Winds */
export function zoneForEndless(targetsHit: number): number {
  return ((Math.floor(targetsHit) % N) + N) % N
}

/** Daily: one fixed zone per day (the day's seed number, e.g. dailyNumber()) */
export function zoneForDay(day: number): number {
  return ((Math.floor(day) % N) + N) % N
}

export function boardZone(mode: 'endless' | 'daily' | 'quests', o: { level: number; targetsHit: number; day: number }): number {
  return mode === 'quests' ? zoneForLevel(o.level) : mode === 'daily' ? zoneForDay(o.day) : zoneForEndless(o.targetsHit)
}

/** shot hook: `?zone=<id>` pins the board backdrop (contact sheets / look checks); null = normal rules */
export function zoneOverride(search: string): number | null {
  const id = new URLSearchParams(search).get('zone')
  const i = ZONES.findIndex(z => z.id === id)
  return i >= 0 ? i : null
}
