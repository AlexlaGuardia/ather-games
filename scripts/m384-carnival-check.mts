// ── THE CARNIVAL IN LINGSTON (BETA M384 carnival s1, world / Jin, 12-03; ?carnival=1) ───────────────────────────────────────
// M384 s3 (12-09): the carnival + rotation are the DEFAULT; the main legs run on the PLAIN url and the old 'no flag' leg runs on ?carnival=0 (the roving-Fair debug path).
// PROD, 1280x800 DESKTOP. One throwaway keeper, no account (saves stubbed). Run on the EliteDesk (it renders the Wilds).
// PASS = c1 ?carnival=1 at the ATC: the carnival is drawn (parts, 2 rides, 3 signs); c2 the centre holds THREE tents named
//   Clash / Dash / Smash; c3 N plots, each joined to the centre by a path (from the hub's rim to the plot's edge), 3 of them
//   RESERVED event plots; c4 no overlap: every carnival footprint lies in front of the Green, clear of Benji's counter, the
//   trade houses, the tower and the Green (measured here from lingston.ts, against the PROD plan); c5 E at each tent's door
//   names it and opens its contest's panel; c6 ONE Fair mark at the centre; c7 WITHOUT the flag: no carnival, Lingston as
//   before (Green, 40 lanterns, Benji); c8 0 page errors. Shots: gate view, overhead, a tent door -> docs/looks/m384-carnival-2026-12-03/.
//   npx tsx scripts/m384-carnival-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { ATC, atcWorld, toLocal, toWorld, attendantSpots, BENJI, frontageLots, CLOCKTOWER, ATC_GREEN, ATC_HALF } from '../src/app/shimmer/open/ather/lingston'
import { tileOf, TILE_M } from '../src/app/shimmer/open/ather/wilds-world'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m384-s3-2026-12-09')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }
const p: Page = await (await br.createBrowserContext()).newPage()
await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((s: string) => {
  if (location.protocol !== 'https:') return
  { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
  if (sessionStorage.getItem('m384c')) return; sessionStorage.setItem('m384c', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  localStorage.setItem('open.tutorial.v1', s)
  localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
}, JSON.stringify(TUT))
const A = (fn: string, ...a: unknown[]) => p.evaluate((f: string, x: unknown[]) => (window as any).__ather?.[f]?.(...x), fn, a) as Promise<any>
const face = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(-(to.x - from.x), -(to.z - from.z))
const tp = async (at: { x: number; z: number }, look: { x: number; z: number }, pitch = -0.05, wait = 2500) => { await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw); X.look?.(a.yaw, a.pitch) }, { ...at, yaw: face(at, look), pitch }); await sleep(wait) }
const hideCard = () => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => /Click to play/.test(d.textContent ?? '')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const land = atcWorld(0, 9), { tx, ty } = tileOf(land.x, land.z), tile = `w${tx}_${ty}`
async function arrive(q: string) {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 180000, polling: 1000 })
  await sleep(3000); await dismissStartCard(p)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  for (let i = 0; i < 6 && (await A('zone')) !== 'wilds'; i++) { await A('travel', { kind: 'waymark', w: { id: 'm384c', tile, x: land.x - tx * TILE_M, y: 0, z: land.z - ty * TILE_M, biome: 2, made: 0 } }); for (let k = 0; k < 30 && (await A('zone')) !== 'wilds'; k++) await sleep(1000) }
  await sleep(5000); await tp(land, ATC)
  for (let i = 0; i < 60 && !(await A('lingstonAtc')); i++) await sleep(1000)
}

await arrive('')   // M384 s3: the carnival is the DEFAULT, so the plain url
let C: any = null
for (let i = 0; i < 60; i++) { C = await p.evaluate(() => (window as any).__carnival?.() ?? null); if (C?.drawn?.mounted) break; await sleep(1000) }
ok(C?.drawn?.mounted && C.drawn.parts > 200 && C.drawn.rides === 2 && C.drawn.signs === 3, `c1. the carnival is drawn at the ATC (${JSON.stringify(C?.drawn)})`)
if (!C) { console.log('errors:', errs); await br.close(); process.exit(1) }
const H = C.hub
ok(C.tents.length === 3 && C.tents.map((t: any) => t.label).join() === 'Clash,Dash,Smash' && C.tents.every((t: any) => Math.hypot(t.x - H.x, t.z - H.z) + 8.5 < H.r),
  `c2. the centre (${H.x},${H.z} r${H.r}) holds three tents: ${C.tents.map((t: any) => `${t.label} (${t.x.toFixed(1)},${t.z.toFixed(1)})`).join(' · ')}`)
// c3: each plot joined by a path: the path starts on the hub's rim and ends on the plot's edge
const box = (q: any) => ({ x0: q.x - q.w / 2, x1: q.x + q.w / 2, z0: q.z - q.d / 2, z1: q.z + q.d / 2 })
const linked = C.plots.filter((q: any) => { const s = C.spokes.find((k: any) => k.plot === q.id); if (!s) return false; const b = box(q)
  return Math.abs(Math.hypot(s.from.x - H.x, s.from.z - H.z) - H.r) < 0.05 && Math.min(Math.abs(s.to.x - b.x0), Math.abs(s.to.x - b.x1), Math.abs(s.to.z - b.z0), Math.abs(s.to.z - b.z1)) < 0.05 })
const reserved = C.plots.filter((q: any) => q.reserved)
ok(C.plots.length >= 6 && linked.length === C.plots.length, `c3. ${linked.length}/${C.plots.length} plots joined to the centre by paths (${C.plots.map((q: any) => q.id).join(', ')})`)
ok(reserved.length === 3 && reserved.every((q: any) => q.kind === 'event'), `c3. reserved weekly event plots flagged: ${reserved.map((q: any) => q.id).join(', ')}`)
// c4: overlap, measured here from lingston.ts against the PROD plan
const foot = [...C.plots.map((q: any) => ({ id: q.id, ...box(q) })), { id: 'hub', x0: H.x - H.r, x1: H.x + H.r, z0: H.z - H.r, z1: H.z + H.r }]
const loc = (w: { x: number; z: number }) => toLocal(w.x, w.z, ATC)
const keep = [{ id: "Benji's counter", ...loc(attendantSpots()[BENJI]), r: 8 }, { id: 'the Green', x: 0, z: 0, r: ATC_GREEN.kerbR + 2 }, { id: 'the clocktower', ...loc(toWorld(CLOCKTOWER.x, CLOCKTOWER.z)), r: 6 },
  ...frontageLots().map(h => ({ id: `the ${h.profession} house`, ...loc(h), r: 9 }))]
const hits = foot.flatMap(f => keep.filter(k => k.x > f.x0 - k.r && k.x < f.x1 + k.r && k.z > f.z0 - k.r && k.z < f.z1 + k.r).map(k => `${f.id}~${k.id}`))
const tradeFront = Math.max(...keep.filter(k => k.id !== 'the Green').map(k => k.z + k.r))
ok(!hits.length && C.clashes.length === 0 && foot.every((f: any) => f.z0 > tradeFront && Math.abs(f.x0) <= ATC_HALF && Math.abs(f.x1) <= ATC_HALF && f.z1 <= ATC_HALF),
  `c4. no overlap with the trade side / Benji's counter / the Green (trade front z ${tradeFront.toFixed(1)}, carnival from z ${Math.min(...foot.map((f: any) => f.z0))}; ${hits.join(', ') || 'clear'}; plan clashes ${C.clashes.length})`)
// shots: the gate view, the overhead
await tp(atcWorld(0, 22), atcWorld(0, 84), -0.12, 6000); await hideCard()
await p.screenshot({ path: `${out}/a-gate.jpg`, type: 'jpeg', quality: 80 })
const top = atcWorld(0, 92), gy = await A('ground', top.x, top.z)
await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw, a.y); X.pin?.(true); X.look(a.yaw, -1.5) }, { ...top, y: (gy ?? 5) + 150, yaw: face(top, atcWorld(0, 300)) })
await sleep(7000); await hideCard()
await p.screenshot({ path: `${out}/b-overhead.jpg`, type: 'jpeg', quality: 80 })
await p.evaluate(() => (window as any).__ather.pin?.(false))
// c5: E at each tent's door
for (const t of C.tents) {
  const d = atcWorld(t.door.x, t.door.z), back = atcWorld(t.door.x + (t.door.x - t.x) * 0.25, t.door.z + (t.door.z - t.z) * 0.25)
  await tp(back, atcWorld(t.x, t.z), -0.08, 3000)
  let pr = ''
  for (let i = 0; i < 20 && !pr.includes(`· ${t.label}`); i++) { await sleep(500); pr = await p.evaluate(() => [...document.querySelectorAll('[data-prompt-line]')].map(e => (e.textContent ?? '').trim()).join(' | ') || document.body.innerText.match(/E · [^\n]*/)?.[0] || '') }
  if (t.contest === 'clash') { await hideCard(); await p.screenshot({ path: `${out}/c-tent-${t.contest}.jpg`, type: 'jpeg', quality: 80 }) }
  await p.keyboard.press('KeyE'); let pk: string | null = null
  for (let i = 0; i < 12 && !pk; i++) { await sleep(500); pk = await A('panel') }
  ok(pr.includes(`Thistledown Fair · ${t.label}`) && pk === t.contest, `c5. at the ${t.label} door: prompt "${pr.slice(0, 60)}", E opens ${pk} (${d.x.toFixed(0)},${d.z.toFixed(0)})`)
  await p.keyboard.press('Escape'); await sleep(800)
  if (await A('panel')) { await p.keyboard.press('Escape'); await sleep(800) }
}
const marks: any[] = (await A('marks')) ?? []
const fm = marks.filter(m => /Thistledown Fair · Lingston/.test(m.title))
ok(fm.length === 1 && Math.hypot(fm[0].x - H.world.x, fm[0].z - H.world.z) < 1, `c6. one Fair mark at the centre (${fm.map(m => `${m.title} @ ${m.x.toFixed(0)},${m.z.toFixed(0)}`).join('; ')})`)

// c7 (M384 s4): the ?carnival=0 debug path is DELETED: the param changes nothing, the carnival is drawn and Lingston is as before
await arrive('&carnival=0')
await sleep(4000)
let hasC = false
for (let i = 0; i < 60 && !hasC; i++) { hasC = await p.evaluate(() => !!(window as any).__carnival?.()?.drawn?.mounted); if (!hasC) await sleep(1000) }
const atc = await A('lingstonAtc')
const marks2: any[] = (await A('marks')) ?? []
ok(hasC && atc?.green && atc.lanterns === 40 && atc.benji && marks2.filter(m => /Thistledown Fair · Lingston/.test(m.title)).length === 1, `c7. ?carnival=0 is ignored now (M384 s4): carnival drawn ${hasC}, one Fair mark; Lingston as before (${JSON.stringify(atc)})`)
await tp(atcWorld(0, 22), atcWorld(0, 84), -0.12, 6000); await hideCard()
await p.screenshot({ path: `${out}/d-noflag-gate.jpg`, type: 'jpeg', quality: 80 })
ok(!errs.length, `c8. no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`)
await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
