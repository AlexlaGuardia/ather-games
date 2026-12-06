// M471 ARCADE CONTROLS SWEEP: one prod check across every PUBLIC cabinet, 1280x800 desktop.
// Per game, the legs (PASS / FAIL / N-A, n/r = could not reach the state to test it):
//   mouse  the documented mouse input acts (only where the cabinet claims mouse/click)
//   keys   the documented keys act (only where the cabinet documents keys)
//   esc    Esc pauses (a "paused" overlay, and the run's state holds still)
//   p      P pauses the same way
//   blur   the window losing focus pauses a live run
//   enter  Enter on the end card leaves it (back to the title / a fresh run)
//   daily  a Daily run that ends POSTs to /api/arcade/leaderboard for that game
// Turn-based puzzles (Rekindle, Mana'nana) have no clock: their pause legs are N-A unless they ship one.
// "state holds still" = a per-game run clock (HUD number / canvas data hook) stops, else the canvas pixels stop.
// Player name 'jin-check'. POSTs are BLOCKED by default (scripts/lib/arcade-post-guard.mts): a daily run that tries to
// post reads n/r with the refused score; --allow-post sends it (a real row on that server's board).
// Usage: npx tsx scripts/arcade-controls-sweep.mts [baseUrl] [game,game,...] [--no-daily] [--allow-post]
//        add --touch for the 390x844 phone sweep (real touch events): scripts/lib/arcade-touch-sweep.mts
import { POST_BLOCKED, blockedPosts } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { genTemplate, dailySeed } from '../src/app/rekindle/lib/generate.ts'
import { scramble, rotMask } from '../src/app/rekindle/lib/puzzle.ts'

// --touch (12-06): the 390x844 phone sweep with real CDP touch events (scripts/lib/arcade-touch-sweep.mts), then exit.
// The post guard above is already armed, so it posts nothing either.
if (process.argv.includes('--touch')) { await import('./lib/arcade-touch-sweep.mts'); process.exit(0) }

// --no-daily (hub 12-06): never pick Daily (no rows on the public boards); the end-card leg runs an endless run instead
const noDaily = process.argv.includes('--no-daily')
const argv = process.argv.filter(a => a !== '--no-daily')
// Regression sweep 12-06: --no-daily still POSTed a rekindle daily row (rekindle's `start` opens "Daily Machine", the only
// layout toEnd can solve). Since the no-post chore every run refuses /api/arcade POSTs unless --allow-post, so
// --no-daily together with --allow-post still writes nothing from a daily pick, and the blocker covers the rest.
if (noDaily && !POST_BLOCKED) await import('./lib/no-arcade-post.mts')
const base = argv[2] ?? 'https://ather.games'
const only = argv[3] ? argv[3].split(',') : null
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
type R = 'PASS' | 'FAIL' | 'N-A' | 'n/r'
type Leg = 'mouse' | 'keys' | 'esc' | 'p' | 'blur' | 'enter' | 'daily'
const LEGS: Leg[] = ['mouse', 'keys', 'esc', 'p', 'blur', 'enter', 'daily']

const br = await puppeteer.launch({ protocolTimeout: 180000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })

// ── page helpers ─────────────────────────────────────────────────────────────
const txt = (p: any, re: RegExp) => p.evaluate((s: string, f: string) => new RegExp(s, f).test(document.body.innerText), re.source, re.flags)
const btn = (p: any, re: RegExp) => p.evaluate((s: string, f: string) => { const b = [...document.querySelectorAll('button')].find(x => new RegExp(s, f).test((x.textContent || '').trim())); if (b) (b as HTMLButtonElement).click(); return !!b }, re.source, re.flags)
const startVisible = (p: any) => p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); return !!b && !!(b as HTMLElement).offsetParent })
const pausedShown = (p: any) => p.evaluate(() => !!document.querySelector('[data-pause]') || /\bpaused\b/i.test(document.body.innerText))
const blurFocus = (p: any) => p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
const canvasHash = (p: any) => p.evaluate(() => {
  const c = document.querySelector('canvas') as HTMLCanvasElement | null; if (!c) return null
  const g = c.getContext('2d'); if (!g) return null
  const d = g.getImageData(0, 0, c.width, c.height).data; let h = 0
  for (let i = 0; i < d.length; i += 389) h = (h * 31 + d[i]) | 0
  return h
})
const rect = (p: any, sel: string) => p.evaluate((s: string) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }, sel)
const num = (p: any, js: string) => p.evaluate(js) as Promise<number>
// the number in the span right after a label span ("survive 12", "dew 3", "depth 40")
const afterLabel = (label: string) => `(() => { const s = [...document.querySelectorAll('span,div')].find(x => x.childNodes.length && x.childNodes[0].nodeType === 3 && x.childNodes[0].textContent.trim() === '${label}'); const v = s && (s.querySelector('span') || s.nextElementSibling); return v ? Number(v.textContent) : NaN })()`
// a bar's fill width (%), the bar sitting next to a label span ("ather")
const barNear = (label: string, side: 'prev' | 'next') => `(() => { const s = [...document.querySelectorAll('span')].find(x => x.textContent.trim() === '${label}'); const bar = s && (s.${side === 'prev' ? 'previousElementSibling' : 'nextElementSibling'}); const f = bar && bar.firstElementChild; return f ? parseFloat(f.style.width) : NaN })()`
// centroid of pixels passing a colour test, in canvas fractions
const centroid = (p: any, test: string, region = '0,0,1,1') => p.evaluate(`(() => {
  const c = document.querySelector('canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  const [rx0, ry0, rx1, ry1] = [${region}]; let sx = 0, sy = 0, n = 0
  for (let y = Math.floor(ry0 * c.height); y < ry1 * c.height; y += 2) for (let x = Math.floor(rx0 * c.width); x < rx1 * c.width; x += 2) {
    const i = (y * c.width + x) * 4; const r = d[i], g = d[i + 1], b = d[i + 2]
    if (${test}) { sx += x; sy += y; n++ } }
  return n ? { x: sx / n / c.width, y: sy / n / c.height, n } : null })()`)

interface Game {
  id: string
  endRe: RegExp
  realtime: boolean
  clock?: string // JS returning a number that advances while the run is live
  state?: string // JS returning a string fingerprint of the run's state (enemies, score...): must hold under the pause too
  mouse?: (p: any, ctx: Ctx) => Promise<[R, string]>
  keys?: (p: any, ctx: Ctx) => Promise<[R, string]>
  start?: (p: any) => Promise<void> // into a live run from a fresh load (default: Enter until START is gone)
  pickDaily?: (p: any) => Promise<boolean>
  toEnd?: (p: any, ctx: Ctx) => Promise<void> // drive a daily run to its end card (default: idle)
  endCap?: number // seconds to wait for an idle end
  alive?: (p: any, ms: number) => Promise<void> // stay alive for ms on a live run (default: idle)
}
interface Ctx { idleEnd?: number }

const defaultStart = async (p: any) => {
  for (let i = 0; i < 3 && (await startVisible(p)); i++) { await blurFocus(p); await p.keyboard.press('Enter'); await sleep(600) }
}
const defaultDaily = (p: any) => btn(p, /^daily #/i)
const arena = (p: any) => rect(p, '.gx-chrome') // the cabinet screen

const GAMES: Game[] = [
  {
    id: 'manana', endRe: /OUT OF MOVES/i, realtime: false,
    start: async (p) => { await btn(p, /Endless/); await sleep(1500) },
    pickDaily: async (p) => { const ok = await btn(p, /^Daily/i); await sleep(1500); return ok },
    mouse: async (p) => {
      const lab0 = await mananaLabels(p); const m = await mananaPick(p)
      if (!m) return ['n/r', 'no swap found']
      await p.mouse.move(m.a[0], m.a[1]); await p.mouse.down(); await p.mouse.move(m.b[0], m.b[1], { steps: 4 }); await p.mouse.up(); await sleep(1800)
      const lab1 = await mananaLabels(p)
      return [lab0 !== lab1 ? 'PASS' : 'FAIL', 'drag-swap changes the board']
    },
    toEnd: async (p) => { for (let i = 0; i < 160 && !(await txt(p, /OUT OF MOVES/i)); i++) { const m = await mananaPick(p); if (!m) { await sleep(800); continue } await p.mouse.move(m.a[0], m.a[1]); await p.mouse.down(); await p.mouse.move(m.b[0], m.b[1], { steps: 4 }); await p.mouse.up(); await sleep(1300) } },
  },
  {
    id: 'rekindle', endRe: /Rekindled/i, realtime: false,
    start: async (p) => { await p.keyboard.press('Enter'); await sleep(700); await btn(p, /Daily Machine/); await sleep(800) },
    pickDaily: async (p) => { await p.keyboard.press('Enter'); await sleep(700); const ok = await btn(p, /Daily Machine/); await sleep(800); return ok },
    mouse: async (p) => {
      const c0 = await p.evaluate(() => document.querySelector('[data-rk-charge]')?.textContent ?? '')
      const r = await rect(p, 'canvas'); if (!r) return ['n/r', 'no board']
      for (let i = 0; i < 25; i++) { await p.mouse.click(r.x + ((i % 5) + 0.5) * r.w / 5, r.y + (Math.floor(i / 5) + 0.5) * r.h / 5); await sleep(120); const c1 = await p.evaluate(() => document.querySelector('[data-rk-charge]')?.textContent ?? ''); if (c1 !== c0) return ['PASS', `click turns a tile (${c0} -> ${c1})`] }
      return ['FAIL', 'no click changed the charge']
    },
    toEnd: async (p) => {
      const s = dailySeed(new Date()); const lv = scramble(genTemplate(5, 5, s, 'Daily Machine'), s)
      const r = await rect(p, 'canvas')
      for (let y = 0; y < lv.rows; y++) for (let x = 0; x < lv.cols; x++) {
        const cell = lv.grid[y][x]; if (cell.fixed) continue
        let k = 0; while (k < 4 && rotMask(cell.base, (cell.rot + k) & 3) !== cell.base) k++
        for (let i = 0; i < k; i++) { await p.mouse.click(r.x + (x + 0.5) * r.w / lv.cols, r.y + (y + 0.5) * r.h / lv.rows); await sleep(60) }
      }
      await sleep(2500)
    },
  },
  {
    id: 'ward', endRe: /The line breaks/i, realtime: true, endCap: 150,
    // M476: Ward's canvas shimmers under the pause card, so the canvas hash can't judge it; the run state rides on the canvas
    clock: `+(document.querySelector('canvas')?.dataset.t ?? NaN)`,
    state: `(() => { const d = document.querySelector('canvas')?.dataset; return d && d.t ? 'wave ' + d.wave + ' score ' + d.score + ' void ' + d.void : '' })()`,
    mouse: async (p) => {
      const a0 = await num(p, barNear('ather', 'next')); const r = await rect(p, 'canvas')
      for (const fx of [0.3, 0.5, 0.7]) { await p.mouse.click(r.x + r.w * fx, r.y + r.h * 0.35); await sleep(150) }
      const a1 = await num(p, barNear('ather', 'next'))
      return [a1 < a0 ? 'PASS' : 'FAIL', `click blooms (ather bar ${a0} -> ${a1})`]
    },
  },
  {
    id: 'updraft', endRe: /Down he goes/i, realtime: true, clock: `+(document.querySelector('canvas')?.dataset.t ?? NaN)`,
    alive: async (p, ms) => { const t = Date.now(); while (Date.now() - t < ms) { await p.keyboard.press('Space'); await sleep(240) } },
    mouse: async (p, ctx) => updraftKeepsAlive(p, ctx, async () => { const r = await arena(p); await p.mouse.click(r.x + r.w / 2, r.y + r.h * 0.7) }),
    keys: async (p, ctx) => updraftKeepsAlive(p, ctx, () => p.keyboard.press('Space')),
  },
  {
    id: 'seedfall', endRe: /Shattered|Snatched|Rooted|Perfect/i, realtime: true, clock: afterLabel('depth'),
    keys: async (p) => {
      const f0 = await num(p, barNear('ather', 'prev'))
      await p.keyboard.down('ArrowLeft'); await sleep(700); await p.keyboard.up('ArrowLeft')
      await p.keyboard.down('ArrowRight'); await sleep(700); await p.keyboard.up('ArrowRight')
      const f1 = await num(p, barNear('ather', 'prev'))
      return [f1 < f0 ? 'PASS' : 'FAIL', `held side drifts (fuel ${f0} -> ${f1})`]
    },
  },
  {
    id: 'voranyx', endRe: /Scattered/i, realtime: true, endCap: 120,
    clock: `(() => { const t = window.__vxTurn?.(); return t ? Math.round(t.t * 100) : NaN })()`,
    mouse: async (p) => vxTurns(p, async (dir) => { const r = await rect(p, 'canvas'); await p.mouse.move(r.x + r.w / 2 + dir * r.w * 0.4, r.y + r.h / 2) }),
    keys: async (p) => vxTurns(p, async (dir) => { await p.keyboard.up(dir > 0 ? 'a' : 'd'); await p.keyboard.down(dir > 0 ? 'd' : 'a') }, true),
  },
  {
    id: 'driftling', endRe: /Swallowed|The Deep Holds/i, realtime: true, endCap: 200,
    clock: `(() => { const s = [...document.querySelectorAll('span.tabular-nums.ml-auto')][0]; return s ? Number(s.textContent) : NaN })()`,
    mouse: async (p) => {
      const hud = `(() => { const s = [...document.querySelectorAll('span.tabular-nums.ml-auto')][0]; return s ? Number(s.textContent) : NaN })()`
      const r = await arena(p); const s0 = await num(p, hud)
      await p.mouse.move(r.x + r.w * 0.85, r.y + r.h * 0.5); await sleep(2000); const s1 = await num(p, hud)
      return [s1 - s0 >= 25 ? 'PASS' : 'FAIL', `swims toward the cursor (depth +${s1 - s0} in 2 s)`]
    },
    keys: async (p) => {
      const hud = `(() => { const s = [...document.querySelectorAll('span.tabular-nums.ml-auto')][0]; return s ? Number(s.textContent) : NaN })()`
      await p.mouse.move(5, 5); const s0 = await num(p, hud)
      await p.keyboard.down('d'); await sleep(2000); await p.keyboard.up('d'); const s1 = await num(p, hud)
      return [s1 - s0 >= 25 ? 'PASS' : 'FAIL', `D swims (depth +${s1 - s0} in 2 s)`]
    },
  },
  {
    id: 'squall', endRe: /Unmade/i, endCap: 150, realtime: true, clock: afterLabel('survive'),
    mouse: async (p) => {
      const r = await arena(p); const T = 'r < 170 && g > 200 && b > 220'
      await p.mouse.move(r.x + r.w * 0.12, r.y + r.h * 0.62); await sleep(900); const L = await centroid(p, T)
      await p.mouse.move(r.x + r.w * 0.88, r.y + r.h * 0.62); await sleep(1100); const Rr = await centroid(p, T)
      return [!!L && !!Rr && Rr.x - L.x > 0.4 ? 'PASS' : 'FAIL', `mote follows the cursor (x ${L?.x.toFixed(2)} -> ${Rr?.x.toFixed(2)})`]
    },
    keys: async (p) => {
      const T = 'r < 170 && g > 200 && b > 220'
      await p.mouse.move(2, 2)
      await p.keyboard.down('a'); await sleep(900); await p.keyboard.up('a'); const L = await centroid(p, T)
      await p.keyboard.down('d'); await sleep(900); await p.keyboard.up('d'); const Rr = await centroid(p, T)
      return [!!L && !!Rr && Rr.x - L.x > 0.2 ? 'PASS' : 'FAIL', `A/D weave (x ${L?.x.toFixed(2)} -> ${Rr?.x.toFixed(2)})`]
    },
  },
  {
    id: 'dewdrop', endRe: /collared|warren cleared/i, realtime: true, endCap: 150,
    toEnd: async (p) => { await p.keyboard.down('a'); await sleep(1400); await p.keyboard.up('a'); for (let i = 0; i < 300 && !(await txt(p, /collared|warren cleared/i)); i++) await sleep(500) },
    clock: `(() => { const d = document.querySelector('[data-score]'); return d ? +(d.textContent || 0) : NaN })()`,
    keys: async (p) => {
      await p.keyboard.down('a'); await sleep(1400); await p.keyboard.up('a')
      const s = await num(p, `(() => { const d = document.querySelector('[data-score]') ?? [...document.querySelectorAll('span')].find(s => s.textContent === 'dew')?.nextElementSibling; return d ? +(d.textContent || 0) : -1 })()`)
      return [s > 0 ? 'PASS' : 'FAIL', `A roams + eats dew (score ${s})`]
    },
  },
  {
    id: 'vault', endRe: /the grey takes the light/i, realtime: true,
    // M471 s2: the title defaults to STORY (Enter -> the trail menu, never a run): pick ENDLESS on the title, then START
    start: async (p) => {
      const jumps = () => p.evaluate(() => !!document.querySelector('[data-jumps]'))
      if (!(await jumps())) { await btn(p, /^endless$/i); await sleep(300) }
      for (let i = 0; i < 3 && (!(await jumps()) || (await startVisible(p))); i++) { await blurFocus(p); await p.keyboard.press('Enter'); await sleep(800) }
    }, clock: `+(document.querySelector('[data-score]')?.textContent ?? NaN)`,
    mouse: async (p) => {
      const j = `+(document.querySelector('[data-jumps]')?.getAttribute('data-jumps') ?? -1)`
      const j0 = await num(p, j); const r = await rect(p, '[data-jumps]'); await p.mouse.move(r.x + r.w / 2, r.y + r.h / 2); await p.mouse.down(); await sleep(120); await p.mouse.up(); await sleep(300)
      const j1 = await num(p, j); return [j1 > j0 ? 'PASS' : 'FAIL', `click vaults (jumps ${j0} -> ${j1})`]
    },
    keys: async (p) => {
      const j = `+(document.querySelector('[data-jumps]')?.getAttribute('data-jumps') ?? -1)`
      const j0 = await num(p, j); await p.keyboard.down('Space'); await sleep(120); await p.keyboard.up('Space'); await sleep(300)
      const j1 = await num(p, j); return [j1 > j0 ? 'PASS' : 'FAIL', `Space vaults (jumps ${j0} -> ${j1})`]
    },
  },
  {
    id: 'atherdash', endRe: /takes you/i, realtime: true, clock: `+(document.querySelector('canvas')?.dataset.dist ?? NaN)`,
    keys: async (p) => {
      // the runner is the brightest thing low on the track: its column moves between the outer lanes
      const T = 'r + g + b > 600'; const low = '0,0.7,1,0.97'
      for (let i = 0; i < 4; i++) { await p.keyboard.press('ArrowLeft'); await sleep(60) }
      await sleep(350); const L = await centroid(p, T, low)
      for (let i = 0; i < 4; i++) { await p.keyboard.press('ArrowRight'); await sleep(60) }
      await sleep(350); const Rr = await centroid(p, T, low)
      return [!!L && !!Rr && Rr.x - L.x > 0.15 ? 'PASS' : 'FAIL', `arrows swap lanes (x ${L?.x.toFixed(2)} -> ${Rr?.x.toFixed(2)})`]
    },
  },
]

// ── per-game probe helpers ───────────────────────────────────────────────────
async function mananaLabels(p: any) { return p.evaluate(() => { const g = document.querySelector('.grid[style*=\"grid-template-columns\"]'); return g ? [...g.children].map(c => c.getAttribute('aria-label') ?? '').join(',') : '' }) }
async function mananaPick(p: any) {
  return p.evaluate(() => {
    const g = document.querySelector('.grid[style*=\"grid-template-columns\"]') as HTMLElement | null; if (!g) return null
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
    const ctr = (i: number) => { const r = cells[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
    return { a: ctr(best[0]), b: ctr(best[1]) }
  })
}
async function updraftKeepsAlive(p: any, ctx: Ctx, act: () => Promise<void>): Promise<[R, string]> {
  const idle = ctx.idleEnd ?? NaN
  if (!(idle < 6)) return ['n/r', `idle run did not end fast (${idle} s), no baseline`]
  const t0 = Date.now(); const T = Math.max(idle + 1.5, 3) * 1000
  while (Date.now() - t0 < T && !(await txt(p, /Down he goes/i))) { await act(); await sleep(260) }
  const alive = !(await txt(p, /Down he goes/i))
  // a crash on a gate is still flight: count it if it outlived the idle run
  const lived = (Date.now() - t0) / 1000
  return [alive || lived > idle + 1 ? 'PASS' : 'FAIL', `flapping flies ${lived.toFixed(1)} s vs idle ${idle.toFixed(1)} s`]
}
async function vxTurns(p: any, steer: (dir: number) => Promise<void>, keys = false): Promise<[R, string]> {
  const h = () => p.evaluate(() => (window as any).__vxTurn?.()?.a ?? null)
  if ((await h()) === null) return ['n/r', 'no __vxTurn hook']
  await steer(1); await sleep(1300); const a1 = await h()
  await steer(-1); await sleep(1300); const a2 = await h()
  if (keys) { await p.keyboard.up('a'); await p.keyboard.up('d') }
  const d = Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)))
  return [d > 1.5 ? 'PASS' : 'FAIL', `heading swings ${d.toFixed(2)} rad`]
}

// a live run's state holds still: the clock stops, else the canvas stops
async function holds(p: any, g: Game): Promise<[boolean, string]> {
  const c0 = g.clock ? await num(p, g.clock) : NaN; const h0 = await canvasHash(p); const s0: string = g.state ? await p.evaluate(g.state) : ''
  await sleep(1100)
  const c1 = g.clock ? await num(p, g.clock) : NaN; const h1 = await canvasHash(p); const s1: string = g.state ? await p.evaluate(g.state) : ''
  if (g.state && !s0) return [false, 'no state hook on the page']
  const sd = g.state ? `, state ${s0 === s1 ? `held (${s0})` : `MOVED (${s0} -> ${s1})`}` : ''
  if (!Number.isNaN(c0) && !Number.isNaN(c1)) return [c0 === c1 && s0 === s1, `clock ${c0} -> ${c1}${sd}`]
  if (g.state) return [false, `no clock hook (clock ${c0})${sd}`]
  if (h0 === null && !g.realtime) return [true, 'no canvas (turn-based)']
  return [h0 !== null && h0 === h1, `canvas ${h0 === h1 ? 'still' : 'moving'}`]
}

// ── the sweep ────────────────────────────────────────────────────────────────
const table: Record<string, Record<Leg, R>> = {}
const notes: string[] = []
for (const g of GAMES) {
  if (only && !only.includes(g.id)) continue
  const res = Object.fromEntries(LEGS.map(l => [l, 'N-A'])) as Record<Leg, R>
  const note = (l: Leg, r: R, d: string) => { res[l] = r; notes.push(`${g.id.padEnd(9)} ${l.padEnd(5)} ${r.padEnd(4)} ${d}`); console.log(`${g.id} ${l} ${r} ${d}`) }
  const ctx: Ctx = {}
  const errs: string[] = []
  const posts: any[] = []
  const prep = async (c: any) => {
    const q = await c.newPage(); await q.setViewport({ width: 1280, height: 800 })
    q.on('pageerror', (e: any) => errs.push(String(e).slice(0, 160)))
    await q.evaluateOnNewDocument('window.__name = (f) => f')
    await q.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jincheckm471', name: 'jin-check' })) } catch {} })
    q.on('request', (r: any) => { if (r.method() === 'POST' && r.url().includes('/api/arcade/leaderboard')) { try { posts.push(JSON.parse(r.postData() || '{}')) } catch {} } })
    return q
  }
  let bctx = await br.createBrowserContext(); let p = await prep(bctx)
  const load = async () => { await p.goto(`${base}/${g.id}`, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(1500) }
  try {
    // 1) DAILY: idle (or solve) to the end card -> POST, then Enter leaves the end card
    await load()
    const picked = noDaily ? false : await (g.pickDaily ?? defaultDaily)(p); await sleep(400)
    if (noDaily) { note('daily', 'N-A', 'skipped (--no-daily)'); await (g.start ?? defaultStart)(p) }
    else if (!picked) { note('daily', 'n/r', 'no daily mode button'); }
    if (!noDaily && !g.pickDaily) await defaultStart(p)
    const t0 = Date.now()
    if (g.toEnd) await g.toEnd(p, ctx)
    else { const cap = (g.endCap ?? 90) * 2; for (let i = 0; i < cap && !(await txt(p, g.endRe)); i++) await sleep(500) }
    const ended = await txt(p, g.endRe); if (ended) ctx.idleEnd = (Date.now() - t0) / 1000
    if (!ended) { note('enter', 'n/r', 'run did not reach its end card'); if (picked) note('daily', 'n/r', 'run did not end') }
    else {
      await sleep(2500)
      const post = [...posts, ...blockedPosts()].find(x => x?.game === g.id)
      const zero = await p.evaluate(() => [...document.querySelectorAll('.gx-value')].some(e => (e.textContent || '').trim() === '0'))
      if (picked) note('daily', post ? (POST_BLOCKED ? 'n/r' : 'PASS') : zero ? 'n/r' : 'FAIL', post ? `${POST_BLOCKED ? 'POST blocked by default, refused body' : 'POST'} score ${post.score} after ${ctx.idleEnd?.toFixed(1)} s` : `no POST after the daily end (${ctx.idleEnd?.toFixed(1)} s${zero ? ', end score 0: a 0 never posts' : ''})`)
      await blurFocus(p); await sleep(300)
      await p.keyboard.press('Enter'); await sleep(900)
      const gone = !(await txt(p, g.endRe))
      note('enter', gone ? 'PASS' : 'FAIL', gone ? 'Enter leaves the end card' : 'end card stays on Enter')
    }

    // 2) INPUT + PAUSE on a fresh run (a fresh browser context: no daily-cleared state carries over)
    await bctx.close(); bctx = await br.createBrowserContext(); p = await prep(bctx)
    const wait = (ms: number) => g.alive ? g.alive(p, ms) : sleep(ms)
    const tryLeg = async (l: Leg, f: () => Promise<[R, string]>) => { try { const [r, d] = await f(); note(l, r, d) } catch (e) { note(l, 'n/r', `probe error ${String(e).slice(0, 80)}`) } }
    if (g.mouse) await tryLeg('mouse', async () => { await load(); await (g.start ?? defaultStart)(p); if (!g.alive) await sleep(400); return g.mouse!(p, ctx) })
    if (g.keys) await tryLeg('keys', async () => { await load(); await (g.start ?? defaultStart)(p); if (!g.alive) await sleep(300); return g.keys!(p, ctx) })
    const live = async () => { await load(); await (g.start ?? defaultStart)(p); await wait(700); return !(await txt(p, g.endRe)) && !(await startVisible(p)) }
    for (const [leg, press] of [['esc', 'Escape'], ['p', 'p'], ['blur', '']] as [Leg, string][]) {
      if (!(await live())) { note(leg, 'n/r', 'could not hold a live run'); continue }
      if (press) await p.keyboard.press(press); else await p.evaluate(() => window.dispatchEvent(new Event('blur')))
      await sleep(350)
      if (await txt(p, g.endRe)) { note(leg, 'n/r', 'run ended before the pause'); continue }
      const shown = await pausedShown(p); const [still, d] = await holds(p, g)
      if (!g.realtime && !shown) { note(leg, 'N-A', `no clock to pause (${d})`); continue }
      let resumed = true
      if (shown && press) { await p.keyboard.press(press); await sleep(400); resumed = !(await pausedShown(p)) }
      note(leg, shown && still && resumed ? 'PASS' : 'FAIL', `overlay ${shown}, ${d}${press ? `, ${press} again resumes ${resumed}` : ''}`)
    }
  } catch (e) { notes.push(`${g.id} ERROR ${String(e).slice(0, 200)}`); console.log(`${g.id} ERROR ${e}`) }
  if (errs.length) notes.push(`${g.id} page errors: ${errs.slice(0, 2).join(' | ')}`)
  table[g.id] = res
  await bctx.close()
}
await br.close()

console.log('\n' + ['game'.padEnd(10), ...LEGS.map(l => l.padEnd(6))].join(''))
for (const [id, r] of Object.entries(table)) console.log([id.padEnd(10), ...LEGS.map(l => r[l].padEnd(6))].join(''))
const reds = Object.values(table).reduce((n, r) => n + LEGS.filter(l => r[l] === 'FAIL').length, 0)
console.log(`\nRESULT ${reds ? `RED ${reds}` : 'GREEN'} (${Object.keys(table).length} cabinets)`)
process.exit(0)
