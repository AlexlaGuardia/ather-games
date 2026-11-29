// BETA M280 (assets, 2026-11-29): THE STILLWYRM, Alex's dev Legendary (owner-only, in no roster). Phone 390x844.
//  OWNER  A. (desktop 1440, the gallery is desktop-first) the gallery (/shimmer/dev?mode=spirits&manamal=stillwyrm): the Mana'mal dial lists it, its model mounts, every clip plays,
//            the size slot is its own (manamal:stillwyrm); the glb is fetched.
//         B. the keeper page's Character tab: the owner's Mana'mal list shows it (Legendary, [data-dev-legendary=stillwyrm]).
//  NON-OWNER C. the same keeper page + Character tab: no [data-dev-legendary], and nothing named stillwyrm is ever fetched;
//            D. the gallery is not served to them (owner gate) and fetches nothing named stillwyrm.
//  0 page errors throughout.
//   OWNER_KEY=... npx tsx scripts/m280-stillwyrm-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { MANAMAL_CLIPS } from '../src/app/shimmer/open/shared/manamal-models'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
async function page(owner: boolean, desk = false) {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport(desk ? { width: 1440, height: 900 } : { width: 390, height: 844, isMobile: true, hasTouch: true })
  const errs: string[] = [], reqs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('request', r => reqs.push(r.url()))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // a keeper past the first-run steps (m273-fav-green-check's seed), so the start card is the only thing to tap
  await p.evaluateOnNewDocument(() => { if (sessionStorage.getItem('m280')) return; sessionStorage.setItem('m280', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null })) })
  if (owner) { await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await sleep(1500) }
  // never write to the live save: every non-GET is answered locally
  await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true })
  errs.length = 0; reqs.length = 0
  return { p, errs, reqs, wyrm: () => reqs.filter(u => /\/open\/manamals\/stillwyrm/i.test(u)) }   // its glb / icon (the page's own ?manamal=stillwyrm address is not a fetch of it)
}
const probe = (p: Page) => p.evaluate(() => (window as unknown as { __manamalModel?: { mounted: Record<string, number>; clips: Record<string, string> } }).__manamalModel ?? { mounted: {}, clips: {} })
async function charTab(p: Page) {
  await p.goto(`${url}/shimmer/open/ather?hour=14`, { waitUntil: 'load', timeout: 180000 }); await dismissStartCard(p, 90000)
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000, polling: 1000 }).catch(() => {}); await sleep(3000)
  await p.keyboard.press('KeyP'); await sleep(2000)
  await p.evaluate(() => document.querySelector('[data-slot-id="companion"]')?.scrollIntoView({ block: 'start' })); await sleep(2500)
  return p.evaluate(() => ({ slot: !!document.querySelector('[data-slot-id="companion"]'), legend: [...document.querySelectorAll('[data-dev-legendary]')].map(e => (e as HTMLElement).dataset.devLegendary), text: document.querySelector('[data-dev-legendaries]')?.textContent ?? '' }))
}
try {
  // ── A: owner gallery (desktop: the gallery is desktop-first, as m277's check)
  { const { p, errs, wyrm } = await page(true, true)
    await p.goto(`${url}/shimmer/dev?mode=spirits&manamal=stillwyrm`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForSelector('[data-manamal-dial] [data-manamal-row="stillwyrm"]', { timeout: 120000 }).catch(() => {})
    const rows = await p.evaluate(() => [...document.querySelectorAll('[data-manamal-dial] [data-manamal-row]')].map(r => (r as HTMLElement).dataset.manamalRow))
    ok(rows.includes('stillwyrm'), `A. owner: the Mana'mal dial lists the Stillwyrm (${rows.join(' ')})`)
    await p.waitForFunction(() => ((window as any).__manamalModel?.mounted?.['gallery-stillwyrm'] ?? 0) >= 1, { timeout: 120000, polling: 1000 }).catch(() => {})
    ok(((await probe(p)).mounted['gallery-stillwyrm'] ?? 0) >= 1, 'A. its model is mounted on the stage')
    for (const c of MANAMAL_CLIPS) {
      await p.click(`[data-manamal-clip="${c}"]`).catch(() => {}); await sleep(1500)
      ok((await probe(p)).clips['gallery-stillwyrm'] === c, `A. clip ${c} plays`)
    }
    const slot = await p.evaluate(() => (document.querySelector('[data-gallery-size]') as HTMLElement | null)?.dataset.gallerySize ?? '')
    ok(slot === 'manamal:stillwyrm', `A. its own size slot (${slot})`)
    ok(wyrm().some(u => u.endsWith('/open/manamals/stillwyrm-rigged.glb')), 'A. the glb was fetched')
    ok(errs.length === 0, `A. 0 page errors ${errs.join(' | ')}`)
    await p.close() }
  // ── B: owner keeper list
  { const { p, errs } = await page(true); const t = await charTab(p)
    ok(t.slot && t.legend.join() === 'stillwyrm' && /Stillwyrm/.test(t.text), `B. owner: the Character tab's Mana'mal list has it (${JSON.stringify(t)})`)
    ok(errs.length === 0, `B. 0 page errors ${errs.join(' | ')}`); await p.close() }
  // ── C: non-owner keeper list
  { const { p, errs, wyrm } = await page(false); const t = await charTab(p)
    ok(t.slot && t.legend.length === 0, `C. non-owner: Character tab shown, no dev Legendary in it (${JSON.stringify(t)})`)
    ok(wyrm().length === 0, `C. nothing named stillwyrm fetched (${wyrm().join(' ')})`)
    ok(errs.length === 0, `C. 0 page errors ${errs.join(' | ')}`)
  // ── D: non-owner gallery
    await p.goto(`${url}/shimmer/dev?mode=spirits&manamal=stillwyrm`, { waitUntil: 'load', timeout: 120000 }).catch(() => {}); await sleep(6000)
    const dial = await p.evaluate(() => !!document.querySelector('[data-manamal-row="stillwyrm"]'))
    const st = await p.evaluate(() => document.title + ' ' + (document.body?.innerText ?? '').slice(0, 60))
    ok(!dial && wyrm().length === 0, `D. non-owner: no gallery dial row, no stillwyrm glb/icon fetch (${p.url()} :: ${st})`)
    await p.close() }
} finally { await br.close() }
if (fails) { console.log(`${fails} FAIL`); process.exit(1) } else console.log('ALL PASS')
