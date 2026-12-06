// ── THE LOST GROUNDS (BETA M384 s1, world / Jin, 12-03; ?lostgrounds=1) ─────────────────────────────────────────────────────
// PROD. One throwaway keeper, no account, nothing of Alex's (saves stubbed like m360). 1280x800 DESKTOP.
// PASS = l1 ?lostgrounds=1 in the Wilds: the season's FIVE sites (__lostSites), each a different ride, 2 nests;
//   l2 travel to the near site: its ruin is DRAWN (parts > 15, solids) and the prompt names it; l3 E with mana wakes the ride:
//   the mana drops by the wake's cost, the angle ADVANCES while awake, the ride is still awake ~15 s in and STOPS by ~22 s
//   (the angle holds after); l4 travel to a nest site: Hollows stand within 20 m of it; l5 the map pins the five;
//   l6 the same page with no flag: no sites; l7 0 page errors. Shots: docs/looks/m384-abandoned-2026-12-03/.
//   npx tsx scripts/m384-lost-grounds-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m384-abandoned-2026-12-03')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return (Date.now() - t) / 1000 + 0.01; await sleep(300) } return 0 }
const ev = (p: Page, obj: string, f: string) => p.evaluate((o: string, k: string) => (window as any)[o]?.[k]?.(), obj, f) as Promise<any>
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function open(tag: string, party?: { code: string; id: string }): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: party ? 0.4 : 0.5 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m384')) return; sessionStorage.setItem('m384', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(party ? { ...base, 'ather:mp:party': party.code, 'ather:mp:id': party.id } : base))
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
  await sleep(2500)
}
const wilds = async (p: Page) => { for (let i = 0; i < 30 && (await ev(p, '__ather', 'zone')) !== 'wilds'; i++) {
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) } }
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => (d.textContent ?? '').includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } })
const goto = async (p: Page, x: number, z: number) => {
  await p.evaluate((x: number, z: number) => (window as any).__ather.wmGoto(x, z), x, z)
  await poll(() => p.evaluate((x: number, z: number) => { const g = (window as any).__ather.wmGround?.(); return g && Math.hypot(g.x - x, g.z - z) < 12 }, x, z), 60000)
  await sleep(4000)
}
const site = (p: Page) => p.evaluate(() => (window as any).__lostSites?.() ?? null)

const p = await open('L')
await load(p, '&lostgrounds=1'); await wilds(p); await tough(p)
const S0 = await poll(async () => ((await site(p))?.sites?.length ?? 0) === 5, 90000) ? await site(p) : null
ok(S0 && new Set(S0.sites.map((g: any) => g.ride)).size === 5 && S0.sites.filter((g: any) => g.nest).length === 2, `l1. five lost grounds this season (${S0 ? S0.sites.map((g: any) => `${g.id} ${g.ride}${g.nest ? '*' : ''} (${g.x},${g.z})`).join(' · ') : 'none'})`)
if (!S0) { console.log('errors:', errs); await br.close(); process.exit(1) }
// the near one first (nearest Lingston, a plain ground)
const L = { x: -1700, z: -1260 }, plain = S0.sites.filter((g: any) => !g.nest).sort((a: any, b: any) => Math.hypot(a.x - L.x, a.z - L.z) - Math.hypot(b.x - L.x, b.z - L.z))[0]
await goto(p, plain.x + 4, plain.z + 2)
const drawn = await poll(() => p.evaluate((id: string) => ((window as any).__lostGrounds?.() ?? []).some((r: any) => r.id === id && r.parts > 15 && r.solids > 2), plain.id), 60000)
const R = await p.evaluate((id: string) => ((window as any).__lostGrounds?.() ?? []).find((r: any) => r.id === id), plain.id)
const meshes = await p.evaluate((id: string) => { const sc = (window as any).__scene ?? null; return sc ? !!sc.getObjectByName(`m384-${id}`) : null }, plain.id)
ok(drawn, `l2. ${plain.id} (${plain.ride}) drawn at (${plain.x},${plain.z}): ${R ? `${R.parts} parts, ${R.solids} solids, y ${R.y.toFixed(1)}` : 'none'}${meshes === null ? '' : `, group in scene ${meshes}`}`)
let promptTxt: string | null = null
await poll(async () => (promptTxt = await p.evaluate(() => [...document.querySelectorAll('[data-prompt-line]')].map(d => (d.textContent ?? '').trim()).find(t => t.includes('Lost ground')) ?? null)), 20000)
ok(promptTxt, `l2. the prompt names it: ${JSON.stringify(promptTxt)}`)
await hideCard(p); await p.screenshot({ path: `${out}/l2-site-${plain.ride}.png` })
// l3: E wakes the ride
await p.evaluate(() => (window as any).__ather.setMana(100))
const m0 = await ev(p, '__ather', 'mana'), w0 = await p.evaluate((id: string) => (window as any).__lostSites().wake(id), plain.id)
await p.keyboard.press('KeyE'); const t0 = Date.now()
await sleep(1500)
const m1 = await ev(p, '__ather', 'mana'), w1 = await p.evaluate((id: string) => (window as any).__lostSites().wake(id), plain.id)
ok(w1.awake && m1 <= m0 - 9.5, `l3. E with mana wakes the ride (awake ${w1.awake}, mana ${m0?.toFixed?.(1)} -> ${m1?.toFixed?.(1)})`)
await sleep(Math.max(0, 8000 - (Date.now() - t0)))
const w8 = await p.evaluate((id: string) => (window as any).__lostSites().wake(id), plain.id)
await hideCard(p); await p.screenshot({ path: `${out}/l3-awake-${plain.ride}.png` })
await sleep(Math.max(0, 15000 - (Date.now() - t0)))
const w15 = await p.evaluate((id: string) => (window as any).__lostSites().wake(id), plain.id)
ok(w8.angle > w1.angle + 1 && w15.angle > w8.angle + 1 && w15.awake, `l3. the ride turns (angle ${w0.angle.toFixed(2)} -> ${w1.angle.toFixed(2)} -> ${w8.angle.toFixed(2)} -> ${w15.angle.toFixed(2)} at 1.5/8/15 s)`)
await sleep(Math.max(0, 22000 - (Date.now() - t0)))
const w22 = await p.evaluate((id: string) => (window as any).__lostSites().wake(id), plain.id)
await sleep(3000)
const w25 = await p.evaluate((id: string) => (window as any).__lostSites().wake(id), plain.id)
ok(!w22.awake && Math.abs(w25.angle - w22.angle) < 1e-6 && w22.angle > w15.angle, `l3. it stops after ~20 s (awake ${w22.awake} at 22 s, angle ${w22.angle.toFixed(2)} = ${w25.angle.toFixed(2)} at 25 s)`)
// l4: a nest
const nest = S0.sites.filter((g: any) => g.nest).sort((a: any, b: any) => Math.hypot(a.x - L.x, a.z - L.z) - Math.hypot(b.x - L.x, b.z - L.z))[0]
await goto(p, nest.x + 30, nest.z + 30); await tough(p)
const hs = await poll(() => p.evaluate((x: number, z: number) => ((window as any).__ather.combat()?.hollows ?? []).filter((h: any) => h.hp > 0 && Math.hypot(h.x - x, h.z - z) < 20).length >= 3, nest.x, nest.z), 60000)
const nh = await p.evaluate((x: number, z: number) => ((window as any).__ather.combat()?.hollows ?? []).filter((h: any) => h.hp > 0 && Math.hypot(h.x - x, h.z - z) < 20).length, nest.x, nest.z)
ok(hs, `l4. Hollows nest at ${nest.id} (${nest.ride}, ${Math.round(Math.hypot(nest.x - L.x, nest.z - L.z))} m from Lingston): ${nh} within 20 m`)
await hideCard(p); await p.screenshot({ path: `${out}/l4-nest-${nest.ride}.png` })
// l5: the map pins (M key opens the fold map)
await p.keyboard.press('KeyM'); await sleep(2500)
const pins = await p.evaluate(() => [...document.querySelectorAll('[data-lost-pin]')].map(e => e.getAttribute('data-lost-pin')))
ok(pins.length >= 1, `l5. the Wilds map pins lost grounds in its 3 km view: ${JSON.stringify(pins)}`)
await p.screenshot({ path: `${out}/l5-map.png` })
await p.keyboard.press('Escape'); await sleep(500)
// l6: no flag
await load(p, ''); await wilds(p); await sleep(5000)
ok(!(await p.evaluate(() => !!(window as any).__lostSites || !!(window as any).__lostGrounds)), 'l6. no flag: no lost grounds')
ok(!errs.length, `l7. no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`)
await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
