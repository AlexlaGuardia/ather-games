// ── RENDER-AUDIT NIGHT CHORE (play, 12-04): the first-person gun still draws after the fp-gun flash-material change ───────────
// fp-gun's Twins muzzle flashes moved from a new MeshBasicMaterial per model rebuild (the pair rebuilds on every ADS aim step) to
// one per side owned by the component. A NON-OWNER test keeper (fresh context, never Alex's save; POSTs stubbed) owns the
// charred-rifle + the Twins, goes to the Wilds, draws the rifle (the fp rig shows, its sight mark is set), aims (ADS reaches 1),
// swaps to the Twins, aims in and out 3 times (the pair's model rebuilds per aim step), and the two-gun rig still answers with
// both flashes. Shots: rifle hip, rifle ADS, Twins hip, Twins ADS. PASS = all that, 0 page errors. Desktop 1280x800.
//   npx tsx scripts/render-audit-fp-gun-check.mts [--url https://ather.games] [--out docs/looks/render-audit-2026-12-04/fp]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/render-audit-2026-12-04/fp')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(250) } return false }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const LO = { v: 1, guns: ['charred-rifle', 'twins'], primary: 'charred-rifle', secondary: 'twins', kael: true, vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const fp = (p: Page, k: string) => p.evaluate((key: string) => { const f = (window as any).__fpGun; return f?.[key] ? f[key]() : null }, k)
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200))); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('rafp')) return; sessionStorage.setItem('rafp', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut)); localStorage.setItem('open.loadout.v1', JSON.stringify(s.lo))
  }, { tut: TUT, lo: LO })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat && !!(window as any).__fpGun, { timeout: 240000 }); await sleep(4000)
  await dismissStartCard(p).catch(async () => { await p.mouse.click(640, 300) }); await sleep(1500)
  for (let i = 0; i < 4 && !(await p.evaluate(() => !!document.pointerLockElement)); i++) { await p.mouse.click(640, 300); await sleep(1200) }
  const gunId = () => p.evaluate(() => (window as any).__ather.combat()?.gun?.id ?? null)
  const pressR = async () => { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR'); await sleep(1500) }
  for (let i = 0; i < 3 && (await gunId()) !== 'charred-rifle'; i++) await pressR()
  ok(await poll(async () => (await gunId()) === 'charred-rifle', 10000), `the rifle in hand (${await gunId()})`)
  ok(await poll(async () => !!(await fp(p, 'shown')) && String(await fp(p, 'key')).startsWith('charred-rifle'), 15000), `the fp rig draws the rifle (key ${await fp(p, 'key')})`)
  const model = await fp(p, 'model') as { draws: number; tris: number } | null
  ok(!!model && model.draws > 0 && model.tris > 0, `the rifle model has meshes (${JSON.stringify(model)})`)
  ok(!!(await fp(p, 'mark')), `the sight's etched mark is set (${await fp(p, 'mark')})`)
  await p.screenshot({ path: `${out}/1-rifle-hip.png` })
  await p.mouse.down({ button: 'right' })
  ok(await poll(async () => ((await fp(p, 'ads')) as number) > 0.95, 20000), `ADS reaches the sights (${await fp(p, 'ads')})`)
  await sleep(300); await p.screenshot({ path: `${out}/2-rifle-ads.png` })
  await p.mouse.up({ button: 'right' }); await sleep(1500)
  await pressR()
  ok(await poll(async () => (await gunId()) === 'twins', 10000), `the Twins in hand (${await gunId()})`)
  ok(await poll(async () => String(await fp(p, 'key')).startsWith('twins') && !!(await fp(p, 'twins')), 15000), `the two-gun rig draws (key ${await fp(p, 'key')})`)
  await p.screenshot({ path: `${out}/3-twins-hip.png` })
  const keys = new Set<string>()
  for (let c = 0; c < 3; c++) {
    await p.mouse.down({ button: 'right' })
    await poll(async () => { keys.add(String(await fp(p, 'key'))); return ((await fp(p, 'ads')) as number) > 0.95 }, 20000)
    if (c === 2) { await sleep(300); await p.screenshot({ path: `${out}/4-twins-ads.png` }) }
    await p.mouse.up({ button: 'right' })
    await poll(async () => { keys.add(String(await fp(p, 'key'))); return ((await fp(p, 'ads')) as number) === 0 }, 20000)
  }
  ok(keys.size >= 3, `the pair rebuilt across aim steps (${keys.size} keys seen)`)
  const tw = await fp(p, 'twins') as { flash: { left: number; right: number } } | null
  ok(!!tw && typeof tw.flash.left === 'number' && typeof tw.flash.right === 'number', `both flashes answer after the rebuilds (${JSON.stringify(tw?.flash)})`)
  ok(!!(await fp(p, 'shown')), 'the rig still shows')
} catch (e) { ok(false, String(e).slice(0, 300)) }
ok(errs.length === 0, `page errors: ${errs.slice(0, 4).join(' | ') || 0}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'ALL PASS')
process.exit(fails ? 1 : 0)
