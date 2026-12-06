// BETA M303 s1 (assets, 2026-11-29): THE GAME'S MOGLINS DRAW THE SAVED DIALS (open/shared/moglin-dials.json, bundled at the build).
// A fresh keeper (keyless, 390x844): born in the Glade -> every drawn Moglin's head joint (MoglinModel names it moglin-head) is at the
// saved head dial; through the gate to the Wilds -> the first settlement's Moglins too. Reads the live scene through three's devtools
// hook. WILDS: run on the EliteDesk (tools/edesk-check.sh), never the box browser.
//   npx tsx scripts/m303-moglin-game-check.mts [--url https://ather.games] [--out docs/looks/m303-2026-11-29]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { cleanMoglinDials } from '../src/app/shimmer/open/shared/moglin-dials'
import { SETTLEMENT } from '../src/app/shimmer/open/ather/first-settlement'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m303-2026-11-29'); mkdirSync(out, { recursive: true })
const want = cleanMoglinDials(JSON.parse(readFileSync('src/app/shimmer/open/shared/moglin-dials.json', 'utf8')))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(700) } return false }
const HOOK = `
window.__name = (f) => f;
window.__THREE_DEVTOOLS__ = new EventTarget();
window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => {
  const o = e.detail;
  if (o && o.isWebGLRenderer && !o.__wp) { o.__wp = 1; const r = o.render.bind(o); o.render = (s, c) => { if (!o.getRenderTarget()) window.__wsc = s; return r(s, c); }; }
});`
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.evaluateOnNewDocument(HOOK)
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  const heads = () => p.evaluate(() => { const s = (window as any).__wsc, o: { sx: number; ear: number; look: string }[] = []; if (!s) return o
    s.traverse((x: any) => { if (x.name === 'moglin-head') { let r = x; while (r && !r.userData?.moglinLook && r.parent) r = r.parent; const ear = x.getObjectByName('moglin-earL'); o.push({ sx: x.scale.x, ear: ear ? ear.scale.x : -1, look: r?.userData?.moglinLook ?? 'plain' }) } }); return o })
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
  ok(await poll(async () => (await A('zone')) === 'glade', 90000), `born in the Glade (zone ${await A('zone')})`)
  await dismissStartCard(p).catch(() => false)
  ok(await poll(async () => (await heads()).length >= 3, 60000), 'the Glade\'s Moglins are drawn')
  const g = await heads()
  ok(g.length > 0 && g.every(h => Math.abs(h.sx - want.head) < 1e-6 && Math.abs(h.ear - want.ear) < 1e-6), `Glade: ${g.length} Moglins, heads at ${[...new Set(g.map(h => h.sx.toFixed(3)))]} (saved ${want.head}): ${g.map(h => h.look).join(',')}`)
  await p.screenshot({ path: `${out}/f-game-glade-390.png` })
  // through the gate (a newborn's gate goes straight to the Wilds) to the first settlement
  const gate = { x: -212, z: 212 }, sx = gate.x + 2.4, sz = gate.z - 0.4
  await A('gladeAt', sx, sz, Math.atan2(-(gate.x - sx), -(gate.z - sz)))
  await poll(() => p.evaluate(() => /E · the gate/.test(document.body.innerText)), 15000)
  await p.keyboard.press('KeyE')
  ok(await poll(async () => (await A('zone')) === 'wilds', 120000), `through the gate: the Wilds (zone ${await A('zone')})`)
  await p.evaluate((x: number, z: number) => { const g = (window as any).__ather; g.tp(x, z, 0); g.look?.(0, -0.2) }, SETTLEMENT.x, SETTLEMENT.z + 6); await sleep(4000)
  ok(await poll(async () => (await heads()).filter(h => h.look === 'plain').length >= 2, 90000), 'the settlement\'s Moglins are drawn')
  const w = (await heads()).filter(h => h.look === 'plain')
  ok(w.length > 0 && w.every(h => Math.abs(h.sx - want.head) < 1e-6), `settlement: ${w.length} plain Moglins, heads at ${[...new Set(w.map(h => h.sx.toFixed(3)))]} (saved ${want.head})`)
  await p.screenshot({ path: `${out}/g-game-settlement-390.png` })
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
