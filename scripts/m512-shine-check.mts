// BETA M512 s1 (magi, 2026-12-09): the ?shine=a|b finish mock. Signed out, no writes.
//   1. ★ the real FinishCard (store mock + the /magi home b fan): NO param = the old finish (.magi-finish, no .mshine);
//      ?shine=a -> data-shine=a with the sweep masked to the frame band (ms-ring); ?shine=b -> data-shine=b, whole card
//   2. ★ the sheet /magi/shine-mock: both panels, 3 rows each; every shiny card on its OWN glint timer (no two equal);
//      the sweep runs CSS keyframes (ms-glint) on the card's period; the sparkle only on gleam; shimmer's tint = its element
//   3. shots: the sheet at 390 + 1280; a sweep frame strip (one card, 14 frames over one period); a moment strip per flare
//      (draw / pick / play / win) taken with the glint paused so only the flare moves
//   0 page errors.
//   npx tsx scripts/m512-shine-check.mts [--url https://ather.games] [--out docs/looks/m512-s1-2026-12-09]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m512-s1-2026-12-09')
mkdirSync(`${out}/frames`, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m) }
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const errs: string[] = []
async function open(path: string, w: number, h: number, sel: string): Promise<Page> {
  const p = await br.newPage()
  await p.setViewport({ width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, isMobile: w < 600, hasTouch: w < 600 })
  p.on('pageerror', e => errs.push(`${path}: ${e}`))
  await p.goto(`${url}${path}`, { waitUntil: 'networkidle2', timeout: 120000 })
  await p.waitForSelector(sel, { timeout: 60000 })
  await p.evaluate(() => document.fonts.ready); await sleep(800)
  return p
}
const finishes = (p: Page) => p.evaluate(() => ({
  old: document.querySelectorAll('.magi-finish').length, shine: document.querySelectorAll('.mshine').length,
  a: document.querySelectorAll('.mshine[data-shine="a"]').length, b: document.querySelectorAll('.mshine[data-shine="b"]').length,
  aRing: document.querySelectorAll('.mshine[data-shine="a"] > .ms-sweep.ms-ring').length,
  bRing: document.querySelectorAll('.mshine[data-shine="b"] > .ms-sweep.ms-ring').length,
  bSweep: document.querySelectorAll('.mshine[data-shine="b"] > .ms-sweep').length,
}))

try {
  // 1. the param on the real FinishCard
  for (const [path, sel] of [['/magi/store-mock', '[data-store-mock]'], ['/magi?home=b', 'body']] as const) {
    const sep = path.includes('?') ? '&' : '?'
    const p0 = await open(path, 390, 844, sel); if (path.startsWith('/magi?')) await sleep(3000)
    const d0 = await finishes(p0); await p0.close()
    console.log(`  ${path} default ${JSON.stringify(d0)}`)
    if (path === '/magi?home=b' && d0.old === 0) { console.log(`  ${path}: no finish card on this screen signed out (fan not shown), skipped`); continue }
    ok(d0.old > 0 && d0.shine === 0, `${path}: default = the old finish (${d0.old} .magi-finish, 0 .mshine)`)
    const pa = await open(`${path}${sep}shine=a`, 390, 844, sel); await sleep(path.startsWith('/magi?') ? 3000 : 0)
    const da = await finishes(pa); await pa.close()
    ok(da.old === 0 && da.a === d0.old && da.b === 0, `${path}?shine=a: every finish card is variant a (${da.a}/${d0.old})`)
    const pb = await open(`${path}${sep}shine=b`, 390, 844, sel); await sleep(path.startsWith('/magi?') ? 3000 : 0)
    const db = await finishes(pb); await pb.close()
    ok(db.old === 0 && db.b === d0.old && db.a === 0, `${path}?shine=b: every finish card is variant b (${db.b}/${d0.old})`)
    if (da.aRing + db.bSweep > 0) ok(da.aRing > 0 && db.bRing === 0 && db.bSweep > 0, `${path}: a sweeps the frame band only, b the whole card`)
  }

  // 2 + 3. the sheet
  for (const [w, h] of [[390, 844], [1280, 800]] as const) {
    const p = await open('/magi/shine-mock', w, h, '[data-m512-sheet]')
    const info = await p.evaluate(() => {
      const shiny = [...document.querySelectorAll<HTMLElement>('.mshine:not(.mshine-plain)')]
      const timers = shiny.map(e => `${e.style.getPropertyValue('--per')}|${e.style.getPropertyValue('--del')}`)
      const sw = shiny[0]?.querySelector('.ms-sweep')
      const anim = sw ? getComputedStyle(sw, '::before').animationName : ''
      const sh = document.querySelector<HTMLElement>('.mshine-shimmer')
      return {
        panels: [...document.querySelectorAll('[data-m512-panel]')].map(e => e.getAttribute('data-m512-panel')).join(','),
        rows: document.querySelectorAll('[data-m512-row]').length, shiny: shiny.length, uniq: new Set(timers).size, anim,
        sparkG: document.querySelectorAll('.mshine-gleam > .ms-spark').length, sparkS: document.querySelectorAll('.mshine-shimmer > .ms-spark').length,
        gleams: document.querySelectorAll('.mshine-gleam').length,
        el: sh?.style.getPropertyValue('--el') ?? '', plainLayers: document.querySelectorAll('.mshine-plain > .ms-layer').length,
      }
    })
    console.log(`  sheet ${w}: ${JSON.stringify(info)}`)
    ok(info.panels === 'a,b' && info.rows === 6, `sheet ${w}: panels a,b with plain/shimmer/gleam rows (${info.rows})`)
    ok(info.shiny === 12 && info.uniq === 12, `sheet ${w}: 12 shiny cards, 12 distinct glint timers`)
    ok(info.anim === 'ms-glint', `sheet ${w}: the sweep is a CSS keyframe (${info.anim})`)
    ok(info.sparkG === info.gleams && info.sparkS === 0, `sheet ${w}: sparkle on every gleam, none on shimmer`)
    ok(/^#[0-9a-f]{6}$/i.test(info.el.trim()), `sheet ${w}: shimmer tint = its element colour (${info.el})`)
    ok(info.plainLayers === 0, `sheet ${w}: plain carries no shine layer`)
    await p.screenshot({ path: `${out}/sheet-${w}.jpg`, quality: 90, fullPage: true })

    if (w === 1280) {
      // sweep strip: pin every card to ONE timer so the strip shows a full sweep across a row
      await p.evaluate(() => document.querySelectorAll<HTMLElement>('.mshine').forEach(e => { e.style.setProperty('--per', '3s'); e.style.setProperty('--del', '0s') }))
      // restart the CSS animations on the new timer
      await p.evaluate(() => document.getAnimations().forEach(a => { try { a.cancel(); a.play() } catch { /* */ } }))
      const strip = async (name: string, n: number, gap: number) => {
        for (let i = 0; i < n; i++) {
          await p.screenshot({ path: `${out}/frames/${name}-${String(i).padStart(2, '0')}.png`, clip: await p.evaluate(() => {
            const r = document.querySelector('[data-m512-panel="a"]')!.getBoundingClientRect(), r2 = document.querySelector('[data-m512-panel="b"]')!.getBoundingClientRect()
            return { x: r.left, y: r.top, width: r2.right - r.left, height: r.height }
          }) })
          await sleep(gap)
        }
      }
      await strip('sweep', 14, 200)
      // moments: freeze the glint so only the flare moves
      await p.evaluate(() => document.getAnimations().forEach(a => { if (String((a as CSSAnimation).animationName).match(/ms-(glint|spark|plate)/)) a.pause() }))
      for (const k of ['draw', 'pick', 'play', 'win'] as const) {
        await p.evaluate((kk) => (window as unknown as { __m512: (k: string) => void }).__m512(kk), k)
        const live = await p.evaluate(() => document.querySelectorAll('.ms-flare[data-flare]').length)
        ok(live === 12, `moment ${k}: a flare layer on all 12 shiny cards (${live})`)
        await strip(`flare-${k}`, k === 'win' ? 8 : 5, k === 'win' ? 200 : 140)
        await sleep(1900)
      }
    }
    await p.close()
  }
} finally {
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
}
console.log(fails.length ? `M512 SHINE: ${fails.length} FAIL` : 'M512 SHINE: ALL PASS')
process.exit(fails.length ? 1 : 0)
