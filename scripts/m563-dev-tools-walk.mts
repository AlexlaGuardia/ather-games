// M563 audit (READ-ONLY walk): open each owner/dev tool on prod as the owner, click its tab-ish buttons once, and record
// page errors, console errors, failed requests, sideways/down overflow, controls off-screen or clipped, tiny or unlabeled
// buttons, and buttons whose click changed nothing (dead?). EVERY non-GET request to the site is ABORTED (logged), so no
// editor can save; the browser context is fresh (no real storage touched). Shots per page into --out.
//   OWNER_KEY=... npx tsx scripts/m563-dev-tools-walk.mts --pages /shimmer/dev/sky,/shimmer/dev?mode=spirits [--w 1280 --h 800] [--clicks 20]
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m563-2026-12-11')
const W = +flag('--w', '1280'), H = +flag('--h', '800'), MAXC = +flag('--clicks', '20'), tag = flag('--tag', 'walk')
const pages = flag('--pages', '').split(',').filter(Boolean)
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY; if (!KEY) { console.log('OWNER_KEY not set'); process.exit(2) }
const DANGER = /save|deploy|delete|remove|reset|clear|forget|grant|lend|take back|publish|commit|write|bake|export|import|upload|apply|wipe|exit|sign|log ?out|buy|sell|overwrite|revert|discard|copy|download|record|undo|redo|restore|push|sync|new |create|add|rename|duplicate|kill|later|keep|vote|approve|reject|yes|no|pick|choose|like|love|play in game|ship|retire|drop|lock|claim|send|force|birth|rune|\+|×|✕/i
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage()
await p.setViewport({ width: W, height: H })
await p.evaluateOnNewDocument('window.__name = (f) => f')
let errs: string[] = [], cons: string[] = [], failed: string[] = [], blocked: string[] = []
p.on('pageerror', e => errs.push(String(e).slice(0, 220)))
p.on('console', m => { if (m.type() === 'error') cons.push(m.text().slice(0, 220)) })
p.on('requestfailed', r => { const f = r.failure()?.errorText ?? ''; if (!/ERR_ABORTED|ERR_FAILED/.test(f) || !blocked.includes(r.url())) failed.push(`${r.method()} ${r.url().replace(url, '').slice(0, 120)} ${f}`) })
p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(url)) failed.push(`${r.status()} ${r.request().method()} ${r.url().replace(url, '').slice(0, 120)}`) })
await p.setRequestInterception(true)
p.on('request', r => { if (r.method() !== 'GET' && r.method() !== 'HEAD' && r.method() !== 'OPTIONS' && r.url().startsWith(url)) { blocked.push(r.url()); r.abort() } else r.continue() })
await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const report: any[] = []
const measure = () => p.evaluate(() => {
  const vw = innerWidth, vh = innerHeight, doc = document.scrollingElement!
  const vis = (el: Element) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }
  const ctrls = (Array.from(document.querySelectorAll('button, input, select, textarea, a[href]')) as HTMLElement[]).filter(vis)
  const off: string[] = [], clipped: string[] = [], tiny: string[] = [], unlabeled: number[] = []
  const label = (el: HTMLElement) => (el.innerText || (el as any).value || el.getAttribute('aria-label') || el.title || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 30)
  for (const el of ctrls) {
    const b = el.getBoundingClientRect()
    if (b.right > vw + 1 || b.left < -1) off.push(`${el.tagName}:${label(el)} x${Math.round(b.left)}-${Math.round(b.right)}`)
    // clipped by an overflow-hidden ancestor (not a scroller)
    let a = el.parentElement
    while (a && a !== document.body) { const s = getComputedStyle(a); if (/hidden|clip/.test(s.overflowX + s.overflowY)) { const r = a.getBoundingClientRect(); if (b.right > r.right + 1 || b.left < r.left - 1 || b.bottom > r.bottom + 1 || b.top < r.top - 1) { if (b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom) clipped.push(`${el.tagName}:${label(el)}`); } break } a = a.parentElement }
    if (el.tagName === 'BUTTON' && (b.width < 18 || b.height < 16)) tiny.push(`${label(el) || '?'} ${Math.round(b.width)}x${Math.round(b.height)}`)
    if (el.tagName === 'BUTTON' && !label(el)) unlabeled.push(1)
  }
  // text cut off inside a box that hides overflow
  let cut = 0; const cutEx: string[] = []
  for (const el of Array.from(document.querySelectorAll('body *')) as HTMLElement[]) { if (el.children.length || !el.innerText?.trim()) continue; const s = getComputedStyle(el); if (/hidden|clip/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 2 && s.textOverflow !== 'ellipsis') { cut++; if (cutEx.length < 4) cutEx.push(el.innerText.trim().slice(0, 24)) } }
  const canv = (Array.from(document.querySelectorAll('canvas')) as HTMLCanvasElement[]).filter(vis).map(c => { const b = c.getBoundingClientRect(); return `${Math.round(b.width)}x${Math.round(b.height)}` })
  return { hScroll: doc.scrollWidth - vw, vScroll: doc.scrollHeight - vh, nCtrl: ctrls.length, off, clipped, tiny, unlabeled: unlabeled.length, cut, cutEx, canv, h1: (document.querySelector('h1,h2')?.textContent ?? '').trim().slice(0, 60), bodyLen: document.body.innerText.length }
})
const domSig = () => p.evaluate(() => document.body.innerHTML.length + ':' + document.body.innerText.length)
const slug = (s: string) => s.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').slice(0, 50)
for (const path of pages) {
  errs = []; cons = []; failed = []; blocked = []
  const t0 = Date.now(); let loadErr = ''
  try { await p.goto(`${url}${path}`, { waitUntil: 'load', timeout: 150000 }) } catch (e) { loadErr = String(e).slice(0, 120) }
  await sleep(6000)
  const first = await measure()
  const name = slug(path) + (W !== 1280 ? `-${W}` : '')
  await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 70 })
  // the tab-ish buttons: short labels, not a save/destructive verb; clicked once each, page restored by re-measure only
  const btns: string[] = await p.evaluate((dsrc: string) => { const D = new RegExp(dsrc, 'i'); const seen = new Set<string>(); const outB: string[] = []
    for (const b of Array.from(document.querySelectorAll('button')) as HTMLButtonElement[]) { const t = (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' '); const r = b.getBoundingClientRect(); if (!t || t.length > 24 || D.test(t) || b.disabled || r.width === 0 || seen.has(t)) continue; seen.add(t); outB.push(t) } return outB }, DANGER.source)
  const clicks: any[] = []; const dead: string[] = []
  for (const t of btns.slice(0, MAXC)) {
    const e0 = errs.length, before = await domSig()
    const ok = await p.evaluate((t: string) => { const b = (Array.from(document.querySelectorAll('button')) as HTMLButtonElement[]).find(x => (x.innerText || x.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ') === t); if (!b) return false; b.click(); return true }, t)
    if (!ok) continue
    await sleep(900)
    const after = await domSig(), m = await measure()
    if (after === before) dead.push(t)
    if (errs.length > e0 || m.hScroll > 0 || m.off.length) clicks.push({ t, newErr: errs.slice(e0), hScroll: m.hScroll, off: m.off.slice(0, 3) })
    if (errs.length > e0 || m.off.length || m.hScroll > 0) await p.screenshot({ path: `${out}/${name}--${slug(t)}.jpg`, type: 'jpeg', quality: 70 })
  }
  const end = await measure()
  const rec = { path, W, loadMs: Date.now() - t0, loadErr, first, end: { hScroll: end.hScroll, off: end.off.slice(0, 5) }, buttons: btns.length, clicked: Math.min(btns.length, MAXC), btnNames: btns.slice(0, MAXC), dead, clickIssues: clicks, errs: [...new Set(errs)].slice(0, 5), cons: [...new Set(cons)].slice(0, 5), failed: [...new Set(failed)].slice(0, 6), blocked: [...new Set(blocked.map(u => u.replace(url, '')))].slice(0, 5) }
  report.push(rec)
  console.log(JSON.stringify(rec))
}
writeFileSync(`${out}/walk-${tag}.json`, JSON.stringify(report, null, 1))
await br.close(); process.exit(0)
