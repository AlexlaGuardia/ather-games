// ── M448 s3 check (Alex 12-06 morning: "ALL working shops back as Nyx stand-ins until his buildings replace them") ──
// Grown from m448s2-standins-check.mts. With Nyx's buildings off, EVERY door the full plan binds is a lit stand-in again
// (world/nyx-clear.ts NYX_STAND_INS): 22 gun shops, 21 courser yards, 4 courser lots, 26 smokehouses, all 47 market lots, the
// Kindled Mug, the Forgelight Inn, the Smithy, the Spirit Corner, Eyuun's Bookstore, the Shipyard door, the Corkhouse, the 7
// runesmiths, Idony, the Co. board. A fresh Star-born keeper walks up to EACH (bound on the world as the page builds it: Alex's
// live layer + the bore fit + the Station cut), sees its door in reach, presses E (picks the answer at a talking door) and its
// panel opens. Skipped: the Station (m448-nyx-check) and Hollis's manatech door (owner + ?ship=gate only; M108).
// One shot per kind (the look + the panel). 0 page errors.
//   npx tsx scripts/m448s3-standins-check.mts [--url https://ather.games] [--out docs/looks/m448-s3-2026-12-06] [--only <regex>]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached, type Door } from '../src/app/shimmer/open/business/doors'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor } from '../src/app/shimmer/open/continent/station-cut'
import { setNyxClear } from '../src/app/shimmer/world/nyx-clear'
import { DOOR_ASK } from '../src/app/shimmer/open/continent/door-talk'
import { CO_ASK } from '../src/app/shimmer/open/business/co-lines'
import { foundationOf, PADS_DEFAULT } from '../src/app/shimmer/world/nyx-foundations'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m448-s3-2026-12-06'), only = new RegExp(flag('--only', '.')); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(500) } return false }

const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(R); cutStationFor(R)
setNyxClear(true)
const lit = new Map(meta.places.flatMap(p => doorsCached(R, p.id).map(d => [d.key, d] as const)))
setNyxClear(null)
const smiths = [...lit.keys()].filter(k => k.startsWith('smith:'))
ok(smiths.length === 7, `every school seat's runesmith door is lit (${smiths.join(' ')})`)
// a stop per lit door: its panel by what the door is (business/shop-panel.tsx, continent/page.tsx)
const kindOf = (d: Door) => d.offer ? `lot:${d.offer.kind}` : d.key.startsWith('smith:') ? 'smith' : d.key.split(':').slice(0, 2).join(':')
const panelOf = (d: Door): { panel: string; answer?: string[] } => {
  if (d.offer) return { panel: '[data-panel="deed-card"]' }
  if (d.key.startsWith('smith:')) return { panel: `[data-seat="${d.key.slice(6)}"]`, answer: [DOOR_ASK.cut] }
  if (d.key === 'front:enchant-temple') return { panel: '[data-panel="idony-panel"]', answer: [DOOR_ASK.inscribe] }
  if (d.key === 'front:trade-co') return { panel: '[data-panel="trade-board"]', answer: [CO_ASK.board, CO_ASK.next] }
  const id = d.key.split(':')[1]
  if (id === 'courseryard') return { panel: '[data-panel="courser-yard"]' }
  if (id === 'courserlot') return { panel: '[data-panel="courser-lot"]' }
  if (id === 'shipyard') return { panel: '[data-panel="shipyard"]' }
  return { panel: `[data-shop="${id}"]` }
}
// M448 s5: the doors on a FOUNDATION (a desk / counter / office, world/nyx-foundations.ts; ON by default) are walked by
// m448s5-pads-check.mts (their step can move out from a hill); this check keeps the outdoor doors
const STOPS = [...lit.values()].filter(d => d.key !== 'front:station' && d.key !== 'front:manatech' && !(PADS_DEFAULT && foundationOf(d, R.heightAt)) && only.test(d.key))
  .map(d => ({ what: `${kindOf(d)} ${d.key}`, key: d.key, kind: kindOf(d), ...panelOf(d) }))
const kinds = new Map<string, number>(); for (const s of STOPS) kinds.set(s.kind, (kinds.get(s.kind) ?? 0) + 1)
console.log(`${STOPS.length} stops: ${[...kinds].map(([k, n]) => `${k} x${n}`).join(', ')}`)
if (only.source === '.') ok(lit.size === 138 && STOPS.length === (PADS_DEFAULT ? 99 : 136), `every door the full plan binds is lit (${lit.size}/138; ${STOPS.length} to walk${PADS_DEFAULT ? ', 38 on foundations: m448s5' : ''})`)
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)

const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  // diagnostics for a panel that never shows: every panel that FLASHES open (a walk-off closing it at once still counts)
  await p.evaluateOnNewDocument(() => { const w = window as any; w.__flash = [] as string[]
    new MutationObserver(() => { for (const el of document.querySelectorAll('[data-panel],[data-seat],[data-shop]')) { const t = el.getAttribute('data-panel') ?? (el.hasAttribute('data-seat') ? `seat:${el.getAttribute('data-seat')}` : `shop:${el.getAttribute('data-shop')}`); if (w.__flash.at(-1) !== t) w.__flash.push(t) } })
      .observe(document, { childList: true, subtree: true }) })
  await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'domcontentloaded', timeout: 240000 })
  await p.evaluate(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.removeItem('open.loadout.v1') })
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('!!window.__drive && !!window.__market', { timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  await sleep(3000); await p.mouse.click(640, 380).catch(() => {}); await sleep(500)
  for (let k = 0; k < 5 && /Press any key to drive/.test(await p.evaluate(() => document.body.innerText)); k++) { await p.keyboard.press('ShiftLeft'); await sleep(1200) }
  ok(!/Press any key to drive/.test(await p.evaluate(() => document.body.innerText)), 'the drive card is gone (shots are clear)')
  const tp = (x: number, z: number, yaw: number, pitch = -0.08) => p.evaluate(`window.__drive.footTp(${x}, ${z}, ${yaw}, ${pitch})`)
  const reach = () => p.evaluate(() => (window as any).__market?.reach?.() ?? null) as Promise<string | null>
  // close the counter (its x) and then the talk (Esc leaves it): a talk left open carried to the next stop and hid its door
  const open = () => p.evaluate(() => !!document.querySelector('button[aria-label="close"], [data-talk-choices], [data-talk-bubble]'))
  const shut = async () => {
    for (let k = 0; k < 8 && await open(); k++) {
      if (await p.$('button[aria-label="close"]')) await p.click('button[aria-label="close"]').catch(() => {}); else await p.keyboard.press('Escape')
      await sleep(900)
    }
    ok(!(await open()), 'the counter and its talk are closed before the next stop')
  }
  let n = 0; const shot = new Set<string>(); const t0 = Date.now()
  for (const s of STOPS) {
    n++; const first = !shot.has(s.kind); shot.add(s.kind)
    const d: Door | undefined = lit.get(s.key)
    if (!d) { ok(false, `${s.what}: no lit door ${s.key}`); continue }
    const ox = d.at.x - d.b.x, oz = d.at.z - d.b.z, ol = Math.hypot(ox, oz) || 1
    // the look: 12 m out, facing the building; then a step out from the door
    if (first) {
      await tp(d.at.x + (ox / ol) * 12, d.at.z + (oz / ol) * 12, yawTo(-ox, -oz), -0.06); await sleep(3500)
      await p.screenshot({ path: `${out}/${String(n).padStart(3, '0')}a-${s.key.replace(/[:]/g, '-')}.jpg`, quality: 80 })
    }
    // s4: the keeper looks AT the door (its middle), as a player would: on a slope the old level look passed over a door
    // seated a metre below the step-out spot (rune-hold:388:16)
    const sx = d.at.x + (ox / ol) * 1.2, sz = d.at.z + (oz / ol) * 1.2, eye = R.heightAt(sx, sz) + 1.6
    await tp(sx, sz, yawTo(-ox, -oz), Math.max(-0.6, Math.min(0.3, Math.atan2(d.at.y + 1.1 - eye, 1.8))))
    const inReach = await poll(async () => (await reach()) === s.key, 30000)
    ok(inReach, `${s.what}: its door is in reach (${await reach()})`)
    let opened = false
    for (let k = 0; k < 12 && !opened; k++) {
      if (await p.$(s.panel)) { opened = true; break }
      const opts = await p.$$eval('[data-talk-option]', bs => bs.map(b => (b.textContent ?? '').trim())).catch(() => [] as string[])
      const want = (s.answer ?? []).map(a => opts.findIndex(o => o.includes(a))).find(i => i >= 0)
      if (opts.length && want !== undefined) await p.click(`[data-talk-option="${want}"]`).catch(() => {})
      else if (!opts.length) await p.keyboard.press('KeyE')
      opened = await poll(async () => !!(await p.$(s.panel)), 3000)
    }
    ok(opened, `${s.what}: E opens its panel (${s.panel})`)
    if (!opened) console.log(`  diag ${s.key}: flashed [${await p.evaluate(() => ((window as any).__flash as string[]).slice(-6).join(' '))}] cam->door ${await p.evaluate(`(() => { const c = window.__drive.camAt(); return Math.hypot(c.x - ${d.at.x}, c.z - ${d.at.z}).toFixed(2) + ' m, dy ' + (c.y - ${d.at.y}).toFixed(2) })()`)} pointer ${await p.evaluate(() => document.pointerLockElement ? 'LOCKED' : 'free')} opts [${await p.$$eval('[data-talk-option]', bs => bs.map(b => (b.textContent ?? '').trim()).join(' | ')).catch(() => '')}]`)
    await p.evaluate(() => { (window as any).__flash = [] })
    if (first) { await sleep(800); await p.screenshot({ path: `${out}/${String(n).padStart(3, '0')}b-${s.key.replace(/[:]/g, '-')}-panel.jpg`, quality: 80 }) }
    if (n % 10 === 0) console.log(`  .. ${n}/${STOPS.length} at ${Math.round((Date.now() - t0) / 1000)} s`)
    await shut()
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `M448 s3: ${fails} FAIL` : 'M448 s3: ALL PASS')
process.exit(fails ? 1 : 0)
