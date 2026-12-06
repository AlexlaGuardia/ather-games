// M462 cabinet identity check: per arcade cabinet, on prod, at 1280x800 (desktop CSS) and 390x844:
//   - the game's registry accent (games.ts `accent`) is what the cabinet applies (--ac-rgb on the housing,
//     marquee text colour, START button background when the ready screen shows one)
//   - a lit marquee is present and carries the game's title
//   - the housing rect sits inside the viewport
//   - the play area (largest canvas / game screen) is not smaller than the --baseline run's (no shrink)
// and across the lineup: the applied accents are not all one colour (>= 6 distinct).
//   npx tsx scripts/m462-cabinet-check.mts [--url https://ather.games] [--out docs/looks/m462-2026-12-06]
//     [--save-baseline f.json | --baseline f.json] [--shots]
import puppeteer from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'fs'
import sharp from 'sharp'
import { GAMES, gameAccent } from '../src/lib/games'
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m462-2026-12-06')
const saveBase = flag('--save-baseline', ''), baseFile = flag('--baseline', ''), shots = process.argv.includes('--shots')
mkdirSync(out, { recursive: true })
const base: Record<string, number> = baseFile && existsSync(baseFile) ? JSON.parse(readFileSync(baseFile, 'utf8')) : {}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
// the games housed in the shared ArcadeCabinet (Mana'nana + Gravitar are not; Nolmir is not arcade)
const CAB = ['rekindle', 'ward', 'updraft', 'seedfall', 'voranyx', 'driftling', 'squall', 'dewdrop', 'vault', 'atherdash', 'lucernyx']
const games = CAB.map(id => GAMES.find(g => g.id === id)!).filter(g => g && (g.tier !== 'back-room' || KEY))
// KNOWN overflow (plan item 5, not M462): Ward + Voranyx housings were already taller than 800 at 1280 before
// M462 (baseline t-8/b808, t-18/b818). For these legs only, assert the overflow got no WORSE than that
// baseline; this exemption expires when item 5 (fit the cabinet inside 1280x800) lands: delete it then.
const KNOWN_OVER: Record<string, number> = { 'ward@1280': 8, 'voranyx@1280': 18 }
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = ':root{--ac-reserve:116px;--ac-wscale:2.2;--ac-vwcap:94vw} .ac-deck.ac-has-keys{display:none} .ac-keys{display:flex !important}'; document.head.appendChild(st) })`
const hexRgb = (h: string) => { const n = parseInt(h.slice(1), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})` }
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0; const applied: string[] = []; const play: Record<string, number> = {}
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  for (const g of games) {
    const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
    if (g.tier === 'back-room') await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await p.setViewport({ width: w, height: h })
    if (w >= 1000) await p.evaluateOnNewDocument(DESKTOP_CSS)
    try { await p.goto(url + g.href, { waitUntil: 'networkidle2', timeout: 45000 }) } catch { /* settle below */ }
    await sleep(5000)
    const r = await p.evaluate(() => {
      const hous = (document.querySelector('[data-ac-housing]') ?? document.querySelector('div.rounded-2xl.backdrop-blur-sm')) as HTMLElement | null
      const hr = hous?.getBoundingClientRect()
      const mq = document.querySelector('[data-ac-marquee]') as HTMLElement | null
      const mqText = mq?.querySelector('[data-ac-marquee-title]') as HTMLElement | null
      const start = [...document.querySelectorAll('button')].find(b => /START/.test(b.textContent ?? '')) as HTMLElement | undefined
      // play area = the biggest canvas / svg board / .gx-chrome screen frame on the page
      let area = 0
      for (const c of document.querySelectorAll('canvas, svg, .gx-chrome')) { const b = c.getBoundingClientRect(); if (b.width * b.height > area) area = b.width * b.height }
      return {
        housing: hr ? { t: hr.top, b: hr.bottom, l: hr.left, r: hr.right } : null,
        rgbVar: hous ? getComputedStyle(hous).getPropertyValue('--ac-rgb').trim() : '',
        marquee: !!mq, title: mqText?.textContent?.trim() ?? '', mqColor: mqText ? getComputedStyle(mqText).color : '',
        startBg: start ? getComputedStyle(start).backgroundColor : '',
        area: Math.round(area),
      }
    })
    const want = hexRgb(gameAccent(g.id)), tag = `${g.id}@${w}`
    ok(r.housing !== null, `${tag} housing found`)
    if (r.housing && KNOWN_OVER[tag] !== undefined) ok(r.housing.t >= -KNOWN_OVER[tag] - 0.5 && r.housing.b <= h + KNOWN_OVER[tag] + 0.5 && r.housing.l >= 0 && r.housing.r <= w + 0.5,
      `${tag} housing overflow no worse than pre-M462 ${KNOWN_OVER[tag]}px (t${r.housing.t.toFixed(0)} b${r.housing.b.toFixed(0)}) [known item 5]`)
    else if (r.housing) ok(r.housing.t >= 0 && r.housing.b <= h + 0.5 && r.housing.l >= 0 && r.housing.r <= w + 0.5,
      `${tag} housing inside ${w}x${h} (t${r.housing.t.toFixed(0)} b${r.housing.b.toFixed(0)} l${r.housing.l.toFixed(0)} r${r.housing.r.toFixed(0)})`)
    ok(r.rgbVar !== '' && `rgb(${r.rgbVar})` === want, `${tag} cabinet accent --ac-rgb=${r.rgbVar || '(none)'} want ${want}`)
    ok(r.marquee && r.title.toLowerCase() === g.title.toLowerCase(), `${tag} marquee shows "${r.title}" want "${g.title}"`)
    ok(r.mqColor === want, `${tag} marquee lit in accent ${r.mqColor || '(none)'}`)
    if (r.startBg) ok(r.startBg === want, `${tag} START in accent ${r.startBg}`)
    const b0 = base[tag]
    play[tag] = r.area
    if (b0 !== undefined) ok(r.area >= b0 * 0.99, `${tag} play area ${r.area} >= baseline ${b0}`)
    else console.log(`info ${tag} play area ${r.area} (no baseline)`)
    if (w === 1280) applied.push(r.rgbVar)
    if (shots) await p.screenshot({ path: `${out}/${w}-${g.id}.png` })
    await ctx.close()
  }
}
const distinct = new Set(applied.filter(Boolean)).size
ok(distinct >= 6, `lineup: ${distinct} distinct applied accents across ${applied.length} cabinets (>= 6)`)
// the catalog cards wear their accents (glyph colour)
{
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.goto(url + '/arcade/all', { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {}); await sleep(2500)
  const cols = await p.evaluate(() => [...document.querySelectorAll('[data-card-glyph]')].map(e => getComputedStyle(e).color))
  const n = new Set(cols).size
  ok(cols.length >= 8 && n >= 6, `catalog: ${cols.length} accent-trimmed cards, ${n} distinct glyph colours (>= 6)`)
  await ctx.close()
}
if (saveBase) writeFileSync(saveBase, JSON.stringify(play, null, 1))
if (shots) {
  for (const w of [1280, 390]) {
    const tw = w === 1280 ? 320 : 156, th = w === 1280 ? 200 : 338
    const tiles = await Promise.all(games.map(async (g) => {
      const img = await sharp(`${out}/${w}-${g.id}.png`).resize(tw, th).toBuffer()
      const lab = Buffer.from(`<svg width="${tw}" height="22"><rect width="${tw}" height="22" fill="#000"/><text x="6" y="16" font-family="sans-serif" font-size="14" fill="#fff">${g.title}</text></svg>`)
      return sharp({ create: { width: tw, height: th + 22, channels: 3, background: '#000' } }).composite([{ input: img, top: 22, left: 0 }, { input: lab, top: 0, left: 0 }]).png().toBuffer()
    }))
    const cols = w === 1280 ? 4 : 6, rows = Math.ceil(tiles.length / cols)
    await sharp({ create: { width: cols * (tw + 4), height: rows * (th + 26), channels: 3, background: '#222' } })
      .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * (tw + 4), top: Math.floor(i / cols) * (th + 26) }))).jpeg({ quality: 82 }).toFile(`${out}/contact-sheet-${w}.jpg`)
  }
  // the catalog with its accent-trimmed cards
  for (const [w, h] of [[1280, 800], [390, 844]] as const) {
    const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: w, height: h })
    await p.goto(url + '/arcade/all', { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {}); await sleep(3000)
    await p.screenshot({ path: `${out}/catalog-${w}.png` }); await ctx.close()
  }
}
console.log(fails ? `M462 CHECK: ${fails} FAIL` : 'M462 CHECK: ALL PASS')
await br.close()
process.exit(fails ? 1 : 0)
