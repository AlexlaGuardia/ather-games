// BETA M421: Veyra's look sheet. Shoots the folk bench (/shimmer/dev/folk?veyra=<id>&yaw=<rad>) for the current Veyra and
// the candidates in open/shared/veyra-looks.ts, front + 3/4, each beside a keeper at true scale, and saves the cells to
// docs/looks/m421-veyra-2026-12-04/ (compose: scripts/m421-veyra-compose.py). Owner-gated bench: visits /owner first.
//   npx tsx scripts/m421-veyra-sheet.mts [--url http://localhost:3204]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
const i = process.argv.indexOf('--url'), url = i > 0 ? process.argv[i + 1] : 'http://localhost:3204'
const OUT = 'docs/looks/m421-veyra-2026-12-04'
mkdirSync(OUT, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const ownerKey = process.env.OWNER_KEY ?? (() => { try { return /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() } catch { return undefined } })()
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let fails = 0
try {
  const p = await br.newPage(); await p.setViewport({ width: 720, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  if (ownerKey) await p.goto(`${url}/owner?key=${encodeURIComponent(ownerKey)}`, { waitUntil: 'load', timeout: 60000 })
  for (const id of ['current', 'a', 'b', 'c']) for (const [view, yaw] of [['front', 0], ['34', 0.75]] as const) {
    await p.goto(`${url}/shimmer/dev/folk?veyra=${id}&yaw=${yaw}`, { waitUntil: 'load', timeout: 180000 })
    const t = Date.now(); let up = false
    while (Date.now() - t < 120000) { up = await p.evaluate(() => !!(window as any).__folkBench && (window as any).__folkBench.calls() > 0).catch(() => false); if (up) break; await sleep(500) }
    await sleep(2500)
    await p.screenshot({ path: `${OUT}/${id}-${view}.png` })
    console.log(`  ${up ? 'ok  ' : 'FAIL'} ${id}-${view}`); if (!up) fails++
  }
  console.log(`  page errors: ${errs.length} ${errs.join(' | ')}`); if (errs.length) fails++
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
