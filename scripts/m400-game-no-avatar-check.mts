// ── BETA M400: the GAME view grows no scale avatar (it lives only in the World Builder's Fly). Non-owner, run on the EliteDesk:
//   tools/edesk-check.sh scripts/m400-game-no-avatar-check.mts [--url https://ather.games]
// Loads the open world, waits for the keeper's own figure to report (window.__keeperLod = the game's local doll is mounted), then:
// no window.__scaleAvatar probe, the page's JS chunks never loaded the scale-avatar module, 0 page errors.
import puppeteer from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] })
const errs: string[] = [], scripts: string[] = []
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
p.on('response', async r => { if (r.request().resourceType() === 'script') { try { scripts.push(await r.text()) } catch { /* */ } } })
try {
  const r = await p.goto(`${url}/shimmer/open/ather`, { waitUntil: 'load', timeout: 240000 })
  const game = await p.waitForFunction('!!document.querySelector("canvas")', { timeout: 180000, polling: 1000 }).then(() => true, () => false)
  const doll = await p.waitForFunction('typeof window.__keeperLod === "function"', { timeout: 60000, polling: 1000 }).then(() => true, () => false)
  ok(r?.status() === 200 && game, `the game answers ${r?.status()} and draws (canvas ${game}; the keeper's own figure mounted: ${doll})`)
  await new Promise(z => setTimeout(z, 4000))
  ok(await p.evaluate('typeof window.__scaleAvatar === "undefined"') as boolean, 'no scale avatar probe in the game view')
  ok(!scripts.some(s => s.includes('scale-avatar')), `no loaded chunk carries the scale avatar (${scripts.length} scripts read)`)
} finally {
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
}
