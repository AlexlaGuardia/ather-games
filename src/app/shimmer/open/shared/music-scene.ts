// ── M518 / M519: WHAT THE MUSIC BUS HEARS FROM THE PAGE ─ the fight flags and the place, read off the sim ────────────────────────
// M518 (Alex 12-09: "in a long solo champion fight the fight music stops midway"): the page used to call a fight on only while a
// HOLLOW was out of 'wander'. A champion is not a Hollow (combat.champ / combat.champs), so a solo champion fight held its cue only
// while its crawlers chased; once they fell (or spawned wandering) the cue faded with the champion still swinging. Now a champion
// that is up and not walking home IS a fight, and it is the BOSS fight (the boss cue, audio-engine BOSS_SLOT).
// M519: the place: a shop panel open = 'shop', the Crucible up = 'crucible' (their Foxglove loops), else as before.
// ★ PURE (no React, no three, no audio). Node test: music-scene.test.ts.

type Mob = { state: string }
export interface FightSim { hollows: readonly Mob[]; champ?: Mob; champs?: readonly Mob[] }

/** a champion on the page that is in the fight (rise, idle, windup, act, recover, submerge between bars; not 'home') */
export const bossOn = (c: FightSim | null | undefined): boolean =>
  !!c && [c.champ, ...(c.champs ?? [])].some(ch => !!ch && ch.state !== 'home')
/** any fight: a Hollow out of wander, or a champion up */
export const fightOn = (c: FightSim | null | undefined): boolean =>
  !!c && (c.hollows.some(h => h.state !== 'wander') || bossOn(c))

export interface PlaceIn {
  zone: 'plot' | 'glade' | 'wilds'
  sorbz: string | null           // a Sorbz place that has music (the plot's cradle), else null
  shop: boolean                  // a shop panel is open
  crucible: boolean              // the Crucible is up (crucible-zone.ts hudZoneOf === 'crucible')
  settlement: boolean            // standing in a settlement in the Wilds
  biome: string | null           // the Wilds biome underfoot
}
/** the music place for the page (audio-engine areaSlot / combatSlot read it) */
export function musicPlaceOf(p: PlaceIn): string | null {
  if (p.sorbz) return p.sorbz
  if (p.shop) return 'shop'
  if (p.zone === 'wilds') return p.crucible ? 'crucible' : p.settlement ? 'settlements' : p.biome ? `wilds-${p.biome}` : null
  return p.zone === 'glade' ? 'settlements' : 'garden'
}
