// M468 catalog card check (arcade lineup look fixes 6+7), on prod at 1280x800 and 390x844:
//   - every card's text (title, tagline, PLAY/SOON badge, pin star) has contrast >= 4.5:1 against the
//     BRIGHTEST tenth of the card pixels behind it (text hidden, art + scrim rendered as shipped)
//   - card art brightness is even: each card's ART layer mean luma (text and the tint/scrim layer hidden: those
//     are the text backing, the same on every card) sits inside [LO, HI] and the
//     brightest card is at most RATIO x the darkest (today: neon Dewdrop beside near-black Updraft/Vault)
//   npx tsx scripts/m468-catalog-check.mts [--url https://ather.games] [--out docs/looks/m468-2026-12-06] [--tag after]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { tmpdir } from 'os'
import sharp from 'sharp'
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m468-2026-12-06'), tag = flag('--tag', 'after')
mkdirSync(out, { recursive: true })
// The band is a design target set before tuning, not fitted to the result: a card reads as "lit art" at a
// mean luma of ~28+ (sRGB 0-255; Updraft today is ~5, i.e. black) and stops reading as "neon" below ~60;
// a 1.8x spread keeps every card in the same exposure family.
const LO = 22, HI = 60, RATIO = 1.8, MIN_CONTRAST = 4.5
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const relL = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  const p = await br.newPage(); await p.setViewport({ width: w, height: h })
  await p.goto(url + '/arcade/all', { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {})
  await sleep(3000)
  await p.screenshot({ path: `${out}/catalog-${w}-${tag}.png`, fullPage: true })
  type Box = { x: number; y: number; w: number; h: number }
  type Card = { title: string; card: Box; opacity: number; txt: { what: string; color: number[]; r: Box }[] }
  // a string, not a function: tsx's keepNames wraps inner arrows in __name(), which the page does not have
  const cards = await p.evaluate(`(() => {
    const sy = window.scrollY
    const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true })
    // computed colours may come back as oklab()/color(); paint one pixel to read plain sRGB + alpha
    const rgba = col => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = col; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
    return [...document.querySelectorAll('.gx-card')].filter(c => c.querySelector('[data-card-glyph]')).map(c => {
      const rect = e => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top + sy, w: b.width, h: b.height } }
      const txt = []
      const add = (what, e) => { if (e) txt.push({ what, color: rgba(getComputedStyle(e).color), r: rect(e) }) }
      add('title', c.querySelector('h2')); add('tagline', c.querySelector('p'))
      add('badge', c.querySelector('span.gx-label')); add('star', c.querySelector('button[aria-label*="hub"]'))
      return { title: c.querySelector('h2')?.textContent?.trim() ?? '?', card: rect(c), opacity: Number(getComputedStyle(c).opacity), txt }
    })
  })()`) as Card[]
  // hide every glyph of text (and the badge border) so the screenshot is just what sits BEHIND the text
  await p.addStyleTag({ content: '.gx-card h2, .gx-card p, .gx-card span, .gx-card button { color: transparent !important; text-shadow: none !important; border-color: transparent !important }' })
  await sleep(400)
  const shot = `${tmpdir()}/m468-bare-${w}-${tag}.png`
  await p.screenshot({ path: shot, fullPage: true })
  // the contrast leg reads the shot above (art + scrim, as shipped); the art leg reads the art layer alone
  await p.addStyleTag({ content: '.gx-card > div[class*="-z-10"] { display: none !important }' })
  await sleep(400)
  const artShot = `${tmpdir()}/m468-art-${w}-${tag}.png`
  await p.screenshot({ path: artShot, fullPage: true })
  const load = async (f: string) => { const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, W: info.width, H: info.height } }
  const shotImg = await load(shot), artImg = await load(artShot)
  const pixOf = (im: { data: Buffer; W: number; H: number }, r: { x: number; y: number; w: number; h: number }) => {
    const { data, W, H } = im
    const out: [number, number, number][] = []
    for (let y = Math.max(0, Math.floor(r.y)); y < Math.min(H, Math.ceil(r.y + r.h)); y++)
      for (let x = Math.max(0, Math.floor(r.x)); x < Math.min(W, Math.ceil(r.x + r.w)); x++) { const i = (y * W + x) * 3; out.push([data[i], data[i + 1], data[i + 2]]) }
    return out
  }
  const pix = (r: Box) => pixOf(shotImg, r)
  const means: number[] = []
  for (const c of cards) {
    const px = pixOf(artImg, { x: c.card.x + 2, y: c.card.y + 2, w: c.card.w - 4, h: c.card.h - 4 })
    const luma = px.reduce((s, [r, g, b]) => s + 0.2126 * r + 0.7152 * g + 0.0722 * b, 0) / px.length
    means.push(luma)
    ok(luma >= LO && luma <= HI, `${w} ${c.title}: art mean luma ${luma.toFixed(1)} in [${LO}, ${HI}]`)
    for (const t of c.txt) {
      const bg = pix(t.r).map(([r, g, b]) => ({ L: relL(r, g, b), rgb: [r, g, b] }))
      if (!bg.length) continue
      bg.sort((a, b) => a.L - b.L)
      const top = bg.slice(Math.floor(bg.length * 0.9))
      const bgc = [0, 1, 2].map(k => top.reduce((s, q) => s + q.rgb[k], 0) / top.length)
      const a = t.color[3] * c.opacity
      const tc = [0, 1, 2].map(j => a * t.color[j] + (1 - a) * bgc[j])
      const L1 = relL(tc[0], tc[1], tc[2]), L2 = relL(bgc[0], bgc[1], bgc[2])
      const cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)
      ok(cr >= MIN_CONTRAST, `${w} ${c.title} ${t.what}: contrast ${cr.toFixed(2)} >= ${MIN_CONTRAST}`)
    }
  }
  const spread = Math.max(...means) / Math.max(1, Math.min(...means))
  ok(cards.length >= 8, `${w}: ${cards.length} art cards measured`)
  ok(spread <= RATIO, `${w}: brightest/darkest card ${spread.toFixed(2)}x <= ${RATIO}x (${Math.min(...means).toFixed(1)}..${Math.max(...means).toFixed(1)})`)
  await p.close()
}
console.log(fails ? `M468 CATALOG: ${fails} FAIL` : 'M468 CATALOG: ALL PASS')
await br.close()
process.exit(fails ? 1 : 0)
