// ── MAGI FEEL2: full-match check (2026-12-03, Jin sprites) ───────────────────────────────────────────────────────
// Plays ONE whole solo match at /magi on a 390x844 phone, by tap, start to the Play Again screen:
//   my turn: draw -> (Call Magi if the hand is complete) else discard the pending card. Repeats to game over.
// Measures the tempo: how long I wait from my discard to my next turn (the dead time while the three regulars play),
// counts my turns, and records frame strips of one turn (draw + discard, each frozen at 0/60/140/300 ms into the move's
// own animations; same for both flags) for the before/after look.
// PASS = the match reaches game over, 0 page errors, (default) the feel2 layer is on (data-feel2="1"); with --off it is the OLD match (?feel2=0, no data-feel2) (data-feel2="1").
// Solo table: nothing is saved but the local purse; no Marks are spent.
//   npx tsx scripts/magi-feel2-match-check.mts [--url https://ather.games] [--off] [--out docs/looks/magi-feel-2026-12-03] [--tag after]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/magi-feel-2026-12-03')
const feel2 = !process.argv.includes('--off') // M376: feel2 is the default; --off = ?feel2=0, the old match
const tag = flag('--tag', feel2 ? 'feel2' : 'feel1')
mkdirSync(out, { recursive: true })
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const shot = async (p: Page, n: string) => { const f = `${out}/${tag}-${n}.png`; await p.screenshot({ path: f }); return f }
const tapSel = async (p: Page, sel: string) => { const el = await p.$(sel); if (!el) return false; await el.tap(); return true }
// film frames: every animation that started in the last 1.5 s (the move's own) is paused and seeked to `ms`, so a frame
// shows the motion at that point exactly (a 2x screenshot on this box takes longer than the whole animation)
const freezeAt = (p: Page, ms: number) => p.evaluate((t: number) => {
  for (const a of document.getAnimations()) {
    const age = Number(a.currentTime ?? 1e9)
    const w = window as unknown as { __f2fz?: Animation[] }
    w.__f2fz ??= []
    if (!w.__f2fz.includes(a) && age > 1500) continue
    if (!w.__f2fz.includes(a)) w.__f2fz.push(a)
    a.pause(); a.currentTime = t
  }
}, ms)
const thaw = (p: Page) => p.evaluate(() => { const w = window as unknown as { __f2fz?: Animation[] }; (w.__f2fz ?? []).forEach(a => a.play()); w.__f2fz = [] })
const isOver = (p: Page) => p.evaluate(() => /Play Again/.test(document.body.innerText))
try {
  const p = await br.newPage()
  await skipMagiTutorial(p)  // M401: past the first-visit lesson offer
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  await p.evaluateOnNewDocument('self.__name = (f) => f') // tsx keepNames wraps named fns in __name
  await p.setUserAgent(UA)
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  await p.goto(`${url}/magi${feel2 ? '' : '?feel2=0'}`, { waitUntil: 'networkidle2', timeout: 90000 })
  await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await sleep(1200)
  for (const el of await p.$$('button')) {
    if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await el.tap(); break }
  }
  ok(await p.waitForSelector('[data-testid="m376-phone-table"]', { timeout: 30000 }).then(() => true, () => false), 'the phone table is up')
  const f2 = await p.$eval('[data-testid="m376-phone-table"]', e => e.getAttribute('data-feel2')).catch(() => null)
  ok(feel2 ? f2 === '1' : f2 !== '1', `feel2 layer ${feel2 ? 'on' : 'off'} (data-feel2=${f2})`)

  const waits: number[] = []
  let turns = 0, called = false, over = false, lastDone = 0
  const t0 = Date.now()
  while (Date.now() - t0 < 420000 && turns < 60) {
    // my turn (draw button live) or game over
    const r = await p.waitForFunction(() => {
      if (/Play Again/.test(document.body.innerText) || document.querySelector('[data-testid="f2-magi-moment"]')) return 'over'
      const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null
      return b && !b.disabled ? 'turn' : false
    }, { timeout: 90000, polling: 50 }).then(h => h.jsonValue(), () => 'stuck')
    if (r === 'over') {
      await sleep(450); await shot(p, 'over-moment')
      over = await p.waitForFunction(() => /Play Again/.test(document.body.innerText), { timeout: 8000 }).then(() => true, () => false)
      await sleep(350); await shot(p, 'over-tally')
      break
    }
    if (r === 'stuck') { console.log('stuck: no turn, no game over in 90 s'); break }
    if (lastDone) waits.push(Date.now() - lastDone)
    turns++
    const film = turns === 2
    if (feel2 && turns === 1) {
      // Alex 12-03: tap a group -> its cards fan out (all whole), tap away -> back, tap another group -> the fan moves
      const fanState = () => p.evaluate(() => [...document.querySelectorAll('[data-testid="m376-group"]')].map(g => {
        // layout boxes (offsetLeft/Width: before the fan's small rotation, which would widen a bounding rect)
        const r = [...g.querySelectorAll('[data-testid="magii-hand-card"]')].map(c => { const e = c as HTMLElement; return { left: e.offsetLeft, right: e.offsetLeft + e.offsetWidth, width: e.offsetWidth } }).sort((a, b) => a.left - b.left)
        const whole = r.every((x, i) => i === 0 || x.left - r[i - 1].left >= 0.7 * r[i - 1].width) && r.every(x => x.left >= 0 && x.right <= innerWidth)
        return { fanned: g.getAttribute('data-fanned') === '1', whole }
      }))
      const front = (gi: number) => `[data-testid="m376-group"]:nth-child(${gi + 1}) [data-testid="magii-hand-card"]:last-child button`
      // M387 s1b: tap the top card's OWN visible part (its left quarter): its centre sits on the edge of the next stack's
      // back card, and el.tap() at the centre landed on the next group (fan legs now run on nearly every deal and caught it)
      // and with a group fanned, the next stack is partly under the raised fan: tap the first spot where the top card is the
      // topmost element (what a thumb sees), none = the group is unreachable and the leg fails
      const tapGroup = async (gi: number) => {
        const pt = await p.evaluate((sel: string) => {
          const el = document.querySelector(sel)
          if (!el) return null
          const r = el.getBoundingClientRect()
          for (const fy of [0.4, 0.6, 0.8, 0.9]) for (let x = r.left + 3; x < r.right - 2; x += 3) {
            const y = r.top + r.height * fy
            if (y > innerHeight - 2 || x < 0 || x > innerWidth - 1) continue
            const hit = document.elementFromPoint(x, y)
            if (hit && el.contains(hit)) return { x: Math.round(x), y: Math.round(y) }
          }
          return null
        }, front(gi))
        if (pt) await p.touchscreen.tap(pt.x, pt.y)
        else console.log(`no visible spot on group ${gi + 1}'s top card`)
      }
      // M387 s1b: sets AND partial groups stack, so a deal holds >=1 group ~100% and >=2 ~85% (hand-stacks.test); each fan leg runs when its group exists
      const nGroups = (await fanState()).length
      if (nGroups >= 1) {
        await tapGroup(0); await sleep(450)
        const f1 = await fanState()
        ok(f1[0]?.fanned && f1[0]?.whole && f1.slice(1).every(g => !g.fanned), `tap group 1 -> it fans, every card >=70% shown (${JSON.stringify(f1)})`)
        await shot(p, 'fan-1')
        if (nGroups >= 2) {
          await tapGroup(1); await sleep(450)
          const f2s = await fanState()
          ok(!f2s[0]?.fanned && f2s[1]?.fanned && f2s[1]?.whole, `tap group 2 -> the fan moves there (${JSON.stringify(f2s)})`)
          await shot(p, 'fan-2')
        } else console.log('SKIP tap group 2 (one stack this deal)')
        await p.touchscreen.tap(195, 330); await sleep(450)
        const f3 = await fanState()
        ok(f3.every(g => !g.fanned), `tap away -> the fan folds back (${JSON.stringify(f3)})`)
      } else console.log('SKIP fan legs (no stack this deal)')
      const solid = await p.$eval('[data-testid="magii-hand-card"] .f2-solid > div > *', e => getComputedStyle(e).backgroundColor).catch(() => 'none')
      ok(solid === 'rgb(12, 10, 22)', `hand cards solid (background ${solid})`)
    }
    await tapSel(p, '[data-testid="magii-draw"]')
    if (film) { for (const ms of [0, 60, 140, 300]) { await freezeAt(p, ms); await shot(p, `t-draw-${String(ms).padStart(3, '0')}`) } await thaw(p) }
    await p.waitForSelector('[data-testid="magii-pending-card"]', { timeout: 10000 }).catch(() => {})
    await sleep(film ? 400 : 350) // feel2's draw flip is 300 ms; mid-flip the card is edge-on and cannot be tapped
    const complete = await p.$eval('[data-testid="m376-call"]', e => e.className.includes('bg-gold')).catch(() => false)
    if (complete) {
      await tapSel(p, '[data-testid="m376-call"]'); called = true
      await sleep(300); await shot(p, 'call-300'); await sleep(700); await shot(p, 'call-1000')
      lastDone = Date.now(); continue
    }
    await tapSel(p, '[data-testid="magii-pending-card"] button')
    if (film) { await sleep(250); await shot(p, 't-lift') }
    await tapSel(p, '[data-testid="magii-pending-card"] button')
    if (film) { for (const ms of [0, 60, 140, 300]) { await freezeAt(p, ms); await shot(p, `t-disc-${String(ms).padStart(3, '0')}`) } await thaw(p) }
    if (film) { await sleep(700); await shot(p, 't-npc-1000') }
    lastDone = Date.now()
  }
  if (!over) over = await isOver(p)
  await sleep(1500)
  await shot(p, 'end')
  const avg = waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : 0
  console.log(`tempo: ${turns} turns, wait between my turns avg ${avg} ms (min ${Math.min(...waits)} max ${Math.max(...waits)}), I called Magi: ${called}, match ${Math.round((Date.now() - t0) / 1000)} s`)
  ok(over, `the match reaches game over (${turns} turns)`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
