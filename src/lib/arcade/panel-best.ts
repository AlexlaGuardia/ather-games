// M482: the side-panel FILL (the default on every side cabinet since M482 s2; the ?panel=fill preview gate is gone)
// shows each cabinet's own best, the same numbers its ready / end card shows. No copies of storage keys here: every
// loader calls the game's OWN load function, lazily (a dynamic import, so a cabinet only pulls its own game's lib,
// and only when the panel mounts).

import { loadDailyBest } from './daily'
import { GRAVITAR_PANEL_ENDLESS } from './lines-1207a' // lark 12-07a §2b (signed)

export type BestRow = { label: string; value: number; unit?: string }
type Spec = {
  /** the endless / free-play best, from the game's own lib; label = the word the game's card uses */
  endless?: { label: string; unit?: string; load: () => Promise<number> }
  /** the game has a daily mode (its best = loadDailyBest(id), as the page's own daily line reads it) */
  daily?: boolean
  /** the game has a daily board (renders <DailyLeaderboard>), so the panel shows today's top 3 */
  board?: boolean
}

export const PANEL_BEST: Record<string, Spec> = {
  atherdash: { endless: { label: 'endless', load: () => import('@/app/atherdash/lib/atherdash').then((m) => m.loadHiScore()) }, daily: true, board: true },
  dewdrop: { endless: { label: 'endless', load: () => import('@/app/dewdrop/lib/dewdrop').then((m) => m.loadBest()) }, daily: true, board: true },
  driftling: { endless: { label: 'endless', load: () => import('@/app/driftling/lib/driftling').then((m) => m.loadBest()) }, daily: true, board: true },
  gravitar: { endless: { label: GRAVITAR_PANEL_ENDLESS, load: () => import('@/app/gravitar/lib/gravitar').then((m) => m.loadBest()) }, daily: true, board: true },
  lucernyx: { endless: { label: 'best', unit: 'wins', load: () => import('@/app/lucernyx/lib/lucernyx').then((m) => m.loadWins()) } },
  rekindle: { board: true },
  seedfall: { endless: { label: 'garden', load: () => import('@/app/seedfall/lib/seedfall').then((m) => m.loadGarden().planted) }, daily: true, board: true },
  squall: { endless: { label: 'endless', load: () => import('@/app/squall/lib/squall').then((m) => m.loadBest()) }, daily: true, board: true },
  updraft: { endless: { label: 'endless', load: () => import('@/app/updraft/lib/updraft').then((m) => m.loadHiScore()) }, daily: true, board: true },
  vault: { endless: { label: 'endless', load: () => import('@/app/vault/lib/vault').then((m) => m.loadBest()) }, daily: true, board: true },
  voranyx: { endless: { label: 'endless', load: () => import('@/app/voranyx/lib/voranyx').then((m) => m.loadBest()) }, daily: true, board: true },
  ward: { endless: { label: 'endless', load: () => import('@/app/ward/lib/ward').then((m) => m.loadHiScore()) }, daily: true, board: true },
}

/** The best rows for one cabinet (endless first, then daily), [] for a game with none. Never throws. */
export async function loadPanelBest(gameId: string, dailyNumber: number): Promise<BestRow[]> {
  const s = PANEL_BEST[gameId]
  if (!s) return []
  const rows: BestRow[] = []
  if (s.endless) {
    let v = 0
    try { v = await s.endless.load() } catch {}
    rows.push({ label: s.endless.label, value: Math.max(0, v || 0), unit: s.endless.unit })
  }
  if (s.daily) rows.push({ label: `daily #${dailyNumber}`, value: loadDailyBest(gameId) })
  return rows
}

/** Today's top 3 for the preview: entries whose name starts "jin-check" (our own check runs) are hidden here only. */
export function previewTop3<T extends { name: string }>(top: T[]): T[] {
  return top.filter((e) => !/^jin-check/i.test(e.name || '')).slice(0, 3)
}
