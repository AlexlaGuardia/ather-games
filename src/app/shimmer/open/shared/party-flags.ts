// ── A PARTY FIGHTS UNDER ONE SET OF FLAGS (M357 / M358 / M348 test flags, world-flagsync 12-01) ─────────────────────────────────
// The three fight flags (?champ2=1 M357, ?hollows2=1 M358, ?bubbles=1 M348) were read per page, so a party whose pages had
// different URLs ran two rule sets on one fight (a bare page handed a reworked champion kept it rooted forever). Now:
//   · every page says its OWN url's flags on the party relay (FLAGS_KIND) when a mate appears, and again every RESEND_MS;
//   · in a shared fight, every member runs the HOST's flags (party-host.ts: the party starter); the host runs its own;
//   · solo (no mate here), or before the host has been heard (an older build never says), a page runs its own url's flags.
// A party where nobody sets a flag hears only all-off words, so it runs exactly what it ran. ★ PURE: the layer does the relaying.
import { bubblesOn } from './zone-owner'
import { champ2On } from '../ather/champ2'
import { hollows2On } from '../ather/hollows2'

export const FLAGS_KIND = 'fight.flags'
/** a page says its flags again this often while it shares a fight (a word lost to a reconnect is not lost for long) */
export const RESEND_MS = 4000
export interface FightFlags { champ2: boolean; hollows2: boolean; bubbles: boolean }

/** this page's own flags, from its url */
export const localFlags = (search: string): FightFlags => ({ champ2: champ2On(search), hollows2: hollows2On(search), bubbles: bubblesOn(search) })

/** on the wire: one small int (bit 0 champ2, bit 1 hollows2, bit 2 bubbles) */
export const encodeFlags = (f: FightFlags) => ({ f: (f.champ2 ? 1 : 0) | (f.hollows2 ? 2 : 0) | (f.bubbles ? 4 : 0) })
export function decodeFlags(data: unknown): FightFlags | null {
  const v = (data as { f?: unknown } | null)?.f
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 7) return null
  return { champ2: !!(v & 1), hollows2: !!(v & 2), bubbles: !!(v & 4) }
}

/** the flags this page's fight runs: solo or hosting = its own; a guest = the host's as heard (not heard yet = its own) */
export function partyFlags(local: FightFlags, share: boolean, self: string, hostId: string, heard: ReadonlyMap<string, FightFlags>): FightFlags {
  if (!share || !hostId || hostId === self) return local
  return heard.get(hostId) ?? local
}

/** say my flags now? A mate I have not said them to is here, or RESEND_MS has passed since I last said them */
export function flagsDue(live: readonly string[], told: ReadonlySet<string>, lastAt: number, now: number): boolean {
  if (!live.length) return false
  return live.some(id => !told.has(id)) || now - lastAt >= RESEND_MS
}

export const sameFlags = (a: FightFlags, b: FightFlags) => a.champ2 === b.champ2 && a.hollows2 === b.hollows2 && a.bubbles === b.bubbles

/** what a page keeps: its url's flags, the flags it runs, mates' words heard, who it has told and when, how often it said them */
export interface FlagBox { local: FightFlags; eff: FightFlags; heard: Map<string, FightFlags>; told: Set<string>; lastAt: number; said: number }
export const newFlagBox = (local: FightFlags): FlagBox => ({ local, eff: local, heard: new Map(), told: new Set(), lastAt: 0, said: 0 })
/** one frame of the layer: `live` = mates here (self dropped). Returns the word to relay now (null = none) and whether `eff` changed. */
export function tickFlags(F: FlagBox, share: boolean, self: string, hostId: string, live: readonly string[], at: number): { say: { f: number } | null; changed: boolean } {
  let say: { f: number } | null = null
  if (!share) F.told.clear()
  else { const mates = live.filter(id => id !== self); if (flagsDue(mates, F.told, F.lastAt, at)) { say = encodeFlags(F.local); F.told = new Set(mates); F.lastAt = at; F.said++ } }
  const eff = partyFlags(F.local, share, self, hostId, F.heard)
  if (sameFlags(eff, F.eff)) return { say, changed: false }
  F.eff = eff
  return { say, changed: true }
}
