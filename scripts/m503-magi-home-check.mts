// ── M503 s1 MAGI MAIN-SCREEN DIRECTIONS: shots + check (2026-12-08, magi lane) ─────────────────────────────────────
// Phone viewports (390x844 and 360x800, iPhone UA, tutorial offer skipped, signed out, nothing saved, no clicks).
//   --mode before : shoot today's default /magi into <out>/before-<w>.png (the reference).
//   --mode after  : shoot the default url again and compare it to before-<w>.png (default must be unchanged), then shoot
//                   ?home=a|b|c and assert each renders its direction root ([data-magi-home=<v>]) with a Play button, no
//                   page errors, no horizontal overflow.
//   M503 s2 (after): ?home=b&tavern=<id> for each Magi tavern (and none = the player's own, 0 games = the Fallen Cap): the
//                   hero [data-home-hero=<id>] renders its own art (/magii/heroes/<id>.webp loaded), sits inside the
//                   viewport width, Play is fully on the first screen, the hub scroller does not scroll sideways, no errors.
//   --sizes 390x844,360x800,1280x800 (1280 = desktop, no phone UA).
//   npx tsx scripts/m503-magi-home-check.mts --mode before|after [--url https://ather.games] [--out docs/looks/m503-s1-2026-12-08] [--sizes ...]
import puppeteer, { type Page } from 'puppeteer-core'
import sharp from 'sharp'
import { existsSync, mkdirSync } from 'fs'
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
      const { p, errors } = await open(w, h, '')
      await p.screenshot({ path: `${out}/before-${w}.png` })
      ok(errors.length === 0, `${w} default: no page errors ${errors.join(' | ')}`)
      console.log(`shot ${out}/before-${w}.png`)
      await p.close()
      continue
    }
    // default url unchanged
    {
      const { p, errors } = await open(w, h, '')
      const shot = `${out}/default-after-${w}.png`
      await p.screenshot({ path: shot })
      const hasDir = await p.evaluate(() => !!document.querySelector('[data-magi-home]'))
      ok(!hasDir, `${w} default: no direction root on the default url`)
      ok(errors.length === 0, `${w} default: no page errors ${errors.join(' | ')}`)
      if (existsSync(`${out}/before-${w}.png`)) {
        const d = await diff(`${out}/before-${w}.png`, shot)
        ok(d < 0.002, `${w} default pixel-matches before (${(d * 100).toFixed(3)}% px differ, < 0.2%)`)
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
      ok(r.loaded && r.src.endsWith(`/magii/heroes/${want}.webp`), `${w} hero ${q}: own art loaded (${r.src.replace(/^.*\/magii/, '/magii')} ${r.nat})`)
      ok(r.ih >= 150, `${w} hero ${q}: art drawn big (${Math.round(r.ih)} px tall)`)
      ok(r.hl >= 0 && r.hr <= r.vw + 0.5, `${w} hero ${q}: inside the viewport width (${Math.round(r.hl)}..${Math.round(r.hr)} of ${r.vw})`)
      ok(r.playTop >= 0 && r.playBottom <= r.tabsTop + 0.5, `${w} hero ${q}: Play fully on the first screen above the tabs (${Math.round(r.playTop)}..${Math.round(r.playBottom)}, tabs ${Math.round(r.tabsTop)})`)
      ok(r.sw <= w + 1 && r.scw <= 1, `${w} hero ${q}: no sideways overflow (page ${r.sw}, hub +${r.scw})`)
      ok(errors.length === 0, `${w} hero ${q}: no page errors ${errors.join(' | ')}`)
      await p.screenshot({ path: `${out}/hero-${want}${id ? '' : '-own'}-${w}.png` })
      await p.close()
    }
  }
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
