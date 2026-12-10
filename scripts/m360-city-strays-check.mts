// M360 s12 (row: "many more Hollows"): a keeper standing in the ?tower=1 city gets a thicker stray top-up (city.ts cityStrayTarget:
// the Wilds' 7 / 11-near-a-node doubled, capped at M361's baseline 24); the same spot with no flag keeps the Wilds' own target.
//   s1. ?tower=1: the city is up; the keeper stands mid-city on a street (a route waypoint), held up (no deaths)
//   s2. the top-up reads IN the city and wants 14 (or 22 near a node); after ~12 game s the strays round the keeper reach >= 14
//   s3. same spot, no flag: not in a city, wants 7 / 11, strays round the keeper stay under 14 (the Wilds as before)
//   s2b (s12b, review: the s12 extras read as distant specks): on the FIRST full top-up in the city, >= 5 strays stand within
//       45 m of the keeper ON the city (grid, or within 16 m of a tower; never in a tower), none inside a solid (a building part
//       at body height, __city.at), none in the keeper's face (< 12 m at birth)
//   views (--views): the same spot, 4 headings (down the street, back, left, right), shot in every run with an in-view count,
//       so BEFORE / AFTER / NO-FLAG compare from ONE camera
//   perf: frame med/p90 + draw calls at the spot (swiftshader; quote beside the no-flag reading of the same session)
// Run: npx tsx scripts/m360-city-strays-check.mts [--url https://ather.games] [--out docs/looks/m360-s12-2026-12-10]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m360-s12-2026-12-10'), tag = flag('--tag', 'run'), views = process.argv.includes('--views')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(300) } return false }
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function open(tag: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.5 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m360s12')) return; sessionStorage.setItem('m360s12', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(base))
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
  await sleep(2500)
  for (let i = 0; i < 30 && (await p.evaluate(() => (window as any).__ather.zone())) !== 'wilds'; i++) {
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
    await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {})
  }
}
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => (d.textContent ?? '').includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
const frames = (p: Page, ms: number) => p.evaluate((ms: number) => new Promise<{ med: number; p90: number; calls: number }>(res => {
  const t: number[] = []; let last = performance.now(); const t0 = last
  const f = () => { const n = performance.now(); t.push(n - last); last = n; if (n - t0 < ms) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res({ med: Math.round(t[t.length >> 1]), p90: Math.round(t[Math.floor(t.length * 0.9)]), calls: (window as any).__ather?.calls?.() ?? -1 }) } }
  requestAnimationFrame(f)
}), ms)
/** strays (no roof home, alive) within 130 m of the keeper (populate's keep radius), and what the last top-up wanted */
const strays = (p: Page) => p.evaluate(() => {
  const w = window as any, c = w.__ather.combat(), s = w.__ather.state()
  const hs = c.hollows.filter((h: any) => !h.home && h.hp > 0 && Math.hypot(h.x - s.px, h.z - s.pz) < 130)
  const T = w.__towers?.list ?? [], cy = w.__city
  const rd = (t: any, x: number, z: number) => Math.hypot(Math.max(t.x0 - x, 0, x - (t.x0 + t.w)), Math.max(t.z0 - z, 0, z - (t.z0 + t.d)))
  const near = hs.filter((h: any) => Math.hypot(h.x - s.px, h.z - s.pz) <= 45).map((h: any) => {
    const grid = !!cy && h.x >= cy.x0 && h.z >= cy.z0 && h.x < cy.x0 + cy.nx * 8 && h.z < cy.z0 + cy.nz * 8
    const inTower = T.some((t: any) => rd(t, h.x, h.z) === 0), byTower = T.some((t: any) => rd(t, h.x, h.z) <= 16)
    const solid = cy?.at ? cy.at(h.x, (h.y ?? 0) + 1, h.z, 0.25).filter((k: string) => !/^(floor|step)/.test(k)) : []
    return { d: Math.round(Math.hypot(h.x - s.px, h.z - s.pz)), city: (grid || byTower) && !inTower, solid: solid.length ? solid.join('/') : '' }
  })
  return { n: hs.length, near, probe: w.__ather.strays?.() ?? null, px: s.px, pz: s.pz }
})
/** stand at (x, z) facing yaw, held up; poll the strays for gameS seconds (top-ups come every 1.5 s) */
async function standAndCount(p: Page, at: { x: number; y?: number; z: number }, gameS: number) {
  const clk = await installGameClock(p)
  await p.evaluate((x: number, z: number, y: number | null) => (window as any).__ather.tp(x, z, 0, y ?? undefined), at.x, at.z, at.y === undefined ? null : at.y + 0.3)
  await tough(p); await p.evaluate(() => (window as any).__ather.look(0, -0.1))
  let best = 0, last: any = null, first: any = null
  await waitFor(clk, async () => { await tough(p); last = await strays(p); best = Math.max(best, last.n); if (!first && last.n >= 7) first = last; return false }, { gameS, minRealS: 8, capRealS: 400, pollMs: 250 })
  const f = await frames(p, 6000)
  await waitGameSeconds(clk, 0.5, { minRealS: 0.5 })
  return { best, last, f, first }
}
/** the same camera in every run: stand at the spot, look along `yaw`, count the live strays in the view (+-35 deg, <= 80 m), shoot */
async function shootViews(p: Page, at: { x: number; y?: number; z: number }, yaws: { k: string; yaw: number }[], name: string) {
  const res: string[] = []
  for (const { k, yaw } of yaws) {
    await p.evaluate((x: number, z: number, y: number | null, yaw: number) => { const a = (window as any).__ather; a.tp(x, z, yaw, y ?? undefined); a.look(yaw, -0.06) }, at.x, at.z, at.y === undefined ? null : at.y + 0.3, yaw)
    await tough(p); await sleep(1800)
    const n = await p.evaluate((yaw: number) => { const w = window as any, s = w.__ather.state(), fx = -Math.sin(yaw), fz = -Math.cos(yaw)
      return w.__ather.combat().hollows.filter((h: any) => { if (h.hp <= 0) return false; const dx = h.x - s.px, dz = h.z - s.pz, d = Math.hypot(dx, dz); return d > 1 && d <= 80 && (dx * fx + dz * fz) / d >= Math.cos(35 * Math.PI / 180) }).length }, yaw)
    await hideCard(p); await p.screenshot({ path: `${out}/${name}-${k}.jpg`, quality: 82 })
    res.push(`${k}=${n}`)
  }
  console.log(`   views ${name}: in view (+-35 deg, <= 80 m) ${res.join(' ')}`)
}

// ── s1/s2: in the city ──
const p = await open('city')
await load(p, '&tower=1')
const CY = await poll(() => p.evaluate(() => !!(window as any).__city), 60000) ? await p.evaluate(() => { const c = (window as any).__city; return { x0: c.x0, z0: c.z0, nx: c.nx, nz: c.nz, route: c.route } }) : null
ok(CY, 's1. ?tower=1 stands the city')
if (!CY) { console.log('errors:', errs); await br.close(); process.exit(1) }
const R = CY.route as { x: number; y: number; z: number }[]
const spot = R[Math.floor(R.length / 2)]
console.log(`   city ${CY.nx}x${CY.nz} cells at (${CY.x0}, ${CY.z0}); spot = route waypoint ${Math.floor(R.length / 2)}/${R.length} (${spot.x.toFixed(1)}, ${spot.z.toFixed(1)})`)
const A = await standAndCount(p, spot, 12)
console.log(`   in the city: probe ${JSON.stringify(A.last.probe)}, strays now ${A.last.n}, most ${A.best}; frame ${A.f.med} ms med / ${A.f.p90} p90, ${A.f.calls} calls`)
ok(A.last.probe && A.last.probe.inCity === true && (A.last.probe.want === 14 || A.last.probe.want === 22), `s2. the top-up reads the keeper IN the city and wants 14 / 22 (${JSON.stringify(A.last.probe)})`)
ok(A.best >= 14, `s2. the strays round the keeper reach >= 14 in the city (most ${A.best})`)
ok(A.best <= 24 + 6, `s2. and stay near M361's baseline 24 (+ one pack's overshoot) (most ${A.best})`)
{ const F = A.first, nr = (F?.near ?? []) as { d: number; city: boolean; solid: string }[], good = nr.filter(h => h.city && !h.solid)
  console.log(`   s2b first full top-up (${F?.n ?? 0} strays): within 45 m ${nr.length} [${nr.map(h => `${h.d}m${h.city ? '' : ' OUT'}${h.solid ? ' IN ' + h.solid : ''}`).join(', ')}]`)
  ok(good.length >= 5, `s2b. >= 5 strays within 45 m of the keeper on the city's ground at the first full top-up (got ${good.length})`)
  ok(nr.every(h => !h.solid), `s2b. none inside a building part (${nr.filter(h => h.solid).map(h => h.solid).join(', ')})`)
  ok(nr.every(h => h.d >= 12), `s2b. none born in the keeper's face (< 12 m: ${nr.filter(h => h.d < 12).length})`)
  const L = (A.last?.near ?? []) as { solid: string }[]
  ok(L.every(h => !h.solid), `s2b. still none inside a building part ~12 game s on (${L.filter(h => h.solid).map(h => h.solid).join(', ')})`) }
const NB = R[Math.min(R.length - 1, Math.floor(R.length / 2) + 1)], ya = Math.atan2(-(NB.x - spot.x), -(NB.z - spot.z))
const YAWS = [{ k: 'street', yaw: ya }, { k: 'back', yaw: ya + Math.PI }, { k: 'left', yaw: ya + Math.PI / 2 }, { k: 'right', yaw: ya - Math.PI / 2 }]
if (views) await shootViews(p, spot, YAWS, `${tag}-flag`)
await hideCard(p); await p.screenshot({ path: `${out}/a-city-strays.jpg`, quality: 80 })
await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), spot.x, spot.z, spot.y + 30)
await p.evaluate(() => (window as any).__ather.look(0, -0.7)); await sleep(2500)
await hideCard(p); await p.screenshot({ path: `${out}/b-city-strays-above.jpg`, quality: 80 })
await p.close()

// ── s3: the same spot, no flag (no tower, no city): the Wilds as before ──
const q = await open('wilds')
await load(q, '')
ok(!(await q.evaluate(() => !!(window as any).__tower || ((window as any).__city && !(window as any).__city.lots))), 's3. no flag: no tower, no maze city (the painted-lots city M502 is default-on: not this one)')
const B = await standAndCount(q, { x: spot.x, z: spot.z }, 12)   // no y: the walker stands it on the ground there
console.log(`   no flag, same spot: probe ${JSON.stringify(B.last.probe)}, strays now ${B.last.n}, most ${B.best}; frame ${B.f.med} ms med / ${B.f.p90} p90, ${B.f.calls} calls`)
ok(B.last.probe && B.last.probe.inCity === false && (B.last.probe.want === 7 || B.last.probe.want === 11), `s3. no flag: not in a city, wants 7 / 11 (${JSON.stringify(B.last.probe)})`)
ok(B.best < 14, `s3. no flag: strays stay under 14 (most ${B.best})`)
await hideCard(q); await q.screenshot({ path: `${out}/c-noflag-same-spot.jpg`, quality: 80 })
if (views) await shootViews(q, { x: spot.x, z: spot.z }, YAWS, `${tag}-noflag`)
await q.close()

console.log(`   PERF (swiftshader, same session): city ${A.f.med}/${A.f.p90} ms, ${A.f.calls} calls, ${A.best} strays | no flag ${B.f.med}/${B.f.p90} ms, ${B.f.calls} calls, ${B.best} strays`)
ok(!errs.length, `no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`)
await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
