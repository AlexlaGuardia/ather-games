// BETA M459 s2 CONTROLLER LOOK on prod: a FRESH keeper (no owner key) at 1280x800 DESKTOP on the Ather (?spine=0), a fake
// DualSense (navigator.getGamepads stubbed, standard mapping, as m186-pad-check). Turn rate = the walker's yaw change over a
// timed hold of the right stick (__ather.state().yaw), so the numbers are the real bridge + walker path.
//   D  defaults: a 0.6 push turns at today's rate (((0.6-0.18)/0.82)^2 x 3.2 rad/s), a full push at 3.2
//   O1 Options > Controls shows the ten controller-look controls (stick, H, V, ADS, inner / outer deadzone, curve, ramp x3)
//   S1 horizontal 1.50 -> the 0.6 push turns 1.5x      S2 curve Linear -> 0.6 turns (0.512 / 0.262)x
//   S3 inner deadzone 0.05 -> a 0.15 push (dead at 0.18) turns      S4 turn ramp 1.00, delay 0, time 0 -> full push 2x
//   P  the values persist in open.settings.v1 and the boxes read them after a reload     Z 0 page errors
// RED before M459 s2 ships: no controls, the sens / curve / deadzone / ramp do nothing.
//   tools/edesk-check.sh scripts/m459-pad-check.mts [--url https://ather.games] [--out /tmp/m459p]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m459p'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0; const errs: string[] = []
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 10000) => { for (let t = 0; t < ms; t += 400) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
const near = (a: number, b: number, tol: number) => Math.abs(a / b - 1) <= tol
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    try { if (!localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ }
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }))
    const pad = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons }
    let seen = false
    const W = window as any
    W.__fake = { set: (i: number, on: boolean) => { buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; if (on) seen = true; pad.timestamp++ }, axes: (a: number[]) => { pad.axes = a; pad.timestamp++ } }
    Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => [seen ? pad : null, null, null, null] })
  })
  const R3 = 11
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__pad, { timeout: 240000 }); await sleep(5000)
  }
  const take = async () => {   // a pad press takes the game (M186 s2)
    await p.evaluate(i => (window as any).__fake.set(i, true), R3); await sleep(150); await p.evaluate(i => (window as any).__fake.set(i, false), R3); await sleep(400)
    return poll(() => p.evaluate(() => (window as any).__pad.kind() === 'playstation'), 8000)
  }
  /** rad/s of yaw the bridge sends while the right stick is held at `x` (__pad.look: radians sent / pad time, so a slow
   *  swiftshader frame rate cannot skew it), plus how far the walker's own yaw moved (it consumes the turn) */
  let walked = 0
  const rate = async (x: number, ms = 3000) => {
    await p.evaluate(x => (window as any).__fake.axes([0, 0, x, 0]), x); await sleep(400)
    const snap = () => p.evaluate(() => ({ y: (window as any).__ather.state().yaw, l: (window as any).__pad.look(), m: (window as any).__pad.menu() }))
    const a = await snap()
    await sleep(ms)
    const b = await snap()
    await p.evaluate(() => (window as any).__fake.axes([0, 0, 0, 0])); await sleep(500)
    walked = Math.abs(b.y - a.y)
    const r = b.l.dt > a.l.dt ? Math.abs(b.l.dx - a.l.dx) / (b.l.dt - a.l.dt) : 0
    console.log(`  stick ${x}: ${r.toFixed(4)} rad/s over ${(b.l.dt - a.l.dt).toFixed(2)} s pad time, walker yaw moved ${walked.toFixed(3)}, menu ${b.m}`)
    return r
  }
  const openControls = async () => {
    await p.keyboard.press('KeyO'); await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="options"]')), 8000)
    await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="options"] button')].find(x => /^\s*Controls\s*$/.test(x.textContent ?? '')) as HTMLElement | undefined; b?.click() })
    return poll(() => p.evaluate(() => !!document.querySelector('[data-setting="padSensX"]')), 8000)
  }
  const closeOptions = async () => { await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.()); await sleep(200); await p.keyboard.press('Escape');   // a focused sens box keeps its keys (s1 stopPropagation): leave it first
    await poll(() => p.evaluate(() => !document.querySelector('[data-panel="options"]')), 5000); await sleep(400); await take() }
  const type = async (id: string, v: string) => {
    const sel = `[data-setting="${id}"] [data-sens-box]`
    await p.evaluate(q => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel)
    await p.click(sel); await p.evaluate(q => { const el = document.querySelector(q) as HTMLInputElement; el.focus(); el.select() }, sel)
    await p.keyboard.type(v); await p.keyboard.press('Enter'); await sleep(300)
  }
  const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('open.settings.v1') ?? '{}')) as Promise<Record<string, unknown>>

  await load()
  ok(await take(), 'the fake DualSense takes the game')
  const half = await rate(0.6), full = await rate(1)
  const want = ((0.6 - 0.18) / 0.82) ** 2 * 3.2
  ok(near(half, want, 0.1), `D 0.6 push at defaults: ${half.toFixed(3)} rad/s (today ${want.toFixed(3)})`)
  ok(near(full, 3.2, 0.1), `D full push at defaults: ${full.toFixed(3)} rad/s (today 3.2)`)
  ok(walked > 1, `D the walker turns with it (yaw moved ${walked.toFixed(2)} rad)`)

  ok(await openControls(), 'O1 Options > Controls opens with the controller rows')
  const ids = ['padSens', 'padSensX', 'padSensY', 'adsPadSens', 'padDeadIn', 'padDeadOut', 'padCurve', 'padRampYaw', 'padRampDelay', 'padRampTime']
  const rows = await p.evaluate(ids => ids.filter(id => document.querySelector(`[data-setting="${id}"]`)), ids)
  ok(rows.length === ids.length, `O1 all ten controller-look controls: ${rows.join(',')}`)
  await p.evaluate(() => document.querySelector('[data-setting="padSens"]')?.scrollIntoView({ block: 'start' })); await sleep(300)
  await p.screenshot({ path: `${out}/a-controller-look.jpg`, type: 'jpeg', quality: 80 })
  await type('padSensX', '1.5'); await closeOptions()
  const s1 = await rate(0.6)
  ok(near(s1 / half, 1.5, 0.1), `S1 horizontal 1.50: ${s1.toFixed(3)} rad/s = ${(s1 / half).toFixed(2)}x`)

  await openControls(); await type('padSensX', '1'); await p.click('[data-setting="padCurve"] [data-curve="linear"]'); await sleep(300); await closeOptions()
  const s2 = await rate(0.6), lin = (0.42 / 0.82) / ((0.42 / 0.82) ** 2)
  ok(near(s2 / half, lin, 0.1), `S2 curve Linear: ${s2.toFixed(3)} rad/s = ${(s2 / half).toFixed(2)}x (want ${lin.toFixed(2)}x)`)

  await openControls(); await p.click('[data-setting="padCurve"] [data-curve="classic"]'); await sleep(300); await closeOptions()
  const dead = await rate(0.15, 1500)
  await openControls(); await type('padDeadIn', '0.05'); await closeOptions()
  const live = await rate(0.15, 1500)
  ok(dead < 0.005 && live > 0.01, `S3 a 0.15 push: ${dead.toFixed(4)} rad/s at inner 0.18, ${live.toFixed(4)} at inner 0.05`)

  await openControls(); await type('padDeadIn', '0.18'); await type('padRampYaw', '1'); await type('padRampDelay', '0'); await type('padRampTime', '0'); await closeOptions()
  const s4 = await rate(1)
  ok(near(s4 / full, 2, 0.1), `S4 turn ramp 1.00 (no delay): full push ${s4.toFixed(3)} rad/s = ${(s4 / full).toFixed(2)}x`)

  const s = await st()
  ok(s.padSensX === 1 && s.padCurve === 'classic' && s.padDeadIn === 0.18 && s.padRampYaw === 1 && s.padRampDelay === 0 && s.padRampTime === 0, `P stored: ${JSON.stringify({ x: s.padSensX, c: s.padCurve, i: s.padDeadIn, r: s.padRampYaw, d: s.padRampDelay, t: s.padRampTime })}`)
  await load(); await openControls()
  const shown = await p.evaluate(() => ['padRampYaw', 'padRampDelay'].map(id => (document.querySelector(`[data-setting="${id}"] [data-sens-box]`) as HTMLInputElement | null)?.value))
  ok(shown[0] === '1.00' && shown[1] === '0.00', `P after a reload the ramp boxes read ${shown.join(' / ')}`)
  await p.screenshot({ path: `${out}/b-after-reload.jpg`, type: 'jpeg', quality: 80 })
  ok(errs.length === 0, `Z page errors: ${errs.length} ${errs.join(' | ')}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'PASS'); process.exit(fails ? 1 : 0)
