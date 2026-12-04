// M416 s5 POLISH check: Mana'nana at 1280x800 desktop, throwaway context each.
//   npx tsx scripts/m416s5-polish-check.mts [--url https://ather.games] [--out docs/looks/m416-s5-2026-12-04]
// Asserts (#8 keys): hovering an orb lifts it; Esc opens the pause menu, Resume closes it, Esc toggles
// it shut; a drag while paused spends no move; R restarts (moves + score reset); M toggles mute.
// (#11) an Endless run played to OUT OF MOVES shows 3 run stats with numbers and an 'N from your best'
// nudge equal to best - score. (#12c) no emoji glyph (Extended_Pictographic) in the visible text of
// the home, board, pause menu, end screen or story trail. 0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m416s5')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const clickText = (p: Page, t: string) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
// visible emoji in the page text + any svg-less button whose only content is an emoji
const emoji = (p: Page) => p.evaluate(() => { const t = document.body.innerText; return [...t.matchAll(/\p{Extended_Pictographic}/gu)].map(m => m[0]).join('') })

// same bot as m416s2/s3: the adjacent swap that makes the longest line (labels = orb names)
const pick = (p: Page) => p.evaluate(() => {
  const g = document.querySelector('[data-board] .grid') as HTMLElement
  const cells = [...g.children] as HTMLElement[]
  const lab = cells.map(c => c.getAttribute('aria-label') ?? '')
  const locked = cells.map(c => c.tagName !== 'BUTTON' || !!c.querySelector('.border-\\[\\#e7c878\\]'))
  const W = 8
  const run = (b: string[], i: number) => { const x = i % W, y = (i / W) | 0, c = b[i]; if (!c || c === 'Cloud-puff') return 0; let h = 1, v = 1
    for (let k = x - 1; k >= 0 && b[y * W + k] === c; k--) h++; for (let k = x + 1; k < W && b[y * W + k] === c; k++) h++
    for (let k = y - 1; k >= 0 && b[k * W + x] === c; k--) v++; for (let k = y + 1; k < W && b[k * W + x] === c; k++) v++
    return Math.max(h >= 3 ? h : 0, v >= 3 ? v : 0) }
  let best: [number, number, number] | null = null
  for (let i = 0; i < 64; i++) for (const j of [i + 1, i + W]) {
    if (j >= 64 || (j === i + 1 && j % W === 0) || locked[i] || locked[j]) continue
    const b = lab.slice(); [b[i], b[j]] = [b[j], b[i]]; const s = Math.max(run(b, i), run(b, j))
    if (s && (!best || s > best[2])) best = [i, j, s] }
  if (!best) return null
  const ctr = (i: number) => { const r = cells[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
  return { a: ctr(best[0]), b: ctr(best[1]) }
})
const hud = (p: Page, k: string) => p.evaluate((k) => Number((document.querySelector(`[data-hud="${k}"]`)?.lastElementChild?.textContent ?? 'NaN').replace(/,/g, '')), k)
const drag = async (p: Page, mv: { a: number[]; b: number[] }) => { await p.mouse.move(mv.a[0], mv.a[1]); await p.mouse.down(); await p.mouse.move(mv.b[0], mv.b[1], { steps: 4 }); await p.mouse.up() }
// wait until the board is idle (the grid carries data-live) or the run ended
const idle = async (p: Page) => { for (let t = 0; t < 80; t++) { if (await p.evaluate(() => !!document.querySelector('[data-board] .grid[data-live]') || /OUT OF MOVES/.test(document.body.innerText))) return true; await sleep(150) } return false }
const has = (p: Page, sel: string) => p.evaluate((s) => !!document.querySelector(s), sel)

{
  console.log('== 1280 Endless: keys, hover, end screen')
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 })
  await p.evaluate(() => localStorage.setItem('manana.best', '999999')) // a best this run cannot reach -> the nudge shows
  await p.reload({ waitUntil: 'networkidle2' }); await sleep(800)
  const eHome = await emoji(p); chk('home: no emoji glyphs', eHome === '', JSON.stringify(eHome))
  await p.screenshot({ path: `${out}/a-home.png` })
  chk('endless opens', await clickText(p, 'Endless')); await sleep(1800)
  const eBoard = await emoji(p); chk('board: no emoji glyphs', eBoard === '', JSON.stringify(eBoard))

  // hover lift
  const hov = await p.evaluate(() => { const c = document.querySelectorAll('[data-board] .grid > button')[20] as HTMLElement; const r = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
  const tf0 = await p.evaluate(() => getComputedStyle(document.querySelectorAll('[data-board] .grid > button')[20].querySelector('.manana-gem')!).transform)
  await p.mouse.move(hov[0], hov[1]); await sleep(350)
  const tf1 = await p.evaluate(() => getComputedStyle(document.querySelectorAll('[data-board] .grid > button')[20].querySelector('.manana-gem')!).transform)
  const lifted = (() => { const m = tf1.match(/matrix\(([^)]+)\)/); if (!m) return false; const v = m[1].split(',').map(Number); return v[0] > 1.02 && v[5] < -1 })()
  chk('hover lifts an orb', lifted, `${tf0} -> ${tf1}`)
  await p.screenshot({ path: `${out}/b-hover.png` })

  // play one move, then R restarts
  const m0 = await hud(p, 'MOVES')
  const mv = await pick(p); if (mv) await drag(p, mv)
  await sleep(400); await idle(p); await sleep(300)
  const m1 = await hud(p, 'MOVES'), s1 = await hud(p, 'SCORE')
  chk('a move spends a move', m1 === m0 - 1 && s1 > 0, `moves ${m0}->${m1} score ${s1}`)

  // Esc pause menu
  await p.mouse.move(5, 5)
  await p.keyboard.press('Escape'); await sleep(250)
  chk('Esc opens the pause menu', await has(p, '[data-pause]'))
  const ePause = await emoji(p); chk('pause: no emoji glyphs', ePause === '', JSON.stringify(ePause))
  await p.screenshot({ path: `${out}/c-pause.png` })
  const mv2 = await pick(p); if (mv2) await drag(p, mv2); await sleep(900)
  chk('a drag while paused spends no move', (await hud(p, 'MOVES')) === m1 && (await has(p, '[data-pause]')))
  await p.evaluate(() => (document.querySelector('[data-pause-act="resume"]') as HTMLButtonElement)?.click()); await sleep(250)
  chk('Resume closes the pause menu', !(await has(p, '[data-pause]')))
  await p.keyboard.press('Escape'); await sleep(200); const reopened = await has(p, '[data-pause]')
  await p.keyboard.press('Escape'); await sleep(200)
  chk('Esc toggles the menu open and shut', reopened && !(await has(p, '[data-pause]')))
  // Space on the focused Resume button acts once: it resumes, and does not also fire anything twice
  await p.keyboard.press('Escape'); await sleep(250)
  await p.keyboard.press('Space'); await sleep(250)
  chk('Space on the pause menu acts once (Resume)', !(await has(p, '[data-pause]')))

  await p.keyboard.press('KeyR'); await sleep(700)
  const m2 = await hud(p, 'MOVES'), s2 = await hud(p, 'SCORE')
  chk('R restarts (moves + score reset)', m2 === 25 && s2 === 0, `moves ${m1}->${m2} score ${s1}->${s2}`)

  // M toggles mute
  const mu0 = await p.evaluate(() => document.querySelector('[data-mute]')?.getAttribute('data-mute'))
  await p.keyboard.press('KeyM'); await sleep(200)
  const mu1 = await p.evaluate(() => document.querySelector('[data-mute]')?.getAttribute('data-mute'))
  await p.keyboard.press('KeyM'); await sleep(200)
  const mu2 = await p.evaluate(() => document.querySelector('[data-mute]')?.getAttribute('data-mute'))
  chk('M toggles mute (and back)', !!mu0 && mu1 !== mu0 && mu2 === mu0, `${mu0}->${mu1}->${mu2}`)

  // play the run out
  let moves = 0
  const ended = () => p.evaluate(() => !!document.querySelector('[data-run-stats]') || /OUT OF MOVES/.test(document.body.innerText))
  for (; moves < 160 && !(await ended()); moves++) {
    const m = await pick(p); if (!m) { await sleep(500); continue }
    await drag(p, m); await sleep(350); await idle(p); await sleep(250)
  }
  await sleep(600)
  const end = await p.evaluate(() => {
    const st = [...document.querySelectorAll('[data-run-stats] [data-stat]')].map(e => ({ k: e.getAttribute('data-stat'), v: e.firstElementChild?.textContent ?? '', l: e.lastElementChild?.textContent ?? '' }))
    const fb = document.querySelector('[data-from-best]')
    return { out: /OUT OF MOVES/.test(document.body.innerText), st, gap: fb ? Number(fb.getAttribute('data-from-best')) : null, fbText: fb?.textContent ?? '' }
  })
  const score = await hud(p, 'SCORE')
  chk('the run ends OUT OF MOVES', end.out, `after ${moves} bot moves`)
  chk('end screen shows 3 run stats with numbers', end.st.length === 3 && end.st.every(s => /^\d[\d,]*$/.test(s.v) && s.l.length > 3), JSON.stringify(end.st))
  chk('biggest cascade >= 1 after a real run', Number(end.st.find(s => s.k === 'cascade')?.v ?? 0) >= 1)
  chk("'N from your best' = best - score", end.gap === 999999 - score && end.fbText.includes((999999 - score).toLocaleString('en-US')), `gap=${end.gap} score=${score} text=${end.fbText}`)
  const eEnd = await emoji(p); chk('end screen: no emoji glyphs', eEnd === '', JSON.stringify(eEnd))
  await p.screenshot({ path: `${out}/d-end.png` })
  chk('endless: 0 page errors', errs.length === 0, errs.join(' | '))
  await ctx.close()
}

{
  console.log('== 1280 Story trail (locks, flag, token)')
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 })
  await p.evaluate(() => localStorage.setItem('manana.quest.level', '3'))
  await p.reload({ waitUntil: 'networkidle2' }); await sleep(800)
  chk('story opens', await clickText(p, 'Story')); await sleep(1500)
  const eTrail = await emoji(p); chk('trail: no emoji glyphs (locks, flag, token are SVG)', eTrail === '', JSON.stringify(eTrail))
  chk('locked pitstops carry an SVG lock', await p.evaluate(() => document.querySelectorAll('svg[aria-label="locked"]').length >= 3))
  await p.screenshot({ path: `${out}/e-trail.png` })
  chk('trail: 0 page errors', errs.length === 0, errs.join(' | '))
  await ctx.close()
}
await br.close()
console.log(`m416s5-polish: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
