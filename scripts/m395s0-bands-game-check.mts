// ── BETA M395 s0 (Alex 12-04): the climate bands in PLAY, behind ?bands=1 (default off). Non-owner, EDESK only (renders the Wilds):
//   tools/edesk-check.sh scripts/m395s0-bands-game-check.mts [--url https://ather.games] [--out docs/looks/m395-s0-2026-12-04]
// A fresh keeper lands at Greg's waymark (?waymark=greg), 1280x800:
//   ON  (?bands=1): bands.json fetched once; the ground is drawn (screenshot); the fold map (gate view) carries the band labels/places
//       layer [data-bands-map] (screenshot); the minimap is up (screenshot crop of the HUD corner)
//   OFF (no flag): bands.json NEVER fetched, no [data-bands-map] on the fold map (screenshots for the side-by-side)
//   ALWAYS: 0 page errors.
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m395-s0-2026-12-04')
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
async function leg(on: boolean) {
  const tag = on ? 'on' : 'off'
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  let fetched = 0; p.on('request', r => { if (/\/open\/wilds\/bands\.json/.test(r.url())) fetched++ })
  try {
    await p.goto(`${url}/shimmer/open/ather?hour=11&waymark=greg${on ? '&bands=1' : ''}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
    // a fresh keeper: the birth gate (BE BORN), the creator (Looks good), the kit (Ready)
    for (let t = 0; t < 90000 && !(await p.evaluate(() => !!document.querySelector('[data-panel="birth"]')).catch(() => false)); t += 500) await sleep(500)
    await p.evaluate(() => { const b = [...document.querySelectorAll<HTMLElement>('button')].find(e => /^BE BORN/i.test((e.innerText ?? '').trim())); b?.click() })
    for (let t = 0; t < 45000 && !(await p.evaluate(() => !!document.querySelector('[data-creator-done]')).catch(() => false)); t += 500) await sleep(500)
    await (await p.$('[data-creator-done]'))?.click(); await passBirthKit(p)
    await sleep(3000)
    // M395 plan: Greg + the Glade are East; the South band starts south of them. Stand on the East/South border looking south
    const at = await wildsAt(p, -260, 790, { yaw: Math.PI, settle: 12000 }).catch(e => { console.log('  wildsAt:', String(e).slice(0, 200)); return null })
    ok(!!at && at.zone === 'wilds', `${tag}: in the Wilds near the East/South border (${at?.x.toFixed(0)}, ${at?.z.toFixed(0)}, tile ${at?.tile})`)
    await p.screenshot({ path: `${out}/game-${tag}-a-ground.png` })
    await p.screenshot({ path: `${out}/game-${tag}-b-minimap.png`, clip: { x: 1280 - 330, y: 0, width: 330, height: 330 } })
    ok(on ? fetched === 1 : fetched === 0, `${tag}: bands.json fetched ${fetched}x (${on ? 'once' : 'never'})`)
    await p.evaluate(() => (window as any).__ather.open('gate'))
    const mapUp = await p.waitForFunction('!!document.querySelector("[data-wilds-map]")', { timeout: 30000, polling: 500 }).then(() => true, () => false)
    ok(mapUp, `${tag}: the fold map's Wilds view is up`)
    await sleep(2500)
    const m = await p.evaluate(() => { const s = document.querySelector('[data-bands-map]'); return { layer: !!s, labels: [...(s?.querySelectorAll('text[data-band]') ?? [])].map(t => t.textContent), places: [...(s?.querySelectorAll('[data-band-place]') ?? [])].map(g => g.getAttribute('data-band-place')) } })
    if (on) {
      ok(m.layer, 'on: the fold map carries the band layer')
      ok(m.labels.includes('East') && m.labels.includes('South') && m.labels.every(l => ['South', 'The Spine', 'Northwest', 'Northeast', 'East'].includes(l ?? '')), `on: band labels in view are plain directions (${m.labels.join(', ')})`)
      ok(m.places.includes('glade') && m.places.includes('brightstead'), `on: the Glade + Brightstead marked (${m.places.join(', ')})`)
    } else ok(!m.layer, 'off: no band layer on the fold map')
    await p.screenshot({ path: `${out}/game-${tag}-c-foldmap.png` })
  } finally { await ctx.close() }
}
try { await leg(true); await leg(false) } finally {
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
}
