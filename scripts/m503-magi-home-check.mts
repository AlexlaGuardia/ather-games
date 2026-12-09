// ── M503 s1 MAGI MAIN-SCREEN DIRECTIONS: shots + check (2026-12-08, magi lane) ─────────────────────────────────────
// Phone viewports (390x844 and 360x800, iPhone UA, tutorial offer skipped, signed out, nothing saved, no clicks).
//   --mode before : shoot today's default /magi into <out>/before-<w>.png (the reference).
//   --mode after  : (s6) plain /magi = hub b (root b + pixel-matches ?home=b); ?home=0 = the old lobby, pixel-matching
//                   before-<w>.png (shot by --mode before on the OLD default; s6+ shoot it with --q '?home=0'), then shoot
//                   ?home=a|b|c and assert each renders its direction root ([data-magi-home=<v>]) with a Play button, no
//                   page errors, no horizontal overflow.
//   M503 s2 (after): ?home=b&tavern=<id> for each Magi tavern (and none = the player's own, 0 games = the Fallen Cap): the
//                   hero [data-home-hero=<id>] renders its own art (/magii/heroes/<id>.webp loaded), sits inside the
//                   viewport width, Play is fully on the first screen, the hub scroller does not scroll sideways, no errors.
//   M503 s4 (after): the hero src is heroSrc(id) (a redrawn hero = a new file name, the media cache is immutable) and the
//                   bytes the url serves = the committed public/ file (sha256), so a redraw is proven live, not cached.
//   M503 s3 (after): ?home=b Play tab fixed (no scroll), no quick/today/slot/flank elements, Play + buy-in above the tabs,
//                   header Tokens + Marks + menu (opens, holds How to play), Social tab opens its stub, no errors.
//   --sizes 390x844,360x800,1280x800 (1280 = desktop, no phone UA).
//   npx tsx scripts/m503-magi-home-check.mts --mode before|after [--url https://ather.games] [--out docs/looks/m503-s1-2026-12-08] [--sizes ...]
import puppeteer, { type Page } from 'puppeteer-core'
import sharp from 'sharp'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { createHash } from 'crypto'
import { heroSrc } from '../src/app/magii/lib/home'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m503-s1-2026-12-08'), mode = flag('--mode', 'after')
mkdirSync(out, { recursive: true })
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const SIZES = flag('--sizes', '390x844,360x800').split(',').map(x => { const [w, h] = x.split('x').map(Number); return { w, h } })
const TAVERN_IDS = ['fallen-cap', 'gale-haven', 'michivile']
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }

async function open(w: number, h: number, q: string): Promise<{ p: Page; errors: string[] }> {
  const p = await br.newPage()
  const errors: string[] = []
  p.on('pageerror', e => errors.push(String((e as Error).message ?? e).slice(0, 160)))
  p.on('console', m => { if (m.type() === 'error') console.log(`INFO console.error ${w} ${q || 'default'}: ${m.text().slice(0, 140)}`) })
  await skipMagiTutorial(p)
  const phone = w < 800
  if (phone) await p.setUserAgent(UA)
  await p.setViewport({ width: w, height: h, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1 })
  const res = await p.goto(`${url}/magi${q}`, { waitUntil: 'networkidle2', timeout: 90000 })
  ok((res?.status() ?? 0) < 400, `${w} ${q || 'default'} status ${res?.status()}`)
  // UI settle (fonts, purse boot, glow pulse); not a pass/fail wait
  await new Promise(r => setTimeout(r, 4000))
  // freeze CSS animations so two shots of the same screen compare
  await p.addStyleTag({ content: '*,*::before,*::after{animation-play-state:paused!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important}' })
  await new Promise(r => setTimeout(r, 300))
  return { p, errors }
}

/** fraction of pixels whose max channel delta > 24 */
async function diff(a: string, b: string): Promise<number> {
  const A = await sharp(a).raw().ensureAlpha().toBuffer({ resolveWithObject: true })
  const B = await sharp(b).raw().ensureAlpha().toBuffer({ resolveWithObject: true })
  if (A.info.width !== B.info.width || A.info.height !== B.info.height) return 1
  let n = 0
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]))
    if (d > 24) n++
  }
  return n / (A.info.width * A.info.height)
}

try {
  for (const { w, h } of SIZES) {
    if (mode === 'before') {
      const { p, errors } = await open(w, h, flag('--q', '?home=0'))
      await p.screenshot({ path: `${out}/before-${w}.png` })
      ok(errors.length === 0, `${w} default: no page errors ${errors.join(' | ')}`)
      console.log(`shot ${out}/before-${w}.png`)
      await p.close()
      continue
    }
    // M503 s6 (Alex 12-09): hub b IS the default. Plain /magi renders [data-magi-home="b"] and pixel-matches ?home=b
    // (it used to be: no direction root + pixel-match the s1 'before'); the OLD lobby moved to ?home=0, which must still
    // pixel-match before-<w>.png (the pre-hub reference) and carry no direction root.
    {
      // the hero bob/glow pause wherever the 4 s settle left them (1.4% px at 390 on the first s6 run): rewind every
      // animation to t=0 on BOTH sides so the default-vs-?home=b compare reads the screen, not the bob phase
      const rewind = (pg: Page) => pg.evaluate(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = 0 } })
      const { p, errors } = await open(w, h, '')
      const shot = `${out}/default-${w}.png`
      await rewind(p); await new Promise(r => setTimeout(r, 200))
      await p.screenshot({ path: shot })
      const isB = await p.evaluate(() => !!document.querySelector('[data-magi-home="b"]') && !document.querySelector('[data-magi-home="a"],[data-magi-home="c"]'))
      ok(isB, `${w} default: plain /magi renders hub b`)
      ok(errors.length === 0, `${w} default: no page errors ${errors.join(' | ')}`)
      await p.close()
      const b = await open(w, h, '?home=b')
      const shotB = `${out}/b-ref-${w}.png`
      await rewind(b.p); await new Promise(r => setTimeout(r, 200))
      await b.p.screenshot({ path: shotB })
      await b.p.close()
      const d = await diff(shotB, shot)
      ok(d < 0.002, `${w} default pixel-matches ?home=b (${(d * 100).toFixed(3)}% px differ, < 0.2%)`)
    }
    {
      const { p, errors } = await open(w, h, '?home=0')
      const shot = `${out}/old-home0-${w}.png`
      await p.screenshot({ path: shot })
      const hasDir = await p.evaluate(() => !!document.querySelector('[data-magi-home]'))
      ok(!hasDir, `${w} ?home=0: no direction root (the old lobby)`)
      ok(errors.length === 0, `${w} ?home=0: no page errors ${errors.join(' | ')}`)
      if (existsSync(`${out}/before-${w}.png`)) {
        const d = await diff(`${out}/before-${w}.png`, shot)
        ok(d < 0.002, `${w} ?home=0 pixel-matches the old default before-${w}.png (${(d * 100).toFixed(3)}% px differ, < 0.2%)`)
      } else ok(false, `${w} no before-${w}.png to compare`)
      await p.close()
    }
    for (const v of ['a', 'b', 'c']) {
      const { p, errors } = await open(w, h, `?home=${v}`)
      const r = await p.evaluate((v) => {
        const root = document.querySelector(`[data-magi-home="${v}"]`)
        const play = root?.querySelector('[data-home-play]') as HTMLElement | null
        const pr = play?.getBoundingClientRect()
        return { root: !!root, play: !!play, playVisible: !!pr && pr.width > 0 && pr.top < innerHeight && pr.bottom > 0,
          sw: document.documentElement.scrollWidth, text: (root as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').slice(0, 160) ?? '' }
      }, v)
      ok(r.root, `${w} ?home=${v}: direction root renders`)
      ok(r.play && r.playVisible, `${w} ?home=${v}: Play button visible in the first screen`)
      ok(r.sw <= w + 1, `${w} ?home=${v}: no horizontal overflow (scrollWidth ${r.sw})`)
      ok(errors.length === 0, `${w} ?home=${v}: no page errors ${errors.join(' | ')}`)
      console.log(`INFO ${w} ${v}: ${r.text}`)
      await p.screenshot({ path: `${out}/${v}-${w}.png` })
      await p.close()
    }
    // M503 s2: the tavern hero over Play, per tavern
    for (const id of ['', ...TAVERN_IDS]) {
      const want = id || 'fallen-cap'   // signed out, nothing saved = 0 games = the first tavern
      const { p, errors } = await open(w, h, `?home=b${id ? `&tavern=${id}` : ''}`)
      const r = await p.evaluate(() => {
        const hero = document.querySelector('[data-magi-home="b"] [data-home-hero]') as HTMLElement | null
        const img = hero?.querySelector('img') as HTMLImageElement | null
        const hr = hero?.getBoundingClientRect(), ir = img?.getBoundingClientRect()
        const pr = (document.querySelector('[data-home-play]') as HTMLElement | null)?.getBoundingClientRect()
        const tabs = (document.querySelector('[data-home-tabs]') as HTMLElement | null)?.getBoundingClientRect()
        const sc = document.querySelector('[data-home-scroller]') as HTMLElement | null
        return { id: hero?.dataset.homeHero ?? null, src: img?.currentSrc ?? '', loaded: !!img && img.complete && img.naturalWidth > 0,
          nat: img ? `${img.naturalWidth}x${img.naturalHeight}` : '', hl: hr?.left ?? -1, hr: hr?.right ?? 1e9, ih: ir?.height ?? 0,
          playTop: pr?.top ?? -1, playBottom: pr?.bottom ?? 1e9, tabsTop: tabs?.top ?? innerHeight, vh: innerHeight, vw: innerWidth,
          sw: document.documentElement.scrollWidth, scw: sc ? sc.scrollWidth - sc.clientWidth : 0 }
      })
      const q = id || '(none)'
      ok(r.id === want, `${w} hero ${q}: [data-home-hero] = ${r.id} (want ${want})`)
      ok(r.loaded && r.src.endsWith(heroSrc(want)), `${w} hero ${q}: own art loaded (${r.src.replace(/^.*\/magii/, '/magii')} ${r.nat}, want ${heroSrc(want)})`)
      {
        const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex').slice(0, 12)
        const served = sha(new Uint8Array(await (await fetch(r.src || `${url}${heroSrc(want)}`)).arrayBuffer()))
        const local = existsSync(`public${heroSrc(want)}`) ? sha(readFileSync(`public${heroSrc(want)}`)) : 'missing'
        ok(served === local, `${w} hero ${q}: served art = committed file (sha ${served} vs ${local})`)
      }
      ok(r.ih >= 150, `${w} hero ${q}: art drawn big (${Math.round(r.ih)} px tall)`)
      ok(r.hl >= 0 && r.hr <= r.vw + 0.5, `${w} hero ${q}: inside the viewport width (${Math.round(r.hl)}..${Math.round(r.hr)} of ${r.vw})`)
      ok(r.playTop >= 0 && r.playBottom <= r.tabsTop + 0.5, `${w} hero ${q}: Play fully on the first screen above the tabs (${Math.round(r.playTop)}..${Math.round(r.playBottom)}, tabs ${Math.round(r.tabsTop)})`)
      ok(r.sw <= w + 1 && r.scw <= 1, `${w} hero ${q}: no sideways overflow (page ${r.sw}, hub +${r.scw})`)
      ok(errors.length === 0, `${w} hero ${q}: no page errors ${errors.join(' | ')}`)
      await p.screenshot({ path: `${out}/hero-${want}${id ? '' : '-own'}-${w}.png` })
      await p.close()
    }
    // M503 s3: the hub's Play tab is FIXED (no scroll), Play stands alone with the buy-in under it, the header is
    // Tokens + Marks + menu (menu opens and holds How to play), the How-to-play tab became Social (a stub sheet)
    {
      const { p, errors } = await open(w, h, '?home=b')
      const r = await p.evaluate(() => {
        const root = document.querySelector('[data-magi-home="b"]') as HTMLElement
        const sc = root.querySelector('[data-home-scroller]') as HTMLElement
        // (no named helper in here: tsx wraps it in __name, which the page does not have)
        const [play, stakes, tabs] = ['[data-home-play]', '[data-home-stakes]', '[data-home-tabs]']
          .map(sel => (root.querySelector(sel) as HTMLElement | null)?.getBoundingClientRect() ?? null)
        const top = root.querySelector('[data-home-topbar]') as HTMLElement | null
        const tabKeys = [...root.querySelectorAll('[data-home-tab]')].map(e => (e as HTMLElement).dataset.homeTab)
        return {
          scY: sc.scrollHeight - sc.clientHeight, docY: document.documentElement.scrollHeight - innerHeight, vh: innerHeight,
          gone: ['[data-home-quick]', '[data-home-bubble]', '[data-home-slots]', '[data-home-slot]', '[data-home-deckbtn]', '[data-home-goals]', '[data-home-classic]']
            .filter(sel => root.querySelector(sel)),
          todayText: /Today's cards|Quick match/.test(sc.innerText),
          play: play && { t: play.top, b: play.bottom }, stakes: stakes && { t: stakes.top, b: stakes.bottom }, tabsTop: tabs?.top ?? innerHeight,
          tokens: !!top?.querySelector('[data-home-tokens]'), marks: !!top?.querySelector('[data-home-purse]'), menuBtn: !!top?.querySelector('[data-home-menubtn]'),
          topText: top?.innerText.replace(/\s+/g, ' ') ?? '', tabKeys,
        }
      })
      ok(r.scY <= 1 && r.docY <= 1, `${w} s3 Play tab does not scroll (hub +${r.scY}, page +${r.docY})`)
      ok(r.gone.length === 0 && !r.todayText, `${w} s3 no quick / today / card-row / flank / footer elements (${r.gone.join(',') || 'none'}${r.todayText ? ', text' : ''})`)
      ok(!!r.play && !!r.stakes && r.play.t >= 0 && r.stakes.t >= r.play.b - 0.5 && r.stakes.b <= r.tabsTop + 0.5,
        `${w} s3 Play + buy-in above the fold, buy-in under Play (play ${r.play && Math.round(r.play.t)}..${r.play && Math.round(r.play.b)}, stakes ${r.stakes && Math.round(r.stakes.t)}..${r.stakes && Math.round(r.stakes.b)}, tabs ${Math.round(r.tabsTop)})`)
      ok(r.tokens && r.marks && r.menuBtn && /Tokens/.test(r.topText) && /Marks/.test(r.topText) && !/Games|Packets/.test(r.topText),
        `${w} s3 header = Tokens + Marks + menu, no games/packets ("${r.topText}")`)
      ok(r.tabKeys.includes('social') && !r.tabKeys.includes('learn'), `${w} s3 tabs ${r.tabKeys.join(',')}: Social in, How to play out`)
      await p.screenshot({ path: `${out}/s3-play-${w}.png` })
      await p.click('[data-home-menubtn]')
      await new Promise(r => setTimeout(r, 400))   // UI settle
      const m = await p.evaluate(() => {
        const s = document.querySelector('[data-home-menu]') as HTMLElement | null
        return { open: !!s, learn: !!s?.querySelector('[data-home-menu-item="learn"]'), text: s?.innerText.replace(/\s+/g, ' ') ?? '' }
      })
      ok(m.open && m.learn && /How to play/.test(m.text), `${w} s3 menu opens and holds How to play ("${m.text}")`)
      await p.screenshot({ path: `${out}/s3-menu-${w}.png` })
      await p.click('[data-home-sheet="Menu"] button')   // Close
      await new Promise(r => setTimeout(r, 300))
      await p.click('[data-home-tab="social"]')
      await new Promise(r => setTimeout(r, 400))
      const so = await p.evaluate(() => (document.querySelector('[data-home-social]') as HTMLElement | null)?.innerText.replace(/\s+/g, ' ') ?? null)
      ok(!!so, `${w} s3 Social tab opens its stub ("${so}")`)
      await p.screenshot({ path: `${out}/s3-social-${w}.png` })
      ok(errors.length === 0, `${w} s3 no page errors ${errors.join(' | ')}`)
      await p.close()
    }
  }
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
