// M491 (magi, 2026-12-09): shoot the store layout mocks (/magi/store-mock?v=a|b|c) at 390x844 (top + scrolled to the
// packets) and 1280x800 (top + packets). Dev preview only: BASE=http://localhost:3204 npx tsx scripts/m491-store-mock-shots.mts
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const BASE = process.env.BASE ?? 'http://localhost:3204'
const OUT = process.env.OUT ?? 'docs/looks/m491-store-mocks-2026-12-09'
mkdirSync(OUT, { recursive: true })
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
let bad = 0
try {
  for (const [w, h, mob] of [[390, 844, true], [1280, 800, false]] as const) {
    for (const v of ['a', 'b', 'c']) {
      const p = await br.newPage()
      await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: mob, hasTouch: mob })
      const errs: string[] = []
      p.on('pageerror', e => errs.push(String(e)))
      await p.goto(`${BASE}/magi/store-mock?v=${v}`, { waitUntil: 'networkidle0', timeout: 180000 })
      await p.waitForSelector(`[data-store-mock="${v}"]`, { timeout: 60000 })
      await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' }); await p.evaluate(() => document.fonts.ready)
      await new Promise(r => setTimeout(r, 1200))
      const info = await p.evaluate(() => ({
        imgs: [...document.images].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src),
        cards: document.querySelectorAll('[data-finish]').length, rows: document.querySelectorAll('[data-packet-row]').length,
        gleam: document.querySelectorAll('[data-finish="gleam"]').length,
      }))
      await p.screenshot({ path: `${OUT}/${v}-${w}-top.jpg`, quality: 88 })
      await p.evaluate(() => { const s = document.querySelector('[data-scroller]')!; const k = document.getElementById('packets')!
        s.scrollTop = k.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - 50 })
      await new Promise(r => setTimeout(r, 500))
      await p.screenshot({ path: `${OUT}/${v}-${w}-packets.jpg`, quality: 88 })
      const ok = info.imgs.length === 0 && info.cards >= 6 && info.rows === 4 && info.gleam >= 1 && errs.length === 0
      if (!ok) bad++
      console.log(`${ok ? 'PASS' : 'FAIL'} ${v} @${w}: cards ${info.cards} gleam ${info.gleam} rows ${info.rows} brokenImgs ${info.imgs.length} errs ${errs.length} ${errs.join(' | ').slice(0, 200)}`)
      await p.close()
    }
  }
} finally { await br.close() }
process.exit(bad ? 1 : 0)
