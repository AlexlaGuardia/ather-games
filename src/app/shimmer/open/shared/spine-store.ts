'use client'
// THE TUTORIAL SPINE's store + flag + quest marker (BETA M402 s1). Rules: spine.ts (pure, tested). Saved per keeper
// (SPINE_KEY in KEEPER_KEY_SPECS), so it rides keeper swaps and the cloud like the chain.
//   ★ THE FLAG   spineFlagOn()   M457: ON for a keeper who has a spine (no device flag = auto, spine.ts › spineOnFor). ?spine=1
//                                 forces it on for this browser, ?spine=0 forces it OFF (a device key, never progress). OFF =
//                                 nothing here is read or written and every page runs the old Glade tutorial.
//   the entry    spineEntry()    the keeper's spine, or a NEWBORN (spine.ts › isSpineNewborn) gets act 1 + the map's strict
//                                 order (tutorial save `mapOpen: {}`, M403 map-unlock.ts), flag or no flag (M457). A keeper
//                                 already on the old flow gets null and stays on it. spineRoute() = the Ather page's call.
//   the moves    putSpine(rule(getSpine()!))  with spine.ts's rules (advance / finishRun / runAgain / heardIntro)
//   ★ THE MARKER setSpineSpot(target, spot)  each page (and each act slice) says where a target stands in its zone;
//                useSpineGuide(zone)           draws the '!' + trail (QuestGuide, via the tutorial director's tut-guide.ts)
//                                              at the spine's current target when that target has a spot in this zone.
// Checks READ window.__spine; they never write through it.
import { useEffect, useSyncExternalStore } from 'react'
import { keeperKey, gardenKey } from '@/lib/keeper-local'
import { SPINE_FLAG_KEY } from '@/app/_components/spine-carry'
import { SPINE_KEY, PIECES, freshSpine, isSpineNewborn, newbornRoute, parseSpine, spineOnFor, type SpineFlag, spineAt, spineTarget, type Act, type Spine, type SpineTarget } from './spine'
import { seedTutAt } from '../ather/tutorial-script'
import { parseTut, saveTut, freshTut, TUT_KEY } from '../ather/glade-tutorial'
import { setTutGuide, tutGuide, TUT_OFF } from './tut-guide'
import type { Zone } from './journal'
import { KEEPER_NAME_KEY, cleanKeeperName } from '@/lib/keeper-roster'
import { spineSandboxOn } from '@/lib/save-slot'

const FLAG = SPINE_FLAG_KEY   // 'open.spine.flag', shared with the root's rememberSpineFlag; device key (keeper-local.test DEVICE_KEYS): the dev/owner toggle, not progress

let flag: SpineFlag | undefined   // the device flag, read once per page
/** the device flag: ?spine=1 / ?spine=0 sets it for this browser ('0' is kept: an explicit OFF, M457); none = null (auto) */
function deviceFlag(): SpineFlag {
  if (flag !== undefined) return flag
  try {
    const q = new URLSearchParams(window.location.search).get('spine')
    if (q === '1' || q === '0') localStorage.setItem(FLAG, q)
    const v = localStorage.getItem(FLAG)
    flag = v === '1' || v === '0' ? v : null
  } catch { flag = null }
  return flag
}
/** the spine is on for this keeper (M457: spine.ts › spineOnFor). No device flag = on when the keeper has a spine. */
export function spineFlagOn(): boolean {
  if (typeof window === 'undefined') return false
  return spineOnFor(deviceFlag(), spineSandboxOn(), hasSpine())   // BETA M424: the owner's spine sandbox IS the spine (and leaves the device flag alone)
}

let cur: Spine | null | undefined   // undefined = not read yet; null = this keeper is not on the spine
const subs = new Set<() => void>()
function read(): Spine | null {
  try { return parseSpine(JSON.parse(localStorage.getItem(keeperKey(SPINE_KEY)) ?? 'null')) } catch { return null }
}
function hasSpine(): boolean {
  if (cur === undefined) cur = read()
  return cur !== null
}
function store(s: Spine) {
  cur = s
  try { localStorage.setItem(keeperKey(SPINE_KEY), JSON.stringify(s)) } catch { /* private window */ }
  subs.forEach(f => f())
}
export function getSpine(): Spine | null {
  if (typeof window === 'undefined' || !spineFlagOn()) return null
  if (cur === undefined) cur = read()
  return cur
}
export function putSpine(s: Spine) {
  if (!spineFlagOn() || s === cur) return
  store(s)
}
/** this keeper's spine, starting a NEWBORN on act 1 (and the map's strict order). Null = not on the spine. M457: a newborn
 *  is on it with no device flag at all; only an explicit ?spine=0 keeps them on the old Glade tutorial. */
export function spineEntry(): Spine | null {
  if (typeof window === 'undefined') return null
  if (!spineSandboxOn() && deviceFlag() === '0') return null
  cur = undefined
  const have = getSpine()
  if (have) return have
  try {
    const raw = parseTut(JSON.parse(localStorage.getItem(gardenKey(TUT_KEY)) ?? 'null'))
    const played = localStorage.getItem(gardenKey('ather.garden.v1')) !== null || localStorage.getItem(gardenKey('open.works.v1')) !== null
    if (!isSpineNewborn(raw, played)) return null
    const t = raw ?? freshTut()
    if (!t.mapOpen) saveTut({ ...t, mapOpen: {} })   // M403: a keeper on the spine walks the map in strict story order
  } catch { return null }
  const s = freshSpine(); store(s)
  return s
}
/** M457: where the Ather page sends this keeper once born (spine.ts › newbornRoute): 'station' = the Station course on Nyx */
export function spineRoute(): 'station' | 'stay' {
  if (typeof window === 'undefined') return 'stay'
  if (new URLSearchParams(window.location.search).has('spinejump')) return 'stay'   // the owner's ?spinejump runs first (it reloads)
  const sp = spineEntry()   // a newborn is given act 1 here
  return newbornRoute({ flag: deviceFlag(), sandbox: spineSandboxOn(), spine: sp, newborn: false, spinejump: false })
}
/** tests only: forget the per-page caches (the device flag + this keeper's spine) */
export function resetSpineStoreCache() { flag = undefined; cur = undefined }

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useSpine = () => useSyncExternalStore(subscribe, getSpine, () => null)

// ── the quest marker ────────────────────────────────────────────────────────────────────────────────────────────────
const spots = new Map<SpineTarget, { zone: Zone; x: number; z: number }>()
let running = false
/** a page / act slice: where `target` stands in `zone` (null = gone) */
export function setSpineSpot(target: SpineTarget, spot: { zone: Zone; x: number; z: number } | null) {
  if (spot) spots.set(target, spot); else spots.delete(target)
}
/** BETA M523 F1: a passing writer's spot laid OVER the page's own (the M432 opening's walking Veyra). Clearing it uncovers the page's
 *  spot again instead of deleting it: the opening lives in the Canvas's own React root, so its unmount cleanup can run AFTER the page's
 *  effect re-set 'veyra' (walk 3 r1: the marker gone for good, act 3 never arrived). Null = lift the overlay. */
const over = new Map<SpineTarget, { zone: Zone; x: number; z: number }>()
export function setSpineSpotOver(target: SpineTarget, spot: { zone: Zone; x: number; z: number } | null) {
  if (spot) over.set(target, spot); else over.delete(target)
}
/** where `target` stands now (null = no spot in any zone) */
export const spineSpot = (t: SpineTarget) => over.get(t) ?? spots.get(t) ?? null
/** BETA M399 FIX: a target's spot in ANOTHER zone than its own (act 6's 'greg' in the Wilds = Brightstead's gate, the way back) */
const away = new Map<string, { zone: Zone; x: number; z: number }>()
export function setSpineAway(target: SpineTarget, zone: Zone, at: { x: number; z: number } | null) {
  if (at) away.set(`${target}|${zone}`, { zone, ...at }); else away.delete(`${target}|${zone}`)
}
/** the marker's spot for `t` drawn in `zone`: its own spot there, else its away spot there (null = no marker in this zone) */
export function spotIn(t: SpineTarget, zone: Zone): { zone: Zone; x: number; z: number } | null {
  const s = spineSpot(t); return s && s.zone === zone ? s : away.get(`${t}|${zone}`) ?? null
}
/** the playing keeper's chosen name (null = none set yet): scene boxes use it (spine.ts › sceneFor) */
export function spineKeeperName(): string | null {
  try { return cleanKeeperName(localStorage.getItem(keeperKey(KEEPER_NAME_KEY)) ?? '') || null } catch { return null }
}
/** the course: a run is under way (the marker follows the next gate, 'course') */
export const setSpineRunning = (on: boolean) => { running = on }
export const spineNow = (): SpineTarget | null => { const s = getSpine(); return s ? spineTarget(s, running) : null }

/** draw the spine's marker in `zone` (twice a second). Flag off / not on the spine = it never touches the director. */
export function useSpineGuide(zone: Zone) {
  useEffect(() => {
    if (!spineFlagOn()) return
    let mine = false
    const tick = () => {
      const t = spineNow(), spot = t ? spotIn(t, zone) : null
      if (t && spot) { mine = true; setTutGuide({ on: true, beat: `spine:${t}`, n: getSpine()!.act, kind: 'trail', spot }) }
      else if (mine && tutGuide().beat?.startsWith('spine:')) { mine = false; setTutGuide(TUT_OFF) }
    }
    tick()
    const id = setInterval(tick, 500)
    ;(window as unknown as { __spine?: unknown }).__spine = { flag: () => spineFlagOn(), state: () => { const s = getSpine(); return s && { ...s } }, target: spineNow, spot: spineSpot, running: () => running }
    return () => { clearInterval(id); if (mine) setTutGuide(TUT_OFF) }
  }, [zone])
}

// ── OWNER DEBUG: ?spinejump=N (BETA M402 s6, for checks only) ───────────────────────────────────────────────────────────
/** the tutorial save as it stands when spine act `n` begins. Act 6 (s6): after act 5, before the fold: the old tour walked
 *  (seedTutAt('fold'): Greg's welcome, the folk, First Steps done), Brightstead open on the map (M403), NO garden yet and no
 *  Lamps Out gift (12-03k: cut; Greg hands those at the fold). Earlier acts: a newborn's save on the strict map order. */
function tutForAct(n: Act) {
  // BETA M402 s5: act 5 = the tour walked, Greg's ask owed (seedTutAt('gate-ask'): welcome, the folk, every stop; the old gate
  // favour NOT answered), the map on the strict order with nothing past the Glade yet (the ask opens Brightstead)
  if (n === 5) return { ...(seedTutAt('gate-ask') ?? freshTut()), mapOpen: {} }
  if (n < 6) return { ...freshTut(), mapOpen: {} }
  // BETA M402 s7: act 7 = act 6 walked: the garden folded + walked in (the old script's last beat done), the M282 chain done, the
  // gifts handed; the map on Brightstead + the garden only (act 7's own start opens friends + Lingston, spine-atc.ts)
  if (n === 7) return { ...(seedTutAt('garden') ?? freshTut()), folded: true, garden: 'done' as const, mapOpen: { brightstead: 'open' as const } }
  const t = seedTutAt('fold') ?? freshTut()
  return { ...t, folded: false, gifts: t.gifts.filter(g => g !== 'm70pack' && g !== 'grimoire'), mapOpen: { brightstead: 'open' as const } }
}
let jumped = false
/** ?spinejump=N with the flag on, the OWNER only (/api/owner): this keeper's spine jumps to the start of act N (spine.ts spineAt)
 *  and the tutorial save to match, then the page reloads without the param. Never a player path. */
export function spineJump(): void {
  if (jumped || typeof window === 'undefined' || !spineFlagOn()) return
  const q = new URLSearchParams(window.location.search), n = Number(q.get('spinejump'))
  if (!Number.isInteger(n) || n < 1 || n > 7) return
  jumped = true
  void fetch('/api/owner', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then((d: { owner?: boolean } | null) => {
    if (!d?.owner) return
    saveTut(tutForAct(n as Act))
    cur = undefined; putSpine(n === 7 ? { ...spineAt(7), gifted: true, told: true, piece: PIECES.length } : spineAt(n as Act))   // s7: act 6's own facts closed
    q.delete('spinejump'); const qs = q.toString()
    window.location.replace(window.location.pathname + (qs ? `?${qs}` : ''))
  }).catch(() => {})
}
