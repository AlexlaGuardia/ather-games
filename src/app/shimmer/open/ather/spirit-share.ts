// ── BETA M259 s1 (play, 2026-11-28): A KEEPER'S SPIRITS, SEEN BY EVERYONE IN THE ATHER ─────────────────────────────────────
// Alex 11-28: "id like the spirits to be visible to all players as well in the ather they should be with you everywhere".
// Each keeper says WHAT walks with her (her follow trio, never the Mana'mal) over the party/zone socket's 'relay', ONE kind
// ('spirit.trio'), the held-gun way (held-gun.ts heldDue): on a CHANGE, when a NEW peer appears, and a 10 s keepalive. Nothing
// per frame: the others place her spirits round her synced position themselves (trailStep below), so the spirits cost no
// traffic while she walks. Remote spirits are LOOK-ONLY on the viewer: no fetch, no fight slot, no E pick, no formation.
// Which look: the SENDER resolves it (spirit-keeper-look.ts, with her own owner gates) and sends only the tiers she resolved
// (species; + element when she shows her second form; + branch when awakened). The viewer rebuilds that exact look with no
// gate of its own, so everyone sees what she sees (an evolved one shows evolved; the size dial lives in the look).
// ★ PURE (no React, no socket). Node test: spirit-share.test.ts.
import { AWAKENED_BRANCHES, SPECIES_NAMES, type AwakenedBranch, type Species } from '../../spirits/spirit'
import { keeperAwakenedLook } from './spirit-awaken'
import { keeperFormLook } from './spirit-public'
import { keeperSpiritLook } from './spirit-keeper-look'
import { SPIRIT_ELEMENTS, type SpiritElement, type SpiritLook } from './spirit-models'
import type { Pot } from './spirit-seeds'

export const TRIO_KIND = 'spirit.trio'
/** most spirits one keeper sends / one viewer draws for her (FOLLOW_MAX is 3) */
export const TRIO_MAX = 3
/** keepers whose spirits a viewer draws at once (the nearest), so a big party stays inside the phone budget */
export const TRIO_PEERS = 4

export type TrioEntry = { sp: Species; el?: SpiritElement; aw?: AwakenedBranch }

/** what one of MY following spirits looks like, as the tiers I resolved (null = no 3D model: she stays home, as in the Wilds) */
export function trioEntry(sp: Species | null | undefined, pot: Pot | undefined, owner: boolean): TrioEntry | null {
  if (!sp || !keeperSpiritLook(sp, pot, owner)) return null
  if (keeperAwakenedLook(sp, pot, owner)) return { sp, el: pot!.element, aw: pot!.awakened }
  if (pot?.bloomed && keeperFormLook(sp, pot.element as SpiritElement | undefined, owner)) return { sp, el: pot.element }
  return { sp }
}

/** the one string compared for "changed?" (heldDue's g) */
export const trioKey = (t: readonly TrioEntry[]): string => t.map(e => [e.sp, e.el ?? '', e.aw ?? ''].join('.')).join('|')

const SPECIES = new Set(Object.keys(SPECIES_NAMES))
/** what a peer said walks with her; undefined = junk (ignore it, keep what we had). An empty list = no spirits. */
export function decodeTrio(d: unknown): TrioEntry[] | undefined {
  const t = (d as { t?: unknown })?.t
  if (!Array.isArray(t) || t.length > TRIO_MAX) return undefined
  const out: TrioEntry[] = []
  for (const e of t) {
    const { sp, el, aw } = (e ?? {}) as { sp?: unknown; el?: unknown; aw?: unknown }
    if (typeof sp !== 'string' || !SPECIES.has(sp)) return undefined
    if (el !== undefined && !(SPIRIT_ELEMENTS as readonly unknown[]).includes(el)) return undefined
    if (aw !== undefined && !(AWAKENED_BRANCHES as readonly unknown[]).includes(aw)) return undefined
    out.push({ sp: sp as Species, ...(el ? { el: el as SpiritElement } : {}), ...(aw ? { aw: aw as AwakenedBranch } : {}) })
  }
  return out
}

/** the look a peer's entry draws (her own resolved tiers, no gate here: she already applied hers) */
export function remoteLook(e: TrioEntry): SpiritLook | null {
  return keeperSpiritLook(e.sp, { seed: '' as Pot['seed'], at: 0, bloomed: true, element: e.el, awakened: e.aw }, true)
}

// ── where she walks on the viewer's screen: a place behind the keeper, eased toward, never through a message ──
/** keeper pose as synced (yaw as the sender's: her BACK is +(sin yaw, cos yaw), the Wilds walkers' set-down) */
export type KeeperPose = { x: number; z: number; yaw: number }
export type TrailState = { x: number; z: number; yaw: number; v: number; fresh: boolean }
export const newTrail = (): TrailState => ({ x: 0, z: 0, yaw: 0, v: 0, fresh: true })
const SPREAD = [0, -0.75, 0.75]
/** spirit i of n's spot round the keeper: behind her, fanned, further out for a bigger body (r = her body radius) */
export function trailSlot(k: KeeperPose, i: number, r: number): { x: number; z: number } {
  const a = SPREAD[i % SPREAD.length], d = 1.5 + 2 * r + (i >= SPREAD.length ? 1.2 : 0)
  const bx = Math.sin(k.yaw), bz = Math.cos(k.yaw)
  return { x: k.x + (bx * Math.cos(a) - bz * Math.sin(a)) * d, z: k.z + (bx * Math.sin(a) + bz * Math.cos(a)) * d }
}
/** left this far from her spot (a waymark, a zone change, a fresh join) she is set down there at once */
export const TRAIL_SNAP = 20
const TRAIL_K = 2.4, TRAIL_VMAX = 7, TRAIL_STILL = 0.25, TURN_K = 8
/** one frame: ease toward the spot (faster the further behind), face where she goes; standing, face the keeper */
export function trailStep(s: TrailState, slot: { x: number; z: number }, k: KeeperPose, dt: number): TrailState {
  const dx = slot.x - s.x, dz = slot.z - s.z, d = Math.hypot(dx, dz)
  if (s.fresh || d > TRAIL_SNAP) return { x: slot.x, z: slot.z, yaw: Math.atan2(k.x - slot.x, k.z - slot.z), v: 0, fresh: false }
  const want = d < TRAIL_STILL ? 0 : Math.min(TRAIL_VMAX, (d - TRAIL_STILL * 0.5) * TRAIL_K)
  const v = s.v + (want - s.v) * (1 - Math.exp(-dt * 6)), step = Math.min(d, v * dt)
  const x = d > 1e-6 ? s.x + (dx / d) * step : s.x, z = d > 1e-6 ? s.z + (dz / d) * step : s.z
  const face = v > 0.3 && d > 1e-6 ? Math.atan2(dx, dz) : Math.atan2(k.x - x, k.z - z)
  let dy = face - s.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy))
  return { x, z, yaw: s.yaw + dy * Math.min(1, dt * TURN_K), v, fresh: false }
}
/** the clip her speed asks for (m/s, scaled by her height so a big form walks where a small one trots) */
export const trailClip = (v: number, h: number): 'idle' | 'walk' | 'run' => (v < 0.2 ? 'idle' : v < Math.max(1.6, h * 2.2) ? 'walk' : 'run')
