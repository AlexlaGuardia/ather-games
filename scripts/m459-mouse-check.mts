// BETA M459 s1 ADVANCED MOUSE on prod: a FRESH keeper (no owner key) at 1280x800 DESKTOP on the Ather (?spine=0).
//   L0 (M459 s4, Alex 12-06: raw is opt-in) a fresh keeper's canvas click asks for a PLAIN pointer lock (no unadjustedMovement)
//   O1 Options > Controls shows mouse / horizontal / vertical / aim (ADS) rows + the Raw mouse input toggle (reads OFF)
//   R1 turning Raw ON stores rawMouse true (+ mig 1); after a RELOAD the click asks WITH { unadjustedMovement: true }
//   L2 a browser that refuses the option (NotSupportedError, faked here) gets a plain request at once (fallback)
//   O2 a typed 1.37 (H) and 0.845 (ADS -> 0.85, 2 decimals) persist in open.settings.v1 and survive a reload
//   O3 Raw off persists and the next lock is a plain request     E1 Esc from a focused sens box closes Options
//   M1 a pre-flip save (rawMouse true, no mig: the old default) loads raw OFF once     Z 0 page errors
// RED before M459 s4 ships: L0 (the fresh click asks raw), M1.
//   tools/edesk-check.sh scripts/m459-mouse-check.mts [--url https://ather.games] [--out /tmp/m459]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m459'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0; const errs: string[] = []
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 10000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
type Call = { raw: boolean | null; n: number }
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { if (!localStorage.getItem('ather:shimmer:birthRune')) localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
  // record every pointer-lock request; sessionStorage 'm459.refuse' = '1' plays a browser that refuses unadjustedMovement
  await p.evaluateOnNewDocument(() => {
    const w = window as unknown as { __plCalls: { raw: boolean | null; n: number }[] }
    w.__plCalls = []
    const orig = Element.prototype.requestPointerLock
    Element.prototype.requestPointerLock = function (this: Element, ...a: unknown[]) {
      const o = a[0] as { unadjustedMovement?: boolean } | undefined
      w.__plCalls.push({ raw: o ? !!o.unadjustedMovement : null, n: a.length })
      if (o?.unadjustedMovement && sessionStorage.getItem('m459.refuse') === '1') return Promise.reject(new DOMException('raw refused (check)', 'NotSupportedError'))
      try { const r = (orig as (...x: unknown[]) => unknown).apply(this, a) as Promise<void> | undefined; return r ?? Promise.resolve() } catch (e) { return Promise.reject(e) }
    } as typeof Element.prototype.requestPointerLock
  })
  const load = async () => { await p.goto(`${url}/shimmer/open/ather?spine=0`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 240000 }); await sleep(5000) }
  const calls = () => p.evaluate(() => (window as unknown as { __plCalls: Call[] }).__plCalls) as Promise<Call[]>
  const clickCanvas = async () => {
    await p.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock() }); await sleep(1600)   // past Chrome's relock cooldown
    const before = (await calls()).length
    await p.mouse.click(640, 420); await sleep(800)
    if ((await calls()).length === before) { await p.click('canvas'); await sleep(800) }
    return (await calls()).slice(before)
  }
  await load()
  let c = await clickCanvas()
  ok(c.length === 1 && c[0].n === 0, `L0 a fresh keeper's click asks for a plain lock (raw opt-in): ${JSON.stringify(c)}`)
  const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('open.settings.v1') ?? '{}')) as Promise<Record<string, unknown>>
  const rawShown = () => p.evaluate(() => { const k = document.querySelector('[data-setting="rawMouse"] > span:last-child') as HTMLElement | null; return k ? k.style.background : null })   // the knob's own style (computed style can sit mid-transition headless); orange = on
  const openControls = async () => {
    await p.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock() }); await sleep(300)
    await p.keyboard.press('KeyO'); await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="options"]')), 8000)
    await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="options"] button')].find(x => /^\s*Controls\s*$/.test(x.textContent ?? '')) as HTMLElement | undefined; b?.click() })
    return poll(() => p.evaluate(() => !!document.querySelector('[data-setting="mouseSensX"]')), 8000)
  }
  ok(await openControls(), 'O1 Options > Controls opens with the mouse rows')
  const rows = await p.evaluate(() => ['mouseSens', 'mouseSensX', 'mouseSensY', 'adsMouseSens', 'rawMouse'].filter(id => document.querySelector(`[data-setting="${id}"]`)))
  ok(rows.length === 5, `O1 all five controls present: ${rows.join(',')}`)
  const off0 = await rawShown(); ok(!!off0 && !/200, 100, 42|c8642a/i.test(off0), `O1 the Raw toggle reads OFF on a fresh keeper: ${off0}`)
  await p.click('[data-setting="rawMouse"]'); await sleep(300)
  let s = await st(); ok(s.rawMouse === true && s.mig === 1, `R1 Raw ON stored: ${s.rawMouse} mig ${s.mig}`)
  const on1 = await rawShown(); ok(!!on1 && /200, 100, 42|c8642a/i.test(on1), `R1 the Raw toggle reads ON: ${on1}`)
  await load()
  c = await clickCanvas()
  ok(c.length >= 1 && c[0].raw === true, `R1 after a reload the chosen ON asks with unadjustedMovement: ${JSON.stringify(c)}`)

  await p.evaluate(() => sessionStorage.setItem('m459.refuse', '1'))
  c = await clickCanvas()
  const fell = await p.evaluate(() => (window as unknown as { __mouseLock?: { fellBack: boolean } }).__mouseLock?.fellBack)
  ok(c.length === 2 && c[0].raw === true && c[1].n === 0 && fell === true, `L2 refused option -> a plain request at once: ${JSON.stringify(c)} fellBack ${fell}`)
  await p.evaluate(() => sessionStorage.removeItem('m459.refuse'))

  await openControls()
  const type = async (id: string, v: string) => {
    const sel = `[data-setting="${id}"] [data-sens-box]`
    await p.click(sel); await p.evaluate(q => { const el = document.querySelector(q) as HTMLInputElement; el.focus(); el.select() }, sel)   // select the whole box, then type over it
    await p.keyboard.type(v)
    console.log(`  typed ${v} -> box reads '${await p.$eval(sel, e => (e as HTMLInputElement).value)}'`)
    await p.keyboard.press('Enter'); await sleep(300)
  }
  await type('mouseSensX', '1.37'); await type('adsMouseSens', '0.845')
  await p.screenshot({ path: `${out}/a-controls.jpg`, type: 'jpeg', quality: 80 })
  s = await st()
  ok(s.mouseSensX === 1.37 && s.adsMouseSens === 0.85 && s.mouseSensY === 1 && s.mouseSens === 1, `O2 stored: H ${s.mouseSensX} ADS ${s.adsMouseSens} V ${s.mouseSensY} mouse ${s.mouseSens}`)
  await load(); await openControls()
  const shown = await p.evaluate(() => ['mouseSensX', 'adsMouseSens'].map(id => (document.querySelector(`[data-setting="${id}"] [data-sens-box]`) as HTMLInputElement | null)?.value))
  ok(shown[0] === '1.37' && shown[1] === '0.85', `O2 after a reload the boxes read ${shown.join(' / ')}`)

  await p.click('[data-setting="rawMouse"]'); await sleep(300)
  s = await st(); ok(s.rawMouse === false, `O3 Raw off stored: ${s.rawMouse}`)
  // E1 (M459 esc-fix): Escape straight from a FOCUSED sens box (mid-draft, no Enter, no click-out first) closes Options
  //    and the draft commits on the way out (the box blurs)
  { const sel = '[data-setting="mouseSensY"] [data-sens-box]'
    await p.click(sel); await p.evaluate(q => { const el = document.querySelector(q) as HTMLInputElement; el.focus(); el.select() }, sel)
    await p.keyboard.type('1.2')
    const focused = await p.evaluate(q => document.activeElement === document.querySelector(q), sel)
    await p.keyboard.press('Escape')
    const closed = await poll(() => p.evaluate(() => !document.querySelector('[data-panel="options"]')), 4000)
    await sleep(400)   // past the 120 ms reopen decision: the Esc must not bounce Options back open
    const still = await p.evaluate(() => !document.querySelector('[data-panel="options"]'))
    s = await st()
    ok(focused && closed && still && s.mouseSensY === 1.2, `E1 Esc from a focused sens box closes Options: focused ${focused} closed ${closed} stays ${still} V ${s.mouseSensY}`) }
  c = await clickCanvas()
  ok(c.length === 1 && c[0].n === 0, `O3 raw off -> a plain request: ${JSON.stringify(c)}`)
  // M1 a save from before the flip: rawMouse true only because it was the old default (no mig stamp) -> raw OFF once
  await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('open.settings.v1') ?? '{}'); o.rawMouse = true; delete o.mig; localStorage.setItem('open.settings.v1', JSON.stringify(o)) })
  await load()
  c = await clickCanvas()
  ok(c.length === 1 && c[0].n === 0, `M1 a pre-flip save (raw true, no mig) loads raw OFF: ${JSON.stringify(c)}`)
  await p.screenshot({ path: `${out}/b-after.jpg`, type: 'jpeg', quality: 80 })
  ok(errs.length === 0, `Z page errors: ${errs.length} ${errs.join(' | ')}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'PASS'); process.exit(fails ? 1 : 0)
