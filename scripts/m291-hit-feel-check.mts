// ── BETA M291: HIT FEEL on prod (shared/hit-feel.ts + hit-feel-fx.tsx, wired in ather/combat-layer.tsx) ────────────────────────
// A keeper's round lands on a still shambler in the Wilds (Greg's waymark), then a shambler is left to hit the keeper. Every
// rAF frame the page logs the hit layer's own readings (window.__hitFeel), and the check proves:
//   GIVE · hit-stop: the target's pose clock pauses 30-60 ms (paused = (clock - pose) after minus before: fps-independent)
//        · shake: the camera's view offset is nonzero after the hit and back to EXACTLY 0 within ~200 ms (+ one frame)
//        · flash: the body's flash level > 0 just after the hit, and the walker's drawn material is lit
//        · a damage number shows, the pool puffs (live particles > 0) and the scene gains no draw object beyond the pool's one
//        · the hit sound was asked for (window.__sfx.asked()['hollow-hit'] grows)
//   TAKE · the keeper is hit: a number shows, the shake is LIGHTER (peak below the give peak) and there is NO hit-stop on the
//          keeper (the knob table has none; the layer never touches the keeper's clock)
//   · 0 page errors. Frames for the gif go to --out/frames (jpg).
// Wilds render on the EliteDesk only:  tools/edesk-check.sh scripts/m291-hit-feel-check.mts --gl d3d12 [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader')
// M292 s2: --cast <keeper move id> --stop <ms>: announce that cast (the CustomEvent use-casts.ts sends) right before the round, so the
// hit lands inside the move's window and must use ITS saved hit feel (move-fx.json entry.hit) instead of the global table
const CAST = flag('--cast', ''), STOP = Number(flag('--stop', '45'))
const out = flag('--out', 'docs/looks/m291-2026-11-29'); mkdirSync(out + '/frames', { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(200) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }
const LO = { v: 1, kael: true, guns: ['repeater'], primary: null, secondary: 'repeater', vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }], tactical: 'starter-bracelet', signature: 'starter-glove' }

const p: Page = await (await br.createBrowserContext()).newPage()
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((s: any) => {
  // ★ Alex's live save: no write leaves this page (GET passes, every POST/PUT answers {} here)
  const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
  if (sessionStorage.getItem('m291')) return; sessionStorage.setItem('m291', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star')
  localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut)); localStorage.setItem('open.loadout.v1', JSON.stringify(s.lo)) }, { tut: TUT, lo: LO })
if (KEY) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await p.goto(`${url}/shimmer/open/ather?hour=14&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
if (!(await poll(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat), 240000))) { console.log('  (reload: no Wilds yet)'); await p.reload({ waitUntil: 'load', timeout: 240000 }) }
await poll(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__hitFeel), 240000)
await sleep(3000); await dismissStartCard(p); await sleep(1000)
ok(await p.evaluate(() => !!(window as any).__hitFeel?.on()), 'hit layer is up in the Wilds (window.__hitFeel, on)')
const knobs = await p.evaluate(() => (window as any).__hitFeel.knobs()), reduce = await p.evaluate(() => (window as any).__hitFeel.reduce())
console.log('  knobs', JSON.stringify(knobs), 'reduce-motion', reduce)

// draw the Repeater
const stance = () => p.evaluate(() => (window as any).__ather.stance().kind)
const tapR = async () => { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR'); await sleep(1500) }
await tapR(); if (!(await poll(async () => (await stance()) === 'weapon', 8000))) await tapR()
ok((await stance()) === 'weapon', 'Repeater drawn')
const fireAt = await p.evaluate(() => { const r = document.querySelector('[data-touch="fire"]')!.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
const cdp = await p.createCDPSession()
const pull = async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [fireAt] }); await sleep(120); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }

// one still, tough shambler (a hit never kills it); the keeper cannot die; a per-frame log of the hit layer
await p.evaluate(() => { const W = window as any; W.__keep = null; W.__hold = true; W.__log = []
  const f = () => { const A = W.__ather, c = A.combat(), H = W.__hitFeel
    c.keeper.hp = c.keeper.maxHp; c.keeper.reloading = 0; if (c.keeper.ammo < 1) c.keeper.ammo = 1
    if (W.__hold) for (let i = c.hollows.length - 1; i >= 0; i--) { const h = c.hollows[i]; if (h.id !== W.__keep) c.hollows.splice(i, 1); else { h.state = 'recover'; h.t = 9; h.x = W.__at.x; h.z = W.__at.z; h.hp = h.maxHp = 5000 } }
    if (H && W.__keep !== null) { const w = A.walker?.(W.__keep), s = H.stats()
      W.__log.push({ wall: performance.now(), now: H.now(), pose: H.pose(W.__keep), view: H.view(), flash: H.flash(W.__keep), stopped: H.stopped(W.__keep), nums: H.numbers().length, pool: H.pool(), draw: H.drawables(), gives: s.gives, takes: s.takes, em: w ? w.emissive : null })
      if (W.__log.length > 3000) W.__log.splice(0, 1000) }
    requestAnimationFrame(f) }; W.__at = { x: 0, z: 0 }; requestAnimationFrame(f) })

const sfx0 = await p.evaluate(() => (window as any).__sfx?.asked()?.['hollow-hit'] ?? 0)
let give: any = null
let givePeak: number | undefined
for (let i = 0; i < 5 && !give; i++) {
  const id = await p.evaluate(() => { const W = window as any, A = W.__ather; A.spawn(0, -3.5); const h = A.combat().hollows.at(-1); W.__keep = h.id; W.__at = { x: h.x, z: h.z }; return h.id })
  await sleep(700)
  const b = await p.evaluate(id => { const A = (window as any).__ather, h = A.combat().hollows.find((x: any) => x.id === id), a = A.camAim(); return h ? { x: h.x, y: h.y, z: h.z, cx: a.cx, cy: a.cy, cz: a.cz } : null }, id)
  if (!b) continue
  const dx = b.x - b.cx, dz = b.z - b.cz, dist = Math.hypot(dx, dz)
  await p.evaluate((y, q) => (window as any).__ather.look(y, q), Math.atan2(-dx, -dz), Math.atan2(b.y + 0.85 - b.cy, dist)); await sleep(900)
  await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.ammo = c.gun.clip; c.keeper.bloom = 0; c.keeper.sinceShot = 99; (window as any).__log.length = 0 })
  const g0 = await p.evaluate(() => (window as any).__hitFeel.stats().gives)
  if (CAST) await p.evaluate((id: string) => window.dispatchEvent(new CustomEvent('ather-cast', { detail: { moveId: id } })), CAST)
  await pull()
  await sleep(1200)   // no screenshot while it plays out: a shot stalls the page ~0.5 s and the 160 ms shake falls between frames
  const r = await p.evaluate((g0) => { const W = window as any; return { log: W.__log.slice(), gives: W.__hitFeel.stats().gives - g0, last: W.__hitFeel.stats().lastGive } }, g0)
  if (r.gives > 0) give = r
}
ok(!!give, `a round landed (${give ? give.gives : 0} hit-feel gives)`)
if (give) {
  const L = give.log as any[], i0 = L.findIndex(e => e.flash > 0)
  const pre = L[Math.max(0, i0 - 1)], hitNow = give.last.at
  const lag = (e: any) => e.now - e.pose   // seconds this target has spent stopped, all told
  const before = L.filter(e => e.now < hitNow - 1e-6).at(-1), after = L.filter(e => e.now > hitNow + 0.2).at(0)
  const paused = before && after ? (lag(after) - lag(before)) * 1000 : NaN
  if (!CAST) ok(paused >= 30 && paused <= 60.5, `hit-stop: the target's animation clock paused ${paused.toFixed(1)} ms (30-60; knob ${give.last.stopMs})`)
  else {
    ok(give.last.move === `keeper:${CAST}` && give.last.stopMs === STOP, `the hit used ${CAST}'s own feel: move ${give.last.move}, stop ${give.last.stopMs} ms (want ${STOP}), shake ${give.last.shakePx} px`)
    ok(paused >= STOP - 15 && paused <= STOP + 0.5, `hit-stop: the target's animation clock paused ${paused.toFixed(1)} ms (${STOP - 15}-${STOP})`)
  }
  ok(L.some(e => e.stopped), `the target was inside its stop on ${L.filter(e => e.stopped).length} frame(s)`)
  const shaken = L.filter(e => e.now >= hitNow && (e.view.x !== 0 || e.view.y !== 0))
  const backAt = L.find(e => e.now >= hitNow + knobs.shakeMs / 1000 - 1e-6)
  const frame = Math.max(...L.slice(1).map((e, k) => e.now - L[k].now))
  const lastShake = shaken.length ? shaken.at(-1).now - hitNow : NaN
  ok(shaken.length > 0, `shake: view offset nonzero after the hit on ${shaken.length} frame(s) (peak ${Math.max(0, ...shaken.map(e => Math.hypot(e.view.x, e.view.y))).toFixed(2)} px)`)
  ok(!!backAt && backAt.view.x === 0 && backAt.view.y === 0 && !(lastShake > 0.2 + frame), `shake back to exactly 0 (last nonzero ${(lastShake * 1000).toFixed(0)} ms after the hit, frame ${(frame * 1000).toFixed(0)} ms)`)
  ok(L.some(e => e.flash > 0), `flash: level up to ${Math.max(...L.map(e => e.flash)).toFixed(2)} just after the hit`)
  ok(L.some(e => e.em && e.em !== 0) && (pre?.em ?? 0) === 0, `the walker drawn lit during the flash (emissive ${L.map(e => e.em).find(v => v) ?? 0}), dark before`)
  ok(L.some(e => e.nums > 0), `a damage number showed (${give.last.dmg} dmg)`)
  const poolUp = L.some(e => e.pool > 0)
  ok(poolUp, `the pool puffed (live particles up to ${Math.max(...L.map(e => e.pool))})`)
  const d0 = before?.draw ?? L[0].draw, dMax = Math.max(...L.filter(e => e.now >= hitNow && e.now < hitNow + 0.3).map(e => e.draw))
  ok(dMax - d0 <= (poolUp && (before?.pool ?? 0) === 0 ? 1 : 0), `+0 draw objects beyond the pool (before ${d0}, max after ${dMax})`)
  const sfx1 = await p.evaluate(() => (window as any).__sfx?.asked()?.['hollow-hit'] ?? 0)
  ok(sfx1 > sfx0, `hit sound asked for (hollow-hit ${sfx0} -> ${sfx1})`)
  // the gif: one more round, frames shot as fast as the page allows (each shot stalls it, so the strip is slow motion)
  await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.ammo = c.gun.clip; c.keeper.bloom = 0; c.keeper.sinceShot = 99 })
  await pull()
  for (let k = 0; k < 10; k++) { const buf = await p.screenshot({ type: 'jpeg', quality: 80 }); writeFileSync(`${out}/frames/give-${String(k).padStart(2, '0')}.jpg`, buf) }
  givePeak = Math.max(0, ...shaken.map(e => Math.hypot(e.view.x, e.view.y)))
}

// TAKE: a shambler free to hit the keeper
await p.evaluate(() => { const W = window as any, A = W.__ather, c = A.combat(); W.__hold = false; c.hollows.length = 0; A.spawn(0, -1.6); W.__keep = c.hollows.at(-1).id; W.__log.length = 0 })
const t0 = await p.evaluate(() => (window as any).__hitFeel.stats().takes)
const took = await poll(() => p.evaluate((t0) => (window as any).__hitFeel.stats().takes > t0, t0), 45000)
await sleep(600)
const T = await p.evaluate(() => { const W = window as any; return { log: W.__log.slice(), last: W.__hitFeel.stats().lastTake } })
ok(took, `the keeper took a hit (${T.last ? T.last.dmg : '-'} dmg)`)
if (took && T.last) {
  const L = T.log as any[], at = T.last.at, win = L.filter(e => e.now >= at && e.now < at + 0.3)
  const peak = Math.max(0, ...win.map(e => Math.hypot(e.view.x, e.view.y)))
  ok(win.some(e => e.nums > 0), 'taken: a damage number showed')
  ok(reduce ? peak === 0 : peak > 0 && (typeof givePeak !== 'number' || peak < givePeak), `taken: the lighter shake (peak ${peak.toFixed(2)} px vs give ${typeof givePeak === 'number' ? givePeak.toFixed(2) : '-'})`)
  ok(!('takeStopMs' in knobs), 'taken: no hit-stop knob on the keeper (input never stalls)')
}
ok(errs.length === 0, `0 page errors (${errs.slice(0, 2).join(' | ')})`)
await br.close()
console.log(`\n${pass} ok, ${fails.length} fail`); if (fails.length) { console.log('FAILS:\n  ' + fails.join('\n  ')); process.exit(1) }
