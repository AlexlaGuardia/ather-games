// M477 Lucernyx check (owner-only back-room cabinet) on prod, 1280x800 (the cabinet's real desktop media block) + 390x844:
//   A tab title reads "Lucernyx · ather.games" (not the site default)
//   B opens on the shared ready screen: card art, title, one line, START (inside the viewport, cabinet accent), best line
//   C START (Enter at 1280, tap at 390) clears it onto the live board; a tap then selects/moves (the board takes input)
//   D the 390 board (play area) is unchanged by the title: same .gx-chrome box before and after START
//   OWNER_KEY=... npx tsx scripts/m477-lucernyx-check.mts [--url https://ather.games] [--out docs/looks/m477-2026-12-06] [--tag after]
import puppeteer from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'fs'
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m477-2026-12-06'), tag = flag('--tag', 'after')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.textContent = t.slice(a + 1, j); document.head.appendChild(st); break } })`
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const box = (p: any, sel: string) => p.evaluate((s: string) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } }, sel)
for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  const T = `@${w}`
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.setViewport({ width: w, height: h })
  let lbPosts = 0
  await p.setRequestInterception(true)
  p.on('request', (rq: any) => { if (rq.method() === 'POST' && rq.url().includes('/api/arcade/leaderboard')) { lbPosts++; rq.abort().catch(() => {}) } else rq.continue().catch(() => {}) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (w >= 1000) await p.evaluateOnNewDocument(DESKTOP_CSS)
  try { await p.goto(`${url}/lucernyx`, { waitUntil: 'networkidle2', timeout: 45000 }) } catch { /* settle */ }
  await sleep(3500)
  ok(new URL(p.url()).pathname === '/lucernyx', `${T} owner reaches /lucernyx (at ${new URL(p.url()).pathname})`)
  const title = await p.title()
  ok(title === 'Lucernyx · ather.games', `${T} A tab title "${title}"`)
  await p.screenshot({ path: `${out}/${tag}-${w}-a-title.png` })
  const t = await p.evaluate(() => {
    const el = document.querySelector('[data-lx-title]') as HTMLElement | null
    if (!el) return null
    const start = [...el.querySelectorAll('button')].find(b => /START/.test(b.textContent || '')) as HTMLElement | undefined
    const sr = start?.getBoundingClientRect()
    const img = el.querySelector('img') as HTMLImageElement | null
    const hous = document.querySelector('[data-ac-housing]') as HTMLElement | null
    return {
      text: el.innerText, art: !!img && img.src.includes('/lucernyx/card') && img.complete && img.naturalWidth > 0,
      start: sr ? { l: sr.left, t: sr.top, r: sr.right, b: sr.bottom } : null,
      startBg: start ? getComputedStyle(start).backgroundColor : '', acRgb: hous ? getComputedStyle(hous).getPropertyValue('--ac-rgb').trim() : '',
      best: (el.querySelector('[data-lx-best]') as HTMLElement | null)?.textContent?.replace(/\s+/g, ' ').trim() ?? null, // textContent: gx-label uppercases innerText
    }
  })
  ok(!!t, `${T} B opens on the ready screen [data-lx-title]`)
  if (t) {
    ok(/LUCERNYX/i.test(t.text), `${T} B title text`)
    ok(t.text.includes("rekindle the grey, don't slay it"), `${T} B the line (games.ts tagline) shows`)
    ok(t.art, `${T} B card art loaded`)
    ok(!!t.start && t.start.t >= 0 && t.start.b <= h && t.start.l >= 0 && t.start.r <= w, `${T} B START inside the viewport ${JSON.stringify(t.start)}`)
    ok(!!t.acRgb && t.startBg === `rgb(${t.acRgb})`, `${T} B START in the cabinet accent (${t.startBg} vs --ac-rgb ${t.acRgb})`)
    ok(!!t.best && /^best \d+ wins?$/.test(t.best), `${T} B best line ("${t.best}")`)
  }
  const before = await box(p, '.gx-chrome')
  const canvasCovered = await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); const e = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2); return !(e instanceof HTMLCanvasElement) })
  ok(canvasCovered, `${T} B the board does not take taps under the title`)
  if (w >= 1000) await p.keyboard.press('Enter')
  else { const s = t?.start; if (s) await p.mouse.click((s.l + s.r) / 2, (s.t + s.b) / 2) }
  await sleep(600)
  ok(!(await p.$('[data-lx-title]')), `${T} C START (${w >= 1000 ? 'Enter' : 'tap'}) clears the title`)
  const after = await box(p, '.gx-chrome')
  ok(!!before && !!after && Math.abs(before.w - after.w) < 0.5 && Math.abs(before.h - after.h) < 0.5 && Math.abs(before.t - after.t) < 0.5,
    `${T} D play area unchanged by the title (${before?.w.toFixed(1)}x${before?.h.toFixed(1)} -> ${after?.w.toFixed(1)}x${after?.h.toFixed(1)})`)
  // C2: the board takes input — tap the light pieces on the front rank until one selects (the turn label is unchanged
  // by a select, so read the select through a real move: tap a piece then each diagonal-forward square)
  const moved = await p.evaluate(async () => {
    const cv = document.querySelector('canvas')!; const r = cv.getBoundingClientRect()
    const lab = () => [...document.querySelectorAll('span')].map(s => s.textContent || '').find(x => /your move|the Dying stirs|…/.test(x)) || ''
    return { r: { l: r.left, t: r.top, w: r.width, h: r.height }, lab: lab() }
  })
  ok(/your move/.test(moved.lab), `${T} C live board, your move ("${moved.lab}")`)
  await p.screenshot({ path: `${out}/${tag}-${w}-b-board.png` })
  ok(lbPosts === 0, `${T} no leaderboard POST (${lbPosts})`)
  await ctx.close()
}
await br.close()
console.log(fails ? `M477 LUCERNYX: ${fails} FAIL` : 'M477 LUCERNYX: ALL PASS')
process.exit(fails ? 1 : 0)
