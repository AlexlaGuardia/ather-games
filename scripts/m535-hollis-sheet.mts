// BETA M535 s5: Hollis's look sheet (his RULED look, CANON/design-briefs/hollis-look.md). Shoots the folk bench
// (/shimmer/dev/folk?hollis=<action>&yaw=<rad>[&zoom=1]): work + look-up, front + 3/4, beside a keeper, and two head close-ups,
// to docs/looks/m535-s5-2026-12-11/. Owner-gated bench: visits /owner first.
//   npx tsx scripts/m535-hollis-sheet.mts [--url http://localhost:3202]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
const i = process.argv.indexOf('--url'), url = i > 0 ? process.argv[i + 1] : 'http://localhost:3202'
const OUT = 'docs/looks/m535-s5-2026-12-11'
mkdirSync(OUT, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const ownerKey = process.env.OWNER_KEY ?? (() => { try { return /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() } catch { return undefined } })()
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let fails = 0
const SHOTS: [string, string][] = [['bench-lookup-front', 'hollis=lookup&yaw=0'], ['bench-lookup-34', 'hollis=lookup&yaw=0.75'], ['bench-work-34', 'hollis=work&yaw=0.75'],
  ['bench-head-front', 'hollis=lookup&yaw=0&zoom=1'], ['bench-head-34', 'hollis=lookup&yaw=0.7&zoom=1'], ['bench-idle-back', 'hollis=idle&yaw=2.6']]
try {
  const p = await br.newPage(); await p.setViewport({ width: 720, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  if (ownerKey) await p.goto(`${url}/owner?key=${encodeURIComponent(ownerKey)}`, { waitUntil: 'load', timeout: 60000 })
  for (const [name, q] of SHOTS) {
    await p.goto(`${url}/shimmer/dev/folk?${q}`, { waitUntil: 'load', timeout: 180000 })
    const t = Date.now(); let up = false
    while (Date.now() - t < 120000) { up = await p.evaluate(() => !!(window as any).__folkBench && (window as any).__folkBench.calls() > 0).catch(() => false); if (up) break; await sleep(500) }
    await sleep(2500)
    await p.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 85 })
    console.log(`  ${up ? 'ok  ' : 'FAIL'} ${name}`); if (!up) fails++
  }
  console.log(`  page errors: ${errs.length} ${errs.join(' | ')}`); if (errs.length) fails++
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
