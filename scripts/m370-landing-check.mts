// BETA M370 (sprites, 2026-12-02): the landing page. Ather stays the hero; the next section down is MAGI (the phone card
// game) with a TRY NOW into the public work-in-progress /magi. Box browser, PUBLIC (no owner key), landing + /magi only.
//   Legs: phone (390x844, iPhone UA, touch, coarse pointer) and desktop (1280x800).
//   1. hero first: [data-testid=hero] is the first section, at the top.
//   2. the section right after the hero is [data-testid=magi-section]; it holds 'Magi', a WIP tag, and TRY NOW -> /magi.
//   3. after ONE scroll (one viewport) TRY NOW is inside the viewport.
//   4. phone: the hero shows the desktop note ([data-testid=play-desktop-note]) and NOT the Play link into /shimmer (M305);
//      desktop: the Play link shows and the note does not.
//   5. no horizontal scroll; every <img> in the Magi section loaded (naturalWidth > 0).
//   6. the Places grid no longer links to /magi (no duplicate of the new section).
//   7. tapping TRY NOW lands on /magi, and /magi answers 200. 0 page errors throughout.
//   npx tsx scripts/m370-landing-check.mts [--url https://ather.games] [--out docs/looks/m370-2026-12-02] [--tag after]
import puppeteer, { type Page, type Browser } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
const CANON_LINES = readFileSync('/root/athernyx/CANON/game/shimmer-lines-batch-2026-12-02f.md', 'utf8')
const SIGNED_LINE = 'A tavern game of spirit cards. Plays right on your phone.'
const SIGNED_NOTE = 'The world needs a desktop'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const out = flag('--out', 'docs/looks/m370-2026-12-02'); mkdirSync(out, { recursive: true })
const tag = flag('--tag', 'after')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'

async function open(br: Browser, phone: boolean): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(`${phone ? 'phone' : 'desk'} ${String(e).slice(0, 300)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (phone) {
    await p.setUserAgent(IPHONE)
    await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    const cdp = await p.createCDPSession()
    await cdp.send('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' })
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'any-pointer', value: 'coarse' }, { name: 'hover', value: 'none' }, { name: 'any-hover', value: 'none' }] })
  } else {
    await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  }
  return p
}

const visible = (p: Page, sel: string) => p.evaluate((s) => {
  const el = document.querySelector(s) as HTMLElement | null
  if (!el) return false
  const r = el.getBoundingClientRect(); const cs = getComputedStyle(el)
  return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'
}, sel)

async function leg(br: Browser, phone: boolean) {
  const name = phone ? 'phone 390' : 'desktop 1280'
  const p = await open(br, phone)
  const r = await p.goto(`${url}/`, { waitUntil: 'networkidle2', timeout: 45000 }).catch(e => { console.log('goto', String(e).slice(0, 80)); return null })
  ok(r?.status() === 200, `${name}: / answers ${r?.status()}`)
  await sleep(1500)
  await p.screenshot({ path: `${out}/${tag}-${phone ? 'phone' : 'desktop'}-0-hero.png` })

  const order = await p.evaluate(() => {
    const secs = [...document.querySelectorAll('section')] as HTMLElement[]
    return { ids: secs.map(s => s.dataset.testid || s.id || '?'), heroTop: secs[0]?.getBoundingClientRect().top ?? -1 }
  })
  ok(order.ids[0] === 'hero' && order.heroTop <= 1, `${name}: hero is the first section, at the top (${order.ids.join(' > ')})`)
  ok(order.ids[1] === 'magi-section', `${name}: the section after the hero is Magi`)

  const magi = await p.evaluate(() => {
    const s = document.querySelector('[data-testid="magi-section"]') as HTMLElement | null
    const a = document.querySelector('[data-testid="magi-try"]') as HTMLAnchorElement | null
    return {
      title: s?.querySelector('h2')?.textContent?.trim() ?? '',
      wip: !!s?.querySelector('[data-testid="magi-wip"]'),
      href: a ? new URL(a.href).pathname : '',
      n: document.querySelectorAll('[data-testid="magi-try"]').length,
      label: a?.textContent?.trim() ?? '',
    }
  })
  ok(magi.title === 'Magi', `${name}: Magi section headline = '${magi.title}'`)
  // signed copy (Alex 12-02, athernyx lines-batch 12-02f MAIN), word for word against the canon file
  const copy = await p.evaluate(() => ({
    text: (document.querySelector('[data-testid="magi-section"]') as HTMLElement | null)?.textContent ?? '',
    note: document.querySelector('[data-testid="play-desktop-note"]')?.textContent?.trim() ?? '',
  }))
  for (const s of [SIGNED_LINE, 'The card game', 'Work in progress', 'Try now']) ok(CANON_LINES.includes('`' + s + '`') && copy.text.includes(s), `${name}: Magi section shows signed '${s}'`)
  // the play-desktop-note wrapper holds the Try Magi button + the note pill
  for (const s of ['Try Magi', SIGNED_NOTE]) ok(CANON_LINES.includes('`' + s + '`') && copy.note.includes(s), `${name}: hero phone block shows signed '${s}' ('${copy.note}')`)
  ok(!copy.note.includes('Play on desktop'), `${name}: old 'Play on desktop' gone`)
  ok(magi.wip, `${name}: work-in-progress tag present`)
  ok(magi.n === 1 && magi.href === '/magi' && /try now/i.test(magi.label), `${name}: one TRY NOW (${magi.n}) -> ${magi.href} ('${magi.label}')`)

  const note = await visible(p, '[data-testid="play-desktop-note"]')
  const play = await visible(p, '[data-testid="hero-play"]')
  if (phone) {
    ok(note && !play, `phone: hero shows the desktop note (${note}) and hides Play into /shimmer (${play})`)
  } else {
    ok(play && !note, `desktop: hero shows Play (${play}) and no desktop note (${note})`)
  }

  await p.evaluate(() => window.scrollBy(0, window.innerHeight)); await sleep(1200)
  const inView = await p.evaluate(() => {
    const a = document.querySelector('[data-testid="magi-try"]') as HTMLElement | null
    if (!a) return null
    const r = a.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight }
  })
  ok(!!inView && inView.bottom > inView.top && inView.top >= 0 && inView.bottom <= inView.vh, `${name}: TRY NOW in view after one scroll (${JSON.stringify(inView)})`)
  await p.screenshot({ path: `${out}/${tag}-${phone ? 'phone' : 'desktop'}-1-magi.png` })

  // let lazy images finish, then read them
  await p.evaluate(() => document.querySelector('[data-testid="magi-section"]')?.scrollIntoView()); await sleep(1500)
  const imgs = await p.evaluate(() => [...document.querySelectorAll('[data-testid="magi-section"] img')].map(i => ({ src: (i as HTMLImageElement).currentSrc.slice(-60), w: (i as HTMLImageElement).naturalWidth })))
  ok(imgs.length >= 3 && imgs.every(i => i.w > 0), `${name}: ${imgs.length} Magi images loaded${imgs.filter(i => !i.w).map(i => ' MISSING ' + i.src).join('')}`)

  const hs = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth }))
  ok(hs.sw <= hs.w, `${name}: no horizontal scroll (${hs.sw} <= ${hs.w})`)

  const placesMagi = await p.evaluate(() => [...document.querySelectorAll('#places a')].filter(a => new URL((a as HTMLAnchorElement).href).pathname === '/magi').length)
  ok(placesMagi === 0, `${name}: Places grid has no /magi duplicate (${placesMagi})`)

  // tap TRY NOW
  const resp = p.waitForNavigation({ waitUntil: 'networkidle2', timeout: 45000 }).catch(() => null)
  await p.evaluate(() => (document.querySelector('[data-testid="magi-try"]') as HTMLElement | null)?.click())
  await resp; await sleep(2000)
  const landed = new URL(p.url()).pathname
  ok(landed === '/magi', `${name}: TRY NOW lands on ${landed}`)
  ok(!(await p.evaluate(() => !!document.querySelector('[data-testid="desktop-only-card"]'))), `${name}: /magi is not the desktop-only card`)
  await p.screenshot({ path: `${out}/${tag}-${phone ? 'phone' : 'desktop'}-2-magi-page.png` })
  await p.close()
}

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
try {
  const st = await fetch(`${url}/magi`).then(r => r.status).catch(() => 0)
  ok(st === 200, `/magi answers ${st}`)
  await leg(br, true)
  await leg(br, false)
} finally { await br.close() }
ok(errs.length === 0, `0 page errors (${errs.length})${errs.length ? '\n  ' + errs.join('\n  ') : ''}`)
console.log(fails ? `FAILED ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
