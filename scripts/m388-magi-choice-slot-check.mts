// ── M388 MAGI MATCH FEEL 2: the CHOICE SLOT (2026-12-03, Jin magi lane) ─────────────────────────────────────────────
// Alex 12-03 ~13:4x ruling: the drawn / picked card does not go into the hand; it waits in a choice slot that floats ABOVE
// the hand, CENTRED (between the hand and the table pile). One tap SELECTS (lifts) a card, a second tap or the Discard
// button CONFIRMS: no one-tap misfires. Discarding a hand card moves the choice card into the hand.
//   phone (box, 390x844 iPhone, touch) · desktop (edesk, 1280x800, mouse)
//   draw -> the card sits in the slot, the hand still the same 8 · slot above the hand, horizontally centred, below the
//   pile (phone: your discard; desktop: the draw pile) · one tap on the slot card lifts it, nothing discarded · second tap
//   discards it · next turn: draw, one tap on a hand card lifts it (nothing discarded), the Discard button discards it and
//   the choice card joins the hand · 0 page errors
// Solo table: nothing is saved but the local purse of this fresh browser; no Marks are spent.
//   npx tsx scripts/m388-magi-choice-slot-check.mts [--leg phone|desktop] [--url https://ather.games] [--out docs/looks/m388-2026-12-03]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m388-2026-12-03')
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
const tapAt = async (p: Page, x: number, y: number) => {
  if (phone) await p.touchscreen.tap(x, y)
  else { await p.mouse.click(x, y); await p.mouse.move(4, 4) } // move off so hover lift does not read as a select lift
}
const handIds = (p: Page) => p.$$eval('[data-testid="magii-hand-card"]', e => e.map(x => x.getAttribute('data-card') ?? '?').sort())
const pendingId = (p: Page) => p.$eval('[data-testid="magii-pending-card"]', e => e.getAttribute('data-card')).catch(() => null)
const myDiscards = (p: Page) => p.$eval('[data-testid="magii-my-discard"]', e => Number(e.getAttribute('data-count') ?? 0)).catch(() => -1)
const waitMyTurn = (p: Page) => p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: 120000 }).then(() => true, () => false)
const rect = (p: Page, sel: string) => p.$eval(sel, e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }).catch(() => null)
// a point whose topmost element is inside the element (scan its box), so a tap lands where the card really is
const hitPoint = (p: Page, sel: string) => p.evaluate((sel: string) => {
  const el = document.querySelector(sel)
  if (!el) return null
  const r = el.getBoundingClientRect()
  for (const fy of [0.3, 0.5]) for (let x = r.left + 2; x < r.right - 1; x += 3) {
    const y = r.top + r.height * fy
    if (y < 0 || y > innerHeight - 2 || x < 0 || x > innerWidth - 1) continue
    const hit = document.elementFromPoint(x, y)
    if (hit && el.contains(hit)) return { x: Math.round(x + 2), y: Math.round(y) }
  }
  return null
}, sel)
const draw = async (p: Page) => {
  const pt = await hitPoint(p, '[data-testid="magii-draw"]')
  if (pt) await tapAt(p, pt.x, pt.y)
  return p.waitForSelector('[data-testid="magii-pending-card"]', { timeout: 10000 }).then(() => true, () => false)
}

try {
  const p = await br.newPage()
  await skipMagiTutorial(p)  // M401: past the first-visit lesson offer
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  await p.evaluateOnNewDocument('self.__name = (f) => f')
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: 1280, height: 800 })
  await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  // 12-11 re-aim: /magi opens on hub b since M503 s6 (no 'Sit Down'): pick the Free buy-in, then the home's Play deals the
  // same solo table with the regulars (as scripts/m543-magi-cozy-check.mts)
  const play = await p.waitForSelector('[data-magi-home] [data-home-play]', { timeout: 30000 }).catch(() => null)
  await sleep(1000)
  if (await p.$('[data-magi-home] [data-stake="0"]')) await p.click('[data-magi-home] [data-stake="0"]')
  if (play) { await play.evaluate(e => e.scrollIntoView({ block: 'center' })); phone ? await play.tap() : await play.click() }

  // 1. draw -> the card waits in the choice slot, not the hand
  ok(await waitMyTurn(p), 'my turn comes round')
  await sleep(600)
  const h0 = await handIds(p)
  ok(h0.length === 8, `hand holds 8 before the draw (${h0.length})`)
  const pend = await draw(p)
  await sleep(900)
  const pid = await pendingId(p)
  const h1 = await handIds(p)
  ok(pend && !!pid && !h0.includes(pid) && !h1.includes(pid), `draw -> the card sits in the choice slot, not the hand (${pid})`)
  ok(h1.join() === h0.join(), `draw -> hand count still 8, same cards (${h1.length})`)

  // 2. where the slot sits: above the hand, centred, below the pile
  const geo = await p.evaluate((phone: boolean) => {
    const R = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }
    const hand = [...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(e => R(e)!)
    return {
      slot: R(document.querySelector('[data-testid="magii-pending-card"]')),
      pile: R(document.querySelector(phone ? '[data-testid="magii-my-discard"]' : '[data-testid="magii-draw"]')),
      handTop: Math.min(...hand.map(h => h.t)), handL: Math.min(...hand.map(h => h.l)), handR: Math.max(...hand.map(h => h.r)),
      sw: document.documentElement.scrollWidth, vh: innerHeight,
    }
  }, phone)
  const s = geo.slot
  const cx = s ? (s.l + s.r) / 2 : -1
  ok(!!s && s.b <= geo.handTop + 1, `slot above the hand (slot bottom ${Math.round(s?.b ?? -1)}, hand top ${Math.round(geo.handTop)})`)
  ok(Math.abs(cx - W / 2) <= 6, `slot horizontally centred (centre x ${Math.round(cx)}, screen centre ${W / 2})`)
  ok(!!s && !!geo.pile && s.t >= geo.pile.b - 1, `slot between the hand and the ${phone ? 'your-discard pile' : 'draw pile'} (pile bottom ${Math.round(geo.pile?.b ?? -1)}, slot top ${Math.round(s?.t ?? -1)})`)
  ok(!!s && s.b <= geo.vh && geo.sw <= W + 1, `slot on screen, no sideways scroll (scrollWidth ${geo.sw})`)
  await shot(p, 'a-slot')

  // 3. one tap on the slot card LIFTS it (no discard); a second tap discards it
  const d0 = await myDiscards(p)
  const pt = await hitPoint(p, '[data-testid="magii-pending-card"]')
  if (pt) await tapAt(p, pt.x, pt.y)
  await sleep(900)
  const lifted = await rect(p, '[data-testid="magii-pending-card"]')
  const btn1 = !!(await p.$('[data-testid="m388-discard"]'))
  ok(!!pt && (await myDiscards(p)) === d0 && (await pendingId(p)) === pid, `one tap on the slot card does NOT discard (pile ${d0} -> ${await myDiscards(p)})`)
  ok(!!lifted && !!s && lifted.t <= s.t - 4, `one tap lifts it (top ${Math.round(s?.t ?? -1)} -> ${Math.round(lifted?.t ?? -1)})`)
  ok(btn1, 'a Discard button shows for the lifted card')
  await shot(p, 'b-slot-lifted')
  const pt2 = await hitPoint(p, '[data-testid="magii-pending-card"]')
  if (pt2) await tapAt(p, pt2.x, pt2.y)
  const disc1 = await p.waitForFunction((d: number) => Number(document.querySelector('[data-testid="magii-my-discard"]')?.getAttribute('data-count') ?? 0) === d + 1, { timeout: 8000 }, d0).then(() => true, () => false)
  await sleep(500)
  ok(disc1 && (await pendingId(p)) === null && (await handIds(p)).join() === h0.join(), `second tap discards the slot card; hand unchanged (${(await handIds(p)).length})`)

  // 4. next turn: draw, one tap on a hand card lifts it; the Discard button discards it; the choice card joins the hand
  ok(await waitMyTurn(p), 'my next turn comes round')
  await sleep(500)
  const h3 = await handIds(p)
  ok(await draw(p), 'draw again -> the slot fills')
  await sleep(900)
  const pid2 = await pendingId(p)
  const front = await p.$$eval('[data-testid="magii-hand-card"]', cs => [...cs].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).at(-1)?.getAttribute('data-card') ?? null)
  const fsel = `[data-testid="magii-hand-card"][data-card="${front}"]`
  const rest = await rect(p, fsel)
  const d1 = await myDiscards(p)
  const hp = await hitPoint(p, fsel)
  if (hp) await tapAt(p, hp.x, hp.y)
  await sleep(900)
  const up = await rect(p, fsel)
  ok(!!hp && (await myDiscards(p)) === d1 && (await handIds(p)).join() === h3.join(), `one tap on a hand card does NOT discard (${front})`)
  ok(!!rest && !!up && up.t <= rest.t - 4, `one tap lifts the hand card (top ${Math.round(rest?.t ?? -1)} -> ${Math.round(up?.t ?? -1)})`)
  await shot(p, 'c-hand-lifted')
  const bp = await hitPoint(p, '[data-testid="m388-discard"]')
  if (bp) await tapAt(p, bp.x, bp.y)
  const disc2 = await p.waitForFunction((d: number) => Number(document.querySelector('[data-testid="magii-my-discard"]')?.getAttribute('data-count') ?? 0) === d + 1, { timeout: 8000 }, d1).then(() => true, () => false)
  await sleep(900)
  const h4 = await handIds(p)
  ok(!!bp && disc2 && !!front && !h4.includes(front), `the Discard button discards the lifted hand card (${front})`)
  ok(h4.length === 8 && !!pid2 && h4.includes(pid2) && (await pendingId(p)) === null, `the choice card joins the hand (${pid2}; ${h4.length} cards, slot empty)`)
  await shot(p, 'd-joined')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
