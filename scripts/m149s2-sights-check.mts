// M149 s2 (Alex 12-04 "GOOD, WIRE THEM"): the scope ring is gone; the holo on the Backbone, the 3x prism on the Lance, and an old save's
// fitted 2x scope redrawn as the prism (its 2x in the glass). Three FRESH test keepers (new browser contexts, never Alex's save), each
// seeded with a fitted sight, in the Wilds at 1280x800: draw, aim to full ADS, read the rig (__fpGun), shoot hip + ADS + the sight close.
// Asserts per keeper: the key names the gun + optic + sight, full ADS reached, NO scope ring, the gun model stays up, the mark projects
// on centre; a prism draws its lens picture (lens().calls > 0). Zero page errors. WILDS = run it on the EliteDesk (tools/edesk-check.sh).
//   npx tsx scripts/m149s2-sights-check.mts [--url https://ather.games] [--out docs/looks/m149-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m149s2')
mkdirSync(out, { recursive: true })
const W = 1280, H = 800, AIM_PX = 3
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const V = [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }]
const lo = (gun: string, fit: object) => ({ v: 1, guns: [gun, 'repeater'], primary: gun, secondary: 'repeater', kael: true, vessels: V, tactical: 'starter-bracelet', signature: 'starter-glove', fit })
const CASES = [
  { name: 'a-backbone-holo', loadout: lo('backbone', { backbone: { sight: 'holo', owned: ['holo'] } }), key: 'backbone:reddot:sholo', optic: 'reddot', prism: false },
  { name: 'b-lance-prism3x', loadout: lo('lance', { lance: { sight: 'prism', owned: ['prism'] } }), key: 'lance:prism3:sprism', optic: 'prism3', prism: true },
  { name: 'c-oldsave-scope2', loadout: lo('backbone', { backbone: { sight: 'scope2' } }), key: 'backbone:scope2:sscope2', optic: 'scope2', prism: true },
]
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const results: [string, boolean, string][] = []
const check = (n: string, c: boolean, d = '') => { results.push([n, c, d]); console.log(c ? 'ok  ' : 'FAIL', n, d) }
for (const c of CASES) {
  const ctx = await br.createBrowserContext(), p: Page = await ctx.newPage(); await p.setViewport({ width: W, height: H })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((l: string) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.loadout.v1', l) }, JSON.stringify(c.loadout))
  const poll = async (fn: () => Promise<boolean>, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(200) } return false }
  const G = () => p.evaluate(() => { const g = (window as any).__fpGun; return g ? { shown: g.shown(), key: g.key(), ads: +g.ads().toFixed(2), optic: g.optic(), aim: g.aim(), lens: g.lens(), model: g.model() } : null })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p)
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__fpGun, { timeout: 240000 }); await sleep(4000)
  await p.mouse.click(W / 2, H / 2); await sleep(800)
  await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR')
  await poll(async () => (await G())?.key === c.key, 10000); await sleep(800)
  const hip = await G(); await p.screenshot({ path: `${out}/${c.name}-hip.png` })
  await p.mouse.down({ button: 'right' }); const reached = await poll(async () => ((await G())?.ads ?? 0) >= 0.99, 8000); await sleep(1200)
  const a = await G(), ring = !!(await p.$('[data-hud="scope"]'))
  await p.screenshot({ path: `${out}/${c.name}-ads.png` })
  await p.screenshot({ path: `${out}/${c.name}-ads-sight.png`, clip: { x: W / 2 - 160, y: H / 2 - 120, width: 320, height: 240 } })
  await p.mouse.up({ button: 'right' })
  const px = a?.aim ? [+(a.aim[0] * W / 2).toFixed(2), +(a.aim[1] * H / 2).toFixed(2)] : null
  check(`${c.name}: drawn with its sight (${c.key}), the family model`, hip?.key === c.key && hip?.shown === true && a?.model?.family === true, JSON.stringify({ key: hip?.key, model: a?.model }))
  check(`${c.name}: full ADS on the ${c.optic} optic, NO scope ring, the gun stays up`, reached && a?.optic === c.optic && !ring && a?.shown === true, JSON.stringify({ optic: a?.optic, ring, shown: a?.shown }))
  check(`${c.name}: the mark within ${AIM_PX} px of centre`, !!px && Math.abs(px[0]) <= AIM_PX && Math.abs(px[1]) <= AIM_PX, JSON.stringify(px))
  check(`${c.name}: ${c.prism ? 'the zoomed picture drawn in the prism' : 'no lens pass (a 1x)'}`, c.prism ? (a?.lens?.calls ?? 0) > 0 : (a?.lens?.calls ?? 0) === 0, JSON.stringify(a?.lens))
  check(`${c.name}: no page errors`, errs.length === 0, errs.join(' | '))
  await ctx.close()
}
const pass = results.every(x => x[1])
console.log(pass ? `PASS: ${results.length} checks, shots in ${out}` : `FAIL: ${results.filter(x => !x[1]).map(x => x[0]).join(', ')}`)
await br.close(); process.exit(pass ? 0 : 1)
