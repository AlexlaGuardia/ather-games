// M562: /shimmer/dev/hands with ACTIONS open fits the screen at 1280x800 and 1920x1080: every Actions control (chips, play,
// step, scrub, keys, + Key / arrows / Delete, every key slider, ease, Copy / Reset action) is reachable inside the viewport
// (scrolled into its own column if need be), nothing sticks out sideways, the page never scrolls horizontally, and the 3D
// view keeps a usable width. Shots of each. Owner-only page: OWNER_KEY.
// M562 s3 (Alex 12-12: "if i click rinnstick or run, why are the Rest sliders there.. and then if i touch the rest slider it jumps
// to the Rest tab"): per TAB, only that tab's slider groups render ((1) where the hands sit, (2) that action's own), moving ANY
// of its sliders keeps the tab, the rinstick grip sliders exist exactly ONCE across every tab and action (Actions, a rinstick
// action), and there is no separate Rinstick tab. One shot per tab (--tabs-out).
//   OWNER_KEY=... npx tsx scripts/m562-hands-layout-check.mts [--url https://ather.games] [--out docs/looks/m562-2026-12-11] [--tabs-out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m562-2026-12-11'), tabsOut = flag('--tabs-out', 'docs/looks/m562-s3-2026-12-12')
mkdirSync(out, { recursive: true }); mkdirSync(tabsOut, { recursive: true })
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
    ...['x', 'y', 'z', 'pitch', 'roll', 'yaw', 'ms', 'hold', 'ease'].map(k => `[data-keyknob="${k}"]`), '[data-act="export"]', '[data-act="reset"]',
    ...['X', 'Y', 'Z', 'TILT', 'TURN', 'ROLL', 'LEN'].map(k => `[data-knob="ROD_${k}"]`), '[data-act="grip-reset"]', '[data-act="copy-values"]']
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
// ── M562 s3: per tab, only that tab's groups; a slider keeps the tab; the rinstick grip exactly once ──
// Alex's rule as the spec (12-12): (1) where the hands sit in that action, then (2) what only that action has
const WANT: Record<string, string[]> = { rest: ['rest', 'fingers'], run: ['run', 'stride'], jump: ['jump'], cast: ['cast'], hold: ['hold', 'item', 'fingers'], hidden: [], 'actions:rinstick.cast': ['rod', 'grip', 'fingers'], 'actions:melee.swing': ['fingers'] }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const setRange = (el: any, v: number) => el.evaluate((inp: HTMLInputElement, v: number) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(inp, String(v)); inp.dispatchEvent(new Event('input', { bubbles: true }))
}, v)
for (const [w, h] of [[1280, 800], [1920, 1080]]) {
  await p.setViewport({ width: w, height: h })
  await p.evaluate(() => { localStorage.removeItem('open:hands-tune.v1') })
  await p.goto(`${url}/shimmer/dev/hands`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!document.querySelector('[data-preview="rest"]') && !!document.querySelector('canvas'), { timeout: 240000 })
  const tabs = await p.$$eval('[data-preview]', els => els.map(e => (e as HTMLElement).dataset.preview!))
  check(`${w}: no separate Rinstick tab (its sliders live with the rinstick action)`, !tabs.includes('rod'), tabs.join(','))
  let rodSeen = 0
  for (const leg of Object.keys(WANT)) {
    const [tab, action] = leg.split(':')
    await p.$eval(`[data-preview="${tab}"]`, el => (el as HTMLElement).click()); await sleep(400)
    if (action) { await p.$eval(`[data-action="${action}"]`, el => (el as HTMLElement).click()); await sleep(400) }
    const got = await p.$$eval('[data-group]', els => els.map(e => (e as HTMLElement).dataset.group!))
    check(`${w} ${leg}: only this tab's groups show`, JSON.stringify(got) === JSON.stringify(WANT[leg]), `got [${got.join(',')}] want [${WANT[leg].join(',')}]`)
    rodSeen += await p.$$eval('[data-knob="ROD_TILT"]', els => els.length)
    // every slider of the tab, touched: the tab (and the action) must stay
    const knobs = await p.$$('[data-tab] input[type="range"]'); let moved = 0, jumped = ''
    for (const k of knobs) {
      const [v, mn, mx, st] = await k.evaluate((i: HTMLInputElement) => [+i.value, +i.min, +i.max, +i.step])
      await setRange(k, v + st <= mx ? v + st : v - st); moved++
      const now = await p.evaluate(() => ({ tab: document.querySelector('[data-tab]')?.getAttribute('data-tab'), pressed: (document.querySelector('[data-preview][aria-pressed="true"]') as HTMLElement | null)?.dataset.preview, groups: Array.from(document.querySelectorAll('[data-group]')).map(e => (e as HTMLElement).dataset.group).join(',') }))
      if (now.tab !== tab || now.pressed !== tab || now.groups !== WANT[leg].join(',')) { jumped = `${await k.evaluate((i: HTMLInputElement) => i.dataset.knob ?? i.dataset.keyknob)} -> ${now.tab}/${now.pressed} [${now.groups}]`; break }
    }
    if (moved || WANT[leg].length) check(`${w} ${leg}: moving any of its ${moved} sliders keeps the tab`, !jumped && moved > 0, jumped || `${moved} moved`)
    await p.evaluate(() => { document.querySelector('aside')?.scrollTo(0, 0) })
    if (w === 1280) await p.screenshot({ path: `${tabsOut}/tab-${leg.replace(':', '-').replace('.', '-')}.jpg`, type: 'jpeg', quality: 80 })
  }
  check(`${w}: the rinstick grip sliders exist exactly once (all tabs + actions)`, rodSeen === 1, `ROD_TILT seen ${rodSeen}x`)
  const copyAll = await p.$$eval('[data-act="copy-values"]', els => els.length)
  check(`${w}: Copy values is there`, copyAll === 1)
  await p.evaluate(() => { localStorage.removeItem('open:hands-tune.v1'); localStorage.removeItem('open:hands-actions.v1') })
}
check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '))
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
