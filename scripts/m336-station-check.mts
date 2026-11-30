// ── BETA M336 s2: THE TRAVELERS STATION PIECE (props as POI 'station') ──
// Two legs (--leg builder | game | both):
//   BUILDER (prod OK, owner, DRAFT ONLY: never Save live / Publish / Roll back): World Builder on Nyx, Place mode, a Travelers Station
//     put inside Rune Hold -> props() reads role 'station'; a second one is refused; one outside Rune Hold is refused; undo -> the
//     draft is as it was. No POST is sent.
//   GAME (the DEV server only: ?nyxteststation=x,z,q is a dev hook, continent/nyx-layer.ts), a fresh keeper on the chain's Veyra step:
//     no piece -> lands in Rune Hold's square as before; a piece -> ?at=rune-hold lands in front of it, Veyra stands at it, E there
//     opens her Unit 1 talk word for word; again with ?nyxclear=1.
//   OWNER_KEY=... npx tsx scripts/m336-station-check.mts --leg builder [--url https://ather.games]
//   npx tsx scripts/m336-station-check.mts --leg game --url http://localhost:<lane port>
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { VEYRA_UNIT1 } from '../src/app/shimmer/open/shared/veyra-lines'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m336-station-check'), leg = flag('--leg', 'game')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
type W = any
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const cont = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { places: { id: string; x: number; z: number }[] }
const rh = cont.places.find(p => p.id === 'rune-hold')!

// ── BUILDER ──
const hash = (v: unknown) => createHash('sha1').update(JSON.stringify(v ?? null)).digest('hex').slice(0, 12)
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
    if (r.method() === 'POST' && r.url().includes('save-builder')) { let a = '?'; try { a = JSON.parse(r.postData() ?? '{}').action ?? '?' } catch { /* */ } posts.push(a); r.respond({ status: 503, contentType: 'application/json', body: '{"error":"m336 check: blocked"}' }) }
    else r.continue()
  })
  await o.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const store = () => o.evaluate(async () => { for (let i = 0; i < 6; i++) { const r = await fetch('/shimmer/save-builder?map=nyx', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); return { draft: j.draft, live: j.live, v: j.index.live, n: j.index.versions.length, at: j.draftAt } } await new Promise(z => setTimeout(z, 3000)) } return null }) as Promise<W>
  const s0 = await store(); ok(!!s0, 'owner: the Nyx builder store answers')
  if (!s0) return
  const h0 = { draft: hash(s0.draft), live: hash(s0.live), v: s0.v, n: s0.n, at: s0.at }
  console.log(`  before ${JSON.stringify(h0)}, ${(s0.draft.props ?? []).length} draft props`)
  await o.goto(`${url}/shimmer/dev?mode=builder&map=nyx`, { waitUntil: 'load', timeout: 240000 })
  await o.waitForFunction('window.__terrain?.map === "nyx" && window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  if (!(await o.$('[data-testid="fly-frame"]'))) { await o.click('[data-testid="view-fly"]').catch(() => {}) }
  await o.waitForFunction('typeof window.__builderFly?.scene === "function" && window.__builderFly.scene().tiles > 0', { timeout: 180000, polling: 500 })
  await sleep(2500)
  await o.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await o.keyboard.press('KeyP'); await sleep(1500)
  ok((await o.evaluate(() => (window as W).__terrain.place?.on)) === true, 'P opens Place on Nyx')
  const props = () => o.evaluate(() => (window as W).__terrain.props()) as Promise<W[]>
  const before = await props(), had = before.some(q => q.role === 'station')
  console.log(`  ${before.length} pieces in the draft; a station already: ${had}`)
  await o.evaluate(() => (window as W).__terrain.place.choose('filler:station')); await sleep(1200)
  const hand = await o.evaluate(() => (window as W).__terrain.place.hand) as W
  ok(hand?.k === 'filler:station', `the Nyx kit offers the Travelers Station (hand ${hand?.k})`)
  const put = async (x: number, z: number) => { await o.evaluate((a: number, b: number) => (window as W).__terrain.place.put(a, b), x, z); await sleep(1500) }
  // inside Rune Hold (150 m round its point)
  await put(rh.x + 20, rh.z + 20)
  const a1 = await props(), added = a1.filter(p => !before.some(q => q.id === p.id)), st = added[0]
  if (!had) ok(added.length === 1 && st?.k === 'filler:station' && st?.role === 'station', `a station put down in Rune Hold: role station read back from props() (${JSON.stringify(st ?? null)})`)
  else ok(added.length === 0, 'a station is already in the draft: this one is refused')
  try { await o.screenshot({ path: `${out}/builder-station.png` }) } catch { /* slow frame */ }
  await put(rh.x - 20, rh.z - 20)
  ok((await props()).length === a1.length, 'a second station: refused')
  await o.evaluate(() => (window as W).__terrain.place.choose('filler:station')); await sleep(800)
  await put(rh.x + 400, rh.z)
  ok((await props()).length === a1.length, 'a station outside Rune Hold (400 m off): refused')
  if (added.length) { await o.evaluate(() => (window as W).__terrain.undo()); await sleep(1500) }
  const undone = await props()
  ok(undone.length === before.length && !undone.some(p => p.id === st?.id), `undo takes it away (${a1.length} -> ${undone.length})`)
  await sleep(1000)
  const s1 = await store(), h1 = s1 ? { draft: hash(s1.draft), live: hash(s1.live), v: s1.v, n: s1.n, at: s1.at } : null
  ok(JSON.stringify(h0) === JSON.stringify(h1), `the Nyx store is untouched: draft, live, version list (${JSON.stringify(h1)})`)
  ok(true, `save-builder POSTs blocked in the page: ${posts.length} (${posts.join(', ') || 'none'})`)
  await ctx.close()
}

// ── GAME ──
async function gameLeg() {
  const open = async (q: string, tag: string) => {
    const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`)); await p.evaluateOnNewDocument('window.__name = (f) => f')
    // a fresh keeper on the chain's Veyra step (the page read at Kael's yard): her Unit 1 is due
    await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.chain.v1', JSON.stringify({ v: 1, step: 'yard', read: true, died: false, pinged: false, nudged: false, hinted: true, flipped: true, page: true, pageRead: true })) } catch { /* */ } })
    await p.goto(`${url}/shimmer/open/continent?hour=13${q}`, { waitUntil: 'load', timeout: 300000 })
    ok(await poll(async () => p.evaluate(() => !!(window as W).__drive?.footTp && !!(window as W).__drive?.foot && !!(window as W).__station), 300000), `${tag}: the continent is up`)
    await sleep(3000)
    return p
  }
  const foot = (p: Page) => p.evaluate(() => { const f = (window as W).__drive.foot(); return { x: f.px as number, z: f.pz as number } })
  // baseline: no piece = Rune Hold's square, as before
  const p0 = await open('&at=rune-hold&nyxclear=0', 'no piece')
  ok(await p0.evaluate(() => (window as W).__station.piece()) === null, 'no piece: no station')
  const f0 = await foot(p0)
  ok(Math.hypot(f0.x - rh.x, f0.z - rh.z) < 3, `no piece: lands in Rune Hold's square (${f0.x.toFixed(1)}, ${f0.z.toFixed(1)} vs ${rh.x}, ${rh.z})`)
  ok((await p0.evaluate(() => (window as W).__doorFolk.all().filter((t: W) => t.key === 'front:station'))).length === 1, 'no piece: Veyra at the Station building')
  // an open flat spot inside Rune Hold (150 m) for the piece
  const spot = await p0.evaluate((x0: number, z0: number) => {
    const g = (window as W).__drive.ground as (x: number, z: number) => number
    for (let r = 40; r < 140; r += 10) for (let a = 0; a < 16; a++) {
      const x = x0 + Math.cos(a * Math.PI / 8) * r, z = z0 + Math.sin(a * Math.PI / 8) * r
      let lo = Infinity, hi = -Infinity
      for (let dx = -6; dx <= 6; dx += 2) for (let dz = -6; dz <= 6; dz += 2) { const h = g(x + dx, z + dz); lo = Math.min(lo, h); hi = Math.max(hi, h) }
      if (lo > 1 && hi - lo < 0.8) return { x: Math.round(x), z: Math.round(z) }
    }
    return null
  }, rh.x, rh.z) as { x: number; z: number } | null
  await p0.browserContext().close()
  ok(!!spot, `an open spot in Rune Hold: ${JSON.stringify(spot)}`)
  if (!spot) return
  for (const clear of [false, true]) {
    const tag = clear ? 'nyxclear=1' : 'flag off'
    const p = await open(`&at=rune-hold&nyxteststation=${spot.x},${spot.z},0&nyxclear=${clear ? 1 : 0}`, tag)
    const piece = await p.evaluate(() => (window as W).__station.piece()), land = await p.evaluate(() => (window as W).__station.land()), veyra = await p.evaluate(() => (window as W).__station.veyra())
    ok(!!piece && piece.x === spot.x && piece.z === spot.z, `${tag}: the station piece is THE station (${JSON.stringify(piece)})`)
    const f = await foot(p)
    ok(!!land && Math.hypot(f.x - land.x, f.z - land.z) < 1.5 && Math.abs(land.z - spot.z - 3) < 0.01, `${tag}: ?at=rune-hold lands in front of it (${f.x.toFixed(1)}, ${f.z.toFixed(1)}; spot ${JSON.stringify(land)})`)
    const vs = await p.evaluate(() => (window as W).__doorFolk.all().filter((t: W) => t.key === 'front:station'))
    ok(vs.length === 1 && Math.abs(vs[0].x - veyra.x) < 0.01 && Math.hypot(vs[0].x - spot.x, vs[0].z - spot.z) < 3, `${tag}: one Veyra, at the piece (${JSON.stringify(vs)})`)
    const pitstop = await p.evaluate(() => { const c = document.querySelector('canvas'); return !!c })
    let reach: W = null
    for (const pitch of [-0.2, -0.35, -0.1]) {
      await p.evaluate((x: number, z: number, yaw: number, pt: number) => (window as W).__drive.footTp(x, z, yaw, pt), land.x, land.z - 1.2, land.yaw, pitch)
      if (await poll(async () => !!(await p.evaluate(() => (window as W).__propPois?.reach() ?? null)), 20000)) { reach = await p.evaluate(() => (window as W).__propPois.reach()); break }
    }
    ok(reach?.open === 'front:station' && pitstop, `${tag}: walking up to it puts the Station's door in reach (${reach?.name ?? 'none'})`)
    await p.keyboard.press('KeyE')
    const want = VEYRA_UNIT1.open.line
    ok(await poll(async () => (await p.evaluate(() => document.body.innerText)).includes(want), 20000), `${tag}: E there opens Veyra's talk, word for word ("${want.slice(0, 50)}...")`)
    try { await p.screenshot({ path: `${out}/game-${clear ? 'clear' : 'off'}.png` }) } catch { /* slow frame */ }
    await p.browserContext().close()
  }
}

if (leg === 'builder' || leg === 'both') await builderLeg()
if (leg === 'game' || leg === 'both') await gameLeg()
await br.close()
ok(errs.length === 0, `0 page errors${errs.length ? `: ${errs.slice(0, 3).join(' | ')}` : ''}`)
console.log(fails ? `\nRESULT FAIL (${fails})` : '\nRESULT PASS'); process.exit(fails ? 1 : 0)
