// ── M368 s1 MAGII ON A PHONE: evidence shot (2026-12-02, Jin assets) ────────────────────────────────────────────
// One phone-size look at https://ather.games/magii as it is today: a 390x844 touch viewport with an iPhone UA.
// Asserts the M305 desktop-only card does NOT catch /magii (the gate is /shimmer-only, src/lib/desktop-only.ts)
// and records horizontal overflow (page wider than the phone). Read-only: no clicks, nothing saved.
//   npx tsx scripts/m368-magii-phone-shot.mts [--url https://ather.games] [--out docs/looks/m368-2026-12-02]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m368-2026-12-02')
mkdirSync(out, { recursive: true })
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }
try {
  const p = await br.newPage()
  await skipMagiTutorial(p)  // M401: past the first-visit lesson offer
  await p.setUserAgent(UA)
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  const res = await p.goto(`${url}/magii`, { waitUntil: 'networkidle2', timeout: 90000 })
  await new Promise(r => setTimeout(r, 3000))
  ok((res?.status() ?? 0) < 400, `status ${res?.status()}`)
  const r = await p.evaluate(() => ({ path: location.pathname, text: document.body.innerText.slice(0, 400), sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }))
  ok(r.path === '/magii' && !/desktop|not compatible/i.test(r.text), `no desktop-only card (path ${r.path})`)
  console.log(`INFO scrollWidth ${r.sw} (viewport 390) · scrollHeight ${r.sh} · overflowX ${r.sw > 392 ? 'YES' : 'no'}`)
  console.log(`INFO text: ${r.text.replace(/\s+/g, ' ').slice(0, 200)}`)
  await p.screenshot({ path: `${out}/a-magii-390.png` })
  console.log(`shot ${out}/a-magii-390.png`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
