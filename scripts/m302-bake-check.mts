// BETA M302 (2026-11-29, Alex: "start the BAKE-DOWN"): the bench's Bake panel bakes his SAVED torso / scarf / belt into light game
// versions (near ~1-2k tris, far ~300-500), saves them to sculpts-baked.json, and his keeper wears them (near; far beyond FAR_M).
// OWNER, phone 390x844, box browser (bench + garden, never the Wilds). Bakes HIS real pieces (that is the deliverable); his dense
// sculpts.json is never written: every non-GET except /shimmer/save-sculpt-baked is stubbed, and the dense file is compared before /
// after. Leaves "Use baked in game" ON (Alex's look call).
//   OWNER_KEY=... npx tsx scripts/m302-bake-check.mts [--url https://ather.games] [--shots docs/looks/m302-2026-11-29]
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', ''), KEY = process.env.OWNER_KEY
if (shots) mkdirSync(shots, { recursive: true })
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
type PieceSt = { dense: number; near: number; far: number; sil: number | null; farSil: number | null; sym: boolean | null; ms: number | null; saved: { near: number; far: number; fresh: boolean } | null }
type BakeSt = { q: number; use: boolean; busy: boolean; pieces: Record<'torso' | 'scarf' | 'belt', PieceSt> }
type Lod = { lod: string; dist: number; hasFar: boolean; baked: string[]; tris: Record<string, number> | null; drawn: number; nearVisible: boolean; farVisible: boolean }
type W = { __sculptBake?: () => BakeSt; __keeperLod?: () => Lod; __sculptLodM?: number; __keeperSculpt?: { tris?: Record<string, number>; baked?: string[] } | null; __ather?: { zone: () => string; travel: (z: object) => void; state?: unknown } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(800) } return false }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const PCS = ['torso', 'scarf', 'belt'] as const
const DENSE = { torso: 13248, scarf: 9024, belt: 9024 }

const br: Browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p: Page = await (await br.createBrowserContext()).newPage()
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
p.on('pageerror', e => errs.push(String(e).slice(0, 240)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await sleep(1200)
await p.evaluateOnNewDocument((tut: unknown) => {
  const f = window.fetch.bind(window)
  window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && !String(u).includes('/shimmer/save-sculpt-baked')) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
  navigator.sendBeacon = () => true
  if (sessionStorage.getItem('m302')) return; sessionStorage.setItem('m302', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut)); localStorage.setItem('open:sculpt-wear.v1', '1')
}, TUT)
const shot = async (n: string) => { if (shots) { await sleep(700); await p.screenshot({ path: `${shots}/${n}.png` }) } }
const bake = () => p.evaluate(() => (window as unknown as W).__sculptBake!())
const lod = () => p.evaluate(() => (window as unknown as W).__keeperLod?.() ?? null)
const dense0 = await p.evaluate(async () => JSON.stringify((await (await fetch('/shimmer/save-sculpt', { cache: 'no-store' })).json()).sculpts))
const setUse = (on: boolean) => p.evaluate(async (on: boolean) => (await fetch('/shimmer/save-sculpt-baked', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ use: on }) })).status, on)
try {
  ok(await p.evaluate(async () => (await fetch('/shimmer/save-sculpt-baked', { cache: 'no-store' })).status) === 200, 'owner GET /shimmer/save-sculpt-baked = 200')
  // ── 1. the bench's Bake panel: bake all three at the default quality ──
  const openBench = async () => {
    await p.goto(`${url}/shimmer/dev/keeper-body?sculpt=1`, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await dismissStartCard(p).catch(() => {})
    await p.waitForFunction(() => { const b = (window as unknown as W).__sculptBake?.(); return !!b && b.pieces.torso.dense > 0 && b.pieces.belt.dense > 0 }, { timeout: 90000 })
    await p.evaluate(() => document.querySelector('[data-sculpt-bake]')?.scrollIntoView({ block: 'start' })); await sleep(800)
  }
  await openBench()
  const s0 = await bake()
  ok(s0.q === 0.5 && PCS.every(pc => s0.pieces[pc].dense === DENSE[pc]), `panel: default quality 0.5, dense pieces ${PCS.map(pc => `${pc} ${s0.pieces[pc].dense}`).join(' / ')} tris`)
  await p.click('[data-bake-run]')
  ok(await until(async () => { const b = await bake(); return !b.busy && PCS.every(pc => b.pieces[pc].near > 0 && b.pieces[pc].ms !== null && b.pieces[pc].ms! > 0) }, 120000), 'Bake all: all three baked')
  const s1 = await bake()
  for (const pc of PCS) {
    const b = s1.pieces[pc]
    console.log(`  ${pc}: dense ${b.dense} -> near ${b.near} / far ${b.far} tris, silhouette diff near ${(b.sil! * 100).toFixed(2)}% far ${(b.farSil! * 100).toFixed(2)}%, sym ${b.sym}, ${b.ms} ms`)
    ok(b.near >= 1000 && b.near <= 2000, `${pc}: near ${b.near} tris (1-2k)`)
    ok(b.far >= 300 && b.far <= 500, `${pc}: far ${b.far} tris (300-500)`)
    ok(b.sil! < 0.03, `${pc}: silhouette diff dense vs baked ${(b.sil! * 100).toFixed(2)}% (< 3%)`)
  }
  for (const pc of PCS) {
    await p.click(`[data-bake-piece="${pc}"]`); await sleep(900)
    const t = await p.$$eval('[data-bake-tris]', es => es.map(e => e.textContent ?? ''))
    ok(t.length === 3 && t[0] === `dense ${DENSE[pc]}` && t[1] === `baked ${s1.pieces[pc].near}` && t[2] === `far ${s1.pieces[pc].far}`, `preview ${pc}: dense | baked | far labels (${t.join(' | ')})`)
    const canv = await p.$eval('[data-bake-preview] canvas', c => (c as HTMLCanvasElement).width > 0).catch(() => false)
    ok(canv, `preview ${pc}: a live canvas`)
    if (shots) { await sleep(700); await (await p.$('[data-sculpt-bake]'))!.screenshot({ path: `${shots}/a-bench-${pc}.png` }) }
  }
  // ── 2. save + reload keeps the bake ──
  await p.click('[data-bake-save]')
  ok(await until(async () => { const b = await bake(); return PCS.every(pc => b.pieces[pc].saved?.fresh) }, 30000), 'Save bake: all three saved, fresh')
  await openBench()
  const s2 = await bake()
  ok(PCS.every(pc => s2.pieces[pc].saved?.near === s1.pieces[pc].near && s2.pieces[pc].saved?.far === s1.pieces[pc].far && s2.pieces[pc].saved?.fresh && s2.pieces[pc].near === s1.pieces[pc].near), `reload: the saved bakes come back (${PCS.map(pc => `${pc} ${s2.pieces[pc].saved?.near}/${s2.pieces[pc].saved?.far}`).join(', ')})`)
  if (!s2.use) await p.click('[data-bake-use]')
  ok(await until(async () => (await bake()).use, 10000), 'Use baked in game: on')
  // ── 3. the garden: his keeper wears the baked pieces near, the far ones at distance ──
  const garden = async () => {
    await p.goto(`${url}/shimmer/open/ather?hour=13&home=1&tune=1`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as unknown as W).__ather?.state, { timeout: 240000 }); await sleep(3000)
    if ((await p.evaluate(() => (window as unknown as W).__ather!.zone())) !== 'plot') await p.evaluate(() => (window as unknown as W).__ather!.travel({ kind: 'plot' }))
    await until(() => p.evaluate(() => (window as unknown as W).__ather!.zone() === 'plot'), 60000)
    await dismissStartCard(p, 30000).catch(() => false)
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(e => e.textContent?.trim() === 'Not now') as HTMLElement | undefined; b?.click() })
    await sleep(3000); await p.keyboard.press('KeyV'); await sleep(2500)
  }
  await garden()
  ok(await p.evaluate(() => (window as unknown as W).__ather!.zone()) === 'plot', 'owner: in the garden (his plot)')
  ok(await until(async () => { const l = await lod(); return !!l && l.baked.join() === 'torso,scarf,belt' }, 30000), `garden: his keeper wears the baked torso + scarf + belt (${JSON.stringify(await lod())})`)
  const ln = (await lod())!
  ok(ln.lod === 'near' && ln.nearVisible && !ln.farVisible && PCS.every(pc => ln.tris![pc] === s1.pieces[pc].near), `garden near (camera ${ln.dist.toFixed(1)} m): scene tris ${PCS.map(pc => `${pc} ${ln.tris?.[pc]}`).join(' / ')} = the bake`)
  await shot('b-garden-baked-near')
  await p.evaluate(() => { (window as unknown as W).__sculptLodM = 1 })   // the switch distance brought inside the camera's
  ok(await until(async () => (await lod())?.lod === 'far', 10000), 'garden: past the switch distance the FAR body shows')
  const lf = (await lod())!
  ok(lf.farVisible && !lf.nearVisible && PCS.every(pc => lf.tris![pc] === s1.pieces[pc].far && lf.tris![pc] <= 500), `garden far: scene tris ${PCS.map(pc => `${pc} ${lf.tris?.[pc]}`).join(' / ')}, drawn ${lf.drawn} vs near ${ln.drawn}`)
  await shot('c-garden-far')
  await p.evaluate(() => { delete (window as unknown as W).__sculptLodM })
  ok(await until(async () => (await lod())?.lod === 'near', 10000), 'garden: back inside FAR_M (30 m) the near body shows again')
  // ── 4. toggle off -> dense again ──
  ok(await setUse(false) === 200, 'Use baked in game: off (POST)')
  await garden()
  ok(await until(async () => { const l = await lod(); return !!l && !!l.tris && l.tris.torso === DENSE.torso }, 30000), `toggle off: dense again (${JSON.stringify((await lod())?.tris)}, baked ${JSON.stringify((await lod())?.baked)})`)
  ok(!(await lod())!.hasFar, 'toggle off: no far body')
  await shot('d-garden-dense-before')
  ok(await setUse(true) === 200, 'Use baked in game: back on (left on for Alex)')
} finally {
  try {
    const d1 = await p.evaluate(async () => JSON.stringify((await (await fetch('/shimmer/save-sculpt', { cache: 'no-store' })).json()).sculpts))
    ok(d1 === dense0, "Alex's dense sculpts unchanged (API)")
  } catch (e) { console.log(`RESTORE CHECK FAILED ${e}`); fails++ }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
