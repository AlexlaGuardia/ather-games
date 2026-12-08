// ── M503 s1 MAGI MAIN-SCREEN DIRECTIONS: shots + check (2026-12-08, magi lane) ─────────────────────────────────────
// Phone viewports (390x844 and 360x800, iPhone UA, tutorial offer skipped, signed out, nothing saved, no clicks).
//   --mode before : shoot today's default /magi into <out>/before-<w>.png (the reference).
//   --mode after  : shoot the default url again and compare it to before-<w>.png (default must be unchanged), then shoot
//                   ?home=a|b|c and assert each renders its direction root ([data-magi-home=<v>]) with a Play button, no
//                   page errors, no horizontal overflow.
//   npx tsx scripts/m503-magi-home-check.mts --mode before|after [--url https://ather.games] [--out docs/looks/m503-s1-2026-12-08]
import puppeteer, { type Page } from 'puppeteer-core'
import sharp from 'sharp'
import { existsSync, mkdirSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m503-s1-2026-12-08'), mode = flag('--mode', 'after')
mkdirSync(out, { recursive: true })
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const SIZES = [{ w: 390, h: 844 }, { w: 360, h: 800 }]
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }

async function open(w: number, h: number, q: string): Promise<{ p: Page; errors: string[] }> {
  const p = await br.newPage()
  const errors: string[] = []
  p.on('pageerror', e => errors.push(String((e as Error).message ?? e).slice(0, 160)))
  p.on('console', m => { if (m.type() === 'error') console.log(`INFO console.error ${w} ${q || 'default'}: ${m.text().slice(0, 140)}`) })
  await skipMagiTutorial(p)
  await p.setUserAgent(UA)
  await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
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
  }
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
