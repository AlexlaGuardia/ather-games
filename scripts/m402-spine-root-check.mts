// BETA M402 (12-04): THE SPINE FROM THE FRONT DOOR. ather.games/?spine=1 used to lose the flag at the root (Play links to
// /shimmer/open/ather bare), so a fresh newborn landed at Greg's garden instead of act 1. Desktop 1280x800, fresh contexts.
//   (A) root ?spine=1 -> 'Play free' -> the game URL carries spine=1 -> born -> the continent, spine act 1 (marker Veyra).
//   (B) OWNER only (needs OWNER_KEY; skipped without): root ?spine=1&spinejump=6 -> Play -> spine act 6.
//   (C) root, no flag -> Play -> /shimmer/open/ather with no spine param, the spine off (unchanged).
//   [OWNER_KEY=...] npx tsx scripts/m402-spine-root-check.mts [--url https://ather.games] [--skip a|b|c,...]
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), skip = flag('--skip', ''), KEY = process.env.OWNER_KEY
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
const br: Browser = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })

async function fresh(): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window)   // nothing saved to the server
    window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i)
    navigator.sendBeacon = () => true })
  return p
}
/** root + query -> the hero's Play, the normal entry. Returns the first game URL navigated to. */
async function playFromRoot(p: Page, q: string): Promise<string> {
  await p.goto(`${url}/${q}`, { waitUntil: 'load', timeout: 120000 })
  await p.waitForSelector('[data-testid="hero-play"]', { visible: true, timeout: 60000 }); await sleep(1500)   // hydrated
  await Promise.all([p.waitForNavigation({ timeout: 120000 }).catch(() => null), p.click('[data-testid="hero-play"]')])
  return p.url()
}
async function born(p: Page) {
  await dismissStartCard(p).catch(() => false)
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
}
const S = (p: Page) => p.evaluate(() => (window as any).__spine?.state?.() ?? null) as Promise<any>
const T = (p: Page) => p.evaluate(() => (window as any).__spine?.target?.() ?? null)
try {
  if (!skip.includes('a')) {   // (A)
    const p = await fresh(), at = await playFromRoot(p, '?spine=1')
    ok(/\/shimmer\/open\/ather\?(.*&)?spine=1/.test(at), `A: Play from root ?spine=1 carries the flag (${at})`)
    await born(p)
    ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 180000), `A: the newborn is sent to the continent (${p.url()})`)
    await p.waitForFunction(() => !!(window as any).__spine, { timeout: 240000 }).catch(() => {})
    ok(await poll(async () => (await S(p))?.act === 1, 60000), `A: spine act 1, marker ${await T(p)} (${JSON.stringify(await S(p))?.slice(0, 100)})`)
    await p.close()
  }
  if (!skip.includes('b')) {   // (B)
    if (!KEY) console.log('SKIP B: no OWNER_KEY')
    else {
      const p = await fresh()
      await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await sleep(1500)
      const at = await playFromRoot(p, '?spine=1&spinejump=6')
      ok(/spine=1/.test(at) && /spinejump=6/.test(at), `B: Play from root ?spine=1&spinejump=6 carries both (${at})`)
      await born(p)
      ok(await poll(async () => !p.url().includes('spinejump') && (await S(p))?.act === 6, 180000), `B: spine act 6 (${JSON.stringify(await S(p))?.slice(0, 100)} · ${p.url()})`)
      await p.close()
    }
  }
  if (!skip.includes('c')) {   // (C)
    const p = await fresh(), at = await playFromRoot(p, '')
    ok(/\/shimmer\/open\/ather$/.test(at.split('?')[0]) && !/spine/.test(at), `C: no flag: Play goes to the game bare, as before (${at})`)
    await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 }).catch(() => {})
    ok(!(await p.evaluate(() => !!(window as any).__spine?.flag?.())), 'C: no flag: the spine is off')
    await p.close()
  }
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} finally { await br.close() }
console.log(`\n${fails ? 'FAIL' : 'PASS'} m402-spine-root: ${fails} fail`)
process.exit(fails ? 1 : 0)
