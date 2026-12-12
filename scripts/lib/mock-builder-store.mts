// ── M446 mock-store: the World Builder store, IN THE CHECK (world-M446mock, 12-12) ─────────────────────────────────────────────
// ather.games is Alex's LIVE save and the v2 map 'ather2' draft (data/builder/ather2/draft.json, untracked) is hand-sculpted. A check
// that drives the editor must never write it, nor any other real store. This answers the editor's store IO inside the browser:
//   GET  /shimmer/save-builder?map=M         -> the mock snapshot of M (seeded once from a READ-ONLY real GET)
//   POST /shimmer/save-builder {draft|publish|rollback|check} -> applied to the mock with the GAME's own planPublish / planRollback
//   GET  /shimmer/open/wilds-edits?map=ather2 (and no ?map = 'wilds'), /shimmer/open/glade-edits, /shimmer/open/nyx-edits -> the mock
//        LIVE layer of that map, so a game page walks on a mock publish
// ★ THE GUARD: every other non-GET to /shimmer/save-* (any real store: save-map, save-wilds-edit, ...) and any save-builder POST for a
//   map that was not seeded is ABORTED (it never leaves the browser) and recorded in `violations`; a check fails when that is non-empty.
//   Close an editor page with closeSafely(): the unload flush (TerrainEditor M85 s3) then still meets the interception.
// Pure helpers (handle) are unit-tested in mock-builder-store.test.mts.
import type { Page, HTTPRequest } from 'puppeteer-core'
import { createHash } from 'node:crypto'
import { planPublish, planRollback, draftState, cleanLayer, type Layer, type Index, type Plan } from '../../src/app/shimmer/world/builder'
import { groundPaintOver } from '../../src/app/shimmer/open/ather/ground-paint'

export interface Snap { map: string; draft: Layer; draftAt: number | null; live: Layer; index: Index; state: string }
interface MapState { draft: Layer; draftAt: number | null; live: Layer; index: Index; versions: Map<number, Layer> }
export type Reply = { kind: 'respond'; status: number; body: unknown } | { kind: 'continue' } | { kind: 'abort'; why: string }
export interface MockOpts { /** mutation hooks for the checks' --mut-* legs */ onPublish?: (live: Layer) => Layer; onDraft?: (l: Layer) => Layer; liveFor?: (live: Layer) => Layer }

export const storeHash = (s: { draft?: unknown; live?: unknown; index?: { live?: unknown; versions?: unknown[] } } | null) => {
  const h = (v: unknown) => createHash('sha1').update(JSON.stringify(v ?? null)).digest('hex').slice(0, 12)
  return s ? JSON.stringify({ draft: h(s.draft), live: h(s.live), v: s.index?.live ?? null, n: s.index?.versions?.length ?? 0 }) : 'null'
}

export class MockBuilderStore {
  maps = new Map<string, MapState>()
  posts: string[] = []          // `${map}:${action}` in order
  violations: string[] = []     // requests that would have written a real store (aborted)
  constructor(seeds: Snap[], private opts: MockOpts = {}) {
    for (const s of seeds) {
      const versions = new Map<number, Layer>()
      if (s.index.live !== null) versions.set(s.index.live, s.live)   // the live version's content = the live layer (a rollback target)
      this.maps.set(s.map, { draft: s.draft, draftAt: s.draftAt, live: s.live, index: s.index, versions })
    }
  }
  snapshot(m: string): Snap { const s = this.maps.get(m)!; return { map: m, draft: s.draft, draftAt: s.draftAt, live: s.live, index: s.index, state: draftState(s.draft, s.live) } }
  private run(m: string, plan: Plan) {
    const s = this.maps.get(m)!
    for (const w of plan.writes) {
      if (w.kind === 'version') s.versions.set(w.v, w.layer)
      else if (w.kind === 'live') s.live = w.layer
      else if (w.kind === 'draft') { s.draft = w.layer; s.draftAt = Date.now() }
      else s.index = w.index
    }
  }
  /** what to do with one request (pure of puppeteer: unit-tested) */
  handle(method: string, url: string, body: string | undefined): Reply {
    const u = new URL(url)
    if (u.pathname === '/shimmer/save-builder') {
      if (method === 'GET') {
        const m = u.searchParams.get('map') ?? ''
        return this.maps.has(m) ? { kind: 'respond', status: 200, body: this.snapshot(m) } : { kind: 'continue' }   // unseeded GET = read-only, real
      }
      let b: { map?: string; action?: string; layer?: unknown; note?: unknown; v?: unknown } = {}
      try { b = JSON.parse(body ?? '{}') } catch { /* */ }
      const m = String(b.map ?? '')
      if (!this.maps.has(m)) { const why = `save-builder ${b.action} for UNSEEDED map '${m}'`; this.violations.push(why); return { kind: 'abort', why } }
      this.posts.push(`${m}:${b.action}`)
      const s = this.maps.get(m)!, at = new Date().toISOString()
      if (b.action === 'draft') {
        const l = cleanLayer(b.layer); s.draft = this.opts.onDraft ? this.opts.onDraft(l) : l; s.draftAt = Date.now()
        const over = groundPaintOver(b.layer)   // M572: the route's report of paint cut at the cap, mirrored
        return { kind: 'respond', status: 200, body: { ok: true, ...this.snapshot(m), ...(over ? { gpaintOver: over } : {}) } }
      }
      if (b.action === 'publish') {
        this.run(m, planPublish(s.index, s.draft, s.live, at, b.note))
        if (this.opts.onPublish) s.live = this.opts.onPublish(s.live)
        if (s.draftAt === null) s.draftAt = Date.now()
        return { kind: 'respond', status: 200, body: { ok: true, ...this.snapshot(m) } }
      }
      if (b.action === 'rollback') {
        const v = Number(b.v), content = s.versions.get(v)
        const plan = content ? planRollback(s.index, v, content, at) : null
        if (!plan) return { kind: 'respond', status: 404, body: { error: `no version ${String(b.v)} (mock holds ${[...s.versions.keys()].join(',')})` } }
        this.run(m, plan); return { kind: 'respond', status: 200, body: { ok: true, ...this.snapshot(m) } }
      }
      if (b.action === 'check') return { kind: 'respond', status: 200, body: { ok: true, map: m, guarded: true, mock: true } }
      return { kind: 'respond', status: 400, body: { error: 'mock: unknown action' } }
    }
    const lm = /^\/shimmer\/open\/(glade|nyx)-edits$/.exec(u.pathname)   // M446 gn: the Glade's + Nyx's public live layers
    if ((u.pathname === '/shimmer/open/wilds-edits' || lm) && method === 'GET') {
      const m = lm ? lm[1] : u.searchParams.get('map') === 'ather2' ? 'ather2' : 'wilds'
      if (!this.maps.has(m)) return { kind: 'continue' }
      const live = this.maps.get(m)!.live
      return { kind: 'respond', status: 200, body: this.opts.liveFor ? this.opts.liveFor(live) : live }
    }
    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS' && /^\/shimmer\/save-/.test(u.pathname)) {
      const why = `${method} ${u.pathname} (a real store)`; this.violations.push(why); return { kind: 'abort', why }
    }
    return { kind: 'continue' }
  }
  /** route every request of `page` through handle(); call BEFORE the page's first goto */
  async attach(page: Page) {
    await page.setRequestInterception(true)
    page.on('request', (r: HTTPRequest) => {
      if (r.isInterceptResolutionHandled()) return
      let rep: Reply
      try { rep = this.handle(r.method(), r.url(), r.postData()) } catch (e) { rep = { kind: 'abort', why: 'mock threw: ' + String(e) }; this.violations.push(rep.why) }
      if (rep.kind === 'respond') r.respond({ status: rep.status, contentType: 'application/json', headers: { 'Cache-Control': 'no-store' }, body: JSON.stringify(rep.body) }).catch(() => {})
      else if (rep.kind === 'abort') r.abort('blockedbyclient').catch(() => {})
      else r.continue().catch(() => {})
    })
  }
}

/** leave the page while its interception is still on (the editor's unload flush is answered by the mock), then close it */
export async function closeSafely(p: Page) {
  try { await p.goto('about:blank', { waitUntil: 'load', timeout: 30000 }) } catch { /* */ }
  await new Promise(r => setTimeout(r, 500))
  await p.close().catch(() => {})
}

/** READ-ONLY real GET of a builder map (an owner page on the target origin, NO interception) */
export const realGet = (op: Page, map: string) => op.evaluate(async (map: string) => {
  for (let i = 0; i < 6; i++) { const r = await fetch(`/shimmer/save-builder?map=${map}`, { cache: 'no-store' }); if (r.ok) return r.json(); await new Promise(z => setTimeout(z, 1500)) }
  return null }, map) as Promise<Snap | null>
