// ── BETA M261 hearth layout guard (sprites-M261-hearthfix, 11-28): the phone fix ('safe center' on the narrow station overlay)
// must leave DESKTOP alone. 1280 x 800, a built cooking room, E at its bench: the Store / Crafting / Bench panels are all on
// screen (nothing clipped top or bottom) and the pair sits centred (left gap ~ right gap). With --w 390 --h 844 it also asserts
// the PHONE half: the Crafting panel's top is on screen (it was at y=-27 under plain 'center').
//   OWNER_KEY=... npx tsx scripts/m261-hearth-desk-check.mts [--url https://ather.games] [--w 1280 --h 800]
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { benchOf, type Room } from '../src/app/shimmer/open/ather/rooms'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m261-2026-11-28')
const W = Number(flag('--w', '1280')), H = Number(flag('--h', '800')), phone = W < 600
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY (env or .env)'); process.exit(2) }
const ROOM: Room = { id: 'm261-cook', kind: 'cooking', x: -100, z: 100, q: 0, placedAt: 1, doneAt: 2, store: [] }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: W, height: H })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.evaluateOnNewDocument((room: unknown) => {
    if (sessionStorage.getItem('m261d')) return; sessionStorage.setItem('m261d', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null); slots[9] = { id: 'shimmerscale', n: 2 }; slots[10] = { id: 'aqual_sauce', n: 2 }; slots[20] = { id: 'shard_salt', n: 10 }   // M312: every recipe takes a Shard Salt
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [room], chests: [], pieces: [] }))
  }, ROOM)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.tp, { timeout: 240000 }); await sleep(3000)
  try { await dismissStartCard(p) } catch { /* best effort */ }
  const b = benchOf(ROOM)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), b.x, b.z - 1.4); await sleep(2000)
  await aimAt(p, b.x, b.z, 0.6); await p.keyboard.press('e'); await sleep(1500)
  const geo = await p.evaluate(() => {
    const ov = document.querySelector<HTMLElement>('[data-station]'); if (!ov) return null
    const box = (s: string) => { const e = ov.querySelector<HTMLElement>(`[data-panel="${s}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right } }
    return { crafting: box('crafting'), bench: box('bench'), store: box('station-store'),
      scrollTop: ov.scrollTop, collect: !!ov.querySelector('[data-act="collect-all"]') }
  })
  console.log(JSON.stringify(geo))
  await p.screenshot({ path: `${out}/${phone ? 'phone' : 'desk'}-hearth-${W}.png` })
  ok(!!geo, 'the hearth station overlay opened')
  if (geo) {
    ok(!!geo.crafting && geo.crafting.top >= 0, `Crafting panel top on screen (top=${geo.crafting?.top?.toFixed(0)})`)
    if (!phone) {
      for (const k of ['crafting', 'bench', 'store'] as const) { const g = geo[k]; ok(!!g && g.top >= 0 && g.bottom <= H + 1 && g.left >= 0 && g.right <= W + 1, `desk ${k} panel fully on screen ${g ? JSON.stringify(Object.fromEntries(Object.entries(g).map(([a, v]) => [a, Math.round(v)]))) : 'missing'}`) }
      if (geo.store && geo.crafting) { const l = geo.store.left, r = W - Math.max(geo.crafting.right, geo.bench?.right ?? 0); ok(Math.abs(l - r) <= 24, `desk panels centred (left gap ${l.toFixed(0)}, right gap ${r.toFixed(0)})`) }
    }
  }
  ok(errs.length === 0, `0 page errors ${errs.slice(0, 2).join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
