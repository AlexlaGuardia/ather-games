// ── BETA M272 s1: THE GARDENS CLEARED OF GENERATED DECOR (Alex 11-29: "i could just place them myself in creative if we can simply
// clean off the placeholder trees") ──
//   keeper (fresh, 390x844): the home Green (zone plot) draws NO generated meadow trees and NO generated grass/flower cover;
//     the Glade (zone glade) draws NO generated meadow trees, and its gathering nodes are still there.
//   owner (on the box, 1280x900): Creative (World Builder, map=glade, Place mode) puts a tree, tall grass and white flowers, Save,
//     RELOAD: the draft brings all 3 back. READ ONLY: every save-builder POST is answered in the page and the reload is served that
//     mock draft (ather.games is Alex's live save); the real store is hashed before and after.
//   OWNER_KEY=... npx tsx scripts/m272-garden-clear-check.mts [--url https://ather.games] [--out docs/looks/m272-2026-11-29] [--tag after]
import puppeteer, { type Page } from 'puppeteer-core'
import { createHash } from 'crypto'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { MOONWELL } from '../src/app/shimmer/open/ather/moonwell'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m272-2026-11-29'), tag = flag('--tag', 'after')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)
type W = any
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const until = async (f: () => Promise<unknown>, ms = 60000) => { for (let t = 0; t < ms; t += 1000) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }

// ── the keeper: home Green, then the Glade ──
try {
  const g = await (await br.createBrowserContext()).newPage(); g.on('pageerror', e => errs.push('game: ' + String(e).slice(0, 200)))
  await g.setViewport({ width: 1280, height: 800 }); await g.evaluateOnNewDocument('window.__name = (f) => f')
  // M71 s1 (ffb35d448): no garden before Greg's fold, so a fresh keeper wakes at the Glade; the home Green needs a folded save (as m124 seeds it)
  await g.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); if (!sessionStorage.getItem('m272tut')) { sessionStorage.setItem('m272tut', '1'); localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true })) } })
  await g.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 }); await g.waitForFunction(() => typeof (window as W).__ather?.travel === 'function', { timeout: 240000 })
  await until(() => g.evaluate(() => (window as W).__ather?.zone?.() === 'plot'), 120000); await sleep(4000)
  await dismissStartCard(g, 30000).catch(async e => { console.log('  ' + String(e)); await g.screenshot({ path: `${out}/${tag}-debug-card.png` as `${string}.png` }) })
  await until(() => g.evaluate(() => !!(window as W).__garden), 60000); await sleep(6000)
  const home = await g.evaluate(() => { const w = window as W; return { zone: w.__ather?.zone?.(), garden: w.__garden ? { trees: w.__garden.meadowTrees, crowns: w.__garden.crowns(), linked: w.__garden.linked } : null, cover: w.__cover ? w.__cover.total?.() ?? w.__cover.inside(-1e4, 1e4, -1e4, 1e4) : 0 } })
  console.log('  home', JSON.stringify(home))
  ok(home.zone === 'plot' && home.garden && home.garden.trees === 0 && home.garden.crowns === 0, `home Green: no generated meadow trees (frame ${home.garden?.trees}, drawn ${home.garden?.crowns})`)
  ok(home.cover === 0, `home Green: no generated grass/flower cover (${home.cover} tufts)`)
  await g.evaluate(() => (window as W).__ather.look?.(0, -0.25)); await sleep(2500)
  await g.screenshot({ path: `${out}/${tag}-home-390.png` as `${string}.png` })
  for (let i = 0; i < 30 && !(await g.evaluate(() => (window as W).__ather?.zone?.() === 'glade')); i++) { await g.evaluate(() => (window as W).__ather.travel({ kind: 'glade' })); await sleep(4000) }
  await until(() => g.evaluate(() => !!(window as W).__garden && !!(window as W).__gatherNodes), 90000); await sleep(8000)
  await dismissStartCard(g, 15000).catch(() => {})
  const glade = await g.evaluate(() => { const w = window as W; return { zone: w.__ather?.zone?.(), garden: w.__garden ? { trees: w.__garden.meadowTrees, crowns: w.__garden.crowns() } : null, moon: w.__moonwell?.trees?.()?.length ?? null, nodes: w.__gatherNodes ?? null } })
  console.log('  glade', JSON.stringify(glade))
  ok(glade.zone === 'glade' && glade.garden && glade.garden.trees === 0 && glade.garden.crowns === 0 && (glade.moon ?? 0) === 0, `Glade: no generated meadow trees (frame ${glade.garden?.trees}, drawn ${glade.garden?.crowns}, moonwell probe ${glade.moon})`)
  ok(glade.nodes && glade.nodes.trees + glade.nodes.crystals > 0, `Glade: gathering nodes still there (${glade.nodes?.trees} trees, ${glade.nodes?.crystals} crystals)`)
  await g.evaluate(() => (window as W).__ather.look?.(0, -0.25)); await sleep(2500)
  await g.screenshot({ path: `${out}/${tag}-glade-390.png` as `${string}.png` })
  // the valley toward the Moonwell, where the generated trees stood thickest by the water (M160)
  await g.evaluate((x: number, z: number) => (window as W).__ather.gladeAt?.(x, z, 0), MOONWELL.x, MOONWELL.z + 28); await sleep(9000)
  await g.screenshot({ path: `${out}/${tag}-glade-moonwell-390.png` as `${string}.png` })
  await g.close()
} catch (e) { ok(false, `keeper crashed: ${String(e).slice(0, 300)}`) }

// ── the owner: Creative placement survives a reload (mock store, nothing written) ──
if (!KEY) { console.log('  (no OWNER_KEY: owner leg skipped)'); ok(false, 'owner leg needs OWNER_KEY') }
else try {
  const o = await (await br.createBrowserContext()).newPage(); o.on('pageerror', e => errs.push('editor: ' + String(e).slice(0, 200)))
  await o.setViewport({ width: 1280, height: 900 }); await o.evaluateOnNewDocument('window.__name = (f) => f')
  let mockDraft: any = null, realBody: any = null; const posts: string[] = []
  await o.setRequestInterception(true)
  o.on('request', r => {
    const u = r.url()
    if (!u.includes('/shimmer/save-builder')) { r.continue(); return }
    if (r.method() === 'POST') { const b = JSON.parse(r.postData() ?? '{}'); posts.push(b.action); if (b.action === 'draft') mockDraft = b.layer
      r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, map: 'glade', draft: b.layer, draftAt: Date.now(), live: realBody?.live ?? b.layer, index: realBody?.index ?? { map: 'glade', live: 0, versions: [] }, state: 'unpublished changes' }) }); return }
    if (mockDraft && realBody && u.includes('map=glade') && !r.headers()['x-m272-real']) { r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...realBody, draft: mockDraft, draftAt: Date.now() }) }); return }
    r.continue()
  })
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const store = () => o.evaluate(async () => (await fetch('/shimmer/save-builder?map=glade', { cache: 'no-store', headers: { 'x-m272-real': '1' } })).json()) as Promise<any>
  const before = await store(); realBody = before
  const openFly = async () => {
    await o.goto(`${url}/shimmer/dev?mode=terrain&map=glade`, { waitUntil: 'load', timeout: 240000 })
    await o.waitForFunction('window.__terrain?.ready === true && window.__terrain?.map === "glade"', { timeout: 240000, polling: 500 })
  }
  await openFly()
  const props = () => o.evaluate(() => (window as W).__terrain.props()) as Promise<any[]>
  const base = await props()
  ok(Array.isArray(base), `owner: Creative opens the Glade with Alex's ${base.length} placed pieces`)
  await o.click('[data-testid="view-fly"]')
  await o.waitForFunction('typeof window.__builderFly?.drawnAt === "function" && window.__builderFly.scene().tiles > 0', { timeout: 120000, polling: 500 })
  const AT = { x: -100, z: 130 }
  await o.evaluate((a: { x: number; z: number }) => { const T = (window as W).__terrain, c = T.origin(); (window as W).__builderFly.setCam({ x: a.x, z: a.z + 12, y: T.heightAt(a.x - c.x, a.z - c.z) + 8, yaw: 0, pitch: -0.5, top: false }) }, AT); await sleep(4000)
  await o.keyboard.press('KeyP'); await sleep(1200)
  const fr = (await (await o.$('[data-testid="fly-frame"]'))!.boundingBox())!
  for (let i = 0; i < 4 && !(await o.evaluate(() => (window as W).__builderFly.locked())); i++) { await o.mouse.click(fr.x + fr.width / 2, fr.y + fr.height / 2 - 60); await sleep(1500) }
  let treeK: string | null = null
  const choose = async (k: string) => { await o.keyboard.press('KeyE'); await sleep(700); await o.waitForSelector('[data-testid^="place-item-"]', { timeout: 15000 })
    treeK ??= await o.evaluate(() => [...document.querySelectorAll('[data-testid^="place-item-tree:"]')].map(e => e.getAttribute('data-testid')!.slice(11))[0] ?? null)
    const sel = `[data-testid="place-item-${k === 'tree' ? treeK : k}"]`
    if (await o.$(sel)) await o.click(sel); else console.log(`  no palette entry ${sel}`)
    await sleep(400); await o.keyboard.press('KeyE'); await sleep(1600)
    for (let i = 0; i < 4 && !(await o.evaluate(() => (window as W).__builderFly.locked())); i++) { await o.mouse.click(fr.x + fr.width / 2, fr.y + fr.height / 2 - 60); await sleep(1500) } }
  const put = async (x: number, z: number) => { const n = (await props()).length; await o.evaluate((a: number, b: number) => (window as W).__terrain.place.put(a, b), x, z); await sleep(900); const q = await props(); return q.length > n ? q[q.length - 1] : null }
  const kinds = ['tree', 'filler:grass-tall', 'filler:flowers-white'], ids: string[] = [], got: string[] = []
  for (const [n, k] of kinds.entries()) { await choose(k).catch(e => console.log(`  choose ${k}: ${String(e).slice(0, 120)}`)); const p = await put(AT.x + n * 4, AT.z); console.log(`  put ${k}: ${p ? p.id + ' ' + p.k : 'refused ' + await o.evaluate(() => (window as W).__terrain.status())}`); if (p) { ids.push(p.id); got.push(p.k) } }
  ok(ids.length === 3 && /^tree:/.test(got[0]) && got[1] === 'filler:grass-tall' && got[2] === 'filler:flowers-white', `owner: Creative places a tree, tall grass and white flowers in the Glade (${got.join(', ')})`)
  await o.screenshot({ path: `${out}/${tag}-creative-placed.png` as `${string}.png` })
  await o.evaluate(() => (window as W).__terrain.save()); await sleep(3000)
  ok(posts.includes('draft') && mockDraft, `owner: Save sends the draft (${posts.join(',')}) (answered in the page)`)
  await openFly(); await sleep(2000)
  const after = await props()
  ok(ids.length > 0 && ids.every(id => after.some(p => p.id === id)), `owner: after a RELOAD the ${ids.length} placed pieces are back (${after.length} pieces)`)
  const real = await store()
  ok(hash(real.draft) === hash(before.draft) && hash(real.live) === hash(before.live), 'owner: the real store is untouched')
  await o.close()
} catch (e) { ok(false, `owner crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors ${errs.slice(0, 3).join(' | ')}`)
await br.close(); console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
