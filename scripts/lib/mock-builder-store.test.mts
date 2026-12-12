// M446 mock-store guard: the store answers the editor in memory and ABORTS every other real-store write.
//   npx tsx scripts/lib/mock-builder-store.test.mts
import { MockBuilderStore, storeHash, type Snap } from './mock-builder-store.mts'
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const O = 'https://ather.games'
const L = (n: number) => ({ v: 1 as const, tiles: { 'w-4_-2': { '7': n } }, water: {}, falls: {} })
const seed = (): Snap => ({ map: 'ather2', draft: L(1), draftAt: 1, live: L(2), index: { map: 'ather2', live: 3, versions: [{ v: 1, at: 'a', note: 'x', size: {} as never }, { v: 3, at: 'b', note: 'y', size: {} as never }] }, state: 'unpublished changes' })
const post = (b: object) => JSON.stringify(b)

const s = new MockBuilderStore([seed()])
const g = s.handle('GET', `${O}/shimmer/save-builder?map=ather2`, undefined)
ok(g.kind === 'respond' && (g.body as Snap).draft.tiles['w-4_-2']['7'] === 1, 'GET ather2 = the mock snapshot')
ok(s.handle('GET', `${O}/shimmer/save-builder?map=glade`, undefined).kind === 'continue', 'GET an unseeded map = read-only, passes')
const d = s.handle('POST', `${O}/shimmer/save-builder`, post({ map: 'ather2', action: 'draft', layer: L(9) }))
ok(d.kind === 'respond' && s.snapshot('ather2').draft.tiles['w-4_-2']['7'] === 9, 'POST draft lands in the mock')
const p = s.handle('POST', `${O}/shimmer/save-builder`, post({ map: 'ather2', action: 'publish', note: 'check: t' }))
const sp = s.snapshot('ather2')
ok(p.kind === 'respond' && sp.index.live === 4 && sp.live.tiles['w-4_-2']['7'] === 9, `publish: live v${sp.index.live} = the draft (the game's planPublish)`)
const lv = s.handle('GET', `${O}/shimmer/open/wilds-edits?map=ather2`, undefined)
ok(lv.kind === 'respond' && (lv.body as Snap['live']).tiles['w-4_-2']['7'] === 9, 'the public live route answers the mock live layer')
const rb = s.handle('POST', `${O}/shimmer/save-builder`, post({ map: 'ather2', action: 'rollback', v: 3 }))
const sr = s.snapshot('ather2')
ok(rb.kind === 'respond' && sr.index.live === 5 && sr.live.tiles['w-4_-2']['7'] === 2 && sr.draft.tiles['w-4_-2']['7'] === 2 && sr.index.versions.at(-1)?.from === 3, 'rollback to the pre-check live version: live + draft back, a new version')
ok((s.handle('POST', `${O}/shimmer/save-builder`, post({ map: 'ather2', action: 'rollback', v: 2 })) as { status?: number }).status === 404, 'rollback to a version the mock never held = 404 (never the real store)')
// THE GUARD
const n0 = s.violations.length
ok(s.handle('POST', `${O}/shimmer/save-builder`, post({ map: 'wilds', action: 'draft', layer: L(1) })).kind === 'abort', 'GUARD: save-builder POST for an unseeded map is ABORTED')
ok(s.handle('POST', `${O}/shimmer/save-wilds-edit`, post({ tiles: {} })).kind === 'abort', 'GUARD: POST save-wilds-edit is ABORTED')
ok(s.handle('PUT', `${O}/shimmer/save-map`, '{}').kind === 'abort', 'GUARD: PUT save-map is ABORTED')
ok(s.violations.length === n0 + 3, `GUARD: each recorded as a violation (${s.violations.length - n0})`)
ok(s.handle('POST', `${O}/api/keeper/save`, '{}').kind === 'continue' && s.handle('GET', `${O}/shimmer/save-builder?map=x`, undefined).kind === 'continue', 'non-store traffic passes')
ok(s.posts.join(',') === 'ather2:draft,ather2:publish,ather2:rollback,ather2:rollback', `posts logged: ${s.posts.join(',')}`)
ok(storeHash(seed()) === storeHash(seed()) && storeHash(seed()) !== storeHash(sr), 'storeHash tells two stores apart')
// M446 gn: the Glade + Nyx live layers are their own routes
const gseed = (map: string): Snap => ({ ...seed(), map, draft: L(5), live: L(6) })
const s2 = new MockBuilderStore([gseed('glade'), gseed('nyx')])
s2.handle('POST', `${O}/shimmer/save-builder`, post({ map: 'glade', action: 'publish', note: 'check: g' }))
const gl = s2.handle('GET', `${O}/shimmer/open/glade-edits`, undefined), nl = s2.handle('GET', `${O}/shimmer/open/nyx-edits`, undefined)
ok(gl.kind === 'respond' && (gl.body as Snap['live']).tiles['w-4_-2']['7'] === 5, 'GET glade-edits = the mock Glade live layer (after a mock publish)')
ok(nl.kind === 'respond' && (nl.body as Snap['live']).tiles['w-4_-2']['7'] === 6, 'GET nyx-edits = the mock Nyx live layer (its own map, untouched by the Glade publish)')
ok(s.handle('GET', `${O}/shimmer/open/glade-edits`, undefined).kind === 'continue' && s2.handle('GET', `${O}/shimmer/open/wilds-edits?map=ather2`, undefined).kind === 'continue', 'an unseeded map\'s live route passes (read-only, real)')
const s3 = new MockBuilderStore([gseed('glade')], { liveFor: l => ({ ...l, tiles: {} }) })
const gm = s3.handle('GET', `${O}/shimmer/open/glade-edits`, undefined)
ok(gm.kind === 'respond' && Object.keys((gm.body as Snap['live']).tiles).length === 0, 'liveFor (a check\'s --mut-stale-live) applies to the Glade route too')
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
