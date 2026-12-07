// Lark batch 12-07a, SIGNED all MAIN (Alex 12-07, athernyx 8a2753b): the arcade cabinet lines, word for word.
// CANON/game/shimmer-lines-batch-2026-12-07a.md §1-3. lines-1207a.test.ts reads the canon file and holds each string to it.

/** §1 Dewdrop: the HUD counter noun (rendered as `warren {n}`) and the between-warrens canvas banner */
export const DEWDROP_LEVEL_LABEL = 'warren'
export const dewdropLevelBanner = (n: number) => `WARREN ${n}`

/** §2a Gravitar: the shield readout. Lit = `◆ shield`, down = `◇ shield {r}/{cost}` */
export const GRAVITAR_SHIELD_LIT = '◆ shield'
export const gravitarShieldDown = (recharge: number | string, cost?: number) => `◇ shield ${cost === undefined ? recharge : `${recharge}/${cost}`}`

/** §2b Gravitar: the desk side panel's first best row */
export const GRAVITAR_PANEL_ENDLESS = 'endless'

/** §3 Driftling: the end-card run summary's lead + tail, keyed on the TIER (never the name).
 *  Returns the words before the accented name, the name, and the words after it (the `· {Branch}-line` tail stays the page's). */
export function driftlingSummary(tier: number, startTier: number, tierName: string, eaten: string | number): { lead: string; name: string; tail: string } {
  if (tier === startTier) return { lead: 'still a', name: tierName, tail: Number(String(eaten).replace(/,/g, '')) === 0 ? 'never fed' : `ate ${eaten}` }
  return { lead: 'became', name: tierName, tail: `ate ${eaten}` }
}
