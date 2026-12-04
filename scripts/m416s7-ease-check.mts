// M416 s7 EASE check: a fresh Story player clears level 1 and level 2 (1280x800 desktop + 390x844 phone emulation),
// the zone-intro tip shows on level 1, the level-2 board stays centred, 0 page errors.
//   npx tsx scripts/m416s7-ease-check.mts [--url https://ather.games] [--out docs/looks/m416-s7-2026-12-04]
// The player is a simple on-page greedy bot (goal colour first, Surge when ready) that reads the goal from the HUD.
// Retries per level are counted and printed (s7 tuned L1/L2 to a ~98-100% greedy clear rate, see docs/plans/m416-s7-difficulty-2026-12-04.md).
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m416s7')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const clickText = (p: Page, t: string) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)

const pickGoal = (p: Page, goal: string) => p.evaluate((goal) => {
  const g = document.querySelector('[data-board] .grid') as HTMLElement; const cells = [...g.children] as HTMLElement[]
  const lab = cells.map(c => c.getAttribute('aria-label') ?? ''); const locked = cells.map(c => c.tagName !== 'BUTTON' || !!c.querySelector('.border-\\[\\#e7c878\\]'))
  const W = 8
  const score = (b: string[]) => { const m = new Set<number>(); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = b[y * W + x]; if (!c || c === 'Cloud-puff') continue
      let k = x; while (k < 8 && b[y * W + k] === c) k++; if (k - x >= 3) for (let q = x; q < k; q++) m.add(y * W + q)
      k = y; while (k < 8 && b[k * W + x] === c) k++; if (k - y >= 3) for (let q = y; q < k; q++) m.add(q * W + x) }
    let gs = 0; m.forEach(i => { if (b[i] === goal) gs++ }); return gs * 10 + m.size }
  let best: [number, number, number] | null = null
  for (let i = 0; i < 64; i++) for (const j of [i + 1, i + W]) { if (j >= 64 || (j === i + 1 && j % W === 0) || locked[i] || locked[j]) continue
    const b = lab.slice(); [b[i], b[j]] = [b[j], b[i]]; const sc = score(b); if (sc && (!best || sc > best[2])) best = [i, j, sc] }
  if (!best) return null
  const ctr = (i: number) => { const r = cells[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
  return { a: ctr(best[0]), b: ctr(best[1]) }
}, goal)
const goalText = (p: Page) => p.evaluate(() => [...document.querySelectorAll('div')].map(d => d.textContent ?? '').find(t => /^Clear \d+ \w+$/.test(t)) ?? '')

// play the open level until it is won (back on the trail); returns retries used, or -1 on timeout
async function playOut(p: Page, ms: number): Promise<number> {
  let retries = 0; const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (await p.evaluate(() => !!document.querySelector('[data-trail-scroll]'))) return retries
    if (await p.evaluate(() => /OUT OF MOVES/.test(document.body.innerText))) { retries++; await clickText(p, 'Retry level'); await sleep(1500); continue }
    if (!(await p.evaluate(() => !!document.querySelector('[data-board] .grid[data-live]')))) { await sleep(200); continue }
    if (await p.evaluate(() => document.querySelector('[data-surge-bar]')?.getAttribute('data-surge-ready') === '1')) { await p.evaluate(() => (document.querySelector('[data-surge-bar]') as HTMLButtonElement).click()); await sleep(1500); continue }
    const el = (await goalText(p)).split(' ').pop() ?? 'Water'
    const mv = await pickGoal(p, el); if (!mv) { await sleep(300); continue }
    await p.mouse.move(mv.a[0], mv.a[1]); await p.mouse.down(); await p.mouse.move(mv.b[0], mv.b[1], { steps: 4 }); await p.mouse.up()
    await sleep(400)
  }
  return -1
}

for (const [w, h, phone] of [[1280, 800, false], [390, 844, true]] as const) {
  console.log(`== ${w}: fresh player, Story levels 1 + 2`)
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport(phone ? { width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : { width: w, height: h })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1000)
  chk(`${w} story opens`, await clickText(p, 'Story')); await sleep(1300)
  await p.evaluate(() => (document.querySelector('[data-pitstop="0"]') as HTMLButtonElement)?.click()); await sleep(1600)
  const g1 = await goalText(p)
  chk(`${w} L1 goal is the eased one (Clear 15 Water)`, g1 === 'Clear 15 Water', g1)
  chk(`${w} L1 shows the intro tip`, await p.evaluate(() => !!document.querySelector('[data-level-tip]')?.textContent?.trim()))
  await p.screenshot({ path: `${out}/${w}-a-level1.png` })
  const r1 = await playOut(p, 300000)
  chk(`${w} L1 cleared by play`, r1 >= 0, `retries=${r1}`)
  await sleep(2500)
  chk(`${w} trail: level 2 is the current pitstop`, await p.evaluate(() => document.querySelector('[data-here]')?.getAttribute('data-pitstop')) === '1')
  await p.evaluate(() => (document.querySelector('[data-here]') as HTMLButtonElement)?.click()); await sleep(2000)
  const g2 = await goalText(p)
  chk(`${w} L2 goal is the eased one (Clear 18 Storm)`, g2 === 'Clear 18 Storm', g2)
  chk(`${w} L2 has no tip (the test level)`, await p.evaluate(() => !document.querySelector('[data-level-tip]')))
  const geo = await p.evaluate(() => { const r = (document.querySelector('[data-board]') as HTMLElement | null)?.getBoundingClientRect(); return { vw: innerWidth, ctr: r ? r.x + r.width / 2 : null, w: r?.width ?? 0, sx: scrollX } })
  if (phone) chk(`${w} L2 board centred (within 4 px)`, geo.ctr !== null && Math.abs(geo.ctr - geo.vw / 2) <= 4 && geo.w > 200 && geo.sx === 0, JSON.stringify(geo))
  else chk(`${w} L2 board on screen, nothing scrolled sideways`, geo.ctr !== null && geo.w > 300 && geo.sx === 0, JSON.stringify(geo))
  await p.screenshot({ path: `${out}/${w}-b-level2.png` })
  const r2 = await playOut(p, 300000)
  chk(`${w} L2 cleared by play`, r2 >= 0, `retries=${r2}`)
  await sleep(2500)
  chk(`${w} trail: level 3 is the current pitstop`, await p.evaluate(() => document.querySelector('[data-here]')?.getAttribute('data-pitstop')) === '2')
  chk(`${w} 0 page errors`, errs.length === 0, errs.join(' | '))
  await ctx.close()
}
await br.close()
console.log(`m416s7-ease: ${pass} ok, ${fail} fail`)
process.exit(fail ? 1 : 0)
