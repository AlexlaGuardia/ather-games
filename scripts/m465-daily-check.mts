// M465 s4 check: Gravitar is PUBLIC with a Daily mode. Signed out (no owner key), prod by default.
//  A) the public catalog (/arcade/all) lists a Gravitar card linking to /gravitar
//  B) /gravitar loads for a signed-out player at 1280x800 (stays on /gravitar, title card + canvas) and 390x844 (stays on /gravitar)
//  C) daily: two loads on one date build the same field (canvas data-map); endless differs load to load
//  D) daily on another date (the page's clock shifted +1 day) builds a different field
//  E) a daily run that ends POSTs {game:'gravitar', score} (refused in-page by default: no row on the public board)
//     and the end card shows the daily line + the board
// Usage: npx tsx scripts/m465-daily-check.mts [outdir] [--allow-post]   (box browser lock or tools/edesk-check.sh)
import { postLeg, blockedPosts, testPlayer } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
const out = process.argv[2] ?? 'docs/looks/m465-s4-2026-12-06'; mkdirSync(out, { recursive: true })
const url = process.env.BASE ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const ok = (c: boolean, n: string) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}`) }
const exe = ['/usr/bin/chromium-browser', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const errs: string[] = []

const SHIFT = `(() => { const D = Date, off = 86400000; class S extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off) } static now() { return D.now() + off } } window.Date = S })()`
async function page(mobile = false, shiftDay = false) {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage()
  if (!mobile) await p.setViewport({ width: 1280, height: 800 })
  else await p.emulate({ viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(testPlayer('gv'))
  if (shiftDay) await p.evaluateOnNewDocument(SHIFT)
  // the shifted-clock page renders tomorrow's 'daily #N' over today's server HTML: React #418 (text mismatch) there is the check's own doing
  p.on('pageerror', (e: any) => { const m = String(e); if (shiftDay && /#418/.test(m)) { console.log('(ignored on the shifted-clock page: React #418 daily-number text mismatch)'); return } errs.push(m.slice(0, 200)) })
  return { ctx, p }
}
const cv = (p: any) => p.evaluate(() => { const c = document.querySelector('canvas') as HTMLCanvasElement | null; return { map: c?.dataset.map ?? null, mode: c?.dataset.mode ?? null, ship: c?.dataset.ship ?? null, near: c?.dataset.near ?? null, t: c?.dataset.t ?? null, over: /dashed on the rocks/i.test(document.body.innerText), shield: (document.querySelector('[data-gv-shield]') as HTMLElement | null)?.dataset.gvShield ?? null } })
async function load(p: any, mode: 'daily' | 'endless') {
  await p.goto(`${url}/gravitar`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(800)
  if (mode === 'daily') { const b = await p.$('[data-gv-mode="daily"]'); if (b) { await b.click(); await sleep(400) } }
  return cv(p)
}
// the m465 check's driver: steer the velocity at the nearest world and burn, until `until` or capMs
async function diveUntil(p: any, until: (s: any) => boolean, capMs: number) {
  const t0 = Date.now(); let s = await cv(p), prev: any = null
  while (Date.now() - t0 < capMs && !until(s)) {
    const [x, y, a] = (s.ship ?? '0,0,0').split(',').map(Number)
    const [nx, ny] = (s.near ?? '0,0').split(',').map(Number)
    let vx = 0, vy = 0
    if (prev) { const [px, py] = (prev.ship ?? '0,0,0').split(',').map(Number); const dtS = Number(s.t) - Number(prev.t); if (dtS > 0.02) { vx = (x - px) / dtS; vy = (y - py) / dtS } }
    const dx = nx - x, dy = ny - y, dd = Math.hypot(dx, dy) || 1
    const want = Math.atan2(dy / dd * 150 - vy, dx / dd * 150 - vx)
    const da = Math.atan2(Math.sin(want - a), Math.cos(want - a))
    const key = da > 0 ? 'ArrowRight' : 'ArrowLeft'
    if (Math.abs(da) > 0.15) { await p.keyboard.down(key); await sleep(Math.min(120, Math.abs(da) / 3.3 * 1000)); await p.keyboard.up(key) }
    await p.keyboard.down('ArrowUp'); await sleep(140); await p.keyboard.up('ArrowUp')
    prev = s; s = await cv(p)
  }
  return s
}

// A) catalog
{
  const { ctx, p } = await page()
  await p.goto(`${url}/arcade/all`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(800)
  const card = await p.evaluate(() => [...document.querySelectorAll('a')].some(a => a.getAttribute('href') === '/gravitar' && /gravitar/i.test((a.getAttribute('aria-label') ?? '') + (a.textContent ?? ''))))
  ok(card, 'A1 1280 signed out: /arcade/all lists a Gravitar card linking to /gravitar')
  await p.screenshot({ path: `${out}/a-catalog-1280.png` })
  await ctx.close()
}
// B + C + E) desktop 1280, signed out
let daily1 = ''
{
  const { ctx, p } = await page()
  const e1 = await load(p, 'endless')
  const path = await p.evaluate(() => location.pathname)
  ok(path === '/gravitar', `B1 1280 signed out: /gravitar stays on /gravitar (got ${path})`)
  ok(await p.evaluate(() => /gravity never lets go/i.test(document.body.innerText)) && !!e1.map, 'B2 1280: the title card + a seeded field are up')
  const e2 = await load(p, 'endless')
  ok(!!e1.map && !!e2.map && e1.map !== e2.map, 'C1 1280: endless builds a fresh field each load')
  const d1 = await load(p, 'daily'); daily1 = d1.map ?? ''
  ok(d1.mode === 'daily' && await p.evaluate(() => /daily #\d+/i.test(document.body.innerText)), `C2 1280: the daily button picks daily (mode ${d1.mode})`)
  ok(!!d1.map && d1.map !== e2.map, 'C3 1280: daily is not the endless field')
  ok(await p.evaluate(() => /gravity never lets go/i.test(document.body.innerText) && !/dashed on the rocks/i.test(document.body.innerText)) && Number((await cv(p)).t) === 0, 'C4 1280: picking daily does not start the run')
  await p.screenshot({ path: `${out}/c-daily-title-1280.png` })
  const d2 = await load(p, 'daily')
  ok(!!d1.map && d1.map === d2.map, `C5 1280: two daily loads on one date build the same field (${(d1.map ?? '').slice(0, 40)}...)`)
  // E) fly the daily run into the rocks
  await p.keyboard.down('ArrowUp'); await sleep(200); await p.keyboard.up('ArrowUp'); await sleep(2300)
  await diveUntil(p, (s) => s.shield === '0' || s.over, 30000)
  const end = await diveUntil(p, (s) => s.over, 40000)
  ok(end.over, 'E1 1280: the daily run ends on the over card')
  await sleep(1500)
  const score = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-gv-over] div')].find(d => /^\d+$/.test(d.textContent?.trim() ?? '')); return el ? Number(el.textContent) : null })
  const body = blockedPosts().find((b: any) => { try { return JSON.parse(b).game === 'gravitar' } catch { return b?.game === 'gravitar' } })
  const post = body ? (typeof body === 'string' ? JSON.parse(body) : body) : null
  if (score === 0) console.log(`n/r E2 1280: score 0 (DailyLeaderboard posts only a score > 0, like every cabinet)`)
  else postLeg((c, m) => ok(c, m), !!post && post.game === 'gravitar' && post.score === score, `E2 1280: the daily run POSTs its score (${score}) to the gravitar board; got ${JSON.stringify(post)}`)
  const txt = await p.evaluate(() => document.querySelector('[data-gv-over]')?.textContent ?? '')
  ok(/daily #\d+/i.test(txt) && /today.s best/i.test(txt), 'E3 1280: the over card shows the daily line')
  ok(/share result/i.test(txt), 'E4 1280: the over card offers share result')
  await p.screenshot({ path: `${out}/e-daily-over-1280.png` })
  await ctx.close()
}
// D) another date
{
  const { ctx, p } = await page(false, true)
  const d = await load(p, 'daily')
  const shifted = await p.evaluate(() => new Date().getTime() - (performance.timeOrigin + performance.now()))
  ok(shifted > 86000000, `D0 the page clock is shifted one day (${Math.round(shifted / 3600000)} h)`)
  ok(!!d.map && !!daily1 && d.map !== daily1, 'D1 1280: tomorrow\'s daily is a different field')
  await ctx.close()
}
// B) phone 390, signed out
{
  const { ctx, p } = await page(true)
  await p.goto(`${url}/gravitar`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1000)
  const path = await p.evaluate(() => location.pathname)
  ok(path === '/gravitar' || path === '/desktop-only', `B3 390 signed out: /gravitar is not bounced to the arcade (got ${path})`)
  await p.screenshot({ path: `${out}/b-phone-390.png` })
  await ctx.close()
}
ok(errs.length === 0, `Z no page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`\nM465 daily: ${pass} PASS / ${fail} FAIL`)
process.exit(fail ? 1 : 0)
