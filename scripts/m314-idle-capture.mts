// BETA M314 s2: a PROD capture of Voltowrak's idle_bolts playing in the owner gallery (/shimmer/dev?mode=spirits&spirit=127), the game's own
// spirit-model + rig body. Waits for the body's idle to swap to the variant (every 3rd idle loop), screenshots the stage through it, and
// checks the swap really happened (state().idle) + the bolt bone struck out + 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m314-idle-capture.mts [--url https://ather.games] [--out docs/looks/idle-props-2026-11-30/prod] [--row 127]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/idle-props-2026-11-30/prod'), row = flag('--row', '127'), KEY = process.env.OWNER_KEY
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const errs: string[] = [], p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await sleep(1500); errs.length = 0
  await p.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true })
  await p.goto(`${url}/shimmer/dev?mode=spirits&spirit=${row}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForSelector('[data-spirit-gallery]', { timeout: 120000 })
  const st = () => p.evaluate(() => { const r = (window as any).__spiritModel?.rigs?.get('gallery')?.body; if (!r) return null
    const b = r.bones.find((x: any) => x.name === 'b_bolt0'); const s = b ? b.getWorldScale(new (b.scale.constructor)()) : null
    return { idle: r.state().idle as string, bolt: s ? s.y / (r.root.getWorldScale(new (b.scale.constructor)()).y || 1) : -1, title: document.querySelector('[data-gallery-title]')?.textContent ?? '' } })
  let s = await st(); const t0 = Date.now()
  while (Date.now() - t0 < 60000 && !s) { await sleep(500); s = await st() }
  await p.click('[data-gallery-clip="idle"]').catch(() => {})
  ok(!!s && s.idle === 'idle', `${s?.title}: rig body up, plays the plain idle first (${s?.idle})`)
  while (Date.now() - t0 < 150000 && (s = await st()) && s.idle !== 'idle_bolts') await sleep(250)
  ok(s?.idle === 'idle_bolts', `the idle swapped to idle_bolts after ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  // the stage = the biggest canvas in the gallery, scrolled into view (the first canvas found was a small one: the 1st capture was cut off)
  const box = await p.evaluate(() => { const cs = [...document.querySelectorAll('[data-spirit-gallery] canvas')] as HTMLCanvasElement[]; const c = cs.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
    if (!c) return null; c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.x, y: Math.max(0, r.y), width: Math.min(r.width, 1280 - r.x), height: Math.min(r.height, 800 - Math.max(0, r.y)) } })
  console.log('stage', JSON.stringify(box))
  let maxBolt = 0, n = 0; const t1 = Date.now()
  while (Date.now() - t1 < 8500) { const q = await st(); maxBolt = Math.max(maxBolt, q?.bolt ?? 0)
    await p.screenshot({ path: `${out}/f-${n++}.jpg`, type: 'jpeg', quality: 80, optimizeForSpeed: true, ...(box ? { clip: { x: box.x, y: box.y, width: box.width, height: box.height } } : {}) }) }
  ok(maxBolt > 0.5, `the bolts struck out while it played (bolt bone y scale ${maxBolt.toFixed(2)}, ${n} frames)`)
  for (let k = 0; k < 40 && (s = await st()) && s.idle !== 'idle'; k++) await sleep(250)
  ok(s?.idle === 'idle', 'and back to the plain idle after it')
  ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
} finally { await br.close() }
console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
