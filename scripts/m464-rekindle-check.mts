// M464 Rekindle check: on prod (or ARG url), 1280x800 + 390x844.
//  A) /rekindle opens on a title screen with a START (not the bare level map); Enter on the title opens the map.
//  B) the Daily Machine, solved by the pure-sim answer (genTemplate + scramble, restoreTaps per cell, either way round
//     since M464: right-click = ccw), POSTs a
//     rekindle daily score (= charge left) to /api/arcade/leaderboard and the won overlay shows the daily board.
//  C) 390 portrait: the title + START render and fit the viewport.
// Shots to <outdir>. Usage: npx tsx scripts/m464-rekindle-check.mts [outdir] [baseUrl]
// POSTs are BLOCKED by default (scripts/lib/arcade-post-guard.mts): B2 is judged on the refused body and reads n/r,
// B4 reads n/r. --allow-post sends it (one real 'jin-check' row on that server's rekindle board).
import { postLeg, boardLeg, blockedPosts } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { genTemplate, dailySeed } from '../src/app/rekindle/lib/generate.ts'
import { scramble, restoreTapsDir } from '../src/app/rekindle/lib/puzzle.ts'
const out = process.argv[2] ?? 'docs/looks/m464-2026-12-06'; mkdirSync(out, { recursive: true })
const base = process.argv[3] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const btn = (p: any, re: string) => p.evaluate((re: string) => { const b = [...document.querySelectorAll('button')].find(x => new RegExp(re, 'i').test(x.textContent || '')); if (b) (b as HTMLButtonElement).click(); return !!b }, re)
const hasText = (p: any, re: string) => p.evaluate((re: string) => new RegExp(re, 'i').test(document.body.innerText), re)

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
  await p.goto(`${base}/rekindle`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1500)
  await p.screenshot({ path: `${out}/a-open-1280.png` })
  const title = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); return !!b && !!b.offsetParent })
  check(title, 'A1 1280: opens on a title screen with a visible START button')
  check(!(await hasText(p, 'machines lit')), 'A2 1280: the level map is NOT the first screen (map cards hidden behind the title)')
  await p.keyboard.press('Enter'); await sleep(600)
  check(await hasText(p, 'Daily Machine'), 'A3 1280: Enter on the title opens the network map')
  await p.screenshot({ path: `${out}/b-map-1280.png` })

  // Daily: open, solve from the sim answer
  await btn(p, 'Daily Machine'); await sleep(800)
  const s = dailySeed(new Date())
  const lv = scramble(genTemplate(5, 5, s, 'Daily Machine'), s)
  await p.screenshot({ path: `${out}/c-daily-play-1280.png` })
  const lab = await p.evaluate(() => { const e = [...document.querySelectorAll('span')].find(x => /left · par/.test(x.textContent || '')); if (!e) return null; const lh = parseFloat(getComputedStyle(e).lineHeight) || 15; return { h: e.getBoundingClientRect().height, lh } })
  check(!!lab && lab.h < lab.lh * 1.5, `B0 1280: the charge label "N left · par P" sits on one line ${JSON.stringify(lab)}`)
  const rect = await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height } })
  let taps = 0
  for (let r = 0; r < lv.rows; r++) for (let c = 0; c < lv.cols; c++) {
    const cell = lv.grid[r][c]; if (cell.fixed) continue
    // M464: the sim answer turns each tile the short way round (right-click = counter-clockwise)
    const cw = restoreTapsDir(cell, 1), ccw = restoreTapsDir(cell, -1)
    const k = Math.min(cw, ccw), button = ccw < cw ? 'right' : 'left'
    for (let i = 0; i < k; i++) { await p.mouse.click(rect.x + (c + 0.5) * rect.w / lv.cols, rect.y + (r + 0.5) * rect.h / lv.rows, { button }); taps++; await sleep(60) }
  }
  await sleep(2500)
  console.log(`daily seed ${s} par ${lv.par} charge ${lv.charge} taps ${taps}`)
  check(await hasText(p, 'Rekindled'), 'B1 1280: the Daily Machine clears from the sim answer')
  const post = [...posts, ...blockedPosts()].find(x => x.game === 'rekindle')
  postLeg(check, !!post && post.score === lv.charge - taps, `B2 1280: daily clear POSTs a rekindle score = charge left (${lv.charge - taps}); got ${JSON.stringify(post ?? null)}`)
  await sleep(1500)
  check(await hasText(p, 'daily board'), 'B3 1280: the won overlay shows the daily board')
  await p.screenshot({ path: `${out}/d-daily-won-1280.png` })
  await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
  await p.keyboard.press('Enter'); await sleep(600)
  check(await hasText(p, 'machines lit'), 'B5 1280: Enter on the Rekindled overlay returns to the network map')
  await boardLeg(check, 'B4 1280: GET board has the jin-check row', async () => {
    const board = await p.evaluate(async () => (await fetch('/api/arcade/leaderboard?game=rekindle')).json())
    console.log(`board count ${board?.count}`); return !!board?.top?.some((e: any) => e.name === 'jin-check')
  })
  await p.close()
}

// ── 390x844 portrait ─────────────────────────────────────────────────────────
{
  const p = await page(390, 844, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
  await p.goto(`${base}/rekindle`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1500)
  await p.screenshot({ path: `${out}/e-open-390.png` })
  const r = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); if (!b) return null; const q = b.getBoundingClientRect(); return { top: q.top, bottom: q.bottom, left: q.left, right: q.right } })
  check(!!r && r.top >= 0 && r.bottom <= 844 && r.left >= 0 && r.right <= 390, `C1 390: START visible inside the viewport ${JSON.stringify(r)}`)
  await btn(p, 'START'); await sleep(600)
  check(await hasText(p, 'Daily Machine'), 'C2 390: START opens the network map')
  await p.screenshot({ path: `${out}/f-map-390.png` })
  await p.close()
}
check(errs.length === 0, `no page errors (${errs.join(' | ')})`)
await br.close()
console.log(fails ? `RESULT FAIL (${fails})` : 'RESULT PASS')
process.exit(fails ? 1 : 0)
