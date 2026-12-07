// BETA M433: THE CONTROLLER ON THE NYX SIDE (Alex 12-05 spine walk: "controller was totally left out of the Nyx side, I can't
// ADS or shoot, only run around"). The continent's guns take the Ather side's pad map (shared/pad.ts: LT sights = touch.aim,
// RT fire = touch.fire), and the off-spine 'Press any key to drive' card takes a pad press. A fake DualSense (getGamepads
// stubbed, hidden until its first press, as Chrome does it; as pad-resume-check), desktop 1280x800, no owner key, never the Wilds:
//   D. continent, off the spine: the drive start card shows; a pad press (A) clears it (and the pad bridge mounts)
//   C. the spine's act 1 (a newborn on ?spine=1, her spine save written course-open): stand in the start gate (the Repeater in
//      hand), stand 5 m off a standing plate facing it: the pad's LT -> the sights come up (ADS > 0.6); RT -> a round is spent
//      (ammo counted down) and the plate is hit (run.hit)
// Before the fix: D's card stays up and C's LT / RT do nothing (the course read only the mouse). The Ather side's pad legs:
// m186-pad-check (EliteDesk: it visits the Wilds).
//   npx tsx scripts/m433-pad-guns-check.mts [--url https://ather.games] [--out docs/looks/m433-2026-12-05]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { spineAt } from '../src/app/shimmer/open/shared/spine'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m433-2026-12-05'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const BTN = { A: 0, LT: 6, RT: 7 } as const

async function fresh(br: Awaited<ReturnType<typeof puppeteer.launch>>) {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    const W = window as any
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }))
    const gp = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons }
    let seen = false
    W.__fake = { set: (i: number, on: boolean) => { buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; if (on) seen = true; gp.timestamp++ } }
    Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => [seen ? gp : null, null, null, null] })
  })
  // reads and fake-pad writes WITHOUT a user gesture (page.evaluate carries one), as pad-resume-check
  const cdp = await p.createCDPSession()
  const ev = async (fn: any, ...args: any[]): Promise<any> => {
    const r: any = await cdp.send('Runtime.evaluate', { expression: `(${fn.toString()})(...${JSON.stringify(args)})`, returnByValue: true, awaitPromise: true, userGesture: false })
    if (r.exceptionDetails) throw new Error(String(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 200))
    return r.result.value
  }
  const poll = async (fn: () => Promise<boolean>, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(250) } return false }
  const press = async (b: number, ms = 150) => { await ev((i: number) => (window as any).__fake.set(i, true), b); await sleep(ms); await ev((i: number) => (window as any).__fake.set(i, false), b) }
  return { p, errs, ev, poll, press }
}

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ARGS })
try {
  // ── D: the drive start card ──
  {
    const { p, errs, ev, poll, press } = await fresh(br)
    // M457 (635381d3e, 12-06): a fresh keeper with no flag starts on the spine; D is the off-spine drive card, so say ?spine=0
    await p.goto(`${url}/shimmer/open/continent?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
    const card = () => ev(() => /press any key to drive/i.test(document.body.innerText)) as Promise<boolean>
    ok(await poll(card, 180000), 'D. continent off the spine: "Press any key to drive" shows')
    await sleep(2000)
    // swiftshader draws the scene behind the card at ~1 fps, so a timer sample can land after a short press: hold it 800 ms
    // (a person's press at a real frame rate is sampled every 50 ms), and allow a second press
    let gone = false
    for (let n = 0; n < 2 && !gone; n++) { await press(BTN.A, 800); gone = await poll(async () => !(await card()), 6000) }
    ok(gone, 'D. a pad press (A) clears the drive start card')
    ok(await poll(() => ev(() => !!(window as any).__pad), 6000), 'D. the drive started: the pad bridge is mounted')
    await p.screenshot({ path: `${out}/d-after-pad-press.png` }).catch(() => {})
    ok(errs.length === 0, `D. 0 page errors ${errs.slice(0, 2).join(' | ')}`)
    await p.close()
  }
  // ── C: the course, Repeater in hand ──
  {
    const { p, errs, ev, poll, press } = await fresh(br)
    await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
    await dismissStartCard(p).catch(() => false)
    const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
    if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
      await tapText(/^BE BORN/)
      await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
      await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
    }
    ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `C. a newborn on the spine is sent to the continent (${p.url()})`)
    await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
    // her spine save, course open (T1 heard), as m402-s3c writes it
    const k = await p.evaluate((sp: string) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) { localStorage.setItem(k, sp); return k } } return null }, JSON.stringify({ ...spineAt(1), intro: true }))
    ok(!!k, 'C. the spine save written course-open')
    await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__course && !!(window as any).__pad, { timeout: 240000 }).catch(() => {})
    await dismissStartCard(p).catch(() => false)
    await sleep(3000)
    const course = await ev(() => (window as any).__course.course())
    const tp = (x: number, z: number, yaw: number) => ev((a: number, b: number, c: number) => (window as any).__drive.footTp(a, b, c), x, z, yaw)
    const g0 = course.gates[0]
    await tp(g0.x, g0.z, 0)
    ok(await poll(() => ev(() => !!(window as any).__course.run()), 10000), 'C. standing in the start gate starts the run')
    const held0 = await ev(() => (window as any).__course.held?.())
    ok(held0?.id === 'repeater', `C. the Repeater is in hand (${JSON.stringify(held0)})`)
    const plates = await ev(() => (window as any).__course.plates()) as { id: number; x: number; z: number }[]
    const still = course.plates.filter((q: any) => !q.loop).map((q: any) => plates.find(t => t.id === q.id) ?? q)
    const pl = still[0]
    // 5 m off the plate, on the side it faces (its yaw), looking at it
    const src = course.plates.find((q: any) => q.id === pl.id)
    const fx = Math.sin(src.yaw), fz = Math.cos(src.yaw), sx = pl.x + fx * 5, sz = pl.z + fz * 5
    await tp(sx, sz, Math.atan2(fx, fz))
    await sleep(2500)
    // LT: the sights
    const ads0 = await ev(() => (window as any).__course.ads?.() ?? 0)
    await ev((i: number) => (window as any).__fake.set(i, true), BTN.LT)
    const up = await poll(async () => (await ev(() => (window as any).__course.ads?.() ?? 0)) > 0.6, 40000)   // dt is capped at 1/20 s a frame: at swiftshader's ~1 fps the 0.15 s ease takes several s
    const adsUp = await ev(() => (window as any).__course.ads?.() ?? 0)
    ok(up, `C. the pad's LT brings the sights up (ADS ${Number(ads0).toFixed(2)} -> ${Number(adsUp).toFixed(2)})`)
    await p.screenshot({ path: `${out}/c-pad-ads.png` }).catch(() => {})
    // RT: a round, counted, onto the plate
    const a0 = (await ev(() => (window as any).__course.held?.()))?.ammo
    let hit = false
    for (let n = 0; n < 6 && !hit; n++) {
      await press(BTN.RT, 120); await sleep(700)
      hit = ((await ev(() => (window as any).__course.run()))?.hit ?? []).includes(pl.id)
    }
    const a1 = (await ev(() => (window as any).__course.held?.()))?.ammo
    ok(typeof a0 === 'number' && typeof a1 === 'number' && a1 < a0, `C. the pad's RT fires: a round spent (ammo ${a0} -> ${a1})`)
    ok(hit, `C. the round hits the plate (plate ${pl.id}, run.hit ${JSON.stringify((await ev(() => (window as any).__course.run()))?.hit)})`)
    await ev((i: number) => (window as any).__fake.set(i, false), BTN.LT)
    ok(await poll(async () => (await ev(() => (window as any).__course.ads?.() ?? 1)) < 0.1, 8000), 'C. LT let go: out of the sights')
    await p.screenshot({ path: `${out}/c-after-fire.png` }).catch(() => {})
    ok(errs.length === 0, `C. 0 page errors ${errs.slice(0, 2).join(' | ')}`)
  }
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
