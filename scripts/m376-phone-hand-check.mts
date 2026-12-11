// ── M376 MAGI PHONE HAND + PENDING SLOT: done-check (2026-12-02, Jin sprites) ─────────────────────────────────────
// Alex's 12-02 doodle (docs/looks/m376-2026-12-02/alex-doodle.jpg) on a 390x844 iPhone, solo table at /magi, played by TAP:
//   · the phone table is up · draw -> the card sits in PENDING, the hand is unchanged (same 8 cards)
//   · tap pending twice -> it goes to my discard, hand unchanged
//   · next turn: draw, tap a hand card twice -> that card is discarded and the pending card joins the hand, in a group
//   · the hand's groups are sets of three, then partial groups (M387 s1b) · the pending slot, the four discards, you, the menu and Call Magi do not
//     overlap, the pending slot sits above the hand · no sideways scroll · 0 page errors
// Solo table (no party): nothing is saved but the local purse; no Marks are spent.
//   npx tsx scripts/m376-phone-hand-check.mts [--url https://ather.games] [--out docs/looks/m376-2026-12-02] [--tag after]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m376-2026-12-02'), tag = flag('--tag', 'after')
mkdirSync(out, { recursive: true })
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }
const W = 390
const shot = async (p: Page, n: string) => { const f = `${out}/phone-${tag}-${n}.png`; await p.screenshot({ path: f }); console.log(`shot ${f}`) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const handIds = (p: Page) => p.$$eval('[data-testid="magii-hand-card"]', e => e.map(x => x.getAttribute('data-card') ?? '?').sort())
const pendingId = (p: Page) => p.$eval('[data-testid="magii-pending-card"]', e => e.getAttribute('data-card')).catch(() => null)
const myDiscards = (p: Page) => p.$eval('[data-testid="magii-my-discard"]', e => Number(e.getAttribute('data-count') ?? 0)).catch(() => -1)
const tapSel = async (p: Page, sel: string) => { const el = await p.$(sel); if (!el) return false; await el.tap(); return true }
const waitMyTurn = (p: Page) => p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: 120000 }).then(() => true, () => false)
try {
  const p = await br.newPage()
  await skipMagiTutorial(p)  // M401: past the first-visit lesson offer
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  await p.evaluateOnNewDocument('self.__name = (f) => f') // tsx keepNames wraps named fns in __name
  await p.setUserAgent(UA)
  await p.setViewport({ width: W, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  // 12-11 re-aim: /magi opens on hub b since M503 s6 (no 'Sit Down'): pick the Free buy-in, then the home's Play deals the
  // same solo table with the regulars (as scripts/m543-magi-cozy-check.mts)
  const play = await p.waitForSelector('[data-magi-home] [data-home-play]', { timeout: 30000 }).catch(() => null)
  await sleep(1000)
  if (await p.$('[data-magi-home] [data-stake="0"]')) await p.click('[data-magi-home] [data-stake="0"]')
  if (play) { await play.evaluate(e => e.scrollIntoView({ block: 'center' })); await play.tap() }
  const table = await p.waitForSelector('[data-testid="m376-phone-table"]', { timeout: 30000 }).then(() => true, () => false)
  ok(table, 'the phone table is up')
  await sleep(1200)
  await shot(p, 'a-table')

  // turn 1: draw -> pending, then discard the pending card
  ok(await waitMyTurn(p), 'my turn comes round (deck in the pending slot is tappable)')
  const h0 = await handIds(p)
  ok(h0.length === 8, `hand holds 8 before the draw (${h0.length})`)
  await tapSel(p, '[data-testid="magii-draw"]')
  const pend = await p.waitForSelector('[data-testid="magii-pending-card"]', { timeout: 10000 }).then(() => true, () => false)
  const pid = await pendingId(p)
  const h1 = await handIds(p)
  ok(pend && !!pid && !h0.includes(pid), `draw -> the card lands in PENDING (${pid})`)
  ok(h1.join() === h0.join(), `draw -> hand unchanged (${h1.length} cards, same ids)`)
  await sleep(500)
  // layout, while the pending card + Call Magi are both up
  const geo = await p.evaluate(() => {
    const R = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }
    const named: Record<string, ReturnType<typeof R>> = {
      pending: R(document.querySelector('[data-testid="m376-pending-slot"]')),
      mine: R(document.querySelector('[data-testid="magii-my-discard"]')),
      me: R(document.querySelector('[data-testid="m376-me"]')),
      menu: R(document.querySelector('[data-testid="m376-menu"]')),
      call: R(document.querySelector('[data-testid="m376-call"]')),
    }
    document.querySelectorAll('[data-testid="m376-seat-discard"]').forEach(e => { named[`seat-${e.getAttribute('data-where')}`] = R(e) })
    const groups = [...document.querySelectorAll('[data-testid="m376-group"]')].map(g => `${g.getAttribute('data-size')}:${g.getAttribute('data-set')}`)
    const hand = [...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(R)
    return { named, groups, handTop: Math.min(...hand.map(h => h!.t)), handL: Math.min(...hand.map(h => h!.l)), handR: Math.max(...hand.map(h => h!.r)), sw: document.documentElement.scrollWidth }
  })
  const n = geo.named
  ok(Object.keys(n).length === 8 && Object.values(n).every(Boolean), `all 8 table pieces on screen (${Object.entries(n).filter(([, v]) => !v).map(([k]) => k).join(',') || 'ok'})`)
  const hits: string[] = []
  const keys = Object.keys(n)
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
    const a = n[keys[i]], b = n[keys[j]]
    if (a && b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b) hits.push(`${keys[i]}x${keys[j]}`)
  }
  ok(hits.length === 0, `no overlaps among pending / discards / you / menu / call (${hits.join(' ') || 'none'})`)
  ok(!!n.pending && n.pending.b <= geo.handTop, `pending slot sits above the hand (pending bottom ${Math.round(n.pending?.b ?? -1)}, hand top ${Math.round(geo.handTop)})`)
  ok(Object.values(n).every(v => !v || (v.l >= 0 && v.r <= W && v.t >= 0)), 'every table piece inside the screen')
  // M387 s1b: complete sets stack (3), then partial groups (2+ cards, no set); only true singles are loose
  ok(geo.groups.every(g => /^(3:(triad|spectrum)|[2-9]:)$/.test(g)) && /^S*P*$/.test(geo.groups.map(g => (g.endsWith(':') ? 'P' : 'S')).join('')),
    `hand groups: sets of three first, then partial groups (${geo.groups.join(' ') || 'none this deal'})`)
  ok(geo.handL >= 0 && geo.handR <= W, `hand inside the screen sideways (x ${Math.round(geo.handL)}..${Math.round(geo.handR)})`)
  ok(geo.sw <= W + 1, `no sideways scroll (scrollWidth ${geo.sw})`)
  await shot(p, 'b-pending')
  const d0 = await myDiscards(p)
  await tapSel(p, '[data-testid="magii-pending-card"] button')
  await sleep(350)
  await shot(p, 'c-pending-lifted')
  await tapSel(p, '[data-testid="magii-pending-card"] button')
  const disc1 = await p.waitForFunction((d: number) => Number(document.querySelector('[data-testid="magii-my-discard"]')?.getAttribute('data-count') ?? 0) === d + 1, { timeout: 8000 }, d0).then(() => true, () => false)
  const h2 = await handIds(p)
  ok(disc1, `tap pending twice -> it goes to my discard (${d0} -> ${await myDiscards(p)})`)
  ok(h2.join() === h0.join() && (await pendingId(p)) === null, 'discard pending -> hand unchanged, slot empty')

  // turn 2: draw, then discard a HAND card -> the pending card joins the hand
  ok(await waitMyTurn(p), 'my next turn comes round')
  const h3 = await handIds(p)
  await tapSel(p, '[data-testid="magii-draw"]')
  await p.waitForSelector('[data-testid="magii-pending-card"]', { timeout: 10000 }).catch(() => {})
  const pid2 = await pendingId(p)
  ok(!!pid2 && (await handIds(p)).join() === h3.join(), `draw again -> pending ${pid2}, hand unchanged`)
  // M387: the rightmost hand card (the one shown whole)
  const front = await p.$$eval('[data-testid="magii-hand-card"]', cs => [...cs].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).at(-1)?.getAttribute('data-card') ?? null)
  const sel = `[data-testid="magii-hand-card"][data-card="${front}"] button`
  await tapSel(p, sel)
  await sleep(350)
  await shot(p, 'd-hand-lifted')
  await tapSel(p, sel)
  await p.waitForFunction(() => !document.querySelector('[data-testid="magii-pending-card"]'), { timeout: 8000 }).catch(() => {})
  await sleep(600)
  const h4 = await handIds(p)
  // M387: the joined card is in the hand, stacked or loose
  const inGroup = await p.evaluate((id: string | null) => !!document.querySelector(`[data-testid="m376-hand"] [data-testid="magii-hand-card"][data-card="${id}"]`), pid2)
  ok(h4.length === 8 && !!front && !h4.includes(front) && !!pid2 && h4.includes(pid2), `discard a hand card -> it leaves (${front}), pending joins the hand (${h4.length} cards)`)
  ok(inGroup, 'the joined card sits in the hand')
  const groups2 = await p.$$eval('[data-testid="m376-group"]', e => e.map(g => `${g.getAttribute('data-size')}:${g.getAttribute('data-set')}`).join(','))
  ok(groups2.split(',').filter(Boolean).every(g => /^(3:(triad|spectrum)|[2-9]:)$/.test(g)), `every group still a set of three or a partial of 2+ after the join (${groups2 || 'none'})`)
  await shot(p, 'e-joined')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
