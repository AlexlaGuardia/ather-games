// ── WORLD BUILDER: THE GLADE AS A MAP (BETA M83 s2a, world lane, 11-22) ──────────────────────────────────────────────────────
// The Glade has no tiles; the builder lays one virtual 1 km grid over its ground function (world/glade-builder.ts). This proves the
// builder works on it end to end, and that the Wilds is untouched by anything done on the Glade.
//   A. non-owner: 403 on GET save-builder?map=glade; the public layer GET /shimmer/open/glade-edits answers 200
//   B. owner opens ?mode=terrain&map=glade: the map is the Glade; Greg's garden is ground, the void between islands is NaN; a stroke
//      out in the void edits nothing; a raise on Greg's garden makes a hill; Fly draws the Glade (terrain, NO sea plane, nothing else)
//   C. Save: the live Glade layer is UNCHANGED (players see nothing until Publish); RELOAD restores the hill from the draft
//   D. PUBLISH: a version, and the public glade-edits now carries the hill's vertices; ROLL BACK: live back byte-for-byte, history grew
//   D2 (s2b). while the hill is LIVE: a FRESH keeper (no owner key) enters the Glade, warps onto Greg's garden and stands on the hill:
//      the walker's ground there = gladeZoneGround + the published delta (= the editor's hill - its base), the keeper's feet on it
//   E. the map buttons switch to the Wilds (its own draft) and the Wilds' draft + live layer never changed
//   F. ALWAYS (finally): the GUARD saw no real-store write; the REAL glade + ather2 stores and the real glade-edits are unchanged.
//      0 page errors.
// (Autosave + the half-land order are proven by builder-check / builder.test.ts.)
// ★ M446 gn (Alex 12-12: SANDBOXED): every editor + game page runs on scripts/lib/mock-builder-store.mts, seeded by ONE read-only
//   real GET of 'glade'. Save / Publish / Roll back land in the mock; the game reads the mock glade-edits. Nothing real is written.
//   --mut-stale-live: game pages get the mock live layer WITHOUT the Glade tile (D + D2 go red).
// SETUP: OWNER_KEY from .env or env (box or edesk; take the browser lock).
//   npx tsx scripts/builder-glade-check.mts [--url https://ather.games] [--out dir] [--mut-stale-live]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { gladeZoneGround } from '../src/app/shimmer/open/ather/glade-cluster'
import { MockBuilderStore, closeSafely, realGet, storeHash, type Snap as MSnap } from './lib/mock-builder-store.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/builder-glade-check')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
type Maps = Record<string, Record<string, number>>
type LayerJ = { tiles?: Maps; water?: Maps; falls?: Maps }
interface Snap { draft: LayerJ; draftAt: number | null; live: LayerJ; index: { live: number | null; versions: { v: number; note: string; from?: number }[] }; state: string }
const canon = (l: LayerJ) => JSON.stringify(['tiles', 'water', 'falls'].map(p => { const m = (l as Record<string, Maps>)[p] ?? {}; return Object.keys(m).sort().map(t => [t, Object.keys(m[t]).sort().map(k => [k, m[t][k]])]) }))
const GREG = { x: -100, z: 110 }, VOID = { x: 280, z: -280 }

const MUT = process.argv.includes('--mut-stale-live')
const realRaw = async (path: string) => { const r = await fetch(`${url}${path}`, { cache: 'no-store' }); if (!r.ok) throw new Error(`${path} ${r.status}`); return r.text() }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.evaluateOnNewDocument('window.__name = (f) => f')
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/glade-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })   // back on the target origin
// READ ONLY: the one real GET per map that seeds the mock (glade) / pins the before-hash (glade, ather2)
const real0 = await realGet(op, 'glade'), realW0 = await realGet(op, 'ather2')
ok(!!real0 && !!realW0, `owner: GET save-builder answers for glade (READ ONLY; ${real0?.index.versions.length ?? '?'} versions, live v${real0?.index.live ?? '-'}) and ather2`)
if (!real0 || !realW0) { await br.close(); console.log('FAIL (no builder)'); process.exit(1) }
const hG0 = storeHash(real0), hW0 = storeHash(realW0), rawG0 = await realRaw('/shimmer/open/glade-edits'), rawW0 = await realRaw('/shimmer/open/wilds-edits?map=ather2')
console.log(`  real stores before: glade ${hG0} ather2 ${hW0}; real glade-edits ${rawG0.length} B`)
const store = new MockBuilderStore([{ ...real0, map: 'glade' } as MSnap], MUT ? { liveFor: l => ({ ...l, tiles: Object.fromEntries(Object.entries(l.tiles ?? {}).filter(([k]) => k !== 'glade')) }) } : {})
if (MUT) console.log('  MUTATION --mut-stale-live: game pages get the mock Glade live layer WITHOUT its tile')
const bget = async (m: string) => (store.maps.has(m) ? store.snapshot(m) : null) as unknown as Snap | null
// the public layer as a keeper's page reads it: a fetch THROUGH the interception (the mock glade-edits)
const mp = await owner.newPage(); await store.attach(mp)
await mp.goto(`${url}/shimmer/open/glade-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const pub = () => mp.evaluate(async () => (await fetch('/shimmer/open/glade-edits', { cache: 'no-store' })).json()) as Promise<LayerJ>
const start = (await bget('glade'))!
const liveBefore = await pub(), liveV0 = start.index.live

async function openEditor() {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 900 })
  p.on('pageerror', e => errs.push('editor: ' + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await store.attach(p)   // ★ before the first goto: every store write of this page lands in the mock
  const r = await p.goto(`${url}/shimmer/dev?mode=terrain&map=glade`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "glade"', { timeout: 240000, polling: 500 })
  return { p, status: r?.status() }
}
// the hook speaks TILE-LOCAL coords; the Glade's tile centre is (-212, 212)
const L = (w: { x: number; z: number }) => ({ x: w.x + 212, z: w.z - 212 })

try {
  // ── A ──
  const anon = await br.createBrowserContext(), ap = await anon.newPage()
  await ap.goto(`${url}/shimmer/open/glade-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const [g1, p1] = await ap.evaluate(async () => [(await fetch('/shimmer/save-builder?map=glade')).status, (await fetch('/shimmer/open/glade-edits')).status])
  ok(g1 === 403 && p1 === 200, `non-owner: GET glade draft ${g1} (want 403), public glade-edits ${p1} (want 200)`)
  await anon.close()

  // ── B ──
  const E1 = await openEditor(); let p = E1.p
  ok(E1.status === 200, `owner: the editor answers ${E1.status} on map=glade`)
  const g = L(GREG), v = L(VOID)
  const h0 = await p.evaluate(`window.__terrain.heightAt(${g.x}, ${g.z})`) as number, hv = await p.evaluate(`window.__terrain.heightAt(${v.x}, ${v.z})`) as number
  ok(Number.isFinite(h0) && Number.isNaN(hv), `Greg's garden is ground (${h0?.toFixed?.(2)} m), the void is not (${hv})`)
  await p.evaluate(`window.__terrain.stroke('raise', ${v.x}, ${v.z}, 20, 1, 4)`)
  ok((await p.evaluate('window.__terrain.dirty()') as string[]).length === 0, 'a stroke in the void edits nothing')
  await p.evaluate(`window.__terrain.stroke('raise', ${g.x}, ${g.z}, 14, 1, 8)`)
  const hill = await p.evaluate(`window.__terrain.heightAt(${g.x}, ${g.z})`) as number
  ok(hill - h0 > 6, `a hill on Greg's garden: ${h0.toFixed(1)} -> ${hill.toFixed(1)} m`)
  await p.screenshot({ path: `${out}/glade-map.png` })
  await p.click('[data-testid="view-fly"]')
  await p.waitForFunction('typeof window.__builderFly?.scene === "function" && window.__builderFly.scene().tiles > 0', { timeout: 120000, polling: 500 })
  await new Promise(r => setTimeout(r, 4000))
  const sc = await p.evaluate('window.__builderFly.scene()') as { tiles: number; sea: number; ring: number; other: string[] }
  ok(sc.tiles === 1 && sc.sea === 0 && sc.other.length === 0, `Fly draws the Glade: ${JSON.stringify(sc)} (want 1 terrain mesh, no sea, nothing else)`)
  await p.screenshot({ path: `${out}/glade-fly.png` })

  // ── C ──
  ok(await p.evaluate('window.__terrain.save()') === true, 'Save: the draft is written')
  ok(canon(await pub()) === canon(liveBefore), 'the LIVE Glade layer is unchanged: players see nothing until Publish')
  await closeSafely(p)
  const E2 = await openEditor(); p = E2.p
  const hill2 = await p.evaluate(`window.__terrain.heightAt(${g.x}, ${g.z})`) as number
  ok(Math.abs(hill2 - hill) < 0.05, `RELOAD: the draft restores the hill (${hill2.toFixed(2)} vs ${hill.toFixed(2)} m)`)

  // ── D ──
  const pubOk = await p.evaluate(`window.__terrain.publish('check: builder-glade-check')`), published = pubOk === true
  const afterPub = await bget('glade'), livePub = await pub()
  ok(published && (afterPub?.index.live ?? 0) > (liveV0 ?? 0), `PUBLISH: ok ${pubOk}, live v${liveV0 ?? '-'} -> v${afterPub?.index.live}`)
  const nPub = Object.keys(livePub.tiles?.glade ?? {}).length, nBefore = Object.keys(liveBefore.tiles?.glade ?? {}).length
  ok(nPub > nBefore, `the public glade-edits now carries the hill (${nBefore} -> ${nPub} vertices)`)

  // ── D2 (s2b): the GAME stands a fresh keeper on the published hill ──
  {
    const kc = await br.createBrowserContext(), kp = await kc.newPage(); await kp.setViewport({ width: 1100, height: 760 })
    kp.on('pageerror', e => errs.push('game: ' + String(e).slice(0, 200)))
    await kp.evaluateOnNewDocument('window.__name = (f) => f')
    await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
    await store.attach(kp)   // the game reads the MOCK glade-edits (and its store writes are guarded)
    const A = (fn: string, ...a: unknown[]) => kp.evaluate((f: string, x: unknown[]) => (window as any).__ather?.[f]?.(...x), fn, a)
    await kp.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
    await kp.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await new Promise(r => setTimeout(r, 2000))
    if ((await A('zone')) !== 'glade') await A('travel', { kind: 'glade' })
    for (let i = 0; i < 60 && (await A('zone')) !== 'glade'; i++) await new Promise(r => setTimeout(r, 1000))
    ok((await A('zone')) === 'glade', `fresh keeper: in the Glade (zone ${await A('zone')})`)
    await new Promise(r => setTimeout(r, 3000))   // the layer fetch lands
    await A('gladeAt', GREG.x, GREG.z, 0); await new Promise(r => setTimeout(r, 2500))
    const base = gladeZoneGround(GREG.x, GREG.z), want = hill - h0
    const gy = await A('ground', GREG.x, GREG.z) as number, st = await A('state') as { px: number; py: number; pz: number }
    ok(Number.isFinite(gy) && Math.abs((gy - base) - want) < 0.6, `the game's ground on Greg's garden: ${base.toFixed(2)} -> ${gy?.toFixed?.(2)} m (+${(gy - base).toFixed(2)}, the editor's hill +${want.toFixed(2)})`)
    ok(Math.hypot(st.px - GREG.x, st.pz - GREG.z) < 1.5 && Math.abs(st.py - gy) < 0.3, `the keeper stands ON the hill (feet ${st.py?.toFixed(2)} m at ${st.px?.toFixed(1)}, ${st.pz?.toFixed(1)})`)
    await A('look', Math.PI, -0.25); await new Promise(r => setTimeout(r, 1500))
    await kp.screenshot({ path: `${out}/game-on-hill.png` })
    await kc.close()   // (not closeSafely: about:blank would run the birthRune init script and throw SecurityError)
  }
  const back = liveV0 ?? 1
  const rbOk = await p.evaluate(`window.__terrain.rollback(${back})`)
  const afterRb = await bget('glade')
  ok(rbOk === true && afterRb?.index.versions.at(-1)?.from === back, `ROLL BACK to v${back}: ok ${rbOk}, now v${afterRb?.index.live}`)
  ok(canon(await pub()) === canon(liveBefore), 'the live Glade layer is back, byte-for-byte')
  ok((afterRb?.index.versions.length ?? 0) > (afterPub?.index.versions.length ?? 0), `the history GREW (${afterPub?.index.versions.length} -> ${afterRb?.index.versions.length})`)

  // ── E ──
  await p.click('[data-testid="map-ather2"]')   // M446: the Wilds button = the v2 map 'ather2' (M396 s2; 'wilds' = v1, unlisted)
  await p.waitForFunction('window.__terrain?.map === "ather2" && window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  ok(new URL(p.url()).searchParams.get('map') === 'ather2', 'the Wilds button switches the editor to the Wilds (url says map=ather2)')
  await closeSafely(p)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally {
  // ── F. (M446 gn mock) nothing to put back: the REAL stores + real live routes must be exactly as before ──
  try {
    await closeSafely(mp); await new Promise(r => setTimeout(r, 1000))
    ok(store.violations.length === 0, `GUARD: no request tried to write a real store (${store.violations.length}${store.violations.length ? ': ' + store.violations.slice(0, 3).join(' | ') : ''})`)
    ok(['glade:draft', 'glade:publish', 'glade:rollback'].every(x => store.posts.includes(x)), `the editor's writes went to the mock store (${store.posts.length}: ${[...new Set(store.posts)].join(', ')})`)
    const hG1 = storeHash(await realGet(op, 'glade')), hW1 = storeHash(await realGet(op, 'ather2'))
    ok(hG1 === hG0, `the REAL glade store is untouched (${hG1})`)
    ok(hW1 === hW0, `the REAL ather2 store is untouched (${hW1})`)
    ok((await realRaw('/shimmer/open/glade-edits')) === rawG0 && (await realRaw('/shimmer/open/wilds-edits?map=ather2')) === rawW0, `the REAL glade-edits + ather2 live routes byte-identical (${rawG0.length} B, ${rawW0.length} B)`)
  } catch (e) { ok(false, `REAL-STORE READ FAILED: ${String(e)}`) }
  await br.close()
}
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(`shots: ${out}`)
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
