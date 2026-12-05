// M416 s8 METER check: the score meter + combo heat + Story stars, and the board-size-after-clear bug.
//   npx tsx scripts/m416s8-meter-check.mts [--url https://ather.games] [--out docs/looks/m416-s8-2026-12-04] [--only 390]
// Per viewport (1280x800, 1920x1080 desktop; 390x844 phone emulation, the real case of the bug):
//  Endless: the meter fills with score, its counter shows k-format past 1000, the heat glows in steps and fades
//   when left alone, and a full meter auto-rains specials (data-kind count before/after the Surge).
//  Story (fresh player): L1 shows 'Score needed', a real clear shows stars on the banner, the trail node shows them
//   after returning (and localStorage keeps them). Then the REAL path to L2 (scroll the trail, tap the node; on the
//   phone a URL-bar height change mid-run): board centred +-4 px at the correct size, the same after the site MENU
//   opens + closes (Alex 12-04: after a clear the next board came up wrong-sized / off to the bottom right).
//  0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m416s8'), only = flag('--only', '')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const clickText = (p: Page, t: string) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)

// greedy on-page bot: best visible swap (goal colour first when given); returns screen points for a drag
const pickMove = (p: Page, goal: string) => p.evaluate((goal) => {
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
const live = (p: Page) => p.evaluate(() => !!document.querySelector('[data-board] .grid[data-live]'))
const drag = async (p: Page, mv: { a: number[]; b: number[] }) => { await p.mouse.move(mv.a[0], mv.a[1]); await p.mouse.down(); await p.mouse.move(mv.b[0], mv.b[1], { steps: 4 }); await p.mouse.up() }
const meter = (p: Page) => p.evaluate(() => {
  const m = document.querySelector('[data-score-meter]'); if (!m) return null
  const score = Number((m.getAttribute('title') ?? '').replace(/[^\d]/g, ''))
  return { score, count: m.querySelector('[data-meter-count]')?.textContent ?? '', fill: Number(m.querySelector('[data-meter-fill]')?.getAttribute('data-meter-fill')),
    heat: Number(m.getAttribute('data-heat')), step: Number(m.getAttribute('data-heat-step')), fading: m.getAttribute('data-heat-fading') === '1' }
})
const abbrevRef = (n: number) => { const cut = (x: number) => { const t = Math.floor(x * 10) / 10; return t >= 10 ? String(Math.floor(t)) : String(t).replace(/\.0$/, '') }
  return n < 1000 ? String(n) : n < 1e6 ? `${cut(n / 1000)}k` : `${cut(n / 1e6)}M` }
const goalText = (p: Page) => p.evaluate(() => [...document.querySelectorAll('div')].map(d => d.textContent ?? '').find(t => /^Clear \d+ \w+$/.test(t)) ?? '')
// board geometry: centre offset vs its column (desktop) / the viewport (phone), and width
const geo = (p: Page) => p.evaluate(() => {
  const b = document.querySelector('[data-board]') as HTMLElement | null; if (!b) return null
  const r = b.getBoundingClientRect(); const col = (b.parentElement as HTMLElement).getBoundingClientRect()
  const phone = innerWidth < 640
  const cx = phone ? innerWidth / 2 : col.x + col.width / 2
  return { w: Math.round(r.width), off: Math.round(r.x + r.width / 2 - cx), bottom: Math.round(r.bottom), vh: innerHeight, vw: innerWidth, colW: Math.round(col.width) }
})

const VPS = [[1280, 800, false], [1920, 1080, false], [390, 844, true]] as const
for (const [w, h, phone] of VPS) {
  if (only && !only.split(',').includes(String(w))) continue
  console.log(`== ${w}x${h}`)
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport(phone ? { width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : { width: w, height: h })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1000)

  // ---- Endless: meter, counter, heat steps + fade, auto Surge
  chk(`${w} endless opens`, await clickText(p, 'Endless')); await sleep(1800)
  chk(`${w} the score meter replaces the Surge bar`, await p.evaluate(() => !!document.querySelector('[data-score-meter]') && !document.querySelector('[data-surge-bar]')))
  await p.evaluate(() => { // record heat steps + every Surge (heat full -> 0 with no fade) with the specials count either side
    const W = window as unknown as { __s8: { steps: number[]; surges: { before: number; after: number }[]; lastFull: number } }
    W.__s8 = { steps: [], surges: [], lastFull: -1 }
    const m = document.querySelector('[data-score-meter]')!
    const specials = () => document.querySelectorAll('[data-board] [data-kind]').length
    let prevHeat = 0
    new MutationObserver(() => {
      const heat = Number(m.getAttribute('data-heat')), st = Number(m.getAttribute('data-heat-step'))
      if (W.__s8.steps[W.__s8.steps.length - 1] !== st) W.__s8.steps.push(st)
      if (heat >= 48 && prevHeat < 48) W.__s8.lastFull = specials()
      if (heat === 0 && prevHeat >= 48 && W.__s8.lastFull >= 0) { const before = W.__s8.lastFull; W.__s8.lastFull = -1; setTimeout(() => W.__s8.surges.push({ before, after: specials() }), 50) }
      prevHeat = heat
    }).observe(m, { attributes: true })
  })
  const m0 = await meter(p)
  chk(`${w} meter starts empty at 0`, !!m0 && m0.score === 0 && m0.count === '0' && m0.fill === 0, JSON.stringify(m0))
  let sawK = false, faded = false, fadeNote = ''
  const t0 = Date.now()
  while (Date.now() - t0 < 240000) {
    if (await p.evaluate(() => /OUT OF MOVES/.test(document.body.innerText))) { await clickText(p, 'Play again'); await sleep(1500); continue }
    if (!(await live(p))) { await sleep(150); continue }
    const m = await meter(p)
    if (m && m.score >= 1000 && !sawK) { sawK = true; chk(`${w} counter abbreviates past 1000`, m.count === abbrevRef(m.score) && /k$/.test(m.count), `${m.score} -> ${m.count}`) }
    if (m && m.score > 0 && m.count !== abbrevRef(m.score)) chk(`${w} counter = abbrev(score)`, false, `${m.score} -> ${m.count}`)
    const s8 = await p.evaluate(() => (window as unknown as { __s8: { steps: number[]; surges: unknown[] } }).__s8)
    // once there is some heat and a Surge has been seen, leave the board alone and watch it fade
    if (!faded && m && m.step >= 1 && m.heat < 48 && s8.surges.length > 0) {
      const before = m.heat; await sleep(6500); const after = await meter(p)
      faded = !!after && after.heat < before && after.fading; fadeNote = `${before} -> ${after?.heat} fading=${after?.fading}`
      if (phone) await p.screenshot({ path: `${out}/endless-${w}.jpg`, type: 'jpeg', quality: 80 })
      continue
    }
    if (sawK && faded && s8.surges.length > 0) break
    const mv = await pickMove(p, ''); if (!mv) { await sleep(300); continue }
    await drag(p, mv); await sleep(350)
  }
  if (!phone) await p.screenshot({ path: `${out}/endless-${w}.jpg`, type: 'jpeg', quality: 80 })
  const s8 = await p.evaluate(() => (window as unknown as { __s8: { steps: number[]; surges: { before: number; after: number }[] } }).__s8)
  const m1 = await meter(p)
  chk(`${w} meter fills with score`, !!m1 && m1.fill > 0, JSON.stringify(m1))
  chk(`${w} counter reached k-format`, sawK)
  chk(`${w} heat glowed through >= 3 visible steps`, new Set(s8.steps.filter((x) => x > 0)).size >= 3, JSON.stringify(s8.steps.slice(0, 30)))
  chk(`${w} a full meter auto-fired the Surge and specials rained in`, s8.surges.some((s) => s.after > s.before), JSON.stringify(s8.surges))
  chk(`${w} heat fades when left alone`, faded, fadeNote)

  // ---- Story: score needed, stars on clear, stars on the trail node, then the real path to L2
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(800)
  chk(`${w} story opens`, await clickText(p, 'Story')); await sleep(1300)
  await p.evaluate(() => (document.querySelector('[data-pitstop="0"]') as HTMLButtonElement)?.click()); await sleep(1800)
  chk(`${w} L1 shows the score needed`, await p.evaluate(() => Number(document.querySelector('[data-score-needed]')?.getAttribute('data-score-needed')) > 0))
  chk(`${w} L1 meter has the ★2 score notch`, await p.evaluate(() => document.querySelectorAll('[data-star-notch]').length === 1)) // M430: was 3 score notches
  await p.evaluate(() => { const W = window as unknown as { __win: number }; W.__win = 0
    new MutationObserver(() => { const e = document.querySelector('[data-win-stars]'); if (e) W.__win = Number(e.getAttribute('data-win-stars')) }).observe(document.body, { childList: true, subtree: true }) })
  const goal = ((await goalText(p)).split(' ').pop()) ?? 'Water'
  let won = false, retries = 0, shotWin = false
  const t1 = Date.now()
  while (Date.now() - t1 < 300000) {
    if (await p.evaluate(() => !!document.querySelector('[data-trail-scroll]'))) { won = true; break }
    if (!shotWin && await p.evaluate(() => !!document.querySelector('[data-win-stars]'))) { shotWin = true; await sleep(500); await p.screenshot({ path: `${out}/clear-stars-${w}.jpg`, type: 'jpeg', quality: 80 }) }
    if (await p.evaluate(() => /OUT OF MOVES/.test(document.body.innerText))) { retries++; await clickText(p, 'Retry level'); await sleep(1500); continue }
    if (!(await live(p))) { await sleep(150); continue }
    const mv = await pickMove(p, goal); if (!mv) { await sleep(300); continue }
    await drag(p, mv); await sleep(400)
  }
  chk(`${w} L1 cleared by play (goal; M430)`, won, `retries=${retries}`)
  const winStars = await p.evaluate(() => (window as unknown as { __win: number }).__win)
  chk(`${w} the clear banner showed 1-3 stars`, winStars >= 1 && winStars <= 3, String(winStars))
  await sleep(2500)
  const node = await p.evaluate(() => Number(document.querySelector('[data-pitstop="0"] [data-node-stars]')?.getAttribute('data-node-stars') ?? 0))
  chk(`${w} trail node 1 shows the stars earned`, node === winStars, `node ${node} banner ${winStars}`)
  chk(`${w} stars saved by level id`, await p.evaluate(() => JSON.parse(localStorage.getItem('manana.quest.stars') ?? '{}')['1']) === winStars)
  await p.screenshot({ path: `${out}/trail-stars-${w}.jpg`, type: 'jpeg', quality: 80 })

  // the real path: scroll the trail to the next node, tap it
  await p.evaluate(() => { const el = document.querySelector('[data-here]') as HTMLElement; el?.scrollIntoView({ block: 'center' }) }); await sleep(400)
  const here = await p.evaluate(() => { const r = (document.querySelector('[data-here]') as HTMLElement).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
  if (phone) await p.touchscreen.tap(here[0], here[1]); else await p.mouse.click(here[0], here[1])
  await sleep(2500)
  const g1 = await geo(p)
  await p.evaluate(() => window.dispatchEvent(new Event('resize'))); await sleep(500)
  const gRe = await geo(p) // what a fresh measure gives (the true size)
  const want = phone ? 0.9 * w : 600
  chk(`${w} L2 after a clear: board centred (+-4 px)`, !!g1 && Math.abs(g1.off) <= 4, JSON.stringify(g1))
  chk(`${w} L2 after a clear: board at full size (>= ${want})`, !!g1 && g1.w >= want && g1.bottom <= g1.vh, JSON.stringify(g1))
  chk(`${w} L2 after a clear: a re-measure does not change the size`, !!g1 && !!gRe && Math.abs(g1.w - gRe.w) <= 2, `${g1?.w} vs ${gRe?.w}`)
  await p.screenshot({ path: `${out}/l2-after-clear-${w}.jpg`, type: 'jpeg', quality: 80 })
  // the site MENU opens + closes
  await p.evaluate(() => (document.querySelector('[aria-label^="Menu"]') as HTMLButtonElement)?.click()); await sleep(700)
  chk(`${w} site menu opened`, await p.evaluate(() => !!document.querySelector('[aria-label="Site navigation"]')))
  await p.evaluate(() => (document.querySelector('[aria-label="Close menu"]') as HTMLButtonElement)?.click()); await sleep(900)
  const g2 = await geo(p)
  chk(`${w} after the menu: same size, still centred`, !!g1 && !!g2 && Math.abs(g2.w - g1.w) <= 2 && Math.abs(g2.off) <= 4, JSON.stringify(g2))
  if (phone) { // the URL bar: the viewport shrinks, then grows back mid-run
    await p.setViewport({ width: w, height: 760, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }); await sleep(800)
    const g3 = await geo(p)
    chk(`${w} URL bar shown (h 760): board fits, centred`, !!g3 && Math.abs(g3.off) <= 4 && g3.bottom <= 760 && g3.w >= 0.75 * w, JSON.stringify(g3))
    await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }); await sleep(800)
    const g4 = await geo(p)
    chk(`${w} URL bar hidden again: back to full size`, !!g4 && !!g1 && Math.abs(g4.w - g1.w) <= 2 && Math.abs(g4.off) <= 4, JSON.stringify(g4))
  }
  chk(`${w} 0 page errors`, errs.length === 0, errs.join(' | '))
  await ctx.close()
}
await br.close()
console.log(`m416s8-meter: ${pass} ok, ${fail} fail`)
process.exit(fail ? 1 : 0)
