// BETA M399 s2: GATES (Alex 12-03). On prod, owner (infections are owner-only: the ONE switch, use-infection.tsx), fresh profile, the v2
// Wilds (default), every non-GET fetch stubbed. The infection record is seeded: s1-2 SAVED (cleared), s1-6 LOST, s1-9 never infected.
//  a  Greg's portal: the fold map's old "Gregory's waymark" stop is gone; its stop is Brightstead's gate and it sets the keeper down
//     outside Brightstead's gate (settlement-gates.ts gateArrival)
//  b  an uncleared settlement's gate (s1-9, and the lost s1-6) is SHUT: no stop for it on the map, and travel to it is refused
//  c  a cleared one (s1-2) is an open stop and travels; then s1-9 is cleared in the record (saved) and after a reload ITS gate is open
//     and travels too.   d  0 page errors.  Shots of the graybox gates for alex-look.
//   npx tsx scripts/m399-gates-check.mts [--url https://ather.games] [--out dir]      (OWNER_KEY from env or .env; run on the EliteDesk)
import puppeteer, { type Page } from 'puppeteer-core'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { STARTING_SQUARES } from '../src/app/shimmer/open/ather/plot'
import { LAYOUT } from '../src/app/shimmer/open/ather/garden-snapshot'
import { allGates, gateArrival } from '../src/app/shimmer/open/ather/settlement-gates'
import type { Network } from '../src/app/shimmer/open/ather/network'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m399-gates'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /^OWNER_KEY=(.+)$/m.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const net = JSON.parse(readFileSync('public/open/ather2/network-s1.json', 'utf8')) as Network
const SEED = { v: 1, season: 1, next: null, active: null, saved: ['s1-2'], lost: ['s1-6'], told: 1, assigned: 1 }
const want = (id: string, saved: string[]) => gateArrival(allGates(net, { saved }).find(g => g.id === id)!)!
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${url}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  ok(await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner)), '0. the OWNER')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m399g')) return; sessionStorage.setItem('m399g', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('ather.garden.v1', JSON.stringify({ owned: s.owned, grey: 50, pages: 10, layout: s.layout }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait'] }))
    localStorage.setItem('ather.infection.v1', JSON.stringify(s.save))
  }, { owned: [...STARTING_SQUARES], layout: LAYOUT, save: SEED })
  const G = (f: string, ...a: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), f, a) as Promise<any>
  const at = async () => { const s = await G('state'); return { zone: await G('zone'), x: s?.x ?? s?.px, z: s?.z ?? s?.pz } }
  const arrived = (w: { x: number; z: number }) => poll(async () => { const h = await at(); return h.zone === 'wilds' && Math.hypot(h.x - w.x, h.z - w.z) < 8 }, 90000)
  const openMap = async () => { await G('open', 'gate'); await p.waitForSelector('[data-panel="fold-map"]', { timeout: 20000 }); await sleep(800) }
  const closeMap = async () => { await p.keyboard.press('Escape'); await sleep(600) }
  const stopBtn = (id: string) => p.$(`[data-panel="fold-map"] button[data-gate-stop="${id}"]`)
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.gates && ((window as any).__ather.gates()?.length ?? 0) > 0, { timeout: 240000 }); await sleep(4000)
  }
  await load()
  // ── 0 · the gates the page sees ──
  const g0 = await G('gates') as { id: string; open: boolean }[], open0 = g0.filter(g => g.open).map(g => g.id).join()
  ok(g0.length === 12 && open0 === 'brightstead,s1-2', `0. 12 gates; open = Brightstead + the cleared s1-2 (got ${g0.length}: ${open0})`)
  // ── a · Greg's portal -> Brightstead's gate ──
  await openMap()
  const texts = await p.$$eval('[data-panel="fold-map"] button', bs => bs.map(b => (b as HTMLElement).innerText.split('\n')[0].trim()))
  ok(!texts.includes("Gregory's waymark"), `a. the old "Gregory's waymark" stop is gone (${texts.join(' | ')})`)
  const bBtn = await stopBtn('brightstead')
  ok(!!bBtn && (await bBtn.evaluate(b => (b as HTMLElement).innerText.split('\n')[0].trim())) === 'Brightstead gate', 'a. its stop is Brightstead gate')
  await bBtn?.click()
  const wb = want('brightstead', SEED.saved)
  ok(await arrived(wb), `a. Greg's portal set the keeper down outside Brightstead's gate (${JSON.stringify(await at())} want ${wb.x.toFixed(1)},${wb.z.toFixed(1)})`)
  await sleep(4000); await p.screenshot({ path: `${out}/a-brightstead-gate.png` })
  // ── b · an uncleared settlement's gate is shut ──
  await openMap()
  ok(!(await stopBtn('s1-9')) && !(await stopBtn('s1-6')), 'b. no travel stop for s1-9 (never cleared) or s1-6 (lost)')
  const shutRows = await p.$$eval('[data-panel="fold-map"] [data-gate-open="0"]', es => es.map(e => (e as HTMLElement).dataset.gateStop ?? (e as HTMLElement).dataset.gatePin))
  ok(shutRows.every(id => id !== 's1-2' && id !== 'brightstead'), `b. shut rows/pins are uncleared ones only (${shutRows.join()})`)
  await closeMap()
  const here = await at()
  await G('travel', { kind: 'gate', id: 's1-9' }); await sleep(6000)
  const after = await at(), w9 = want('s1-9', ['s1-9'])
  ok(Math.hypot(after.x - here.x, after.z - here.z) < 20 && Math.hypot(after.x - w9.x, after.z - w9.z) > 200, `b. travel to s1-9's shut gate refused (stayed at ${after.x?.toFixed(0)},${after.z?.toFixed(0)})`)
  await G('travel', { kind: 'gate', id: 's1-6' }); await sleep(4000)
  const after6 = await at(); ok(Math.hypot(after6.x - here.x, after6.z - here.z) < 20, 'b. travel to the lost s1-6 gate refused')
  // ── c · a cleared settlement's gate is an open travel point ──
  await openMap()
  const c2 = await stopBtn('s1-2')
  ok(!!c2 && (await c2.evaluate(b => (b as HTMLElement).dataset.gateOpen)) === '1', 'c. the cleared s1-2 gate is a stop on the map')
  await c2?.click()
  const w2 = want('s1-2', SEED.saved)
  ok(await arrived(w2), `c. travelled to s1-2's gate (${JSON.stringify(await at())} want ${w2.x.toFixed(1)},${w2.z.toFixed(1)})`)
  await sleep(4000); await p.screenshot({ path: `${out}/c-open-gate-s1-2.png` })
  // clear s1-9 in the record (its champion down = saved), reload: its gate opens
  await p.evaluate(() => { const k = 'ather.infection.v1', s = JSON.parse(localStorage.getItem(k)!); s.saved = [...s.saved, 's1-9']; localStorage.setItem(k, JSON.stringify(s)) })
  await load()
  // the reload RESUMES the keeper at the s1-2 gate (last-spot.ts); that arrival closes any panel (arrive -> setPanel(null)), so the
  // map is opened only once the keeper is set back down, not raced against the resume (12-05: the map shut under the probe)
  ok(await arrived(w2), `c. the reload resumed the keeper at s1-2's gate (${JSON.stringify(await at())})`); await sleep(3000)
  const g1 =await G('gates') as { id: string; open: boolean }[]
  ok(!!g1.find(g => g.id === 's1-9')?.open, `c. once s1-9 is cleared its gate is open (${g1.filter(g => g.open).map(g => g.id).join()})`)
  await openMap()
  const c9 = await stopBtn('s1-9')
  const diag = c9 ? '' : ` (${JSON.stringify(await p.evaluate(() => ({ map: !!document.querySelector('[data-panel="fold-map"]'), stops: [...document.querySelectorAll('[data-panel="fold-map"] [data-gate-stop],[data-panel="fold-map"] [data-gate-pin]')].map(e => `${e.tagName}:${(e as HTMLElement).dataset.gateStop ?? (e as HTMLElement).dataset.gatePin}:${(e as HTMLElement).dataset.gateOpen}`), zone: (window as any).__ather?.zone?.() })))})`
  ok(!!c9, `c. s1-9 gate now a stop on the map${diag}`)
  await c9?.click()
  ok(await arrived(w9), `c. travelled to s1-9's gate (${JSON.stringify(await at())} want ${w9.x.toFixed(1)},${w9.z.toFixed(1)})`)
  await sleep(4000); await p.screenshot({ path: `${out}/c-opened-gate-s1-9.png` })
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
ok(errs.length === 0, `d. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
