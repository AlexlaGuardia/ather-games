// M411 s1: the pure half of the landing lobby (LandingLobby.tsx). No DOM, no storage: the component reads the roster
// and hands it here, so the gate and the card list are testable with plain objects.
import type { Roster } from '@/lib/keeper-roster'

/** M411 fix (Alex 12-06: "a chord can only hold four"): FOUR places on the stage, yours included. */
export const CHORD_CAP = 4
/** Where each place stands (stage x, metres), the Departures pad's spacing: you inside-left, mates out from there. */
export const STAGE_SLOT_X = [-0.575, -1.725, 0.575, 1.725] as const
/** Screen order, left to right (the slot indices). */
export const STAGE_ORDER = [1, 0, 2, 3] as const

/** A keeper standing on the stage. `look` / `trio` stay opaque here (the stage draws them; this file only places them). */
export interface StageMember<L = unknown, T = unknown> { id: string; name: string; look: L | null; trio: readonly T[]; you: boolean }
export interface StageSeat<L = unknown, T = unknown> { slot: number; x: number; member: StageMember<L, T> | null }

/**
 * The stage's four places: you in slot 0, then each mate in the order they joined, the rest OPEN. A mate with your id (your
 * own other tab) is not a second you; past the cap nobody else stands (a chord holds four). Always exactly CHORD_CAP seats.
 */
export function stageSeats<L, T>(you: StageMember<L, T>, mates: readonly StageMember<L, T>[]): StageSeat<L, T>[] {
  const seen = new Set([you.id])
  const rest: StageMember<L, T>[] = []
  for (const m of mates) { if (seen.has(m.id)) continue; seen.add(m.id); rest.push({ ...m, you: false }) }
  const all = [{ ...you, you: true }, ...rest].slice(0, CHORD_CAP)
  return STAGE_SLOT_X.map((x, slot) => ({ slot, x, member: all[slot] ?? null }))
}

/** The spotlit place: the member picked, else you (slot 0). An open place is never spotlit. */
export function spotSlot(seats: readonly StageSeat[], selected: string | null): number {
  return seats.find(s => s.member && s.member.id === selected)?.slot ?? 0
}

/** Where spirit i of n stands, relative to her keeper (x across, z behind): a row of up to three at her back. */
export const TRIO_SPREAD = 0.38, TRIO_BACK = -1.15
export function trioPlace(i: number, n: number): { x: number; z: number } {
  const c = Math.min(Math.max(n, 1), 3)
  return { x: (i - (c - 1) / 2) * TRIO_SPREAD, z: TRIO_BACK - (c === 3 && i === 1 ? 0.15 : 0) }
}
/** A spirit is drawn no taller than this behind her keeper (a big form stays behind, not over, the keeper's head). */
export const TRIO_MAX_H = 0.62
export const trioScale = (h: number) => (h > TRIO_MAX_H ? TRIO_MAX_H / h : 1)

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

/** M411 s2: one party-lobby roster entry, as far as the stage cares (lib/party-lobby LobbyMember, structurally). */
export interface ChordEntry { id: string; name: string; look: string; dress?: { k: unknown; t: unknown } | null }
/**
 * The REAL chord's mates for the stage: every roster member but you (your account id, or your browser id when you are a guest),
 * in roster order (the server sends it in arrival order), each drawn from her own dress. The decoders are the client's own
 * validation of what the server only cleaned: a look that does not unpack draws no body (null), a trio that does not decode
 * draws no spirits. A member who sent no dress yet stands by name only (null look: no body, no trio), never in your body.
 */
export function chordMates<L, T>(members: readonly ChordEntry[], you: { id: string | null; browser: string | null },
  look: (k: unknown) => L | null, trio: (t: unknown) => readonly T[] | undefined): StageMember<L, T>[] {
  return members
    .filter(m => m.id !== you.id && !(you.browser && m.look === you.browser))
    .map(m => ({ id: m.id, name: m.name, look: m.dress ? look(m.dress.k) : null, trio: (m.dress && trio(m.dress.t)) || [], you: false }))
}
