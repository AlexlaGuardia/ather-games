// THE KEEPER'S LOADOUT for the open world: what the Character tab shows and sets (Alex 11-15: "the character panel
// should have the weapons the player carries the primary and secondary.. clicking one opens a dropdown of owned
// weapons ..the vessels should work about the same in respect to tactical and signature slots").
//
// CANON (read-only here): a vessel is a worn thing with a word infused into it; the 1672 keeper standard is the
// BRACELET for the tacticals and the GLOVE for the signature, and a keeper starts with one of each
// (world/mana-tech.md › AMENDED 11-15; game/moves.md; play3d/gems.ts › VESSEL_NOUN). Guns are the five Slates
// (game/weapons.md). BUILD (Jin): "primary / secondary" is UI vocabulary. M179 (Alex 11-25): either slot takes any gun; a gun's
// class only picks the slot it LANDS in (slotOfGun: the sidearm the secondary, a long gun the primary).
//
// ⚠ OWNERSHIP IS A TEST STAND-IN. Guns are not sold yet, so every range gun counts as owned (OWN_ALL_RANGE_GUNS)
// so Alex can try loadouts; flip it off when the gun shop sells. Vessels: the starter pair only, no word written
// (the Passage's vessel shelf is "not trading yet"). Pure store + React hook; localStorage per viewer.

import { useSyncExternalStore } from 'react'
import { RANGE_GUNS, type RangeGun } from './gunplay'
import { keeperKey } from '@/lib/keeper-local'

export const OWN_ALL_RANGE_GUNS = false   // ★ 11-18 (Alex): weapons are acquired; the first two come from Kael's chest at the shipyard
export type VesselKind = 'bracelet' | 'glove'
export interface OwnedVessel { id: string; kind: VesselKind; label: string; word: string | null; tier?: number }
/** canon (play3d/vessels.ts › MAX_PER_KIND): three of a kind is what a keeper can carry */
export const MAX_PER_KIND = 3
export interface Loadout {
  v: 1
  guns: string[]                 // owned gun ids
  primary: string | null
  secondary: string | null
  vessels: OwnedVessel[]
  tactical: string | null        // worn bracelet id
  signature: string | null       // worn glove id
  /** Kael's chest at the shipyard has been opened (the Charred Rifle + the Repeater handed over). Absent on saves from
   *  before 11-18, whose 'owned' guns were the test stand-in: those are taken back on load (see load). */
  kael?: boolean
  /** M140 (owner dev button, shared/owner-grants.ts): gun ids ADDED by 'All guns', not really owned; 'Take back' removes exactly these. */
  lent?: string[]
  /** M81 s2: what each gun is fitted with, by gun id (shared/gun-fit.ts). Absent = the gun's default fitting. Sigils join here (M93). */
  fit?: Record<string, { sight?: string; owned?: string[]; sigil?: string[] }>   // owned = sights BOUGHT for this gun (M81 s3); sigil = rune ids cut by Idris, in order (M93 s3, business/idris.ts)
  /** BETA M422: the courser keys WORN (a bag item id, shared/courser-keys.ts): the courser they open is the one that comes to the keeper. Absent/null = none worn */
  keys?: string | null
}

/** A Slate's HOME slot: where a gun lands by itself when it is bought or handed over into an empty slot (the sidearm the
 *  secondary, a long gun the primary). M179 (Alex 11-25: "primary and seconday to be free to all class and the player mix and
 *  match combos of all kinds"): the keeper may then wear ANY owned gun in EITHER slot (equip); only the landing reads this. */
export const slotOfGun = (g: RangeGun): 'primary' | 'secondary' => (g.slot === 'SIDEARM' ? 'secondary' : 'primary')
export type GunSlot = 'primary' | 'secondary'
export const otherGunSlot = (s: GunSlot): GunSlot => (s === 'primary' ? 'secondary' : 'primary')
export const SLOT_OF_VESSEL: Record<VesselKind, 'tactical' | 'signature'> = { bracelet: 'tactical', glove: 'signature' }

export function newLoadout(): Loadout {
  const guns = OWN_ALL_RANGE_GUNS ? RANGE_GUNS.map(g => g.id) : [STARTER_GUN]
  return {
    v: 1, guns, primary: null, secondary: STARTER_GUN, kael: false,
    vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }],
    tactical: 'starter-bracelet', signature: 'starter-glove',
  }
}

/** M179: every owned gun fits either slot (the one worn in the other slot is offered too: picking it swaps the two). */
export const gunsFor = (l: Loadout, _slot: GunSlot) => RANGE_GUNS.filter(g => l.guns.includes(g.id))
export const vesselsFor = (l: Loadout, slot: 'tactical' | 'signature') =>
  l.vessels.filter(v => SLOT_OF_VESSEL[v.kind] === slot)

/** Equip a gun or vessel (or null to empty the slot). Refuses what you do not own or what does not fit the slot.
 *  M179: any owned gun fits either gun slot, but ONE gun is never worn twice (each gun keeps its own clip, keyed by gun id:
 *  combat.ts rack): equipping the gun the OTHER slot wears SWAPS the two (the other slot takes this slot's gun, or empties). */
export function equip(l: Loadout, slot: 'primary' | 'secondary' | 'tactical' | 'signature', id: string | null): Loadout {
  if (id === null) return { ...l, [slot]: null }
  if (slot === 'primary' || slot === 'secondary') {
    const g = RANGE_GUNS.find(x => x.id === id)
    if (!g || !l.guns.includes(id)) return l
    const other = otherGunSlot(slot)
    if (l[other] === id) return { ...l, [slot]: id, [other]: l[slot] === id ? null : l[slot] }
    return { ...l, [slot]: id }
  }
  const v = l.vessels.find(x => x.id === id)
  if (!v || SLOT_OF_VESSEL[v.kind] !== slot) return l
  return { ...l, [slot]: id }
}

/** THE STARTER GUN (Alex 11-18, later: "the handgun should be the default starting weapon and the charred rifle a bonus they
 *  can find in the shipyard easily"): every keeper is born owning the Repeater, worn as the sidearm (secondary); with no
 *  primary, R draws it. KAEL'S CHEST (canon 11-15: Kael leaves the rifle at the shipyard) adds the Charred Rifle as the
 *  primary, once per keeper. Guns are bought at the Passage gun shop and the other Nyx gun shops (next). */
export const STARTER_GUN = 'repeater'
export const KAEL_PRIMARY = 'charred-rifle', KAEL_SECONDARY = STARTER_GUN
export function claimKaelsArms(l: Loadout): { ok: boolean; loadout: Loadout } {
  if (l.kael) return { ok: false, loadout: l }
  const guns = [...new Set([...l.guns, KAEL_PRIMARY, KAEL_SECONDARY])]
  // each lands in its home slot if that slot is empty and the gun is not already worn (M179: a keeper may wear the Repeater as the primary)
  const worn = (id: string) => l.primary === id || l.secondary === id
  const out: Loadout = { ...l, guns, kael: true,
    primary: l.primary ?? (worn(KAEL_PRIMARY) ? null : KAEL_PRIMARY), secondary: l.secondary ?? (worn(KAEL_SECONDARY) ? null : KAEL_SECONDARY) }
  if (l.lent) out.lent = l.lent.filter(g => g !== KAEL_PRIMARY && g !== KAEL_SECONDARY)   // M140: really his now, so 'Take back' leaves it
  return { ok: true, loadout: out }
}

/** M402 s2: a gun that arrives by post (the mailbox, mailbox-store.ts) is OWNED, never a bag item: Kael's Charred Rifle is his
 *  chest's hand-over (claimKaelsArms, once per keeper); any other lands in its home slot if that slot is empty. Pure. */
export function receiveGun(l: Loadout, id: string): Loadout {
  if (id === KAEL_PRIMARY) return claimKaelsArms(l).loadout
  const g = RANGE_GUNS.find(x => x.id === id); if (!g || l.guns.includes(id)) return l
  const slot = slotOfGun(g)
  return { ...l, guns: [...l.guns, id], [slot]: l[slot] ?? id }
}

/** M407 (birth-kit.tsx): the ultimate picked at creation is written on the starter glove, only while its seat is blank. Pure. */
export function gloveWith(l: Loadout, m: { id: string; name: string } | undefined): Loadout {
  const g = l.vessels.find(v => v.id === 'starter-glove')
  if (!m || !g || g.word !== null) return l
  return { ...l, vessels: l.vessels.map(v => (v.id === g.id ? { ...v, word: m.id, label: `${m.name} glove` } : v)) }
}

/** Add a bought vessel. Refuses past the carry cap; the new one is not worn until the keeper wears it. */
export function addVessel(l: Loadout, v: Omit<OwnedVessel, 'id'>): { ok: boolean; loadout: Loadout } {
  if (l.vessels.filter(x => x.kind === v.kind).length >= MAX_PER_KIND) return { ok: false, loadout: l }
  const id = `${v.kind}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`
  return { ok: true, loadout: { ...l, vessels: [...l.vessels, { ...v, id }] } }
}

// ── the store ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** M276 (Alex 11-29, his account: "the guns are stale"): a keeper who pressed the owner's 'All guns' (owner-grants lendAllGuns: `lent`
 *  set) holds every range gun AS OF THAT PRESS, so a gun shipped since (the Twins, M152 LIVE 11-29) was missing. On load such a
 *  loadout is topped up with every range gun it lacks, each added to `lent` too ('Take back' still removes exactly the lent).
 *  Nothing is equipped or removed; a keeper who never pressed it (no `lent`) is untouched. Pure. */
export function topUpLent(l: Loadout): Loadout {
  if (!l.lent?.length) return l
  const add = RANGE_GUNS.map(g => g.id).filter(id => !l.guns.includes(id))
  return add.length ? { ...l, guns: [...l.guns, ...add], lent: [...new Set([...l.lent, ...add])] } : l
}
export const LOADOUT_KEY = 'open.loadout.v1'
const subs = new Set<() => void>()
let cur: Loadout | null = null
const SERVER = newLoadout()
function load(): Loadout {
  try {
    const raw = JSON.parse(localStorage.getItem(keeperKey(LOADOUT_KEY)) ?? 'null') as Loadout | null
    if (raw && raw.v === 1 && Array.isArray(raw.guns)) {
      // a test-period save keeps up with new range guns
      if (OWN_ALL_RANGE_GUNS) for (const g of RANGE_GUNS) if (!raw.guns.includes(g.id)) raw.guns.push(g.id)
      // ★ 11-18: before Kael's chest existed every gun was owned as a TEST STAND-IN; that ownership is taken back once
      if (raw.kael === undefined) return { ...raw, guns: [STARTER_GUN], primary: null, secondary: STARTER_GUN, kael: false }
      // ★ 11-18 later: the Repeater is every keeper's starting gun; a keeper born between the two rulings is handed theirs
      if (!raw.guns.includes(STARTER_GUN)) return topUpLent({ ...raw, guns: [...raw.guns, STARTER_GUN], secondary: raw.secondary ?? STARTER_GUN })
      return topUpLent(raw)
    }
  } catch { /* private window */ }
  return newLoadout()
}
// node (tests): whatever setLoadout last set, else the empty default; the browser loads its save on first read
const get = () => { if (typeof window === 'undefined') return cur ?? SERVER; if (!cur) cur = load(); return cur }
export const getLoadout = get
/** tests: forget the cached loadout so the next read loads the save again (M276's load-path test) */
export const resetLoadoutCache = () => { cur = null }
export function setLoadout(next: Loadout) {
  cur = next
  try { localStorage.setItem(keeperKey(LOADOUT_KEY), JSON.stringify(next)) } catch { /* private window */ }
  subs.forEach(f => f())
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const server = () => SERVER
export const useLoadout = () => useSyncExternalStore(subscribe, get, server)
