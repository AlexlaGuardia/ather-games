// ── BETA M404 s3: THE VISITING FARM, the Herb pad's one bed (the Glade, behind ?spine=1) ──────────────────────────────────
// The plot's Farm (farmroom.ts) keeps its beds in the GARDEN save (open.farm.v1) by the plot's ROOM ids, so opening the plot's
// FarmPanel on a pad would work the keeper's home beds. The Herb pad has its OWN bed instead: one bed (farming.ts Farm, beds = 1),
// saved in the pads save (glade-teach-pads.ts PadsSave.fm.herb), keyed to the PAD, never to a room id, never in open.farm.v1.
// Seeds come from the bag, the harvest goes straight to the bag (no store, no composter, no tap at a pad: the bed grows at
// base time, unarmed). Tess hands ONE seed once (if the bag holds no seed of any kind); the first real harvest = Mallow's done line.
// ★ THE TUTORIAL SHORTCUT (spine only, the pads exist only under ?spine=1): a seed planted BEFORE the pad's first harvest grows
// in PAD_LESSON_MS (20 s) instead of its crop's time (Goldleaf 5 min). The planting is flagged (`quick`); from the first harvest
// on, the pad's bed grows at the crop's own time. Done by scaling the bed's clock (padClock), so farming.ts plant / phaseOf /
// harvest run unchanged.
// PURE (no React, no three, no DOM). Run: npx tsx src/app/shimmer/open/ather/visit-farm.test.ts
import { newFarm, plant, harvest, growMs, phaseOf, parseGraded, seedId, CROPS, GRADES, type Farm, type Bed, type CropId, type Item } from './farming'
import { give, take, type Inv } from '../shared/inventory'
import type { PadsSave } from './glade-teach-pads'

export const PAD_BEDS = 1
export const PAD_SEED = seedId('goldleaf')           // the starter packet's own tier-1 seed (farmroom.ts STARTER), grade D
export const PAD_LESSON_MS = 20_000
export interface PadFarm { farm: Farm; /** the bed was planted before the first harvest: it grows in PAD_LESSON_MS */ quick?: boolean }

const okBed = (b: unknown): b is Bed => !!b && typeof b === 'object' && (b as Bed).crop in CROPS && GRADES.includes((b as Bed).grade) && Number.isFinite((b as Bed).plantedAt)
/** a saved pad farm, or null (junk = an empty bed, never a crash) */
export function parsePadFarm(raw: unknown): PadFarm | null {
  const o = raw as PadFarm | null
  if (!o || typeof o !== 'object' || !o.farm || !Array.isArray(o.farm.beds)) return null
  const beds = Array.from({ length: PAD_BEDS }, (_, i) => { const b = o.farm.beds[i]; return okBed(b) ? { crop: b.crop as CropId, grade: b.grade, plantedAt: b.plantedAt, watered: false } : null })
  return { farm: { beds, charge: 0 }, ...(o.quick === true ? { quick: true } : {}) }
}
export const padFarm = (s: PadsSave): PadFarm => s.fm?.herb ?? { farm: newFarm(PAD_BEDS) }
const withPadFarm = (s: PadsSave, f: PadFarm): PadsSave => ({ ...s, fm: { ...(s.fm ?? {}), herb: f } })

/** the bed's own clock: a quick (lesson) bed runs its crop's growth time in PAD_LESSON_MS */
export function padClock(f: PadFarm, now: number): number {
  const b = f.farm.beds[0]; if (!b || !f.quick) return now
  return b.plantedAt + (now - b.plantedAt) * (growMs(b, false) / PAD_LESSON_MS)
}
/** what the bed is doing: empty, growing (phase 0..2, ms left in real time), or ready */
export function padBed(f: PadFarm, now: number): { bed: Bed | null; phase: 0 | 1 | 2 | 3; msLeft: number } {
  const b = f.farm.beds[0]; if (!b) return { bed: null, phase: 0, msLeft: 0 }
  const total = f.quick ? PAD_LESSON_MS : growMs(b, false)
  return { bed: b, phase: phaseOf(b, padClock(f, now), false), msLeft: Math.max(0, b.plantedAt + total - now) }
}
/** the graded seeds in the bag (what the pad's bed can take) */
export const bagSeeds = (inv: Inv): Item[] => {
  const m = new Map<string, number>()
  for (const x of inv.slots) if (x && parseGraded(x.id)?.kind === 'seed') m.set(x.id, (m.get(x.id) ?? 0) + x.n)
  return [...m].map(([id, n]) => ({ id, n })).sort((a, b) => a.id.localeCompare(b.id))
}

/** Tess's hand: ONE seed, once (`handed` gets 'herb'), and only if the bag holds no seed and the bed is empty. */
export function handSeed(s: PadsSave, inv: Inv): { s: PadsSave; inv: Inv; gave: Item[] } {
  if ((s.handed ?? []).includes('herb') || bagSeeds(inv).length || padFarm(s).farm.beds[0]) return { s, inv, gave: [] }
  const g = give(inv, PAD_SEED, 1); if (g.left) return { s, inv, gave: [] }
  return { s: { ...s, handed: [...(s.handed ?? []), 'herb'] }, inv: g.inv, gave: [{ id: PAD_SEED, n: 1 }] }
}

export type PadMove = { ok: true; s: PadsSave; inv: Inv; say: string; fresh?: boolean } | { ok: false; why: string }
/** plant a bag seed in the pad's bed; before the first harvest the planting is quick (the tutorial shortcut) */
export function padPlant(s: PadsSave, inv: Inv, seed: string, now: number): PadMove {
  const f = padFarm(s), p = plant(f.farm, 0, seed, now)
  if (!p.ok) return { ok: false, why: p.why === 'bed taken' ? 'That bed is already planted.' : 'You cannot plant that.' }
  const bag = take(inv, seed, 1); if (!bag) return { ok: false, why: 'You have no such seed.' }
  const quick = !s.used.includes('herb')
  return { ok: true, s: withPadFarm(s, { farm: p.farm, ...(quick ? { quick } : {}) }), inv: bag, say: 'Planted.' }
}
/** harvest the ready bed: the crop and the seeds back go to the BAG (all or nothing: a full bag refuses, the bed stays ready).
 *  The pad's first harvest = `fresh` (the done line; `used` gets 'herb'). */
export function padHarvest(s: PadsSave, inv: Inv, now: number, rand: () => number): PadMove {
  const f = padFarm(s), h = harvest(f.farm, 0, padClock(f, now), rand)
  if (!h.ok) return { ok: false, why: h.why === 'not ready' ? 'Not ready yet.' : 'Nothing to harvest.' }
  let bag = inv
  for (const it of [...h.crops, ...h.seeds]) { const g = give(bag, it.id, it.n); if (g.left) return { ok: false, why: 'Your bag is full.' }; bag = g.inv }
  const fresh = !s.used.includes('herb')
  const n = withPadFarm(s, { farm: h.farm })
  const crop = h.crops[0], name = CROPS[parseGraded(crop.id)!.crop].name
  return { ok: true, s: fresh ? { ...n, used: [...n.used, 'herb'] } : n, inv: bag, say: `${crop.n} ${name} harvested`, ...(fresh ? { fresh } : {}) }
}
