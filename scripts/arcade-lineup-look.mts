// Arcade lineup LOOK pass (2026-12-06): shoots /arcade/all (1280x800 full page + 390x844) and every live
// arcade game's first screen (title/ready) at 1280x800, plus a contact sheet. Shots only, no asserts beyond
// "page loaded + 0 page errors" per game (logged, not failed).
//   npx tsx scripts/arcade-lineup-look.mts [--url https://ather.games] [--out docs/looks/arcade-lineup-2026-12-06]
import puppeteer from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'fs'
import sharp from 'sharp'
import { publicGames, GAMES } from '../src/lib/games'
// back-room arcade cabinets (Lucernyx, Gravitar) are owner-only: shot through /owner?key= when OWNER_KEY is set
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)

const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/arcade-lineup-2026-12-06')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
// headless chromium answers hover:none/pointer:none (CDP cannot override it), so a 1280 shot would show the
// TOUCH deck; apply ArcadeCabinet's `@media (hover: hover) and (pointer: fine)` block as a real mouse would
// (same rules as scripts/m427-voranyx-audit.mts DESKTOP_CSS).
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = ':root{--ac-reserve:116px;--ac-wscale:2.2;--ac-vwcap:94vw} .ac-deck.ac-has-keys{display:none} .ac-keys{display:flex !important}'; document.head.appendChild(st) })`
const shoot = async (path: string, file: string, w: number, h: number, full = false, wait = 4500, owner = false) => {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (owner && KEY) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  const errs: string[] = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)))
  await p.setViewport({ width: w, height: h })
  if (w >= 1000) await p.evaluateOnNewDocument(DESKTOP_CSS)
  let st = 0
  try { const r = await p.goto(url + path, { waitUntil: 'networkidle2', timeout: 45000 }); st = r?.status() ?? 0 } catch (e) { errs.push('goto ' + String(e).slice(0, 80)) }
  await sleep(wait)
  await p.screenshot({ path: `${out}/${file}`, fullPage: full })
  const title = await p.evaluate(() => document.title).catch(() => '?')
  console.log(`${file}  ${path}  status=${st}  title=${title}  errors=${errs.length}${errs.length ? ' ' + errs.join(' | ') : ''}`)
  await ctx.close()
}
await shoot('/arcade/all', 'catalog-1280.png', 1280, 800, true)
await shoot('/arcade/all', 'catalog-1280-fold.png', 1280, 800, false)
await shoot('/arcade/all', 'catalog-390.png', 390, 844, false)
const pub = publicGames().filter(g => g.kind === 'play')
const back = KEY ? GAMES.filter(g => g.tier === 'back-room' && g.kind === 'play' && g.id !== 'nolmir') : []
for (const g of pub) await shoot(g.href, `game-${g.id}.png`, 1280, 800, false, 6000)
for (const g of back) await shoot(g.href, `game-${g.id}.png`, 1280, 800, false, 6000, true)
const games = [...pub, ...back]
// contact sheet: 4 columns of 320x200 thumbs, labelled
const tiles = await Promise.all(games.map(async (g) => {
  const img = await sharp(`${out}/game-${g.id}.png`).resize(320, 200).toBuffer()
  const lab = Buffer.from(`<svg width="320" height="22"><rect width="320" height="22" fill="#000"/><text x="6" y="16" font-family="sans-serif" font-size="14" fill="#fff">${g.title.replace("'", '&#39;')}</text></svg>`)
  return sharp({ create: { width: 320, height: 222, channels: 3, background: '#000' } }).composite([{ input: img, top: 22, left: 0 }, { input: lab, top: 0, left: 0 }]).png().toBuffer()
}))
const cols = 4, rows = Math.ceil(tiles.length / cols)
await sharp({ create: { width: cols * 324, height: rows * 226, channels: 3, background: '#222' } })
  .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * 324, top: Math.floor(i / cols) * 226 }))).jpeg({ quality: 82 }).toFile(`${out}/contact-sheet.jpg`)
console.log('games', games.map(g => g.id).join(','))
await br.close()
