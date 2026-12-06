// M472 arcade scenes check (arcade lineup look #10 + #8 Atherdash part), on prod at 1280x800 (desktop CSS) and 390x844:
//   catalog  - the hall-bg layer behind /arcade/all carries a blur() filter (garbled fake marquees no longer read);
//              card text contrast is the m468 check's job (run it beside this one)
//   atherdash ready - the canvas' top third (the sky above the lanes' horizon) has mean luma >= SKY_FLOOR
//   atherdash play  - the sky scene is gone ([data-ad-sky] absent), the play field's top third stays as dark as
//              before (<= PLAY_CEIL) and the door/wall/pit colours the gates draw with are unchanged (M463)
//   npx tsx scripts/m472-scenes-check.mts [--url https://ather.games] [--out docs/looks/m472-2026-12-06] [--tag after]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { tmpdir } from 'os'
import sharp from 'sharp'
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m472-2026-12-06'), tag = flag('--tag', 'after')
mkdirSync(out, { recursive: true })
// Design targets set before tuning: a black field reads ~3-6 luma (sRGB 0-255); a sky that reads as "something
// there" without competing with the title is ~14+. The play field's sky must stay black: <= 10.
const SKY_FLOOR = 14, PLAY_CEIL = 10
const DOOR_MANA = '#d8b3f2', WALL_EDGE = '#4a4d58', PIT_LIP = '#ff5d6c'
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = ':root{--ac-reserve:116px;--ac-wscale:2.2;--ac-vwcap:94vw} .ac-deck.ac-has-keys{display:none} .ac-keys{display:flex !important}'; document.head.appendChild(st) })`
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
type Box = { x: number; y: number; w: number; h: number }
const meanLuma = async (file: string, r: Box) => {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  let s = 0, n = 0
  for (let y = Math.max(0, Math.floor(r.y)); y < Math.min(info.height, Math.ceil(r.y + r.h)); y++)
    for (let x = Math.max(0, Math.floor(r.x)); x < Math.min(info.width, Math.ceil(r.x + r.w)); x++) {
      const i = (y * info.width + x) * 3; s += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]; n++
    }
  return n ? s / n : -1
}
for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  // ── catalog: hall-bg blur ─────────────────────────────────────────────
  const c = await br.newPage(); await c.setViewport({ width: w, height: h })
  await c.goto(url + '/arcade/all', { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {})
  await sleep(2500)
  const filt = await c.evaluate(`(() => { const el = [...document.querySelectorAll('div')].find(d => (d.style.backgroundImage || '').includes('hall-bg')); return el ? getComputedStyle(el).filter : 'NO-LAYER' })()`) as string
  ok(/blur\(\s*[1-9]/.test(filt), `${w} catalog hall-bg filter "${filt}" has a blur`)
  await c.screenshot({ path: `${out}/catalog-${w}-${tag}.png` })
  await c.close()

  // ── atherdash: ready sky, then play ───────────────────────────────────
  const p = await br.newPage(); await p.setViewport({ width: w, height: h })
  if (w >= 1000) await p.evaluateOnNewDocument(DESKTOP_CSS)
  await p.goto(url + '/atherdash', { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {})
  await sleep(3000)
  const cv = await p.evaluate(`(() => { const e = document.querySelector('canvas'); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, mana: e.dataset.doorMana, wall: e.dataset.wallEdge, pit: e.dataset.pitLip } })()`) as (Box & { mana: string; wall: string; pit: string }) | null
  ok(!!cv, `${w} atherdash canvas found`)
  if (!cv) { await p.close(); continue }
  const top: Box = { x: cv.x + 4, y: cv.y + 4, w: cv.w - 8, h: cv.h * 0.3 - 4 }
  const readyShot = `${out}/atherdash-${w}-ready-${tag}.png`
  await p.screenshot({ path: readyShot })
  const skyL = await meanLuma(readyShot, top)
  ok(skyL >= SKY_FLOOR, `${w} atherdash ready: top-third mean luma ${skyL.toFixed(1)} >= ${SKY_FLOOR}`)
  await p.keyboard.press('Enter')
  await sleep(900)
  const playing = await p.evaluate(`!!document.querySelector('.gx-value') && !document.querySelector('[data-ad-sky]')`) as boolean
  ok(playing, `${w} atherdash play: run started and the sky scene is gone`)
  const playShot = `${tmpdir()}/m472-play-${w}-${tag}.png`
  await p.screenshot({ path: playShot })
  if (w === 1280) await p.screenshot({ path: `${out}/atherdash-${w}-play-${tag}.png` })
  const playL = await meanLuma(playShot, top)
  ok(playL <= PLAY_CEIL, `${w} atherdash play: top-third mean luma ${playL.toFixed(1)} <= ${PLAY_CEIL} (black sky, gates read)`)
  ok(cv.mana === DOOR_MANA && cv.wall === WALL_EDGE && cv.pit === PIT_LIP, `${w} atherdash door/wall/pit colours unchanged (${cv.mana} ${cv.wall} ${cv.pit})`)
  await p.close()
}
console.log(fails ? `M472 SCENES: ${fails} FAIL` : 'M472 SCENES: ALL PASS')
await br.close()
process.exit(fails ? 1 : 0)
