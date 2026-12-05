// BETA M399 s3: the keeper's CLEARED settlements (settlement-gates.ts withCleared): the ids whose Hollows this keeper has cleared,
// so their gates are open. Per keeper (KEEPER_KEY_SPECS), every keeper (not owner-only); rides keeper swaps and the cloud save.
import { keeperKey } from '@/lib/keeper-local'

export const GATES_KEY = 'open.gates.v1'
const ID = /^s\d+-\d+$/

/** a stored value -> the list (junk dropped, sorted, unique) */
export function parseCleared(v: unknown): string[] {
  const l = v && typeof v === 'object' && Array.isArray((v as { cleared?: unknown }).cleared) ? (v as { cleared: unknown[] }).cleared : []
  return [...new Set(l.filter((x): x is string => typeof x === 'string' && ID.test(x)))].sort()
}
export function loadCleared(): string[] {
  try { return parseCleared(JSON.parse(localStorage.getItem(keeperKey(GATES_KEY)) ?? 'null')) } catch { return [] }
}
export function saveCleared(cleared: readonly string[]) {
  try { localStorage.setItem(keeperKey(GATES_KEY), JSON.stringify({ v: 1, cleared })) } catch { /* private window */ }
}
