// ── HOST BUBBLES s2: THE ZONE BOOK, LIVE AND INERT (BETA M348 s2, world / Jin, 12-01) ─────────────────────────────────────────
// PROD ONLY, EliteDesk (it renders the Wilds). Two throwaway browsers in one throwaway party (A started it, B next); nothing of Alex's.
// PASS = 0 flag OFF on B: B has no book and A (on) hears no zone claim from B; 1 both on, A and B 400 m apart: each owns its own
//   zone and the two books agree; 2 B walks into A's zone: A keeps it (first in wins), B's old zone empties, in both books, and A's
//   zone never changed hands; 3 A's tab closes: B takes A's zone within a few seconds; 4 no page errors.
// SETUP (stated): positions by wmGoto + tp, keepers' health set high (Hollows may come). Fight behaviour is NOT read here (s2 has no
//   effect on it; m156-champ-check --alone is the control for that).
//   npx tsx scripts/m348-zones-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'HZ' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const rid = (p: string) => p + Math.random().toString(36).slice(2, 8), IDA = rid('p_aa'), IDB = rid('p_bb')
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return (Date.now() - t) / 1000 + 0.01; await sleep(300) } return 0 }
const ev = (p: Page, obj: string, f: string) => p.evaluate((o: string, k: string) => (window as any)[o]?.[k]?.(), obj, f) as Promise<any>
async function open(tag: string, id: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.4 })   // M305 desktop layout; DPR 0.4: two swiftshader pages stay cheap
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string, id: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m348z')) return; sessionStorage.setItem('m348z', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [] }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true }))
  }, CODE, id)
  return p
}
const load = async (p: Page, bubbles: boolean) => {
  await p.goto(`${url}/shimmer/open/ather?hour=13${bubbles ? '&bubbles=1' : ''}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes && !!(window as any).__mp && !!(window as any).__lobby, { timeout: 240000, polling: 1000 })
  await sleep(2500)
  // two pages, both must keep their frame loop going (a page the browser takes for hidden throttles rAF to ~0: PATTERNS 'automation-layer-stops-the-subject')
  const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {})
}
const raf = (p: Page) => p.evaluate(() => new Promise<string>(res => { let n = 0; const f = () => { n++; requestAnimationFrame(f) }; requestAnimationFrame(f); setTimeout(() => res(`${document.visibilityState} focus ${document.hasFocus()} raf ${n}/3s`), 3000) }))
const wilds = async (p: Page) => { for (let i = 0; i < 30 && (await ev(p, '__ather', 'zone')) !== 'wilds'; i++) {
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) } }
const tough = (p: Page) => p.evaluate(() => { const c = (window as any).__ather.combat?.(); if (c) { c.keeper.maxHp = 1e6; c.keeper.hp = 1e6 } })
const near = async (p: Page, x: number, z: number) => { await p.evaluate((x: number, z: number) => (window as any).__ather.wmGoto(x, z), x, z)
  await poll(() => p.evaluate((x: number, z: number) => { const s = (window as any).__ather.state?.(); return s && Math.hypot(s.px - x, s.pz - z) < 60 }, x, z), 30000); await sleep(1500)
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), x, z); await tough(p) }
const met = async (a: Page, b: Page, ia: string, ib: string) => poll(async () => (await ev(a, '__mp', 'peers'))?.some((q: any) => q.id === ib) && (await ev(b, '__mp', 'peers'))?.some((q: any) => q.id === ia), 90000)
const owners = (p: Page) => ev(p, '__zones', 'owners') as Promise<Record<string, string> | undefined>
const mine = (p: Page) => ev(p, '__zones', 'mine') as Promise<string[] | undefined>
const show = async (p: Page) => JSON.stringify({ owners: await owners(p), mine: await mine(p), heard: await ev(p, '__zones', 'heard'), why: await ev(p, '__zones', 'why'), me: await p.evaluate(() => { const s = (window as any).__ather?.state?.(); return s ? [Math.round(s.px), Math.round(s.pz)] : null }) })
// zone centres (200 m cells, tile 0 spans -500..500, so cell g spans g*200-500..+200): A in 1,3 (-200, 200); B in 3,3 (200, 200), 400 m off
const same = (x?: Record<string, string>, y?: Record<string, string>) => !!x && !!y && JSON.stringify(Object.entries(x).sort()) === JSON.stringify(Object.entries(y).sort())
const ZA = '1,3', ZB = '3,3', PA = { x: -200, z: 200 }, PB = { x: 200, z: 200 }
try {
  const a = await open('A', IDA), b = await open('B', IDB)
  await load(a, true); await wilds(a); await near(a, PA.x, PA.z)
  await load(b, false); await wilds(b); await near(b, PB.x, PB.z)
  ok(await met(a, b, IDA, IDB), '0. A and B together in the Wilds')
  ok((await ev(a, '__zones', 'self')) === IDA, `0. A's book is on, its id is its socket id (${await ev(a, '__zones', 'self')})`)
  await sleep(10000)
  ok(!(await b.evaluate(() => !!(window as any).__zones)), '0. flag OFF on B: B keeps no book (no __zones)')
  const fromB0 = (await ev(a, '__zones', 'heardFrom'))?.[IDB] ?? 0
  ok(fromB0 === 0, `0. flag OFF on B: A heard ${fromB0} zone claims from B in 10 s (want 0)`)
  ok((await ev(a, '__zones', 'sent')) > 0, `0. control: A (on) did send its claims (${await ev(a, '__zones', 'sent')})`)

  // 1: B on too
  await load(b, true); await wilds(b); await near(b, PB.x, PB.z)
  ok(await met(a, b, IDA, IDB), '1. B back, with the flag')
  console.log(`   frames: A ${await raf(a)} | B ${await raf(b)}`)
  const agree = async () => { const oa = await owners(a), ob = await owners(b); return oa?.[ZA] === IDA && oa?.[ZB] === IDB && ob?.[ZA] === IDA && ob?.[ZB] === IDB && same(oa, ob) && (await mine(a))?.join() === ZA && (await mine(b))?.join() === ZB }
  ok(await poll(agree, 30000), `1. A owns ${ZA}, B owns ${ZB}, both books agree (A ${await show(a)} / B ${await show(b)})`)
  ok((await ev(b, '__zones', 'heardFrom'))?.[IDA] > 0 && (await ev(a, '__zones', 'heardFrom'))?.[IDB] > 0, '1. each heard the other\'s claims on the relay')
  const logA0 = ((await ev(a, '__zones', 'log')) as any[]).filter(h => h.zone === ZA).length

  // 2: B walks into A's zone
  await near(b, PA.x + 20, PA.z + 10)
  const into = async () => { const oa = await owners(a), ob = await owners(b); return oa?.[ZA] === IDA && ob?.[ZA] === IDA && !(ZB in (oa ?? {})) && !(ZB in (ob ?? {})) && (await mine(b))?.length === 0 }
  ok(await poll(into, 30000), `2. B in A's zone: A keeps ${ZA}, ${ZB} empties, both books (A ${await show(a)} / B ${await show(b)})`)
  await sleep(5000)
  ok(await into(), '2. and it holds 5 s on (no flapping)')
  const logA = ((await ev(a, '__zones', 'log')) as any[]).filter(h => h.zone === ZA)
  ok(logA.length === logA0, `2. ${ZA} never changed hands in A's book (${JSON.stringify(logA)})`)
  ok(((await ev(b, '__zones', 'log')) as any[]).some(h => h.zone === ZB && h.from === IDB && h.to === null), `2. B's book logs ${ZB} emptying`)

  // 3: A's tab closes
  await a.close()
  const s3 = await poll(async () => (await owners(b))?.[ZA] === IDB && (await mine(b))?.join() === ZA, 30000)
  ok(s3 > 0 && s3 < 15, `3. A gone: B takes ${ZA} in ${s3.toFixed(1)} s (want < 15) (B ${await show(b)})`)
  ok(((await ev(b, '__zones', 'log')) as any[]).some(h => h.zone === ZA && h.from === IDA && h.to === IDB && h.why === 'gone'), '3. B\'s book logs the handover as gone')
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `4. no page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS')
process.exit(fails ? 1 : 0)
