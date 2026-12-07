// M416 audit: play Mana'nana endless on prod at 1280x800 in a throwaway context; lose; restart; shots + perf.
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? '/tmp/m416'; mkdirSync(out, { recursive: true })
const url = 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
const shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` })
const t0 = Date.now()
await p.goto(`${url}/arcade/all`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1500); await shot('0-arcade')
const arcadeInfo = await p.evaluate(() => { const a = [...document.querySelectorAll('a')].filter(x => x.getAttribute('href')?.includes('manana')); return a.map(x => ({ href: x.getAttribute('href'), text: x.textContent?.slice(0, 80), r: JSON.stringify(x.getBoundingClientRect()) })) })
console.log('arcade manana links', JSON.stringify(arcadeInfo))
const n0 = Date.now()
await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); console.log('manana load ms', Date.now() - n0)
await sleep(1200); await shot('1-home')
const clickText = async (t: string) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
console.log('story', await clickText('Story')); await sleep(1500); await shot('2-roadmap')
await p.goto(`${url}/manana`, { waitUntil: 'networkidle2' }); await sleep(800)
console.log('endless', await clickText('Endless')); await sleep(1500)
const boardInfo = await p.evaluate(() => { const g = document.querySelector('[data-board] .grid') as HTMLElement; const r = g.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, nodes: document.querySelectorAll('*').length } })
console.log('board', JSON.stringify(boardInfo))
await shot('3-board-start')
// solver: pick the adjacent swap making the longest line
const pick = () => p.evaluate(() => {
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
  return { a: ctr(best[0]), b: ctr(best[1]), len: best[2] }
})
const over = () => p.evaluate(() => document.body.innerText.includes('OUT OF MOVES'))
const fpsProbe = () => p.evaluate(() => new Promise<{ fps: number; worst: number }>(res => { let n = 0, last = performance.now(), worst = 0; const s = last; const f = () => { const t = performance.now(); worst = Math.max(worst, t - last); last = t; n++; if (t - s < 2000) requestAnimationFrame(f); else res({ fps: Math.round(n / ((t - s) / 1000)), worst: Math.round(worst) }) }; requestAnimationFrame(f) }))
let moves = 0, gotCascadeShot = false
const fpsSamples: unknown[] = []
for (let g = 0; g < 2; g++) {
  while (!(await over()) && moves < 90) {
    const m = await pick(); if (!m) { await sleep(800); continue }
    await p.mouse.move(m.a[0], m.a[1]); await p.mouse.down(); await p.mouse.move(m.b[0], m.b[1], { steps: 4 }); await p.mouse.up()
    moves++
    if (moves % 6 === 1) fpsSamples.push(await fpsProbe())
    else await sleep(250)
    if (!gotCascadeShot && m.len >= 4) { await sleep(150); await shot('4-special'); gotCascadeShot = true }
    await sleep(1400)
  }
  const st = await p.evaluate(() => document.body.innerText.match(/SCORE\s*([\d,]+)[\s\S]*?MOVES\s*([\d,]+)/)?.slice(1))
  console.log(`game ${g}: moves played ${moves}, over=${await over()}, hud=${JSON.stringify(st)}`)
  await shot(`5-over-${g}`)
  if (g === 0) { console.log('play again', await clickText('Play again')); await sleep(1500); await shot('6-restart'); moves = 0 }
}
console.log('fps', JSON.stringify(fpsSamples))
console.log('perf', JSON.stringify(await p.evaluate(() => ({ nodes: document.querySelectorAll('*').length, heap: (performance as any).memory?.usedJSHeapSize, res: performance.getEntriesByType('resource').length, transferKB: Math.round(performance.getEntriesByType('resource').reduce((a, r: any) => a + (r.transferSize || 0), 0) / 1024) }))))
console.log('errors', errs.length, JSON.stringify(errs.slice(0, 5)), 'total s', Math.round((Date.now() - t0) / 1000))
await br.close()
