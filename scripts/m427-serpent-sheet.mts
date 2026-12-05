// M427 s2: render the Voranyx serpent skeleton sheet (scripts/m427-serpent-sheet.html) to a PNG for Alex.
// Usage: npx tsx scripts/m427-serpent-sheet.mts [out.png]  (box browser, via coord browser run)
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dirname, resolve } from 'path'
const out = process.argv[2] ?? 'docs/looks/m427-s2-2026-12-05/sheet.png'
mkdirSync(dirname(out), { recursive: true })
const br = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  const p = await br.newPage()
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e)))
  await p.setViewport({ width: 1980, height: 1370, deviceScaleFactor: 1 })
  await p.goto('file://' + resolve('scripts/m427-serpent-sheet.html'), { waitUntil: 'load' })
  await p.waitForFunction('window.__done === true', { timeout: 20000 })
  await p.screenshot({ path: out, fullPage: true })
  console.log(errs.length ? `FAIL page errors ${errs.join(' | ')}` : `PASS sheet -> ${out}`)
  process.exitCode = errs.length ? 1 : 0
} finally { await br.close() }
