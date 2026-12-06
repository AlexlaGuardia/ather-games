// BETA M459 s3 AIM ASSIST (pad only, vs Hollows) on prod: a FRESH keeper (no owner key) at 1280x800 DESKTOP in the Wilds
// (?spine=0&hour=13&waymark=greg, as wilds-cover-check), a fake DualSense (navigator.getGamepads stubbed, as m459-pad-check).
// One Hollow is PINNED by the page relative to the camera every 100 ms (__fight.hold, automation-only hook), every other
// Hollow cleared. Rates are the bridge's own (__pad.look radians / pad time; __pad.assist pull radians), i.e. GAME time, so a
// slow swiftshader frame rate cannot skew them.
//   B  no Hollow: the 0.5 push turns at today's rate        S  a Hollow on the reticle at 10 m: the same push turns ~0.7x (0.5)
//   P  a Hollow 4 deg right at 12 m, left stick held (moving), right stick at rest: the view is pulled right (>0), the walker turns
//   N  the same, NOT moving: no pull at all
//   W  view pitched down, the Hollow on the reticle line but BURIED (centre 1.6 m under the ground): no slowdown, nothing found;
//      the same line in the open air (control): found + slowed
//   O  Options > Controls: 'aimAssist' toggle + 'aimAssistStrength' row; off -> S turns 1.0x; strength 1 -> 0.40x; stored
//   M  MOUSE (assist on, strength 1): a click hands back + locks; the same mouse sweep turns 1.000x over a Hollow, assist never runs
//   Z  0 page errors
// RED before M459 s3 ships: no __pad.assist, no slowdown, no pull, no controls.
// ── M459 s5: the S / O bands are DERIVED, not fitted ──
//   the stick is held constant and the turn ramp is off, so each 16 ms sample's turn is rate x dt and the bridge's look rate
//   over a leg is the dt-weighted mean of the slowdown it applied. With the Hollow ON the reticle at every sample (miss 0),
//   that mean is exactly slowFactor(0, s) = 1 - AIM.slowMax x s = 1 - 0.6 s: 0.70 at the default 0.5, 0.40 at 1.
//   BELOW it is impossible (slowFactor never goes under 1 - 0.6 s): the low side is held to float noise (-0.005).
//   ABOVE it only by samples that saw the Hollow off the body's edge (slow in (1 - 0.6 s, 1]); the pin keeps it centred, so
//   the high side allows a stray sample or two: +0.02 (= 0.02 / 0.6 = 3% of samples fully off the body at strength 1).
//   Why the pin follows __pad.lead and runs every 16 ms: the pad samples every 16 ms but the camera moves only on a game frame
//   (~3 fps on the EliteDesk). Since s5 the GAME judges the assist from the camera + the turn sent but not yet drawn (the lead),
//   so it is the same at any frame rate (aim-assist.test 'FRAME-RATE INDEPENDENT'); the pin must sit on that same view, at the
//   pad's own rate. The 1206-143130 RED (0.497x) was the pin on the stale camera every 100 ms while the view had moved on.
//   N and every leg after a turn wait for the view to SETTLE in game frames (no turn pending, yaw unchanged 3 frames), not
//   wall-clock: the 1206-141115 N RED (yaw 0.0082 standing still) was P's last turn drawn after N's first snapshot.
//   tools/edesk-check.sh scripts/m459-assist-check.mts [--url https://ather.games] [--out /tmp/m459a]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { installGameClock, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m459a'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0; const errs: string[] = []
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 10000) => { for (let t = 0; t < ms; t += 400) { if (await f().catch(() => false)) return true; await sleep(400) } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const clk = await installGameClock(p)   // M487: a leg is held for GAME time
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
    // the pin: ONE Hollow kept `deg` right of the reticle, `dist` m out, its body centre on the reticle's height there.
    // mode 'air' = on the ray; 'buried' = further down the ray, where it runs 1.6 m under the ground. Others cleared.
    W.__pinStart = (deg: number, dist: number, mode: 'air' | 'buried') => {
      clearInterval(W.__pinT)
      const A = W.__ather, F = W.__fight
      const C = A.combat(); C.hollows.length = 0
      const id = A.spawn(0, -dist, 'shambler'); W.__pinId = id
      const place = () => {
        const C = A.combat(); C.hollows = C.hollows.filter((h: any) => h.id === id)
        const h = C.hollows[0]; if (!h) return
        // the view the assist judges (s5): the camera turned by the lead (the turn sent, not yet drawn)
        const a = A.camAim(), L = W.__pad?.lead?.() ?? { yaw: 0, pitch: 0 }
        const h0 = Math.hypot(a.x, a.z) || 1, fx = a.x / h0, fz = a.z / h0, r = deg * Math.PI / 180 + L.yaw
        const el = Math.asin(Math.max(-1, Math.min(1, a.y))) + L.pitch, ay = Math.sin(el), hz = Math.cos(el)
        const dx = fx * Math.cos(r) - fz * Math.sin(r), dz = fz * Math.cos(r) + fx * Math.sin(r)   // rotated right by deg + lead
        let t = dist
        if (mode === 'buried') { for (t = 1; t < 28; t += 0.25) { const x = a.cx + dx * hz * t, z = a.cz + dz * hz * t, y = a.cy + ay * t; if (y < A.ground(x, z) - 1.6) break } }
        const x = a.cx + dx * hz * t, z = a.cz + dz * hz * t, cy = a.cy + ay * t
        F.hold(id, false); h.x = x; h.z = z; h.y = cy - 0.85; h.hp = Math.max(h.hp, 1); F.hold(id, true)
        W.__pinAt = { t, cy, ground: A.ground(x, z) }
      }
      place(); W.__pinT = setInterval(place, 16)   // the pad's own rate (s5)
      return id
    }
    W.__pinStop = () => { clearInterval(W.__pinT); const C = W.__ather.combat(); C.hollows.length = 0 }
  })
  const R3 = 11
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__pad?.assist && !!(window as any).__fight?.hold, { timeout: 240000 }); await sleep(5000)
  }
  const take = async () => {   // a press takes the game (M186 s2); a load can swallow the first one, so up to 4 tries
    for (let i = 0; i < 4; i++) {
      await p.evaluate(i => (window as any).__fake.set(i, true), R3); await sleep(150); await p.evaluate(i => (window as any).__fake.set(i, false), R3); await sleep(400)
      if (await poll(() => p.evaluate(() => (window as any).__pad.kind() === 'playstation'), 4000)) return true
    }
    return false
  }
  /** s5: wait in GAME frames until the view is still: no turn pending (the lead drawn) and the yaw the same 3 frames running */
  const settle = async (label: string) => {
    const r = await p.evaluate(() => new Promise<{ n: number; ok: boolean }>(res => {
      const W = window as any; let last = NaN, still = 0, n = 0; const t0 = performance.now()
      const step = () => { n++; const L = W.__pad.lead(), y = W.__ather.state().yaw
        still = (Math.abs(L.yaw) < 1e-12 && Math.abs(L.pitch) < 1e-12 && y === last) ? still + 1 : 0; last = y
        if (still >= 3) res({ n, ok: true }); else if (performance.now() - t0 > 30000) res({ n, ok: false }); else requestAnimationFrame(step) }
      requestAnimationFrame(step) }))
    if (!r.ok) console.log(`  settle ${label}: NOT still after ${r.n} frames / 30 s`)
    return r.ok
  }
  /** hold the sticks `axes` for `ms`; the bridge's look rate (rad/s), the pull's yaw rate, frames found / total, last slow */
  const hold = async (axes: number[], ms = 2000, label = '') => {
    await p.evaluate(a => (window as any).__fake.axes(a), axes); await sleep(400)
    if (axes.every(v => v === 0)) await settle(label)   // a leg standing still starts from a still view (game frames)
    const snap = () => p.evaluate(() => ({ y: (window as any).__ather.state().yaw, l: (window as any).__pad.look(), a: (window as any).__pad.assist() }))
    // M487: hold for ms of GAME time (and >= ms real): at the EliteDesk's 1-3 fps a wall-clock 1.5 s was 1-4 frames (the N leg's red)
    const a = await snap(); await waitGameSeconds(clk, ms / 1000, { pollMs: 50 }); const b = await snap()
    await p.evaluate(() => (window as any).__fake.axes([0, 0, 0, 0])); await sleep(400); await settle(`${label} end`)   // the next leg starts still
    const dt = b.l.dt - a.l.dt
    const r = { look: dt > 0 ? (b.l.dx - a.l.dx) / dt : 0, pull: dt > 0 ? (b.a.pullX - a.a.pullX) / dt : 0, found: b.a.found - a.a.found, frames: b.a.frames - a.a.frames, slow: b.a.slow, yaw: b.y - a.y, dt, dist: b.a.dist }
    const dg = await p.evaluate(() => { const W = window as any, C = W.__ather.combat(), h = C.hollows[0], a = W.__ather.camAim()
      return { n: C.hollows.length, id: W.__pinId, hid: h?.id, hp: Math.ceil(C.keeper.hp), cut: h ? W.__fight.solidCut(a.cx, a.cy, a.cz, h.x, h.y + 0.85, h.z) : null, kind: W.__pad.kind(), menu: W.__pad.menu(), dirY: +a.y.toFixed(3) } })
    console.log(`  diag ${JSON.stringify(dg)}`)
    console.log(`  ${label} axes ${axes.join(',')}: look ${r.look.toFixed(4)} rad/s, pull ${r.pull.toFixed(4)} rad/s, found ${r.found}/${r.frames}, slow ${r.slow.toFixed(3)}, walker yaw ${r.yaw.toFixed(3)} over ${dt.toFixed(2)} s pad time (dist ${r.dist.toFixed(1)})`)
    return r
  }
  const openControls = async () => {
    await p.keyboard.press('KeyO'); await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="options"]')), 8000)
    await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="options"] button')].find(x => /^\s*Controls\s*$/.test(x.textContent ?? '')) as HTMLElement | undefined; b?.click() })
    return poll(() => p.evaluate(() => !!document.querySelector('[data-setting="aimAssist"]')), 8000)
  }
  const closeOptions = async () => { await p.keyboard.press('Escape');   // Esc from a focused sens box closes Options (061a7104)
    await poll(() => p.evaluate(() => !document.querySelector('[data-panel="options"]')), 5000); await sleep(400); await take() }
  const type = async (id: string, v: string) => {
    const sel = `[data-setting="${id}"] [data-sens-box]`
    await p.evaluate(q => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel)
    await p.click(sel); await p.evaluate(q => { const el = document.querySelector(q) as HTMLInputElement; el.focus(); el.select() }, sel)
    await p.keyboard.type(v); await p.keyboard.press('Enter'); await sleep(300)
  }
  const ratio = (a: number, b: number) => (b ? a / b : NaN)

  await load()
  ok(await take(), 'the fake DualSense takes the game in the Wilds')
  await p.evaluate(() => (window as any).__pinStop())
  const base = await hold([0, 0, 0.5, 0], 2000, 'B no Hollow')
  ok(base.look > 0.01 && base.found === 0, `B no Hollow: ${base.look.toFixed(4)} rad/s, nothing found`)

  await p.evaluate(() => (window as any).__pinStart(0, 10, 'air')); await sleep(600)
  const S = await hold([0, 0, 0.5, 0], 2000, 'S on reticle')
  const band = (r: number, s: number) => r >= 1 - 0.6 * s - 0.005 && r <= 1 - 0.6 * s + 0.02   // derived above (s5)
  ok(S.found >= S.frames * 0.97 && band(ratio(S.look, base.look), 0.5), `S a Hollow on the reticle (10 m): turns ${ratio(S.look, base.look).toFixed(3)}x (want 0.700, band 0.695..0.720), found ${S.found}/${S.frames}`)
  await p.screenshot({ path: `${out}/a-on-reticle.jpg`, type: 'jpeg', quality: 80 })

  await p.evaluate(() => (window as any).__pinStart(4, 12, 'air')); await sleep(600)
  const P = await hold([0, -1, 0, 0], 1500, 'P moving')
  ok(P.pull > 0.1 && P.pull < 0.6 && P.found > 0, `P moving, a Hollow 4 deg right: pulled right at ${P.pull.toFixed(3)} rad/s (want ~0.3), found ${P.found}/${P.frames}`)
  ok(P.yaw < -0.05, `P the walker's view turned toward it (yaw ${P.yaw.toFixed(3)}; the page subtracts, so right = down)`)
  const N = await hold([0, 0, 0, 0], 1500, 'N still')
  ok(N.pull === 0 && Math.abs(N.yaw) < 1e-6 && N.found > 0, `N not moving: no pull (${N.pull}), view still (yaw ${N.yaw.toFixed(4)}), the Hollow still found ${N.found}/${N.frames}`)

  // W: pitch down (~0.35 rad), then the buried Hollow on the reticle line
  await p.evaluate(() => (window as any).__pinStop())
  await hold([0, 0, 0, 0.6], 100, 'pitch down')
  await p.evaluate(() => (window as any).__pinStart(0, 10, 'buried')); await sleep(600)
  const at = await p.evaluate(() => (window as any).__pinAt)
  const Wb = await hold([0, 0, 0.5, 0], 1500, 'W buried')
  ok(at.cy < at.ground - 1.4 && Wb.found === 0 && Math.abs(ratio(Wb.look, base.look) - 1) < 0.06, `W buried (centre ${(at.ground - at.cy).toFixed(2)} m under the ground at ${at.t.toFixed(1)} m): nothing found (${Wb.found}), turns ${ratio(Wb.look, base.look).toFixed(3)}x`)
  await p.evaluate(() => (window as any).__pinStart(0, 2, 'air')); await sleep(600)
  const Wa = await hold([0, 0, 0.5, 0], 1500, 'W control')
  ok(Wa.found > 0 && ratio(Wa.look, base.look) < 0.85, `W control, the same pitch in the open air (2 m): found ${Wa.found}/${Wa.frames}, turns ${ratio(Wa.look, base.look).toFixed(3)}x`)
  // level the view again (the off / strength legs aim along it at 10 m: a view still tipped down puts that Hollow under the ground)
  for (let i = 0; i < 12; i++) { const y = await p.evaluate(() => (window as any).__ather.camAim().y); if (y > -0.09) break; await hold([0, 0, 0, y < -0.2 ? -0.6 : -0.35], 100, 'pitch up') }
  const lv = await p.evaluate(() => (window as any).__ather.camAim().y)
  ok(lv > -0.09 && lv < 0.09, `the view is level again (dir.y ${lv.toFixed(3)}) for the Options legs`)

  // O: the controls
  await p.evaluate(() => (window as any).__pinStop())
  ok(await openControls(), 'O Options > Controls has the aim assist toggle')
  const rows = await p.evaluate(() => ['aimAssist', 'aimAssistStrength'].filter(id => document.querySelector(`[data-setting="${id}"]`)))
  ok(rows.length === 2, `O both controls: ${rows.join(',')}`)
  await p.evaluate(() => document.querySelector('[data-setting="aimAssist"]')?.scrollIntoView({ block: 'center' })); await sleep(300)
  await p.screenshot({ path: `${out}/b-controls.jpg`, type: 'jpeg', quality: 80 })
  await p.click('[data-setting="aimAssist"]'); await sleep(300); await closeOptions()
  await p.evaluate(() => (window as any).__pinStart(0, 10, 'air')); await sleep(600)
  const off = await hold([0, 0, 0.5, 0], 1500, 'O off')
  ok(off.found === 0 && Math.abs(ratio(off.look, base.look) - 1) < 0.06, `O assist off: turns ${ratio(off.look, base.look).toFixed(3)}x over the Hollow, nothing found`)
  await p.evaluate(() => (window as any).__pinStop())
  await openControls(); await p.click('[data-setting="aimAssist"]'); await sleep(300); await type('aimAssistStrength', '1'); await closeOptions()
  await p.evaluate(() => (window as any).__pinStart(0, 10, 'air')); await sleep(600)
  const one = await hold([0, 0, 0.5, 0], 1500, 'O strength 1')
  ok(one.found >= one.frames * 0.97 && band(ratio(one.look, base.look), 1), `O strength 1.00: turns ${ratio(one.look, base.look).toFixed(3)}x (want 0.400, band 0.395..0.420), found ${one.found}/${one.frames}`)
  const s = await p.evaluate(() => JSON.parse(localStorage.getItem('open.settings.v1') ?? '{}'))
  ok(s.aimAssist === true && s.aimAssistStrength === 1, `O stored: aimAssist ${s.aimAssist}, strength ${s.aimAssistStrength}`)

  // M: the MOUSE gets no assist (assist ON at strength 1): a real click hands the game back to the mouse and takes the pointer
  // lock; the same mouse sweep turns the view the same with the Hollow on the reticle as with none, and the assist never runs.
  await p.evaluate(() => (window as any).__pinStop())
  await p.mouse.move(640, 420); await p.mouse.click(640, 420); await sleep(800)
  if (!(await p.evaluate(() => !!document.pointerLockElement))) { await p.click('canvas'); await sleep(800) }
  const lockedM = await p.evaluate(() => !!document.pointerLockElement)
  const sweep = async (label: string) => {
    const a0 = await p.evaluate(() => ({ y: (window as any).__ather.state().yaw, f: (window as any).__pad.assist().frames, f2: (window as any).__pad.assist().found }))
    for (let i = 1; i <= 10; i++) { await p.mouse.move(640 + i * 12, 420); await sleep(40) }
    await sleep(300)
    const a1 = await p.evaluate(() => ({ y: (window as any).__ather.state().yaw, f: (window as any).__pad.assist().frames, f2: (window as any).__pad.assist().found }))
    await p.mouse.move(640, 420); await sleep(300)   // back to the start (the return turns the view back)
    const r = { yaw: a1.y - a0.y, frames: a1.f - a0.f, found: a1.f2 - a0.f2 }
    console.log(`  ${label}: mouse yaw ${r.yaw.toFixed(4)}, assist frames ${r.frames}, found ${r.found}, pad ${await p.evaluate(() => (window as any).__pad.kind())}`)
    return r
  }
  const m0 = await sweep('M no Hollow')
  await p.evaluate(() => (window as any).__pinStart(0, 10, 'air')); await sleep(600)
  const m1 = await sweep('M on reticle')
  await p.evaluate(() => (window as any).__pinStop())
  ok(lockedM && Math.abs(m0.yaw) > 0.01, `M the click takes the pointer lock (${lockedM}) and the mouse turns the view (${m0.yaw.toFixed(4)} rad)`)
  ok(m0.frames === 0 && m1.frames === 0 && m1.found === 0 && Math.abs(ratio(m1.yaw, m0.yaw) - 1) < 0.02, `M mouse over a Hollow: turns ${ratio(m1.yaw, m0.yaw).toFixed(3)}x (want 1.000), assist ran ${m0.frames}+${m1.frames} frames, found ${m1.found}`)
  ok(errs.length === 0, `Z page errors: ${errs.length} ${errs.join(' | ')}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'PASS'); process.exit(fails ? 1 : 0)
