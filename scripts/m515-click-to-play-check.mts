// BETA M515 (Alex 12-09, M510 walk 1 #8): a fresh keeper's first unlocked screen on the continent (after the creator, the opening)
// is ONE 'Click to play' card ([data-click-play]), never the 'Click to resume' pill; after the first click on the game the card never
// shows again that session: a later pointer-lock loss (Esc = exitPointerLock) + a re-click shows the resume pill, not the card.
// Desktop 1280x800, no owner key, never the Wilds. Waits that gate an assert count GAME time (scripts/lib/game-time.mts).
// s3: the words are the SIGNED lark batch 12-09d MAIN lines (Alex 12-10), asserted literally here, and the subline sits on ONE line.
//   npx tsx scripts/m515-click-to-play-check.mts [--url https://ather.games] [--out docs/looks/m515-s3-2026-12-10]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
import { COPY } from '../src/app/shimmer/open/shared/click-to-play-state'
const CLICK_TO_PLAY = COPY.title
const SIGNED = { title: 'Click to play', sub: '"W" "A" "S" "D" to move · mouse to look · "Esc" to pause' }   // lark 12-09d MAIN, signed 12-10
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m515-s3-2026-12-10')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800']

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS, protocolTimeout: 600000 })
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // a recorder from the first frame: every [data-click-play] card and every 'Click to resume' pill as it appears, with the time
  await p.evaluateOnNewDocument(`(() => { const w = window; w.__m515 = []; const rec = () => {
      const card = !!document.querySelector('[data-click-play]'); const pill = [...document.querySelectorAll('div')].some(d => d.childNodes.length === 1 && /^Click to resume$/i.test(d.textContent || ''))
      const last = w.__m515[w.__m515.length - 1]; if (!last || last.card !== card || last.pill !== pill) w.__m515.push({ at: performance.now(), path: location.pathname, card, pill }) }
    const go = () => new MutationObserver(rec).observe(document.documentElement, { childList: true, subtree: true, characterData: true }); if (document.documentElement) go(); else document.addEventListener('DOMContentLoaded', go) })()`)
  const clk = await installGameClock(p)
  const state = () => p.evaluate(`(() => ({ card: !!document.querySelector('[data-click-play]'), cardText: document.querySelector('[data-click-play]')?.textContent ?? null, hearth: !!document.querySelector('[data-click-play] .hearth-root'),
      pill: [...document.querySelectorAll('div')].some(d => d.childNodes.length === 1 && /^Click to resume$/i.test(d.textContent || '')), locked: !!document.pointerLockElement }))()`) as Promise<{ card: boolean; cardText: string | null; hearth: boolean; pill: boolean; locked: boolean }>
  const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(300) } return false }

  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000); await sleep(800)
    await (await p.$('[data-creator-done]'))?.click()
    await passBirthKit(p)
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `after creation the keeper is on the continent (${p.url()})`)
  // 1. the first unlocked screen: the card, not the pill
  const up = await waitFor(clk, async () => (await state()).card, { gameS: 60, capRealS: 400 })
  const s1 = await state()
  ok(up.ok && s1.card && s1.cardText === COPY.title + COPY.sub, `first load: the '${CLICK_TO_PLAY}' card is up, title + subline (${JSON.stringify(s1)}, ${up.gameS.toFixed(1)} game s)`)
  ok(s1.cardText === SIGNED.title + SIGNED.sub, `s3: the card says the signed 12-09d MAIN words (${JSON.stringify(s1.cardText)})`)
  const subBox = await p.evaluate(`(() => { const e = document.querySelector('[data-click-play-sub]'); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e)
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5; const range = document.createRange(); range.selectNodeContents(e); const t = range.getBoundingClientRect()
      return { lines: range.getClientRects().length, h: t.height, lh, textW: t.width, boxW: r.width, panelW: e.closest('.hearth-root')?.getBoundingClientRect().width ?? null } })()`) as { lines: number; h: number; lh: number; textW: number; boxW: number; panelW: number | null } | null
  ok(!!subBox && subBox.h < subBox.lh * 1.6 && subBox.textW <= subBox.boxW + 1, `s3: the subline fits on one line inside the card at 1280 (${JSON.stringify(subBox)})`)
  ok(s1.hearth, `first load: the card wears the Carved Hearth (wood frame + parchment, .hearth-root inside [data-click-play]) (M515 s2)`)
  ok(!s1.pill, `first load: no 'Click to resume' pill beside it`)
  await waitGameSeconds(clk, 1.5, { minRealS: 1 })
  await p.screenshot({ path: `${out}/click-to-play-1280.jpg`, type: 'jpeg', quality: 85 })
  const before = await p.evaluate(`window.__m515.filter(r => r.path.includes('/continent'))`) as { card: boolean; pill: boolean }[]
  ok(before.every(r => !r.pill), `the continent never showed the resume pill before the first click (${before.length} states)`)
  // 2. the first click on the game retires it
  const tClick = await p.evaluate('performance.now()') as number
  await p.mouse.click(640, 520)
  const gone = await waitFor(clk, async () => !(await state()).card, { gameS: 5, capRealS: 120 })
  const s2 = await state()
  ok(gone.ok, `after the first click the card is gone (${JSON.stringify(s2)})`)
  // 3. a later lock loss (Esc) + a re-lock: the card never comes back; an unlocked screen is the resume pill (or locked, nothing)
  await waitGameSeconds(clk, 2, { minRealS: 1 })
  await p.evaluate('document.exitPointerLock && document.exitPointerLock()')
  await waitGameSeconds(clk, 2, { minRealS: 1 })
  const s3 = await state()
  ok(!s3.card && (s3.locked || s3.pill), `after Esc: no card; the resume pill instead (${JSON.stringify(s3)})`)
  await p.screenshot({ path: `${out}/after-esc-resume-1280.jpg`, type: 'jpeg', quality: 85 })
  await p.mouse.click(640, 520)
  await waitGameSeconds(clk, 3, { minRealS: 1.5 })
  await p.evaluate('document.exitPointerLock && document.exitPointerLock()')
  await waitGameSeconds(clk, 2, { minRealS: 1 })
  const after = await p.evaluate(`window.__m515.filter(r => r.at > ${tClick} + 1)`) as { at: number; card: boolean; pill: boolean }[]
  const off = after.findIndex(r => !r.card)
  ok(off >= 0 && !after.slice(off).some(r => r.card), `the card never reappeared after the first click, through Esc + re-lock (${JSON.stringify(after.map(r => (r.card ? 'C' : '') + (r.pill ? 'P' : '') || '-'))})`)
  // 4. s3: the plot page (ather) in the SAME tab session: its first-load card is the same shared card, so it stays retired there too
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  await waitFor(clk, async () => (await p.evaluate(`!!document.querySelector('canvas')`)) as boolean, { gameS: 20, capRealS: 300 })
  await waitGameSeconds(clk, 4, { minRealS: 2 })
  const plot = await p.evaluate(`window.__m515.filter(r => r.path.includes('/ather'))`) as { card: boolean; pill: boolean }[]
  ok(plot.length > 0 && plot.every(r => !r.card) && !(await p.evaluate(`!!document.querySelector('[data-intro-card]')`)), `s3: the plot page in the same tab session never shows the card (${JSON.stringify(plot.map(r => (r.card ? 'C' : '') + (r.pill ? 'P' : '') || '-'))})`)
  // 5. s3: a NEW tab (fresh session, same keeper) on the plot: the card is the shared Hearth card with the signed words, not the old dark box
  const p2: Page = await p.browserContext().newPage()
  await p2.setViewport({ width: 1280, height: 800 })
  p2.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p2.evaluateOnNewDocument('window.__name = (f) => f')
  const clk2 = await installGameClock(p2)
  await p2.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  const plotCard = () => p2.evaluate(`(() => ({ intro: !!document.querySelector('[data-intro-card] [data-click-play]'), text: document.querySelector('[data-intro-card]')?.textContent ?? null,
      hearth: !!document.querySelector('[data-intro-card] .hearth-root'), oldBox: document.body.innerText.includes('your plot and the Wilds') }))()`) as Promise<{ intro: boolean; text: string | null; hearth: boolean; oldBox: boolean }>
  const pu = await waitFor(clk2, async () => (await plotCard()).intro, { gameS: 60, capRealS: 400 })
  await waitGameSeconds(clk2, 3, { minRealS: 2 })
  const pc = await plotCard()
  ok(pu.ok && pc.intro && pc.hearth && pc.text === SIGNED.title + SIGNED.sub && !pc.oldBox, `s3: a new tab's plot shows the Hearth card with the signed words, no old box (${JSON.stringify(pc)})`)
  await p2.screenshot({ path: `${out}/plot-click-to-play-1280.jpg`, type: 'jpeg', quality: 85 })
  await p2.mouse.click(640, 520)
  const pg = await waitFor(clk2, async () => !(await plotCard()).intro, { gameS: 5, capRealS: 120 })
  ok(pg.ok, `s3: the first click on the plot retires it`)
  ok(errs.length === 0, `no page errors (${errs.slice(0, 3).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
