// BETA M493 s11: THE CRUCIBLE'S OWN MINIMAP. s9 took the Ather minimap away in the Crucible ("own map = later slice"); this is
// that map. Same box, frame, keeper arrow and N/E/S/W rim as the Ather's (minimap.tsx: one UI through the whole game), but
// the picture is the floor the keeper stands on, drawn top-down from crucible-map.ts (the parts of THAT level only: its
// deck, walls, doors, pads, stairs up, cover + props), cropped round the keeper, north up. The keeper's own squad shows as
// dots (an alive squad-mate on this floor = a filled dot, on another floor = a ring). No other squad is ever drawn.
// No words (the floor's name is already the status line). ★ PURE (no React, no DOM): crucible-minimap.test.ts pins it.
import type { Crucible, CruciblePart, CrucibleFloor } from './crucible-map'

/** metres from the map's centre to its edge (the Ather's REACH, the same feel) */
export const CRU_REACH = 120
/** px a metre in the composed floor picture */
export const CRU_PX_M = 2

/** top-down colours (graybox, the drawn City's family but read from above: the deck dark, what stands up light, the way up warm) */
export const MINI_TINT: Record<string, string> = {
  floor: '#4b4d53', deck: '#4b4d53',
  outer: '#c9cbd0', wall: '#b4b6bb', pillar: '#c9cbd0', door: '#8a8174', rail: '#d8c48e',
  ruin: '#7c7f86', cover: '#7c7f86', plinth: '#9a9ca1',
  stair: '#e4d49c', landing: '#e4d49c', core: '#b3a27c', dais: '#b3a27c', throne: '#d9c26e',
  vaultdoor: '#8a5c38', pedestal: '#d9c26e',
  crate: '#8a7c66', lintel: '#9a9ca1', column: '#a8aaaf', rubble: '#6d6a66', vat: '#625f5a', vatrim: '#a89458', stall: '#94846a', awning: '#766d62',
  pad: '#888',
}
/** the four chambers' pads (crucible-view.tsx's PAD: the same graybox markers) */
export const MINI_PAD = ['#b0675c', '#5c7fb0', '#6fa863', '#b39b55']
/** the void round a floor (the Crucible's own air, CRUCIBLE_AIR.bg) */
export const MINI_VOID = '#25262b'

/** the floor the keeper's feet stand on (the highest floor whose surface is at or under her feet + 2 m, and whose rect holds
 *  her); off every floor (outside the pyramid / below it) = the City */
export function miniLevel(floors: readonly CrucibleFloor[], x: number, y: number, z: number): number {
  let best: CrucibleFloor | null = null
  for (const f of floors) if (x >= f.x0 - 1 && x <= f.x1 + 1 && z >= f.z0 - 1 && z <= f.z1 + 1 && y >= f.y - 2 && (!best || f.y > best.y)) best = f
  return best ? best.level : 0
}

export interface MiniRect { kind: string; chamber: number; x0: number; x1: number; z0: number; z1: number; col: string }
/** a level's picture as rects in paint order: lowest top first, so what stands up (a wall, a vat, a stair rising out of the
 *  floor) paints over the deck it stands on. Only that level's parts (another floor's never shows through). */
export function miniLayers(c: Pick<Crucible, 'parts'>, level: number): MiniRect[] {
  const ps: CruciblePart[] = c.parts.filter(p => p.level === level)
  ps.sort((a, b) => a.y1 - b.y1)
  return ps.map(p => ({ kind: p.kind, chamber: p.chamber, x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1,
    col: p.kind === 'pad' ? (MINI_PAD[p.chamber] ?? MINI_TINT.pad) : (MINI_TINT[p.kind] ?? '#8d8f94') }))
}

/** the composed picture's frame: the whole footprint (the City is the widest floor), `px` a side */
export const miniFrame = (c: Pick<Crucible, 'cx' | 'cz' | 'half'>) => ({ x0: c.cx - c.half, z0: c.cz - c.half, px: Math.round(2 * c.half * CRU_PX_M) })

interface Body { id: string; squad: number; x: number; y: number; z: number; down?: boolean; level?: number }
export interface MiniMate { id: string; x: number; z: number; here: boolean }
/** my squad on the map: every living body of MY squad but me, `here` = on my floor. Nobody of another squad, ever (the map
 *  is not a radar). No squad (no match, a keeper without a seat) = nobody. */
export function miniMates(me: { id: string; squad: number } | null, bodies: readonly Body[], floors: readonly CrucibleFloor[], myLevel: number): MiniMate[] {
  if (!me) return []
  return bodies.filter(b => b.id !== me.id && b.squad === me.squad && !b.down)
    .map(b => ({ id: b.id, x: b.x, z: b.z, here: miniLevel(floors, b.x, b.y, b.z) === myLevel }))
}

/** the map's crop round the keeper: canvas px for a world point (S = canvas side), and whether it is inside the crop */
export function miniAt(S: number, kx: number, kz: number, x: number, z: number, reach = CRU_REACH): { px: number; py: number; inside: boolean } {
  const k = S / (2 * reach), px = S / 2 + (x - kx) * k, py = S / 2 + (z - kz) * k
  return { px, py, inside: px >= 0 && px <= S && py >= 0 && py <= S }
}
