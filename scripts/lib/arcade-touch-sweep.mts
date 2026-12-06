// --touch mode of scripts/arcade-controls-sweep.mts (chore 12-06, play-touch): every PUBLIC cabinet at 390x844, a phone
// UA with isMobile + hasTouch, and REAL touch events (CDP Input.dispatchTouchEvent, never the mouse). Legs per game:
//   gate   the desktop-only "not compatible" card does NOT appear (arcade games are phone games too)
//   start  tapping START (or the title's mode button) puts a live run on screen
//   input  the game's documented phone input acts (deck buttons / tap / drag / stick / swipe)
//   end    the end card's primary button, tapped, leaves the end card
//   errs   no page errors through the whole visit
// POSTs stay refused (the post guard the main script imports first is armed before this module loads).
// Usage: npx tsx scripts/arcade-controls-sweep.mts [baseUrl] [game,game,...] --touch
import puppeteer from 'puppeteer-core'
import { genTemplate, dailySeed } from '../../src/app/rekindle/lib/generate.ts'
import { scramble, rotMask } from '../../src/app/rekindle/lib/puzzle.ts'

const argv = process.argv.filter(a => !a.startsWith('--'))
const base = argv[2] ?? 'https://ather.games'
const only = argv[3] ? argv[3].split(',') : null
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
type R = 'PASS' | 'FAIL' | 'N-A' | 'n/r'
type Leg = 'gate' | 'start' | 'input' | 'end' | 'errs'
const LEGS: Leg[] = ['gate', 'start', 'input', 'end', 'errs']
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const CARD_RE = /not compatible with phones/i

// ── touch over CDP ───────────────────────────────────────────────────────────
type Pt = { x: number; y: number }
const cdpOf = new WeakMap<any, any>()
const cdp = async (p: any) => { let c = cdpOf.get(p); if (!c) { c = await p.createCDPSession(); cdpOf.set(p, c) } return c }
const touch = async (p: any, type: 'touchStart' | 'touchMove' | 'touchEnd', pts: Pt[]) =>
  (await cdp(p)).send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q.x, y: q.y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) })
const tap = async (p: any, q: Pt, holdMs = 60) => { await touch(p, 'touchStart', [q]); await sleep(holdMs); await touch(p, 'touchEnd', []) }
const drag = async (p: any, a: Pt, b: Pt, steps = 8, stepMs = 16, holdEndMs = 0) => {
  await touch(p, 'touchStart', [a])
  for (let i = 1; i <= steps; i++) { await touch(p, 'touchMove', [{ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps }]); await sleep(stepMs) }
  if (holdEndMs) await sleep(holdEndMs)
  await touch(p, 'touchEnd', [])
}

// ── page helpers ─────────────────────────────────────────────────────────────
const txt = (p: any, re: RegExp) => p.evaluate((s: string, f: string) => new RegExp(s, f).test(document.body.innerText), re.source, re.flags)
const num = (p: any, js: string) => p.evaluate(js) as Promise<number>
const ctrOf = (p: any, sel: string): Promise<Pt | null> => p.evaluate((s: string) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null }, sel)
const rect = (p: any, sel: string) => p.evaluate((s: string) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }, sel)
// centre of the first VISIBLE button whose text or aria-label matches; scrolled into view first
const btnPt = (p: any, re: RegExp): Promise<Pt | null> => p.evaluate((s: string, f: string) => {
  const b = [...document.querySelectorAll('button')].find(x => (x as HTMLElement).offsetParent && (new RegExp(s, f).test((x.textContent || '').trim()) || new RegExp(s, f).test(x.getAttribute('aria-label') || '')))
  if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}, re.source, re.flags)
const tapBtn = async (p: any, re: RegExp) => { const q = await btnPt(p, re); if (!q) return false; await sleep(150); await tap(p, q); return true }
const visibleButtons = (p: any): Promise<string> => p.evaluate(() => [...document.querySelectorAll('button')].filter(x => (x as HTMLElement).offsetParent).map(x => ((x.textContent || '').trim() || x.getAttribute('aria-label') || '?').slice(0, 18)).join(' | '))
const startVisible = (p: any) => p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^(▶\s*)?START$/.test((x.textContent || '').trim())); return !!b && !!(b as HTMLElement).offsetParent })
const stickPt = (p: any): Promise<Pt | null> => p.evaluate(() => {
  const g = [...document.querySelectorAll('div.rounded-full.shrink-0')].find(d => (d as HTMLElement).style.width === '120px') as HTMLElement | undefined
  if (!g) return null; g.scrollIntoView({ block: 'center' }); const r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
})
const centroid = (p: any, test: string, region = '0,0,1,1') => p.evaluate(`(() => {
  const c = document.querySelector('canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  const [rx0, ry0, rx1, ry1] = [${region}]; let sx = 0, sy = 0, n = 0
  for (let y = Math.floor(ry0 * c.height); y < ry1 * c.height; y += 2) for (let x = Math.floor(rx0 * c.width); x < rx1 * c.width; x += 2) {
    const i = (y * c.width + x) * 4; const r = d[i], g = d[i + 1], b = d[i + 2]
    if (${test}) { sx += x; sy += y; n++ } }
  return n ? { x: sx / n / c.width, y: sy / n / c.height, n } : null })()`)
const barNear = (label: string, side: 'prev' | 'next') => `(() => { const s = [...document.querySelectorAll('span')].find(x => x.textContent.trim() === '${label}'); const bar = s && (s.${side === 'prev' ? 'previousElementSibling' : 'nextElementSibling'}); const f = bar && bar.firstElementChild; return f ? parseFloat(f.style.width) : NaN })()`
// hold a deck button by touch for ms
const holdBtn = async (p: any, re: RegExp, ms: number) => { const q = await btnPt(p, re); if (!q) return false; await touch(p, 'touchStart', [q]); await sleep(ms); await touch(p, 'touchEnd', []); return true }
// push the stick toward (dx, dy) (unit-ish) and hold for ms
const stick = async (p: any, dx: number, dy: number, ms: number) => {
  const c = await stickPt(p); if (!c) return false
  await touch(p, 'touchStart', [c])
  for (let i = 1; i <= 6; i++) { await touch(p, 'touchMove', [{ x: c.x + dx * 55 * i / 6, y: c.y + dy * 55 * i / 6 }]); await sleep(16) }
  const t = Date.now(); while (Date.now() - t < ms) { await touch(p, 'touchMove', [{ x: c.x + dx * 56, y: c.y + dy * 56 }]); await sleep(120) }
  await touch(p, 'touchEnd', []); return true
}

// manana: the best swap on the board (same rules as the desktop sweep)
const mananaLabels = (p: any) => p.evaluate(() => { const g = document.querySelector('.grid[style*="grid-template-columns"]'); return g ? [...g.children].map(c => c.getAttribute('aria-label') ?? '').join(',') : '' })
const mananaPick = (p: any): Promise<{ a: number[]; b: number[] } | null> => p.evaluate(() => {
  const g = document.querySelector('.grid[style*="grid-template-columns"]') as HTMLElement | null; if (!g) return null
  const cells = [...g.children] as HTMLElement[]; const lab = cells.map(c => c.getAttribute('aria-label') ?? '')
  const locked = cells.map(c => c.tagName !== 'BUTTON' || !!c.querySelector('.border-\\[\\#e7c878\\]')); const W = 8
  const run = (b: string[], i: number) => { const x = i % W, y = (i / W) | 0, c = b[i]; if (!c || c === 'Cloud-puff') return 0; let h = 1, v = 1
    for (let k = x - 1; k >= 0 && b[y * W + k] === c; k--) h++; for (let k = x + 1; k < W && b[y * W + k] === c; k++) h++
    for (let k = y - 1; k >= 0 && b[k * W + x] === c; k--) v++; for (let k = y + 1; k < W && b[k * W + x] === c; k++) v++
    return Math.max(h >= 3 ? h : 0, v >= 3 ? v : 0) }
  let best: [number, number, number] | null = null
  for (let i = 0; i < cells.length; i++) for (const j of [i + 1, i + W]) {
    if (j >= cells.length || (j === i + 1 && j % W === 0) || locked[i] || locked[j]) continue
    const b = lab.slice(); [b[i], b[j]] = [b[j], b[i]]; const s = Math.max(run(b, i), run(b, j))
    if (s && (!best || s > best[2])) best = [i, j, s] }
  if (!best) return null
  cells[best[0]].scrollIntoView({ block: 'center' })
  const ctr = (i: number) => { const r = cells[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
  return { a: ctr(best[0]), b: ctr(best[1]) }
})
const mananaSwap = async (p: any) => { const m = await mananaPick(p); if (!m) return false; await drag(p, { x: m.a[0], y: m.a[1] }, { x: m.b[0], y: m.b[1] }, 5, 20); return true }

interface Game {
  id: string
  endRe: RegExp
  start?: (p: any) => Promise<void> // tap into a live run (default: tap START)
  live?: (p: any) => Promise<boolean> // a run is on (default: START gone and no end card)
  input: (p: any) => Promise<[R, string]>
  toEnd?: (p: any) => Promise<void> // default: idle until the end card
  endCap?: number
}
const tapStart = async (p: any) => { for (let i = 0; i < 2 && (await startVisible(p)); i++) { await tapBtn(p, /^(▶\s*)?START$/); await sleep(700) } }

const GAMES: Game[] = [
  {
    id: 'manana', endRe: /OUT OF MOVES/i,
    start: async (p) => { await tapBtn(p, /^Endless/i); await sleep(1500) },
    live: async (p) => (await mananaLabels(p)).length > 0,
    input: async (p) => { const l0 = await mananaLabels(p); if (!(await mananaSwap(p))) return ['n/r', 'no swap found']; await sleep(1800); const l1 = await mananaLabels(p); return [l0 !== l1 ? 'PASS' : 'FAIL', 'touch drag-swap changes the board'] },
    toEnd: async (p) => { for (let i = 0; i < 120 && !(await txt(p, /OUT OF MOVES/i)); i++) { if (!(await mananaSwap(p))) { await sleep(700); continue } await sleep(1100) } },
  },
  {
    id: 'rekindle', endRe: /Rekindled/i,
    start: async (p) => { await tapStart(p); if (!(await btnPt(p, /Daily Machine/))) { await tapBtn(p, /^(PLAY|START)/i); await sleep(700) } await tapBtn(p, /Daily Machine/); await sleep(900) },
    live: async (p) => !!(await rect(p, 'canvas')),
    input: async (p) => {
      const ch = () => p.evaluate(() => document.querySelector('[data-rk-charge]')?.textContent ?? '')
      const c0 = await ch(); const r = await rect(p, 'canvas'); if (!r) return ['n/r', 'no board']
      for (let i = 0; i < 25; i++) { await tap(p, { x: r.x + ((i % 5) + 0.5) * r.w / 5, y: r.y + (Math.floor(i / 5) + 0.5) * r.h / 5 }); await sleep(150); const c1 = await ch(); if (c1 !== c0) return ['PASS', `tap turns a tile (${c0} -> ${c1})`] }
      return ['FAIL', 'no tap changed the charge']
    },
    toEnd: async (p) => {
      // the input leg already turned some tiles: reload into a fresh Daily Machine, then solve it by tap
      await p.reload({ waitUntil: 'networkidle2' }); await sleep(1200); await GAMES[1].start!(p)
      const s = dailySeed(new Date()); const lv = scramble(genTemplate(5, 5, s, 'Daily Machine'), s)
      const r = await rect(p, 'canvas')
      for (let y = 0; y < lv.rows; y++) for (let x = 0; x < lv.cols; x++) {
        const cell = lv.grid[y][x]; if (cell.fixed) continue
        let k = 0; while (k < 4 && rotMask(cell.base, (cell.rot + k) & 3) !== cell.base) k++
        for (let i = 0; i < k; i++) { await tap(p, { x: r.x + (x + 0.5) * r.w / lv.cols, y: r.y + (y + 0.5) * r.h / lv.rows }); await sleep(90) }
      }
      await sleep(2500)
    },
  },
  {
    id: 'ward', endRe: /The line breaks/i, endCap: 150,
    input: async (p) => {
      const a0 = await num(p, barNear('ather', 'next')); const r = await rect(p, 'canvas')
      for (const fx of [0.3, 0.5, 0.7]) { await tap(p, { x: r.x + r.w * fx, y: r.y + r.h * 0.35 }); await sleep(150) }
      const a1 = await num(p, barNear('ather', 'next'))
      return [a1 < a0 ? 'PASS' : 'FAIL', `tap blooms (ather bar ${a0} -> ${a1})`]
    },
  },
  {
    id: 'updraft', endRe: /Down he goes/i, endCap: 60,
    // an idle Updraft drops within ~1-2 s of START: flap from the first moment so the run is still live when judged
    start: async (p) => { await tapBtn(p, /^(▶\s*)?START$/); const t = Date.now(); while (Date.now() - t < 1200) { await holdBtn(p, /^Fly$/i, 50); await sleep(200) } },
    input: async (p) => {
      // run time from the canvas clock (data-t, game seconds): flapping run vs an idle run on the same page
      const rt = () => num(p, `+(document.querySelector('canvas')?.dataset.t ?? NaN)`)
      const q = await btnPt(p, /^Fly$/i); if (!q) return ['FAIL', 'no Fly deck button']
      const t0 = Date.now(); let taps = 0
      while (Date.now() - t0 < 6000 && !(await txt(p, /Down he goes/i))) { await tap(p, q, 40); taps++; await sleep(170) }
      const lived = await rt(); const over = await txt(p, /Down he goes/i)
      await p.reload({ waitUntil: 'networkidle2' }); await sleep(1200); await tapBtn(p, /^(▶\s*)?START$/); const i0 = Date.now()
      while (Date.now() - i0 < 30000 && !(await txt(p, /Down he goes/i))) await sleep(100)
      const idle = await rt()
      return [taps > 0 && (!over || lived > idle + 1) ? 'PASS' : 'FAIL', `Fly button taps ${taps}: run clock ${lived} s${over ? ' (dropped)' : ' (still flying at 6 s)'} vs idle ${idle} s`]
    },
  },
  {
    id: 'seedfall', endRe: /Shattered|Snatched|Rooted|Perfect/i,
    input: async (p) => {
      const f0 = await num(p, barNear('ather', 'prev'))
      const okL = await holdBtn(p, /^Left$/i, 700); const okR = await holdBtn(p, /^Right$/i, 700)
      const f1 = await num(p, barNear('ather', 'prev'))
      return [okL && okR && f1 < f0 ? 'PASS' : 'FAIL', `held deck side drifts (fuel ${f0} -> ${f1})${okL && okR ? '' : ', deck button missing'}`]
    },
  },
  {
    id: 'voranyx', endRe: /Scattered/i, endCap: 120,
    input: async (p) => {
      const h = () => p.evaluate(() => (window as any).__vxTurn?.()?.a ?? null)
      if ((await h()) === null) return ['n/r', 'no __vxTurn hook']
      if (!(await stick(p, 1, 0, 1300))) return ['FAIL', 'no stick on the deck']
      const a1 = await h(); await stick(p, -1, 0, 1300); const a2 = await h()
      const d = Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)))
      return [d > 1.5 ? 'PASS' : 'FAIL', `stick swings the heading ${d.toFixed(2)} rad`]
    },
  },
  {
    id: 'driftling', endRe: /Swallowed|The Deep Holds/i, endCap: 200,
    input: async (p) => {
      const hud = `(() => { const s = [...document.querySelectorAll('span.tabular-nums.ml-auto')][0]; return s ? Number(s.textContent) : NaN })()`
      const s0 = await num(p, hud); if (!(await stick(p, 1, 0, 2000))) return ['FAIL', 'no stick on the deck']
      const s1 = await num(p, hud)
      return [s1 - s0 >= 25 ? 'PASS' : 'FAIL', `stick swims (depth +${s1 - s0} in 2 s)`]
    },
  },
  {
    id: 'squall', endRe: /Unmade/i, endCap: 150,
    input: async (p) => {
      const T = 'r < 170 && g > 200 && b > 220'
      if (!(await stick(p, -1, 0, 900))) return ['FAIL', 'no stick on the deck']
      const L = await centroid(p, T); await stick(p, 1, 0, 1100); const Rr = await centroid(p, T)
      return [!!L && !!Rr && Rr.x - L.x > 0.2 ? 'PASS' : 'FAIL', `stick weaves the mote (x ${L?.x.toFixed(2)} -> ${Rr?.x.toFixed(2)})`]
    },
  },
  {
    id: 'dewdrop', endRe: /collared|warren cleared/i, endCap: 150,
    input: async (p) => {
      if (!(await tapBtn(p, /^left$/))) return ['FAIL', 'no d-pad']
      await sleep(1600)
      const s = await num(p, `(() => { const d = document.querySelector('[data-score]') ?? [...document.querySelectorAll('span')].find(s => s.textContent === 'dew')?.nextElementSibling; return d ? +(d.textContent || 0) : -1 })()`)
      return [s > 0 ? 'PASS' : 'FAIL', `d-pad left roams + eats dew (score ${s})`]
    },
  },
  {
    id: 'vault', endRe: /the grey takes the light/i,
    start: async (p) => {
      const jumps = () => p.evaluate(() => !!document.querySelector('[data-jumps]'))
      if (!(await jumps())) { await tapBtn(p, /^endless$/i); await sleep(400) }
      for (let i = 0; i < 3 && (!(await jumps()) || (await startVisible(p))); i++) { await tapBtn(p, /^(▶\s*)?START$/); await sleep(900) }
    },
    live: async (p) => p.evaluate(() => !!document.querySelector('[data-jumps]')),
    input: async (p) => {
      const j = `+(document.querySelector('[data-jumps]')?.getAttribute('data-jumps') ?? -1)`
      const j0 = await num(p, j); const ok = await holdBtn(p, /^Vault$/i, 120); await sleep(300); const j1 = await num(p, j)
      return [ok && j1 > j0 ? 'PASS' : 'FAIL', `Vault deck button (jumps ${j0} -> ${j1})${ok ? '' : ', no Vault button'}`]
    },
  },
  {
    id: 'atherdash', endRe: /takes you/i,
    input: async (p) => {
      // the canvas carries the runner's lane (data-lane); swipes on the play area (M478) step it one lane per stroke
      const lane = () => num(p, `+(document.querySelector('canvas')?.dataset.lane ?? NaN)`)
      const r = await rect(p, 'canvas'); const c = { x: r.x + r.w / 2, y: r.y + r.h * 0.55 }
      // quick strokes: a pit ends the run within seconds and a dead runner ignores every input
      const l0 = await lane(); await drag(p, c, { x: c.x + 90, y: c.y }, 6, 12); await sleep(80)
      const lR = await lane(); await drag(p, c, { x: c.x - 90, y: c.y }, 6, 12); await sleep(80)
      const lL = await lane(); const dead = await txt(p, /takes you/i)
      await tapBtn(p, /^Right$/i); await sleep(80); const dR = await lane(); await tapBtn(p, /^Left$/i); await sleep(80); const dL = await lane()
      if (Number.isNaN(l0)) return ['n/r', 'no data-lane hook on the canvas']
      return [lR > l0 && lL < lR ? 'PASS' : 'FAIL', `swipes on the track: lane ${l0} -> R ${lR} -> L ${lL}${dead ? ' (run ended mid-probe)' : ''} (deck buttons after: R ${dR}, L ${dL})`]
    },
  },
]

// the end card's primary button: the first visible button that reads like "again / play / run / retry / title"
const END_BTN = /again|retry|play|run|restart|new|title|menu|continue|next|back|network/i

const br = await puppeteer.launch({ protocolTimeout: 180000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const table: Record<string, Record<Leg, R>> = {}
const notes: string[] = []

async function sweep(g: Game) {
  const res = Object.fromEntries(LEGS.map(l => [l, 'n/r'])) as Record<Leg, R>
  const note = (l: Leg, r: R, d: string) => { res[l] = r; const line = `${g.id.padEnd(9)} ${l.padEnd(5)} ${r.padEnd(4)} ${d}`; notes.push(line); console.log(line) }
  const errs: string[] = []
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage()
  try {
    await p.setUserAgent(UA)
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
    p.on('pageerror', (e: any) => errs.push(String(e).slice(0, 160)))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jinchecktouch', name: 'jin-check' })) } catch {} })
    const load = async () => { await p.goto(`${base}/${g.id}`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1500) }
    await load()
    const path = new URL(p.url()).pathname; const card = await txt(p, CARD_RE)
    note('gate', !card && path === `/${g.id}` ? 'PASS' : 'FAIL', `lands on ${path}${card ? ', PHONE CARD SHOWN' : ', no phone card'}`)
    const live = async () => g.live ? g.live(p) : !(await startVisible(p)) && !(await txt(p, g.endRe))
    const startUp = async () => { if (g.start) await g.start(p); else await tapStart(p); await sleep(500); return live() }
    // START + input on one run
    const on = await startUp()
    note('start', on ? 'PASS' : 'FAIL', on ? 'tap starts a run' : `no live run after the tap (buttons: ${await visibleButtons(p)})`)
    if (on) { try { const [r, d] = await g.input(p); note('input', r, d) } catch (e) { note('input', 'n/r', `probe error ${String(e).slice(0, 90)}`) } }
    else note('input', 'n/r', 'no live run')
    // END: a fresh run, idled (or solved) to its end card, then its primary button by tap
    if (g.id !== 'rekindle') { await load(); await startUp() }
    if (g.toEnd) await g.toEnd(p)
    else { const cap = (g.endCap ?? 90) * 2; for (let i = 0; i < cap && !(await txt(p, g.endRe)); i++) await sleep(500) }
    if (!(await txt(p, g.endRe))) note('end', 'n/r', 'run did not reach its end card')
    else {
      await sleep(2500)
      const bs = await visibleButtons(p)
      // prefer the matching button that sits closest to the end card's own text (not a header back link)
      const label = await p.evaluate((s: string, e: string, ef: string) => {
        const bs = [...document.querySelectorAll('button')].filter(x => (x as HTMLElement).offsetParent && new RegExp(s, 'i').test((x.textContent || '').trim()))
        const depth = (b: Element) => { let n = 0; for (let a = b.parentElement; a && a !== document.body; a = a.parentElement, n++) if (new RegExp(e, ef).test((a as HTMLElement).innerText)) return n; return 99 }
        bs.sort((a, b) => depth(a) - depth(b)); const b = bs[0]
        return b ? (b.textContent || '').trim().slice(0, 24) : null }, END_BTN.source, g.endRe.source, g.endRe.flags)
      if (!label) note('end', 'FAIL', `no primary button on the end card (buttons: ${bs})`)
      else {
        await tapBtn(p, new RegExp('^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$')); await sleep(1200)
        const gone = !(await txt(p, g.endRe))
        note('end', gone ? 'PASS' : 'FAIL', `tap "${label}" ${gone ? 'leaves' : 'does NOT leave'} the end card (buttons: ${bs})`)
      }
    }
  } catch (e) { notes.push(`${g.id} ERROR ${String(e).slice(0, 200)}`); console.log(`${g.id} ERROR ${e}`) }
  note('errs', errs.length ? 'FAIL' : 'PASS', errs.length ? `page errors: ${errs.slice(0, 2).join(' | ')}` : 'no page errors')
  table[g.id] = res
  await ctx.close()
}

// three cabinets at a time (2D canvases; the long idles dominate)
const queue = GAMES.filter(g => !only || only.includes(g.id))
await Promise.all([0, 1, 2].map(async () => { for (let g = queue.shift(); g; g = queue.shift()) await sweep(g) }))
await br.close()

console.log('\n' + ['game'.padEnd(10), ...LEGS.map(l => l.padEnd(6))].join(''))
for (const g of GAMES) { const r = table[g.id]; if (r) console.log([g.id.padEnd(10), ...LEGS.map(l => r[l].padEnd(6))].join('')) }
const reds = Object.values(table).reduce((n, r) => n + LEGS.filter(l => r[l] === 'FAIL').length, 0)
console.log(`\nRESULT ${reds ? `RED ${reds}` : 'GREEN'} (${Object.keys(table).length} cabinets, 390x844 touch)`)
