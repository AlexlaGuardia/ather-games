// M416 surge tap line (lark 12-04d A1): npx tsx scripts/m416-surgetap-check.mts [--url https://ather.games]
// 390 portrait touch (hasTouch+isMobile): full Surge reads 'Ready. Tap to Surge.' and a TAP on the meter fires it.
// 1280 mouse: reads 'Ready. Press Space or click.'. 0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
const i = process.argv.indexOf('--url'); const url = i > 0 ? process.argv[i + 1] : 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const clickText = (p: Page, t: string) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
const ready = (p: Page) => p.evaluate(() => document.querySelector('[data-surge-bar]')?.getAttribute('data-surge-ready') === '1')
const barText = (p: Page) => p.evaluate(() => document.querySelector('[data-surge-bar]')?.textContent ?? '')
const pick = (p: Page) => p.evaluate(() => {
  const g = document.querySelector('[data-board] .grid') as HTMLElement; const cells = [...g.children] as HTMLElement[]
  const lab = cells.map(c => c.getAttribute('aria-label') ?? ''); const locked = cells.map(c => c.tagName !== 'BUTTON' || !!c.querySelector('.border-\\[\\#e7c878\\]')); const W = 8
  const run = (b: string[], i: number) => { const x = i % W, y = (i / W) | 0, c = b[i]; if (!c || c === 'Cloud-puff') return 0; let h = 1, v = 1
    for (let k = x - 1; k >= 0 && b[y * W + k] === c; k--) h++; for (let k = x + 1; k < W && b[y * W + k] === c; k++) h++
    for (let k = y - 1; k >= 0 && b[k * W + x] === c; k--) v++; for (let k = y + 1; k < W && b[k * W + x] === c; k++) v++
    return Math.max(h >= 3 ? h : 0, v >= 3 ? v : 0) }
  let best: [number, number, number] | null = null
  for (let i = 0; i < 64; i++) for (const j of [i + 1, i + W]) { if (j >= 64 || (j === i + 1 && j % W === 0) || locked[i] || locked[j]) continue
    const b = lab.slice(); [b[i], b[j]] = [b[j], b[i]]; const s = Math.max(run(b, i), run(b, j)); if (s && (!best || s > best[2])) best = [i, j, s] }
  if (!best) return null
  const ctr = (i: number) => { const r = cells[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
  return { a: ctr(best[0]), b: ctr(best[1]) }
})
async function run(tag: string, touch: boolean) {
  console.log(`== ${tag}`)
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  await p.setViewport(touch ? { width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(800)
  if (touch) { const t = await p.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent?.includes('Endless'))?.getBoundingClientRect().toJSON()); if (t) await p.touchscreen.tap(t.x + t.width / 2, t.y + t.height / 2) } else await clickText(p, 'Endless')
  await sleep(1800)
  for (let m = 0; m < 30 && !(await ready(p)); m++) {
    const mv = await pick(p); if (!mv) { await sleep(600); continue }
    if (touch) { await p.touchscreen.touchStart(mv.a[0], mv.a[1]); await p.touchscreen.touchMove(mv.b[0], mv.b[1]); await p.touchscreen.touchEnd() }
    else { await p.mouse.move(mv.a[0], mv.a[1]); await p.mouse.down(); await p.mouse.move(mv.b[0], mv.b[1], { steps: 4 }); await p.mouse.up() }
    await sleep(2200)
  }
  chk(`${tag} Surge charged`, await ready(p))
  await sleep(1200)
  const txt = await barText(p)
  chk(`${tag} ready line`, txt.includes(touch ? 'Ready. Tap to Surge.' : 'Ready. Press Space or click.'), JSON.stringify(txt))
  if (touch) {
    const r = await p.evaluate(() => document.querySelector('[data-surge-bar]')?.getBoundingClientRect().toJSON())
    if (r) await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2)
    let fired = false; for (let t = 0; t < 30 && !fired; t++) { await sleep(100); fired = !(await ready(p)) }
    chk('tap on the meter fires the Surge', fired)
  }
  chk(`${tag} 0 page errors`, errs.length === 0, errs.join('|')); await ctx.close()
}
await run('1280 mouse', false); await run('390 touch', true)
await br.close(); console.log(`pass ${pass} fail ${fail}`); process.exit(fail ? 1 : 0)
