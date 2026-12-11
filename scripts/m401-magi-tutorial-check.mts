// BETA M401 s3: the Magi tutorial on the phone (390), signed OUT, fresh storage each leg. Nothing is written server-side.
// M401 s5: the same asserts on the 1280x800 desktop board (--leg phone|desktop|both, default both). Desktop maps the
//   phone's stack taps onto the desktop hand's cards (data-meld); the phone-only 'stack fanned out' assert becomes
//   'the Triad's 3 cards are lit' there (the desktop hand is already spread: there is no fan).
//   A. fresh /magi: ★ the OFFER card (signed words); the lobby Triad / How to Play lines = the signed text
//   B. Learn: the 8 steps, each ★ shows its signed hint, ★ a wrong tap does nothing (step + hand unchanged), ★ the right
//      tap advances; the regulars' lap is scripted; the hand ends calling Magi for ★ 90; Done -> the ★ end card
//   C. the end card -> home (hub b since M503 s6) with Free picked, ★ purse unchanged, no Marks line on the tally; reload -> ★ no offer
//   D. the home menu's Learn ('How to play') ★ replays; Skip mid-lesson -> home, still no offer
//   (12-11 re-aim: the lobby's signed Triad / How to Play lines are read on the Full lobby, /magi?home=0, at the end of E)
//   E. a second fresh storage: Skip on the offer -> ★ done, reload -> no offer        0 page errors.
//   npx tsx scripts/m401-magi-tutorial-check.mts [--url https://ather.games] [--out dir] [--leg phone|desktop|both]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { TUTORIAL_HINTS, TUTORIAL_HINTS_DESKTOP, tutorialHint, TUTORIAL_COPY, TUTORIAL_STEPS, TUTORIAL_DRAW_ID, TUTORIAL_TAKE_ID, TUTORIAL_SCORE } from '../src/app/magii/lib/tutorial'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), outBase = flag('--out', '/tmp/m401-tutorial'), legArg = flag('--leg', 'both')
const LEGS = legArg === 'both' ? ['phone', 'desktop'] as const : [legArg as 'phone' | 'desktop']
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 20000, step = 250) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
// the desktop leg expects a step's SIGNED desktop line where it has one (hint.1.desktop, athernyx 917eaad)
const hintOf = (id: string) => tutorialHint(TUTORIAL_STEPS.find(s => s.id === id)!.hint, DESK)

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
let DESK = false, out = ''
async function fresh(): Promise<{ ctx: BrowserContext; p: Page }> {
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage()
  if (DESK) await p.setViewport({ width: 1280, height: 800 })
  else {
    await p.setUserAgent(UA_PHONE)
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  }
  p.on('pageerror', e => errs.push(String(e)))
  return { ctx, p }
}
const tap = async (p: Page, sel: string) => { const el = await p.waitForSelector(sel, { visible: true, timeout: 15000 }); if (DESK) await el!.click(); else await el!.tap() }
const has = (p: Page, sel: string) => p.$(sel).then(e => !!e)
/** tap a point of `sel` a finger can actually reach (stacked cards overlap: the centre of one may be its neighbour) */
const tapIn = async (p: Page, sel: string) => {
  await p.waitForSelector(sel, { timeout: 15000 })   // not `visible`: a stack's wrapper is a zero-height box
  const pt = await p.evaluate((sel: string, desk: boolean) => {
    if (desk) document.querySelector(sel)?.scrollIntoView({ block: 'center' })   // the desktop hand sits below the fold
    for (const el of Array.from(document.querySelectorAll(sel))) {
      const b = el.getBoundingClientRect()
      for (let fy = 0.15; fy < 0.95; fy += 0.2) for (let fx = 0.1; fx < 0.95; fx += 0.1) {
        const x = b.left + b.width * fx, y = b.top + b.height * fy
        const hit = document.elementFromPoint(x, y)
        if (hit && hit.closest(sel) && y < window.innerHeight - 2) return { x, y }
      }
    }
    return null
  }, sel, DESK)
  if (!pt) throw new Error(`no reachable point on ${sel}`)
  if (DESK) await p.mouse.click(pt.x, pt.y); else await p.touchscreen.tap(pt.x, pt.y)
}
const stepNow = (p: Page) => p.$eval('[data-testid="magi-coach-hint"]', e => e.getAttribute('data-step')).catch(() => null)
const hintText = (p: Page) => p.$eval('[data-testid="magi-coach-hint"] p', e => e.textContent ?? '').catch(() => '')
const handLen = (p: Page) => p.$$eval('[data-testid="magii-hand-card"]', es => es.length)
const myDiscards = (p: Page) => p.$eval('[data-testid="magii-my-discard"]', e => Number(e.getAttribute('data-count'))).catch(() => -1)
const pending = (p: Page) => p.$eval('[data-testid="magii-pending-card"]', e => e.getAttribute('data-card')).catch(() => null)
// M503 s6 (12-09): /magi opens on hub b, not the old lobby: the purse is the hub's top-bar chip (the same wallet.marks the
// old lobby's 'play coins' line showed), the buy-in is the hub's Stakes row, Learn sits in the hub menu ('How to play').
const purseText = (p: Page) => p.$eval('[data-magi-home] [data-home-purse]', e => e.getAttribute('data-home-purse') ?? '').catch(() => '')
const HOME = '[data-magi-home] [data-home-stakes]'
const bodyFlat = (p: Page) => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))
const atStep = async (p: Page, id: string, label: string, ms = 20000) => {
  const got = await poll(async () => (await stepNow(p)) === id, ms)
  const txt = await hintText(p)
  ok(got && txt === hintOf(id), `step ${label} '${id}' shows its signed hint: "${txt}"`)
  if (id === 'cards') ok(txt === (DESK ? TUTORIAL_HINTS_DESKTOP['magi.tutorial.cards'] : TUTORIAL_HINTS['magi.tutorial.cards']), `★ step 1 shows the ${DESK ? 'DESKTOP (hint.1.desktop)' : 'phone (hint.1)'} line`)
  if (got) {   // the ring is on this step's target (not the last step's)
    const aimed = () => p.evaluate((id: string, targets: string[]) => {
      const ring = document.querySelector('[data-testid="magi-coach-ring"]')?.getBoundingClientRect()
      const el = targets.map(t => document.querySelector(t)).find(Boolean)
      const kids = el ? [el, ...Array.from(el.querySelectorAll('*'))].map(e => e.getBoundingClientRect()).filter(b => b.width > 2 && b.height > 2) : []
      if (!ring || !kids.length) return false
      const cx = kids.reduce((a, b) => a + b.left + b.width / 2, 0) / kids.length, cy = kids.reduce((a, b) => a + b.top + b.height / 2, 0) / kids.length
      return cx >= ring.left && cx <= ring.right && cy >= ring.top && cy <= ring.bottom && (id === 'watch' || ring.width < window.innerWidth * 0.9)
    }, id, [...TUTORIAL_STEPS.find(s => s.id === id)!.targets])
    const aim = await poll(aimed, 3000, 150)   // the tally slides in; the ring follows within a beat
    ok(aim, `step ${label}: the lit ring sits on the step's target`)
    if (id === 'take') {   // M401 s5: and ONLY on seat 1's pile (not still spanning every pile from 'watch')
      const tight = await poll(() => p.evaluate(() => {
        const ring = document.querySelector('[data-testid="magi-coach-ring"]')?.getBoundingClientRect()
        const b = document.querySelector('[data-testid="m376-seat-discard"][data-seat="2"]')?.getBoundingClientRect()
        if (!ring || !b) return false
        const cx = b.left + b.width / 2, cy = b.top + b.height / 2
        return !(cx >= ring.left && cx <= ring.right && cy >= ring.top && cy <= ring.bottom)
      }), 3000, 150)
      ok(tight, `step ${label}: the ring lights seat 1's pile only (seat 2's pile is outside it)`)
    }
    await sleep(350)   // the ring's 150 ms slide settles before any shot
  }
  return got
}

for (const leg of LEGS) {
DESK = leg === 'desktop'
out = `${outBase}-${DESK ? 1280 : 390}`
mkdirSync(out, { recursive: true })
console.log(`\n── leg: ${leg} (${DESK ? '1280x800' : '390x844'}) ──`)
/** the phone table's selectors, or the desktop board's for the same thing */
const S = DESK ? {
  table: '[data-testid="m387-hand"]',
  triad: '[data-testid="m387-hand"] [data-testid="magii-hand-card"][data-meld="triad"]',
  spectrum: '[data-testid="m387-hand"] [data-testid="magii-hand-card"][data-meld="spectrum"]',
  loose: '[data-testid="m387-hand"] [data-testid="magii-hand-card"]',
  handCard: '[data-testid="m387-hand"] [data-testid="magii-hand-card"]',
} : {
  table: '[data-testid="m376-phone-table"]',
  triad: '[data-testid="m376-group"][data-set="triad"]',
  spectrum: '[data-testid="m376-group"][data-set="spectrum"]',
  loose: '[data-testid="m387-loose"]',
  handCard: '[data-testid="m376-hand"] [data-testid="magii-hand-card"]',
}
// ── A + B + C: one fresh player, Learn, the whole lesson ──
{
  const { ctx, p } = await fresh()
  await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  ok(await poll(() => has(p, '[data-testid="magi-tut-offer"]')), '★ A fresh visit shows the offer card')
  const offer = await p.$eval('[data-testid="magi-tut-offer"]', e => (e as HTMLElement).innerText.replace(/\s+/g, ' ')).catch(() => '')
  ok(offer.includes(TUTORIAL_COPY['offer.title']) && offer.includes(TUTORIAL_COPY['offer.body']) && offer.includes(TUTORIAL_COPY['offer.learn']) && offer.includes(TUTORIAL_COPY['offer.skip']),
    `offer card = signed words: "${offer}"`)
  await p.screenshot({ path: `${out}/a-offer.png` })
  // (the lobby's signed Triad / How to Play lines live on the Full lobby, ?home=0, since M503 s6: asserted in E)
  await sleep(2500)   // the one-time welcome stake lands
  const purse0 = await purseText(p)

  await tap(p, '[data-testid="magi-tut-offer-learn"]')
  ok(await poll(() => has(p, S.table)), `Learn -> the ${DESK ? 'desktop board' : 'phone table'}`)

  // 1 cards
  await atStep(p, 'cards', '1')
  await p.screenshot({ path: `${out}/b1-cards.png` })
  await tap(p, '[data-testid="magii-draw"]').catch(() => {})            // wrong: the deck
  await sleep(600)
  ok((await stepNow(p)) === 'cards' && (await pending(p)) === null && (await handLen(p)) === 8, '★ wrong tap (deck) on step 1: nothing happens')
  await tapIn(p, S.triad)
  // 2 sets
  await atStep(p, 'sets', '2')
  if (DESK) ok((await p.$$(S.triad)).length === 3, "the Triad's 3 cards are lit (desktop: the hand is already spread)")
  else ok(await has(p, '[data-testid="m376-group"][data-set="triad"][data-fanned="1"]'), 'the Triad stack fanned out')
  await p.screenshot({ path: `${out}/b2-sets.png` })
  await tapIn(p, S.spectrum).catch(() => {})  // wrong: not Next
  await sleep(500)
  ok((await stepNow(p)) === 'sets', '★ wrong tap (a stack) on step 2: still step 2')
  await tap(p, '[data-testid="magi-coach-next"]')
  // 3 draw
  await atStep(p, 'draw', '3')
  await p.screenshot({ path: `${out}/b3-draw.png` })
  await tapIn(p, S.loose).catch(() => {})   // wrong: a hand card
  await sleep(500)
  ok((await stepNow(p)) === 'draw' && (await pending(p)) === null, '★ wrong tap (hand card) on step 3: no draw')
  await tap(p, '[data-testid="magii-draw"]')
  // 4 discard
  await atStep(p, 'discard', '4')
  ok((await pending(p)) === TUTORIAL_DRAW_ID, `the drawn card waits in the slot: ${await pending(p)}`)
  await tapIn(p, S.triad).catch(() => {})  // wrong
  await sleep(300)
  await tapIn(p, S.triad).catch(() => {})  // wrong x2 (= would confirm)
  await sleep(500)
  ok((await stepNow(p)) === 'discard' && (await handLen(p)) === 8 && (await pending(p)) === TUTORIAL_DRAW_ID && (await myDiscards(p)) === 0, '★ wrong taps (a Triad card twice) on step 4: nothing discarded (8 + the pending card, your pile empty)')
  await tapIn(p, '[data-testid="magii-pending-card"]')
  await p.screenshot({ path: `${out}/b4-discard.png` })
  await tap(p, '[data-testid="m388-discard"]')
  // 5 watch -> 6 take
  await atStep(p, 'watch', '5')
  await p.screenshot({ path: `${out}/b5-watch.png` })
  await atStep(p, 'take', '6', 30000)
  const seat1Top = await p.$eval('[data-testid="m376-seat-discard"][data-seat="1"]', e => e.querySelector('[data-card]')?.getAttribute('data-card') ?? (e as HTMLElement).innerText).catch(() => '')
  await p.screenshot({ path: `${out}/b6-take.png` })
  await tap(p, '[data-testid="m376-seat-discard"][data-seat="2"] > :last-child').catch(() => {})   // wrong: another seat
  await sleep(500)
  ok((await stepNow(p)) === 'take' && (await pending(p)) === null, `★ wrong tap (seat 2's pile) on step 6: nothing taken (${seat1Top || 'seat 1 pile'})`)
  await tapIn(p, '[data-testid="m376-seat-discard"][data-seat="1"] > :last-child')
  // 7 call
  await atStep(p, 'call', '7')
  ok((await pending(p)) === TUTORIAL_TAKE_ID, `seat 1's Mist axolotl taken: ${await pending(p)}`)
  await p.screenshot({ path: `${out}/b7-call.png` })
  await tapIn(p, S.handCard).catch(() => {})   // wrong: a hand card
  await sleep(300)
  await tapIn(p, S.handCard).catch(() => {})   // wrong: a hand card
  await sleep(500)
  ok((await stepNow(p)) === 'call' && (await handLen(p)) === 8 && (await pending(p)) === TUTORIAL_TAKE_ID && (await myDiscards(p)) === 1, '★ wrong taps (a hand card twice) on step 7: no discard (8 + the pending card, your pile 1)')
  await tap(p, '[data-testid="m376-call"]')
  // 8 tally
  await atStep(p, 'tally', '8', 15000)
  const row0 = async () => p.$eval('[data-testid="magi-tally-row"]', e => (e as HTMLElement).innerText.replace(/\s+/g, ' ')).catch(() => '')
  ok(await poll(async () => new RegExp(`\\b${TUTORIAL_SCORE}$`).test((await row0()).trim()), 8000), `★ your tally row ends on ${TUTORIAL_SCORE}: "${await row0()}"`)
  const overlay = await p.$eval('.magii-game-over', e => (e as HTMLElement).innerText.replace(/\s+/g, ' ')).catch(() => '')
  ok(overlay.includes('Victory!') && !/[+-]\d+ (play coins|Marks)/.test(overlay), `Victory, and no purse line on a free lesson: "${overlay.slice(0, 120)}"`)
  await p.screenshot({ path: `${out}/b8-tally.png` })
  await tap(p, '.magii-game-over button').catch(() => {})    // wrong: Play Again
  await sleep(600)
  ok((await stepNow(p)) === 'tally' && (await has(p, '.magii-game-over')), '★ wrong tap (Play Again) on step 8: still the tally')
  await tap(p, '[data-testid="magi-coach-done"]')
  ok(await poll(() => has(p, '[data-testid="magi-tut-end"]')), '★ Done -> the end card')
  const end = await p.$eval('[data-testid="magi-tut-end"]', e => (e as HTMLElement).innerText.replace(/\s+/g, ' ')).catch(() => '')
  ok(end.includes(TUTORIAL_COPY['end.title']) && end.includes(TUTORIAL_COPY['end.body']) && end.includes(TUTORIAL_COPY['end.button']), `end card = signed words: "${end}"`)
  await p.screenshot({ path: `${out}/c-end.png` })
  await tap(p, '[data-testid="magi-tut-end-play"]')
  ok(await poll(() => has(p, HOME)), 'end card -> the home (hub b)')
  const free = await p.$eval(`${HOME} [data-stake="0"]`, e => e.className).catch(() => '')
  ok(/border-\[#f2b632\]/.test(free), 'Free is the picked buy-in')
  await sleep(1500)
  const purse1 = await purseText(p)
  ok(purse0 !== '' && purse1 === purse0, `★ purse unchanged: "${purse0}" -> "${purse1}"`)
  ok(await p.evaluate(() => localStorage.getItem('ather:magi:tutorial')) === 'done', 'done flag stored')
  await p.reload({ waitUntil: 'networkidle2', timeout: 90000 })
  await sleep(5000)
  ok(!(await has(p, '[data-testid="magi-tut-offer"]')), '★ reload after finishing: no offer')

  // D. Learn replays; Skip mid-lesson
  await tap(p, '[data-home-menubtn]')                       // the hub menu's 'How to play' = the old lobby Learn button
  await tap(p, '[data-home-menu-item="learn"]')
  await atStep(p, 'cards', 'replay 1')
  await tapIn(p, S.triad)
  await tap(p, '[data-testid="magi-coach-next"]')
  await atStep(p, 'draw', 'replay 3')
  await p.screenshot({ path: `${out}/d-replay.png` })
  await tap(p, '[data-testid="magi-coach-skip"]')
  ok(await poll(() => has(p, HOME)), '★ Skip mid-lesson -> the home (hub b)')
  ok((await purseText(p)) === purse0, 'purse still unchanged after the replay')
  await p.reload({ waitUntil: 'networkidle2', timeout: 90000 })
  await sleep(5000)
  ok(!(await has(p, '[data-testid="magi-tut-offer"]')), 'reload: still no offer')
  await ctx.close()
}

// ── E: Skip on the offer ──
{
  const { ctx, p } = await fresh()
  await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
  ok(await poll(() => has(p, '[data-testid="magi-tut-offer"]')), 'second fresh storage: the offer again')
  await tap(p, '[data-testid="magi-tut-offer-skip"]')
  ok(await poll(async () => !(await has(p, '[data-testid="magi-tut-offer"]'))), 'Skip closes it')
  ok(await p.evaluate(() => localStorage.getItem('ather:magi:tutorial')) === 'done', '★ Skip counts as done')
  ok(!(await has(p, S.table)), 'Skip on the offer deals nothing')
  await p.reload({ waitUntil: 'networkidle2', timeout: 90000 })
  await sleep(5000)
  ok(!(await has(p, '[data-testid="magi-tut-offer"]')), '★ reload after Skip: no offer')
  await p.screenshot({ path: `${out}/e-after-skip.png` })
  // the Full lobby (?home=0, kept reachable by M503 s6) still carries the signed Triad / How to Play lines
  await p.goto(`${url}/magi?home=0`, { waitUntil: 'networkidle2', timeout: 90000 })
  await poll(() => has(p, '[data-magi-stakes]'))
  const lobby = await bodyFlat(p)
  ok(lobby.includes('Triad (40 pts): 3 cards, same element, rune and spirit'), '★ lobby Triad line = signed lobby.triad')
  ok(lobby.includes('Triad (40 pts) — 3 identical cards (same element, rune and spirit)') && lobby.includes('Spectrum (25 pts) — same element and rune, 3 different spirits'),
    'How to Play Triad + Spectrum lines = signed')
  ok(!lobby.includes('Same spirit × 3'), 'the old Triad line is gone')
  await ctx.close()
}
}

ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(`\n${fails.length ? 'FAIL' : 'PASS'} ${fails.length} failed  legs: ${LEGS.join('+')}  (shots: ${outBase}-390 / -1280)`)
process.exit(fails.length ? 1 : 0)
