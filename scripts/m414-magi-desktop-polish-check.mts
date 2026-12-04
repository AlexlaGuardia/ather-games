// ── M414 MAGI DESKTOP POLISH (2026-12-04, Jin play lane on loan) ─────────────────────────────────────────────────────
// Alex 12-04 06:20: the desktop hand is clumped for no reason -> spread evenly when the space allows; the bottom-left
// play-by-play -> a turn counter + the LAST 3 moves, newest bright, oldest dull.
//   legs: 1280 · 1920 · 1280 ?table3d=1 · 390 phone (unchanged: no desktop log, no spread)
//   desktop: sit down, play 3 of my turns (draw from the deck, discard the drawn card) -> hand gaps all equal and >= 0;
//   the log shows 'Turn N' + exactly 3 moves, opacity newest > middle > oldest. Then: the 1920 gap > the 1280 gap.
// Solo table: nothing is saved but the local purse of this fresh browser; no Marks are spent.
//   npx tsx scripts/m414-magi-desktop-polish-check.mts [--url https://ather.games] [--out docs/looks/m414-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, existsSync } from 'fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m414-2026-12-04')
mkdirSync(out, { recursive: true })
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fail = 0
const ok = (leg: string, c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} [${leg}] ${m}`); if (!c) fail++ }

const waitMyTurn = (p: Page) => p.waitForFunction(() => { const b = document.querySelector('[data-testid="magii-draw"]') as HTMLButtonElement | null; return !!b && !b.disabled }, { timeout: 120000 }).then(() => true, () => false)
const clickSel = async (p: Page, sel: string) => { const el = await p.$(sel); if (!el) return false; await el.evaluate(e => (e as HTMLElement).click()); return true }
const readGaps = (p: Page) => p.evaluate(() => {
  const cs = [...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(e => e.getBoundingClientRect()).sort((a, b) => a.left - b.left)
  return { n: cs.length, w: cs[0]?.width ?? 0, gaps: cs.slice(1).map((r, k) => Math.round(r.left - cs[k].right)) }
})
const readLog = (p: Page) => p.evaluate(() => ({
  turn: document.querySelector('[data-testid="magii-log-turn"]')?.textContent?.trim() ?? null,
  moves: [...document.querySelectorAll('[data-testid="magii-log-move"]')].map(e => ({ t: e.textContent?.trim() ?? '', o: Number(getComputedStyle(e).opacity) })),
}))

async function sit(p: Page, query: string) {
  await skipMagiTutorial(p)
  await p.goto(`${url}/magi${query}`, { waitUntil: 'networkidle2', timeout: 90000 })
  await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await sleep(600)
  for (const el of await p.$$('button')) {
    if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { await el.evaluate(e => (e as HTMLElement).click()); break }
  }
}

async function desktop(W: number, H: number, query: string): Promise<number | null> {
  const leg = `${W}${query}`
  const p = await br.newPage()
  const errs: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  await p.setViewport({ width: W, height: H })
  await sit(p, query)
  let turns = 0
  for (; turns < 3; turns++) {
    if (!(await waitMyTurn(p))) break
    await sleep(500)
    await clickSel(p, '[data-testid="magii-draw"]')
    const pend = await p.waitForSelector('[data-testid="magii-pending-card"]', { timeout: 8000 }).then(() => true, () => false)
    if (!pend) break
    await sleep(400)
    await clickSel(p, '[data-testid="magii-pending-card"] > *'); await sleep(300)
    if (!(await clickSel(p, '[data-testid="m388-discard"]'))) break
    await sleep(700)
  }
  ok(leg, turns === 3, `played ${turns} of my turns`)
  await waitMyTurn(p); await sleep(900)
  const g = await readGaps(p)
  const even = g.gaps.length > 0 && Math.max(...g.gaps) - Math.min(...g.gaps) <= 1
  ok(leg, g.n === 8 && even && Math.min(...g.gaps) >= 0, `hand of ${g.n} (card ${Math.round(g.w)} px), gaps even and no overlap: ${g.gaps.join(' ')}`)
  const L = await readLog(p)
  ok(leg, !!L.turn && /^Turn \d+$/.test(L.turn), `turn counter '${L.turn}'`)
  const o = L.moves.map(m => m.o)
  ok(leg, L.moves.length === 3 && o[2] > o[1] && o[1] > o[0], `exactly 3 moves, newest > middle > oldest (${L.moves.map(m => `${m.o}:${m.t}`).join(' | ')})`)
  const clash = await p.evaluate(() => {
    const lb = document.querySelector('[data-testid="magii-log"]')?.getBoundingClientRect()
    if (!lb) return -1
    return [...document.querySelectorAll('[data-testid="magii-hand-card"]')].map(e => e.getBoundingClientRect())
      .filter(r => r.left < lb.right && r.right > lb.left && r.top < lb.bottom && r.bottom > lb.top).length
  })
  ok(leg, clash === 0, `the log box overlaps no hand card (${clash})`)
  ok(leg, errs.length === 0, `0 page errors ${errs.slice(0, 2).join(' ; ')}`)
  const f = `${out}/${W}${query ? '-table3d' : ''}.png`; await p.screenshot({ path: f }); console.log(`shot ${f}`)
  await p.close()
  return even ? g.gaps[0] : null
}

try {
  const g1280 = await desktop(1280, 800, '')
  const g1920 = await desktop(1920, 1080, '')
  await desktop(1280, 800, '?table3d=1')
  ok('1280/1920', g1280 !== null && g1920 !== null && g1920 > g1280, `the 1920 gap ${g1920} > the 1280 gap ${g1280}`)
  // 390 phone: the phone table, unchanged (no desktop log block, no spread hand)
  const p = await br.newPage()
  await p.setUserAgent(UA_PHONE); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  await sit(p, '')
  await waitMyTurn(p); await sleep(900)
  const ph = await p.evaluate(() => ({ log: !!document.querySelector('[data-testid="magii-log"]'), spread: !!document.querySelector('[data-testid="m387-hand"][data-spread]:not([data-spread=""])'), cards: document.querySelectorAll('[data-testid="magii-hand-card"]').length }))
  ok('390', ph.cards >= 8 && !ph.log && !ph.spread, `phone table unchanged: ${ph.cards} cards, desktop log ${ph.log}, spread ${ph.spread}`)
  const f = `${out}/390.png`; await p.screenshot({ path: f }); console.log(`shot ${f}`)
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
