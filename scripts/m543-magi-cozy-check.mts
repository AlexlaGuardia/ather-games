// ── M543 s1 MAGI COZY PACE + PHONE CARDS UPRIGHT (2026-12-11, Jin magi lane) ────────────────────────────────────────
// Alex 12-10 eve: (a) a real pause between every player's move (lib/feel2 MAGI_PACE): a regular thinks 1.2-2 s, its draw and
// its discard are separate moments, so no two regular moves land closer than ~1 s; your own turn is untouched.
// (b) phone 390: the side seats' discards were drawn sideways; now every table card is upright, on screen, and every hand card
// can be tapped. 1280 keeps its layout.
//   phone (390x844 touch) · desktop (1280x800 mouse)
//   my turn: draw + discard -> the regulars' round: every gap between consecutive regular moves (window.__magiPace, stamped
//   when the move is played) >= 1000 ms; my turn comes back with Draw live · phone: 3 seat cards upright (taller than wide,
//   no rotate in any transform), inside the screen; every hand card has a tappable point · 0 page errors
// Solo table: nothing saved but this fresh browser's local purse; no Marks spent.
//   npx tsx scripts/m543-magi-cozy-check.mts [--leg phone|desktop] [--url https://ather.games] [--out docs/looks/m543-s1-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m543-s1-2026-12-11')
const leg = flag('--leg', 'phone'), phone = leg === 'phone'
mkdirSync(out, { recursive: true })
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} [${leg}] ${m}`); if (!c) fail++ }
const W = phone ? 390 : 1280, H = phone ? 844 : 800
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const shot = async (p: Page, n: string) => { const f = `${out}/${leg}-${n}.png`; await p.screenshot({ path: f }); console.log(`shot ${f}`) }
const tapAt = async (p: Page, x: number, y: number) => {
  if (phone) await p.touchscreen.tap(x, y)
  else { await p.mouse.click(x, y); await p.mouse.move(4, 4) }
}
const myTurnLive = (p: Page) => p.evaluate(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled })
const waitMyTurn = (p: Page) => p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: 120000 }).then(() => true, () => false)
const hitPoint = (p: Page, sel: string, nth = 0) => p.evaluate((sel: string, nth: number) => {
  const el = document.querySelectorAll(sel)[nth]
  if (!el) return null
  const r = el.getBoundingClientRect()
  for (const fy of [0.3, 0.5, 0.15]) for (let x = r.left + 2; x < r.right - 1; x += 3) {
    const y = r.top + r.height * fy
    if (y < 0 || y > innerHeight - 2 || x < 0 || x > innerWidth - 1) continue
    const hit = document.elementFromPoint(x, y)
    if (hit && el.contains(hit)) return { x: Math.round(x + 2), y: Math.round(y) }
  }
  return null
}, sel, nth)
const paceLog = (p: Page) => p.evaluate(() => ((window as unknown as { __magiPace?: { t: number; seat: number; kind: string }[] }).__magiPace ?? []).slice())

try {
  const p = await br.newPage()
  await skipMagiTutorial(p)
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  await p.evaluateOnNewDocument('self.__name = (f) => f')
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: W, height: H, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: W, height: H })
  await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  // the home's Play button (free stake), or the older Sit Down
  await p.waitForSelector('[data-home-play]', { timeout: 30000 }).catch(() => {})
  await sleep(1000)
  if (await p.$('[data-stake="0"]')) await p.click('[data-stake="0"]')
  const play = await p.$('[data-home-play]')
  if (play) { await play.evaluate(e => e.scrollIntoView({ block: 'center' })); phone ? await play.tap() : await play.click() }
  else for (const el of await p.$$('button')) {
    if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { phone ? await el.tap() : await el.click(); break }
  }

  ok(await waitMyTurn(p), 'my turn comes round')
  await sleep(1200)

  // (b) phone: the three other discards upright, on screen; every hand card tappable
  if (phone) {
    const seats = await p.$$eval('[data-testid="m376-seat-discard"]', els => els.map(e => {
      const card = e.querySelector('[data-testid="m543-seat-card"]') ?? e.lastElementChild!
      const r = card.getBoundingClientRect()
      // any rotation on the card or inside it (a 2D matrix's b term): 0 when upright
      let rot = 0
      for (const n of [card, ...card.querySelectorAll('*')]) {
        const t = getComputedStyle(n).transform
        const m = t && t !== 'none' ? t.match(/matrix\(([^)]+)\)/) : null
        if (m) { const [a, b] = m[1].split(',').map(Number); rot = Math.max(rot, Math.abs(Math.atan2(b, a) * 180 / Math.PI)) }
      }
      return { where: e.getAttribute('data-where'), w: Math.round(r.width), h: Math.round(r.height), l: r.left, r: r.right, t: r.top, b: r.bottom, rot: Math.round(rot) }
    }))
    ok(seats.length === 3, `three other seats on the phone table (${seats.length})`)
    for (const s of seats) {
      ok(s.h > s.w, `${s.where} seat card upright: taller than wide (${s.w}x${s.h})`)
      ok(s.rot === 0, `${s.where} seat card: rotation 0 (${s.rot} deg)`)
      ok(s.l >= 0 && s.r <= W && s.t >= 0 && s.b <= H, `${s.where} seat card inside the screen (${Math.round(s.l)},${Math.round(s.t)} - ${Math.round(s.r)},${Math.round(s.b)})`)
    }
    const n = (await p.$$('[data-testid="magii-hand-card"]')).length
    let tappable = 0
    for (let i = 0; i < n; i++) if (await hitPoint(p, '[data-testid="magii-hand-card"]', i)) tappable++
    const xs = await p.$$eval('[data-testid="magii-hand-card"]', els => els.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right] }))
    ok(n >= 8 && tappable === n, `whole hand tappable (${tappable}/${n})`)
    ok(xs.every(([l, r]) => l >= 0 && r <= W), 'no hand card clipped at the sides')
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= W + 1, 'no sideways scroll')
    await shot(p, 'a-phone-hand')
  }

  // (a) pace: my move is not delayed; then the regulars' round, timed
  const live0 = await myTurnLive(p)
  ok(live0, 'my Draw is live at once on my turn (no forced wait)')
  const dp = await hitPoint(p, '[data-testid="magii-draw"]')
  if (dp) await tapAt(p, dp.x, dp.y)
  ok(await p.waitForSelector('[data-testid="magii-pending-card"]', { timeout: 10000 }).then(() => true, () => false), 'my draw lands in the slot')
  await sleep(500)
  const n0 = (await paceLog(p)).length
  let tMine = 0
  for (let k = 0; k < 2; k++) {
    const pp = await hitPoint(p, '[data-testid="magii-pending-card"]')
    if (k === 1) tMine = await p.evaluate(() => performance.now())
    if (pp) await tapAt(p, pp.x, pp.y)
    await sleep(500)
  }
  // the mid-turn moment: a regular holding its drawn card (phone) / any regular's turn (desktop)
  const midSel = phone ? '[data-testid="m543-seat-drawn"]' : '[data-testid="magii-draw"][disabled]'
  const mid = await p.waitForSelector(midSel, { timeout: 15000 }).then(() => true, () => false)
  await sleep(200)
  await shot(p, 'b-mid-bot-turn')
  if (phone) ok(mid, 'a regular holds its drawn card by its name before it discards')
  ok(await waitMyTurn(p), 'my turn comes back after the regulars')
  const log = (await paceLog(p)).slice(n0)
  console.log('pace log', JSON.stringify(log))
  const gaps = log.slice(1).map((e, i) => e.t - log[i].t)
  ok(log.length >= 2, `the regulars moved (${log.length} moves)`)
  ok(gaps.length > 0 && gaps.every(g => g >= 1000), `every gap between consecutive regular moves >= 1000 ms (${gaps.join(', ')})`)
  ok(log.length > 0 && log[0].t - tMine >= 1000, `the first regular waits >= 1 s after my discard (${log.length ? Math.round(log[0].t - tMine) : -1} ms)`)
  const kinds = log.map(e => e.kind)
  ok(kinds.filter(k => k === 'discard' || k === 'call').length >= 1 && kinds.some(k => k.startsWith('draw')), `draw and discard are separate moves (${kinds.join(' ')})`)
  if (phone) {
    // the regulars' discards are on the table now: every one upright, whole, on screen
    await sleep(800)
    const seats2 = await p.$$eval('[data-testid="m543-seat-card"]', els => els.map(card => {
      const r = card.getBoundingClientRect()
      let rot = 0
      for (const n of [card, ...card.querySelectorAll('*')]) {
        const t = getComputedStyle(n).transform
        const m = t && t !== 'none' ? t.match(/matrix\(([^)]+)\)/) : null
        if (m) { const [a, b] = m[1].split(',').map(Number); rot = Math.max(rot, Math.abs(Math.atan2(b, a) * 180 / Math.PI)) }
      }
      const where = card.closest('[data-testid="m376-seat-discard"]')?.getAttribute('data-where')
      return { where, filled: !card.querySelector('.border-dashed'), w: Math.round(r.width), h: Math.round(r.height), l: r.left, r: r.right, t: r.top, b: r.bottom, rot: Math.round(rot) }
    }))
    const filled = seats2.filter(s => s.filled)
    // >= 1: a regular may take the seat before it's discard, so the table can hold just the last one
    ok(filled.length >= 1, `after the round: a regular's discard is on the table (${filled.map(s => s.where).join(',')})`)
    ok(filled.every(s => s.h > s.w && s.rot === 0 && s.l >= 0 && s.r <= W && s.t >= 0 && s.b <= H),
      `after the round: every seat discard upright, rotation 0, inside the screen (${filled.map(s => `${s.where} ${s.w}x${s.h} ${s.rot}deg`).join('; ')})`)
    await shot(p, 'c-phone-seats-upright')
  } else await shot(p, 'c-desktop-my-turn')
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 2).join(' | ')})`)
} catch (e) {
  ok(false, `threw: ${e}`)
} finally {
  await br.close()
}
console.log(fail ? `RESULT FAIL ${fail}` : 'RESULT PASS')
process.exit(fail ? 1 : 0)
