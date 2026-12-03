// ── M387 MAGI MATCH FEEL 1: the hand as melds (2026-12-03, Jin magi lane) ──────────────────────────────────────────
// Alex 12-02/12-03 'close, not yet enjoyable': the hand auto-sorts into stacks of three (complete sets, the game's own
// set rule), each stack showing HALF its top card and a QUARTER of each card under it; loose cards after, half each.
//   phone   (box, 390x844 iPhone, touch) · desktop (edesk, 1280x800, mouse)
//   sit down (re-deal until the hand holds a stack: ~19% of deals) · stacks of 3 with the 1/4 1/4 1/2 overlap measured
//   from bounding boxes · every card has a tappable spot that hits it · draw, then discard a BURIED card from inside a
//   stack (tap, tap) · no sideways scroll · 0 page errors
// Solo table: nothing is saved but the local purse of this fresh browser; no Marks are spent.
//   npx tsx scripts/m387-magi-hand-groups-check.mts [--leg phone|desktop] [--url https://ather.games] [--out docs/looks/m387-2026-12-03]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m387-2026-12-03')
const leg = flag('--leg', 'phone'), phone = leg === 'phone'
mkdirSync(out, { recursive: true })
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} [${leg}] ${m}`); if (!c) fail++ }
const W = phone ? 390 : 1280
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const shot = async (p: Page, n: string) => { const f = `${out}/${leg}-${n}.png`; await p.screenshot({ path: f }); console.log(`shot ${f}`) }
const tapAt = async (p: Page, x: number, y: number) => { if (phone) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y) }

type Slot = { id: string; depth: number; l: number; t: number; w: number; vis: number; last: boolean }
// hand cards at rest, left to right; vis = px until the next card's left edge (the last one: its own width)
const readHand = (p: Page) => p.evaluate(() => {
  const cs = [...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(e => {
    const r = e.getBoundingClientRect()
    return { id: e.getAttribute('data-card') ?? '?', depth: Number(e.getAttribute('data-depth') ?? -1), l: r.left, t: r.top, w: r.width }
  }).sort((a, b) => a.l - b.l)
  return cs.map((c, k) => ({ ...c, vis: k < cs.length - 1 ? cs[k + 1].l - c.l : c.w, last: k === cs.length - 1 }))
}) as Promise<Slot[]>
// a point on screen whose topmost element is inside this card (scan its box left to right, two heights)
const hitPoint = (p: Page, id: string) => p.evaluate((id: string) => {
  const el = document.querySelector(`[data-testid="magii-hand-card"][data-card="${id}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  for (const fy of [0.25, 0.5]) for (let x = r.left + 2; x < r.right - 1; x += 3) {
    const y = r.top + r.height * fy
    if (y < 0 || y > innerHeight - 2 || x < 0 || x > innerWidth - 1) continue
    const hit = document.elementFromPoint(x, y)
    if (hit && el.contains(hit)) return { x: Math.round(x + 2), y: Math.round(y) }
  }
  return null
}, id)

try {
  const p = await br.newPage()
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: 1280, height: 800 })

  // 1. sit down; re-deal (reload) until the opening hand holds at least one stack
  let hand: Slot[] = [], deals = 0
  for (; deals < 30; deals++) {
    await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
    await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
    await sleep(600)
    for (const el of await p.$$('button')) {
      if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { await el.evaluate(e => e.scrollIntoView({ block: 'center' })); phone ? await el.tap() : await el.click(); break }
    }
    const myTurn = await p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: 30000 }).then(() => true, () => false)
    if (!myTurn) continue
    await sleep(900)
    hand = await readHand(p)
    if (hand.some(c => c.depth === 2)) break
  }
  ok(hand.some(c => c.depth === 2), `a dealt hand with a stack (after ${deals + 1} deal${deals ? 's' : ''})`)
  await shot(p, 'a-dealt')

  // 2. the stacks: 3 cards each, 1/4 + 1/4 + 1/2 shown; loose cards 1/2; the last card whole
  const groups = await p.$$eval('[data-testid="m376-group"]', e => e.map(g => `${g.getAttribute('data-size')}:${g.getAttribute('data-set')}`))
  const nStacks = hand.filter(c => c.depth === 2).length
  ok(groups.length === nStacks && groups.every(g => /^3:(triad|spectrum)$/.test(g)), `every group is a set of three (${groups.join(' ') || 'none'}, ${nStacks} stacks)`)
  const cw = hand[0]?.w ?? 0
  const near = (v: number, want: number) => Math.abs(v - want) <= 1.5
  const bad = hand.filter(c => !(c.last ? near(c.vis, cw) : near(c.vis, cw * (c.depth > 0 ? 0.25 : 0.5))))
  ok(hand.length === 8 || hand.length === 9, `hand of ${hand.length}`)
  ok(cw >= (phone ? 60 : 90) && bad.length === 0,
    `overlap: card ${Math.round(cw)} px, shown ${hand.map(c => `${c.depth}:${Math.round(c.vis)}`).join(' ')} (depth:px; 2/1 = 1/4, 0 = 1/2, last whole)`)
  // order: every stack's three cards side by side (2,1,0), all stacks before the first loose card
  const depths = hand.map(c => c.depth).join('')
  ok(/^(210)*0*$/.test(depths), `stacks first, then loose (depth run ${depths})`)
  // every card has a spot that taps it
  const unreachable: string[] = []
  for (const c of hand) if (!(await hitPoint(p, c.id))) unreachable.push(c.id)
  ok(unreachable.length === 0, `every card has a tappable spot (${unreachable.join(',') || 'all ' + hand.length})`)
  const geo = await p.evaluate(() => {
    const r = [...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(e => e.getBoundingClientRect())
    return { l: Math.min(...r.map(x => x.left)), r: Math.max(...r.map(x => x.right)), sw: document.documentElement.scrollWidth }
  })
  ok(geo.l >= 0 && geo.r <= W, `hand inside the screen (x ${Math.round(geo.l)}..${Math.round(geo.r)})`)
  ok(geo.sw <= W + 1, `no sideways scroll (scrollWidth ${geo.sw})`)

  // 3. draw, then discard the BACK card of a stack (tap = pick, tap again = discard)
  const d0 = Number(await p.$eval('[data-testid="magii-my-discard"]', e => e.getAttribute('data-count') ?? '0').catch(() => '0'))
  const db = await p.$('[data-testid="magii-draw"]')
  if (phone) await db?.tap(); else await db?.click()
  await p.waitForFunction(() => !!document.querySelector('[data-testid="magii-pending-card"]') || document.querySelectorAll('[data-testid="magii-hand-card"]').length === 9, { timeout: 10000 }).catch(() => {})
  await sleep(700)
  const h1 = await readHand(p)
  const buried = h1.find(c => c.depth === 2)
  ok(!!buried, `after the draw a stack is still there (depths ${h1.map(c => c.depth).join('')})`)
  if (buried) {
    const pt1 = await hitPoint(p, buried.id)
    if (pt1) await tapAt(p, pt1.x, pt1.y)
    await sleep(500)
    await shot(p, 'b-picked-buried')
    const pt2 = await hitPoint(p, buried.id)
    if (pt2) await tapAt(p, pt2.x, pt2.y)
    const played = await p.waitForFunction((n: number) => Number(document.querySelector('[data-testid="magii-my-discard"]')?.getAttribute('data-count') ?? 0) > n, { timeout: 8000 }, d0).then(() => true, () => false)
    await sleep(700)
    const gone = !(await p.$(`[data-testid="magii-hand-card"][data-card="${buried.id}"]`))
    ok(!!pt1 && !!pt2 && played && gone, `discard from inside a stack: ${buried.id} tapped at (${pt1?.x},${pt1?.y}) then (${pt2?.x},${pt2?.y}), pile +1 ${played}, left the hand ${gone}`)
    await shot(p, 'c-discarded')
  }
  const sw2 = await p.evaluate(() => document.documentElement.scrollWidth)
  ok(sw2 <= W + 1, `no sideways scroll after the discard (scrollWidth ${sw2})`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
