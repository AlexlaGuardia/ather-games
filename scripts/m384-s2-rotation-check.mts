// ── THE CARNIVAL'S WEEKLY ROTATION + THE ROVING FAIR RETIRED (BETA M384 s2, world / Jin, 12-09; ?carnival=1) ───────────────────
// M384 s3 (12-09): the carnival + rotation are the DEFAULT; the main legs run on the PLAIN url and the old 'no flag' leg runs on ?carnival=0 (the roving-Fair debug path).
// PROD, 1280x800 DESKTOP. One throwaway keeper, no account (saves stubbed). Run on the EliteDesk (it renders the Wilds).
// PASS = r1 ?carnival=1: the page's week = fair-events.ts fairWeekNow() computed HERE (week no., live plots + variants, Clash
//   bracket), and the view dressed exactly those live plots; r2 no roving Fair: the bake HAS tents (window.__atherNet) but the
//   page's network holds 0, no roving tent mark on the map, the one Fair mark + one "This week" pin per live plot; r3 the Clash
//   door names this week's bracket and E opens clash; r4 E at each event plot's board says live / coming as the rotation says;
//   r5 WITHOUT the flag the roving Fair is as before (its tent marks on the map); r6 0 page errors.
//   Shots -> docs/looks/m384-s2-2026-12-09/.  npx tsx scripts/m384-s2-rotation-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { ATC, atcWorld, toLocal, toWorld, attendantSpots, BENJI, frontageLots, CLOCKTOWER, ATC_GREEN, ATC_HALF } from '../src/app/shimmer/open/ather/lingston'
import { tileOf, TILE_M } from '../src/app/shimmer/open/ather/wilds-world'
import { dismissStartCard } from './lib/start-card.mts'
import { fairWeekNow, variantOf, FAIR_WEEK_UI, nextOnPlot } from '../src/app/shimmer/open/ather/fair-events'
import { tentLabel } from '../src/app/shimmer/open/ather/network'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m384-s2-2026-12-09')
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
  if (sessionStorage.getItem('m384r')) return; sessionStorage.setItem('m384r', '1')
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
  for (let i = 0; i < 6 && (await A('zone')) !== 'wilds'; i++) { await A('travel', { kind: 'waymark', w: { id: 'm384r', tile, x: land.x - tx * TILE_M, y: 0, z: land.z - ty * TILE_M, biome: 2, made: 0 } }); for (let k = 0; k < 30 && (await A('zone')) !== 'wilds'; k++) await sleep(1000) }
  await sleep(5000); await tp(land, ATC)
  for (let i = 0; i < 60 && !(await A('lingstonAtc')); i++) await sleep(1000)
}

await arrive('')   // M384 s3: the carnival is the DEFAULT, so the plain url
let C: any = null
for (let i = 0; i < 60; i++) { C = await p.evaluate(() => (window as any).__carnival?.() ?? null); if (C?.drawn?.mounted && C?.week) break; await sleep(1000) }
if (!C?.week) { ok(false, `r1. the page exposes the week (${JSON.stringify(C)?.slice(0, 200)})`); console.log('errors:', errs); await br.close(); process.exit(1) }
const W = fairWeekNow(), want = W.live.map(l => `${l.plot}/${l.variant}`).join(), got = C.week.live.map((l: any) => `${l.plot}/${l.variant}`).join()
console.log(`   rotation week ${W.week} (${new Date(W.start).toISOString().slice(0, 10)}..): live ${want}; coming ${W.coming.join()}; Clash tent ${W.clash.tent} ${W.clash.level}`)
ok(C.week.week === W.week && got === want && C.week.clash.tent === W.clash.tent && C.week.clash.level === W.clash.level && C.week.coming.join() === W.coming.join(),
  `r1. the page's rotation = fairWeekNow() (page: week ${C.week.week} live ${got} clash ${C.week.clash.tent}/${C.week.clash.level})`)
ok(C.drawn.live.join() === W.live.map(l => l.plot).join() && C.drawn.week === W.week, `r1. the view dressed the live plots (${C.drawn.live.join()}) for week ${C.drawn.week}`)
const bakeTents = await p.evaluate(() => { const n = (window as any).__atherNet?.(); return n ? (n.tents?.length || (n.fair ? 1 : 0)) : -1 })
const marks: any[] = (await A('marks')) ?? []
const roving = marks.filter(m => /Thistledown Fair · /.test(m.title) && !/· Lingston$/.test(m.title)), fm = marks.filter(m => /Thistledown Fair · Lingston/.test(m.title))
const pins = marks.filter(m => W.live.some(l => m.title === FAIR_WEEK_UI.pin(variantOf(l.variant).label)))
ok(bakeTents === 0 && roving.length === 0, `r2. the roving Fair is DELETED (M384 s4): the page's network holds ${bakeTents} roving tents (no fair/tents baked), roving marks ${roving.length}`)
ok(fm.length === 1 && Math.hypot(fm[0].x - C.hub.world.x, fm[0].z - C.hub.world.z) < 1 && pins.length === W.live.length, `r2. the map: one Fair mark at the carnival + ${pins.length}/${W.live.length} this-week pins (${pins.map(m => m.title).join('; ')})`)
// shots: overhead (live plots dressed), the gate
const top = atcWorld(0, 92), gy = await A('ground', top.x, top.z)
await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw, a.y); X.pin?.(true); X.look(a.yaw, -1.5) }, { ...top, y: (gy ?? 5) + 150, yaw: face(top, atcWorld(0, 300)) })
await sleep(7000); await hideCard()
await p.screenshot({ path: `${out}/a-overhead-week${W.week}.jpg`, type: 'jpeg', quality: 80 })
await p.evaluate(() => (window as any).__ather.pin?.(false))
const promptNow = () => p.evaluate(() => [...document.querySelectorAll('[data-prompt-line]')].map(e => (e.textContent ?? '').trim()).join(' | ') || document.body.innerText.match(/E · [^\n]*/)?.[0] || '')
// r3: the Clash door names this week's bracket
const ct = C.tents.find((t: any) => t.contest === 'clash')
{
  const back = atcWorld(ct.door.x + (ct.door.x - ct.x) * 0.25, ct.door.z + (ct.door.z - ct.z) * 0.25), lab = tentLabel({ contest: 'clash', level: W.clash.level })
  await tp(back, atcWorld(ct.x, ct.z), -0.08, 3000)
  let pr = ''; for (let i = 0; i < 20 && !pr.includes(lab); i++) { await sleep(500); pr = await promptNow() }
  await p.keyboard.press('KeyE'); let pk: string | null = null
  for (let i = 0; i < 12 && !pk; i++) { await sleep(500); pk = await A('panel') }
  ok(pr.includes(`Thistledown Fair · ${lab}`) && pk === 'clash', `r3. Clash door: prompt "${pr.slice(0, 60)}" (want ${lab}), E opens ${pk}`)
  await p.keyboard.press('Escape'); await sleep(800); if (await A('panel')) { await p.keyboard.press('Escape'); await sleep(800) }
}
// r4: each event plot's board
for (const pl of C.plots.filter((q: any) => q.reserved)) {
  const L = W.live.find(l => l.plot === pl.id), nx = L ? null : nextOnPlot(pl.id, W.week)
  const say = L ? FAIR_WEEK_UI.liveBoard(variantOf(L.variant).label) : FAIR_WEEK_UI.comingBoard(nx ? variantOf(nx.variant).label : null)
  const sp = C.spokes.find((k: any) => k.plot === pl.id), Lh = Math.hypot(pl.x - sp.to.x, pl.z - sp.to.z)
  const b = { x: sp.to.x + (pl.x - sp.to.x) * (4 / Lh) + 2.5, z: sp.to.z + (pl.z - sp.to.z) * (4 / Lh) }
  const at = atcWorld(b.x - (pl.x - sp.to.x) * (1.5 / Lh), b.z - (pl.z - sp.to.z) * (1.5 / Lh))
  await tp(at, atcWorld(pl.x, pl.z), -0.1, 3000)
  let pr = ''; for (let i = 0; i < 16 && !pr.includes('read the board'); i++) { await sleep(500); pr = await promptNow() }
  if (L) { await hideCard(); await p.screenshot({ path: `${out}/b-live-${pl.id}.jpg`, type: 'jpeg', quality: 80 }) }
  await p.keyboard.press('KeyE')
  let seen = false; for (let i = 0; i < 12 && !seen; i++) { await sleep(400); seen = await p.evaluate((s: string) => document.body.innerText.includes(s), say) }
  ok(pr.includes('read the board') && seen, `r4. ${pl.id} (${L ? 'LIVE' : 'coming'}): prompt "${pr.slice(0, 50)}", E says "${say}" ${seen ? '' : '(NOT seen)'}`)
  await sleep(1500)
}

// r5 (M384 s4): the ?carnival=0 debug path is DELETED: the param changes nothing (the carnival, no roving tents)
await arrive('&carnival=0')
await sleep(4000)
let hasC = false
for (let i = 0; i < 60 && !hasC; i++) { hasC = await p.evaluate(() => !!(window as any).__carnival?.()?.drawn?.mounted); if (!hasC) await sleep(1000) }
const marks2: any[] = (await A('marks')) ?? []
const rov2 = marks2.filter(m => /Thistledown Fair · /.test(m.title) && !/· Lingston$/.test(m.title))
const bake2 = await p.evaluate(() => { const n = (window as any).__atherNet?.(); return n ? (n.tents?.length || (n.fair ? 1 : 0)) : -1 })
ok(hasC && bake2 === 0 && rov2.length === 0 && marks2.some(m => /Thistledown Fair · Lingston/.test(m.title)), `r5. ?carnival=0 is ignored now (M384 s4): the carnival drawn ${hasC}, roving tents ${bake2}, roving marks ${rov2.length}`)
ok(!errs.length, `r6. no page errors ${errs.length ? JSON.stringify(errs.slice(0, 4)) : ''}`)
await br.close()
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
