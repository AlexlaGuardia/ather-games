// M416 s6 ZONE BACKDROPS check: Mana'nana gives each of the 8 garden zones its own backdrop behind the board.
//   npx tsx scripts/m416s6-backdrops-check.mts [--url https://ather.games] [--out docs/looks/m416-s6-2026-12-04] [--fps-floor 57.9]
// Per viewport (1280x800 + 390x844, throwaway context each): Story level 1 -> data-zone=moonwell; a Voranyx
// Caverns level (ladder 11) -> caverns; Endless starts on moonwell and moves to mycelial after the first
// Extra Moves target, with a crossfade (2 layers seen, then 1); Daily = the day's zone; reduced motion stops the
// scene animation; the board keeps its own dark panel and the backdrop seen through it stays dark in all 8 zones (?zone=);
// fps with the 5 specials >= floor (s4 measured 59.9; brief: within 2). 0 page errors.
// Shots: 1280 + 390 board per zone (?zone=<id>&look=specials) -> contact sheets.
import './lib/arcade-post-guard.mts' // arcade POSTs refused by default; --allow-post to send
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import sharp from 'sharp'
import { ZONES, zoneForDay } from '../src/app/manana/lib/zones'
import { dailyNumber } from '../src/lib/arcade/daily'

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m416s6'), fpsFloor = Number(flag('--fps-floor', '57.9'))
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const chk = (n: string, c: boolean, x = '') => { if (c) { pass++; console.log('  ok  ', n, x) } else { fail++; console.log('  FAIL', n, x) } }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const clickText = (p: Page, t: string) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
const zoneOf = (p: Page) => p.evaluate(() => document.querySelector('[data-zone]')?.getAttribute('data-zone') ?? null)
const waitBoard = async (p: Page) => { const t0 = Date.now(); while (Date.now() - t0 < 15000) { if (await p.evaluate(() => !!document.querySelector('[data-board] .grid'))) return true; await sleep(200) } return false }
const fps = (p: Page, ms: number) => p.evaluate((ms) => new Promise<number>((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(n * 1000 / (performance.now() - t0)) }; requestAnimationFrame(f) }), ms)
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
// mean luminance (0..1) of the board panel with its orbs hidden: what the backdrop shows THROUGH the panel
// (orb glows vary per board, so the orbs are hidden for the reading and restored after). Readings 12-04 over 4
// runs (box + EliteDesk, 1280 + 390): 0.03..0.134 per zone, run-to-run spread ~0.04; the bound is 0.15.
const padLum = async (p: Page) => {
  const r = await p.evaluate(() => { const b = document.querySelector('[data-board]') as HTMLElement; const g = b.querySelector('.grid') as HTMLElement
    g.style.visibility = 'hidden'; const br = b.getBoundingClientRect(); return { x: br.x + 2, y: br.y + 2, w: br.width - 4, h: br.height - 4 } })
  await sleep(100)
  const buf = await p.screenshot({ clip: { x: r.x, y: r.y, width: r.w, height: r.h } }) as Buffer
  await p.evaluate(() => { (document.querySelector('[data-board] .grid') as HTMLElement).style.visibility = '' })
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true })
  let s = 0, n = 0
  for (let i = 0; i < data.length; i += info.channels) { s += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255; n++ }
  return s / n
}

const shots: Record<string, string[]> = { '1280': [], '390': [] }
for (const vp of [{ w: 1280, h: 800, tag: '1280' }, { w: 390, h: 844, tag: '390' }]) {
  console.log(`== ${vp.tag}`)
  const ctx = await br.createBrowserContext()
  const p = await ctx.newPage(); await p.setViewport({ width: vp.w, height: vp.h })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')

  // --- Story: level 1 = Moonwell, ladder 11 = Voranyx Caverns
  for (const [lv, want] of [[0, 'moonwell'], [11, 'caverns']] as const) {
    await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(800)
    await p.evaluate(() => localStorage.setItem('manana.quest.level', '12')) // playing a level rewrites progress to it
    await clickText(p, 'Story'); await sleep(1300)
    await p.evaluate((lv) => (document.querySelector(`[data-pitstop="${lv}"]`) as HTMLButtonElement)?.click(), lv); await sleep(1200)
    chk(`${vp.tag} story ladder ${lv}: board opens`, await waitBoard(p))
    const z = await zoneOf(p)
    chk(`${vp.tag} story ladder ${lv}: backdrop = ${want}`, z === want, String(z))
  }
  await p.screenshot({ path: `${out}/${vp.tag}-a-story-caverns.png` })

  // --- Daily: one fixed zone per day
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(800)
  await clickText(p, 'Daily'); await waitBoard(p); await sleep(600)
  const dz = await zoneOf(p), dWant = ZONES[zoneForDay(dailyNumber())].id
  chk(`${vp.tag} daily: backdrop = the day's zone`, dz === dWant, `${dz} vs ${dWant}`)

  // --- Endless: Moonwell, then the next zone after the first Extra Moves target (crossfade)
  await p.goto(`${url}/manana`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(800)
  await clickText(p, 'Endless'); await waitBoard(p); await sleep(1500)
  chk(`${vp.tag} endless: starts on moonwell`, (await zoneOf(p)) === 'moonwell', String(await zoneOf(p)))
  await p.evaluate(() => { const w = window as unknown as { __mzMax: number }; w.__mzMax = 1; const el = document.querySelector('[data-zone]')!
    new MutationObserver(() => { w.__mzMax = Math.max(w.__mzMax, Number(el.getAttribute('data-zone-layers'))) }).observe(el, { attributes: true }) })
  const t0Target = await p.evaluate(() => Number(document.querySelector('[data-bonus-target]')?.getAttribute('data-bonus-target')))
  const t0 = Date.now(); let hit = false
  while (Date.now() - t0 < 150000) {
    const tg = await p.evaluate(() => Number(document.querySelector('[data-bonus-target]')?.getAttribute('data-bonus-target')))
    if (tg !== t0Target) { hit = true; break }
    if (await p.evaluate(() => /OUT OF MOVES/.test(document.body.innerText))) break
    if (!(await p.evaluate(() => !!document.querySelector('[data-board] .grid[data-live]')))) { await sleep(200); continue }
    const mv = await pick(p); if (!mv) { await sleep(300); continue }
    await p.mouse.move(mv.a[0], mv.a[1]); await p.mouse.down(); await p.mouse.move(mv.b[0], mv.b[1], { steps: 4 }); await p.mouse.up()
    await sleep(450)
  }
  chk(`${vp.tag} endless: an Extra Moves target was hit by play`, hit, `target ${t0Target}`)
  await sleep(1200)
  const ez = await zoneOf(p)
  chk(`${vp.tag} endless: backdrop moved to mycelial after the target`, hit && ez === 'mycelial', String(ez))
  const layers = await p.evaluate(() => ({ max: (window as unknown as { __mzMax: number }).__mzMax, now: Number(document.querySelector('[data-zone]')?.getAttribute('data-zone-layers')) }))
  chk(`${vp.tag} endless: crossfade (two scenes during, one after)`, layers.max === 2 && layers.now === 1, JSON.stringify(layers))
  await p.screenshot({ path: `${out}/${vp.tag}-b-endless-after-target.png` })

  // --- reduced motion: the scene animation holds still
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await sleep(300)
  const rm = await p.evaluate(() => [...document.querySelectorAll('[data-zone] .mz-anim')].map(e => getComputedStyle(e).animationName))
  chk(`${vp.tag} reduced motion: scene animation off`, rm.length >= 1 && rm.every(a => a === 'none'), JSON.stringify(rm))
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }])

  // --- every zone (?zone=), with the 5 specials: board panel kept + padding strip stays dark; shots
  const lums: string[] = []
  for (const z of ZONES) {
    await p.goto(`${url}/manana?look=specials&zone=${z.id}`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(600)
    await clickText(p, 'Endless'); await waitBoard(p); await sleep(1400)
    chk(`${vp.tag} ?zone=${z.id} shows ${z.id}`, (await zoneOf(p)) === z.id)
    const panel = await p.evaluate(() => getComputedStyle(document.querySelector('[data-board]')!).backgroundColor)
    const alpha = Number(/rgba?\([^)]*,\s*([\d.]+)\)/.exec(panel)?.[1] ?? 1)
    const l = await padLum(p); lums.push(`${z.id} ${l.toFixed(3)}`)
    chk(`${vp.tag} ${z.id}: board panel kept + backdrop behind it stays dark (lum < 0.15)`, alpha >= 0.3 && l < 0.15, `${panel} lum ${l.toFixed(3)}`)
    const f = `${out}/${vp.tag}-zone-${ZONES.indexOf(z) + 1}-${z.id}.png`
    await p.screenshot({ path: f }); shots[vp.tag].push(f)
    if (z.id === 'caverns' || z.id === 'winds') {
      const plain = await fps(p, 3000)
      chk(`${vp.tag} ${z.id}: fps with 5 specials >= ${fpsFloor}`, plain >= fpsFloor, plain.toFixed(1))
    }
  }
  console.log('   pad lum', lums.join(' · '))
  chk(`${vp.tag} 0 page errors`, errs.length === 0, errs.join(' | '))
  await ctx.close()
}
await br.close()

// contact sheets: 4x2 at 1280 (scaled to 640 wide), 8x1 at 390 (scaled to 260 wide)
const sheet = async (files: string[], cols: number, tw: number, name: string) => {
  const tiles = await Promise.all(files.map(f => sharp(f).resize({ width: tw }).toBuffer({ resolveWithObject: true })))
  const th = tiles[0].info.height, rows = Math.ceil(files.length / cols)
  await sharp({ create: { width: cols * tw + (cols + 1) * 8, height: rows * th + (rows + 1) * 8, channels: 3, background: '#000' } })
    .composite(tiles.map((t, i) => ({ input: t.data, left: 8 + (i % cols) * (tw + 8), top: 8 + Math.floor(i / cols) * (th + 8) })))
    .jpeg({ quality: 84 }).toFile(`${out}/${name}`)
}
if (shots['1280'].length === 8) await sheet(shots['1280'], 4, 640, 'sheet-1280.jpg')
if (shots['390'].length === 8) await sheet(shots['390'], 8, 260, 'sheet-390.jpg')
console.log(`m416s6-backdrops: ${pass} ok, ${fail} fail`)
process.exit(fail ? 1 : 0)
