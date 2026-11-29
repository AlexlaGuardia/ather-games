// ── BETA M272 s2: THE GARDEN DECOR TREES IN CREATIVE (Pearlwood = the Green's, Mirebough = the Glade's; Alex places them by hand) ──
//   owner (on the box, 1280x900): Creative on the Glade (World Builder, map=glade, Scenery mode): the kit lists Mirebough and NOT
//     Pearlwood; Mirebough is put down, Save, RELOAD: the draft brings it back. Creative on the Wilds: no decor tree in its kit.
//     READ ONLY: every save-builder POST is answered in the page and the reload is served that mock draft (ather.games is Alex's live
//     save); the real store is hashed before and after.
//   keeper (fresh, 390x844): the Glade with a Mirebough in its PUBLISHED layer (glade-edits answered in the page: the real layer plus
//     one piece) draws it (window.__scenery), shot from beside it.
//   The Green has no Creative map yet (M272 s1b), so Pearlwood is checked as offered NOWHERE (the Glade's and the Wilds' kits).
//   OWNER_KEY=... npx tsx scripts/m272-decor-trees-check.mts [--url https://ather.games] [--out docs/looks/m272-trees-2026-11-29]
import puppeteer, { type Page } from 'puppeteer-core'
import { createHash } from 'crypto'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m272-trees-2026-11-29')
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
const AT = { x: -100, z: 130 }

// ── the owner: the Glade's kit, place + reload (mock store), then the Wilds' kit ──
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
  const store = (map: string) => o.evaluate(async (m: string) => (await fetch(`/shimmer/save-builder?map=${m}`, { cache: 'no-store', headers: { 'x-m272-real': '1' } })).json(), map) as Promise<any>
  const before = await store('glade'), wildsBefore = await store('wilds'); realBody = before
  const frame = async () => (await (await o.$('[data-testid="fly-frame"]'))!.boundingBox())!
  const lock = async () => { const fr = await frame(); for (let i = 0; i < 4 && !(await o.evaluate(() => (window as W).__builderFly.locked())); i++) { await o.mouse.click(fr.x + fr.width / 2, fr.y + fr.height / 2 - 60); await sleep(1500) } }
  const openFly = async (map: string) => {
    await o.goto(`${url}/shimmer/dev?mode=terrain&map=${map}`, { waitUntil: 'load', timeout: 240000 })
    await o.waitForFunction(`window.__terrain?.ready === true && window.__terrain?.map === "${map}"`, { timeout: 240000, polling: 500 })
    await o.click('[data-testid="view-fly"]')
    await o.waitForFunction('typeof window.__builderFly?.drawnAt === "function" && window.__builderFly.scene().tiles > 0', { timeout: 180000, polling: 500 })
    await o.evaluate((a: { x: number; z: number }) => { const T = (window as W).__terrain, c = T.origin(), h = T.heightAt(a.x - c.x, a.z - c.z); (window as W).__builderFly.setCam({ x: a.x, z: a.z + 16, y: (Number.isFinite(h) ? h : 5) + 7, yaw: 0, pitch: -0.3, top: false }) }, AT); await sleep(3000)
    await o.keyboard.press('KeyP'); await sleep(1200); await lock()
  }
  const kit = async () => { await o.keyboard.press('KeyE'); await sleep(800); await o.waitForSelector('[data-testid^="place-item-"]', { timeout: 15000 })
    return o.$$eval('[data-testid^="place-item-"]', a => a.map(e => (e as HTMLElement).dataset.testid!.slice(11))) }
  const props = () => o.evaluate(() => (window as W).__terrain.props()) as Promise<any[]>

  await openFly('glade')
  const items = await kit()
  ok(items.includes('decor:mirebough'), `owner: the Glade's Scenery kit lists Mirebough (${items.length} kinds)`)
  ok(!items.includes('decor:pearlwood'), 'owner: the Glade\'s kit does NOT offer Pearlwood (the Green\'s own)')
  ok(await o.$eval('[data-testid="place-item-decor:mirebough"]', e => (e.textContent ?? '').includes('Mirebough')).catch(() => false), 'owner: it is named Mirebough in the kit')
  await o.screenshot({ path: `${out}/a-glade-kit.png` as `${string}.png` })
  await o.click('[data-testid="place-item-decor:mirebough"]'); await sleep(400); await o.keyboard.press('KeyE'); await sleep(1600); await lock()
  const n0 = (await props()).length
  await o.evaluate((a: number, b: number) => (window as W).__terrain.place.put(a, b), AT.x, AT.z); await sleep(1200)
  const after0 = await props(), put = after0.length > n0 ? after0[after0.length - 1] : null
  ok(put && put.k === 'decor:mirebough', `owner: Mirebough put down in the Glade (${put ? put.id + ' ' + put.k : 'refused: ' + await o.evaluate(() => document.querySelector('[data-testid="place-hud"]')?.textContent ?? '')})`)
  await sleep(2500); await o.screenshot({ path: `${out}/b-glade-placed.png` as `${string}.png` })
  await o.evaluate(() => (window as W).__terrain.save()); await sleep(3000)
  ok(posts.includes('draft') && mockDraft, `owner: Save sends the draft (${posts.join(',')}) (answered in the page)`)
  await openFly('glade'); await sleep(2000)
  const back = await props()
  ok(!!put && back.some(p => p.id === put.id && p.k === 'decor:mirebough'), `owner: after a RELOAD the Mirebough is back (${back.length} pieces)`)
  await o.keyboard.press('KeyP').catch(() => {}); await sleep(600)
  await o.screenshot({ path: `${out}/c-glade-reloaded.png` as `${string}.png` })
  // the Wilds: no garden decor tree
  await openFly('wilds')
  const wItems = await kit()
  ok(wItems.length > 40 && !wItems.some(k => k.startsWith('decor:')), `owner: the Wilds' kit offers no decor tree (${wItems.length} kinds)`)
  const real = await store('glade'), realW = await store('wilds')
  ok(hash(real.draft) === hash(before.draft) && hash(real.live) === hash(before.live) && hash(realW.draft) === hash(wildsBefore.draft), 'owner: the real stores are untouched')
  await o.close()
} catch (e) { ok(false, `owner crashed: ${String(e).slice(0, 300)}`) }

// ── the keeper: a published Mirebough in the Glade is drawn ──
try {
  const real = await (await fetch(`${url}/shimmer/open/glade-edits`, { cache: 'no-store' })).json() as any
  const piece = { id: 'pm272', k: 'decor:mirebough', x: AT.x, z: AT.z, q: 0, s: 1 }
  const layer = { ...real, props: [...(Array.isArray(real.props) ? real.props : []), piece] }
  const g = await (await br.createBrowserContext()).newPage(); g.on('pageerror', e => errs.push('game: ' + String(e).slice(0, 200)))
  await g.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true }); await g.evaluateOnNewDocument('window.__name = (f) => f')
  await g.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await g.setRequestInterception(true)
  g.on('request', r => { if (r.url().includes('/shimmer/open/glade-edits')) r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(layer) }); else r.continue() })
  await g.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 }); await g.waitForFunction(() => typeof (window as W).__ather?.travel === 'function', { timeout: 240000 })
  await until(() => g.evaluate(() => (window as W).__ather?.zone?.() === 'plot'), 120000); await sleep(4000)
  await dismissStartCard(g, 30000).catch(e => console.log('  ' + String(e)))
  for (let i = 0; i < 30 && !(await g.evaluate(() => (window as W).__ather?.zone?.() === 'glade')); i++) { await g.evaluate(() => (window as W).__ather.travel({ kind: 'glade' })); await sleep(4000) }
  await until(() => g.evaluate(() => !!(window as W).__gatherNodes), 90000); await sleep(6000)
  await dismissStartCard(g, 15000).catch(() => {})
  await g.evaluate((x: number, z: number) => (window as W).__ather.gladeAt?.(x, z, 0), AT.x, AT.z + 11); await sleep(9000)
  const sc = await g.evaluate(() => { const f = (window as W).__scenery?.(); return f ? { tree: f.items.filter((i: any) => i.k === 'decor:mirebough').map((i: any) => ({ id: i.id, y: +i.y.toFixed(2) })), meshes: f.meshes, drawn: f.drawn } : null })
  console.log('  keeper scenery', JSON.stringify(sc))
  ok(sc && sc.tree.length === 1 && sc.tree[0].id === 'pm272' && Number.isFinite(sc.tree[0].y) && sc.drawn > 0, `keeper (390): the Glade draws the published Mirebough (on the ground at y ${sc?.tree?.[0]?.y}; ${sc?.meshes} scenery meshes)`)
  await g.evaluate(() => (window as W).__ather.look?.(0, 0.05)); await sleep(2500)
  await g.screenshot({ path: `${out}/d-keeper-glade-390.png` as `${string}.png` })
  await g.close()
} catch (e) { ok(false, `keeper crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors ${errs.slice(0, 3).join(' | ')}`)
await br.close(); console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
