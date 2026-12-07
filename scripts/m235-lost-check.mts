// BETA M235 s2: NEGLECT HAS TEETH -> ★ RETIRED BY M445 s2 (579a7882, Alex 12-05 ZONES RULING): "rollCreep replaces the old return
// roll + neglect". The page no longer calls neglect.ts (the threat / Morel warning / lost-for-the-season / the black-light beam at a
// fall): only the creep greys wilds, and nothing makes a zone LOST. M446 s7 (12-07) MOVED the asserts to the new rule instead of
// deleting the check: the old neglect setup no longer threatens or takes a zone. Zone ids come from the GAME (__spreadMap here /
// zoneOf, __ather.wmNodes), never an offline fuse. The M278 beam legs are gone with the fall that drove them (black-light.ts stays
// for a save that already holds a lost zone: not asserted here, see the M446 note).
// npx tsx scripts/m235-lost-check.mts [--url ...] [--out ...]   (1280x800 desktop, M305)
//   A a cleared zone C beside an uncovered zone I (seeded the old neglect way: C clean, I out of the ledger, 10 game days back):
//     NO threat warning, no Morel ping, the fold map pulses nothing
//   B days pass unanswered (2.2 game days, then 5 more): C is NOT lost: no lost record, the map never reads it lost, C stays in the
//     ledger, the ground at C is not carved (no void), no black light; a reload keeps it so
//   0 page errors
import puppeteer, { type Page } from 'puppeteer-core'
import { pickWilds } from './lib/glade-gate.mts'   // M172: E at the Glade's gate opens the fold map; the Wilds is a stop on it
import { mkdirSync, readFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { STARTING_SQUARES } from '../src/app/shimmer/open/ather/plot'
import { LAYOUT } from '../src/app/shimmer/open/ather/garden-snapshot'
import { GREG_WAYMARK } from '../src/app/shimmer/open/ather/waymarks'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m235-lost')
mkdirSync(out, { recursive: true })
const card = async (p: any) => { try { await dismissStartCard(p, 5000) } catch { /* see above */ } }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: any[] }[] }).tiles
const secPos = new Map(tiles.flatMap(t => t.nodes.map(n => [n.id as string, { id: n.id as string, x: n.x + t.tx * 1000, z: n.z + t.ty * 1000 }] as const)))   // raw section spots (same ids as the game's parse)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
type Store = Record<string, string>
async function page(seed?: Store) {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (seed) await p.evaluateOnNewDocument((s: Record<string, string>) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v) }, seed)
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args) as Promise<any>
  const SM = (fn: string, ...a: unknown[]) => p.evaluate((f: string, args: unknown[]) => { const s = (window as any).__spreadMap?.(); return s ? (typeof s[f] === 'function' ? s[f](...args) : s[f]) : null }, fn, a) as Promise<any>
  const store = (suffix: string) => p.evaluate((s: string) => { const k = Object.keys(localStorage).find(x => x.endsWith(s)); return k ? JSON.parse(localStorage.getItem(k) ?? 'null') : null }, suffix) as Promise<any>
  const load = async () => { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.wm, { timeout: 240000 }); await sleep(3000); await card(p) }
  const toWilds = async () => { if ((await A('zone')) !== 'wilds') { await poll(async () => { if ((await A('zone')) === 'wilds') return true; await A('travel', { kind: 'waymark', w: GREG_WAYMARK }); await sleep(4000); return (await A('zone')) === 'wilds' }, 120000) } ; return poll(async () => !!(await SM('seen'))?.length, 60000) }
  return { p, A, SM, store, load, toWilds }
}
const seeded = (): Store => ({
  'ather:shimmer:birthRune': 'star', 'ather.garden.v1': JSON.stringify({ owned: [...STARTING_SQUARES], grey: 50, pages: 10, layout: LAYOUT }),
  'open.tutorial.v1': JSON.stringify({ v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'thanked', m70node: null, m70side: 'none' }),
})
const MAP = 'ather.spreadmap.v1', LEDGER = 'ather.nodes.v2.ather2'   // M446: the v2 Wilds keep their own ledger copy
try {
  const { p, A, SM, store, load, toWilds } = await page(seeded())
  await load(); await toWilds(); await sleep(4000)
  const here: string = await SM('here')
  // the game's zones: ids, centres; neighbours = the zone-grid's 4 sides (zones.ts ids are z{gi},{gj} on the fused lattice)
  const zs = ((await A('wmNodes', '*', 400)) as { id: string; x: number; z: number; infected: boolean }[]).filter(n => /^z-?\d+,-?\d+$/.test(n.id))
  const has = new Set(zs.map(n => n.id))
  const nbs = (id: string) => { const [i, j] = id.slice(1).split(',').map(Number); return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => `z${i + a},${j + b}`).filter(k => has.has(k)) }
  let C = '', I = ''
  for (const c of zs.filter(n => !n.infected).map(n => n.id)) { if (c === here) continue; const i = nbs(c).find(k => k !== here); if (i && nbs(c).includes(here)) { C = c; I = i; break } }
  if (!C) for (const c of zs.filter(n => !n.infected).map(n => n.id)) { if (c === here) continue; const i = nbs(c).find(k => k !== here); if (i) { C = c; I = i; break } }
  const sp = ((await SM('members', C)) as string[]).map(id => secPos.get(id)).filter(Boolean) as { id: string; x: number; z: number }[]
  console.log(`  keeper in ${here}; C ${C} (${sp.length} sections), I ${I}`)
  ok(!!C && !!I && sp.length > 0, 'setup: C (clear) beside I, from the game\'s zones')
  const h0s = await Promise.all(sp.map(q => SM('height', q.x, q.z)))
  // ── A · no warning ──
  ok(await SM('seedNeglect', C, I, 10), 'A. seeded the old neglect way: C cleared, I uncovered, 10 game days back')
  const th = await SM('neglectTick')
  ok(th === null, `A. M445 s2: no threat warning (neglect retired; ${JSON.stringify(th)})`)
  ok(!(await poll(() => p.evaluate(() => /pressing on/i.test(document.body.innerText)), 8000)), 'A. Morel pings no warning')
  await A('open', 'gate'); await sleep(2500)
  ok(await p.evaluate(() => !!document.querySelector('[data-panel]') && !document.querySelector('[data-panel] [data-threat="1"]')), 'A. the fold map pulses nothing')
  await p.screenshot({ path: `${out}/a-no-threat-map.png` }); await p.keyboard.press('Escape'); await sleep(800)
  // ── B · days pass, nothing is lost ──
  await A('skipDays', 2.2); await sleep(1500); await SM('neglectTick'); await A('skipDays', 5); await sleep(1500)
  const ng = await SM('neglect')
  ok(!!ng && Object.keys(ng.lost ?? {}).length === 0 && !ng.threat, `B. not lost: no lost record, no threat (${JSON.stringify(ng)})`)
  ok((await SM('state', C)) !== 'lost' && (await SM('clean')).includes(C), `B. the map does not read ${C} lost (${await SM('state', C)}) and it stays in the ledger`)
  let dmax = 0; for (const q of sp) dmax = Math.max(dmax, (await SM('lostDepth', q.x, q.z)) ?? 0)
  ok(dmax < 1, `B. no void at ${C} (deepest lost depth ${dmax.toFixed(1)} m)`)
  const h1s = await Promise.all(sp.map(q => SM('height', q.x, q.z)))
  ok(h1s.every((h, k) => h0s[k] === null || h === null || Math.abs(h - h0s[k]) < 1), `B. the world's ground at ${C} is not carved (${h0s.map(h => h?.toFixed?.(1)).join(',')} -> ${h1s.map(h => h?.toFixed?.(1)).join(',')})`)
  ok(!(await p.evaluate(() => !!(window as any).__blackLight?.on)), 'B. no black light')
  await A('open', 'gate'); await sleep(2500)
  ok(!(await p.evaluate(() => !!document.querySelector('[data-panel] [data-area-state="lost"]'))), 'B. the fold map draws no void')
  await p.keyboard.press('Escape'); await sleep(800)
  await load(); await sleep(3000)
  const m2 = await store(MAP), l2 = await store(LEDGER)
  ok(!m2?.lost || Object.keys(m2.lost).length === 0, `B. a reload: still nothing lost (${JSON.stringify(m2?.lost ?? null)})`)
  ok(!!l2 && (l2.clean as string[]).includes(C), `B. a reload: ${C} still clear in ${LEDGER}`)
  await p.close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.slice(0, 3).join(' | ')})`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
