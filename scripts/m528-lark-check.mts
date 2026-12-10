// M528 (lark 12-06a, SIGNED 12-10) on prod at 1280x800 DESKTOP, a fresh non-owner keeper, ?spine=1 (the Glade pads live there).
//   O1 Options > Controls: the mouse rows read 'mouse speed / left and right / up and down / while aiming' + the rawMouse sub (§1)
//   H1 the woodwork pad: 'Hazel hands you one Goldwood Log.' · H2 the hearth pad: '<teacher> hands you one Shimmerscale and one Shard
//      Salt.' (§4; the 'many' form never fires on prod today, every starter is one: unit-proven in lines-12-06a.test.ts)
//   M1 the fold map: the region labels (data-bands-map) carry no band label (South / Middle / Northwest / Northeast / East / The Spine) (§3)
//   Z 0 page errors.  RED before M528: O1, H1, H2 (the old placeholders / '1 Goldwood Log').
//   tools/edesk-check.sh scripts/m528-lark-check.mts [--url https://ather.games] [--shots docs/looks/m528-2026-12-10]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { aimAt } from './lib/aim.mts'
import { SLOTS } from '../src/app/shimmer/open/shared/inventory'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', '')
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const A = (p: Page, fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
const shot = (p: Page, n: string) => shots ? p.screenshot({ path: `${shots}/${n}.jpg`, type: 'jpeg', quality: 85 }) : Promise.resolve()
const SENT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'bonn', 'tess'], gifts: ['grimoire', 'spike', 'pruner', 'seeds'], b2: 'none', baitDay: null }
const INV = { v: 1, slots: Array(SLOTS).fill(null), gifts: ['bait1'] }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((t: string, inv: string) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('open.tutorial.v1', t); localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'none', step: 0 })); localStorage.setItem('open.inv.v1', inv) }
  }, JSON.stringify(SENT), JSON.stringify(INV))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)

  // ── O1 Options > Controls
  await p.keyboard.press('KeyO')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="options"]')), 10000), 'O0 Options opens')
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="options"] button')].find(x => /^\s*Controls\s*$/.test(x.textContent ?? '')) as HTMLElement | undefined; b?.click() })
  await sleep(1200)
  const opt = await p.evaluate(() => (document.querySelector('[data-panel="options"]') as HTMLElement | null)?.innerText ?? '')
  for (const w of ['mouse speed', 'left and right', 'up and down', 'while aiming', 'Raw mouse input', 'the view turns as far as your hand moves, fast or slow (when the browser allows it)'])
    ok(opt.toLowerCase().includes(w.toLowerCase()), `O1 Options > Controls reads "${w}"`)
  ok(!/pointer acceleration/.test(opt), 'O1 the old rawMouse sub is gone')
  await p.evaluate(() => { const el = [...document.querySelectorAll('[data-panel="options"] *')].find(e => /^\s*mouse speed\s*$/i.test(e.textContent ?? '')); el?.scrollIntoView({ block: 'center' }) })
  await sleep(600); await shot(p, 's1-options-mouse-rows')
  await p.keyboard.press('Escape'); await sleep(800)
  if (await p.$('[data-panel="options"]')) { await p.keyboard.press('KeyO'); await sleep(800) }

  // ── H1/H2 the teacher's hand-over
  if ((await A(p, 'zone')) !== 'glade') await A(p, 'travel', { kind: 'glade' })
  ok(await poll(async () => (await A(p, 'zone')) === 'glade', 60000), `H0 in the Glade (zone ${await A(p, 'zone')})`)
  ok(await poll(() => p.evaluate(() => !!(window as any).__gladePads), 30000), 'H0 __gladePads up'); await sleep(4000)
  const pads = await p.evaluate(() => (window as any).__gladePads.spots()) as { pad: string; x: number; z: number; yaw: number }[]
  const want: Record<string, RegExp> = { woodwork: /^Hazel hands you one Goldwood Log\.$/, hearth: /^\S+ hands you one Shimmerscale and one Shard Salt\.$/ }
  for (const pad of ['woodwork', 'hearth']) {
    const s = pads.find(x => x.pad === pad); if (!s) { ok(false, `${pad} pad missing`); continue }
    const x = s.x + Math.sin(s.yaw) * 2.2, z = s.z + Math.cos(s.yaw) * 2.2
    await A(p, 'gladeAt', x, z, Math.atan2(-(s.x - x), -(s.z - z))); await sleep(2500); await aimAt(p, s.x, s.z, 0.5)
    await p.keyboard.press('KeyE')
    ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-gpad-gift]')), 15000), `H ${pad}: the gift line shows`)
    const gift = await p.evaluate(() => document.querySelector('[data-gpad-gift]')?.textContent ?? '')
    ok(want[pad].test(gift), `H ${pad}: "${gift}"`)
    await shot(p, `s4-handover-${pad}`)
    await p.keyboard.press('Escape'); await sleep(1200)
  }

  // ── M1 the fold map: the region labels, no band label
  await p.keyboard.press('KeyM')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-bands-map]')), 20000), 'M0 the fold map draws the region layer')
  await sleep(1500)
  const labels = await p.evaluate(() => [...document.querySelectorAll('[data-bands-map] text[data-band]')].map(t => t.textContent ?? ''))
  const bodyText = await p.evaluate(() => document.body.innerText)
  ok(labels.every(l => !/^(South|Middle|Northwest|Northeast|East|The Spine)$/.test(l)), `M1 region labels on the map: ${JSON.stringify(labels)}`)
  ok(!/The Spine/.test(bodyText) && !labels.includes('The Spine'), "M1 'The Spine' nowhere on the player's screen")
  await shot(p, 's3-foldmap-regions')
  ok(errs.length === 0, `Z 0 page errors (${errs.slice(0, 3).join(' | ')})`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `m528: ${fails} FAILED` : 'm528: all pass')
process.exit(fails ? 1 : 0)
