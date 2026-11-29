// BETA M304 s1: THE ASSET LEDGER (Alex 11-29: "so many little things... hard to keep track of"). One entry per asset in
// assets-ledger.json; the owner page /shimmer/dev/assets shows counts and flips a status through /shimmer/save-asset-status.
// Audio is NOT in the ledger: the page reads sounds.json live. Derived entries (spirit lines, spirit icons, Mana'mals vs canon,
// tree models) are re-checked against disk by assets-ledger.test.ts.
// ★ PURE (the route, the page and the test share it). Run: npx tsx src/app/shimmer/open/shared/assets-ledger.test.ts
import LEDGER_JSON from './assets-ledger.json'

export const ASSET_AREAS = ['spirits', 'manamals', 'npcs', 'world', 'buildings', 'items-icons', 'guns-tools', 'animation', 'vfx', 'text'] as const
export type AssetArea = (typeof ASSET_AREAS)[number]
export const ASSET_STATUSES = ['needed', 'placeholder', 'art-locked', 'review', 'done'] as const
export type AssetStatus = (typeof ASSET_STATUSES)[number]
export type AssetEntry = { id: string; area: AssetArea; name: string; status: AssetStatus; first30: boolean; row: string | null; note: string }

export const LEDGER = LEDGER_JSON as AssetEntry[]

export const isArea = (a: unknown): a is AssetArea => typeof a === 'string' && (ASSET_AREAS as readonly string[]).includes(a)
export const isStatus = (s: unknown): s is AssetStatus => typeof s === 'string' && (ASSET_STATUSES as readonly string[]).includes(s)

export type AreaCount = { area: string; total: number } & Record<AssetStatus, number>

/** per-area counts by status, in ASSET_AREAS order, plus a TOTAL row last */
export function ledgerCounts(rows: readonly AssetEntry[]): AreaCount[] {
  const zero = (area: string): AreaCount => ({ area, total: 0, needed: 0, placeholder: 0, 'art-locked': 0, review: 0, done: 0 })
  const by = new Map<string, AreaCount>(ASSET_AREAS.map(a => [a, zero(a)])), all = zero('TOTAL')
  for (const r of rows) { const c = by.get(r.area); if (!c || !isStatus(r.status)) continue; c[r.status]++; c.total++; all[r.status]++; all.total++ }
  return [...by.values(), all]
}

/** set one entry's status (and note); null = unknown id. Returns a NEW array (the route writes it). */
export function setStatus(rows: readonly AssetEntry[], id: string, status: AssetStatus, note?: string): AssetEntry[] | null {
  if (!rows.some(r => r.id === id)) return null
  return rows.map(r => (r.id === id ? { ...r, status, ...(typeof note === 'string' ? { note: note.slice(0, 300) } : {}) } : r))
}

/** the ledger file's exact on-disk form (a flip and its flip-back leave the file byte-identical) */
export const ledgerText = (rows: readonly AssetEntry[]) => JSON.stringify(rows, null, 1) + '\n'

export const rowUrl = (row: string) => `https://github.com/AlexlaGuardia/ather-games/blob/master/board/rows/${row}.md`
