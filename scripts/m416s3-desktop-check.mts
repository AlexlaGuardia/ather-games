// M416 s3 DESKTOP check: Mana'nana at 1280x800, throwaway context each.
//   npx tsx scripts/m416s3-desktop-check.mts [--url https://ather.games] [--out docs/looks/m416-s3-2026-12-04]
// Asserts: Endless board >= 600 px; a left panel (score/moves/best + the moves bar) and a right panel
// (Surge bar + specials legend) are visible, inside the viewport, and overlap neither the board nor each
// other; the Surge fires on Space (run 1) and on click (run 2); Story trail at 1280 with progress at
// level 10: the trail column is >= 640 wide, the current pitstop sits inside the scroller's view on load,
// nodes are >= 66 px, every zone name sits beside its row, and the footer says click (not tap); 0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m416s3')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const clickText = (p: Page, t: string) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)

// the adjacent swap that makes the longest line (labels = orb names) — same bot as m416s2
const pick = (p: Page) => p.evaluate(() => {
  const g = document.querySelector('[data-board] .grid') as HTMLElement
  const cells = [...g.children] as HTMLElement[]
  const lab = cells.map(c => c.getAttribute('aria-label') ?? '')
  const locked = cells.map(c => c.tagName !== 'BUTTON' || !!c.querySelector('.border-\\[\\#e7c878\\]'))
  const W = 8
  const run = (b: string[], i: number) => { const x = i % W, y = (i / W) | 0, c = b[i]; if (!c || c === 'Cloud-puff') return 0; let h = 1, v = 1
    for (let k = x - 1; k >= 0 && b[y * W + k] === c; k--) h++; for (let k = x + 1; k < W && b[y * W + k] === c; k++) h++
    for (let k = y - 1; k >= 0 && b[k * W + x] === c; k--) v++; for (let k = y + 1; k < W && b[k * W + x] === c; k++) v++
    return Math.max(h >= 3 ? h : 0, v >= 3 ? v : 0) }
  let best: [number, number, number] | null = null
  for (let i = 0; i < 64; i++) for (const j of [i + 1, i + W]) {
    if (j >= 64 || (j === i + 1 && j % W === 0) || locked[i] || locked[j]) continue
    const b = lab.slice(); [b[i], b[j]] = [b[j], b[i]]; const s = Math.max(run(b, i), run(b, j))
    if (s && (!best || s > best[2])) best = [i, j, s] }
  if (!best) return null
  const ctr = (i: number) => { const r = cells[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
  return { a: ctr(best[0]), b: ctr(best[1]) }
})
const surgeReady = (p: Page) => p.evaluate(() => document.querySelector('[data-surge-bar]')?.getAttribute('data-surge-ready') === '1')
const specials = (p: Page) => p.evaluate(() => document.querySelectorAll('[data-board] [data-kind]').length)

async function chargeSurge(p: Page, tag: string) {
  for (let m = 0; m < 30 && !(await surgeReady(p)); m++) {
    const mv = await pick(p); if (!mv) { await sleep(600); continue }
    await p.mouse.move(mv.a[0], mv.a[1]); await p.mouse.down(); await p.mouse.move(mv.b[0], mv.b[1], { steps: 4 }); await p.mouse.up()
    for (let t = 0; t < 40; t++) { await sleep(150); const busy = await p.evaluate(() => document.querySelector('[data-surge-bar]')?.hasAttribute('disabled') && document.querySelector('[data-surge-bar]')?.getAttribute('data-surge-ready') === '1'); if (!busy) break }
    await sleep(700)
  }
  const ok = await surgeReady(p); chk(`${tag} the Surge charges by play`, ok); return ok
}
async function waitEnabled(p: Page) { for (let t = 0; t < 60; t++) { if (await p.evaluate(() => !(document.querySelector('[data-surge-bar]') as HTMLButtonElement)?.disabled)) return true; await sleep(150) } return false }

const rect = (p: Page, sel: string) => p.evaluate((sel) => { const e = document.querySelector(sel) as HTMLElement | null; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom } }, sel)
type R = NonNullable<Awaited<ReturnType<typeof rect>>>
const overlap = (a: R, b: R) => a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1
const inView = (a: R) => a.x >= 0 && a.y >= 0 && a.r <= 1280 && a.b <= 800 && a.w > 40 && a.h > 40

for (const run of ['space', 'click'] as const) {
  console.log(`== 1280 Endless (${run})`)
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(800)
  chk('endless opens', await clickText(p, 'Endless')); await sleep(1800)
  if (run === 'space') {
    const bd = await rect(p, '[data-board]'), L = await rect(p, '[data-panel="left"]'), Rr = await rect(p, '[data-panel="right"]')
    chk('board >= 600 px wide', !!bd && bd.w >= 600 && Math.abs(bd.w - bd.h) < 2, JSON.stringify(bd))
    chk('board fully on screen', !!bd && inView(bd), JSON.stringify(bd))
    chk('left panel visible', !!L && inView(L), JSON.stringify(L))
    chk('right panel visible', !!Rr && inView(Rr), JSON.stringify(Rr))
    if (bd && L && Rr) chk('panels overlap neither the board nor each other', !overlap(L, bd) && !overlap(Rr, bd) && !overlap(L, Rr))
    const inside = await p.evaluate(() => {
      const L = document.querySelector('[data-panel="left"]'), R = document.querySelector('[data-panel="right"]')
      return { score: !!L?.querySelector('[data-hud="SCORE"]'), moves: !!L?.querySelector('[data-hud="MOVES"]'), best: !!L?.querySelector('[data-hud="BEST"]'), bar: !!L?.querySelector('[data-bonus-bar]'),
        surge: !!R?.querySelector('[data-surge-bar]'), legend: (R?.querySelector('[data-legend]')?.textContent ?? '') }
    })
    chk('left panel holds score, moves, best + the moves bar', inside.score && inside.moves && inside.best && inside.bar, JSON.stringify(inside))
    chk('right panel holds the Surge bar + a specials legend', inside.surge && /Surge/.test(inside.legend) && /Prism/.test(inside.legend) && /Star/.test(inside.legend), JSON.stringify(inside))
    // nothing in the panels spills out of them (no clipped / overflowing text)
    const spill = await p.evaluate(() => [...document.querySelectorAll('[data-panel] *')].filter(e => { const el = e as HTMLElement; return el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'hidden' }).map(e => (e as HTMLElement).className.slice(0, 40)).slice(0, 5))
    chk('no overflowing text in the panels', spill.length === 0, JSON.stringify(spill))
    const sb = await rect(p, '[data-surge-bar]')
    chk('Surge bar is wide and inside the right panel', !!sb && !!Rr && sb.w >= 180 && sb.x >= Rr.x - 1 && sb.r <= Rr.r + 1, JSON.stringify(sb))
    await p.screenshot({ path: `${out}/1280-a-board.png` })
  }
  if (await chargeSurge(p, run)) {
    await waitEnabled(p)
    await p.screenshot({ path: `${out}/1280-b-surge-ready.png` })
    const before = await specials(p)
    if (run === 'space') await p.keyboard.press('Space')
    else { const sb = await rect(p, '[data-surge-bar]'); if (sb) await p.mouse.click(sb.x + sb.w / 2, sb.y + sb.h / 2) }
    let fired = false
    for (let t = 0; t < 30 && !fired; t++) { await sleep(100); fired = !(await surgeReady(p)) }
    await sleep(600)
    const after = await specials(p)
    chk(`Surge fires on ${run}`, fired && after > before, `ready->0=${fired} specials ${before}->${after}`)
  }
  chk(`${run} run: 0 page errors`, errs.length === 0, errs.join(' | '))
  await ctx.close()
}

{
  console.log('== 1280 Story trail')
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 })
  await p.evaluate(() => localStorage.setItem('manana.quest.level', '9'))
  await p.reload({ waitUntil: 'networkidle2' }); await sleep(800)
  chk('story opens', await clickText(p, 'Story')); await sleep(1500)
  const col = await rect(p, '[data-trail-col]')
  chk('trail column >= 640 wide', !!col && col.w >= 640, JSON.stringify(col))
  const here = await rect(p, '[data-here] > div'), sc = await rect(p, '[data-trail-scroll]')
  chk('current pitstop (Lv 10) in view on load', !!here && !!sc && here.y >= sc.y && here.b <= sc.b, JSON.stringify({ here, sc }))
  chk('nodes >= 66 px (1.3x)', !!here && here.w >= 66, JSON.stringify(here))
  const page0 = await p.evaluate(() => document.scrollingElement?.scrollTop ?? 0)
  chk('the page itself did not scroll', page0 === 0, `scrollTop=${page0}`)
  const zones = await p.evaluate(() => {
    const labs = [...document.querySelectorAll('[data-zone-label]')] as HTMLElement[]
    const nodes = [...document.querySelectorAll('[data-pitstop] > div')].map(e => e.getBoundingClientRect())
    const clash = labs.filter(l => { const r = l.getBoundingClientRect(); return nodes.some(n => n.x < r.right && r.x < n.right && n.y < r.bottom && r.y < n.bottom) }).length
    return { n: labs.length, clash }
  })
  chk('all 8 zone names sit beside their rows, clear of every node', zones.n === 8 && zones.clash === 0, JSON.stringify(zones))
  const foot = await p.evaluate(() => document.querySelector('[data-trail-footer]')?.textContent ?? '')
  chk('footer says click, not tap', /click/i.test(foot) && !/\btap\b/i.test(foot), JSON.stringify(foot))
  await p.screenshot({ path: `${out}/1280-c-trail.png` })
  chk('trail: 0 page errors', errs.length === 0, errs.join(' | '))
  await ctx.close()
}
await br.close()
console.log(`m416s3-desktop: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
