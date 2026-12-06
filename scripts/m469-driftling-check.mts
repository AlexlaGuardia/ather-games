// M469 Driftling check: on prod (or ARG url), 1280x800 + 390x844.
//  A) /driftling opens on the title (START visible); Enter starts the run.
//  B) MOUSE steers: the camera follows the fish, so read the HUD depth score (= deepest x / 10):
//     the cursor parked at the arena's right edge must swim the fish right (score climbs fast).
//  C) Esc pauses (overlay + the score holds), Esc resumes; window blur pauses too.
//  D) a daily run, left idle until something eats it: "Swallowed" + a driftling POST to /api/arcade/leaderboard
//     with the overlay's score, the daily board shows; Enter/Space on the end card goes back to the title.
//  F) the daily title card shows today's best and the board's leader (reads "daily board").
//  G) (s2) the served bundle carries the stretched climb ladder + the apex elder hunters (sim-tested headless).
//  E) 390 portrait: the title + START render inside the viewport, or the desktop-only gate.
// Shots to <outdir>. Usage: npx tsx scripts/m469-driftling-check.mts [outdir] [baseUrl]
// POSTs are BLOCKED by default (scripts/lib/arcade-post-guard.mts): D2 is judged on the refused body and reads n/r,
// D5 reads n/r. --allow-post sends it (one real 'jin-check' row on that server's driftling board).
import { postLeg, boardLeg, blockedPosts } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? 'docs/looks/m469-2026-12-06'; mkdirSync(out, { recursive: true })
const base = process.argv[3] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const btn = (p: any, re: string) => p.evaluate((re: string) => { const b = [...document.querySelectorAll('button')].find(x => new RegExp(re, 'i').test(x.textContent || '')); if (b) (b as HTMLButtonElement).click(); return !!b }, re)
const hasText = (p: any, re: string) => p.evaluate((re: string) => new RegExp(re, 'i').test(document.body.innerText), re)
const startVisible = (p: any) => p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); return !!b && !!b.offsetParent })
// the HUD depth score: the tabular-nums span in the tier/score row (sits right after the tier label)
const hudScore = (p: any) => p.evaluate(() => { const s = [...document.querySelectorAll('span.tabular-nums.ml-auto')][0]; return s ? Number(s.textContent) : NaN })
const ended = (p: any) => hasText(p, 'Swallowed|The Deep Holds')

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
  await p.goto(`${base}/driftling`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1500)
  await p.screenshot({ path: `${out}/a-title-1280.png` })
  check(await startVisible(p), 'A1 1280: opens on a title with a visible START')
  const cv = await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height } })
  console.log(`arena on screen: ${Math.round(cv.w)}x${Math.round(cv.h)} css px`)
  await p.keyboard.press('Enter'); await sleep(500)
  check(!(await startVisible(p)), 'A2 1280: Enter starts the run (title gone)')

  // B) mouse: park the cursor on the right edge of the arena; the depth score must climb fast
  await p.mouse.move(cv.x + cv.w * 0.5, cv.y + cv.h * 0.5); await sleep(200)
  const s0 = await hudScore(p)
  await p.mouse.move(cv.x + cv.w * 0.95, cv.y + cv.h * 0.5); await sleep(2000)
  const s1 = await hudScore(p)
  await p.screenshot({ path: `${out}/b-mouse-right-1280.png` })
  console.log(`depth score with the cursor right: ${s0} -> ${s1}`)
  check(s1 - s0 >= 25, `B1 1280: the fish swims toward the mouse (score +${s1 - s0} in 2 s; idle drift is ~+3)`)

  // C) pause
  await p.keyboard.press('Escape'); await sleep(300)
  const c1 = await hudScore(p); await sleep(1200); const c2 = await hudScore(p)
  await p.screenshot({ path: `${out}/c-paused-1280.png` })
  check(await hasText(p, 'paused'), 'C1 1280: Esc shows a paused overlay')
  check(c1 === c2 && !Number.isNaN(c1), `C2 1280: the score holds while paused (${c1} -> ${c2})`)
  await p.keyboard.press('Escape'); await sleep(900)
  const c3 = await hudScore(p)
  const dead1 = await ended(p)
  check(dead1 || (!(await hasText(p, 'paused')) && c3 > c2), `C3 1280: Esc resumes (score ${c2} -> ${c3})`)
  if (!dead1) {
    await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(400)
    check(await hasText(p, 'paused'), 'C4 1280: the window losing focus pauses the run')
  } else console.log('note: died before the blur leg (C4 skipped)')

  // D) daily: fresh load, pick daily, start, idle (cursor off the arena) until something eats the fish
  await p.mouse.move(5, 5)
  await p.goto(`${base}/driftling`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1200)
  await btn(p, '^daily #'); await sleep(300)
  await p.keyboard.press('Enter')
  let dead = false
  for (let i = 0; i < 400 && !dead; i++) { await sleep(500); dead = await ended(p) }
  check(dead, 'D1 1280: an idle daily run ends on the end card')
  await sleep(2500)
  const over = await p.evaluate(() => { const t = [...document.querySelectorAll('div')].find(x => x.textContent === 'Swallowed' || x.textContent === 'The Deep Holds'); return Number(t?.nextElementSibling?.textContent ?? NaN) })
  const post = [...posts, ...blockedPosts()].find(x => x.game === 'driftling')
  postLeg(check, !!post && post.score === over, `D2 1280: the daily run POSTs its score (${over}) to the driftling board; got ${JSON.stringify(post ?? null)}`)
  check(await hasText(p, 'daily board'), 'D3 1280: the end card shows the daily board')
  await p.screenshot({ path: `${out}/d-end-daily-1280.png` })
  await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
  await sleep(400)
  await p.keyboard.press('Enter'); await sleep(900)
  check(await startVisible(p) && !(await ended(p)), 'D4 1280: Enter on the end card returns to the title for another run')
  await boardLeg(check, 'D5 1280: GET board has the jin-check row', async () => {
    const board = await p.evaluate(async () => (await fetch('/api/arcade/leaderboard?game=driftling')).json())
    console.log(`board count ${board?.count}`); return !!board?.top?.some((e: any) => e.name === 'jin-check')
  })

  // F) the daily title card: today's best + the board's leader
  if (!(await startVisible(p))) { await p.goto(`${base}/driftling`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1200); await btn(p, '^daily #') }
  await sleep(1500)
  await p.screenshot({ path: `${out}/f-daily-title-1280.png` })
  const card = await p.evaluate(() => document.body.innerText)
  check(/today.s best/i.test(card), 'F1 1280: the daily title card shows today\'s best')
  // F2 needs a leader to show: on a day the public board is still empty (count 0) there is none, so it reads n/r
  const fb = await p.evaluate(async () => (await fetch('/api/arcade/leaderboard?game=driftling')).json()).catch(() => null)
  if (fb && fb.count === 0) console.log('n/r F2 1280: today\'s driftling board is empty (count 0), no leader to show')
  else check(/daily board/i.test(card) && /jin-check|wanderer|\w+ \d+/.test(card), 'F2 1280: the daily title card shows the board leader ("daily board")')
  // G) s2 climb pace + apex stakes are sim constants (proved headless in driftling.test.ts); here: the served
  //    bundle carries them (the stretched ladder top bar 1400, was 760, and the elder hunters' 1.3 scale).
  const g = await p.evaluate(async () => {
    const srcs = [...document.querySelectorAll('script[src]')].map(s => (s as HTMLScriptElement).src).filter(u => /_next\/static\/chunks/.test(u))
    let ladder = false, elder = false
    for (const u of srcs) { const t = await (await fetch(u)).text(); if (/driftwhale["']?,size:72,evolveAt:1400/.test(t)) ladder = true; if (/elder/.test(t) && /driftwhale/.test(t)) elder = true }
    return { n: srcs.length, ladder, elder }
  })
  check(g.ladder, `G1 1280: the served Driftling sim has the s2 climb ladder (top bar 1400) [${g.n} chunks]`)
  check(g.elder, 'G2 1280: the served Driftling sim has the apex elder hunters')
  await p.close()
}

// ── 390x844 portrait ─────────────────────────────────────────────────────────
{
  const p = await page(390, 844, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
  await p.goto(`${base}/driftling`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1500)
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
