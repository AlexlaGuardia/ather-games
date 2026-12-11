// -- M84 11-30: A PUBLISHED ZONE CLEARS THE WILDS' GENERATED SCENERY (world lane) --
// Owner, API only: a probe keeper (1280x800, no owner key) reads the Wilds nodes round Greg's waymark (window.__wildsNodes: the
// boot ring streams even while the keeper wakes in the Glade) and picks the densest 12 m square of trees + crystals 40-600 m off.
// A zone there (12 x 12 m, one wide wall) goes onto the live Wilds layer and is PUBLISHED. A FRESH keeper: no tree, crystal or
// stone stands on the zone's ground + 3 m, the trees round it still stand (the same ids). ALWAYS: roll back to the start live
// version (live JSON identical), draft back exactly; then a fresh keeper finds the very same trees + nodes back on that ground.
// Before M84 11-30 a zone cleared nothing: FAIL. M446 s39: READ ONLY now, the zone is never published: the keeper's tab is served a
// scratch live layer (live + the zone); --mut-no-zone serves live alone (the clear assert must go red). Run on the EliteDesk (the box can't render the Wilds): tools/edesk-check.sh
//   OWNER_KEY=... npx tsx scripts/m84-wilds-trees-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { WILDS_DIR, WILDS_EDITS_URL } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const MUT_NO_ZONE = process.argv.includes('--mut-no-zone')
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m84-wilds-trees-check')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/glade-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
type Snap = { draft: Record<string, unknown>; live: Record<string, unknown>; index: { live: number | null; versions: { v: number }[] } }
const bget = (map: string) => op.evaluate(async (m: string) => { for (let i = 0; i < 6; i++) { const r = await fetch(`/shimmer/save-builder?map=${m}`, { cache: 'no-store' }); if (r.ok) return r.json(); await new Promise(z => setTimeout(z, 1500)) } return null }, map) as Promise<Snap | null>
const bpost = (map: string, body: Record<string, unknown>) => op.evaluate(async (m: string, b: Record<string, unknown>) => { const r = await fetch('/shimmer/save-builder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map: m, ...b }) }); return r.ok ? r.json() : { status: r.status, text: await r.text() } }, map, body) as Promise<(Snap & { status?: number }) | null>
// M446 s39: the live Wilds is v2 (M396 s2): its owner layer is builder map 'ather2', read at WILDS_EDITS_URL (the old map 'wilds' = v1 only)
const pubText = async (map: string) => { const r = await fetch(url + (map === 'ather2' ? WILDS_EDITS_URL : `/shimmer/open/${map}-edits`), { cache: 'no-store' }); if (!r.ok) throw new Error(`${map}-edits ${r.status}`); return JSON.stringify(await r.json()) }
const panelsOf = (kp: Page) => kp.evaluate(() => [...document.querySelectorAll('[data-panel]')].map(e => e.getAttribute('data-panel')).filter(Boolean)) as Promise<string[]>
const zp = (kp: Page) => kp.evaluate(() => ((window as any).__zoneParts?.() ?? null)?.filter((q: { key: string }) => q.key.startsWith('zc-')) ?? null) as Promise<{ key: string; item: string; x: number; z: number; y: number }[] | null>
// M446 s39 READ ONLY (Alex's live save): no draft / publish / rollback any more. The zone rides a SCRATCH live layer served to the
// keeper's tab only (its GET /shimmer/open/wilds-edits answered in the page, as m85-scenery-check); the real store is hashed before/after.
let served = 0
async function freshKeeper(path: string, scratch?: string) {
  const ctx = await br.createBrowserContext(), kp = await ctx.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  if (scratch) { await kp.setRequestInterception(true); kp.on('request', r => { if (r.method() === 'GET' && r.url().includes(WILDS_EDITS_URL)) { served++; r.respond({ status: 200, contentType: 'application/json', body: scratch }) } else r.continue() }) }
  kp.on('pageerror', e => errs.push(`${path}: ` + String(e).slice(0, 200)))
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await kp.goto(`${url}${path}`, { waitUntil: 'load', timeout: 240000 })
  return { ctx, kp }
}
// the check's zone: 8 x 6 m, the wall across its middle (zone-local 4, 3; q 0 = along x), Shop smokehouse, front = `front`
type N = { id: string; x: number; z: number; kind: string }
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }).tiles
const g = tiles.find(t => t.name === 'first-wilds')!, GX = g.tx * 1000 - 300, GZ = g.ty * 1000 + 300   // Greg's waymark (first-wilds -300, 300)
// M446 s39: the v2 Wilds stand sparser than v1 (12-11: the densest square within 300 m held 2): search 600 m, the >= 3 bar unchanged
const MARGIN = 3, SIDE = 12, SEARCH = 600
// every node within r of a point, once the boot ring is in (the game's own probe)
async function nodes(kp: Page, x: number, z: number, r: number): Promise<N[]> {
  await kp.waitForFunction(() => typeof (window as any).__wildsNodes === 'function' && ((window as any).__ather?.wildsLoaded?.().length ?? 0) > 0, { timeout: 300000, polling: 1000 })
  await sleep(1500)
  const n = await kp.evaluate((a: number, b: number, c: number) => (window as any).__wildsNodes(a, b, c), x, z, r) as { trees: N[]; crystals: N[] }
  return [...n.trees.map(t => ({ ...t, kind: 'tree:' + t.kind })), ...n.crystals]
}
const inZone = (q: { x: number; z: number }, s: { x: number; z: number }, m: number) => q.x >= s.x - m && q.x <= s.x + SIDE + m && q.z >= s.z - m && q.z <= s.z + SIDE + m

const start = await bget('ather2')
ok(!!start, 'owner: the wilds builder draft answers')
if (!start) { await br.close(); process.exit(1) }
const realKey = (s: Snap) => JSON.stringify([s.draft, s.live, s.index.live, s.index.versions.length])
const startDraft = realKey(start), liveText0 = await pubText('ather2')
let published = false, spot: { x: number; z: number } | null = null, before: N[] = []
try {
  const probe = await freshKeeper('/shimmer/open/ather?spine=0&hour=13')
  const all = await nodes(probe.kp, GX, GZ, SEARCH)
  await probe.ctx.close()
  let best = { x: 0, z: 0, n: -1 }
  for (let dz = -SEARCH; dz <= SEARCH - 12; dz += 6) for (let dx = -SEARCH; dx <= SEARCH - 12; dx += 6) {
    if (Math.hypot(dx, dz) < 40) continue
    const s = { x: GX + dx, z: GZ + dz }, n = all.filter(q => inZone(q, s, 0)).length
    if (n > best.n) best = { ...s, n }
  }
  spot = { x: best.x, z: best.z }
  before = all.filter(q => inZone(q, spot!, MARGIN))
  ok(before.length >= 3, `wilds: the generator stands ${before.length} trees/nodes on a 12 m square + 3 m at (${spot.x}, ${spot.z}) (${[...new Set(before.map(q => q.kind))].join(', ')})`)
  const Z = { id: 'zc-m84trees', x0: spot.x, z0: spot.z, x1: spot.x + SIDE, z1: spot.z + SIDE, h: 0, prev: {}, tag: null, build: [{ id: 'w', item: 'goldwood_panel_wide', x: 6, z: 6, q: 0 }] }
  const liveL = JSON.parse(liveText0) as { zones?: unknown[] }
  const scratch = JSON.stringify({ ...liveL, zones: [...(liveL.zones ?? []), ...(MUT_NO_ZONE ? [] : [Z])] }); published = true
  if (MUT_NO_ZONE) console.log('  MUTATION --mut-no-zone: the scratch layer = live only (the zone left out): the clear assert must go RED')
  const { ctx, kp } = await freshKeeper('/shimmer/open/ather?spine=0&hour=13', scratch)
  const now = await nodes(kp, spot.x + 6, spot.z + 6, 60)
  ok(served > 0, `wilds: the keeper's tab read the scratch live layer (live + the check zone) (${served} GET)`)
  const on = now.filter(q => inZone(q, spot!, MARGIN)), ring = now.filter(q => !inZone(q, spot!, MARGIN)), ids = new Set(now.map(q => q.id))
  const ringBefore = all.filter(q => !inZone(q, spot!, MARGIN) && Math.abs(q.x - spot!.x - 6) < 60 && Math.abs(q.z - spot!.z - 6) < 60 && q.kind !== 'stone')
  ok(on.length === 0, `wilds: published, nothing generated stands on the zone's ground + 3 m (${on.length}${on.length ? ': ' + on.slice(0, 4).map(q => `${q.kind}@${(q.x - spot!.x).toFixed(1)},${(q.z - spot!.z).toFixed(1)}`).join(' ') : ''})`)
  ok(ringBefore.length > 0 && ringBefore.every(q => ids.has(q.id)), `wilds: every tree / node round it still stands, same ids (${ringBefore.filter(q => ids.has(q.id)).length}/${ringBefore.length}; ${ring.length} in the 60 m square past the margin)`)
  await ctx.close()
} catch (e) { ok(false, `wilds threw: ${String(e).slice(0, 300)}`) }
finally {
  try {
    const end = await bget('ather2')
    ok(!!end && realKey(end) === startDraft, 'wilds: the REAL store (draft, live, versions) is untouched')
    ok(await pubText('ather2') === liveText0, 'wilds: the public live layer is untouched (JSON identical)')
  } catch (e) { ok(false, `store re-read failed: ${String(e)}`) }
}
if (published && spot) {
  const { ctx, kp } = await freshKeeper('/shimmer/open/ather?spine=0&hour=13')
  const back = (await nodes(kp, spot.x + 6, spot.z + 6, 60)).filter(q => inZone(q, spot!, MARGIN)), ids = new Set(back.map(q => q.id))
  ok(back.length === before.length && before.every(q => ids.has(q.id)), `rolled back: the very same trees + nodes are back on that ground (${back.length} vs ${before.length} before)`)
  await ctx.close()
}
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(`shots: ${out}`)
console.log(fails ? `\n${fails} FAILED` : '\nPASS')
process.exit(fails ? 1 : 0)
