// A FITTED SIGIL TUNES THE GUN IN HAND (BETA M93 s4, sprites lane). The sigil lives on Loadout.fit[gun].sigil (Idris cuts it,
// business/idris.ts); this is the one place the game turns it into the gun it fires: sigil.ts tuneGun over the gun's row, with
// the keeper's birth rune (a matching FIRST rune halves the reload's mana, canon). An untuned gun is returned as-is (same
// object), so every gun without a sigil plays exactly as before.
// ⚠ Applied: velocity, range, recoil, spread, handling (ADS move), reload time, fire rate, reload mana, and (s5) mobility:
//   gunMoveMult below = the drawn gun's moveMult, multiplied into the walker's speedMult while a gun is out (ather + continent
//   pages). Heat was dropped from the table (Alex 12-02, M93 s6: no gun has a heat model).
// ★ RELOAD MANA: the open world charges the flat M78 dial (vitals-economy ECON.reloadMana) for every gun; a range gun row's own
//   `reloadMana` is play3d's number and is NOT what a reload here costs (vitals-economy says so). So the sigil tunes the DIAL,
//   and the result rides a separate field, `reloadPay`, which payReload's callers read. The row's reloadMana is left alone.
import { sigilSlots, tuneGun, type Sigil, type TunableGun } from './sigil'
import { ECON } from './vitals-economy'
import { RANGE_GUNS } from './gunplay'
import type { Loadout } from './loadout'

/** a gun with its sigil's reload cost (open-world mana); absent = the M78 dial */
export type Armed = { reloadPay?: number }

/** the sigil on a gun, as sigil.ts reads it (empty when none has been set) */
export function sigilOf(l: Loadout, gunId: string): Sigil {
  const r = l.fit?.[gunId]?.sigil
  return { gunId, runes: Array.isArray(r) ? r.filter(x => typeof x === 'string') : [] }
}

const tunable = (g: object): g is TunableGun =>
  ['projSpeed', 'projLife', 'kickPitch', 'kickYaw', 'hipSpread', 'adsSpread', 'bloomPerShot', 'bloomMax', 'adsMove', 'reloadTime', 'fireCd']
    .every(k => typeof (g as Record<string, unknown>)[k] === 'number')

/** the gun as it fires with its fitted sigil. `g` untouched (same object) when the gun has no socket or no runes cut. */
export function armedGun<G extends { id: string }>(g: G, l: Loadout, birthRune?: string | null): G & Armed {
  const s = sigilOf(l, g.id)
  if (sigilSlots(g.id) < 1 || !s.runes.length || !tunable(g)) return g
  const own = (g as { reloadMana?: number }).reloadMana
  const t = tuneGun({ ...(g as G & TunableGun), reloadMana: reloadPayOf(g) }, s, birthRune)   // M369: a bolt action's row carries its own reloadPay
  return { ...t, reloadMana: own, reloadPay: t.reloadMana } as G & Armed
}
/** what one reload of this (armed) gun costs in open-world mana */
export const reloadPayOf = (g: object): number => (g as Armed).reloadPay ?? ECON.reloadMana
/** a short key that changes when the gun's sigil or the birth rune changes (for effect deps) */
export const sigilKey = (l: Loadout, gunId: string, birthRune?: string | null) => `${gunId}:${sigilOf(l, gunId).runes.join('.')}:${birthRune ?? ''}`

/** M93 s5: the drawn gun's sigil MOBILITY (sigil.ts moveMult, the canon table's Mobility / Weight effects): the keeper's
 *  ground-speed multiplier while this gun is out. 1 = no gun, an engine weapon, no socket, no sigil, or no mobility rune.
 *  The pages call it every frame, so the last answer is kept per sigilKey (a new cut or a new gun re-reads). */
let moveMemo = { key: '', mult: 1 }
export function gunMoveMult(l: Loadout, gunId: string | null | undefined, birthRune?: string | null): number {
  if (!gunId) return 1
  const key = sigilKey(l, gunId, birthRune)
  if (moveMemo.key === key) return moveMemo.mult
  const row = RANGE_GUNS.find(x => x.id === gunId)
  const g = row ? armedGun(row, l, birthRune) as { moveMult?: number } : null
  const mult = typeof g?.moveMult === 'number' && Number.isFinite(g.moveMult) ? g.moveMult : 1
  moveMemo = { key, mult }
  return mult
}

/** M369 (BETA M369 option B, Alex 12-02 "yes"): the drawn gun's sigil HANDLING in the open world. While the keeper is in the sights the
 *  walker's speed is multiplied by armed.adsMove / row.adsMove: the Handling rune's own change to the aimed move (x1.10 Enchant,
 *  x0.909 Stone), and EXACTLY 1 for a gun with no sigil, no Handling rune, no socket, or an engine weapon (zero change for an untuned
 *  gun: the open world never slowed an aimed gun by its row's adsMove, and B keeps that). Memoised per sigilKey like gunMoveMult. */
let adsMemo = { key: '', mult: 1 }
export function gunAdsHandling(l: Loadout, gunId: string | null | undefined, birthRune?: string | null): number {
  if (!gunId) return 1
  const key = sigilKey(l, gunId, birthRune)
  if (adsMemo.key === key) return adsMemo.mult
  const row = RANGE_GUNS.find(x => x.id === gunId)
  const g = row ? armedGun(row, l, birthRune) as { adsMove?: number } : null
  const r = row && typeof g?.adsMove === 'number' && row.adsMove > 0 ? g.adsMove / row.adsMove : 1
  const mult = Number.isFinite(r) && r > 0 ? r : 1
  adsMemo = { key, mult }
  return mult
}
