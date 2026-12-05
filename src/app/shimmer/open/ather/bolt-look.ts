// M442 s2: the colours a cast bolt is drawn in while it flies (combat-layer CastBolts): a bright CORE and a wider HALO round it.
// The move's OWN colour: its saved Workbench look's birth colour when it has one (move-fx.json; core and halo both), else its first
// rune's glow (core) inside its element's accent (halo) (runes.data: Forked Bolt = Lightning, Storm), else the projectile gold.
// Pure: the bench save and the move table are passed in (defaults = the game's).
import { savedMoveFx, type MoveFxEntry } from '../shared/move-fx'
import { moveById } from '../../play3d/keeper-moves'
import { RUNES, ELEMENTS } from '../../play3d/birth/runes.data'

export const BOLT_FALLBACK = { core: '#fff0b8', halo: '#ffb050' } as const
const HEX = /^#[0-9a-f]{6}$/i
const RUNE = new Map(RUNES.map(r => [r.id, r]))
const ACCENT = new Map(ELEMENTS.map(e => [e.id, e.accent]))

export function boltColourOf(moveId: string, saved: (k: string) => MoveFxEntry | null = savedMoveFx,
  runesOf: (id: string) => readonly string[] | undefined = id => moveById(id)?.runes): { core: string; halo: string } {
  const c = saved(`keeper:${moveId}`)?.fx?.color?.[0]
  if (c && HEX.test(c)) return { core: c, halo: c }
  for (const id of runesOf(moveId) ?? []) {
    const r = RUNE.get(id), a = r ? ACCENT.get(r.element) : undefined
    if (r && HEX.test(r.glow)) return { core: r.glow, halo: a && HEX.test(a) ? a : r.glow }
  }
  return BOLT_FALLBACK
}
