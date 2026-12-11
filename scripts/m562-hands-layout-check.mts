// M562: /shimmer/dev/hands with ACTIONS open fits the screen at 1280x800 and 1920x1080: every Actions control (chips, play,
// step, scrub, keys, + Key / arrows / Delete, every key slider, ease, Copy / Reset action) is reachable inside the viewport
// (scrolled into its own column if need be), nothing sticks out sideways, the page never scrolls horizontally, and the 3D
// view keeps a usable width. Shots of each. Owner-only page: OWNER_KEY.
//   OWNER_KEY=... npx tsx scripts/m562-hands-layout-check.mts [--url https://ather.games] [--out docs/looks/m562-2026-12-11]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m562-2026-12-11')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY; if (!KEY) { console.log('OWNER_KEY not set'); process.exit(2) }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage()
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'load', timeout: 120000 })
let fails = 0
const check = (name: string, c: boolean, detail = '') => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', name, detail) }
for (const [w, h] of [[1280, 800], [1920, 1080]]) {
  await p.setViewport({ width: w, height: h })
  await p.goto(`${url}/shimmer/dev/hands`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!document.querySelector('[data-preview="actions"]') && !!document.querySelector('canvas'), { timeout: 240000 })
  await p.$eval('[data-preview="actions"]', el => (el as HTMLElement).click())   // the ACTIONS tab, as Alex clicks it
  await p.waitForSelector('[data-actions]', { timeout: 30000 }); await new Promise(r => setTimeout(r, 1500))
  await p.$eval('[data-action="rinstick.cast"]', el => (el as HTMLElement).click()); await new Promise(r => setTimeout(r, 800))
  const sels = ['[data-preview="actions"]', '[data-action]', '[data-act="play"]', '[data-act="step"]', '[data-knob="scrub"]', '[data-key="0"]', '[data-act="add"]', '[data-act="up"]', '[data-act="down"]', '[data-act="del"]',
    ...['x', 'y', 'z', 'pitch', 'roll', 'yaw', 'ms', 'hold', 'ease'].map(k => `[data-keyknob="${k}"]`), '[data-act="export"]', '[data-act="reset"]', '[data-act="grip"]']
  const r = await p.evaluate((sels: string[]) => {
    const vw = innerWidth, vh = innerHeight, bad: string[] = []
    for (const s of sels) for (const el of Array.from(document.querySelectorAll(s)) as HTMLElement[]) {
      el.scrollIntoView({ block: 'center', inline: 'nearest' })
      const b = el.getBoundingClientRect(), mx = b.left + b.width / 2, my = b.top + b.height / 2
      const hit = document.elementFromPoint(mx, my)
      const ok = b.width > 0 && b.height > 0 && b.left >= 0 && b.right <= vw + 0.5 && b.top >= 0 && b.bottom <= vh + 0.5 && !!hit && (hit === el || el.contains(hit))
      if (!ok) bad.push(`${s} [${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}]${hit && hit !== el && !el.contains(hit) ? ' covered' : ''}`)
    }
    // nothing in the Actions UI is clipped by its column (the 12-11 bug: the canvas propped the row open and squeezed the
    // columns to half, so sliders and their numbers ran off the column's edge)
    const col = document.querySelector('[data-actions]')!.closest('aside')!.getBoundingClientRect(), clipped: string[] = []
    for (const el of Array.from(document.querySelectorAll('[data-actions] button, [data-actions] input, [data-actions] select, [data-actions] label > span')) as HTMLElement[]) {
      const b = el.getBoundingClientRect(); if (b.left < col.left - 0.5 || b.right > col.right + 0.5) clipped.push(`${el.tagName}${el.dataset.keyknob ? ':' + el.dataset.keyknob : ''} ${Math.round(b.left)}-${Math.round(b.right)}`)
    }
    const asides = (Array.from(document.querySelectorAll('aside')) as HTMLElement[]).map(a => Math.round(a.getBoundingClientRect().width))
    const doc = document.scrollingElement!, canvas = document.querySelector('canvas')!.getBoundingClientRect()
    return { clipped, col: [Math.round(col.left), Math.round(col.right)], asides, bad, hScroll: doc.scrollWidth - vw, vScroll: doc.scrollHeight - vh, canvasW: Math.round(canvas.width), canvasR: Math.round(canvas.right), vw }
  }, sels)
  await p.evaluate(() => { document.querySelector('[data-actions]')?.closest('aside')?.scrollTo(0, 0) })
  check(`${w}: every Actions control is inside the viewport and clickable`, r.bad.length === 0, r.bad.slice(0, 6).join(' | '))
  check(`${w}: nothing in Actions is clipped by its column`, r.clipped.length === 0, `column ${r.col.join('-')}: ${r.clipped.slice(0, 5).join(' | ')}`)
  check(`${w}: no column is squeezed below its 300 px`, r.asides.every(x => x >= 299), `asides ${r.asides.join(', ')} px`)
  check(`${w}: the page does not scroll sideways or down (columns fit)`, r.hScroll <= 0 && r.vScroll <= 0, `extra w ${r.hScroll}, h ${r.vScroll}`)
  check(`${w}: the 3D view keeps at least half the width, inside the screen`, r.canvasW >= w / 2 && r.canvasR <= w + 0.5, `canvas ${r.canvasW} px, right edge ${r.canvasR}`)
  await p.screenshot({ path: `${out}/actions-${w}.jpg`, type: 'jpeg', quality: 80 })
}
check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '))
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
