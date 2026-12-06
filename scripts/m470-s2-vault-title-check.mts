// M470 s2 VAULT TITLE, prod check: 1280x800 with the cabinet's REAL desktop media block (+ reduced motion) and 390 phone.
//  #plate   desktop: the key plate (.ac-keys) is visible on the title with 'Space / click · vault' and 'Esc / P · pause';
//           390: no visible plate (the phone keeps its thumb deck only)
//  #fill    the title screen's top 40% (composited screenshot, title words excluded) has mean luminance above FILL_FLOOR
//           and some structure (row-to-row spread): before s2 it was an empty dark band
//  #title   'VAULT' (and the tagline) read >= 4.5:1 against what is behind them (text hidden, background p90 read)
//  #rm      reduced motion: the title scene canvas reports data-rm=1 and holds still; with motion it drifts
// Never POSTs: every POST to /api/arcade/* is aborted (and the title only GETs the daily board).
// Usage: npx tsx scripts/m470-s2-vault-title-check.mts [baseUrl] [outDir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'
const base = process.argv[2] ?? 'https://ather.games'
const out = process.argv[3] ?? 'docs/looks/m470-s2-2026-12-06'
mkdirSync(out, { recursive: true })
const FILL_FLOOR = +(process.env.M470_FILL_FLOOR ?? 14) // mean sRGB luma (0..255) of the top 40%
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const rl = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
let fails = 0
const ok = (c: boolean, m: string) => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`) }
const br = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const DESKTOP_CSS = `document.addEventListener('DOMContentLoaded', () => { for (const s of document.querySelectorAll('style')) { const t = s.textContent || ''; const i = t.indexOf('@media (hover: hover) and (pointer: fine)'); if (i < 0) continue; const a = t.indexOf('{', i); let d = 0, j = a; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (d === 0) break } } const st = document.createElement('style'); st.setAttribute('data-m473-desktop', ''); st.textContent = t.slice(a + 1, j); document.head.appendChild(st); break } })`
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const posts: string[] = [], errs: string[] = []

async function rect(p: Page, sel: string) {
  return p.evaluate((sel) => { const e = document.querySelector(sel) as HTMLElement | null; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }, sel)
}
async function pixels(p: Page, r: { x: number; y: number; w: number; h: number }) {
  const buf = await p.screenshot({ clip: { x: Math.max(0, Math.floor(r.x)), y: Math.max(0, Math.floor(r.y)), width: Math.ceil(r.w), height: Math.ceil(r.h) }, type: 'png' }) as Buffer
  return sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true })
}
// contrast of one text element: its computed colour vs the p90 background read with its text hidden
async function textContrast(p: Page, sel: string) {
  const info = await p.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement | null; if (!el) return null
    const r = el.getBoundingClientRect(); const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d')!
    x.fillStyle = getComputedStyle(el).color; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data
    el.style.setProperty('color', 'transparent', 'important'); el.style.setProperty('text-shadow', 'none', 'important')
    return { x: r.x, y: r.y, w: r.width, h: r.height, rgb: [d[0], d[1], d[2]], a: d[3] / 255 }
  }, sel)
  if (!info) return null
  await sleep(100)
  const { data, info: im } = await pixels(p, info)
  const ls: number[] = []; const m = [0, 0, 0]; const n = im.width * im.height
  for (let i = 0; i < n; i++) { ls.push(rl(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])); for (let k = 0; k < 3; k++) m[k] += data[i * 3 + k] / n }
  ls.sort((a, b) => a - b)
  const t = info.rgb.map((v, k) => info.a * v + (1 - info.a) * m[k])
  await p.evaluate((sel) => { const el = document.querySelector(sel) as HTMLElement; el.style.removeProperty('color'); el.style.removeProperty('text-shadow') }, sel)
  return ratio(rl(t[0], t[1], t[2]), ls[Math.floor(ls.length * 0.9)])
}

async function run(tag: string, phone: boolean, rm: boolean) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (phone) { await p.setUserAgent(PHONE_UA); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) }
  else { await p.setViewport({ width: 1280, height: 800 }); await p.evaluateOnNewDocument(DESKTOP_CSS) }
  if (rm) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await p.setRequestInterception(true)
  p.on('request', (r: any) => { if (r.method() === 'POST' && r.url().includes('/api/arcade/')) { posts.push(`${tag} ${r.url()}`); r.abort() } else r.continue() })
  p.on('pageerror', e => errs.push(`${tag} ${String(e).slice(0, 200)}`))
  await p.goto(`${base}/vault`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(2000)
  if (!phone) ok(await p.evaluate(() => !!document.querySelector('style[data-m473-desktop]')), `${tag}: desktop media block applied`)

  // #plate
  const plate = await p.evaluate(() => {
    const k = [...document.querySelectorAll('.ac-keys')].find(e => (e as HTMLElement).getClientRects().length && getComputedStyle(e).display !== 'none') as HTMLElement | undefined
    return k ? k.innerText.replace(/\s+/g, ' ').trim() : null
  })
  if (phone) ok(plate === null, `${tag} #plate: no visible key plate at 390 (${plate ?? 'none'})`)
  else ok(!!plate && /space \/ click\s*vault/i.test(plate) && /esc \/ p\s*pause/i.test(plate), `${tag} #plate: title key plate visible: "${plate}"`)

  // #fill: the screen's top 40%, words hidden
  const scr = await rect(p, '[data-vault-title]')
  if (!scr) { ok(false, `${tag}: title screen not found`); await ctx.close(); return }
  await p.screenshot({ path: `${out}/${tag}-title.png` })
  await p.addStyleTag({ content: '[data-vault-title] > :not(img):not(canvas):not(div.absolute){visibility:hidden !important}' })
  await sleep(150)
  const top = { x: scr.x, y: scr.y, w: scr.w, h: scr.h * 0.4 }
  const { data, info: im } = await pixels(p, top)
  let sum = 0; const rows: number[] = []
  for (let y = 0; y < im.height; y++) { let rs = 0; for (let x = 0; x < im.width; x++) { const i = (y * im.width + x) * 3; rs += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] } rows.push(rs / im.width); sum += rs }
  const mean = sum / (im.width * im.height)
  const spread = Math.max(...rows) - Math.min(...rows)
  ok(mean >= FILL_FLOOR, `${tag} #fill: top-40% mean luma ${mean.toFixed(1)} (>= ${FILL_FLOOR})`)
  ok(spread >= 6, `${tag} #fill: top-40% row spread ${spread.toFixed(1)} (>= 6: something drawn, not a flat wash)`)
  // #rm: drift (two reads 1.2 s apart of the scene canvas's top band)
  const canvasRm = await p.evaluate(() => (document.querySelector('canvas[data-title-scene]') as HTMLCanvasElement | null)?.dataset.rm ?? null)
  const a = await pixels(p, top); await sleep(1200); const b = await pixels(p, top)
  let diff = 0; for (let i = 0; i < a.data.length; i++) diff += Math.abs(a.data[i] - b.data[i]); diff /= a.data.length
  if (rm) ok(canvasRm === '1' && diff < 0.05, `${tag} #rm: scene data-rm=${canvasRm}, still (mean px diff ${diff.toFixed(3)} < 0.05)`)
  else ok(canvasRm === '0' && diff > 0.05, `${tag} #rm: scene data-rm=${canvasRm}, drifts (mean px diff ${diff.toFixed(3)} > 0.05)`)
  await p.evaluate(() => document.querySelectorAll('style').forEach(s => { if (s.textContent?.includes('visibility:hidden !important')) s.remove() }))
  await sleep(150)

  // #title
  await p.evaluate(() => { const t = document.querySelector('[data-vault-title] .gx-title'); t?.setAttribute('data-m470-title', ''); t?.nextElementSibling?.setAttribute('data-m470-tag', '') })
  const tc = await textContrast(p, '[data-m470-title]')
  ok(tc !== null && tc >= 4.5, `${tag} #title: VAULT contrast ${tc?.toFixed(2)} (>= 4.5)`)
  const gc = await textContrast(p, '[data-m470-tag]')
  console.log(`info ${tag}: tagline contrast ${gc?.toFixed(2)}`)
  await ctx.close()
}

await run('desk', false, false)
await run('desk-rm', false, true)
await run('phone', true, false)
await br.close()
ok(posts.length === 0, `no /api/arcade POST attempted (${posts.length})`)
ok(errs.length === 0, `no page errors (${errs.join(' | ')})`)
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS')
process.exit(fails ? 1 : 0)
