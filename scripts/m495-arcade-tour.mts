// M495 ARCADE POLISH TOUR (exploration, no asserts): per cabinet at 1280x800, title -> start -> play -> end -> restart -> reload,
// a screenshot + the visible text at each step, plus console/page errors. POSTs blocked (arcade-post-guard), endless only.
// Usage: npx tsx scripts/m495-arcade-tour.mts [baseUrl] [game,game] [outDir]
import './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
const base = process.argv[2] ?? 'https://ather.games'
const games = (process.argv[3] ?? 'atherdash,gravitar,driftling,squall,rekindle').split(',')
const out = process.argv[4] ?? '/tmp/m495-tour'; mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const END: Record<string, RegExp> = { atherdash: /takes you/i, gravitar: /again|game over|lost|sinks|shattered|swallowed/i, driftling: /Swallowed|The Deep Holds/i, squall: /Unmade/i, rekindle: /Rekindled/i }
const br = await puppeteer.launch({ protocolTimeout: 180000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
// headless matches neither (hover: hover) nor (pointer: fine): copy ArcadeCabinet's desktop media block in (as m485 does)
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m485-desktop', ''); st.textContent = t.slice(a + 1, j) + ' [data-dev=desk]{display:inline !important} [data-dev=phone]{display:none !important}'; document.head.appendChild(st); break } })`
const text = (p: any) => p.evaluate(() => document.body.innerText)
const log: string[] = []
for (const g of games) {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS)
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jincheckm495', name: 'jin-check' })) } catch {} })
  const errs: string[] = []
  p.on('pageerror', (e: any) => errs.push('PAGEERR ' + String(e.message ?? e).slice(0, 200)))
  p.on('console', (m: any) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text().slice(0, 200)) })
  const step = async (n: string) => { await p.screenshot({ path: `${out}/${g}-${n}.png` }); log.push(`--- ${g} ${n}\n${(await text(p)).replace(/\n{2,}/g, '\n').slice(0, 1400)}`) }
  await p.goto(`${base}/${g}`, { waitUntil: 'networkidle2', timeout: 90000 }); await sleep(2500)
  await step('0-title')
  // start
  if (g === 'rekindle') { await p.keyboard.press('Enter'); await sleep(900); await step('0b-menu'); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Daily Machine/.test(x.textContent || '')); (b as any)?.click() }); await sleep(1200) }
  else for (let i = 0; i < 3; i++) { const vis = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /START/.test(x.textContent || '')); return !!b && !!(b as HTMLElement).offsetParent }); if (!vis) break; await p.evaluate(() => (document.activeElement as any)?.blur?.()); await p.keyboard.press('Enter'); await sleep(700) }
  await sleep(2500); await step('1-live')
  // play: some input then idle to the end
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'a', 'd', 'w', 's']
  const t0 = Date.now()
  if (g === 'rekindle') { const r = await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height } }); for (let i = 0; i < 30; i++) { await p.mouse.click(r.x + Math.random() * r.w, r.y + Math.random() * r.h, { button: i % 4 === 3 ? 'right' : 'left' }); await sleep(150) } await step('2-mid') }
  else {
    for (let i = 0; i < 40 && !END[g].test(await text(p)); i++) { const k = keys[(Math.random() * keys.length) | 0]; await p.keyboard.down(k); await sleep(250); await p.keyboard.up(k); await sleep(250) }
    await step('2-mid')
    for (let i = 0; i < 400 && !END[g].test(await text(p)); i++) await sleep(500)
  }
  log.push(`=== ${g} end reached=${END[g].test(await text(p))} after ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  await sleep(1500); await step('3-end')
  await p.evaluate(() => (document.activeElement as any)?.blur?.()); await p.keyboard.press('Enter'); await sleep(1500); await step('4-after-enter')
  await p.keyboard.press('Escape'); await sleep(800); await step('5-esc')
  await p.reload({ waitUntil: 'networkidle2' }); await sleep(2500); await step('6-reload')
  log.push(`=== ${g} errors:\n${errs.join('\n') || '(none)'}`)
  await p.close()
}
await br.close()
writeFileSync(`${out}/tour.txt`, log.join('\n'))
console.log(log.filter(l => l.startsWith('===')).join('\n'))
