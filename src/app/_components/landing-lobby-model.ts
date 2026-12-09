// M411 s1: the pure half of the landing lobby (LandingLobby.tsx). No DOM, no storage: the component reads the roster
// and hands it here, so the gate and the card list are testable with plain objects.
import type { Roster } from '@/lib/keeper-roster'

/** M411 fix (Alex 12-06: "a chord can only hold four"): FOUR places on the stage, yours included. */
export const CHORD_CAP = 4
/**
 * Where each place stands (stage x, metres): you inside-left, mates out from there.
 * M411 s3 (Alex 12-08 "too CRAMPED: scale the keepers + spirits down ... spread everyone out more"): THE LAYOUT SET.
 * Old -> new: slots +-0.575/+-1.725 (1.15 apart) -> +-0.85/+-2.55 (1.7 apart); trio spread 0.38 -> 0.42, back -1.15 -> -1.75,
 * max height 0.62 -> 0.5; camera fit half-extents 2.45 x 1.4 -> 3.5 x 1.95 (the figures draw ~28% smaller on screen: their
 * world size is kept, the camera stands back); floor disc r 2.75 @ z -0.3 -> r 3.45 @ z -0.75 (now the whole disc is in frame).
 */
/* M411 s4 (review 12-09 "side spirit trios still graze their keeper's body"): TRIO_SPREAD 0.42 -> 0.55 puts the side spirits
 * clear of the keeper's torso ON SCREEN (they stand behind, so the camera draws them shrunk toward her middle: see
 * trioScreenClear), so the places step out to keep the 0.4 m between teams: slots +-0.85/+-2.55 -> +-0.96/+-2.88, camera
 * half-width 3.5 -> 3.95 (at 1280x800 the figures draw ~4% smaller), floor r 3.45 @ z -0.75 -> r 3.75 @ z -1.0. */
export const STAGE_SLOT_X = [-0.96, -2.88, 0.96, 2.88] as const
/** what the camera keeps in frame (half-extents, metres, at the places' depth) and where it looks */
export const STAGE_FIT = { halfW: 3.95, halfH: 1.95, lookY: 0.75 } as const
/** the floor disc (radius, centre z) every figure stands on */
export const STAGE_FLOOR = { r: 3.75, z: -1.0 } as const
/** the stage camera's vertical field of view (degrees) */
export const STAGE_FOV = 34
/** How far back the camera stands (metres from the places' plane) to keep STAGE_FIT in frame at this canvas aspect. */
export function fitDistance(aspect: number, fovDeg = STAGE_FOV): number {
  const vHalf = Math.tan((fovDeg * Math.PI) / 360), hHalf = vHalf * aspect
  return Math.max(STAGE_FIT.halfW / hHalf, STAGE_FIT.halfH / vHalf, 4)
}
/** footprint radii for the no-overlap test: a keeper body, and a spirit at TRIO_MAX_H (a spirit's body is ~0.8 of its height wide) */
export const KEEPER_FOOT_R = 0.32
/** you stand a step forward of the team */
export const YOU_FORWARD = 0.3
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
export const TRIO_SPREAD = 0.55, TRIO_BACK = -1.75
export function trioPlace(i: number, n: number): { x: number; z: number } {
  const c = Math.min(Math.max(n, 1), 3)
  return { x: (i - (c - 1) / 2) * TRIO_SPREAD, z: TRIO_BACK - (c === 3 && i === 1 ? 0.15 : 0) }
}
/** A spirit is drawn no taller than this behind her keeper (a big form stays behind, not over, the keeper's head). */
export const TRIO_MAX_H = 0.5
export const SPIRIT_FOOT_R = TRIO_MAX_H * 0.4
export const trioScale = (h: number) => (h > TRIO_MAX_H ? TRIO_MAX_H / h : 1)
/** a keeper's torso half-width with her scarf (metres, measured off the s3 shot: ~0.22 m torso, the scarf a little wider) */
export const KEEPER_TORSO_HALF = 0.25
/**
 * M411 s4: how far (metres, in the keeper's own plane) a SIDE spirit's inner edge stands clear of her keeper's torso on screen,
 * at a canvas aspect. A spirit behind her keeper is drawn shrunk toward the keeper's middle by depth (camera distance d over
 * d + her depth behind), so a spread that clears on the floor can still graze the body in the picture. < 0 = it overlaps.
 */
export function trioScreenClear(aspect: number): number {
  const d = fitDistance(aspect), p = trioPlace(0, 3), k = d / (d - p.z)
  return Math.abs(p.x) * k - SPIRIT_FOOT_R * k - KEEPER_TORSO_HALF
}

/** Where the spotlight lands (stage x): the spotlit place's x. */
export function spotX(seats: readonly StageSeat[], selected: string | null): number {
  return STAGE_SLOT_X[spotSlot(seats, selected)]
}

/** Every figure standing on the stage as a floor footprint (x, z, radius): each member's keeper and her trio. For the layout test. */
export function stageFigures(seats: readonly StageSeat[]): { kind: 'keeper' | 'spirit'; slot: number; x: number; z: number; r: number }[] {
  const out: { kind: 'keeper' | 'spirit'; slot: number; x: number; z: number; r: number }[] = []
  for (const s of seats) {
    if (!s.member) continue
    const z0 = s.member.you ? YOU_FORWARD : 0
    out.push({ kind: 'keeper', slot: s.slot, x: s.x, z: z0, r: KEEPER_FOOT_R })
    const n = Math.min(s.member.trio.length, 3)
    for (let i = 0; i < n; i++) { const p = trioPlace(i, n); out.push({ kind: 'spirit', slot: s.slot, x: s.x + p.x, z: z0 + p.z, r: SPIRIT_FOOT_R }) }
  }
  return out
}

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
