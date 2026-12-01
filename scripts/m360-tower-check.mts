// ── THE GRAYBOX TOWER (BETA M360 s1, world / Jin, 12-01) ──────────────────────────────────────────────────────────────────
// PROD. One throwaway keeper, no account, nothing of Alex's (saves are stubbed like m156).
// PASS = t1 ?tower=1 in the Wilds: __tower is up, every part drawn as one instanced mesh, the tower stands within 150 m of Greg's
//   waymark; t2 the keeper walks it on the REAL walker (W held, the yaw steered at the route's waypoints): door -> six storeys of
//   ramp stairs -> the roof, and stands on the roof's surface; t3 the same page with no flag: no tower; t4 no page errors.
// SETUP (stated): the keeper's health is set high (Hollows may wander by); the steering only turns the view, the body is the
//   game's own (keys + tickLocomotion + the page's world). Shots: docs/looks/m360-2026-12-01/.
//   npx tsx scripts/m360-tower-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m360-2026-12-01')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return (Date.now() - t) / 1000 + 0.01; await sleep(300) } return 0 }
const ev = (p: Page, obj: string, f: string) => p.evaluate((o: string, k: string) => (window as any)[o]?.[k]?.(), obj, f) as Promise<any>
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function open(tag: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.5 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m360')) return; sessionStorage.setItem('m360', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, JSON.stringify(v))
  }, JSON.stringify(base))
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
  await sleep(2500)
}
const wilds = async (p: Page) => { for (let i = 0; i < 30 && (await ev(p, '__ather', 'zone')) !== 'wilds'; i++) {
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) } }
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => (d.textContent ?? '').includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
/** frame time: rAF intervals over `ms`, median and p90, plus draw calls */
const frames = (p: Page, ms: number) => p.evaluate((ms: number) => new Promise<{ med: number; p90: number; calls: number }>(res => {
  const t: number[] = []; let last = performance.now(); const t0 = last
  const f = () => { const n = performance.now(); t.push(n - last); last = n; if (n - t0 < ms) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res({ med: Math.round(t[t.length >> 1]), p90: Math.round(t[Math.floor(t.length * 0.9)]), calls: (window as any).__ather?.calls?.() ?? -1 }) } }
  requestAnimationFrame(f)
}), ms)

const p = await open('T')
await load(p, '&tower=1'); await wilds(p); await sleep(3000)
const T = await poll(() => p.evaluate(() => !!(window as any).__tower), 60000) ? await p.evaluate(() => { const t = (window as any).__tower; return { ...t, drawn: t.drawn() } }) : null
ok(T, 't1. ?tower=1 in the Wilds: the tower is up')
if (!T) { console.log('errors:', errs); await br.close(); process.exit(1) }
const arrival = await p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px, z: s.pz } })
const cx = T.x0 + T.w / 2, cz = T.z0 + T.d / 2, dGreg = Math.round(Math.hypot(cx - arrival.x, cz - arrival.z))
console.log(`   seed ${T.seed} ${T.w}x${T.d} m, storey ${T.floorH} m, layouts ${T.layouts.join('/')}, ${T.parts} parts, roof y ${T.roofY.toFixed(1)}`)
ok(T.drawn === T.parts && T.parts > 100, `t1. every part drawn, one instanced mesh (${T.drawn}/${T.parts})`)
ok(dGreg < 150, `t1. it stands ${dGreg} m from Greg's waymark arrival`)
const fGround = await frames(p, 4000)
// the outside look: a camera held 75 m off on the arrival side, a little above the roof, looking at the tower's middle
{ const ax = arrival.x - cx, az = arrival.z - cz, L = Math.hypot(ax, az) || 1, sx = cx + ax / L * 48 + 12, sz = cz + az / L * 48 - 12, sy = T.y + 14
  await p.evaluate((x: number, z: number, yaw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yaw, y); a.pin(true) }, sx, sz, Math.atan2(-(cx - sx), -(cz - sz)), sy)
  await p.evaluate((pitch: number) => (window as any).__ather.look((window as any).__ather.yaw(), pitch), -Math.atan2(sy - (T.y + T.roofY) / 2 - 1.6, Math.hypot(cx - sx, cz - sz))); await sleep(4000)
  await hideCard(p); await p.screenshot({ path: `${out}/a-outside.png` })
  await p.evaluate(() => (window as any).__ather.pin(false)) }
// t2: the climb on the real walker
const R = T.route as { x: number; y: number; z: number }[]
await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, 0, y), R[0].x, R[0].z, R[0].y + 0.2)
await tough(p); await sleep(1500)
await p.evaluate((R: { x: number; y: number; z: number }[]) => {
  const w = window as any, c = w.__climb = { k: 1, y: 0, best: 0, log: [] as string[] }
  w.__climbTimer = setInterval(() => {
    const s = w.__ather.state(); c.y = s.py; c.best = Math.max(c.best, s.py)
    const q = R[c.k]; if (!q) return
    if (Math.hypot(q.x - s.px, q.z - s.pz) < 0.9 && Math.abs(s.py - q.y) < 1.5) { c.k++; c.log.push(`${c.k - 1}@${s.py.toFixed(1)}`) }
    const n = R[c.k] ?? q
    w.__ather.look(Math.atan2(-(n.x - s.px), -(n.z - s.pz)), -0.15)
  }, 33)
}, R)
await p.keyboard.down('KeyW')
let shotMid = false
const t0 = Date.now()
let lastK = 0, lastAt = Date.now()   // the cap is on PROGRESS (a waypoint per 150 s), not on the whole climb: a loaded edesk runs slow game time
while (Date.now() - lastAt < 150000 && Date.now() - t0 < 1500000) {
  const c = await p.evaluate(() => (window as any).__climb)
  if (c.k >= R.length) break
  if (c.k !== lastK) { lastK = c.k; lastAt = Date.now() }
  if (!shotMid && c.y > T.y + T.floorH * 2.5) { shotMid = true; await hideCard(p); await p.screenshot({ path: `${out}/b-stair.png` }) }
  if ((Date.now() - t0) % 20000 < 1000) await tough(p)
  await sleep(1000)
}
await p.keyboard.up('KeyW')
const C = await p.evaluate(() => { const w = window as any; clearInterval(w.__climbTimer); const s = w.__ather.state(); return { ...w.__climb, py: s.py, px: s.px, pz: s.pz, grounded: s.grounded } })
console.log(`   climb log: ${C.log.join(' ')}`)
ok(C.k >= R.length, `t2. the keeper walked the route to its end (${C.k}/${R.length}) in ${Math.round((Date.now() - t0) / 1000)} s`)
ok(Math.abs(C.py - T.roofY) < 0.3, `t2. and stands on the roof (y ${C.py.toFixed(2)}, roof ${T.roofY.toFixed(2)}, ${Math.round(C.py - T.y)} m above the ground floor)`)
await sleep(1500)
const fRoof = await frames(p, 4000)
await p.evaluate(() => (window as any).__ather.look((window as any).__ather.yaw() + Math.PI * 0.75, -0.35)); await sleep(2500)
await hideCard(p); await p.screenshot({ path: `${out}/c-roof.png` })
console.log(`   frame time (swiftshader, same session): arrival ${fGround.med} ms med / ${fGround.p90} p90, ${fGround.calls} calls; roof ${fRoof.med} / ${fRoof.p90}, ${fRoof.calls} calls`)
await p.close()
// t3: no flag, no tower
const q = await open('N')
await load(q, ''); await wilds(q); await sleep(6000)
ok((await q.evaluate(() => (window as any).__ather.zone())) === 'wilds' && !(await q.evaluate(() => !!(window as any).__tower)), 't3. no flag: in the Wilds, no tower')
await q.close()
ok(!errs.length, `t4. no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`)
await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
