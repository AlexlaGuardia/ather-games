// ── M360 s10: SOLID WALLS WITH REAL WINDOWS, a look at 3 seeds (world / Jin, 12-09; the s9 look script + the facade) ─────────────
// PASS = for each seed, ?tower=1&city=0&tseed=<seed> in the Wilds stands THAT seed's SHAPED tower with the s10 FACADE (__tower.facade),
// every part drawn, 5-7 floors of different layouts; then the SAME seed with &tfacade=0 (the s9 open shell), same session, same
// front view: frame time / draw calls / parts (12 tris a part) printed side by side; 0 page errors. Shots per seed: outside front-left,
// outside back-right, inside floor 1 from its landing (+ a close front shot of the facade).
// Sheet: docs/looks/m360-s10-2026-12-09/sheet.jpg (3 rows: front | back | floor 1). Non-owner: run on the EliteDesk.
//   npx tsx scripts/m360-s10-tower-look.mts [--url https://ather.games] [--seeds s8-3,s8-5,s8-6]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m360-s10-2026-12-09'), seeds = flag('--seeds', 's8-3,s8-5,s8-6').split(',')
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
    if (sessionStorage.getItem('m360')) return; sessionStorage.setItem('m360', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(base))
  return p
}
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => (d.textContent ?? '').includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const pinAt = (p: Page, x: number, y: number, z: number, tx: number, ty: number, tz: number) => p.evaluate((x: number, y: number, z: number, tx: number, ty: number, tz: number) => {
  const a = (window as any).__ather, yaw = Math.atan2(-(tx - x), -(tz - z))
  a.tp(x, z, yaw, y); a.pin(true); a.look(yaw, Math.atan2(ty - y, Math.hypot(tx - x, tz - z)))
}, x, y, z, tx, ty, tz)

/** frame time: rAF intervals over `ms`, median, plus draw calls (the m360-tower-check helper) */
const frames = (p: Page, ms: number) => p.evaluate((ms: number) => new Promise<{ med: number; calls: number }>(res => {
  const t: number[] = [], t0 = performance.now(); let last = t0
  const f = () => { const n = performance.now(); t.push(n - last); last = n; if (n - t0 < ms) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res({ med: Math.round(t[t.length >> 1]), calls: (window as any).__ather?.calls?.() ?? -1 }) } }
  requestAnimationFrame(f)
}), ms)
async function standUp(p: Page, seed: string, extra: string) {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&tower=1&city=0&tseed=${seed}${extra}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
  await sleep(2500)
  for (let i = 0; i < 30 && (await p.evaluate(() => (window as any).__ather.zone())) !== 'wilds'; i++) {
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
    await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {})
  }
  return poll(() => p.evaluate((s: string) => (window as any).__tower?.seed === s, seed), 90000)
}
type TW = { seed: string; facade: boolean; shape: string; roof: string; x0: number; z0: number; y: number; w: number; d: number; floors: number; layouts: string[]; parts: number; drawn: number; roofY: number; floorYs: number[]; route: { x: number; y: number; z: number }[] }
const seen: TW[] = [], tiles: Buffer[] = []
for (const seed of seeds) {
  const p = await open(seed)
  const up = await standUp(p, seed, '')
  ok(up, `${seed}: ?tseed=${seed} stands that seed's tower`)
  if (!up) { await p.close(); continue }
  await sleep(3000)
  const T = await p.evaluate(() => { const t = (window as any).__tower; return { ...t, drawn: t.drawn() } }) as TW
  seen.push(T)
  console.log(`   ${seed}: ${T.shape}/${T.roof}, ${T.w}x${T.d} m, ${T.floors} floors, ${T.layouts.join('/')}, ${T.parts} parts, roof ${(T.roofY - T.y).toFixed(1)} m up`)
  ok(T.drawn === T.parts && T.parts > 500, `${seed}: every part drawn (${T.drawn}/${T.parts})`)
  ok(T.facade === true, `${seed}: the s10 facade is on (__tower.facade)`)
  ok(T.shape && T.shape !== 'box', `${seed}: a shaped silhouette (${T.shape}, roof ${T.roof})`)
  ok(T.floors >= 5 && T.floors <= 7 && T.layouts.length === T.floors && new Set(T.layouts).size === T.floors, `${seed}: ${T.floors} floors, each its own layout`)
  // outside: from the front-left corner, 1.5x its height out, pinned at 40% of its height, looking at its middle
  const cx = T.x0 + T.w / 2, cz = T.z0 + T.d / 2, H = T.roofY - T.y, D = Math.max(70, H * 1.5)
  await pinAt(p, cx - D * 0.55, T.y + H * 0.4, cz - D * 0.83, cx, T.y + H * 0.45, cz); await sleep(4000)
  await hideCard(p); const a = `${out}/${seed}-outside.png`; await p.screenshot({ path: a })
  const fOn = await frames(p, 6000)
  // a close front shot: the facade from 30 m out, front-left, eye on storey 2
  await pinAt(p, T.x0 - 6, T.floorYs[2] + 3, T.z0 - 30, T.x0 + T.w * 0.4, T.floorYs[2] + 3, T.z0); await sleep(3500)
  await hideCard(p); await p.screenshot({ path: `${out}/${seed}-close.png` })
  // the back: from the back-right corner, higher (the setbacks and the far wings read here)
  await pinAt(p, cx + D * 0.6, T.y + H * 0.75, cz + D * 0.8, cx, T.y + H * 0.4, cz); await sleep(4000)
  await hideCard(p); const a2 = `${out}/${seed}-back.png`; await p.screenshot({ path: a2 })
  // inside floor 1: from its landing (the first route point on floor 1), looking across the floor's middle
  const L = T.route.find(q => Math.abs(q.y - T.floorYs[1]) < 0.01)!
  await pinAt(p, L.x, L.y + 1.6, L.z, cx, L.y + 1.2, cz + T.d * 0.1); await sleep(3500)
  await hideCard(p); const b = `${out}/${seed}-floor1.png`; await p.screenshot({ path: b })
  for (const f of [a, a2, b]) tiles.push(await sharp(f).resize(640, 400).toBuffer())
  // the s9 open shell, same seed, same session, same front view: the frame cost the facade changes
  const up9 = await standUp(p, seed, '&tfacade=0')
  if (up9) {
    await sleep(3000)
    const T9 = await p.evaluate(() => { const t = (window as any).__tower; return { facade: t.facade, parts: t.parts } }) as { facade: boolean; parts: number }
    await pinAt(p, cx - D * 0.55, T.y + H * 0.4, cz - D * 0.83, cx, T.y + H * 0.45, cz); await sleep(4000)
    const fOff = await frames(p, 6000)
    ok(T9.facade === false, `${seed}: &tfacade=0 stands the s9 open shell`)
    console.log(`   ${seed} front view, same session: s10 facade ${T.parts} parts (${T.parts * 12} tris), ${fOn.calls} calls, ${fOn.med} ms med | s9 shell ${T9.parts} parts (${T9.parts * 12} tris), ${fOff.calls} calls, ${fOff.med} ms med`)
    ok(T.parts <= T9.parts * 1.05, `${seed}: the facade costs no more parts than the s9 shell (+5%): ${T.parts} vs ${T9.parts}`)
  } else ok(false, `${seed}: &tfacade=0 did not stand`)
  await p.close()
}
ok(seen.length === seeds.length && new Set(seen.map(t => t.shape)).size === seen.length && new Set(seen.map(t => t.roof)).size === seen.length, `the ${seen.length} towers differ outside (${seen.map(t => `${t.shape}/${t.roof} ${t.floors}F ${t.w}x${t.d}`).join(', ')})`)
ok(!errs.length, `no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`)
if (tiles.length === seeds.length * 3) {
  await sharp({ create: { width: 1920, height: 400 * seeds.length, channels: 3, background: '#111' } })
    .composite(tiles.map((t, i) => ({ input: t, left: (i % 3) * 640, top: Math.floor(i / 3) * 400 }))).jpeg({ quality: 82 }).toFile(`${out}/sheet.jpg`)
  console.log(`   sheet: ${out}/sheet.jpg`)
}
await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
