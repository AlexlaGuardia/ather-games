// ── GROUND LOOT (BETA M141 s1, Alex 11-24): a finished tree / crystal drops its M136 yield on the ground; walk near and it comes.
// ★ ONE SOURCE: channel.ts Work.drops, paid once a cycle (finishWork). A drop's id is <node>:<node id>:<cycle's reset>:<k>, so the
//   same cycle put down twice is still one set.
// ★ THE SAVED RECORD IS THE TRUTH: a drop lies where it lies until payLoot takes it out of the save. Flying to the keeper (and, in
//   s2, riding with a spirit) is a CLAIM: memory only, one holder at a time. A reload, a zone change or a travel mid-flight lets go
//   of the claim and the drop is on the ground again. Every change reads the save first, so a second tab cannot pay one twice.
// ★ M287 (Alex 11-29): a drop LIVES 90 s (LOOT_LIFE_MS, real time), then it is gone; this REVERSES M141's "loot outlives its node's
//   reset and the season". It blinks its last LOOT_BLINK_MS (lootBlink). A drop someone HOLDS (flying to the keeper, in a spirit's
//   mouth) does not run out under them: the carry finishes and pays; let go of past its time, it goes.
// ★ M287 hardening: the same item landing within LOOT_STACK_M of a free drop STACKS into it (n += k, its life starts again; the id
//   it would have had is kept in `ids`, so the same cycle put down twice is still one set). Over LOOT_CAP drops the oldest free one
//   FOLDS into its nearest same-item drop: items are never deleted to make room. Saves are COALESCED: one write per burst
//   (LOOT_SAVE_MS), to the very key the value was read from; while a write is pending, memory is the truth (a second tab's change
//   inside that window is not seen, outside it every change still reads the save first).
// Garden-tied like the node work (GARDEN_KEY_SPECS; the Glade's: keeper-tied): never networked, a party mate has their own. Pure; the look = ground-loot-view.tsx.
import { gardenKey, keeperKey } from '@/lib/keeper-local'
import { wildsStateKey } from './wilds-base'   // M396 s2b: v2 keeps its own node state (v1 record untouched)
import { ownerSlot, type OwnerSlot } from '../shared/owner-store'
import { KEEPER_NODE, isKeeperNode } from './keeper-nodes'
import type { NodeKind, Stack } from './channel'

/** real time before a drop vanishes. M287 (Alex 11-29): 90 s (was 30 min). */
export const LOOT_LIFE_MS = 90_000
/** its last this-many ms it blinks, so its going is seen */
export const LOOT_BLINK_MS = 10_000
/** metres: the same item landing closer than this to a free drop stacks into it */
export const LOOT_STACK_M = 1.5
/** live drops in one place; over it the oldest fold into their nearest same-item stack */
export const LOOT_CAP = 120
/** ms: the changes of one burst are saved together */
export const LOOT_SAVE_MS = 250
/** metres: closer than this a drop comes to the keeper (grey matter's 4.5 is combat.ts, untouched) */
export const LOOT_PULL_M = 2
/** metres of height a pull reaches over (not up a cliff) */
export const LOOT_PULL_UP = 2.5
/** ms a drop lies before it can be pulled, so it is seen to fall */
export const LOOT_REST_MS = 600
/** an item of one node lies in at most this many piles */
export const LOOT_PILES = 3

export interface Loot { id: string; item: string; n: number; x: number; y: number; z: number; at: number; /** M287: ids stacked into it */ ids?: string[] }
export interface Spot3 { x: number; y: number; z: number }

const KEY = 'open.loot.v1'
// M153 s1b: what a Glade node dropped is the KEEPER's, and lies in the Glade: a list of its own (the two grounds share coordinates).
const KKEY = 'open.gladeloot.v1'
export type LootPlace = 'wilds' | 'glade'
interface Shelf { loot: Loot[]; unsaved: boolean; slot: OwnerSlot; keyOf(): string; get(): string | null; mine(id: string): boolean
  /** M287: the key a pending (coalesced) write goes to = keyOf() when it was scheduled; null = nothing pending */ pk: string | null; timer: ReturnType<typeof setTimeout> | null }
const claims = new Map<string, string>()
const shelf = (keyOf: () => string, get: () => string | null, mine: (id: string) => boolean): Shelf => {
  // the owner / keeper changed: what is pending goes to the slot it was read from FIRST, then memory starts fresh
  const h: Shelf = { loot: [], unsaved: false, keyOf, get, mine, pk: null, timer: null, slot: ownerSlot(keyOf, () => { flush(h); h.loot = []; h.unsaved = false; for (const id of claims.keys()) if (mine(id)) claims.delete(id) }) }
  return h
}
/** a drop's id is <node>:<node id>:... */
const keepers = (id: string) => id.startsWith(`tree:${KEEPER_NODE}`) || id.startsWith(`crystal:${KEEPER_NODE}`)
const wildsLoot = shelf(() => gardenKey(wildsStateKey(KEY)), () => localStorage.getItem(gardenKey(wildsStateKey(KEY))), id => !keepers(id))
const gladeLoot = shelf(() => keeperKey(KKEY), () => localStorage.getItem(keeperKey(KKEY)), keepers)
/** where a pending write lands: the gardenKey()/keeperKey() it was read from (h.pk), even if the keeper changed since */
function lootSlotKey(h: Shelf): string { return h.pk ?? (h === gladeLoot ? keeperKey(KKEY) : gardenKey(wildsStateKey(KEY))) }
function flush(h: Shelf): void {
  if (h.timer) { clearTimeout(h.timer); h.timer = null }
  if (h.pk === null) return
  try { localStorage.setItem(lootSlotKey(h), JSON.stringify({ v: 1, drops: h.loot })); h.unsaved = false } catch { h.unsaved = true }
  h.pk = null
}
/** write what is pending now (tests; the page going away) */
export function flushLoot(): void { flush(wildsLoot); flush(gladeLoot) }
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('pagehide', flushLoot)
const shelfOf = (id: string) => (keepers(id) ? gladeLoot : wildsLoot)
const num = Number.isFinite
const valid = (v: unknown): v is Loot => {
  const d = v as Loot
  return !!d && typeof d.id === 'string' && typeof d.item === 'string' && Number.isInteger(d.n) && d.n > 0 && num(d.x) && num(d.y) && num(d.z) && num(d.at) && (d.ids === undefined || (Array.isArray(d.ids) && d.ids.every(i => typeof i === 'string')))
}
function read(h: Shelf): void {
  try {
    const s = JSON.parse(h.get() ?? 'null'), seen = new Set<string>()
    h.loot = foldOver((Array.isArray(s?.drops) ? s.drops as unknown[] : []).filter((d): d is Loot => valid(d) && !seen.has(d.id) && !!seen.add(d.id)))
  } catch { /* private window, or rubbish: what is in memory stands */ }
}
function load(h: Shelf): void { if (h.slot.due()) { h.loot = []; read(h) } }
/** before a change: what the save says NOW (a second tab may have paid one); a save that could not be written, or one still
 *  pending (M287: memory is newer), is not read back */
function fresh(h: Shelf): void { load(h); if (h.slot.writable() && !h.unsaved && h.pk === null) read(h) }
/** M287: one write per burst, to the key the value was read from */
function save(h: Shelf): void {
  if (!h.slot.writable()) return
  h.pk ??= h.keyOf()
  if (!h.timer) h.timer = setTimeout(() => { h.timer = null; flush(h) }, LOOT_SAVE_MS)
}
const gone = (d: Loot, now: number) => now - d.at >= LOOT_LIFE_MS && !claims.has(d.id)
/** M287: 1 = shown whole; in its last LOOT_BLINK_MS a pulse down to 0.2 and back, quicker as the end nears. Held = 1. */
export function lootBlink(d: Loot, now: number): number {
  const left = LOOT_LIFE_MS - (now - d.at)
  if (left > LOOT_BLINK_MS || claims.has(d.id)) return 1
  const u = 1 - Math.max(0, left) / LOOT_BLINK_MS, hz = 1.5 + 3 * u
  return 0.6 + 0.4 * Math.cos((now / 1000) * hz * Math.PI * 2)
}
const free = (d: Loot) => !claims.has(d.id)
const keepIds = (into: Loot, d: Loot) => [...(into.ids ?? []), d.id, ...(d.ids ?? [])].slice(-24)
/** M287 stack: the free same-item drop within LOOT_STACK_M of `d` (nearest), or none */
function stackOf(list: readonly Loot[], d: Pick<Loot, 'item' | 'x' | 'y' | 'z'>, but?: Loot): Loot | undefined {
  let best: Loot | undefined, bd = LOOT_STACK_M
  for (const o of list) { if (o === but || o.item !== d.item || !free(o) || Math.abs(o.y - d.y) > LOOT_PULL_UP) continue; const r = Math.hypot(o.x - d.x, o.z - d.z); if (r <= bd) { bd = r; best = o } }
  return best
}
/** M287: the list with `adds` landed: each stacks into a free same-item drop within LOOT_STACK_M (n += k, its life restarts), else lies */
export function stackLoot(list: readonly Loot[], adds: readonly Loot[], now: number): Loot[] {
  const out = [...list]
  for (const d of adds) {
    const o = stackOf(out, d)
    if (o) out[out.indexOf(o)] = { ...o, n: o.n + d.n, at: now, ids: keepIds(o, d) }
    else out.push(d)
  }
  return foldOver(out)
}
/** M287 cap: over LOOT_CAP, the oldest free drop folds into its nearest free same-item drop (the larger life of the two stands).
 *  A drop with no same-item partner is never deleted: the list may stay over the cap. */
export function foldOver(list: Loot[], cap = LOOT_CAP): Loot[] {
  if (list.length <= cap) return list
  const out = [...list], skip = new Set<Loot>()
  while (out.length > cap) {
    let old: Loot | undefined
    for (const d of out) if (free(d) && !skip.has(d) && (!old || d.at < old.at)) old = d
    if (!old) break
    let into: Loot | undefined, bd = Infinity
    for (const o of out) { if (o === old || o.item !== old.item || !free(o)) continue; const r = Math.hypot(o.x - old.x, o.z - old.z); if (r < bd) { bd = r; into = o } }
    if (!into) { skip.add(old); continue }
    out[out.indexOf(into)] = { ...into, n: into.n + old.n, at: Math.max(into.at, old.at), ids: keepIds(into, old) }
    out.splice(out.indexOf(old), 1)
  }
  return out
}
/** Everything lying about now, in this place. */
export function lootNow(now = Date.now(), place: LootPlace = 'wilds'): readonly Loot[] {
  const h = place === 'glade' ? gladeLoot : wildsLoot
  load(h)
  if (h.loot.some(d => gone(d, now))) { fresh(h); h.loot = h.loot.filter(d => !gone(d, now)); save(h); for (const id of claims.keys()) if (h.mine(id) && !h.loot.some(d => d.id === id)) claims.delete(id) }
  return h.loot
}
/** The piles of a yield: an item's n split over at most LOOT_PILES. */
export function pilesOf(drops: readonly Stack[]): Stack[] {
  return drops.flatMap(s => { const k = Math.min(LOOT_PILES, Math.floor(s.n)); return Array.from({ length: Math.max(0, k) }, (_, i) => ({ id: s.id, n: Math.floor(s.n / k) + (i < s.n % k ? 1 : 0) })) })
}
/** A node is finished: its yield lies on `spots` (one per pile, reused when there are fewer). `until` = the cycle (finishWork). */
export function dropLoot(node: NodeKind, id: string, until: number, drops: readonly Stack[], spots: readonly Spot3[], now = Date.now()): Loot[] {
  const h = isKeeperNode(id) ? gladeLoot : wildsLoot
  fresh(h)
  const add = pilesOf(drops).map((s, k): Loot => ({ id: `${node}:${id}:${until}:${k}`, item: s.id, n: s.n, ...spots[k % spots.length], at: now })).filter(d => !h.loot.some(o => o.id === d.id || o.ids?.includes(d.id)))
  if (!add.length) return add
  h.loot = stackLoot(h.loot, add, now); save(h)
  return add
}
/** Hold a drop (the keeper's pull; s2: a spirit). One holder; false = gone, or another has it. */
export function claimLoot(id: string, who: string): boolean {
  const h = shelfOf(id); load(h)
  if (!h.loot.some(d => d.id === id) || (claims.get(id) ?? who) !== who) return false
  claims.set(id, who)
  return true
}
export function releaseLoot(id: string, who: string): void { if (claims.get(id) === who) claims.delete(id) }
export const holderOf = (id: string) => claims.get(id)
/** s2: the holder sets it down somewhere else (a spirit called off with it in her mouth; a toss into a full bag lands at the
 *  keeper's feet). Saved; same id, same n, same life: never a second drop. False = gone, or another holds it. The claim stays. */
export function moveLoot(id: string, who: string, to: Spot3): boolean {
  const h = shelfOf(id); fresh(h)
  const d = h.loot.find(o => o.id === id)
  if (!d || claims.get(id) !== who || ![to.x, to.y, to.z].every(num)) return false
  h.loot = h.loot.map(o => (o === d ? { ...d, x: to.x, y: to.y, z: to.z } : o)); save(h)
  return true
}
/** The one way out of the record: `give` puts n in the bag and answers what did not fit (that stays on the ground). Null = not
 *  there any more, or another holds it. The claim is over either way. */
export function payLoot(id: string, who: string, give: (item: string, n: number) => number, now = Date.now()): { item: string; got: number; left: number } | null {
  const h = shelfOf(id); fresh(h)
  const d = h.loot.find(o => o.id === id), held = claims.get(id)
  if (!d || (gone(d, now) && held !== who) || (held !== undefined && held !== who)) { if (held === who) claims.delete(id); return null }   // M287: the holder's carry finishes
  const left = Math.max(0, Math.min(d.n, give(d.item, d.n)))
  h.loot = left ? h.loot.map(o => (o === d ? { ...d, n: left } : o)) : h.loot.filter(o => o !== d)
  claims.delete(id)
  if (left < d.n) save(h)
  return { item: d.item, got: d.n - left, left }
}
/** Is the keeper close enough for this one to come? */
export const inPull = (d: Loot, f: Spot3, now: number) => now - d.at >= LOOT_REST_MS && Math.hypot(d.x - f.x, d.z - f.z) <= LOOT_PULL_M && Math.abs(d.y - f.y) <= LOOT_PULL_UP

// ── where it lands ──────────────────────────────────────────────────────────────────────────────────────────────
export const CELL = 0.5, REACH_M = 16, STEP_UP = 0.5, LEVEL_M = 0.8
/** Spots for `n` piles beside (node), each one a place the keeper can WALK to from where they stand: a flood over `free` ground
 *  (dry, solid, no pit, no trunk), never a step higher than STEP_UP. First choice 0.9 to 2.6 m from the node and level with it (a node on a slope); nothing there
 *  (it stands over a gap) = the nearest ground they can reach; none at all = their own feet. */
export function lootSpots(node: { x: number; z: number; y?: number }, feet: Spot3, n: number, free: (x: number, z: number) => boolean, height: (x: number, z: number) => number, rand: () => number = Math.random): Spot3[] {
  const key = (i: number, j: number) => i * 1000 + j, R = Math.ceil(REACH_M / CELL), at = (i: number, j: number): Spot3 | null => {
    const x = feet.x + i * CELL, z = feet.z + j * CELL
    if (!free(x, z)) return null
    const y = height(x, z); return Number.isFinite(y) ? { x, y, z } : null
  }
  const seen = new Set<number>(), q: { i: number; j: number; s: Spot3 }[] = []
  const add = (i: number, j: number, from: Spot3 | null) => {
    const k = key(i, j); if (seen.has(k) || Math.abs(i) > R || Math.abs(j) > R) return
    const s = at(i, j); if (!s || (from && Math.abs(s.y - from.y) > STEP_UP)) return
    seen.add(k); q.push({ i, j, s })
  }
  for (let r = 0; r <= 2 && !q.length; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) add(i, j, null)   // the keeper may stand half over an edge
  for (let k = 0; k < q.length; k++) { const c = q[k]; add(c.i + 1, c.j, c.s); add(c.i - 1, c.j, c.s); add(c.i, c.j + 1, c.s); add(c.i, c.j - 1, c.s) }
  const all = q.map(c => ({ s: c.s, d: Math.hypot(c.s.x - node.x, c.s.z - node.z) })).sort((a, b) => a.d - b.d)
  const by = all.filter(c => c.d >= 0.9 && c.d <= 2.6), level = by.filter(c => Math.abs(c.s.y - (node.y ?? c.s.y)) <= LEVEL_M), from = level.length >= Math.min(3, n) ? level : by.length ? by : all.slice(0, Math.max(1, n))
  if (!from.length) return [{ ...feet }]
  const out: Spot3[] = []
  for (let k = 0; k < n; k++) {
    const pool = from.filter(c => !out.some(o => o.x === c.s.x && o.z === c.s.z)), pick = pool.length ? pool : from
    // of three tries, the one furthest from what lies already: a scatter, not a heap
    const tries = [0, 1, 2].map(() => pick[Math.min(pick.length - 1, Math.floor(rand() * pick.length))].s)
    out.push({ ...tries.sort((a, b) => Math.min(9, ...out.map(o => Math.hypot(o.x - b.x, o.z - b.z))) - Math.min(9, ...out.map(o => Math.hypot(o.x - a.x, o.z - a.z))))[0] })
  }
  return out
}
/** Test hook. */
export const _resetLoot = () => { for (const h of [wildsLoot, gladeLoot]) { load(h); h.loot = []; if (h === wildsLoot || h.slot.writable()) { save(h); flush(h) } } claims.clear() }
/** M287 proof hook (owner/dev only, via the view): `n` drops of `items` in a ring around `at`, through the same landing as a node's
 *  yield (stack + cap). Returns how many lie in that place after. */
let spawned = 0
export function spawnLoot(place: LootPlace, at: Spot3, n: number, items: readonly string[], now = Date.now()): number {
  const h = place === 'glade' ? gladeLoot : wildsLoot
  fresh(h)
  if (![at.x, at.y, at.z].every(num)) return h.loot.length   // a row that is not a place would be dropped as rubbish on the next read
  const pre = place === 'glade' ? `tree:${KEEPER_NODE}:dev` : 'dev'
  const add = Array.from({ length: n }, (_, k): Loot => { const a = k * 2.399963, r = 2.5 + (k % 40) * 0.45; return { id: `${pre}:${now}:${spawned++}`, item: items[k % items.length], n: 1, x: at.x + Math.cos(a) * r, y: at.y, z: at.z + Math.sin(a) * r, at: now } })
  h.loot = stackLoot(h.loot, add, now); save(h)
  return h.loot.length
}
