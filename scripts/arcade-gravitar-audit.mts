// Arcade Gravitar s1 audit (2026-12-06): play /gravitar on prod at 1280x800 (keyboard) and 390x844 phone (touch
// buttons), owner context (Gravitar is tier back-room = owner-only; a non-owner gets 307 -> /room).
// Shots, layout boxes, fps, page errors, network calls to the leaderboard, keys that do nothing (Esc/P/R/M).
// Usage: OWNER_KEY=... npx tsx scripts/arcade-gravitar-audit.mts <outdir>   (box browser lock)
import './lib/arcade-post-guard.mts' // arcade POSTs refused by default; --allow-post to send
import puppeteer from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'fs'
const out = process.argv[2] ?? '/tmp/gravitar-audit'; mkdirSync(out, { recursive: true })
const url = process.env.BASE ?? 'https://ather.games'
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const fpsProbe = (p: any) => p.evaluate(() => new Promise<{ fps: number; worst: number }>(res => { let n = 0, last = performance.now(), worst = 0; const s = last; const f = () => { const t = performance.now(); worst = Math.max(worst, t - last); last = t; n++; if (t - s < 2000) requestAnimationFrame(f); else res({ fps: Math.round(n / ((t - s) / 1000)), worst: Math.round(worst) }) }; requestAnimationFrame(f) }))
const layout = (p: any) => p.evaluate(() => {
  const r = (el: Element | null) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }
  const thr = [...document.querySelectorAll('button')].find(b => /thrust/i.test(b.textContent ?? ''))
  return { path: location.pathname, vw: innerWidth, vh: innerHeight, scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth, canvas: r(document.querySelector('canvas')), thrustBtn: r(thr ?? null) }
})
const hud = (p: any) => p.evaluate(() => { const t = document.body.innerText; return { cores: t.match(/cores\s*(\d+)/i)?.[1], best: t.match(/best\s*(\d+)/i)?.[1], over: /dashed on the rocks/i.test(t) } })

for (const dev of ['desktop', 'phone'] as const) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (dev === 'desktop') await p.setViewport({ width: 1280, height: 800 })
  else await p.emulate({ viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  const lb: string[] = []; p.on('request', r => { if (/leaderboard|daily|score/i.test(r.url())) lb.push(r.method() + ' ' + r.url()) })
  const shot = (n: string) => p.screenshot({ path: `${out}/${dev}-${n}.png` })
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const t0 = Date.now()
  await p.goto(`${url}/gravitar`, { waitUntil: 'networkidle2', timeout: 120000 }); console.log(`\n== ${dev} load ms ${Date.now() - t0}`)
  await sleep(1200); await shot('a-start')
  const L = await layout(p); console.log('layout', JSON.stringify(L))
  console.log('idle fps', JSON.stringify(await fpsProbe(p)))
  if (L.path !== '/gravitar') { console.log(`${dev}: NOT on /gravitar (at ${L.path}) — gate caught it`); await ctx.close(); continue }
  const start = Date.now()
  if (dev === 'desktop') {
    // a human-ish opening: burn, turn, burn; then let gravity have it
    const hold = async (k: string, ms: number) => { await p.keyboard.down(k); await sleep(ms); await p.keyboard.up(k) }
    await hold('ArrowUp', 500); await hold('ArrowLeft', 300); await hold('ArrowUp', 700); await sleep(1500)
    await shot('b-flying')
    console.log('run fps', JSON.stringify(await fpsProbe(p)))
    // keys a desktop player reaches for
    for (const k of ['Escape', 'p', 'm', 'r']) { const before = await hud(p); await p.keyboard.press(k); await sleep(400); const after = await hud(p); console.log(`key ${k}: ${JSON.stringify(before)} -> ${JSON.stringify(after)} paused?`, await p.evaluate(() => /paus/i.test(document.body.innerText))) }
    await hold('ArrowRight', 400); await hold('ArrowUp', 900)
  } else {
    const L2 = await layout(p); const b = L2.thrustBtn!
    await p.touchscreen.touchStart(b.x + b.w / 2, b.y + b.h / 2); await sleep(700); await p.touchscreen.touchEnd()
    await sleep(1500); await shot('b-flying')
    console.log('run fps', JSON.stringify(await fpsProbe(p)))
  }
  // wait for the crash (idle drift ends in a well inside ~60 s; cap 120 s)
  let H = await hud(p)
  for (let i = 0; i < 120 && !H.over; i++) { await sleep(1000); H = await hud(p); if (i === 20) await shot('c-mid') }
  console.log(`${dev}: run over=${H.over} after ${Math.round((Date.now() - start) / 1000)} s, cores ${H.cores}, best ${H.best}`)
  await shot('d-over')
  console.log('localStorage', JSON.stringify(await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => /gravitar/i.test(k)).map(k => [k, localStorage.getItem(k)])))))
  console.log('leaderboard requests', lb.length, JSON.stringify(lb.slice(0, 5)))
  console.log('page errors', errs.length, JSON.stringify(errs.slice(0, 3)))
  await ctx.close()
}
// non-owner: what does the public get
{ const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 }); await p.goto(`${url}/gravitar`, { waitUntil: 'domcontentloaded', timeout: 120000 }); console.log('\nnon-owner lands on', await p.evaluate(() => location.pathname)); await ctx.close() }
await br.close()
