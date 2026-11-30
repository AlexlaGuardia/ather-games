// ── M330 PLACE MODE ON NYX (world-M330, 11-30) ─────────────────────────────────────────────────────────────────────────────────
// Two legs, either alone (--leg builder | game | both):
//   BUILDER (prod, OWNER, 1280x800, DRAFT ONLY): the World Builder on map=nyx offers Place (Scenery) in Fly; a piece put down on the
//       open tile shows in the draft (__terrain.props()) and in Fly's scenery; Ctrl+Z (undo) takes it away again. EVERY save-builder
//       POST is intercepted and answered locally (nothing reaches the server: no autosave, no Save, no Publish, no Roll back), and the
//       Nyx draft + live + version list are hashed before and after: they must be identical.
//   GAME (the DEV server only: ?nyxtestprops=x,z is a dev hook, continent/nyx-layer.ts): the continent stands the test pieces on its
//       ground and draws them (window.__scenery: 4 items, drawn > 0), with ?nyxclear=1 too; a solid piece stops the walker (the walk
//       along the rock + chest row ends at the chest; the same walk beside it goes past).
//   npx tsx scripts/m330-nyx-props-check.mts --leg builder [--url https://ather.games]
//   npx tsx scripts/m330-nyx-props-check.mts --leg game --url http://localhost:<lane port>
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m330-nyx-props-check'), leg = flag('--leg', 'builder')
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
  const hand = await o.evaluate(() => (window as W).__terrain.place.hand) as any
  await o.evaluate((a: number, b: number) => (window as W).__terrain.place.put(a, b), spot.x, spot.z); await sleep(1500)
  const after = (await o.evaluate(() => (window as W).__terrain.props())) as any[]
  const added = after.filter(p => !before.some(q => q.id === p.id))
  ok(added.length === 1 && Math.hypot(added[0].x - spot.x, added[0].z - spot.z) < 1.5, `a piece put down on ${T.tile} is in the draft: ${JSON.stringify(added[0] ?? null)} (hand ${JSON.stringify(hand?.k ?? hand)})`)
  ok(added.length === 1 && !added[0].k.startsWith('node:') && !added[0].k.startsWith('room:'), `it is a Nyx kind (${added[0]?.k})`)
  const sc = await o.evaluate(() => { const f = (window as W).__scenery; return f ? f() : null }) as any
  ok(!!sc && sc.items.some((i: any) => i.id === added[0]?.id), `Fly draws it (scenery items ${sc?.items?.length}, drawn ${sc?.drawn})`)
  try { await o.screenshot({ path: `${out}/builder-placed.png` }) } catch { /* slow frame */ }
  await o.evaluate(() => (window as W).__terrain.undo()); await sleep(1500)
  const undone = (await o.evaluate(() => (window as W).__terrain.props())) as any[]
  ok(undone.length === before.length && !undone.some(p => p.id === added[0]?.id), `undo takes it away (${after.length} -> ${undone.length})`)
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
    // a born keeper (a guest with no birth rune: the birth ritual holds the keys and the walker never moves)
    await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
    await p.goto(`${url}/shimmer/open/continent?hour=13${q}`, { waitUntil: 'load', timeout: 300000 })
    ok(await poll(async () => p.evaluate(() => !!(window as W).__drive?.footTp && !!(window as W).__drive?.foot), 300000), `${tag}: the continent is up`)
    await sleep(2000); await p.keyboard.press('KeyW'); await sleep(800)
    return p
  }
  // an open, dry, gentle spot near Rune Hold (from the page's own ground)
  const probe = await open('', 'probe')
  const spot = await probe.evaluate((x0: number, z0: number) => {
    const g = (window as W).__drive.ground as (x: number, z: number) => number
    for (let r = 250; r < 1200; r += 50) for (let a = 0; a < 12; a++) {
      const x = x0 + Math.cos(a * Math.PI / 6) * r, z = z0 + Math.sin(a * Math.PI / 6) * r
      let lo = Infinity, hi = -Infinity
      for (let dx = -16; dx <= 16; dx += 4) for (let dz = -16; dz <= 16; dz += 4) { const h = g(x + dx, z + dz); lo = Math.min(lo, h); hi = Math.max(hi, h) }
      if (lo > 1 && hi - lo < 2.5) return { x: Math.round(x), z: Math.round(z) }
    }
    return null
  }, rh.x, rh.z) as { x: number; z: number } | null
  await probe.browserContext().close()
  ok(!!spot, `an open spot near Rune Hold: ${JSON.stringify(spot)}`)
  if (!spot) return
  for (const clear of [false, true]) {
    const tag = clear ? 'nyxclear=1' : 'flag off'
    const p = await open(`&nyxtestprops=${spot.x},${spot.z}${clear ? '&nyxclear=1' : '&nyxclear=0'}`, tag)
    await p.evaluate((x: number, z: number) => (window as W).__drive.footTp(x - 14, z + 1, -Math.PI / 2, -0.12), spot.x, spot.z); await sleep(6000)
    const sc = await p.evaluate(() => { const f = (window as W).__scenery; if (!f) return null; const s = f(); return { items: s.items.map((i: any) => ({ id: i.id, k: i.k, y: i.y })), meshes: s.meshes, drawn: s.drawn } }) as any
    ok(!!sc && sc.items.length === 4 && sc.drawn >= 4 && sc.meshes > 0, `${tag}: the continent draws the 4 placed pieces (items ${sc?.items?.length}, meshes ${sc?.meshes}, drawn ${sc?.drawn})`)
    ok(!!sc && sc.items.every((i: any) => Number.isFinite(i.y) && Math.abs(i.y) < 400), `${tag}: each stands on the ground (${sc?.items?.map((i: any) => `${i.k}@${i.y.toFixed(1)}`).join(' ')})`)
    try { await p.screenshot({ path: `${out}/game-${clear ? 'clear' : 'off'}.png` }) } catch { /* slow frame */ }
    if (!clear) {
      // the rock (pt0) and the chest (pt1) stand at z-3: walk east along that row, then the same walk 8 m north of it
      const at = async () => { const f = (await p.evaluate(() => (window as W).__drive.foot())) as { px: number; pz: number }; return { x: f.px, z: f.pz } }
      // swiftshader draws a few fps and the game clamps its step: hold W until the keeper has gone `need` m along x, or `cap` ms
      const walk = async (zOff: number, yaw: number, need = 16, cap = 30000) => {
        await p.evaluate((x: number, z: number, y: number) => (window as W).__drive.footTp(x - 12, z, y, -0.1), spot.x, spot.z + zOff, yaw); await sleep(1500)
        const a = await at(), t0 = Date.now(); let c = a
        await p.keyboard.down('KeyW')
        while (Date.now() - t0 < cap) { await sleep(400); c = await at(); if (Math.hypot(c.x - a.x, c.z - a.z) > need) break }
        await p.keyboard.up('KeyW'); await sleep(500)
        return { a, c: await at() }
      }
      // which yaw walks +x (the page's own convention), found on open ground 20 m south
      let yaw = Math.PI / 2, best = -Infinity
      for (const y of [-Math.PI / 2, Math.PI / 2]) { const w = await walk(-20, y, 3, 12000); const gx = w.c.x - w.a.x; if (gx > best) { best = gx; yaw = y } }
      ok(best > 0.3, `W walks the keeper (+x at yaw ${yaw.toFixed(2)}: ${best.toFixed(1)} m)`)
      const beside = (await walk(-11, yaw, 18, 90000)).c, into = (await walk(-3, yaw, 18, 90000)).c   // the free walk first: it sets how far the time allows
      // the walker mantles the 1.65 m rock (locomotion's own climb: it stands on its top, nyx-props.test pins that) and is stopped
      // by the chest (pt1, at (x+3, z-3), its face 0.57 m off its middle); the same walk 8 m north goes past the chest's line
      const stop = spot.x + 3 - 0.57
      ok(into.x < stop + 0.05 && into.x > spot.x - 12 + 1, `the placed chest stops the walker: walked from ${(spot.x - 12).toFixed(0)} to x ${into.x.toFixed(2)} (chest face at ${stop.toFixed(2)})`)
      ok(beside.x > stop + 1, `the same walk beside it goes past (x ${beside.x.toFixed(2)})`)
    }
    await p.browserContext().close()
  }
}

try {
  if (leg === 'builder' || leg === 'both') await builderLeg()
  if (leg === 'game' || leg === 'both') await gameLeg()
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `page errors: ${errs.length}${errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0)
