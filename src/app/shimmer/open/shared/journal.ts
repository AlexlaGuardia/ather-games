// THE JOURNAL = KAEL'S LEDGER (CANON game/ather-rework-2026-11.md › §7½, RULED 11-15): his ship-repair work list, some
// lines struck, some open; every open line is a mission; the keeper's own entries go beneath his. The UI and the flow
// are Jin's; THE LINES THEMSELVES (Kael's hand, his margins) ARE LARK'S, Alex signs. Until lark writes them, Kael's
// page holds no lines and every entry here is a neutral system line the game posts (the keeper's own entries).
//
// Systems POST entries by source (a page posts what its world knows: the nearest infected node, the gun shop, a
// contract); the journal keeps the one the player made ACTIVE and, per entry, whether its WAYMARK (compass + beacon)
// and its TRAIL (the ground line) show. Alex 11-15: "toggle way point markers and quest trails as well as set their
// active quest". Pure + store; the choices persist per viewer.

import { useSyncExternalStore } from 'react'
import { gardenKey } from '@/lib/keeper-local'

export type Zone = 'continent' | 'ather' | 'wilds' | 'glade'   // 'glade' = the closed Moonwell Glade (ather/glade-cluster.ts, M67)
export interface JournalEntry {
  id: string
  /** short, the line on the page */
  title: string
  /** the situation, shown when the line is opened */
  note: string
  /** where it points (null = nowhere to go yet) */
  where: { zone: Zone; x: number; z: number } | null
  /** M146: more spots the same line points at now (First Steps: every friend not yet heard, the gate AND the settlement) */
  also?: { zone: Zone; x: number; z: number }[]
  /** whose line: 'kael' (his page, lark's words) or 'keeper' (the keeper's own entries) */
  hand: 'kael' | 'keeper'
  struck?: boolean
  /** M498 s4: the page's final line, drawn beneath every other (struck ones too), e.g. Kael's gift under the struck charge line */
  last?: boolean
  /** M498 s5 (Alex 12-07): not a waypoint, so the opened line never says "Nowhere to point yet." (Kael's gift) */
  notAPlace?: boolean
}
export interface JournalPrefs { v: 1; active: string | null; marker: Record<string, boolean>; trail: Record<string, boolean>
  /** true once the player has picked (or cleared) an active entry themselves; until then the game picks for them */
  chosen?: boolean }
/** THE NEXT STEP IS TOLD (BETA M4, 11-16). A new keeper has never opened the journal, so nothing was active and the world
 *  pointed nowhere. Until the player chooses, the open first errand IS the active line (beacon + trail on, Greg first). */
export const DEFAULT_ACTIVE = 'errand'
export function withDefault(p: JournalPrefs, entries: JournalEntry[]): JournalPrefs {
  // M146: First Steps is the one open line: it leads unless the player picked a line that is still open (or cleared it)
  const fs = entries.some(e => e.id === 'first-steps')
  if (fs && p.active !== null && !entries.some(e => e.id === p.active && !e.struck)) return { ...p, active: 'first-steps' }
  if (p.chosen || p.active) return p
  if (fs) return { ...p, active: 'first-steps' }
  return entries.some(e => e.id === DEFAULT_ACTIVE && !e.struck) ? { ...p, active: DEFAULT_ACTIVE } : p
}

const bySource = new Map<string, JournalEntry[]>()
let prefs: JournalPrefs | null = null
const KEY = 'open.journal.v1'
const subs = new Set<() => void>()
let snap: { entries: JournalEntry[]; prefs: JournalPrefs } = { entries: [], prefs: { v: 1, active: null, marker: {}, trail: {} } }
const SERVER = snap

function loadPrefs(): JournalPrefs {
  try { const p = JSON.parse(localStorage.getItem(gardenKey(KEY)) ?? 'null') as JournalPrefs | null; if (p && p.v === 1) return p } catch { /* private */ }
  return { v: 1, active: null, marker: {}, trail: {} }
}
/** M251 s2 (tut-guide.ts): while the tutorial's script runs, the journal shows ONE source (First Steps) and the world points only
 *  where the director says: no pins, and the trail only on a trail beat. null = no hold (every source, as ever).
 *  ★ M350 (Alex 12-01: testers got lost, "we need the '!' and the compass to mark them"): `mark` = the director's '!' spot (a bang
 *  or trail beat); it rides the compass as the ONE active (glaring) mark. No mark on talk / dial / arrow / cutscene beats. */
let hold: { source: string; /** a title for the held mark over the source's (M402: act 5 = QUEST_T5_TITLE) */ title?: string; trail: { zone: Zone; x: number; z: number } | null; mark?: { zone: Zone; x: number; z: number } | null } | null = null
export function holdJournal(h: typeof hold) { hold = h; emit() }
function emit() {
  if (!prefs) prefs = typeof window === 'undefined' ? SERVER.prefs : loadPrefs()
  const entries = hold ? [...(bySource.get(hold.source) ?? [])] : [...bySource.values()].flat()
  snap = { entries, prefs: withDefault(prefs, entries) }
  if (typeof window !== 'undefined') (window as unknown as { __journal?: () => typeof snap }).__journal = () => snap   // checks' READ-only probe (trail-check)
  subs.forEach(f => f())
}
const near = (a: { zone: Zone; x: number; z: number }, b: { zone: Zone; x: number; z: number }) => a.zone === b.zone && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.z - b.z) < 0.5
const same = (a: JournalEntry[], b: JournalEntry[]) =>
  a.length === b.length && a.every((e, i) => { const f = b[i]; return e.id === f.id && e.title === f.title && e.note === f.note && !!e.struck === !!f.struck
    && (e.where === f.where || (!!e.where && !!f.where && near(e.where, f.where)))
    && (e.also?.length ?? 0) === (f.also?.length ?? 0) && (e.also ?? []).every((w, k) => near(w, f.also![k])) })

/** A system replaces its own lines (call it whenever what it knows changes; unchanged posts are free). */
export function postEntries(source: string, entries: JournalEntry[]) {
  const was = bySource.get(source)
  if (same(was ?? [], entries)) return
  bySource.set(source, entries)
  emit()
  if (was && newlyStruck(was, entries).length) doneSubs.forEach(f => f())   // M339: a source's FIRST post (a load) is never a 'done'
}
/** M339: the ids an update strikes (open before, struck now). Pure. */
export const newlyStruck = (was: readonly JournalEntry[], now: readonly JournalEntry[]) =>
  now.filter(e => e.struck && was.some(w => w.id === e.id && !w.struck)).map(e => e.id)
const doneSubs = new Set<() => void>()
/** M339: run f when a journal line is struck (the quest-done sound, game-hud.tsx). Returns the unsubscribe. */
export function onQuestDone(f: () => void) { doneSubs.add(f); return () => { doneSubs.delete(f) } }
export function setPrefs(fn: (p: JournalPrefs) => JournalPrefs) {
  if (!prefs) prefs = loadPrefs()
  prefs = fn(prefs)
  try { localStorage.setItem(gardenKey(KEY), JSON.stringify(prefs)) } catch { /* private */ }
  emit()
}
/** Make an entry the active one (or clear it). The active entry's waymark and trail default ON. */
export const setActive = (id: string | null) => setPrefs(p => ({ ...p, active: id, chosen: true }))
// a toggle flips what the player SEES, which includes the default-active errand
export const toggleMarker = (id: string) => setPrefs(p => ({ ...p, marker: { ...p.marker, [id]: !markerOn(withDefault(p, snap.entries), id) } }))
export const toggleTrail = (id: string) => setPrefs(p => ({ ...p, trail: { ...p.trail, [id]: !trailOn(withDefault(p, snap.entries), id) } }))
/** Defaults: the active entry shows both; any other shows neither until toggled. */
export const markerOn = (p: JournalPrefs, id: string) => p.marker[id] ?? p.active === id
export const trailOn = (p: JournalPrefs, id: string) => p.trail[id] ?? p.active === id

export function getJournal() { if (!prefs && typeof window !== 'undefined') emit(); return snap }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const server = () => SERVER
export const useJournal = () => useSyncExternalStore(subscribe, getJournal, server)

/** What the world should point at, in this zone: every entry with its marker on, and the trailed ones. */
export function guides(zone: Zone) {
  if (hold) {   // M251 s2 + M350: the director's one mark (compass) and its trail, in this zone
    const tr = hold.trail, mk = hold.mark, title = hold.title ?? bySource.get(hold.source)?.[0]?.title ?? ''
    return { markers: mk && mk.zone === zone ? [{ id: hold.source, title, x: mk.x, z: mk.z, active: true }] : [] as { id: string; title: string; x: number; z: number; active: boolean }[],
      trails: tr && tr.zone === zone ? [{ id: hold.source, x: tr.x, z: tr.z, active: true }] : [] }
  }
  const { entries, prefs: p } = getJournal()
  // one line may point at several spots (M146 `also`): each is a mark of its own; only the first is the routed (active) trail
  const here = entries.filter(e => !e.struck).flatMap(e => [...(e.where ? [e.where] : []), ...(e.also ?? [])].filter(w => w.zone === zone).map((w, k) => ({ e, w, k })))
  return {
    markers: here.filter(h => markerOn(p, h.e.id)).map(({ e, w, k }) => ({ id: k ? `${e.id}#${k}` : e.id, title: e.title, x: w.x, z: w.z, active: p.active === e.id })),
    trails: here.filter(h => trailOn(p, h.e.id)).map(({ e, w, k }) => ({ id: k ? `${e.id}#${k}` : e.id, x: w.x, z: w.z, active: p.active === e.id && k === 0 })),
  }
}
/** Compass marks for the template's `marks` ref (the active one in ember, the rest in ink). */
export const questMarks = (zone: Zone) =>
  guides(zone).markers.map(m => ({ x: m.x, z: m.z, color: m.active ? '#e0823f' : '#8a6a48', title: m.title, glare: m.active || undefined }))
