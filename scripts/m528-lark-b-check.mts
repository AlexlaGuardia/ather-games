// M528 (lark 12-10d §B, SIGNED 12-10 ALL MAIN, athernyx a269611) + region 6 'Caverns' (Magii RULED 01bf79c) on prod, 1280x800 DESKTOP,
// a fresh non-owner keeper in the Wilds (EliteDesk only: never render the Wilds in the box browser).
//   O1 Options > Controls: the controller rows read the MAIN words (stick speed ... boost builds (s)), the old placeholders gone
//   R1 the served regions.json names region 6 'Caverns', no 'Voranyx'   M1 the fold map over region 6 labels it 'Caverns'
//   Z 0 page errors.  RED before: O1, R1, M1 (the old 'inner deadzone' ... / 'the caverns').
//   tools/edesk-check.sh scripts/m528-lark-b-check.mts [--url https://ather.games] [--shots docs/looks/m528-b-2026-12-11]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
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

  // ── O1 Options > Controls: the controller look rows (lark 12-10d §B1 MAIN)
  await p.keyboard.press('KeyO')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="options"]')), 10000), 'O0 Options opens')
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="options"] button')].find(x => /^\s*Controls\s*$/.test(x.textContent ?? '')) as HTMLElement | undefined; b?.click() })
  await sleep(1200)
  const opt = await p.evaluate(() => (document.querySelector('[data-panel="options"]') as HTMLElement | null)?.innerText ?? '')
  for (const w of ['stick speed', 'while aiming', 'centre dead zone', 'edge dead zone', 'stick feel', 'Classic', 'Even', 'Steady', 'turn boost', 'boost starts (s)', 'boost builds (s)'])
    ok(opt.toLowerCase().includes(w.toLowerCase()), `O1 Options > Controls reads "${w}"`)
  ok(!/inner deadzone|outer deadzone|stick curve|turn ramp|ramp delay|ramp time|aim \(ADS\)|\bLinear\b/i.test(opt), 'O1 the old controller placeholders are gone')
  await p.evaluate(() => { const el = document.querySelector('[data-setting="padCurve"]'); el?.scrollIntoView({ block: 'center' }) })
  await sleep(600); await shot(p, 'b1-options-controller-rows')
  await p.keyboard.press('Escape'); await sleep(800)
  if (await p.$('[data-panel="options"]')) { await p.keyboard.press('KeyO'); await sleep(800) }

  // ── R1 the shipped region file names region 6 'Caverns' (Magii ruling, shimmer-geography.md:216-224); no 'Voranyx'
  const rj = await p.evaluate(async () => (await fetch('/open/ather2/regions.json', { cache: 'no-store' })).json()) as { names: Record<string, string>; labels: Record<string, [number, number]> }
  ok(rj.names['6'] === 'Caverns', `R1 regions.json region 6 = "${rj.names['6']}"`)
  ok(!/Voranyx/i.test(JSON.stringify(rj.names)), 'R1 no region is named Voranyx')

  // ── M1 the fold map over region 6: the label reads 'Caverns'
  const [cx, cz] = rj.labels['6']
  const tx = Math.round(cx / 1000), tz = Math.round(cz / 1000)   // a waymark is saved in its tile's own coords (wilds-world TILE_M 1000)
  await A(p, 'travel', { kind: 'waymark', w: { id: 'm528b-caverns', tile: `w${tx}_${tz}`, x: cx - tx * 1000, y: 0, z: cz - tz * 1000 + 150, biome: 2, made: 0 } })
  await poll(async () => { const z = await A(p, 'zone') as { kind?: string } | string; return (typeof z === 'string' ? z : z?.kind) === 'wilds' }, 90000); await sleep(8000)
  await p.keyboard.press('KeyM')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-bands-map]')), 20000), 'M0 the fold map draws the region layer')
  await sleep(2000)
  const labels = await p.evaluate(() => [...document.querySelectorAll('[data-bands-map] text[data-band]')].map(t => `${t.getAttribute('data-band')}:${t.textContent ?? ''}`))
  ok(labels.includes('6:Caverns'), `M1 region labels on the map: ${JSON.stringify(labels)}`)
  ok(labels.every(l => !/Voranyx|the caverns/i.test(l)), "M1 no 'Voranyx' / 'the caverns' label")
  await shot(p, 'b3-foldmap-caverns')
  ok(errs.length === 0, `Z 0 page errors (${errs.slice(0, 3).join(' | ')})`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `m528-b: ${fails} FAILED` : 'm528-b: all pass')
process.exit(fails ? 1 : 0)
