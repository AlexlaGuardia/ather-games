// VORANYX size tiers (M556 s1, Alex 12-11: "seeing a 3k+ worm should look impressive"). A serpent's LENGTH (its mass)
// earns visible upgrades at 1k / 2k / 3k: body, glow, crest; from 2k an aura + a trail only big worms have; past 3k its
// crest starts stacking like the Ancient's (one more shed rim per 500 of length), so you grow toward it.
// Pure data: serpent-draw.ts reads a SizeTier and draws it. Below 1k there is no tier (null) = the draw is unchanged.
// Canon guards (Magii #25645): never the Ancient's sleep pulse (nothing here breathes or travels) or its eye peek (eyes
// untouched); no colour bands by size (a tier only ever uses the serpent's own glow / crest colour). Voranyx are SOLID
// and glow from within (6da3832): the aura is light AROUND an opaque body, never a see-through body.

export const TIER_AT = [1000, 2000, 3000] as const
export const STACK_STEP = 500 // past 3k: one more stacked crest rim per this much length
export const STACK_BASE = 2 // rims at exactly 3k
export const GROW_SPAN = 2000 // s4: past 3k the tier-3 features keep growing over this much length (to the 5000 life cap)
export const STACK_MAX = 12 // the Ancient wears 16: a player grows toward it, never all the way by length alone

export interface SizeTier {
  tier: 1 | 2 | 3
  glow: number // the extra halo stroke round the body: width in body widths (0 = none)
  sheen: number // 0..1 a pale line of light down the spine (the body upgrade)
  crestAdd: number // crest fins added per side
  crestLen: number // crest fin length multiplier
  aura: number // strength of the soft light round the front of the body (1 at 2k, up to 1.25 at the 5000 cap) [2k+]
  auraR: number // s4: how far the aura's light reaches from the spine, in body widths (fades to 0 there) [2k+]
  trail: number // motes shed off the tail [2k+] (0 = none)
  core: number // 0..1 a steady inner light down the spine [3k+]
  stack: number // stacked crest rims behind the crest [3k+] (0 = none)
  tailRays: number // tail rays added
}

export function sizeTier(mass: number | null | undefined): SizeTier | null {
  const m = mass ?? 0
  if (!(m >= TIER_AT[0])) return null
  if (m < TIER_AT[1]) return { tier: 1, glow: 2.1, sheen: 0.5, crestAdd: 1, crestLen: 1.2, aura: 0, auraR: 0, trail: 0, core: 0, stack: 0, tailRays: 0 }
  if (m < TIER_AT[2]) return { tier: 2, glow: 2.4, sheen: 0.65, crestAdd: 2, crestLen: 1.35, aura: 1, auraR: 1.45, trail: 14, core: 0, stack: 0, tailRays: 1 }
  // s4 (review: 5000 barely stepped up from 4000 but for the crest): past 3k every tier-3 feature keeps growing to the
  // life cap (5000 = g 1): the core brightens + widens, the crest fins lengthen, more tail rays, more motes; the aura
  // stays NARROW (it greyed the scene at 3k+) and only brightens a little
  const g = Math.min(1, (m - TIER_AT[2]) / GROW_SPAN)
  return {
    tier: 3, glow: 2.6, sheen: 0.75, crestAdd: 2, crestLen: 1.45 + 0.25 * g, aura: 1 + 0.25 * g, auraR: 1.2, trail: 22 + Math.round(14 * g), core: 0.6 + 0.4 * g,
    stack: Math.min(STACK_MAX, STACK_BASE + Math.floor((m - TIER_AT[2]) / STACK_STEP)), tailRays: 2 + Math.floor(2 * g),
  }
}

// the feature names a tier draws (the probe + tests read them): what serpent-draw pushes into `feats`
export function tierFeatures(s: SizeTier | null): string[] {
  if (!s) return []
  const f = [`tier${s.tier}`, 'glow', 'sheen', `crest+${s.crestAdd}`]
  if (s.aura > 0) f.push('aura')
  if (s.trail > 0) f.push('trail')
  if (s.core > 0) f.push('core')
  if (s.stack > 0) f.push(`stack${s.stack}`)
  return f
}
