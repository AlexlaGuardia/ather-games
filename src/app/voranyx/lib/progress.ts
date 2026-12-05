// VORANYX progress (M427 s5): skin unlocks by PEAK length + a daily play streak.
// Kept beside the best score in the same device-local store (localStorage, `voranyx.*` keys): an arcade
// score is not a Shimmer keeper key (keeper-local.test pins that), so these follow `voranyx.best`'s rules.
// Pure over a Storage-like object so the unit test can drive it without a browser.
import { SKINS, DEFAULT_SKIN, type SkinId } from './serpent'

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }

export const TOP_KEY = 'voranyx.top' // the highest peak length of any finished run (endless or daily)
export const SKIN_KEY = 'voranyx.skin' // the skin you picked
export const STREAK_KEY = 'voranyx.streak' // { last: 'YYYY-MM-DD' local, n }
const BEST_KEY = 'voranyx.best' // s1's endless best (a peak since s4): counts toward unlocks for old saves

// one skin per tier, the default always open. Order = the picker's order.
export const SKIN_TIERS: readonly { id: SkinId; need: number }[] = [
  { id: 'default', need: 0 },
  { id: 'banded', need: 1000 },
  { id: 'speckled', need: 2000 },
  { id: 'ringed', need: 3000 },
]

const num = (s: Store, k: string) => { try { return Math.max(0, +(s.getItem(k) || 0) || 0) } catch { return 0 } }

// the unlock measure: the best peak ever (an old save's endless best counts too)
export function loadTop(s: Store): number {
  return Math.max(num(s, TOP_KEY), num(s, BEST_KEY))
}
export function isUnlocked(id: string, top: number): boolean {
  const t = SKIN_TIERS.find((x) => x.id === id)
  return !!t && top >= t.need
}
export function unlockedSkins(top: number): SkinId[] {
  return SKIN_TIERS.filter((t) => top >= t.need).map((t) => t.id)
}
// a finished run's peak: raise the top, and say which skins this run opened (empty when none)
export function recordPeak(s: Store, peak: number): { top: number; opened: SkinId[] } {
  const before = loadTop(s)
  const top = Math.max(before, Math.floor(peak))
  try { if (top > num(s, TOP_KEY)) s.setItem(TOP_KEY, String(top)) } catch { /* unavailable */ }
  const opened = SKIN_TIERS.filter((t) => t.need > before && t.need <= top).map((t) => t.id)
  return { top, opened }
}

// the picked skin, only while it is unlocked (a locked or unknown pick falls back to the default)
export function loadSkin(s: Store): SkinId {
  let id: string | null = null
  try { id = s.getItem(SKIN_KEY) } catch { /* unavailable */ }
  return id && Object.prototype.hasOwnProperty.call(SKINS, id) && isUnlocked(id, loadTop(s)) ? (id as SkinId) : DEFAULT_SKIN
}
export function saveSkin(s: Store, id: SkinId): boolean {
  if (!isUnlocked(id, loadTop(s))) return false
  try { s.setItem(SKIN_KEY, id) } catch { return false }
  return true
}

// ── daily streak: consecutive LOCAL days with at least one finished run ─────────────────────────────────────
export function localDay(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
// whole calendar days from a to b (local 'YYYY-MM-DD'), DST-safe (built at noon UTC)
export function dayGap(a: string, b: string): number {
  const at = (k: string) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d, 12) }
  return Math.round((at(b) - at(a)) / 86400000)
}
interface Streak { last: string; n: number }
function readStreak(s: Store): Streak | null {
  try {
    const v = JSON.parse(s.getItem(STREAK_KEY) || 'null')
    return v && typeof v.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.last) && v.n >= 1 ? { last: v.last, n: Math.floor(v.n) } : null
  } catch { return null }
}
// the streak as it stands today: alive if the last run was today or yesterday, else 0
export function loadStreak(s: Store, today: string = localDay()): number {
  const v = readStreak(s)
  if (!v) return 0
  const g = dayGap(v.last, today)
  return g === 0 || g === 1 ? v.n : 0
}
// a run finished today: same day keeps it, the next day adds one, a missed day starts over at 1
export function recordRunDay(s: Store, today: string = localDay()): number {
  const v = readStreak(s)
  const g = v ? dayGap(v.last, today) : Infinity
  const n = v && g === 0 ? v.n : v && g === 1 ? v.n + 1 : 1
  try { s.setItem(STREAK_KEY, JSON.stringify({ last: today, n })) } catch { /* unavailable */ }
  return n
}
