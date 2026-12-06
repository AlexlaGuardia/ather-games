// M477 probe: the PHONE (390x844) play area of Rekindle + Vault in a LIVE run on prod, per view, so the m462 390 leg's
// ready-view number can be told apart from the real playfield. Read-only: aborts every leaderboard POST.
//   npx tsx scripts/m477-play390-probe.mts [--url https://ather.games] [--out docs/looks/m477-2026-12-06]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m477-2026-12-06')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
// the same reading m462 takes (largest canvas / svg / .gx-chrome), plus the canvas itself and the housing box
const measure = (p: any) => p.evaluate(() => {
  let area = 0, big = ''
  for (const c of document.querySelectorAll('canvas, svg, .gx-chrome')) { const b = c.getBoundingClientRect(); if (b.width * b.height > area) { area = b.width * b.height; big = `${c.tagName.toLowerCase()} ${b.width.toFixed(1)}x${b.height.toFixed(1)}` } }
  const cv = document.querySelector('canvas')?.getBoundingClientRect()
  const h = document.querySelector('[data-ac-housing]')?.getBoundingClientRect()
  return { area: Math.round(area), big, canvas: cv ? `${cv.width.toFixed(1)}x${cv.height.toFixed(1)} @${cv.left.toFixed(0)},${cv.top.toFixed(0)}` : '-', housing: h ? `${h.left.toFixed(0)},${h.top.toFixed(0)} ${h.width.toFixed(0)}x${h.height.toFixed(0)}` : '-' }
})
const click = (p: any, re: string) => p.evaluate((s: string) => { const b = [...document.querySelectorAll('button')].find(x => new RegExp(s, 'i').test((x.textContent || '').trim())) as HTMLElement | undefined; b?.click(); return !!b }, re)
async function open(path: string) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  await p.setViewport({ width: 390, height: 844 })
  await p.setRequestInterception(true)
  p.on('request', (rq: any) => { if (rq.method() === 'POST' && rq.url().includes('/api/arcade/leaderboard')) rq.abort().catch(() => {}); else rq.continue().catch(() => {}) })
  try { await p.goto(url + path, { waitUntil: 'networkidle2', timeout: 45000 }) } catch { /* settle */ }
  await sleep(4000)
  return { ctx, p }
}
const line = (tag: string, r: any) => console.log(`${tag.padEnd(28)} m462-area ${String(r.area).padStart(6)} (${r.big})  canvas ${r.canvas}  housing ${r.housing}`)
{ // Rekindle: title -> START (network map) -> the map's daily machine (play); and endless from the title
  const { ctx, p } = await open('/rekindle')
  line('rekindle title', await measure(p)); await p.screenshot({ path: `${out}/390-rekindle-a-title.png` })
  await click(p, 'START'); await sleep(800)
  line('rekindle map (old ready)', await measure(p)); await p.screenshot({ path: `${out}/390-rekindle-b-map.png` })
  await click(p, 'daily'); await sleep(1200)
  line('rekindle PLAY daily', await measure(p)); await p.screenshot({ path: `${out}/390-rekindle-c-play.png` })
  await ctx.close()
}
{ // Vault: title -> daily chip -> START -> live run
  const { ctx, p } = await open('/vault')
  line('vault title', await measure(p)); await p.screenshot({ path: `${out}/390-vault-a-title.png` })
  await click(p, '^daily #'); await sleep(400); await click(p, 'START'); await sleep(900)
  line('vault PLAY daily', await measure(p)); await p.screenshot({ path: `${out}/390-vault-b-play.png` })
  await ctx.close()
}
await br.close()
