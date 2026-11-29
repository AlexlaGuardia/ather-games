// M300 chore: the six scarf shapes (creator Scarf row, placeholder ids "A male".."C female") shot on the keeper bench,
// same keeper / pose / camera, one neutral colour. Writes six crops to --out; compose with PIL (labelled sheet).
//   OWNER_KEY=... npx tsx scripts/m300-scarf-sheet.mts --out <dir> [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), OUT = flag('--out', '/tmp/scarf'), KEY = process.env.OWNER_KEY
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
if (!KEY) { console.log('need OWNER_KEY'); process.exit(2) }
mkdirSync(OUT, { recursive: true })
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 1400 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
const click = (sel: string) => p.$eval(sel, e => (e as HTMLElement).click())
await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
await p.goto(`${url}/shimmer/dev/keeper-body`, { waitUntil: 'load', timeout: 240000 })
await p.waitForSelector('[data-pick="scarf-0"]', { timeout: 240000 })
await p.waitForFunction(() => !/loading/.test(document.querySelector('[data-status]')?.textContent ?? ''), { timeout: 60000 }); await sleep(1500)
await click('[data-act="compare"]'); await p.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent === 'Turntable')?.click())   // one figure, still, facing the camera (as m216)
await click('[data-act="reset-model"]'); await sleep(500)
const ids: string[] = []
for (let i = 0; i < 6; i++) {
  await click('[data-act="reset-model"]'); await click('[data-pick="scarf-0"]'); await click('[data-pick="scarf-0"]')
  await click(`[data-pick="scarf-${i}"]`); await click('[data-bench-colour="scarf"] [data-pick="scarf-5"]'); await sleep(1000)   // colour 5 = #e9e6df, the neutral off-white
  ids.push(await p.$eval(`[data-pick="scarf-${i}"]`, e => (e.textContent ?? '').trim()))
  const c = (await (await p.$('canvas'))!.boundingBox())!
  await p.screenshot({ path: `${OUT}/s${i}.png`, clip: { x: c.x + c.width * 0.2, y: c.y + c.height * 0.27, width: c.width * 0.6, height: c.height * 0.4 } })
}
await p.screenshot({ path: `${OUT}/full.png` })
console.log('ids', JSON.stringify(ids), 'errs', errs.length, errs.join('|'))
await br.close()
