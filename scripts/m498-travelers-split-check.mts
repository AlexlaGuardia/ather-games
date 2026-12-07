// ── BETA M498 s1: THE TRAVELERS PANELS SPLIT (Alex 12-07) ─────────────────────────────────────────────────────────────────
// Alex: "the travelers station in rune hold is only going to be for the crucible at starforge.. the players ship gets the
// extended version with the expedition panel and season crucible panel to the left and right of it".
//   V · a fresh PUBLIC keeper at Rune Hold's Travelers Station: E at the step opens the shop panel; it holds the Starforge hero
//       and NO other card (no Season Crucible, no Expedition, no Season Expedition).
//   S · a fresh OWNER keeper, ?ship=open (the owner's test override, destination-map.ts), E beside Franky at Kael's yard: the
//       ship panel holds the ship menu as three columns side by side, in order Expedition | Starforge | Season Crucible, and
//       the destination map (canon's three) is still there under it.
// PASS = both + 0 page errors. Shots at 1280x800 into --out.
//   OWNER_KEY=... npx tsx scripts/m498-travelers-split-check.mts [origin, default https://ather.games] [--out dir] [--only V|S]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { cachedPlan } from '../src/app/shimmer/open/foot-solids'
import { shopDoorPoint } from '../src/app/shimmer/open/towns/shop-door'
import { toW as hallW, KEEPER_ST, hallVeyra, type HallFrame } from '../src/app/shimmer/open/continent/station-cut'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = (process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', '/tmp/m498'), only = flag('--only', '')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const KAEL = 'front:shipyard', ORDER = ['expedition', 'starforge', 'season-crucible']
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (fn: () => Promise<boolean>, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(400) } return false }
const toW = (s: any, lx: number, lz: number) => ({ x: s.x + s.ax[0] * lx + s.az[0] * lz, z: s.z + s.ax[1] * lx + s.az[1] * lz })
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)
const tapE = async (p: Page) => { await p.keyboard.down('KeyE'); await sleep(80); await p.keyboard.up('KeyE'); await sleep(1500) }

async function keeper(owner: boolean, q = ''): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  if (owner) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'networkidle2', timeout: 60000 })
  await p.goto(`${url}/shimmer/open/ather${q}`, { waitUntil: 'load', timeout: 240000 })
  const own = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner).catch(() => false))
  if (own !== owner) { ok(false, `/api/owner says ${own}, wanted ${owner}`); await finish() }
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(4000)
  const born = await p.evaluate(() => { const b = [...document.querySelectorAll<HTMLElement>('button, div, span')].filter(e => /^BE BORN/i.test((e.innerText ?? '').trim()) && (e.innerText ?? '').length < 40).sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)[0]; if (!b) return false; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  if (born) { await p.mouse.click((born as any).x, (born as any).y); await sleep(6000) }
  return p
}
async function continent(p: Page, q: string) {
  await p.goto(`${url}/shimmer/open/continent?hour=12${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__market && !!(window as any).__shipyards?.sites, { timeout: 240000 }); await sleep(2500)
  await p.keyboard.press('KeyW'); await sleep(500)
  if (/click to resume/i.test(await p.evaluate(() => document.body.innerText))) { await p.mouse.click(640, 400); await sleep(800) }
}
async function finish(): Promise<never> {
  ok(errs.length === 0, `no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close(); console.log(fails ? `m498-travelers-split-check: ${fails} FAIL` : 'm498-travelers-split-check: ALL PASS'); process.exit(fails ? 1 : 0)
}

// ── V · Veyra's Travelers Station = the Starforge only ──
if (only !== 'S') {
  // past the spine's desk beats: on acts 1-4 Veyra speaks the course's lines at the counter (spineTalk) and the panel never opens,
  // so the OWNER's ?spinejump=5 (spine-store.ts, checks only) puts this fresh keeper at act 5 first
  const p = await keeper(true)
  await p.goto(`${url}/shimmer/open/ather?spine=1&spinejump=5`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => !/spinejump/.test(await p.evaluate(() => location.search)), 120000), 'V: ?spinejump=5 applied (the page reloaded without it)')
  await continent(p, '')
  // since M448 the Station is a HALL (station-cut.ts): Veyra behind her counter, E in front of it = openDoor('front:station')
  await p.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 30, 0, 0), R.meta.places.find(q => q.id === 'rune-hold')!.x, R.meta.places.find(q => q.id === 'rune-hold')!.z); await sleep(6000)
  // on the spine the Station is a HALL (station-cut.ts, E at Veyra's counter); off it, the street door (MarketView). Either = openDoor('front:station')
  const hall = await poll(async () => !!(await p.evaluate(() => (window as any).__hall?.frame?.())), 120000)
  if (hall) {
    const F = await p.evaluate(() => (window as any).__hall.frame()) as HallFrame
    const [kx, kz] = hallW(F, ...KEEPER_ST), hv = hallVeyra(F)
    await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.08), kx, kz, Math.atan2(-(hv.x - kx), -(hv.z - kz)))
    ok(await poll(async () => !!(await p.evaluate(() => (window as any).__hall.reach())), 60000), 'V: at Veyra\'s counter (the hall)')
  } else {
    const b = cachedPlan(R, meta.places.findIndex(q => q.id === 'rune-hold')).buildings.find(x => x.front === 'station')!
    const at = shopDoorPoint(b), fx = Math.cos(b.yaw), fz = Math.sin(b.yaw), yaw = Math.atan2(fx, fz)
    await p.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 30, 0, 0), at.x, at.z); await sleep(6000)
    await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.08), at.x + fx * 1, at.z + fz * 1, yaw)
    ok(await poll(async () => await p.evaluate(() => (window as any).__market.reach()) === 'front:station', 60000), `V: the Station's door in reach (the street)`)
  }
  await p.keyboard.press('KeyE'); await sleep(1500)
  // a Veyra talk may come first on a fresh keeper: step through it (an option, else E) until the panel opens
  for (let i = 0; i < 14 && !(await p.$('[data-shop="station"]')); i++) {
    const opt = await p.evaluate(() => { const o = [...document.querySelectorAll<HTMLElement>('[data-talk-option]')]; const e = o[0]; if (!e) return null; e.click(); return e.textContent })
    console.log(`  talk step ${i}: ${opt ?? '(E)'} hall=${hall}`)
    if (!opt) await p.keyboard.press('KeyE'); await sleep(1500)
  }
  const open = await poll(async () => !!(await p.$('[data-panel="shop-panel"] [data-shop="station"]')), 15000)
  ok(open, 'V: E at the Station opens its panel')
  const v = await p.evaluate(() => { const s = document.querySelector('[data-shop="station"]'); return { hero: !!s?.querySelector('[data-hero="starforge"]'), cards: [...(s?.querySelectorAll<HTMLElement>('[data-card]') ?? [])].map(e => e.dataset.card), w: Math.round(document.querySelector('[data-panel="shop-panel"]')?.getBoundingClientRect().width ?? 0) } })
  ok(open && v.hero && v.cards.length === 0, `V: Veyra's panel = the Starforge only (${JSON.stringify(v)})`)
  await p.screenshot({ path: `${out}/a-veyra-station.png` })
}

// ── S · the player's ship = the extended menu ──
if (only !== 'V') {
  const p = await keeper(true); await continent(p, '&ship=open')
  const s = (await p.evaluate(() => (window as any).__shipyards.sites()) as any[]).find(q => q.key === KAEL)
  const g = toW(s, 3 + s.ramp.L + 2.5, -52)
  await p.evaluate((a, b, w) => { (window as any).__drive.footTp(a, b, w, -0.2) }, g.x, g.z, 0)
  ok(await poll(async () => !!(await p.evaluate((k: string) => (window as any).__shipyards?.[k]?.ship?.(), KAEL)), 240000), 'S: Kael\'s yard mounts')
  const ship = await p.evaluate((k: string) => (window as any).__shipyards[k].ship(), KAEL)
  const at = toW(s, ship.lx + 3.5 + 1.5, ship.lz), mid = toW(s, ship.lx, ship.lz)
  await p.evaluate((a, b, w) => { (window as any).__drive.footTp(a, b, w, -0.1); (window as any).__drive.look(w, -0.1) }, at.x, at.z, yawTo(mid.x - at.x, mid.z - at.z))
  await sleep(2500)
  const verb = await p.evaluate(() => document.querySelector('[data-yard-prompt]')?.getAttribute('data-yard-prompt') ?? null)
  console.log(`  beside Franky, data-yard-prompt = ${verb} (info only: the panel opening below is the gate)`)
  await tapE(p)
  const open = await poll(async () => !!(await p.$('[data-panel="destination-map"]')), 15000)
  ok(open, 'S: E at Franky opens the ship panel')
  await sleep(1500)
  const m = await p.evaluate(() => { const cols = [...document.querySelectorAll<HTMLElement>('[data-panel="destination-map"] [data-ship-menu] > [data-col]')]
    return { cols: cols.map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.col, l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width) } }),
      hero: !!document.querySelector('[data-panel="destination-map"] [data-col="starforge"] [data-hero="starforge"]'),
      dests: document.querySelectorAll('[data-panel="destination-map"] [data-dest]').length, vw: innerWidth } })
  const ids = m.cols.map(c => c.id), side = m.cols.length === 3 && m.cols[0].l < m.cols[1].l && m.cols[1].l < m.cols[2].l && Math.abs(m.cols[0].t - m.cols[2].t) < 4 && m.cols.every(c => c.w > 150)
  ok(JSON.stringify(ids) === JSON.stringify(ORDER) && side && m.hero, `S: the ship menu = three columns side by side, Expedition | Starforge | Season Crucible (${JSON.stringify(m.cols)})`)
  ok(m.dests === 3, `S: the destination map is still on the ship (${m.dests} destinations)`)
  await p.screenshot({ path: `${out}/b-ship-menu.png` })
}
await finish()
