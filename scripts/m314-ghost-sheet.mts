// BETA M314 12-12 (Alex: the front-surface depth pass on ALL ghosts, fox line + Croakavis; Croakavis's one copy carries her lure): a LOOK capture,
// not a pass/fail check. For each gallery row: wait for idle_copies with a copy out at full size, freeze her, shoot the stage from the FRONT and
// from BEHIND (her rig root turned half round), then one contact sheet (rows = spirits, columns = front / behind).
//   OWNER_KEY=... npx tsx scripts/m314-ghost-sheet.mts --tag before|after [--rows 53,57,61,65,93] [--url https://ather.games] [--out docs/looks/m314-ghosts-2026-12-12]
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m314-ghosts-2026-12-12'), tag = flag('--tag', 'after'), ROWS = flag('--rows', '53,57,61,65,93').split(','), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const cells: { row: string; title: string; front: string; behind: string; note: string }[] = []
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500)
  await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true })
  for (const row of ROWS) {
    await p.goto(`${url}/shimmer/dev?mode=spirits&spirit=${row}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForSelector('[data-spirit-gallery]', { timeout: 120000 })
    const st = () => p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
      const v = new (r.root.position.constructor)(), rs = r.root.getWorldScale(v.clone()).y || 1
      return { idle: r.state().idle as string, sc: Math.max(0, ...r.bones.filter((b: any) => /^b_e\d_root$/.test(b.name)).map((b: any) => b.getWorldScale(v).x / rs)), title: document.querySelector('[data-gallery-title]')?.textContent ?? '', depth: !!r.meshes.auraDepth } })
    let s = await st(); const t0 = Date.now()
    while (Date.now() - t0 < 60000 && !s) { await sleep(500); s = await st() }
    await p.click('[data-gallery-clip="idle"]').catch(() => {})
    while (Date.now() - t0 < 200000 && (s = await st()) && !(s.idle === 'idle_copies' && s.sc > 0.8)) await sleep(60)
    await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (r) r.mixer.timeScale = 0 })
    const box = await p.evaluate(() => { const cs = [...document.querySelectorAll('[data-spirit-gallery] canvas')] as HTMLCanvasElement[]; const c = cs.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
      if (!c) return null; c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.x, y: Math.max(0, r.y), width: Math.min(r.width, 1280 - r.x), height: Math.min(r.height, 800 - Math.max(0, r.y)) } })
    await sleep(700)
    const front = `${out}/${tag}-${row}-front.jpg`, behind = `${out}/${tag}-${row}-behind.jpg`
    await p.screenshot({ path: front, type: 'jpeg', quality: 88, ...(box ? { clip: box } : {}) })
    await p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (r) r.root.rotation.y += Math.PI })
    await sleep(900)
    await p.screenshot({ path: behind, type: 'jpeg', quality: 88, ...(box ? { clip: box } : {}) })
    const note = `${s?.idle} copy scale ${s?.sc.toFixed(2)} depth-pass ${s?.depth}`
    console.log(row, s?.title, note); cells.push({ row, title: s?.title ?? row, front, behind, note })
  }
} finally { await br.close() }
// the contact sheet: one row per spirit, front | behind, a label strip on top of each row
const W = 560, H = 350, LH = 30, parts: sharp.OverlayOptions[] = []
for (const [i, c] of cells.entries()) {
  const y = i * (H + LH)
  const esc = (t: string) => t.replace(/[<>&]/g, '')
  parts.push({ input: Buffer.from(`<svg width="${2 * W}" height="${LH}"><rect width="100%" height="100%" fill="#111"/><text x="8" y="21" font-family="sans-serif" font-size="17" fill="#eee">${esc(`#${c.row} ${c.title} (${tag}): front | behind. ${c.note}`)}</text></svg>`), top: y, left: 0 })
  parts.push({ input: await sharp(c.front).resize(W, H, { fit: 'cover' }).toBuffer(), top: y + LH, left: 0 })
  parts.push({ input: await sharp(c.behind).resize(W, H, { fit: 'cover' }).toBuffer(), top: y + LH, left: W })
}
await sharp({ create: { width: 2 * W, height: cells.length * (H + LH), channels: 3, background: '#000' } }).composite(parts).jpeg({ quality: 82 }).toFile(`${out}/${tag}-contact.jpg`)
console.log('sheet', `${out}/${tag}-contact.jpg`, cells.length, 'rows')
