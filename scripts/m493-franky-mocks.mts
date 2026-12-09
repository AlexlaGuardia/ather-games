// BETA M493 (sprites lane, 2026-12-09): render Franky's Season Crucible panel MOCKS (static docs file, no game, no server)
// at 1280x800 into docs/looks/m493-franky-mocks-2026-12-09/, plus sheet.html -> sheet.jpg. Fails on a blank/unfonted frame.
import puppeteer from 'puppeteer-core'
import { resolve } from 'node:path'
const DIR = resolve('docs/looks/m493-franky-mocks-2026-12-09')
const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files'] })
let bad = 0
try {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
  for (const v of ['a', 'b', 'c']) for (const s of ['idle', 'invited', 'queued']) {
    await p.goto(`file://${DIR}/mock.html?v=${v}&s=${s}`, { waitUntil: 'load' })
    await p.waitForFunction(() => document.body.dataset.ready === '1', { timeout: 10000 })
    const r = await p.evaluate(() => ({ fonts: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family), kids: document.getElementById('root')!.innerHTML.length }))
    const ok = r.kids > 2000 && ['Fraunces', 'Nunito', 'Chakra'].every(f => r.fonts.includes(f))
    if (!ok) bad++
    console.log(`${ok ? 'OK ' : 'BAD'} ${v}-${s} html=${r.kids} fonts=${[...new Set(r.fonts)].join(',')}`)
    await p.screenshot({ path: `${DIR}/${v}-${s}.png` as `${string}.png` })
  }
  await p.setViewport({ width: 1920, height: 1230 })
  await p.goto(`file://${DIR}/sheet.html`, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 500))
  await p.screenshot({ path: `${DIR}/sheet.jpg`, type: 'jpeg', quality: 85 })
} finally { await br.close() }
console.log(bad ? `FAIL ${bad} frames` : 'ALL OK'); process.exit(bad ? 1 : 0)
