// BETA M298 s1: the sounds page shows the audio inventory counts per area (needed / proposed / yay / nay), filterable by status + area.
// READ-ONLY (no votes). Owner cookie; run on THIS box:  OWNER_KEY=... npx tsx scripts/m298-sounds-inventory-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'fs'
const i0 = process.argv.indexOf('--url'), URL0 = i0 > 0 ? process.argv[i0 + 1] : 'https://ather.games'
const KEY = process.env.OWNER_KEY; if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
let fails = 0; const ok = (c: boolean, m: string) => { console.log(`  ${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const rows = JSON.parse(readFileSync('src/app/shimmer/open/shared/sounds.json', 'utf-8')) as { area: string; status: string }[]
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e)))
  await p.goto(`${URL0}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
  await p.goto(`${URL0}/shimmer/dev/sounds`, { waitUntil: 'networkidle2', timeout: 30_000 }); await sleep(1000)
  const table = await p.evaluate(() => [...document.querySelectorAll('[data-area-row]')].map(r => ({ area: r.getAttribute('data-area-row')!, ...Object.fromEntries([...r.querySelectorAll('[data-c]')].map(c => [c.getAttribute('data-c')!, Number(c.textContent)])) })))
  const want: Record<string, Record<string, number>> = {}
  for (const r of rows) { const a = (want[r.area] ??= { needed: 0, proposed: 0, yay: 0, nay: 0, total: 0 }); a[r.status]++; a.total++ }
  const bad = Object.entries(want).filter(([a, w]) => { const t = table.find(x => x.area === a) as unknown as Record<string, number> | undefined; return !t || Object.keys(w).some(k => t[k] !== w[k]) })
  ok(table.length === Object.keys(want).length + 1 && bad.length === 0, `every area row matches sounds.json (${table.length - 1} areas, bad: ${bad.map(b => b[0])})`)
  const tot = table[table.length - 1] as unknown as Record<string, number>
  ok(tot.needed >= 300 && tot.total === rows.length, `TOTAL: needed ${tot.needed} · proposed ${tot.proposed} · yay ${tot.yay} · nay ${tot.nay} · all ${tot.total}`)
  for (const t of table) console.log('   ', JSON.stringify(t))
  // filter by status: needed
  await p.click('[data-filter-status="needed"]'); await sleep(300)
  const nOpen = await p.evaluate(() => ({ open: (document.querySelector('[data-section="needed"]') as HTMLDetailsElement).open, cards: document.querySelectorAll('[data-section="needed"] [data-sound]').length, pending: document.querySelectorAll('[data-section="pending"] [data-sound]').length, nay: document.querySelectorAll('[data-section="nay"] [data-sound]').length }))
  ok(nOpen.open && nOpen.cards > 0 && nOpen.pending === 0 && nOpen.nay === 0, `status filter needed: needed opens (${nOpen.cards} cards shown), pending/nay hidden`)
  // filter by area
  await p.select('[data-filter-area]', 'guns'); await sleep(300)
  const g = await p.evaluate(() => document.querySelector('[data-section="needed"] [data-count]')?.textContent)
  ok(Number(g) === want['guns'].needed, `area filter guns: ${g} needed`)
  await p.click('[data-filter-status="all"]'); await p.select('[data-filter-area]', ''); await sleep(300)
  ok(errs.length === 0, `0 page errors (${errs.length}${errs[0] ? ': ' + errs[0].slice(0, 120) : ''})`)
  await p.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/m298-sounds-inventory.png` })   // 11-30 sweep: was a box-only scratchpad path (ENOENT on the EliteDesk)
} finally { await browser.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
