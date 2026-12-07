// M495 s2 ARCADE POLISH TOUR, second half (exploration, no asserts): lucernyx, manana, seedfall, updraft, voranyx at
// 1280x800 DESK (the cabinet desktop media block copied in). Per cabinet: title -> start -> REAL input for up to ~3 min
// (a per-game driver, not idle) -> end card -> Enter/restart -> a second run in DAILY where the cabinet has one ->
// its end card (daily board) -> Esc -> reload. A screenshot + visible text + a layout probe (overflow / wrapped short
// labels) at each step, console/page errors. POSTs blocked (arcade-post-guard). lucernyx is back-room: OWNER_KEY.
// Usage: OWNER_KEY=... npx tsx scripts/m495s2-arcade-tour.mts [baseUrl] [game,game] [outDir]
import './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
const base = process.argv[2] ?? 'https://ather.games'
const games = (process.argv[3] ?? 'lucernyx,manana,seedfall,updraft,voranyx').split(',')
const out = process.argv[4] ?? '/tmp/m495s2-tour'; mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const PLAY_MS = Number(process.env.PLAY_MS ?? 180000)
const END: Record<string, RegExp> = { lucernyx: /The light holds|The grey takes the field|A held breath/i, manana: /OUT OF MOVES/i, seedfall: /Snatched|Shattered|Perfect|Rooted/i, voranyx: /Scattered/i, updraft: /Down he goes/i }
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m485-desktop', ''); st.textContent = t.slice(a + 1, j) + ' [data-dev=desk]{display:inline !important} [data-dev=phone]{display:none !important}'; document.head.appendChild(st); break } })`
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const log: string[] = []
const text = (p: any): Promise<string> => p.evaluate(() => document.body.innerText)
const probe = (p: any) => p.evaluate(() => {
  const vis = [...document.querySelectorAll('body *')].filter(e => (e as HTMLElement).offsetParent !== null && e.children.length === 0 && (e.textContent ?? '').trim())
  const overflowX = vis.filter(e => { const b = e.getBoundingClientRect(); return b.right > innerWidth + 1 || b.left < -1 }).map(e => (e.textContent ?? '').trim().slice(0, 40))
  const tall = vis.filter(e => { const cs = getComputedStyle(e); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3; return e.getBoundingClientRect().height > lh * 1.6 && (e.textContent ?? '').length < 60 }).map(e => `${(e.textContent ?? '').trim().slice(0, 50)} h=${Math.round(e.getBoundingClientRect().height)}`)
  // siblings that overlap each other (text on text)
  const boxes = vis.map(e => ({ t: (e.textContent ?? '').trim().slice(0, 30), r: e.getBoundingClientRect() })).filter(b => b.r.width > 0)
  const hits: string[] = []
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i].r, b = boxes[j].r; const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (ox > 3 && oy > 3) hits.push(`${boxes[i].t} X ${boxes[j].t}`) }
  return { overflowX, wrapped: tall.slice(0, 12), overlap: hits.slice(0, 10), active: document.activeElement?.tagName + ':' + (document.activeElement?.textContent ?? '').trim().slice(0, 30) }
})
const clickText = (p: any, re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src, 'i'); const b = [...document.querySelectorAll('button')].find(x => r.test(x.textContent || '') && (x as HTMLElement).offsetParent); (b as HTMLButtonElement | undefined)?.click(); return !!b }, re.source)
const blurEnter = async (p: any) => { await p.evaluate(() => (document.activeElement as any)?.blur?.()); await p.keyboard.press('Enter') }

// ── per-game drivers: real input until the end card or PLAY_MS ──
async function drive(g: string, p: any, ms: number): Promise<string> {
  const t0 = Date.now(); const done = async () => END[g].test(await text(p)) || Date.now() - t0 > ms
  let n = 0
  if (g === 'updraft') { // hold to rise: pulses tuned to hover mid-field, jittered
    while (!(await done())) { await p.keyboard.down('Space'); await sleep(90 + Math.random() * 120); await p.keyboard.up('Space'); await sleep(120 + Math.random() * 200); n++ }
  } else if (g === 'seedfall') { // two threads: alternate holds of L / R
    while (!(await done())) { const k = Math.random() < 0.5 ? 'ArrowLeft' : 'ArrowRight'; await p.keyboard.down(k); await sleep(150 + Math.random() * 450); await p.keyboard.up(k); await sleep(80 + Math.random() * 300); n++ }
  } else if (g === 'voranyx') { // steer WASD in long arcs, boost now and then
    const ks = ['w', 'd', 's', 'a']
    while (!(await done())) { const k = ks[n % 4]; await p.keyboard.down(k); if (n % 5 === 2) await p.keyboard.down('Space'); await sleep(500 + Math.random() * 900); await p.keyboard.up(k); await p.keyboard.up('Space'); n++ }
  } else if (g === 'lucernyx') { // try a select + a diagonal target; the AI answers on its own
    const box = await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height } })
    const cw = box.w / 8, ch = box.h / 10
    const at = (r: number, c: number) => p.mouse.click(box.x + (c + 0.5) * cw, box.y + (r + 0.5) * ch)
    while (!(await done())) {
      const turn = await p.evaluate(() => [...document.querySelectorAll('span')].map(s => s.textContent || '').find(t => /turn|thinking|your move|grey/i.test(t)) ?? '')
      const r = 1 + ((Math.random() * 9) | 0), c = (Math.random() * 8) | 0
      await at(r, c); await sleep(120)
      const dr = Math.random() < 0.3 ? -2 : -1, dc = Math.random() < 0.5 ? -1 : 1
      const tr = r + dr, tc = c + dc * Math.abs(dr)
      if (tr >= 0 && tc >= 0 && tc < 8) await at(tr, tc)
      await sleep(250); n++
      if (n % 20 === 0) log.push(`  lucernyx try ${n} turn='${turn}'`)
    }
  } else if (g === 'manana') {
    const pick = () => p.evaluate(() => {
      const g = document.querySelector('[data-board] .grid') as HTMLElement | null; if (!g) return null
      const cells = [...g.children] as HTMLElement[]; const W = Math.round(Math.sqrt(cells.length)) || 8
      const lab = cells.map(c => c.getAttribute('aria-label') ?? '')
      const locked = cells.map(c => c.tagName !== 'BUTTON')
      const run = (b: string[], i: number) => { const x = i % W, y = (i / W) | 0, c = b[i]; if (!c || c === 'Cloud-puff') return 0; let h = 1, v = 1
        for (let k = x - 1; k >= 0 && b[y * W + k] === c; k--) h++; for (let k = x + 1; k < W && b[y * W + k] === c; k++) h++
        for (let k = y - 1; k >= 0 && b[k * W + x] === c; k--) v++; for (let k = y + 1; k < W && b[k * W + x] === c; k++) v++
        return Math.max(h >= 3 ? h : 0, v >= 3 ? v : 0) }
      let best: [number, number, number] | null = null
      for (let i = 0; i < cells.length; i++) for (const j of [i + 1, i + W]) {
        if (j >= cells.length || (j === i + 1 && j % W === 0) || locked[i] || locked[j]) continue
        const b = lab.slice(); [b[i], b[j]] = [b[j], b[i]]; const s = Math.max(run(b, i), run(b, j))
        if (s && (!best || s > best[2] || Math.random() < 0.2)) best = [i, j, s] }
      if (!best) return null
      const ctr = (i: number) => { const r = cells[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
      return { a: ctr(best[0]), b: ctr(best[1]) }
    })
    while (!(await done())) { const m = await pick(); if (!m) { await sleep(800); continue } await p.mouse.move(m.a[0], m.a[1]); await p.mouse.down(); await p.mouse.move(m.b[0], m.b[1], { steps: 4 }); await p.mouse.up(); n++; await sleep(1300) }
  }
  const s = ((Date.now() - t0) / 1000).toFixed(0)
  return `inputs=${n} ${s}s end=${END[g].test(await text(p))}`
}

for (const g of games) {
  if (g === 'lucernyx' && !KEY) { log.push(`=== ${g} SKIP no OWNER_KEY`); continue }
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  if (g === 'lucernyx') await p.goto(`${base}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.evaluateOnNewDocument(DESKTOP_CSS); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jincheckm495', name: 'jin-check' })) } catch {} })
  const errs: string[] = []
  p.on('pageerror', (e: any) => errs.push('PAGEERR ' + String(e.message ?? e).slice(0, 200)))
  p.on('console', (m: any) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text().slice(0, 200)) })
  const step = async (n: string) => { await p.screenshot({ path: `${out}/${g}-${n}.png` }); log.push(`--- ${g} ${n}\n${JSON.stringify(await probe(p))}\n${(await text(p)).replace(/\n{2,}/g, '\n').slice(0, 1600)}`) }
  try {
    await p.goto(`${base}/${g}`, { waitUntil: 'networkidle2', timeout: 90000 }); await sleep(2500)
    await step('0-title')
    if (g === 'manana') { await clickText(p, /Endless/); await sleep(1500) }
    else { for (let i = 0; i < 3; i++) { await blurEnter(p); await sleep(700); if (!/START/.test(await text(p))) break } }
    if (g !== 'updraft') { await sleep(1500); await step('1-live') } // the updraft rider is down in 0.7 s idle: drive at once
    log.push(`=== ${g} run1 ${await drive(g, p, PLAY_MS)}`)
    await sleep(1800); await step('2-end')
    // restart from the end card (Enter, or the card's button for manana / lucernyx)
    if (g === 'manana') await clickText(p, /Play again/); else if (g === 'lucernyx') await clickText(p, /kindle again/); else await blurEnter(p)
    await sleep(1800); await step('3-after-restart')
    // second run: daily where the cabinet has it (back to the title first if the restart went straight into a run)
    if (['seedfall', 'updraft', 'voranyx'].includes(g)) {
      await p.reload({ waitUntil: 'networkidle2' }); await sleep(2000)
      const picked = await clickText(p, /^daily/); await sleep(600); await step('4-daily-ready'); log.push(`=== ${g} daily picked=${picked}`)
      await blurEnter(p); if (g !== 'updraft') await sleep(1200)
      log.push(`=== ${g} run2(daily) ${await drive(g, p, Math.min(PLAY_MS, 90000))}`)
      await sleep(2500); await step('5-daily-end')
    } else if (g !== 'lucernyx') {
      log.push(`=== ${g} run2 ${await drive(g, p, Math.min(PLAY_MS, 60000))}`); await sleep(1500); await step('5-end2')
    }
    await p.keyboard.press('Escape'); await sleep(800); await step('6-esc')
    await p.reload({ waitUntil: 'networkidle2' }); await sleep(2500); await step('7-reload')
  } catch (e) { log.push(`=== ${g} THREW ${String(e).slice(0, 300)}`) }
  log.push(`=== ${g} errors:\n${errs.join('\n') || '(none)'}`)
  await ctx.close()
  writeFileSync(`${out}/tour.txt`, log.join('\n'))
}
await br.close()
writeFileSync(`${out}/tour.txt`, log.join('\n'))
console.log(log.filter(l => l.startsWith('===')).join('\n'))
