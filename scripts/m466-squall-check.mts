// M466 Squall check: on prod (or ARG url), 1280x800 + 390x844.
//  A) /squall opens on the title (START visible); Enter starts the run.
//  B) MOUSE steers: the mote (bright cyan on the canvas) follows the cursor across the arena.
//  C) Esc pauses (overlay + the survival score holds), Esc resumes; window blur pauses too.
//  D) a daily run, left idle until the storm takes it: "Unmade" + a squall POST to /api/arcade/leaderboard
//     with the overlay's score, the daily board shows; Enter/Space on Unmade goes back to the title.
//  E) 390 portrait: the title + START render inside the viewport.
//  F) (s2) start grace: an endless start that never moves lives >= 5.5 s (twice): the first wave comes at 2.6 s and
//     the opening comb parts around a still mote. Before (first rain 1.1 s, random gap) the sim median idle life was 4.9 s.
//  G) (s3) the late tier is in the served build: the squall sim chunk carries the World's `eyes` counter (the eye
//     of the storm past 175 s). The curve itself is proved by the sim (squall.test.ts 11 + the row's table), not a 3-min browser run.
// Shots to <outdir>. Usage: npx tsx scripts/m466-squall-check.mts [outdir] [baseUrl]
// POSTs are BLOCKED by default (scripts/lib/arcade-post-guard.mts): D2 is judged on the refused body and reads n/r,
// D5 reads n/r. --allow-post sends it (one real 'jin-check' row on that server's squall board).
import { postLeg, boardLeg, blockedPosts } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? 'docs/looks/m466-2026-12-06'; mkdirSync(out, { recursive: true })
const base = process.argv[3] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const btn = (p: any, re: string) => p.evaluate((re: string) => { const b = [...document.querySelectorAll('button')].find(x => new RegExp(re, 'i').test(x.textContent || '')); if (b) (b as HTMLButtonElement).click(); return !!b }, re)
const hasText = (p: any, re: string) => p.evaluate((re: string) => new RegExp(re, 'i').test(document.body.innerText), re)
// the "score N" HUD number (M485 s1 c03de73c relabelled the signed HUD label survive -> score; M495 moved this probe with it)
const hudScore = (p: any) => p.evaluate(() => { const s = [...document.querySelectorAll('span')].find(x => x.textContent === 'score' || x.textContent === 'survive'); return s ? Number(s.nextElementSibling?.textContent ?? NaN) : NaN })
// the mote's position in CSS px (page coords): centroid of the bright cyan/white body on the canvas
const mote = (p: any) => p.evaluate(() => {
  const c = document.querySelector('canvas') as HTMLCanvasElement; const r = c.getBoundingClientRect()
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
  let sx = 0, sy = 0, n = 0
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
    const i = (y * c.width + x) * 4
    if (d[i] < 170 && d[i + 1] > 200 && d[i + 2] > 220) { sx += x; sy += y; n++ }
  }
  if (!n) return null
  return { x: r.left + (sx / n) * r.width / c.width, y: r.top + (sy / n) * r.height / c.height, n }
})

async function page(w: number, h: number, ua?: string) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: w, height: h })
  if (ua) await p.setUserAgent(ua)
  p.on('pageerror', (e: any) => errs.push(`${w} ` + String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jincheck1206', name: 'jin-check' })) } catch {} })
  return p
}

// ── 1280x800 ─────────────────────────────────────────────────────────────────
{
  const p = await page(1280, 800)
  const posts: any[] = []
  p.on('request', (r: any) => { if (r.method() === 'POST' && r.url().includes('/api/arcade/leaderboard')) { try { posts.push(JSON.parse(r.postData() || '{}')) } catch {} } })
  await p.goto(`${base}/squall`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1500)
  await p.screenshot({ path: `${out}/a-title-1280.png` })
  const title = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); return !!b && !!b.offsetParent })
  check(title, 'A1 1280: opens on a title with a visible START')
  const cv = await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height } })
  console.log(`arena on screen: ${Math.round(cv.w)}x${Math.round(cv.h)} css px`)
  await p.keyboard.press('Enter'); await sleep(500)
  check(!(await hasText(p, 'START')), 'A2 1280: Enter starts the run (title gone)')

  // B) mouse steering: park the cursor on the far left, then the far right
  const m0 = await mote(p)
  await p.mouse.move(cv.x + cv.w * 0.12, cv.y + cv.h * 0.62); await sleep(900)
  const mL = await mote(p)
  await p.screenshot({ path: `${out}/b-mouse-left-1280.png` })
  await p.mouse.move(cv.x + cv.w * 0.88, cv.y + cv.h * 0.62); await sleep(1100)
  const mR = await mote(p)
  console.log(`mote start ${JSON.stringify(m0)} left ${JSON.stringify(mL)} right ${JSON.stringify(mR)}`)
  check(!!m0 && !!mL && mL.x < m0.x - cv.w * 0.25, 'B1 1280: the mote follows the mouse to the left')
  check(!!mL && !!mR && mR.x > mL.x + cv.w * 0.4, 'B2 1280: the mote follows the mouse to the right')

  // C) pause: Esc, then score holds; Esc resumes; blur pauses
  await p.keyboard.press('Escape'); await sleep(300)
  const s1 = await hudScore(p); await sleep(1200); const s2 = await hudScore(p)
  const pausedShown = await hasText(p, 'paused')
  await p.screenshot({ path: `${out}/c-paused-1280.png` })
  check(pausedShown, 'C1 1280: Esc shows a paused overlay')
  check(s1 === s2 && !Number.isNaN(s1), `C2 1280: the survival score holds while paused (${s1} -> ${s2})`)
  await p.keyboard.press('Escape'); await sleep(700)
  const s3 = await hudScore(p)
  const dead1 = await hasText(p, 'Unmade')
  check(dead1 || (!(await hasText(p, 'paused')) && s3 > s2), `C3 1280: Esc resumes (score ${s2} -> ${s3})`)
  if (!dead1) {
    await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(400)
    check(await hasText(p, 'paused'), 'C4 1280: the window losing focus pauses the run')
  } else console.log('note: died before the blur leg (C4 skipped)')

  // D) daily: back to the title, pick daily, start, idle until the storm takes the mote
  await p.goto(`${base}/squall`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1200)
  await btn(p, '^daily #'); await sleep(300)
  await p.keyboard.press('Enter')
  let dead = false
  for (let i = 0; i < 120 && !dead; i++) { await sleep(500); dead = await hasText(p, 'Unmade') }
  check(dead, 'D1 1280: an idle daily run ends on Unmade')
  await sleep(2500)
  const over = await p.evaluate(() => { const t = [...document.querySelectorAll('div')].find(x => x.textContent === 'Unmade'); return Number(t?.nextElementSibling?.textContent ?? NaN) })
  const post = [...posts, ...blockedPosts()].find(x => x.game === 'squall')
  postLeg(check, !!post && post.score === over, `D2 1280: the daily run POSTs its score (${over}) to the squall board; got ${JSON.stringify(post ?? null)}`)
  check(await hasText(p, 'daily board'), 'D3 1280: the Unmade overlay shows the daily board')
  await p.screenshot({ path: `${out}/d-unmade-daily-1280.png` })
  await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
  await sleep(400)
  await p.keyboard.press('Enter'); await sleep(700)
  check(await hasText(p, 'START') && !(await hasText(p, 'Unmade')), 'D4 1280: Enter on Unmade returns to the title for another run')
  await boardLeg(check, 'D5 1280: GET board has the jin-check row', async () => {
    const board = await p.evaluate(async () => (await fetch('/api/arcade/leaderboard?game=squall')).json())
    console.log(`board count ${board?.count}`); return !!board?.top?.some((e: any) => e.name === 'jin-check')
  })
  await p.close()
}

// ── F) start grace, 1280x800, endless, hands off (the cursor never enters the arena) ──
{
  const p = await page(1280, 800)
  await p.goto(`${base}/squall`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1200)
  await btn(p, '^endless$'); await sleep(300)
  for (const run of [1, 2]) {
    if (run === 2) { await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.()); await p.keyboard.press('Enter'); await sleep(700) } // Unmade -> title
    await p.keyboard.press('Enter')
    const t0 = Date.now(); let dead = false
    while (!dead && Date.now() - t0 < 60000) { await sleep(100); dead = await hasText(p, 'Unmade') }
    const life = (Date.now() - t0) / 1000
    if (run === 1) { await sleep(400); await p.screenshot({ path: `${out}/f-idle-unmade-1280.png` }) }
    check(dead && life >= 5.5, `F${run} 1280: an idle endless start lives >= 5.5 s (${life.toFixed(1)} s)`)
    await sleep(2500)
  }
  await p.close()
}

// ── G) the late tier ships (s3): find the chunk holding the squall sim, read its World shape ──
{
  const p = await page(1280, 800)
  await p.goto(`${base}/squall`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(800)
  const srcs: string[] = await p.evaluate(() => [...document.querySelectorAll('script[src]')].map((s) => (s as HTMLScriptElement).src))
  let sim = '', late = false
  for (const u of srcs) {
    const js = await (await fetch(u)).text()
    if (js.includes('nextPattern')) { sim = u.split('/').pop() ?? u; late = /eyes:0/.test(js); break }
  }
  check(!!sim && late, `G1 1280: the served squall sim has the late tier (chunk ${sim || 'none'}, eyes counter ${late})`)
  await p.close()
}

// ── 390x844 portrait ─────────────────────────────────────────────────────────
{
  const p = await page(390, 844, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
  await p.goto(`${base}/squall`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1500)
  await p.screenshot({ path: `${out}/e-open-390.png` })
  const r = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); if (!b) return null; const q = b.getBoundingClientRect(); return { top: q.top, bottom: q.bottom, left: q.left, right: q.right } })
  const gate = await hasText(p, 'not compatible|desktop')
  console.log(`390: phone gate text ${gate}`)
  check((!!r && r.top >= 0 && r.bottom <= 844 && r.left >= 0 && r.right <= 390) || gate, `E1 390: START inside the viewport, or the desktop-only gate ${JSON.stringify(r)}`)
  await p.close()
}
check(errs.length === 0, `no page errors (${errs.join(' | ')})`)
await br.close()
console.log(fails ? `RESULT FAIL (${fails})` : 'RESULT PASS')
process.exit(fails ? 1 : 0)
