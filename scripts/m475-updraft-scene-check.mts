// M475 Updraft scene check (arcade lineup look #8, Updraft part), on prod at 1280x800 (desktop CSS) and 390x844:
//   ready - the game screen's top third (above the title) has mean luma >= SKY_FLOOR
//   ready - the title ("Updraft", #37e6ff) and the tagline keep WCAG contrast >= 4.5 against what is behind them
//           (text hidden, the box behind it sampled, the tagline's /80 alpha blended in)
//   play  - Enter starts a run, the scene is gone ([data-ud-sky] absent) and the play field's top third reads
//           the same as before the change (|d| <= PLAY_TOL against --play-base, or <= PLAY_CEIL with no base)
//           (read once the idle rider is down, ~2.2 game s since M497's start hover: the end card over the field), and at 0.18 s
//           the live field's top third is the canvas field only (<= LIVE_CEIL)
//   npx tsx scripts/m475-updraft-scene-check.mts [--url https://ather.games] [--out docs/looks/m475-2026-12-06]
//     [--tag after] [--save-play f.json | --play-base f.json]
import puppeteer from 'puppeteer-core'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import sharp from 'sharp'
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m475-2026-12-06'), tag = flag('--tag', 'after')
const savePlay = flag('--save-play', ''), playBaseFile = flag('--play-base', '')
mkdirSync(out, { recursive: true })
// Targets set before tuning (same as M472's Atherdash sky): black reads ~3-6 luma; "something there" is ~14+.
const SKY_FLOOR = 14, PLAY_CEIL = 10, PLAY_TOL = 3, MIN_CONTRAST = 4.5
// the live field (zone banner + score + a gate over the canvas sky) read 11.3 / 11.5 on prod at 0.18 s; the title scene
// reads ~47 in the same box. LIVE_CEIL sits between them: a scene left over the live field fails, the field passes.
const LIVE_CEIL = 20
const TITLE = '#37e6ff', TAG_FG = '#9fd6e0', TAG_ALPHA = 0.8
// the page's real desktop CSS (its hover/fine-pointer media block, copied out: headless has no fine pointer), as m462 does
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m473-desktop', ''); st.textContent = t.slice(a + 1, j); document.head.appendChild(st); break } })`
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
type Box = { x: number; y: number; w: number; h: number }
type RGB = [number, number, number]
const meanRGB = async (file: string, r: Box): Promise<RGB> => {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const s: RGB = [0, 0, 0]; let n = 0
  for (let y = Math.max(0, Math.floor(r.y)); y < Math.min(info.height, Math.ceil(r.y + r.h)); y++)
    for (let x = Math.max(0, Math.floor(r.x)); x < Math.min(info.width, Math.ceil(r.x + r.w)); x++) {
      const i = (y * info.width + x) * 3; s[0] += data[i]; s[1] += data[i + 1]; s[2] += data[i + 2]; n++
    }
  return n ? [s[0] / n, s[1] / n, s[2] / n] : [-1, -1, -1]
}
const luma = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
const hex = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB
const relL = (c: RGB) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]) }
const contrast = (a: RGB, b: RGB) => { const [x, y] = [relL(a), relL(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const blend = (fg: RGB, bg: RGB, a: number): RGB => [0, 1, 2].map(i => fg[i] * a + bg[i] * (1 - a)) as RGB

const playBase: Record<string, number> = playBaseFile ? JSON.parse(readFileSync(playBaseFile, 'utf8')) : {}
const playNow: Record<string, number> = {}
for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  const p = await br.newPage(); await p.setViewport({ width: w, height: h })
  if (w >= 1000) await p.evaluateOnNewDocument(DESKTOP_CSS)
  await p.goto(url + '/updraft', { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {})
  await sleep(3000)
  const scr = await p.evaluate(`(() => { const e = document.querySelector('canvas')?.parentElement; if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height } })()`) as Box | null
  ok(!!scr, `${w} updraft screen found`)
  if (!scr) { await p.close(); continue }
  const top: Box = { x: scr.x + 4, y: scr.y + 4, w: scr.w - 8, h: scr.h * 0.3 - 4 }
  const readyShot = `${out}/updraft-${w}-ready-${tag}.png`
  await p.screenshot({ path: readyShot })
  const skyL = luma(await meanRGB(readyShot, top))
  ok(skyL >= SKY_FLOOR, `${w} updraft ready: top-third mean luma ${skyL.toFixed(1)} >= ${SKY_FLOOR}`)

  // text contrast: hide the title + tagline glyphs, sample what is behind each box
  const boxes = await p.evaluate(`(() => {
    const scr = document.querySelector('canvas')?.parentElement // the game screen, not the cabinet marquee
    const t = [...(scr?.querySelectorAll('.gx-title') ?? [])].find(e => /updraft/i.test(e.textContent || ''))
    const g = [...(scr?.querySelectorAll('p') ?? [])].find(e => /to rise/i.test(e.textContent || '')) // M495 s2: the tagline was relabelled by M485 s1 c03de73c ('beat your wings' -> the signed 'press Space or click to rise ...')
    const bx = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height } }
    const r = { t: bx(t), g: bx(g) }
    for (const e of [t, g]) if (e) { e.style.color = 'transparent'; e.style.textShadow = 'none' }
    return r
  })()`) as { t: Box | null; g: Box | null }
  ok(!!boxes.t && !!boxes.g, `${w} updraft title + tagline found`)
  if (boxes.t && boxes.g) {
    await sleep(150)
    const bare = `${tmpdir()}/m475-bare-${w}-${tag}.png`
    await p.screenshot({ path: bare })
    const tBg = await meanRGB(bare, boxes.t), gBg = await meanRGB(bare, boxes.g)
    const ct = contrast(hex(TITLE), tBg), cg = contrast(blend(hex(TAG_FG), gBg, TAG_ALPHA), gBg)
    ok(ct >= MIN_CONTRAST, `${w} updraft title contrast ${ct.toFixed(2)} >= ${MIN_CONTRAST} (bg luma ${luma(tBg).toFixed(1)})`)
    ok(cg >= MIN_CONTRAST, `${w} updraft tagline contrast ${cg.toFixed(2)} >= ${MIN_CONTRAST} (bg luma ${luma(gBg).toFixed(1)})`)
    await p.evaluate(`document.querySelectorAll('.gx-title, p').forEach(e => { e.style.color = ''; e.style.textShadow = '' })`)
  }

  await p.keyboard.press('Enter')
  // live flight first (headless, an idle rider is down in ~0.5 s): the canvas sky alone, no scene, no end card
  await sleep(180)
  const live = await p.evaluate(`!document.querySelector('[data-ud-sky]') && !/down he goes/i.test(document.body.innerText)`) as boolean
  const liveShot = `${tmpdir()}/m475-live-${w}-${tag}.png`
  await p.screenshot({ path: liveShot })
  if (w === 1280) await p.screenshot({ path: `${out}/updraft-${w}-live-${tag}.png` })
  const liveL = luma(await meanRGB(liveShot, top))
  ok(live && liveL <= LIVE_CEIL, `${w} updraft live flight: scene gone, top-third luma ${liveL.toFixed(1)} <= ${LIVE_CEIL} (live ${live})`)
  // M497: the run now opens on a 1.5 s hover, so the idle rider is down at ~2.2 game s, not ~0.7 s: wait for the end card
  // in game time (the page's own over text) instead of a fixed 520 ms; what is read is unchanged (the end card over the field)
  await p.waitForFunction(`/down he goes/i.test(document.body.innerText)`, { polling: 'raf', timeout: 60000 }).catch(() => {})
  await sleep(220) // UI settle: the card's fade-in, as the old 0.7 s read had
  const playing = await p.evaluate(`!!document.querySelector('.gx-value') && !document.querySelector('[data-ud-sky]')`) as boolean
  ok(playing, `${w} updraft play: run started and the title scene is gone`)
  const playShot = `${tmpdir()}/m475-play-${w}-${tag}.png`
  await p.screenshot({ path: playShot })
  if (w === 1280) await p.screenshot({ path: `${out}/updraft-${w}-play-${tag}.png` })
  const playL = luma(await meanRGB(playShot, top))
  playNow[w] = playL
  const b0 = playBase[w]
  if (b0 !== undefined) ok(Math.abs(playL - b0) <= PLAY_TOL, `${w} updraft play: top-third luma ${playL.toFixed(1)} vs before ${b0.toFixed(1)} (|d| <= ${PLAY_TOL})`)
  else ok(playL <= PLAY_CEIL, `${w} updraft play: top-third luma ${playL.toFixed(1)} <= ${PLAY_CEIL} (no --play-base)`)
  await p.close()
}
if (savePlay) writeFileSync(savePlay, JSON.stringify(playNow))
console.log(fails ? `M475 UPDRAFT SCENE: ${fails} FAIL` : 'M475 UPDRAFT SCENE: ALL PASS')
await br.close()
process.exit(fails ? 1 : 0)
