// BETA M490 (Alex 12-06): THE DEAL at match start, on the 3D table (?table3d=1, desktop 1280x800). Guest only, a solo table.
//   ★ at sit-down the cards fly from the draw pile to each seat: every one of the 4 seats gets 8 flying cards, each one's first
//     sampled spot is ON the draw pile and its last spot is ON one of that seat's hand cards (sampled every frame from the page);
//   ★ the deal ends: no flyer left, hands shown (opacity 1), __magiDealAnim.active false, within a cap; the draw button answers after;
//   ★ a click skips it at once (second table via Play Again is not needed: skip is checked on a fresh page);
//   ★ no ?table3d flag = no deal (the default 2D table is unchanged);   0 page errors.
//   look: a few frames of the deal at half speed -> --out.
//   npx tsx scripts/m490-deal-check.mts [--url https://ather.games] [--out docs/looks/m490-2026-12-06]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m490-2026-12-06')
mkdirSync(out, { recursive: true })
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-webgl'] })
let fail = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = []

// every frame: each flyer's first + last rect, the pile rect when the first flyer showed, each hand card's rect at the end
const SAMPLER = `(() => {
  const S = window.__dealS = { fly: {}, pile: null, frames: 0 }
  const rect = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }
  const tick = () => {
    const fl = document.querySelectorAll('[data-magi-deal-flyer]')
    if (fl.length) {
      S.frames++
      if (!S.pile) { const p = document.querySelector('[data-testid="magii-draw"]'); if (p) S.pile = rect(p) }
      fl.forEach(e => { const k = e.dataset.seat + ':' + e.dataset.idx, r = rect(e), o = +getComputedStyle(e).opacity
        if (o < 0.5) return
        const f = S.fly[k] || (S.fly[k] = { seat: +e.dataset.seat, idx: +e.dataset.idx, first: r, last: r, n: 0 }); f.last = r; f.n++ })
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  // the first spot is read the moment the deal layer is added (the animations are at time 0), not at the next (slow) frame
  new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(n => { if (!(n instanceof HTMLElement) || !n.matches('[data-magi-deal]')) return
    if (!S.pile) { const p = document.querySelector('[data-testid="magii-draw"]'); if (p) S.pile = rect(p) }
    n.querySelectorAll('[data-magi-deal-flyer]').forEach(e => { const k = e.dataset.seat + ':' + e.dataset.idx, r = rect(e)
      S.fly[k] = { seat: +e.dataset.seat, idx: +e.dataset.idx, first: r, last: r, n: 0 } }) }) })
    .observe(document, { childList: true, subtree: true })
})()`

async function sitDown(p: Page) {
  await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await sleep(1000)
  for (const el of await p.$$('button')) {
    if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await el.click(); break }
  }
  return p.waitForSelector('[data-testid="magii-draw"]', { timeout: 30000 }).then(() => true, () => false)
}
async function open(q: string, rate = 1) {
  const p = await br.newPage()
  await skipMagiTutorial(p)
  await p.evaluateOnNewDocument('self.__name = (f) => f')
  await p.evaluateOnNewDocument(SAMPLER)
  p.on('pageerror', e => errs.push(`${q}: ${e}`))
  await p.setViewport({ width: 1280, height: 800 })
  if (rate !== 1) { const c = await p.createCDPSession(); await c.send('Animation.enable'); await c.send('Animation.setPlaybackRate', { playbackRate: rate }) }
  await p.goto(`${url}/magi${q}`, { waitUntil: 'networkidle2', timeout: 90000 })
  return p
}
type Hook = { runs: number; skips: number; active: boolean; ms: number; cards: number }
const hook = (p: Page) => p.evaluate(() => (window as unknown as { __magiDealAnim?: Hook }).__magiDealAnim ?? null)

try {
  // ── the deal itself
  console.log('── 1280 ?table3d=1: the deal')
  {
    const p = await open('?table3d=1', 0.25)   // slowed 4x: the box renders a few fps, and every card needs several samples in flight
    ok(await sitDown(p), 'seated, the board is up')
    const began = await p.waitForFunction(() => (window as unknown as { __magiDealAnim?: Hook }).__magiDealAnim?.runs, { timeout: 40000, polling: 100 }).then(() => true, () => false)
    ok(began, '★ a deal starts at match start (__magiDealAnim.runs)')
    const done = await p.waitForFunction(() => { const d = (window as unknown as { __magiDealAnim?: Hook }).__magiDealAnim; return d && d.runs && !d.active }, { timeout: 20000, polling: 100 }).then(() => true, () => false)
    const H = await hook(p)
    ok(done && H && H.cards === 32 && H.ms > 800 && H.ms < 2500, `★ the deal ends by itself: 32 cards, ${H?.ms} ms`)
    await sleep(300)
    const R = await p.evaluate(() => {
      const rect = (e: Element) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }
      const hands = [Array.from(document.querySelectorAll('[data-testid="magii-hand-card"]')).map(rect)]
      const opps = document.querySelector('[data-magi-opps]')!
      for (let k = 0; k < 3; k++) hands.push(Array.from((opps.children[k]?.children[1]?.children ?? []) as HTMLCollection).map(rect))
      const shown = [...document.querySelectorAll('[data-testid="magii-hand-card"]'), ...Array.from(opps.children).flatMap(c => Array.from(c.children[1]?.children ?? []))]
        .every(e => +getComputedStyle(e).opacity > 0.95)
      const S = (window as unknown as { __dealS: { fly: Record<string, { seat: number; idx: number; first: { l: number; t: number; r: number; b: number }; last: { l: number; t: number; r: number; b: number }; n: number }>; pile: { l: number; t: number; r: number; b: number } | null; frames: number } }).__dealS
      return { hands, shown, fly: Object.values(S.fly), pile: S.pile, frames: S.frames, left: document.querySelectorAll('[data-magi-deal-flyer],[data-magi-deal]').length }
    })
    const inside = (pt: { x: number; y: number }, r: { l: number; t: number; r: number; b: number }, pad = 6) => pt.x >= r.l - pad && pt.x <= r.r + pad && pt.y >= r.t - pad && pt.y <= r.b + pad
    const mid = (r: { l: number; t: number; r: number; b: number }) => ({ x: (r.l + r.r) / 2, y: (r.t + r.b) / 2 })
    console.log(`  sampled ${R.frames} frames, ${R.fly.length} flyers, pile ${JSON.stringify(R.pile && [R.pile.l, R.pile.t, R.pile.r, R.pile.b].map(Math.round))}`)
    for (let s = 0; s < 4; s++) {
      const F = R.fly.filter(f => f.seat === s)
      const fromPile = !!R.pile && F.every(f => inside(mid(f.first), R.pile!))
      const toSeat = F.every(f => R.hands[s].some(h => inside(mid(f.last), h)))
      const moved = F.every(f => Math.hypot(mid(f.first).x - mid(f.last).x, mid(f.first).y - mid(f.last).y) > 40)
      ok(F.length === 8 && fromPile && toSeat && moved, `★ seat ${s}${s === 0 ? ' (you)' : ''}: 8 cards fly from the deck to that seat's hand (${F.length} flyers, from pile ${fromPile}, land on the hand ${toSeat}, moved ${moved}${F[0] ? `; card 0 ${JSON.stringify([mid(F[0].first), mid(F[0].last)].map(q => [Math.round(q.x), Math.round(q.y)]))}` : ''})`)
    }
    ok(R.left === 0 && R.shown, `★ after the deal: no flyer left (${R.left}), every hand card shown (${R.shown})`)
    const drawOk = await p.$eval('[data-testid="magii-draw"]', e => !(e as HTMLButtonElement).disabled).catch(() => false)
    ok(drawOk, 'the draw pile answers after the deal (your turn)')
    await p.click('[data-testid="magii-draw"]')
    ok(await p.waitForSelector('[data-testid="magii-pending-card"]', { timeout: 10000 }).then(() => true, () => false), 'a draw works after the deal')
    await p.close()
  }
  // ── a click skips it
  console.log('── 1280 ?table3d=1: a click skips the deal')
  {
    const p = await open('?table3d=1', 0.25)   // slowed, so the click lands mid-deal
    await sitDown(p)
    await p.waitForFunction(() => document.querySelectorAll('[data-magi-deal-flyer]').length > 0, { timeout: 40000, polling: 50 }).catch(() => {})
    const mid = await p.evaluate(() => document.querySelectorAll('[data-magi-deal-flyer]').length)
    await p.mouse.click(640, 120)
    await sleep(200)
    const after = await p.evaluate(() => ({ d: (window as unknown as { __magiDealAnim?: Hook }).__magiDealAnim, left: document.querySelectorAll('[data-magi-deal-flyer]').length,
      shown: Array.from(document.querySelectorAll('[data-testid="magii-hand-card"]')).every(e => +getComputedStyle(e).opacity > 0.95) }))
    ok(mid > 0 && after.left === 0 && after.d?.skips === 1 && !after.d.active && after.shown, `★ a click mid-deal ends it at once (${mid} flyers before, ${after.left} after, skips ${after.d?.skips}, hand shown ${after.shown})`)
    await p.close()
  }
  // ── the look: frames at half speed
  console.log('── look: the deal at half speed')
  {
    const p = await open('?table3d=1', 0.35)
    await sitDown(p)
    await p.waitForFunction(() => document.querySelectorAll('[data-magi-deal-flyer]').length > 0, { timeout: 40000, polling: 50 }).catch(() => {})
    for (let i = 0; i < 4; i++) {
      await p.screenshot({ path: `${out}/1280-deal-${i}.png` })
      if (!(await hook(p))?.active) break
      await sleep(900)
    }
    await sleep(3000)
    await p.screenshot({ path: `${out}/1280-deal-z-dealt.png` })
    await p.close()
  }
  // ── no flag, no deal
  console.log('── 1280 no flag: unchanged')
  {
    const p = await open('')
    await sitDown(p)
    await sleep(4000)
    const H = await hook(p)
    ok(!H || H.runs === 0, `no ?table3d: no deal (${JSON.stringify(H)})`)
    await p.close()
  }
  ok(errs.length === 0, `0 page errors ${errs.length ? JSON.stringify(errs.slice(0, 3)) : ''}`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
