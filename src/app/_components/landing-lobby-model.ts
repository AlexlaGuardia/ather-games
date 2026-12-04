// M411 s1: the pure half of the landing lobby (LandingLobby.tsx). No DOM, no storage: the component reads the roster
// and hands it here, so the gate and the card list are testable with plain objects.
import type { Roster } from '@/lib/keeper-roster'

/** Empty chord slots drawn on EACH side of your keeper. Placeholders until s2 wires invites. */
export const CHORD_SLOTS_PER_SIDE = 2

/** Who sees the lobby handle: a signed-in save owner AND the site owner (the owner flag, until Alex rules it public). */
export function showLobby(saveOwner: string | null, isOwner: boolean): boolean {
  return !!saveOwner && isOwner
}

export interface LobbyKeeper { id: string; label: string; rune: string | null; active: boolean }

/**
 * One card per roster keeper, the ACTIVE one first (it is the "default keeper" the lobby shows). Label = the given
 * name, else the birth rune's name, else "not yet born" (the same fallback the Keepers list uses).
 */
export function lobbyKeepers(roster: Roster, nameOf: (id: string) => string | null, runeOf: (id: string) => string | null): LobbyKeeper[] {
  const cards = roster.keepers.map(k => {
    const rune = runeOf(k.id)
    return { id: k.id, label: nameOf(k.id) ?? rune ?? 'not yet born', rune, active: k.id === roster.active }
  })
  return [...cards.filter(c => c.active), ...cards.filter(c => !c.active)]
}
