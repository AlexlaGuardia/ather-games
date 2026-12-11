// ── M543 s3 MAGI POLISH (2026-12-11, Jin magi lane; the s1 reviewer's nits) ─────────────────────────────────────────
// (a) phone 390: the hand was a clipped fan (cards cut flush at the screen bottom, buried stack cards ~20 px slivers).
//     Now every hand card keeps a visible tap strip >= 36 px and its bottom edge (its rune) on screen.
// (b) desktop 1280: a set's colour bar over the hand ran through the turn log's last line. Now no log text rect meets a
//     bar, and the log's text ends above the bar's band (7 px over the hand), set or no set.
// (c) phone: the 'Turn N' label top right was near invisible on the wood. Now its contrast against what is behind it
//     (sampled from the screen with the text hidden) is >= 4.5.
//   phone (390x844 touch) · desktop (1280x800 mouse). Solo table, free stake: nothing saved but this browser's purse.
//   npx tsx scripts/m543-magi-polish-check.mts [--leg phone|desktop] [--url https://ather.games] [--out docs/looks/m543-s3-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m543-s3-2026-12-11')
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
const waitMyTurn = (p: Page) => p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: 120000 }).then(() => true, () => false)

// the hand: for each card, the px along a row through its middle where a tap lands on it (elementFromPoint)
const handStrips = (p: Page) => p.evaluate(() => [...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(el => {
  const r = el.getBoundingClientRect()
  const y = Math.min(innerHeight - 2, r.top + r.height * 0.5)
  let px = 0
  for (let x = Math.max(0, Math.floor(r.left)); x < Math.min(innerWidth, Math.ceil(r.right)); x++) {
    const hit = document.elementFromPoint(x + 0.5, y)
    if (hit && el.contains(hit)) px++
  }
  return { card: el.getAttribute('data-card'), strip: px, bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }
}))

// WCAG contrast of an element's text against what is actually behind it: the text colour from a 1x1 canvas paint (so any
// colour syntax resolves), the backdrop = the mean screen colour over the element's box with its text made transparent
async function contrastOf(p: Page, sel: string): Promise<{ ratio: number; fg: number[]; bg: number[] } | null> {
  const box = await p.evaluate((sel: string) => {
    const el = document.querySelector(sel) as HTMLElement | null
    if (!el) return null
    const c = document.createElement('canvas'); c.width = c.height = 1
    const g = c.getContext('2d')!
    g.fillStyle = getComputedStyle(el).color; g.fillRect(0, 0, 1, 1)
    const fg = [...g.getImageData(0, 0, 1, 1).data]
    // getComputedStyle().color carries alpha; a translucent text colour is composited later
    const m = getComputedStyle(el).color.match(/[\d.]+/g)?.map(Number) ?? []
    const alpha = /rgba|\/|color\(/.test(getComputedStyle(el).color) && m.length >= 4 ? m[m.length - 1] : 1
    el.dataset.m543Hold = el.style.color; el.style.color = 'transparent'
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height, fg: fg.slice(0, 3), alpha }
  }, sel)
  if (!box || box.w < 1) return null
  await sleep(100)
  const b64 = await p.screenshot({ clip: { x: box.x, y: box.y, width: box.w, height: box.h }, encoding: 'base64' }) as string
  await p.evaluate((sel: string) => { const el = document.querySelector(sel) as HTMLElement; el.style.color = el.dataset.m543Hold ?? '' }, sel)
  const bg = await p.evaluate(async (b64: string) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const g = c.getContext('2d')!; g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data
    const s = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2] }
    const n = d.length / 4
    return s.map(v => v / n)
  }, b64)
  const fg = box.fg.map((v, i) => v * box.alpha + bg[i] * (1 - box.alpha))
  const lum = (c: number[]) => {
    const [r, g, b] = c.map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a)
  return { ratio: (hi + 0.05) / (lo + 0.05), fg: fg.map(Math.round), bg: bg.map(Math.round) }
}

try {
  const p = await br.newPage()
  await skipMagiTutorial(p)
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  await p.evaluateOnNewDocument('self.__name = (f) => f')
  if (phone) { await p.setUserAgent(UA_PHONE); await p.setViewport({ width: W, height: H, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else await p.setViewport({ width: W, height: H })
  const sitDown = async () => {
    await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
    await p.waitForSelector('[data-home-play]', { timeout: 30000 }).catch(() => {})
    await sleep(1000)
    if (await p.$('[data-stake="0"]')) await p.click('[data-stake="0"]')
    const play = await p.$('[data-home-play]')
    if (play) { await play.evaluate(e => e.scrollIntoView({ block: 'center' })); phone ? await play.tap() : await play.click() }
    const mine = await waitMyTurn(p)
    await sleep(1500)
    return mine
  }
  // desktop: the bar only paints for a complete set (and a set brings the legend under the hand, which lifts the hand row
  // toward the log: the case the reviewer saw), so deal again until my hand holds one
  const hasSetBar = () => p.evaluate(() => [...document.querySelectorAll('[data-testid="m387-hand"] [data-testid="m376-group"]')]
    .some(e => (e.getAttribute('data-set') ?? '') !== ''))
  let mine = await sitDown(), deals = 1
  if (!phone) while (mine && !(await hasSetBar()) && deals < 14) { mine = await sitDown(); deals++ }
  ok(mine, `my turn comes round (deal ${deals})`)
  if (!phone) ok(await hasSetBar(), `a hand with a set (its colour bar) to measure against (${deals} deals)`)

  if (phone) {
    // (a) the hand
    const strips = await handStrips(p)
    console.log('hand', JSON.stringify(strips))
    ok(strips.length >= 8, `8 hand cards (${strips.length})`)
    ok(strips.every(s => s.strip >= 36), `every hand card's tap strip >= 36 px (${strips.map(s => s.strip).join(',')})`)
    ok(strips.every(s => s.bottom <= H), `every hand card's bottom edge on screen (max bottom ${Math.max(...strips.map(s => s.bottom))} <= ${H})`)
    ok(strips.every(s => s.left >= 0 && s.right <= W), 'no hand card clipped at the sides')
    // the deck and the chat button stay clear of the hand
    const rects = await p.evaluate(() => {
      const r = (s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right } }
      return { deck: r('[data-testid="magii-draw"]'), chat: r('[data-testid="m543-chat"]'), hand: [...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(e => e.getBoundingClientRect().top) }
    })
    const handTop = Math.min(...rects.hand)
    ok(!!rects.deck && rects.deck.b <= handTop, `the deck sits above the hand (deck bottom ${Math.round(rects.deck?.b ?? -1)} <= hand top ${Math.round(handTop)})`)
    ok(!!rects.chat && rects.chat.b <= 80, `the chat button stays top right (${JSON.stringify(rects.chat)})`)
    await shot(p, 'a-phone-hand')
    // (c) the Turn label
    const c = await contrastOf(p, '[data-testid="m543-turn"]')
      ?? await p.evaluate(() => { // pre-s3 build: the label has no testid; find it by its text
        const el = [...document.querySelectorAll('[data-testid="m376-phone-table"] span')].find(e => /^Turn \d+$/.test(e.textContent ?? ''))
        if (el) el.setAttribute('data-testid', 'm543-turn')
        return null
      }).then(() => contrastOf(p, '[data-testid="m543-turn"]'))
    ok(!!c && c.ratio >= 4.5, `Turn label contrast >= 4.5 (${c ? c.ratio.toFixed(2) : 'none'} fg ${c?.fg} bg ${c?.bg})`)
    // and after a tap: a stack card lifts, the rest still on screen
    await shot(p, 'b-phone-turn-label')
  } else {
    // (b) the turn log vs the hand's set bars
    const g = await p.evaluate(() => {
      const log = document.querySelector('[data-testid="magii-log"]')
      const texts: { t: number; b: number; l: number; r: number; s: string }[] = []
      for (const e of log ? [...log.querySelectorAll('p')] : []) {
        const rg = document.createRange(); rg.selectNodeContents(e)
        for (const q of rg.getClientRects()) texts.push({ t: q.top, b: q.bottom, l: q.left, r: q.right, s: (e.textContent ?? '').slice(0, 30) })
      }
      const bars = [...document.querySelectorAll('[data-testid="m387-hand"] [data-testid="m376-group"]')].map(e => {
        const q = e.getBoundingClientRect(); return { t: q.top, b: q.bottom, l: q.left, r: q.right, bg: getComputedStyle(e).backgroundColor }
      })
      const hand = document.querySelector('[data-testid="m387-hand"]')?.getBoundingClientRect()
      return { texts, bars, handTop: hand ? hand.top : null }
    })
    console.log('log', JSON.stringify(g))
    const hit = (a: { t: number; b: number; l: number; r: number }, b: { t: number; b: number; l: number; r: number }) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b
    ok(g.texts.length >= 2, `the turn log has text (${g.texts.length} line rects)`)
    ok(g.handTop !== null, 'the hand row is there')
    const crossed = g.texts.filter(t => g.bars.some(b => hit(t, b)))
    ok(crossed.length === 0, `no set bar crosses a log line (${crossed.map(t => t.s).join(' | ') || 'none'}; ${g.bars.length} bars)`)
    const lowest = Math.max(...g.texts.map(t => t.b))
    ok(g.handTop !== null && lowest <= g.handTop - 8, `the log's text ends above the bar band (text bottom ${Math.round(lowest)} <= hand top ${Math.round(g.handTop ?? 0)} - 8)`)
    await shot(p, 'a-desktop-log')
  }
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 2).join(' | ')})`)
} catch (e) {
  ok(false, `threw: ${e}`)
} finally {
  await br.close()
}
console.log(fail ? `RESULT FAIL ${fail}` : 'RESULT PASS')
