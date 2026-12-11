// M555 (measure only): one AFK run of a throwaway life on prod (?lives=1&probe=1), reading run intake + length vs GAME time.
// Calibrates the headless pace sim (same AFK policy) against the real page. Fresh headless profile = never Alex's save.
import puppeteer from 'puppeteer-core'
const URL0 = process.argv[2] ?? 'https://ather.games'
const GAME_S = +(process.argv[3] ?? 240)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const call = (p: any, fn: string, ...a: unknown[]) => p.evaluate((f: string, args: unknown[]) => (window as any)[f](...args), fn, a)
const DESK = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', DESK] })
let rc = 1
try {
  const p = await browser.newPage()
  await p.setViewport({ width: 1280, height: 800 })
  await p.goto(`${URL0}/voranyx?lives=1&probe=1`, { waitUntil: 'networkidle2', timeout: 60_000 })
  await p.waitForFunction(() => typeof (window as any).__vxLife === 'function', { timeout: 30_000 })
  await sleep(700)
  await p.click('[data-vx-open="0"]'); await sleep(200)
  await p.type('[data-vx-name]', 'Pace'); await p.click('[data-vx-niche="mana"]'); await sleep(150)
  await p.click('[data-vx-hatch="0"]'); await sleep(400)
  await p.click('[data-vx-dive="0"]'); await sleep(1500)
  await call(p, '__vxHome'); await sleep(300)
  await p.keyboard.press('f')
  const w0 = Date.now()
  let last: any = null, lastPrint = -30
  while (Date.now() - w0 < 470_000) {
    const I = await call(p, '__vxLife') as any, S = await call(p, '__vxScore') as any, A = await call(p, '__vxAfk') as any
    if (!I.run) { console.log(`run ended (fell or sank) after game ${last?.t?.toFixed(1)} s, intake ${last?.intake?.toFixed(1)}; stored slot0: ${JSON.stringify(I.stored?.slots?.[0] ? 'alive' : 'empty')} memorial: ${JSON.stringify(I.stored?.memorial?.[0]?.cause ?? null)}`); break }
    last = { ...I.run, len: S?.length, peak: S?.peak, afk: A?.on }
    if (I.run.t - lastPrint >= 30) { lastPrint = I.run.t; console.log(`  t ${I.run.t.toFixed(1)} s · intake ${I.run.intake.toFixed(1)} · length ${S?.length} · peak ${S?.peak} · afk ${A?.on} · wall ${((Date.now() - w0) / 1000).toFixed(0)} s`) }
    if (I.run.t >= GAME_S) break
    await sleep(2000)
  }
  if (last) console.log(`RESULT game ${last.t.toFixed(1)} s · intake ${last.intake.toFixed(1)} · intake/min ${(last.intake / (last.t / 60)).toFixed(1)} · peak ${last.peak} · wall ${((Date.now() - w0) / 1000).toFixed(0)} s`)
  rc = 0
} finally { await browser.close() }
process.exit(rc)
