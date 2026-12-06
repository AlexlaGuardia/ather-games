// M481 readability check (the two fixes the 04:xx lineup re-score found), on prod at 1280x800 with the page's
// REAL desktop CSS (copied from ArcadeCabinet's media block, as scripts/m462-cabinet-check.mts does):
//   A. every <StartButton> hint line ("or press Enter", "then tap to fly", ...) reads against what is behind it:
//      contrast(effective text colour, 90th-percentile background luminance behind the line) >= 4.5, and the
//      hint alpha is >= 0.8 (it was rgba(accent, 0.5) at 9 px: near-invisible on Updraft/Atherdash/Rekindle).
//   B. Dewdrop's ready-card tagline + best line (the re-score's eye said they sat on the bright Dewbear art; the
//      measure says they read at 6.7 / 10.2, so this stays as a guard, not a fix).
//   C. every keyboard cabinet shows the desktop key plate (Ward had none: M481 fix 2) and its gold action labels
//      (9 px, beside each keycap) read: contrast >= 4.5.
// Background is read with the measured text made transparent (same frame, same scene), so text pixels never
// count as background. Owner-only cabinets (Lucernyx) need OWNER_KEY. Never writes a daily board.
//   npx tsx scripts/m481-readability-check.mts [--url https://ather.games] [--only id1,id2]
import puppeteer, { type Page } from 'puppeteer-core'
import { existsSync, readFileSync } from 'fs'
import sharp from 'sharp'
import { GAMES } from '../src/lib/games'
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const only = flag('--only', '').split(',').filter(Boolean)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
// the cabinets whose ready screen uses <StartButton> (src/app/_components/ArcadeStart.tsx importers)
const CAB = ['rekindle', 'ward', 'updraft', 'seedfall', 'voranyx', 'driftling', 'squall', 'dewdrop', 'vault', 'atherdash', 'lucernyx']
// mouse-only cabinets with no keyboard controls to list (Rekindle = click the conduits, Lucernyx = click the board)
const NO_PLATE = ['rekindle', 'lucernyx']
// keyboard cabinets still owed a plate, outside this slice's files: Vault (src/app/vault/** is world's M480 at M481 time)
const PLATE_OWED = ['vault']
const games = CAB.filter(id => !only.length || only.includes(id)).map(id => GAMES.find(g => g.id === id)!).filter(g => g && (g.tier !== 'back-room' || KEY))
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m473-desktop', ''); st.textContent = t.slice(a + 1, j); document.head.appendChild(st); break } })`
const lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })

// measure one element (marked data-m481): its computed colour, then hide its text and read the background behind it
async function measure(p: Page, label: string) {
  const info = await p.evaluate(() => {
    const el = document.querySelector('[data-m481]') as HTMLElement | null
    if (!el) return null
    const r = el.getBoundingClientRect(); const c = getComputedStyle(el).color
    // any CSS colour form (rgba, lab(... / a), color-mix) -> sRGB + alpha through a 1 px canvas
    const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d')!
    x.fillStyle = '#010203'; x.fillStyle = c; if (x.fillStyle === '#010203') return { x: 0, y: 0, w: 0, h: 0, rgb: [0, 0, 0], a: 0, css: 'UNPARSED ' + c }
    x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data
    const a = d[3] / 255
    return { x: r.x, y: r.y, w: r.width, h: r.height, rgb: [d[0], d[1], d[2]] /* getImageData is un-premultiplied */, a: Math.round(a * 100) / 100, css: c }
  })
  if (!info || info.w < 2) { ok(false, `${label}: element not found${info?.css ? ' / colour ' + info.css : ''}`); return null }
  await p.addStyleTag({ content: '[data-m481-hide]{color:transparent !important;text-shadow:none !important}' })
  await p.evaluate(() => { document.querySelector('[data-m481]')?.setAttribute('data-m481-hide', '') })
  await sleep(120)
  const clip = { x: Math.max(0, Math.floor(info.x)), y: Math.max(0, Math.floor(info.y)), width: Math.ceil(info.w), height: Math.ceil(info.h) }
  const buf = await p.screenshot({ clip, type: 'png' }) as Buffer
  const { data, info: im } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const ls: number[] = []; let mr = 0, mg = 0, mb = 0; const n = im.width * im.height
  for (let i = 0; i < n; i++) { const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2]; ls.push(lum(r, g, b)); mr += r; mg += g; mb += b }
  ls.sort((a, b) => a - b); const p90 = ls[Math.floor(ls.length * 0.9)]
  mr /= n; mg /= n; mb /= n
  // effective text colour = computed colour composited over the mean background behind it
  const [tr, tg, tb] = info.rgb.map((v, i) => info.a * v + (1 - info.a) * [mr, mg, mb][i])
  const cr = ratio(lum(tr, tg, tb), p90)
  await p.evaluate(() => { const e = document.querySelector('[data-m481]'); e?.removeAttribute('data-m481'); e?.removeAttribute('data-m481-hide') })
  return { cr, a: info.a, css: info.css, p90 }
}

for (const g of games) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (g.tier === 'back-room') await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.setViewport({ width: 1280, height: 800 })
  await p.setRequestInterception(true)
  p.on('request', (rq) => { if (rq.method() === 'POST' && rq.url().includes('/api/arcade/leaderboard')) rq.abort().catch(() => {}); else rq.continue().catch(() => {}) })
  await p.evaluateOnNewDocument(DESKTOP_CSS)
  await p.goto(url + g.href, { waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {})
  await sleep(6000)
  // A. the StartButton hint: the <span> right after button.as-start
  const found = await p.evaluate(() => { const b = document.querySelector('button.as-start'); const s = b?.nextElementSibling as HTMLElement | null; if (!s) return false; s.setAttribute('data-m481', ''); return true })
  if (!found) ok(false, `${g.id} hint: no StartButton on the ready screen`)
  else {
    const m = await measure(p, `${g.id} hint`)
    if (m) ok(m.cr >= 4.5 && m.a >= 0.8, `${g.id} hint contrast ${m.cr.toFixed(2)} (>= 4.5), alpha ${m.a} (>= 0.8)  [${m.css}, bg p90 L ${m.p90.toFixed(3)}]`)
  }
  // C. the desktop key plate's action labels (the gold words beside each keycap: STEER, PAUSE, ...)
  const hasPlate = await p.evaluate(() => { const l = document.querySelector('.ac-keys > span > span') as HTMLElement | null; if (!l || !l.getClientRects().length) return false; l.setAttribute('data-m481', ''); return true })
  if (hasPlate) {
    const m = await measure(p, `${g.id} key label`)
    if (m) ok(m.cr >= 4.5, `${g.id} key-plate label contrast ${m.cr.toFixed(2)} (>= 4.5)  [${m.css}, bg p90 L ${m.p90.toFixed(3)}]`)
  } else if (NO_PLATE.includes(g.id)) console.log(`---- ${g.id}: no key plate (exempt: mouse-only)`)
  else if (PLATE_OWED.includes(g.id)) console.log(`OWED ${g.id}: no desktop key plate (not M481's file; remove from PLATE_OWED when it lands)`)
  else ok(false, `${g.id}: desktop key plate present`)
  // B. Dewdrop's tagline + best line on the ready card
  if (g.id === 'dewdrop') {
    for (const [sel, name] of [['[data-ready-best]', 'best line'], ['p', 'tagline']] as const) {
      const f = await p.evaluate((sel) => { const b = document.querySelector('button.as-start'); let card = b?.parentElement; while (card && !card.className.includes('absolute inset-0')) card = card.parentElement; const el = card?.querySelector(sel) as HTMLElement | null; if (!el) return false; el.setAttribute('data-m481', ''); return true }, sel)
      if (!f) { ok(false, `dewdrop ${name}: not found`); continue }
      const m = await measure(p, `dewdrop ${name}`)
      if (m) ok(m.cr >= 4.5, `dewdrop ${name} contrast ${m.cr.toFixed(2)} (>= 4.5)  [${m.css}, bg p90 L ${m.p90.toFixed(3)}]`)
    }
  }
  await ctx.close()
}
await br.close()
console.log(fails ? `RESULT FAIL (${fails})` : 'RESULT ALL PASS')
process.exit(fails ? 1 : 0)
