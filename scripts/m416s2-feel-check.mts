// M416 s2 FEEL check: Mana'nana at 1280x800 and 390x844 portrait, throwaway context each.
//   npx tsx scripts/m416s2-feel-check.mts [--url https://ather.games] [--out docs/looks/m416-s2-2026-12-04]
// Asserts: Story BEST is the level best (not the Endless best); Endless starts at 25 moves; the bonus bar
// shows a target number; no 'ather meter' text; the Surge bar is visible + labelled; idle 6 s -> a hint
// wobbles 2 orbs; a match shows a '+N' popup; at 390 the board is >= 92% of the viewport width; 0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m416s2')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })

const clickText = (p: Page, t: string) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
const hud = (p: Page, k: string) => p.evaluate((k) => { const el = document.querySelector(`[data-hud="${k}"]`); return el ? Number((el.lastElementChild?.textContent ?? '').replace(/[^\d]/g, '')) : null }, k)

// the adjacent swap that makes the longest line (labels = orb names)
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

for (const vp of [{ tag: '1280', width: 1280, height: 800 }, { tag: '390', width: 390, height: 844 }]) {
  console.log(`== ${vp.tag}`)
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport({ width: vp.width, height: vp.height })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 })
  // a known Endless best; no Story progress or level bests
  await p.evaluate(() => { localStorage.setItem('manana.best', '4321'); localStorage.removeItem('manana.quest.best'); localStorage.setItem('manana.quest.level', '0') })
  await p.reload({ waitUntil: 'networkidle2' }); await sleep(1000)

  // ── Story: BEST is the level's own best (0 here), never the Endless 4321 ──
  chk(`${vp.tag} story opens`, await clickText(p, 'Story')); await sleep(1500)
  const played = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => !x.disabled && /^[^(]+$/.test(x.getAttribute('aria-label') ?? '') && x.querySelector('.rounded-full') && x.className.includes('z-[6]')); (b as HTMLButtonElement | undefined)?.click(); return !!b })
  chk(`${vp.tag} pitstop 1 opens`, played); await sleep(1600)
  const storyBest = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-hud]')].pop(); return { k: el?.getAttribute('data-hud'), v: Number((el?.lastElementChild?.textContent ?? '').replace(/[^\d]/g, '')) } })
  chk(`${vp.tag} Story BEST != Endless best`, storyBest.v !== 4321, JSON.stringify(storyBest))

  // ── Endless ──
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(800)
  chk(`${vp.tag} endless opens`, await clickText(p, 'Endless')); await sleep(1800)
  const mv = await hud(p, 'MOVES')
  chk(`${vp.tag} Endless starts at 25 moves`, mv === 25, `moves=${mv}`)
  chk(`${vp.tag} Endless BEST is the Endless best`, (await hud(p, 'BEST')) === 4321)
  const bar = await p.evaluate(() => { const t = document.querySelector('[data-bonus-target]'); return { target: Number(t?.getAttribute('data-bonus-target')), text: t?.textContent ?? '' } })
  chk(`${vp.tag} bonus bar shows a target number`, bar.target > 0 && bar.text.includes(bar.target.toLocaleString('en-US')), JSON.stringify(bar))
  const body = await p.evaluate(() => document.body.innerText.toLowerCase())
  chk(`${vp.tag} no 'ather meter' text`, !body.includes('ather meter'))
  const barName = await p.evaluate(() => document.querySelector('[data-bar-name]')?.textContent ?? '')
  chk(`${vp.tag} the moves bar is named, and not 'ather'`, barName.length > 0 && !/ather/i.test(barName), JSON.stringify(barName))
  const surge = await p.evaluate(() => { const b = document.querySelector('[data-surge-bar]') as HTMLElement | null; if (!b) return null; const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, vis: r.width > 20 && r.height > 20 && r.bottom <= innerHeight && r.right <= innerWidth, text: b.textContent ?? '' } })
  chk(`${vp.tag} Surge bar visible + labelled`, !!surge && surge.vis && /surge/i.test(surge.text), JSON.stringify(surge))
  const geo = await p.evaluate(() => { const r = (document.querySelector('[data-board]') as HTMLElement).getBoundingClientRect(); return { w: r.width, vw: innerWidth, bottom: r.bottom, vh: innerHeight } })
  if (vp.tag === '390') chk('390 board >= 92% of the viewport width', geo.w / geo.vw >= 0.92, `${geo.w}/${geo.vw} = ${(geo.w / geo.vw).toFixed(3)}`)
  chk(`${vp.tag} board fully on screen`, geo.bottom <= geo.vh, JSON.stringify(geo))

  // ── idle hint ──
  const h0 = await p.evaluate(() => document.querySelectorAll('[data-hint]').length)
  await sleep(6000)
  const h1 = await p.evaluate(() => document.querySelectorAll('[data-hint]').length)
  chk(`${vp.tag} no hint at once, hint after 6 s idle`, h0 === 0 && h1 === 2, `before=${h0} after=${h1}`)
  await p.screenshot({ path: `${out}/${vp.tag}-a-hint.png` })

  // ── a match shows a score popup ──
  const m = await pick(p)
  chk(`${vp.tag} a match is on the board`, !!m)
  let popup = 0
  if (m) {
    await p.mouse.move(m.a[0], m.a[1]); await p.mouse.down(); await p.mouse.move(m.b[0], m.b[1], { steps: 4 }); await p.mouse.up()
    for (let t = 0; t < 40 && !popup; t++) { popup = await p.evaluate(() => document.querySelectorAll('[data-score-popup]').length); if (!popup) await sleep(50) }
    await p.screenshot({ path: `${out}/${vp.tag}-b-popup.png` })
  }
  chk(`${vp.tag} a match shows a score popup`, popup > 0)
  const hAfter = await p.evaluate(() => document.querySelectorAll('[data-hint]').length)
  chk(`${vp.tag} the hint clears on a move`, hAfter === 0, `hints=${hAfter}`)
  await sleep(2500)
  await p.screenshot({ path: `${out}/${vp.tag}-c-board.png` })

  chk(`${vp.tag} 0 page errors`, errs.length === 0, errs.join(' | '))
  await ctx.close()
}
await br.close()
console.log(`m416s2-feel: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
