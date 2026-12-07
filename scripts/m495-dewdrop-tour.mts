// M495 s1c DEWDROP POLISH TOUR (exploration, no asserts) at 1280x800 DESK: title -> start -> bot clears level 1 ->
// level 2 -> bot dies -> over card -> Enter -> ready -> daily tab -> reload. A screenshot + the visible text at each
// step, console/page errors, and layout probes (side panel, HUD row, over card fit). POSTs blocked (arcade-post-guard).
// Usage: npx tsx scripts/m495-dewdrop-tour.mts [baseUrl] [outDir]
import './lib/arcade-post-guard.mts'
import { installGameClock, waitFor } from './lib/game-time.mts'
import { DEWDROP_BOT } from './lib/dewdrop-bot.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
const base = process.argv[2] ?? 'https://ather.games'
const out = process.argv[3] ?? '/tmp/m495-dewdrop'; mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m485-desktop', ''); st.textContent = t.slice(a + 1, j) + ' [data-dev=desk]{display:inline !important} [data-dev=phone]{display:none !important}'; document.head.appendChild(st); break } })`
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS)
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jincheckm495', name: 'jin-check' })) } catch {} })
const errs: string[] = []
p.on('pageerror', (e: any) => errs.push('PAGEERR ' + String(e.message ?? e).slice(0, 200)))
p.on('console', (m: any) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text().slice(0, 200)) })
const clk = await installGameClock(p)
const log: string[] = []
const probe = () => p.evaluate(() => {
  const r = (el: Element | null) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] }
  const vis = [...document.querySelectorAll('body *')].filter(e => (e as HTMLElement).offsetParent !== null && e.children.length === 0 && (e.textContent ?? '').trim())
  const overflowX = vis.filter(e => { const b = e.getBoundingClientRect(); return b.right > innerWidth + 1 || b.left < -1 }).map(e => (e.textContent ?? '').trim().slice(0, 40))
  const tall = vis.filter(e => { const cs = getComputedStyle(e); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3; return e.getBoundingClientRect().height > lh * 1.6 && (e.textContent ?? '').length < 60 }).map(e => `${(e.textContent ?? '').trim().slice(0, 50)} h=${Math.round(e.getBoundingClientRect().height)}`)
  return { level: document.querySelector('[data-level]')?.textContent, lives: document.querySelectorAll('[data-lives] > span').length, canvas: r(document.querySelector('canvas')), overflowX, wrapped: tall.slice(0, 12), active: document.activeElement?.tagName + ':' + (document.activeElement?.textContent ?? '').trim().slice(0, 30) }
})
const step = async (n: string) => { await p.screenshot({ path: `${out}/${n}.png` }); const t = await p.evaluate(() => document.body.innerText); log.push(`--- ${n}\n${JSON.stringify(await probe())}\n${t.replace(/\n{2,}/g, '\n').slice(0, 1400)}`) }
const st = (): Promise<any> => p.evaluate(() => (window as any).__dewdrop?.state?.() ?? null)
await p.goto(`${base}/dewdrop`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(2500)
await step('0-title')
await p.evaluate(`(function () {
  var bot = ${DEWDROP_BOT}
  var KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
  var held = null
  window.__ddBot = { on: true }
  function step() {
    requestAnimationFrame(step)
    var s = window.__dewdrop && window.__dewdrop.state && window.__dewdrop.state()
    if (!window.__ddBot.on || !s || s.state !== 'playing') { if (held) { window.dispatchEvent(new KeyboardEvent('keyup', { key: KEY[held] })); held = null } return }
    var d = s.holdT > 0 ? null : bot(s)
    if (d !== held) { if (d) window.dispatchEvent(new KeyboardEvent('keydown', { key: KEY[d] })); if (held) window.dispatchEvent(new KeyboardEvent('keyup', { key: KEY[held] })); held = d }
  }
  requestAnimationFrame(step)
})()`)
await p.keyboard.press('Enter'); await sleep(1500); await step('1-live')
// pause leg: Esc pauses, Esc resumes
await p.keyboard.press('Escape'); await sleep(500); await step('1b-paused'); await p.keyboard.press('Escape'); await sleep(300)
let reached2 = false
for (let a = 1; a <= 4 && !reached2; a++) {
  if (a > 1) { await sleep(600); await p.keyboard.press('Enter'); await sleep(800); await p.keyboard.press('Enter'); await sleep(400) }
  const r = await waitFor(clk, async () => { const q = await st(); if (q?.holdT > 0 && q.state === 'playing' && !reached2) {} return q?.level >= 2 || q?.state === 'dead' }, { gameS: 300, pollMs: 250 })
  const q = await st(); log.push(`=== attempt ${a}: ${JSON.stringify({ level: q?.level, state: q?.state, lives: q?.lives, score: q?.score })} ${r.gameS.toFixed(0)} game s`)
  if (q?.level >= 2) { reached2 = true; await sleep(200); await step('2-level2-banner') }
  else await step(`2-dead-attempt${a}`)
}
if (reached2) {
  await sleep(3000); await step('3-level2-play')
  await waitFor(clk, async () => (await st())?.state === 'dead', { gameS: 400, pollMs: 300 })
  log.push(`=== after L2: ${JSON.stringify(await st().then(q => ({ level: q?.level, state: q?.state, score: q?.score })))}`)
  await sleep(1200); await step('4-over-after-l2')
}
await p.keyboard.press('Enter'); await sleep(1500); await step('5-after-enter')
await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^daily/i.test((x.textContent || '').trim()) && (x as HTMLElement).offsetParent); (b as any)?.click() }); await sleep(1500); await step('6-daily-ready')
if (process.argv.includes('--daily')) { // a daily run to its over card: the board + share, then Esc
  await p.evaluate(() => (document.activeElement as any)?.blur?.()); await p.keyboard.press('Enter'); await sleep(600)
  await waitFor(clk, async () => (await st())?.state === 'dead', { gameS: 400, pollMs: 300 }); await sleep(3000); await step('6b-daily-over')
  await p.keyboard.press('Escape'); await sleep(800); await step('6c-daily-over-esc')
}
await p.reload({ waitUntil: 'networkidle2' }); await sleep(2500); await step('7-reload')
log.push(`=== errors:\n${errs.join('\n') || '(none)'}`)
await br.close()
writeFileSync(`${out}/tour.txt`, log.join('\n'))
console.log(log.filter(l => l.startsWith('===')).join('\n'))
