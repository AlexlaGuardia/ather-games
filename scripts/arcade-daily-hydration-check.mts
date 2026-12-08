// Arcade daily label is client-only (12-08, React #418 fix). Run: npx tsx scripts/arcade-daily-hydration-check.mts [--url https://ather.games]
// For each cabinet: (1) the prerendered HTML carries NO day number in the daily slot (so the build day can never
// disagree with the browser's day after UTC midnight), (2) after load the slot shows today's number,
// (3) zero page errors at 1280x800.
import puppeteer from 'puppeteer-core'
import { dailyNumber } from '../src/lib/arcade/daily'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
const GAMES = flag('--games', 'seedfall,dewdrop,squall,voranyx').split(',')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  for (const g of GAMES) {
    const html = await (await fetch(`${URL0}/${g}?nocache=${Date.now()}`)).text()
    const slots = [...html.matchAll(/<span data-daily-no="true"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1])
    ok(slots.length > 0 && slots.every((s) => s === ''), `${g}: server HTML daily slot empty (${slots.length} slot(s): ${JSON.stringify(slots.slice(0, 3))})`)
    const p = await browser.newPage()
    await p.setViewport({ width: 1280, height: 800 })
    const errs: string[] = []
    p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
    await p.goto(`${URL0}/${g}`, { waitUntil: 'networkidle2', timeout: 90000 })
    await new Promise((r) => setTimeout(r, 2500)) // UI settle only; no assert depends on game time
    const shown = await p.$$eval('[data-daily-no]', (els) => els.map((e) => e.textContent))
    ok(shown.length > 0 && shown.every((s) => s === String(dailyNumber())), `${g}: client shows daily #${dailyNumber()} (${JSON.stringify(shown.slice(0, 3))})`)
    ok(errs.length === 0, `${g}: no page errors (${errs.length}: ${errs[0] ?? 'none'})`)
    await p.close()
  }
} finally { await browser.close() }
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS')
process.exit(fails ? 1 : 0)
