// ── M335 s1 PROPS AS POI: THE SHOP REGISTER (assets-M335, 11-30) ─────────────────────────────────────────────────────────────
// Two legs, either alone (--leg builder | game | both):
//   BUILDER (prod, OWNER, 1280x800, DRAFT ONLY): on map=nyx, Place offers the Cash register; put down it is role 'shop'; selected it
//       shows the Shop picker; picking The Smokehouse reads back role + shopId from __terrain.props(); undo, undo = as before. EVERY
//       save-builder POST is intercepted (no autosave / Save / Publish / Roll back) and the Nyx draft + live + versions hash the same.
//   GAME (the DEV server only: ?nyxtestregister=x,z,smokehouse is a dev hook, continent/nyx-layer.ts): the register is an E point
//       (__propPois), aimed at in reach it prompts, E opens The Smokehouse's panel, walking off closes it; with ?nyxclear=1 too.
//   npx tsx scripts/m335-register-check.mts --leg builder [--url https://ather.games]
//   npx tsx scripts/m335-register-check.mts --leg game --url http://localhost:<lane port>
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m335-register-check'), leg = flag('--leg', 'builder')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16)
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
type W = any
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

async function builderLeg() {
  const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
  if (!KEY) { ok(false, 'no OWNER_KEY (env or .env)'); return }
  const ctx = await br.createBrowserContext(), o = await ctx.newPage()
  await o.setViewport({ width: 1280, height: 800 }); await o.evaluateOnNewDocument('window.__name = (f) => f')
  o.on('pageerror', e => errs.push('builder: ' + String(e).slice(0, 200)))
  // DRAFT ONLY: no POST to the builder store ever leaves this page
  const posts: string[] = []
  await o.setRequestInterception(true)
  o.on('request', r => {
    if (r.method() === 'POST' && r.url().includes('save-builder')) { let a = '?'; try { a = JSON.parse(r.postData() ?? '{}').action ?? '?' } catch { /* */ } posts.push(a); r.respond({ status: 503, contentType: 'application/json', body: '{"error":"m330 check: blocked"}' }) }
    else r.continue()
  })
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const store = () => o.evaluate(async () => { for (let i = 0; i < 6; i++) { const r = await fetch('/shimmer/save-builder?map=nyx', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); return { draft: j.draft, live: j.live, v: j.index.live, n: j.index.versions.length, at: j.draftAt } } await new Promise(z => setTimeout(z, 1500)) } return null }) as Promise<any>
  const s0 = await store(); ok(!!s0, 'owner: the Nyx builder store answers')
  if (!s0) return
  const h0 = { draft: hash(s0.draft), live: hash(s0.live), v: s0.v, n: s0.n, at: s0.at }
  console.log(`  before ${JSON.stringify(h0)}, ${(s0.draft.props ?? []).length} draft props`)
  await o.goto(`${url}/shimmer/dev?mode=builder&map=nyx`, { waitUntil: 'load', timeout: 240000 })
  await o.waitForFunction('window.__terrain?.map === "nyx" && window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  if (!(await o.$('[data-testid="fly-frame"]'))) { await o.click('[data-testid="view-fly"]').catch(() => {}) }
  await o.waitForFunction('typeof window.__builderFly?.scene === "function" && window.__builderFly.scene().tiles > 0', { timeout: 180000, polling: 500 })
  await sleep(2500)
  const toggle = await o.$('[data-testid="place-toggle"]')
  ok(!!toggle, 'Fly on Nyx shows the Scenery (P) toggle')
  await o.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await o.keyboard.press('KeyP'); await sleep(1500)
  const P0 = await o.evaluate(() => (window as W).__terrain.place) as any
  ok(P0?.on === true && !!(await o.$('[data-testid="place-hud"]')), `P opens Place on Nyx (place.on ${P0?.on}, hud ${!!(await o.$('[data-testid="place-hud"]'))})`)
  // the hotbar's first slot must hold a Nyx kind; aim at the open tile's middle (on land) and put it down
  // heightAt is tile-local (lx, lz from the open tile's centre); put takes world xz
  const T = await o.evaluate(() => { const t = (window as W).__terrain, c = t.origin(); return { x: c.x, z: c.z, tile: t.tile } }) as { x: number; z: number; tile: string }
  const d = await o.evaluate(() => { const t = (window as W).__terrain
    for (let k = 0; k < 81; k++) { const lx = ((k % 9) - 4) * 50, lz = (Math.floor(k / 9) - 4) * 50, h = t.heightAt(lx, lz); if (Number.isFinite(h) && h > 0.5) return { lx, lz } }
    return { lx: 0, lz: 0 } }) as { lx: number; lz: number }
  const spot = { x: T.x + d.lx, z: T.z + d.lz }
  const before = (await o.evaluate(() => (window as W).__terrain.props())) as any[]
  await o.evaluate(() => (window as W).__terrain.place.choose('filler:register')); await sleep(1200)
  const hand = await o.evaluate(() => (window as W).__terrain.place.hand) as any
  ok(hand?.k === 'filler:register', `the Nyx kit offers the Cash register (hand ${hand?.k})`)
  await o.evaluate((a: number, b: number) => (window as W).__terrain.place.put(a, b), spot.x, spot.z); await sleep(1500)
  const after = (await o.evaluate(() => (window as W).__terrain.props())) as any[]
  const added = after.filter(p => !before.some(q => q.id === p.id)), reg = added[0]
  ok(added.length === 1 && reg?.k === 'filler:register' && reg?.role === 'shop' && !reg?.shopId, `a register put down on ${T.tile} is in the draft with role shop, no shop yet: ${JSON.stringify(reg ?? null)}`)
  if (!reg) return
  await o.evaluate((id: string) => (window as W).__terrain.place.select(id), reg.id); await sleep(1200)
  const sel = await o.$('[data-testid="poi-ref"]')
  ok(!!sel, 'selecting it shows the Shop picker (poi-ref)')
  const opts = sel ? await o.$$eval('[data-testid="poi-ref"] option', os => os.map(x => (x as HTMLOptionElement).value)) : []
  ok(opts.includes('smokehouse') && opts.includes('gunshop') && !opts.includes('trade-co'), `the picker lists the storefronts (${opts.length - 1}: ${opts.filter(Boolean).join(', ')})`)
  if (sel) await o.select('[data-testid="poi-ref"]', 'smokehouse'); await sleep(1500)
  const picked = ((await o.evaluate(() => (window as W).__terrain.props())) as any[]).find(p => p.id === reg.id)
  ok(picked?.role === 'shop' && picked?.shopId === 'smokehouse', `read back from props(): role ${picked?.role}, shopId ${picked?.shopId}`)
  try { await o.screenshot({ path: `${out}/builder-register.png` }) } catch { /* slow frame */ }
  await o.evaluate(() => (window as W).__terrain.undo()); await sleep(1200)
  const unpicked = ((await o.evaluate(() => (window as W).__terrain.props())) as any[]).find(p => p.id === reg.id)
  ok(!!unpicked && !unpicked.shopId, `undo takes the shop pick back (${JSON.stringify(unpicked ?? null)})`)
  await o.evaluate(() => (window as W).__terrain.undo()); await sleep(1500)
  const undone = (await o.evaluate(() => (window as W).__terrain.props())) as any[]
  ok(undone.length === before.length && !undone.some(p => p.id === reg.id), `undo again takes the register away (${after.length} -> ${undone.length})`)
  await sleep(1000)
  const s1 = await store(), h1 = s1 ? { draft: hash(s1.draft), live: hash(s1.live), v: s1.v, n: s1.n, at: s1.at } : null
  ok(JSON.stringify(h0) === JSON.stringify(h1), `the Nyx store is untouched: draft, live, version list (${JSON.stringify(h1)})`)
  ok(true, `save-builder POSTs blocked in the page: ${posts.length} (${posts.join(', ') || 'none'})`)
  await ctx.close()
}

async function gameLeg() {
  const cont = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { places: { id: string; x: number; z: number }[] }
  const rh = cont.places.find(p => p.id === 'rune-hold')!
  const open = async (q: string, tag: string) => {
    const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`)); await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
    await p.goto(`${url}/shimmer/open/continent?hour=13${q}`, { waitUntil: 'load', timeout: 300000 })
    ok(await poll(async () => p.evaluate(() => !!(window as W).__drive?.footTp && !!(window as W).__drive?.foot), 300000), `${tag}: the continent is up`)
    await sleep(2000); await p.keyboard.press('KeyW'); await sleep(800)
    return p
  }
  const probe = await open('', 'probe')
  const spot = await probe.evaluate((x0: number, z0: number) => {
    const g = (window as W).__drive.ground as (x: number, z: number) => number
    for (let r = 250; r < 1200; r += 50) for (let a = 0; a < 12; a++) {
      const x = x0 + Math.cos(a * Math.PI / 6) * r, z = z0 + Math.sin(a * Math.PI / 6) * r
      let lo = Infinity, hi = -Infinity
      for (let dx = -16; dx <= 16; dx += 4) for (let dz = -16; dz <= 16; dz += 4) { const h = g(x + dx, z + dz); lo = Math.min(lo, h); hi = Math.max(hi, h) }
      if (lo > 1 && hi - lo < 1.5) return { x: Math.round(x), z: Math.round(z) }
    }
    return null
  }, rh.x, rh.z) as { x: number; z: number } | null
  await probe.browserContext().close()
  ok(!!spot, `an open spot near Rune Hold: ${JSON.stringify(spot)}`)
  if (!spot) return
  for (const clear of [false, true]) {
    const tag = clear ? 'nyxclear=1' : 'flag off'
    const p = await open(`&nyxtestregister=${spot.x},${spot.z},smokehouse${clear ? '&nyxclear=1' : '&nyxclear=0'}`, tag)
    const pois = await p.evaluate(() => (window as W).__propPois?.pois() ?? null) as any[] | null
    ok(!!pois && pois.length === 1 && pois[0].open === 'zone:smokehouse' && pois[0].name === 'The Smokehouse', `${tag}: the register is one E point for The Smokehouse (${JSON.stringify(pois?.map(x => [x.id, x.open, x.name]))})`)
    // stand 2.2 m south (+z) of it, facing it (yaw 0 looks -z), and wait for the crosshair's reach
    let reach: any = null
    for (const pitch of [-0.2, -0.35, -0.1]) {
      await p.evaluate((x: number, z: number, pt: number) => (window as W).__drive.footTp(x, z + 2.2, 0, pt), spot.x, spot.z, pitch)
      if (await poll(async () => !!(await p.evaluate(() => (window as W).__propPois?.reach() ?? null)), 20000)) { reach = await p.evaluate(() => (window as W).__propPois.reach()); break }
    }
    ok(reach?.open === 'zone:smokehouse', `${tag}: walking up to it puts it in reach (${reach?.name ?? 'none'})`)
    const say = await p.evaluate(() => document.body.innerText.includes('E · The Smokehouse'))
    ok(say, `${tag}: the prompt reads 'E · The Smokehouse'`)
    await p.keyboard.press('KeyE')
    const panel = await poll(async () => p.evaluate(() => { const el = document.querySelector('[data-panel="shop-panel"]'); return !!el && (el.textContent ?? '').includes('The Smokehouse') }), 20000)
    ok(panel, `${tag}: E opens The Smokehouse's panel`)
    try { await p.screenshot({ path: `${out}/game-${clear ? 'clear' : 'off'}.png` }) } catch { /* slow frame */ }
    if (!clear) {
      await p.evaluate((x: number, z: number) => (window as W).__drive.footTp(x, z + 14, 0, -0.1), spot.x, spot.z)
      const shut = await poll(async () => p.evaluate(() => !document.querySelector('[data-panel="shop-panel"]')), 20000)
      ok(shut, 'walking off closes it')
    }
    await p.browserContext().close()
  }
}

try {
  if (leg === 'builder' || leg === 'both') await builderLeg()
  if (leg === 'game' || leg === 'both') await gameLeg()
} finally { await br.close() }
if (errs.length) { console.log(`page errors:\n  ${errs.slice(0, 8).join('\n  ')}`); fails += errs.length }
console.log(fails ? `\nRESULT FAIL (${fails})` : '\nRESULT PASS')
process.exit(fails ? 1 : 0)
