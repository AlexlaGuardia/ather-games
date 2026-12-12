// BETA M570 (Alex 12-12): the Magi hub's TAB BAR. "each one needs its own icon/button and the store keeps opening a pop up
// instead of switching tabs". Signed out (no account writes), default /magi (hub b), per size:
//   1. ★ the tab bar holds 5 tabs (shop cards play taverns social), each with its OWN icon (an svg per tab, all distinct markup)
//   2. ★ tapping each tab switches the view: data-home-tab-on = that tab, its page (data-home-tabpage / the Play button) shows,
//      the tapped tab is the active one (aria-current=page, exactly one), the tab bar stays
//   3. ★ the Store opens AS A TAB: its shelf renders inside data-home-tabpage="shop", and there is NO pop-up in the DOM
//      (no data-home-sheet, no role=dialog, no fixed full-screen overlay)
//   4. 0 page errors. Shots: tab bar close-up + each tab (the 390 ones are the look).
//   npx tsx scripts/m570-magi-tabs-check.mts [--url https://ather.games] [--out docs/looks/m570-2026-12-12] [--sizes 390x844,1280x800]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m570-2026-12-12')
const SIZES = flag('--sizes', '390x844,1280x800').split(',').map(x => { const [w, h] = x.split('x').map(Number); return { w, h } })
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 20000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const TABS = ['shop', 'cards', 'play', 'taverns', 'social']

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  for (const { w, h } of SIZES) {
    const phone = w < 800
    const ctx = await br.createBrowserContext()
    const p: Page = await ctx.newPage()
    const errs: string[] = []
    p.on('pageerror', e => errs.push(String((e as Error).message ?? e).slice(0, 160)))
    await skipMagiTutorial(p)
    if (phone) await p.setUserAgent(UA)
    await p.setViewport({ width: w, height: h, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 })
    const tap = async (sel: string) => { const el = await p.waitForSelector(sel, { visible: true, timeout: 15000 }); if (phone) await el!.tap(); else await el!.click() }
    await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
    ok(await poll(async () => !!(await p.$('[data-home-tabs] [data-home-tab="play"]'))), `${w} hub loaded with its tab bar`)
    // hydrated = React has attached its props to the tab buttons (a tap before that is lost, on a slow dev server)
    ok(await poll(async () => p.evaluate(() => { const b = document.querySelector('[data-home-tab="shop"]'); return !!b && Object.keys(b).some(k => k.startsWith('__reactProps')) }), 60000), `${w} hub hydrated`)

    // 1. five tabs, each its own icon
    const icons = await p.evaluate(() => [...document.querySelectorAll('[data-home-tabs] [data-home-tab]')].map(b => {
      const svg = b.querySelector('svg')
      return { k: (b as HTMLElement).dataset.homeTab!, icon: svg ? svg.innerHTML.replace(/\s+/g, ' ') : '', w: svg?.getBoundingClientRect().width ?? 0, label: (b as HTMLElement).innerText.trim() }
    }))
    ok(JSON.stringify(icons.map(i => i.k)) === JSON.stringify(TABS), `${w} 5 tabs in order (${icons.map(i => i.k).join(' ')})`)
    ok(icons.every(i => i.icon.length > 40 && i.w >= 24), `${w} ★ every tab has an icon (svg >= 24 px: ${icons.map(i => `${i.k} ${Math.round(i.w)}`).join(', ')})`)
    ok(new Set(icons.map(i => i.icon)).size === icons.length, `${w} ★ every icon is distinct (${new Set(icons.map(i => i.icon)).size} / ${icons.length})`)
    ok(icons.every(i => i.label.length > 0), `${w} every tab keeps its label (${icons.map(i => i.label).join(' / ')})`)
    const bar = await p.$('[data-home-tabs]')
    await bar!.screenshot({ path: `${out}/tabbar-${w}.png` })

    // 2 + 3. tap each tab
    for (const k of [...TABS.filter(t => t !== 'play'), 'play']) {
      await tap(`[data-home-tab="${k}"]`)
      const shown = await poll(async () => p.evaluate((k) => {
        const on = document.querySelector('[data-home-tab-on]')?.getAttribute('data-home-tab-on')
        const page = k === 'play' ? !!document.querySelector('[data-home-play]') : !!document.querySelector(`[data-home-tabpage="${k}"]`)
        return on === k && page
      }, k), 15000)
      if (k === 'shop') await poll(async () => (await p.$$('[data-home-tabpage="shop"] [data-store-single]')).length > 0, 30000)
      await sleep(400)   // UI settle (images) before the shot
      const st = await p.evaluate((k) => {
        const act = [...document.querySelectorAll('[data-home-tab][aria-current="page"]')].map(e => (e as HTMLElement).dataset.homeTab)
        const fixedOverlay = [...document.querySelectorAll('body *')].filter(e => {
          const cs = getComputedStyle(e), r = e.getBoundingClientRect()
          return cs.position === 'fixed' && !((parseInt(cs.zIndex) || 0) < 0) && r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9 && !e.matches('[data-home-scroller]') && cs.display !== 'none' && cs.visibility !== 'hidden'
        }).map(e => e.tagName + '.' + (e.getAttribute('class') ?? '').slice(0, 40))
        const tb = document.querySelector('[data-home-tabs]')?.getBoundingClientRect()
        return {
          act, sheet: document.querySelectorAll('[data-home-sheet]').length, dialog: document.querySelectorAll('[role="dialog"],[aria-modal="true"],dialog[open]').length, fixedOverlay,
          tabbar: !!tb && tb.bottom <= innerHeight + 1 && tb.height > 40, playGone: k === 'play' || !document.querySelector('[data-home-play]'),
          storeIn: document.querySelectorAll('[data-home-tabpage="shop"] [data-store-single]').length,
        }
      }, k)
      ok(shown, `${w} ★ tap ${k} switches the view (data-home-tab-on=${k}, its page shows)`)
      ok(st.act.length === 1 && st.act[0] === k, `${w} ${k} is the one active tab (${st.act.join(',')})`)
      ok(st.sheet === 0 && st.dialog === 0 && st.fixedOverlay.length === 0, `${w} ★ ${k}: no pop-up (sheets ${st.sheet}, dialogs ${st.dialog}, overlays ${st.fixedOverlay.join(' ') || 0})`)
      ok(st.tabbar && st.playGone, `${w} ${k}: the tab bar stays, the Play screen is gone unless on Play`)
      if (k === 'shop') ok(st.storeIn > 0, `${w} ★ the Store shelf renders INSIDE the Store tab (${st.storeIn} singles)`)
      await p.screenshot({ path: `${out}/tab-${k}-${w}.png` })
    }
    ok(errs.length === 0, `${w} 0 page errors ${errs.join(' | ')}`)
    await ctx.close()
  }
} finally { await br.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
