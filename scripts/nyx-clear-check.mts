// ── M323 NYX CLEAR s1, PLAYED (world-M323, 11-30) ─────────────────────────────────────────────────────────────────────────
// The owner preview ?nyxclear=1 (world/nyx-clear.ts) on the real page, 1280x800 desktop, two fresh ANONYMOUS guests (never Alex's
// save; nothing is saved or published):
//   OFF (no flag): Rune Hold, the Citadel and Millbrook draw exactly the full plan's buildings (+ Rune Hold's Station field) and
//       light exactly the full plan's doors: today's numbers (docs/looks/nyx-clear-keeplist/KEEPLIST.md).
//   ON  (?nyxclear=1): Rune Hold 0 buildings, no Station field, 0 doors; Millbrook 0 / 0; the Citadel only the Enchant Temple,
//       its civic hall and the Co.'s stand-in, lit doors = the Enchant Temple + the Co. office; the kept canon doors still open
//       (E at the Enchant Temple, the Co. office and the Barrier runesmith in Veradyn -> their talk); Kael's yard is a site and
//       the opening chain (on The Dig, note read, map flipped) reaches its yard step there; the Veradyn ferry still offers the boat.
//   0 page errors. Shots: off/on x Rune Hold / Citadel / Millbrook -> --out (default docs/looks/m323-2026-11-30).
//   npx tsx scripts/nyx-clear-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { cachedPlan } from '../src/app/shimmer/open/foot-solids'
import { doorsCached, type Door } from '../src/app/shimmer/open/business/doors'
import { shopDoorPoint } from '../src/app/shimmer/open/towns/shop-door'
import { veradynFerry } from '../src/app/shimmer/open/towns/veradyn'
import { setNyxClear } from '../src/app/shimmer/world/nyx-clear'
import { CHAIN_KEY } from '../src/app/shimmer/open/shared/opening-chain'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m323-2026-11-30')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
// the page plans its towns on the region WITH the published Nyx layer (continent/nyx-layer.ts: terrain edits move the ground,
// so Rune Hold plans 40 buildings live, 38 on the bare export): the check applies the same layer, fetched from the same site
const edits = cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json())
const region = () => { const R = makeRegion(JSON.parse(JSON.stringify(meta)), new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)) as Int16Array); applyNyxLayer(R.meta, R.h, edits); return R }
const idx = (id: string) => meta.places.findIndex(p => p.id === id)
const TOWNS = ['rune-hold', 'citadel', 'millbrook']
// what the page must show, from the same pure code: the full plan (off) and the cleared one (on)
setNyxClear(false); const RF = region()
const want = { off: {} as Record<string, { b: number; doors: string[]; station: boolean }>, on: {} as Record<string, { b: number; doors: string[]; station: boolean }> }
// (the manatech door is hidden from every guest: owner + ?ship=gate only, page.tsx › hideDoor)
for (const t of TOWNS) { const pl = cachedPlan(RF, idx(t)); want.off[t] = { b: pl.buildings.length, doors: doorsCached(RF, t).map(d => d.key).filter(k => k !== 'front:manatech').sort(), station: !!pl.station } }
const fullKeys = Object.fromEntries(TOWNS.map(t => [t, new Set(want.off[t].doors)]))
setNyxClear(true); const RC = region()
for (const t of TOWNS) { const pl = cachedPlan(RC, idx(t)); want.on[t] = { b: pl.buildings.length, doors: doorsCached(RC, t).map(d => d.key).sort(), station: !!pl.station } }
const door = (town: string, key: string) => doorsCached(RC, town).find(d => d.key === key)!
const kept = { temple: door('citadel', 'front:enchant-temple'), co: door('citadel', 'front:trade-co'), barrier: door('veradyn', 'smith:barrier') }
setNyxClear(null)
const ferry = veradynFerry(RF)!
const square = (t: string) => { const js = meta.network?.junctions ?? []; const sq = js.find(j => j.kind === 'square' && j.place === t); const p = meta.places[idx(t)]; return { x: sq?.x ?? p.x, z: sq?.z ?? p.z } }

let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }

async function guest(tag: string, q: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // a born keeper past First Steps, the opening chain on The Dig with the note read and the map flipped (m73-chain's state at Rune Hold)
  await p.evaluateOnNewDocument((ck: string) => { try {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'thanked', m70node: null, folded: true }))
    if (!localStorage.getItem(ck)) localStorage.setItem(ck, JSON.stringify({ v: 1, step: 'dig', read: true, died: false, pinged: false, nudged: false, hinted: true, flipped: true, page: false, pageRead: false }))
  } catch { /* */ } }, CHAIN_KEY)
  await p.goto(`${url}/shimmer/open/continent?hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => p.evaluate(() => !!(window as any).__drive?.footTp && !!(window as any).__market && !!(window as any).__towns && !!(window as any).__shipyards?.sites && !!(window as any).__chain), 240000), `${tag}: the continent is up`)
  await sleep(2500); await p.keyboard.press('KeyW'); await sleep(800)
  return p
}
const shown = (p: Page, t: string) => p.evaluate(t => ((window as any).__towns.shown() as { place: string; buildings: number; station: boolean }[]).find(x => x.place === t) ?? null, t)
const litNear = (p: Page) => p.evaluate(() => ((window as any).__market.doors() as { key: string }[]).map(d => d.key)) as Promise<string[]>

async function townLeg(p: Page, leg: 'off' | 'on') {
  for (const t of TOWNS) {
    const s = square(t)
    await p.evaluate((x, z) => (window as any).__drive.tp(x + 6, z + 6, 0, 0), s.x, s.z)
    const drawn = await poll(async () => !!(await shown(p, t)), 60000)
    await sleep(6000)
    const got = await shown(p, t)
    // the page's lit doors near here that belong to this town on the FULL plan (so a cleared door counts if it is still lit)
    const lit = (await litNear(p)).filter(k => fullKeys[t].has(k)).sort()
    const w = want[leg][t]
    ok(drawn && got?.buildings === w.b && got?.station === w.station, `${leg}: ${t} draws ${w.b} buildings, Station field ${w.station} (page: ${JSON.stringify(got)})`)
    ok(JSON.stringify(lit) === JSON.stringify(w.doors), `${leg}: ${t} lights ${w.doors.length} doors (page ${lit.length}: ${lit.join(' ')})`)
    try { await p.screenshot({ path: `${out}/${leg}-${t}.png` }) } catch { /* slow frame */ }
  }
}
async function talkAt(p: Page, d: Door, label: string) {
  const at = shopDoorPoint(d.b), fx = Math.cos(d.b.yaw), fz = Math.sin(d.b.yaw), yaw = Math.atan2(fx, fz)
  // away first: a talk just ended at a door nearby holds that door until the keeper has walked off (market-view › WALK_OFF)
  await p.evaluate((x, z) => (window as any).__drive.tp(x + 300, z + 300, 0, 0), d.at.x, d.at.z); await sleep(3000)
  await p.evaluate((x, z) => (window as any).__drive.tp(x + 30, z + 30, 0, 0), d.at.x, d.at.z); await sleep(6000)
  await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.08), at.x + fx * 0.8, at.z + fz * 0.8, yaw)
  const reach = await poll(async () => await p.evaluate(() => (window as any).__market.reach()) === d.key, 30000)
  await p.keyboard.press('KeyE')
  const talk = await poll(async () => !!(await p.evaluate(() => document.querySelector('[data-talk-bubble]')?.textContent)), 15000)
  ok(reach && talk, `on: ${label} (${d.key}) is lit on its stand-in and E opens its talk (reach ${reach}, talk ${talk})`)
  try { await p.screenshot({ path: `${out}/on-door-${d.key.replace(/[:]/g, '-')}.png` }) } catch { /* slow frame */ }
  // end the talk (its last answer is the goodbye), so the next door is reachable
  await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-talk-option]')].at(-1)?.click()); await sleep(800)
  // Esc only while the talk is still up: with nothing open, Esc opens Options, whose menu disables every door (triage 11-30:
  // the next door's reach was false with Options open; the same door passed on a fresh page)
  if (!(await poll(async () => !(await p.$('[data-talk-bubble]')), 4000))) { await p.keyboard.press('Escape'); await sleep(800) }
  await poll(async () => !(await p.$('[data-talk-bubble]')), 8000)
}

try {
  // ── OFF: today's towns
  const A = await guest('off', '')
  ok(await A.evaluate(() => (window as any).__towns.nyxClear === false), 'off: the switch is off without the flag')
  await townLeg(A, 'off')
  await A.close()

  // ── ON: the owner preview
  const B = await guest('on', '&nyxclear=1')
  ok(await B.evaluate(() => (window as any).__towns.nyxClear === true), 'on: ?nyxclear=1 turns the switch on')
  ok(want.on['rune-hold'].b === 0 && want.on['rune-hold'].doors.length === 0 && want.on.millbrook.b === 0 && want.on.citadel.doors.join(' ') === 'front:enchant-temple front:trade-co', `on: the plan says Rune Hold + Millbrook empty, the Citadel keeps its two canon doors (${JSON.stringify(want.on)})`)
  await townLeg(B, 'on')
  await talkAt(B, kept.co, "the Co.'s office")
  // the ferry: a boat at the waterfront quay (veradyn-ferry-check rides it; here: still offered)
  await B.evaluate((x, z) => (window as any).__drive.tp(x, z, 0, 0), ferry.a[0] + 2, ferry.a[1] + 2)
  ok(await poll(() => B.evaluate(() => document.body.innerText.toLowerCase().includes('rinning boat')), 30000), 'on: the Veradyn ferry still offers its boat')
  // Kael's yard + the opening chain's yard step
  const yard = ((await B.evaluate(() => (window as any).__shipyards.sites())) as any[]).find(s => s.key === 'front:shipyard')
  ok(!!yard && yard.inherited, "on: Kael's yard is a site above Rune Hold (inherited)")
  ok((await B.evaluate(() => (window as any).__chain.state()))?.step === 'dig', 'on: the chain is on The Dig before the yard')
  if (yard) {
    await B.evaluate((x, z) => (window as any).__drive.tp(x + 20, z + 20, 0, 0), yard.x, yard.z); await sleep(4000)
    await B.evaluate((x, z) => (window as any).__drive.footTp(x, z, 0, -0.1), yard.x, yard.z)
    ok(await poll(async () => (await B.evaluate(() => (window as any).__chain.state()))?.step === 'yard', 20000), "on: inside Kael's yard: the opening chain's yard step")
    await sleep(2500); try { await B.screenshot({ path: `${out}/on-kael-yard.png` }) } catch { /* slow frame */ }
  }
  await B.close()
  // the Enchant Temple on a fresh page: after the Co.'s talk (its answers open the contract board) the next Citadel door stays
  // held in the same page (r2-r4 11-30: any talk door after the Co.'s missed reach in the same page; each passed when it was not after the Co.)
  // (triage 11-30: the cause was the check's own Esc after the goodbye opening Options; talkAt now presses Esc only while a talk is up)
  const C = await guest('on2', '&nyxclear=1')
  await talkAt(C, kept.temple, 'the Enchant Temple')
  await talkAt(C, kept.barrier, 'the Barrier runesmith (Veradyn)')
  await C.close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `nyx-clear-check: ${fails} FAIL` : 'nyx-clear-check: PASS')
process.exit(fails ? 1 : 0)
