// ── M393 s2 MAGI STORE ART: icon + feature-graphic PROPOSALS (2026-12-07, magi lane) ────────────────────────────────
// Built ONLY from Magi's own shipped look, no new art, no text:
//   · the classic card back (SLEEVES[classic] colours + the cursive M, CURSIVE_M = Great Vibes, SIL OFL 1.1, commercial OK)
//   · the card faces /magii/c/<spirit>_<element>.webp (flux-kontext-pro off the locked base forms = commercial licence)
//   · the element colours (ELEMENTS in lib/data.ts) as card rims
// NOT used: /magii/spirits + /magii/runes (flux-2-dev, non-commercial), tavern-bg / tavern-table / card.webp (licence untraced).
// Renders local HTML in headless Chrome at the EXACT pixel size (DPR 1), no network:
//   icon-{a,b,c}-512.png          Play hi-res icon, 512 x 512, 32-bit PNG
//   adaptive-{a,c}-{fg,bg}-432.png Android adaptive icon layers (108 dp @ xxxhdpi; the mark sits inside the 66 dp safe circle)
//   feature-{1,2}-1024x500.png    Play feature graphic (flattened to RGB by the sheet step: Play refuses alpha)
//   npx tsx scripts/m393-magi-store-art.mts [--out docs/looks/m393-s2-2026-12-07/art]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { CURSIVE_M } from '../src/app/magii/lib/card-face2'
import { SLEEVES } from '../src/app/magii/lib/store'
import { ELEMENTS } from '../src/app/magii/lib/data'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const out = flag('--out', 'docs/looks/m393-s2-2026-12-07/art')
mkdirSync(out, { recursive: true })
const B = SLEEVES.find(s => s.id === 'classic')!
const art = (k: string) => `data:image/webp;base64,${readFileSync(`public/magii/c/${k}.webp`).toString('base64')}`
const rim: Record<string, string> = { mana: ELEMENTS.Mana.color, storm: ELEMENTS.Storm.color, earth: ELEMENTS.Earth.color, water: ELEMENTS.Water.color }

const ground = `radial-gradient(ellipse at center, ${B.inner} 0%, ${B.outer} 70%)`
const M = (w: number, glow: number, alpha = 1) =>
  `<svg viewBox="${CURSIVE_M.viewBox}" width="${w}" height="${w * 992 / 1500}" style="display:block;opacity:${alpha};filter:drop-shadow(0 0 ${glow}px ${B.ink}73)"><path transform="scale(1,-1)" d="${CURSIVE_M.d}" fill="${B.ink}"/></svg>`
/** a card face as the table draws it: the art, rounded, a rim in its element colour, a soft shadow */
const card = (k: string, w: number, rot = 0, x = 0, y = 0, z = 0) => {
  const h = w * 4 / 3, el = k.split('_')[1]
  return `<div style="position:absolute;left:calc(50% + ${x}px - ${w / 2}px);top:calc(50% + ${y}px - ${h / 2}px);width:${w}px;height:${h}px;transform:rotate(${rot}deg);transform-origin:50% 90%;z-index:${z};
    border-radius:${w * 0.07}px;border:${Math.max(2, w * 0.018)}px solid ${rim[el]};background:#000 url(${art(k)}) center/cover;
    box-shadow:0 ${w * 0.05}px ${w * 0.14}px rgba(0,0,0,.75), 0 0 ${w * 0.08}px ${rim[el]}55"></div>`
}
/** the classic back as a card */
const back = (w: number, rot = 0, x = 0, y = 0, z = 0) => {
  const h = w * 4 / 3
  return `<div style="position:absolute;left:calc(50% + ${x}px - ${w / 2}px);top:calc(50% + ${y}px - ${h / 2}px);width:${w}px;height:${h}px;transform:rotate(${rot}deg);transform-origin:50% 90%;z-index:${z};
    border-radius:${w * 0.07}px;border:2px solid ${B.edge};background:${ground};box-shadow:0 ${w * 0.05}px ${w * 0.14}px rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center">
    <div style="position:absolute;inset:${w * 0.045}px;border-radius:${w * 0.05}px;border:1px solid ${B.ink}59"></div>${M(w * 0.8, w / 20)}</div>`
}
const page = (w: number, h: number, bg: string, body: string) =>
  `<!doctype html><html><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${bg};position:relative">${body}</body></html>`
const center = (inner: string) => `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">${inner}</div>`
const hand = (w: number) => card('owl_storm', w, -16, -w * 0.62, w * 0.06, 1) + card('axolotl_water', w, 16, w * 0.62, w * 0.06, 2) + card('fox_mana', w, 0, 0, -w * 0.04, 3)

const jobs: { name: string; w: number; h: number; html: string; transparent?: boolean }[] = [
  // A: the card back, full square: the game's own sign
  { name: 'icon-a-512', w: 512, h: 512, html: page(512, 512, ground,
    `<div style="position:absolute;inset:26px;border-radius:30px;border:2px solid ${B.ink}59"></div>` + center(M(400, 14))) },
  // B: one card face, the Mana fox, full bleed inside a gold hairline
  { name: 'icon-b-512', w: 512, h: 512, html: page(512, 512, `#000 url(${art('fox_mana')}) center 30%/cover`,
    `<div style="position:absolute;inset:0;box-shadow:inset 0 0 90px rgba(0,0,0,.65)"></div><div style="position:absolute;inset:26px;border-radius:30px;border:2px solid ${B.ink}99"></div>`) },
  // C: a fanned hand of three on the back's ground
  { name: 'icon-c-512', w: 512, h: 512, html: page(512, 512, ground, hand(165)) },
  // adaptive layers (432 = 108 dp @ xxxhdpi; safe circle 66 dp = 264 px)
  { name: 'adaptive-a-bg-432', w: 432, h: 432, html: page(432, 432, ground, '') },
  { name: 'adaptive-a-fg-432', w: 432, h: 432, transparent: true, html: page(432, 432, 'transparent', center(M(250, 9))) },
  { name: 'adaptive-c-bg-432', w: 432, h: 432, html: page(432, 432, ground, '') },
  { name: 'adaptive-c-fg-432', w: 432, h: 432, transparent: true, html: page(432, 432, 'transparent', hand(100)) },
  // feature 1: the four elements fanned, the back behind them
  { name: 'feature-1-1024x500', w: 1024, h: 500, html: page(1024, 500, ground,
    back(200, -24, -300, 40, 0) + card('owl_storm', 210, -12, -170, 10, 1) + card('fox_mana', 220, -2, -20, -6, 2) +
    card('turtle_earth', 210, 9, 135, 4, 3) + card('axolotl_water', 200, 21, 285, 30, 4)) },
  // feature 2: the cursive M on the left half, a dealt row of four on the right
  { name: 'feature-2-1024x500', w: 1024, h: 500, html: page(1024, 500, ground,
    `<div style="position:absolute;left:40px;top:0;bottom:0;width:400px;display:flex;align-items:center;justify-content:center">${M(360, 16)}</div>` +
    `<div style="position:absolute;left:452px;top:0;width:572px;height:500px">` +
    card('fox_mana', 150, -4, -195, -6, 1) + card('owl_storm', 150, 2, -65, 6, 2) + card('turtle_earth', 150, -2, 65, -4, 3) + card('axolotl_water', 150, 4, 195, 8, 4) + `</div>`) },
]

const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
let fail = 0
try {
  const p = await br.newPage()
  for (const j of jobs) {
    await p.setViewport({ width: j.w, height: j.h, deviceScaleFactor: 1 })
    await p.setContent(j.html, { waitUntil: 'load' })
    await p.evaluate(() => document.fonts.ready)
    const f = `${out}/${j.name}.png`
    await p.screenshot({ path: f, omitBackground: !!j.transparent })
    const b = readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20)
    const good = w === j.w && h === j.h
    if (!good) fail++
    console.log(`${good ? 'PASS' : 'FAIL'} ${f} ${w} x ${h}`)
  }
} finally { await br.close() }
console.log(fail ? `FAIL ${fail}` : 'ALL PASS')
process.exit(fail ? 1 : 0)
