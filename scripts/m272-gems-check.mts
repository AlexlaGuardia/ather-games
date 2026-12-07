// ── BETA M272 gems: the four GEM mining nodes drawn as their built models (node-gems.ts), on prod. EDESK only (never the box browser).
// Every hop uses scripts/lib/wilds-tp.mts wildsAt(): the game's own travel streams the target tile in BEFORE the keeper lands and asserts
//   zone=wilds at the point (a bare far __ather.tp fell through an unstreamed tile and goHome put the fresh keeper in the Glade).
// PART A (anonymous, fresh browser contexts, every non-GET to the site aborted so nothing leaves the browser):
//   A1 DISCOVER (context 1, nothing seeded): at candidate spots per kind (the committed parse proposes, the LIVE page decides),
//      read window.__nodeGems.drawn() and pick, per kind, a spot where >= 2 of that kind are drawn: one id to work, one to time.
//      (11-30: the committed parse's Dinloid ids were not the ones the live layer draws, so ids come from the live page only.)
//   A2 SEEDED (context 2): the context's own mined store (localStorage 'open.mined.v1', what prospecting.ts mineCommit writes) is
//      seeded before load with those live ids: per kind one worked (timer far off) + one timed (its timer ends REGROW_S after the
//      seed). Pass 1 at each kind's spot: drawn as the model, worked dep 1 (stubs), timed dep 1 (still cut), the rest full (dep 0).
//      Pass 2 once every timer ended: the timed one of EVERY kind stands full again (dep 0, regrown), the worked one still dep 1.
// PART B (--gauge, owner, read only): the M283 gauge @1280 at the gem-densest spot the live page shows (candidates visited, the most
//   gems drawn wins): median calls / tris + the gem rows of __ather.breakdown() (= what the gem models cost there). `--gauge-only`.
//   [OWNER_KEY=...] npx tsx scripts/m272-gems-check.mts [--url https://ather.games] [--gl d3d12] [--gauge] [--gauge-only] [--shot out.jpg]
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { wildsStateKey } from '../src/app/shimmer/open/ather/wilds-base'
const MINED = wildsStateKey('open.mined.v1', '')   // M446 s10: v2 = open.mined.v1.ather2 (M396 s2b); the v1 key is not read
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), KEY = process.env.OWNER_KEY ?? ''
const gaugeOnly = process.argv.includes('--gauge-only'), doGauge = gaugeOnly || process.argv.includes('--gauge'), shot = flag('--shot', '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; let blocked = 0
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }

// each kind: candidate spots (the parse's clusters; the live page decides). The first is the spot the 11-29 run used.
// M446 s10: v2 spots (public/open/ather2, parsed relief OFF as the game; world = tile*1000 + tile-local): each kind's densest
// cluster per tile, densest first. The v1 spots (e.g. Aqual (150,-545)) are not where v2 grows the kind.
const KINDS: { kind: string; name: string; cand: [number, number][] }[] = [
  { kind: 'water', name: 'Aqual', cand: [[-2042, -2273], [-5186, -674], [-3870, -2405], [-4302, -1250]] },
  { kind: 'violet', name: 'Fuli', cand: [[983, -1282], [4307, -759], [2506, -3111], [3310, -2229]] },
  { kind: 'storm', name: 'Rhyloid', cand: [[-843, -2934], [698, -3250], [1202, -1910], [-727, -2358]] },
  { kind: 'earth', name: 'Dinloid', cand: [[2157, -1934], [2153, -3023], [3153, -2023], [3814, -1674]] },
]
const DENSE: [number, number][] = [[-843, -2934], [-2042, -2273], [2157, -1934], [-5186, -674], [2153, -3023]]   // gauge candidates
const REGROW_S = 420                           // every timed gem's timer ends this long after the seed
const LONG = 40 * 60_000                       // a worked gem's timer (longer than the kind's dial: depOf reads it as already cut)
async function launch() { return puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] }) }
async function page(br: Awaited<ReturnType<typeof launch>>, vw: number, vh: number) {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setRequestInterception(true)
  p.on('request', r => { const u = r.url(); if (r.method() !== 'GET' && u.startsWith(url) && !u.includes('/owner')) { blocked++; r.abort() } else r.continue() })
  await p.setViewport({ width: vw, height: vh })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  return p
}
type G = { id: string; dep: number; kind: string }
const drawn = async (p: Page) => ((await p.evaluate(() => (window as any).__nodeGems?.drawn?.() ?? null)) ?? []) as G[]
// after a hop the tiles' gem meshes mount: wait (cap) until this kind (or n gems) is drawn
const waitKind = async (p: Page, kind: string | null, n = 1, ms = 60000) => { await until(async () => (await drawn(p)).filter(t => !kind || t.kind === kind).length >= n, ms); await sleep(3000); return drawn(p) }
const enterWilds = async (p: Page, tag: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), `${tag}: in the Wilds`)
  await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
}

const br = await launch()
try {
  if (!gaugeOnly) {
    console.log('PART A1: discover the live ids per kind (anonymous, nothing seeded)')
    const d1 = await page(br, 1280, 720)   // desktop only (Alex 11-30, M305): 1280 is the matrix
    await enterWilds(d1, 'A1')
    ok(await d1.evaluate(() => !!(window as any).__nodeGems), 'the gem probe is live (node-gems build on prod)')
    const pick: Record<string, { at: [number, number]; worked: string; timed: string }> = {}
    for (const K of KINDS) {
      for (const at of K.cand) {
        const w = await wildsAt(d1, ...at).catch(e => { console.log('  ', String(e)); return null }); if (!w) continue
        const live = (await waitKind(d1, K.kind, 2, 45000)).filter(t => t.kind === K.kind), mine = live.map(t => t.id).sort()
        console.log(`  ${K.name} at (${at}): ${mine.length} drawn live${mine.length ? ` (${mine.slice(0, 4).join(' ')}${mine.length > 4 ? ' ...' : ''})` : ''}`)
        if (mine.length >= 2) {
          // nothing is seeded in this context, so every one of them stands FULL (dep 0): the full state of every kind
          ok(live.every(t => t.dep === 0), `${K.name}: unworked (nothing seeded) every drawn one stands full, dep 0 (${live.map(t => t.dep).join(',')})`)
          pick[K.kind] = { at, worked: mine[0], timed: mine[1] }; break
        }
      }
      ok(!!pick[K.kind], `${K.name}: a live spot with >= 2 drawn as the model ${pick[K.kind] ? `(${pick[K.kind].at}: work ${pick[K.kind].worked}, time ${pick[K.kind].timed})` : ''}`)
    }
    await d1.browserContext().close()

    console.log('PART A2: seeded with the live ids; worked = stubs, timed = cut then regrown, the rest full')
    const p = await page(br, 1280, 720), seedAt = Date.now()
    const worked = Object.values(pick).map(k => k.worked), timed = Object.values(pick).map(k => k.timed)
    await p.evaluateOnNewDocument((ws: string[], ts: string[], at: number, long: number, rs: number, key: string) => {
      if (localStorage.getItem('m272:gems:seeded')) return   // the first document's seed stands (a later document must not reset it)
      const m: Record<string, number> = {}; for (const id of ws) m[id] = at + long; for (const id of ts) m[id] = at + rs * 1000
      localStorage.setItem(key, JSON.stringify(m)); localStorage.setItem('m272:gems:seeded', '1')
    }, worked, timed, seedAt, LONG, REGROW_S, MINED)
    await enterWilds(p, 'A2')
    for (const K of KINDS) {
      const P = pick[K.kind]; if (!P) continue
      await wildsAt(p, ...P.at)
      const mine = (await waitKind(p, K.kind, 2)).filter(t => t.kind === K.kind)
      const w = mine.find(t => t.id === P.worked), tm = mine.find(t => t.id === P.timed), full = mine.filter(t => t !== w && t !== tm)
      const leftS = (seedAt + REGROW_S * 1000 - Date.now()) / 1000
      console.log(`  ${K.name} at (${P.at}): ${mine.length} drawn (${full.filter(t => t.dep === 0).length}/${full.length} full), worked ${P.worked}=${w?.dep.toFixed(2)}, timed ${P.timed}=${tm?.dep.toFixed(2)} (${leftS.toFixed(0)} s left)`)
      ok(mine.length >= 2, `${K.name}: drawn as the model (${mine.length})`)
      ok(!!w && w.dep > 0.99, `${K.name}: the worked gem reads DEPLETED (stubs, dep 1): ${w?.dep}`)
      ok(!!tm && (leftS < 30 || tm.dep > 0.99), `${K.name}: the timed gem is still cut while its timer runs (${tm?.dep}, ${leftS.toFixed(0)} s left)`)
      ok(full.every(t => t.dep === 0), `${K.name}: every unworked one stands full (${full.length})`)
      ok(mine.every(t => t.dep >= 0 && t.dep <= 1), `${K.name}: every drawn gem carries a depleted amount 0..1`)
      if (shot) await p.screenshot({ path: shot.replace(/(\.\w+)$/, `-${K.kind}$1`) as `${string}.jpg`, type: 'jpeg', quality: 80 })
    }
    const wait = seedAt + REGROW_S * 1000 + 5000 - Date.now()
    if (wait > 0) { console.log(`  waiting ${(wait / 1000).toFixed(0)} s for every timed gem's timer to end`); await sleep(wait) }
    for (const K of KINDS) {
      const P = pick[K.kind]; if (!P) continue
      await wildsAt(p, ...P.at)
      const mine = (await waitKind(p, K.kind, 2)).filter(t => t.kind === K.kind)
      const w = mine.find(t => t.id === P.worked), tm = mine.find(t => t.id === P.timed)
      console.log(`  ${K.name} after the timer: timed ${P.timed}=${tm?.dep}, worked ${P.worked}=${w?.dep}`)
      ok(!!tm && tm.dep === 0, `${K.name}: REGROWN, the timed gem stands full again once its timer ended (dep ${tm?.dep})`)
      ok(!!w && w.dep > 0.99, `${K.name}: the worked gem (timer still running) is still stubs (dep ${w?.dep})`)
      if (shot) await p.screenshot({ path: shot.replace(/(\.\w+)$/, `-${K.kind}-regrown$1`) as `${string}.jpg`, type: 'jpeg', quality: 80 })
    }
    await p.browserContext().close()
  }
  if (doGauge) {
    console.log('PART B: M283 gauge @1280 at the densest gem spot (owner, read only)')
    if (!KEY) throw new Error('--gauge needs OWNER_KEY')
    const p = await page(br, 1280, 720)
    await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await enterWilds(p, 'gauge')
    let best: [number, number] = DENSE[0], bestN = -1
    for (const at of DENSE) {
      if (!(await wildsAt(p, ...at).catch(e => { console.log('  ', String(e)); return null }))) continue
      const n = (await waitKind(p, null, 20, 45000)).length; console.log(`  gems drawn at (${at}): ${n}`)
      if (n > bestN) { bestN = n; best = at }
    }
    ok(bestN >= 10, `gauge: a gem-dense spot on the live page (${best}: ${bestN} drawn)`)
    await wildsAt(p, ...best, { pin: true }); await waitKind(p, null, bestN, 30000)
    const gauge = () => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
    await p.keyboard.press('Backquote')
    ok(await until(async () => ((await gauge())?.calls ?? 0) > 0, 30000), 'gauge on')
    await sleep(5000)
    const s: { fps: number; calls: number; tris: number }[] = []
    for (let t = 0; t < 12; t++) { await sleep(1000); const g = await gauge(); if (g?.calls) s.push(g) }
    const gems = (await drawn(p)).length
    console.log(`  READING gems (${best}) 1280 [${gl}]: calls ${med(s.map(x => x.calls))} · tris ${med(s.map(x => x.tris))} · fps ${med(s.map(x => x.fps)).toFixed(1)} · gems drawn as models ${gems}`)
    const b = await p.evaluate(() => (window as any).__ather?.breakdown?.(2))
    if (b) [...b.byGeometry].sort((a: any, c: any) => c.tris - a.tris).slice(0, 10).forEach((x: any) => console.log(`    ${String(x.calls).padStart(4)} calls ${String(x.tris).padStart(8)} tris  ${x.key}`))
    if (shot) await p.screenshot({ path: shot.replace(/(\.\w+)$/, `-gauge$1`) as `${string}.jpg`, type: 'jpeg', quality: 80 })
  }
  ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
  console.log(`  (read only: ${blocked} writes aborted in the browser)`)
} catch (e) { fails.push(String(e)); console.log('  FAIL', String(e)) }
await br.close()
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join('; ')}` : `\nALL PASS (${pass})`); process.exit(fails.length ? 1 : 0)
