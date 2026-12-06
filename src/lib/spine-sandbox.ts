'use client'
// ── THE SPINE SANDBOX (BETA M424, Alex 12-04): step into a story act on a THROWAWAY keeper ──────────────────────────────
// The owner's spine timeline (open/shared/spine-timeline.tsx) jumps to any act of the tutorial spine (spine.ts, acts 1-7)
// through the existing owner jump (?spinejump=N, spine-store.ts). That jump REWRITES the playing keeper's spine + tutorial
// save, and ather.games is Alex's live save, so it must never run on his keeper. The sandbox:
//   ★ WHO     a sessionStorage record (SANDBOX_SESSION_KEY: per TAB, survives the jump's reloads, gone with the tab, never
//             synced). While it is there, setSaveOwner answers SANDBOX_OWNER (save-slot.ts), so every keeper + garden key of
//             every page lands under `u:sbx_spine:`; the real keeper's keys (bare or `u:<id>:`) are not read or written.
//   ★ SERVER  READ-ONLY. The sandbox runs under the owner's real session cookie, so a cloud push, a purse move, a cluster
//             garden post would land on the REAL account. installSandboxGuard() refuses every non-GET to /api/* (except
//             the owner + auth routes) and every sendBeacon to /api/*, so nothing the sandbox does reaches the account.
//   ★ FRESH   each jump wipes the sandbox's keys first, then seeds only who the keeper IS (birth rune, name, look: copied,
//             read-only, from the real keeper, so the birth ritual does not stand in the way of the act).
//   ★ EXIT    drops the record and wipes the sandbox keys; the next page boots on the real keeper, as it was.
import { keeperKeyFor } from './keeper-local'
import { SANDBOX_OWNER, SANDBOX_SESSION_KEY, spineSandboxOn } from './save-slot'
import { BIRTH_KEY } from '@/app/shimmer/play3d/rune-inventory'
import { KEEPER_NAME_KEY } from './keeper-roster'
import { LOOK_KEY } from '@/app/shimmer/open/shared/keeper-look'

export { SANDBOX_OWNER, SANDBOX_SESSION_KEY, spineSandboxOn }

export const SANDBOX_ACTS = [1, 2, 3, 4, 5, 6, 7] as const
/** the tab's sandbox: the act it jumped to, whether the jump has landed, and where "exit" goes back to */
export interface SandboxRec { v: 1; act: number; stage: 'jump' | 'play'; back: string }

/** the keys copied from the real keeper into a fresh sandbox (who the keeper is, never progress) */
export const SANDBOX_SEED_BASES: readonly string[] = [BIRTH_KEY, KEEPER_NAME_KEY, LOOK_KEY]

/** acts 1-4 are walked on the continent (the Station, Kael's yard, the drive back, the Rune Hold gate); 5-7 in Ather */
export const landFor = (act: number): string => (act <= 4 ? '/shimmer/open/continent' : '/shimmer/open/ather')
/** the owner jump runs on the Ather page (spine-store.ts › spineJump); the sandbox turns the spine on, so no ?spine=1
 *  (that would write the device's spine flag, which belongs to the real keeper's browser) */
export const jumpUrl = (act: number): string => `/shimmer/open/ather?spinejump=${act}`

export function parseSandbox(raw: string | null): SandboxRec | null {
  if (!raw) return null
  try {
    const r = JSON.parse(raw) as SandboxRec
    if (r && r.v === 1 && Number.isInteger(r.act) && r.act >= 1 && r.act <= 7 && (r.stage === 'jump' || r.stage === 'play') && typeof r.back === 'string') return r
  } catch { /* corrupt: no sandbox record, but spineSandboxOn() still says on (fail closed: the real keeper stays untouched) */ }
  return null
}
export function readSandbox(): SandboxRec | null {
  try { return parseSandbox(sessionStorage.getItem(SANDBOX_SESSION_KEY)) } catch { return null }
}
function writeSandbox(r: SandboxRec) { sessionStorage.setItem(SANDBOX_SESSION_KEY, JSON.stringify(r)) }

/** may the sandbox send this request? GET/HEAD anywhere; writes only off /api, or to the owner + auth routes */
export function sandboxBlocks(method: string, url: string, origin: string): boolean {
  const m = method.toUpperCase()
  if (m === 'GET' || m === 'HEAD') return false
  let u: URL
  try { u = new URL(url, origin) } catch { return true }
  if (u.origin !== origin) return false
  if (!u.pathname.startsWith('/api/')) return false
  return !(u.pathname === '/api/owner' || u.pathname.startsWith('/api/auth/'))
}

let guarded = false
/** wrap fetch + sendBeacon so the sandbox cannot write to the real account (idempotent) */
export function installSandboxGuard(): void {
  if (guarded || typeof window === 'undefined') return
  guarded = true
  const origin = window.location.origin
  const realFetch = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const method = init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')
    if (sandboxBlocks(method, url, origin)) return Promise.resolve(new Response(JSON.stringify({ error: 'spine sandbox: read-only' }), { status: 423, headers: { 'content-type': 'application/json' } }))
    return realFetch(input as RequestInfo, init)
  }
  if (navigator.sendBeacon) {
    const realBeacon = navigator.sendBeacon.bind(navigator)
    navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => (sandboxBlocks('POST', String(url), origin) ? true : realBeacon(url, data))
  }
  ;(window as unknown as { __spineSandbox?: unknown }).__spineSandbox = { rec: readSandbox, owner: SANDBOX_OWNER, guarded: () => guarded }
}

/** every localStorage key the sandbox owns */
export function sandboxKeys(s: Storage): string[] {
  const pre = keeperKeyFor('', SANDBOX_OWNER), out: string[] = []
  for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k?.startsWith(pre)) out.push(k) }
  return out
}
export function wipeSandbox(s: Storage): void { for (const k of sandboxKeys(s)) s.removeItem(k) }
/** copy who the keeper is (SANDBOX_SEED_BASES) from `realOwner` into the sandbox; reads the real keeper, never writes it */
export function seedSandbox(s: Storage, realOwner: string | null): void {
  for (const base of SANDBOX_SEED_BASES) {
    const v = s.getItem(keeperKeyFor(base, realOwner))
    if (v !== null) s.setItem(keeperKeyFor(base, SANDBOX_OWNER), v)
  }
}

/** step into act `act` (1-7) on a fresh sandbox keeper. `realOwner` = saveOwner() when called from the real keeper's page
 *  (ignored once inside the sandbox: the seed is already there and is kept across a restart / next act). */
export function enterSandbox(act: number, realOwner: string | null): void {
  const was = readSandbox(), inside = spineSandboxOn()
  const keep = inside ? SANDBOX_SEED_BASES.map(b => [b, localStorage.getItem(keeperKeyFor(b, SANDBOX_OWNER))] as const) : []
  wipeSandbox(localStorage)
  if (inside) { for (const [b, v] of keep) if (v !== null) localStorage.setItem(keeperKeyFor(b, SANDBOX_OWNER), v) }
  else seedSandbox(localStorage, realOwner)
  writeSandbox({ v: 1, act, stage: 'jump', back: was?.back ?? (window.location.pathname + window.location.search) })
  window.location.assign(jumpUrl(act))
}
/** the jump landed (spinejump reloaded the Ather page without the param): send acts walked elsewhere to their page */
export function landSandbox(): void {
  const r = readSandbox()
  if (!r || r.stage !== 'jump') return
  if (window.location.pathname !== '/shimmer/open/ather' || new URLSearchParams(window.location.search).has('spinejump')) return
  writeSandbox({ ...r, stage: 'play' })
  if (r.act === 1) return   // the Ather page sends act 1 to the Station itself (ather/page.tsx, once the birth gate is down)
  const to = landFor(r.act)
  if (to !== window.location.pathname) window.location.replace(to)
}
/** leave: the record goes, the sandbox keys go, and the real keeper's page loads */
export function exitSandbox(): void {
  const r = readSandbox()
  try { sessionStorage.removeItem(SANDBOX_SESSION_KEY); sessionStorage.setItem(WIPE_NEXT, '1') } catch { /* fine */ }
  wipeSandbox(localStorage)
  const back = r?.back && !r.back.includes('spinejump') ? r.back : '/shimmer/open/ather'
  window.location.assign(back)
}

/** the sandbox page's own leave-flushes (pagehide) write a few sandbox keys AFTER exit's wipe: the next page in this tab
 *  wipes again, once */
const WIPE_NEXT = 'ather.spine-sandbox.wipe'
export function wipeAfterExit(): void {
  try { if (spineSandboxOn() || sessionStorage.getItem(WIPE_NEXT) === null) return; sessionStorage.removeItem(WIPE_NEXT); wipeSandbox(localStorage) } catch { /* fine */ }
}

// the guard goes up the moment this module loads in a sandboxed tab (SaveOwnerBoot imports it in the root layout)
if (typeof window !== 'undefined') { if (spineSandboxOn()) installSandboxGuard(); else wipeAfterExit() }
