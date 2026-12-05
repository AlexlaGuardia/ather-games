// ── M448 s2 check (Alex 12-05 17:52): with Nyx's buildings off, ONE stand-in of each function that lost its home stays live ──
// A fresh Star-born keeper on the continent (the clear on by default): walk up to each stand-in door (world/nyx-clear.ts
// NYX_STAND_INS, bound on the world AS THE PAGE BUILDS IT: Alex's live published layer + the bore fit + the Station cut), see
// its door in reach, press E (and, at a talking door, pick the answer that opens the counter) and its panel opens:
// the runesmith (Star + Water seats; all 7 seats lit), Idony's imbue, the Co. board, the deed card, the courser lot, the courser
// yard, the smokehouse. Every stand-in's floor meets the ground (node, the live layer). Shots per stand-in. 0 page errors.
//   npx tsx scripts/m448s2-standins-check.mts [--url https://ather.games] [--out docs/looks/m448-s2-2026-12-05]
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

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m448-s2-2026-12-05'); mkdirSync(out, { recursive: true })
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
const lot = [...lit.values()].find(d => d.offer?.kind === 'smithy' && d.key.startsWith('rune-hold:'))
const STOPS: { what: string; key: string; panel: string; answer?: string[] }[] = [
  { what: 'runesmith (Star seat)', key: 'smith:star', panel: '[data-seat="star"]', answer: [DOOR_ASK.cut] },
  { what: 'runesmith (Water seat)', key: 'smith:water', panel: '[data-seat="water"]', answer: [DOOR_ASK.cut] },
  { what: "imbue: Idony's counter", key: 'front:enchant-temple', panel: '[data-panel="idony-panel"]', answer: [DOOR_ASK.inscribe] },
  { what: 'the Co. board', key: 'front:trade-co', panel: '[data-panel="trade-board"]', answer: [CO_ASK.board, CO_ASK.next] },
  { what: 'the deed market', key: lot?.key ?? 'rune-hold:?', panel: '[data-panel="deed-card"]' },
  { what: 'the courser lot', key: 'front:courserlot:rune-hold', panel: '[data-panel="courser-lot"]' },
  { what: 'the courser yard', key: 'front:courseryard:unnamed-village-24', panel: '[data-panel="courser-yard"]' },
  { what: 'the smokehouse', key: 'front:smokehouse:rune-hold', panel: '[data-shop="smokehouse"]' },
]
// not floating, not buried: each stand-in's floor meets the ground at its door on the live layer
for (const s of STOPS) { const d = lit.get(s.key); const g = d ? R.heightAt(d.at.x, d.at.z) : NaN
  ok(!!d && Math.abs(d.b.y1 + 0.25 - g) <= 0.5, `${s.what}: ${s.key} lit; floor ${d ? (d.b.y1 + 0.25).toFixed(2) : '?'} meets the ground at its door (${g.toFixed(2)})`) }
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)

const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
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
  let n = 0
  for (const s of STOPS) {
    n++
    const d: Door | undefined = lit.get(s.key)
    if (!d) { ok(false, `${s.what}: no lit door ${s.key}`); continue }
    const ox = d.at.x - d.b.x, oz = d.at.z - d.b.z, ol = Math.hypot(ox, oz) || 1
    // the look: 12 m out, facing the building; then a step out from the door
    await tp(d.at.x + (ox / ol) * 12, d.at.z + (oz / ol) * 12, yawTo(-ox, -oz), -0.06); await sleep(3500)
    await p.screenshot({ path: `${out}/${String(n).padStart(2, '0')}a-${s.key.replace(/[:]/g, '-')}.jpg`, quality: 80 })
    await tp(d.at.x + (ox / ol) * 1.2, d.at.z + (oz / ol) * 1.2, yawTo(-ox, -oz), -0.05)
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
    await sleep(800); await p.screenshot({ path: `${out}/${String(n).padStart(2, '0')}b-${s.key.replace(/[:]/g, '-')}-panel.jpg`, quality: 80 })
    await shut()
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `M448 s2: ${fails} FAIL` : 'M448 s2: ALL PASS')
process.exit(fails ? 1 : 0)
