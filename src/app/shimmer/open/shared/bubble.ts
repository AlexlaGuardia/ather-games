// BETA M451 THRESHOLD = AN INSTANT BUBBLE (Alex 12-05; canon AMENDED athernyx 72588d8, card lark 12-05j SIGNED MAIN):
// "A bubble of mana skin thrown around one keeper: the ally under your aim, or you when nobody is. It is not solid. It takes the
// hits meant for the one inside until its time or its strength runs out."
//   - the pick: the chord mate whose body the crosshair is on (aim-pick.ts aimMiss, PICK_CONE) within `range` m of the caster's
//     feet, nearest the crosshair; nobody = the caster
//   - ONE bubble per caster: a recast moves it (the old one goes, everywhere)
//   - not solid: nothing collides with it; it only stands between a blow and the one inside (combat.ts hurtKeeper drains it first)
//   - it ends on its time (`until`) or when its strength (`hp`) is spent
// CHORD (the open-world socket relay, as Mend's orbs, M434):
//   PUT_KIND 'bubble.put' { w, hp, s }  the caster tells the room its bubble is on keeper `w` (hp = strength, s = seconds LEFT, never a
//                                       clock time: each keeper lays its copy on its own clock). Replaces that caster's bubble.
//   POP_KIND 'bubble.pop' { c }         the WEARER says caster `c`'s bubble on them is spent: it goes for everyone.
// AUTHORITY = the wearer for its strength (the blows land on the wearer's own sim); the caster for where it is.
// ★ M452 (mana skin -40% vs mana damage, not built here): absorbBubble takes a `share` (the part of a blow the skin may take, 1 = all),
// so the rule lands as one argument at the call site without touching this file's state.
// PURE (no react, no three, no socket): bubble.test.ts.
import { aimMiss, PICK_CONE } from './aim-pick'

export const BUBBLE_MOVE = 'threshold'
export const PUT_KIND = 'bubble.put', POP_KIND = 'bubble.pop'
/** the body the crosshair has to touch: a standing keeper's capsule (m) */
export const BUBBLE_BODY = { r: 0.5, h: 1.8 }
/** the bench bounds of the three knobs (move-fx.ts bubbleSecs / bubbleHp / bubbleRange) */
export const BUBBLE_SECS = { min: 1, max: 30, step: 0.5 } as const
export const BUBBLE_HP = { min: 5, max: 200, step: 1 } as const
export const BUBBLE_RANGE = { min: 2, max: 30, step: 0.5 } as const

export interface Bubble { caster: string; wearer: string; hp: number; max: number; until: number }
export interface BubbleState { bubbles: Map<string, Bubble> }
export const freshBubbles = (): BubbleState => ({ bubbles: new Map() })

type V3 = { readonly x: number; readonly y: number; readonly z: number }
export interface Mate { id: string; x: number; y: number; z: number }

/** Who the bubble goes on: the mate under the crosshair within `range` m of `from` (the caster's feet; a mate's nearest side), the one
 *  nearest the crosshair; nobody = `self`. `dir` = the camera's forward, unit length. */
export function pickWearer(mates: readonly Mate[], eye: V3, dir: V3, from: { x: number; z: number }, range: number, self: string): string {
  let best: string | null = null, bestMiss = Infinity
  const far = range + Math.hypot(eye.x - from.x, eye.z - from.z) + 2
  for (const m of mates) {
    if (m.id === self || Math.hypot(m.x - from.x, m.z - from.z) - BUBBLE_BODY.r > range) continue
    const a = aimMiss({ x: m.x, z: m.z, y0: m.y, y1: m.y + BUBBLE_BODY.h, r: BUBBLE_BODY.r }, eye, dir, far)
    if (!a || a.miss > PICK_CONE) continue
    if (a.miss < bestMiss) { bestMiss = a.miss; best = m.id }
  }
  return best ?? self
}

/** A caster's bubble goes on `wearer`: whatever bubble that caster had out is gone (one at a time). Returns the new one. */
export function putBubble(st: BubbleState, caster: string, wearer: string, hp: number, secs: number, now: number): Bubble {
  const b: Bubble = { caster, wearer, hp, max: hp, until: now + secs }
  st.bubbles.set(caster, b)
  return b
}

/** the bubbles still up. Timed-out ones are dropped from the state; a SPENT one (hp 0) is not listed but stays in the state until
 *  its wearer has told the room (takeSpent): a reader here must never swallow the break before the wearer's frame says it. */
export function liveBubbles(st: BubbleState, now: number): Bubble[] {
  for (const [k, b] of st.bubbles) if (b.until <= now) st.bubbles.delete(k)
  return [...st.bubbles.values()].filter(b => b.hp > 0)
}
/** the bubbles around `wearer` spent since the last call: taken out of the state (the wearer then relays a pop for each caster) */
export function takeSpent(st: BubbleState, wearer: string): Bubble[] {
  const out: Bubble[] = []
  for (const [k, b] of st.bubbles) if (b.wearer === wearer && b.hp <= 0) { st.bubbles.delete(k); out.push(b) }
  return out
}

/** the bubble holding `wearer` right now (the strongest, when two casters wrapped the same keeper), or null */
export function wornBy(st: BubbleState, wearer: string, now: number): Bubble | null {
  let best: Bubble | null = null
  for (const b of liveBubbles(st, now)) if (b.wearer === wearer && (!best || b.hp > best.hp)) best = b
  return best
}

/** THE one way a blow meets a bubble: it takes what it can of `cost` (x `share`, M452's hook; 1 = all of it) out of its strength.
 *  Returns what it absorbed, what is left for the next layer / health, and whether it broke on this blow. */
export function absorbBubble(b: Bubble, cost: number, share = 1): { absorbed: number; rest: number; popped: boolean } {
  if (!(cost > 0) || b.hp <= 0) return { absorbed: 0, rest: Math.max(0, cost), popped: false }
  const absorbed = Math.min(b.hp, cost * Math.max(0, Math.min(1, share)))
  b.hp -= absorbed
  const popped = b.hp <= 1e-6
  if (popped) b.hp = 0
  return { absorbed, rest: cost - absorbed, popped }
}

/** the wearer's word: caster `c`'s bubble is spent. Gone here (true) or was already (false). */
export function dropBubble(st: BubbleState, caster: string): boolean { return st.bubbles.delete(caster) }

/** how solid a bubble is drawn: 1 while up, down to 0 across its last `fade` s */
export const bubbleAlpha = (b: Bubble, now: number, fade = 0.5) => Math.max(0, Math.min(1, (b.until - now) / fade))

// ── the wire ──
const r2 = (v: number) => Math.round(v * 100) / 100
const num = (v: unknown, lo: number, hi: number): number | null => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null
const id = (v: unknown): string | null => typeof v === 'string' && v.length > 0 && v.length <= 80 ? v : null
export interface PutMsg { w: string; hp: number; s: number }
export const encodePut = (b: Bubble, now: number): PutMsg => ({ w: b.wearer, hp: r2(b.hp), s: r2(Math.max(0, b.until - now)) })
/** a heard 'bubble.put' laid on THIS keeper's clock; null = a bad record (ignored) */
export function decodePut(data: unknown, from: string, now: number): Bubble | null {
  const d = data as Partial<PutMsg> | null
  if (!d || typeof d !== 'object' || !id(from)) return null
  const w = id(d.w), hp = num(d.hp, 0.01, BUBBLE_HP.max), s = num(d.s, 0.01, BUBBLE_SECS.max)
  if (w === null || hp === null || s === null) return null
  return { caster: from, wearer: w, hp, max: hp, until: now + s }
}
/** a heard put replaces that caster's bubble (one at a time, on every keeper's copy too) */
export function hearPut(st: BubbleState, b: Bubble) { st.bubbles.set(b.caster, b) }
export const casterOf = (data: unknown): string | null => id((data as { c?: unknown } | null)?.c)
