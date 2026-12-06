// ── M396 s2b: STRANDED OLD-WILDS PLAYER DATA ON v2 (Alex 12-04: FREE + RESET, nothing erased from saves) ─────────────────────────
// PROD, 1280x800 DESKTOP, a fresh anonymous keeper (saves stubbed). Run on the EliteDesk (it renders the Wilds).
// Seeds an old-map save: 12 waymarks (4 on v1 tiles v2 lacks, 2 on a v2 tile where v2 is water, 6 on v2 land) + old node state
// (ather.nodes.v2 clean ids, open.pruned/mined/gather/loot.v1). PASS =
//   s1 v2 (no flag): the page holds 6 stones (the 6 stranded ones take no slot, are not drawn), and every v2 node-state key is either
//      absent or its own `.ather2` copy without the old ids (v2 nodes fresh);
//   s2 after the v2 session every old key is byte-identical to what was seeded;
//   s3 ?wilds1=1: all 12 stones back, the old spread ledger still read (its clean ids held); s4 0 page errors.
//   npx tsx scripts/m396s2b-strand-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []

// ── what to seed, read from the prod maps ──
const j = async (p: string) => (await fetch(`${url}${p}`)).json()
const v1 = (await j('/open/wilds/tiles.json')).tiles.map((t: { name: string }) => t.name) as string[]
const v2 = new Set(((await j('/open/ather2/tiles.json')).tiles as { name: string }[]).map(t => t.name))
const gone = v1.filter(n => !v2.has(n)).slice(0, 4)
// a v2 tile with water and land, and one point of each (cell centres, the wilds.ts grid)
let wet: { tile: string; x: number; z: number }[] = [], dry: { tile: string; x: number; z: number }[] = []
for (const tile of ['w0_1', 'w1_1', 'w-1_1', 'w0_2', 'w1_2', 'w2_1']) {
  if (!v2.has(tile) || !v1.includes(tile)) continue
  const m = await j(`/open/ather2/${tile}.json`), b = new Uint8Array(await (await fetch(`${url}/open/ather2/${tile}.biome`)).arrayBuffer())
  const cw = m.nx - 1, pt = (k: number) => ({ tile, x: -m.sizeX / 2 + ((k % cw) + 0.5) * m.cell, z: -m.sizeZ / 2 + (Math.floor(k / cw) + 0.5) * m.cell })
  for (let k = 0; k < b.length && (wet.length < 2 || dry.length < 6); k += 1777) {
    const p = pt(k)
    // keep 8 m off any other-biome cell so the sampler's rounding cannot flip the verdict
    const i = k % cw, jj = Math.floor(k / cw), same = [-2, 0, 2].every(a => [-2, 0, 2].every(c => b[Math.min(b.length - 1, Math.max(0, (jj + c) * cw + i + a))] === b[k]))
    if (!same) continue
    if (b[k] === 0 && wet.length < 2) wet.push(p)
    else if (b[k] !== 0 && dry.length < 6 && dry.every(d => Math.hypot(d.x - p.x, d.z - p.z) > 80)) dry.push(p)
  }
  if (wet.length >= 2 && dry.length >= 6) break
}
ok(gone.length === 4 && wet.length === 2 && dry.length === 6, `seed: 4 v1-only tiles (${gone.join(' ')}), 2 v2-water points, 6 v2-land points`)
const W = [...gone.map(tile => ({ tile, x: 0, z: 0 })), ...wet, ...dry].map((p, k) => ({ id: `wm-old-${k}`, tile: p.tile, x: p.x, y: 0, z: p.z, biome: 2, made: 1700000000000 + k }))
const now = Date.now(), FAR = now + 30 * 86400000
const OLD: Record<string, string> = {
  'ather.waymarks.v1': JSON.stringify(W),
  'ather.nodes.v2': JSON.stringify({ v: 2, epoch: 1, at: now, clean: ['w0_1:2,2', 'w0_1:3,2', 'first-wilds:1,1'] }),
  'open.pruned.v1': JSON.stringify({ 'first-wilds:7': FAR, 'w0_1:12': FAR }),
  'open.mined.v1': JSON.stringify({ 'first-wilds:c9': FAR }),
  'open.gather.v1': JSON.stringify({ 'tree:first-wilds:7': { node: 'tree', id: 'first-wilds:7', p: 0.5, until: FAR, drops: [] } }),
  'open.loot.v1': JSON.stringify({ v: 1, drops: [] }),
}
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'] }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const read = (p: Page) => p.evaluate((ks: string[]) => Object.fromEntries([...ks, ...ks.map(k => k + '.ather2')].map(k => [k, localStorage.getItem(k)])), Object.keys(OLD)) as Promise<Record<string, string | null>>
async function open(p: Page, q: string) {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000, polling: 1000 })
  await p.waitForFunction(() => typeof (window as any).__ather?.wm === 'function', { timeout: 60000, polling: 500 })
  await sleep(3000); await dismissStartCard(p).catch(() => false)
}
try {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((old: Record<string, string>, tut: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (localStorage.getItem('m396s2b-seeded')) return
    localStorage.setItem('m396s2b-seeded', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', tut)
    localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
    for (const [k, v] of Object.entries(old)) localStorage.setItem(k, v)
  }, OLD, JSON.stringify(TUT))

  // ── s1: v2 ──
  await open(p, '')
  const n2 = await p.waitForFunction(() => (window as any).__ather.wm().length === 6, { timeout: 90000, polling: 1000 }).then(() => 6).catch(async () => p.evaluate(() => (window as any).__ather.wm().length))
  const ids2 = await p.evaluate(() => (window as any).__ather.wm().map((w: { id: string }) => w.id).join(' '))
  ok(n2 === 6 && !/wm-old-[0-5]\b/.test(ids2), `s1. v2: the page holds ${n2} stones (want 6: the 4 off-map + 2 in-water stones stranded) [${ids2}]`)
  await sleep(25000)   // let the page tick (spread catch-up, saves) as a v2 session would
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await sleep(1500)
  const s = await read(p)
  const v2keys = Object.keys(OLD).filter(k => k !== 'ather.waymarks.v1').map(k => k + '.ather2')
  const fresh = v2keys.every(k => s[k] === null || !/w0_1:2,2|w0_1:3,2|first-wilds:1,1|first-wilds:7|first-wilds:c9|w0_1:12/.test(s[k]!))
  ok(fresh, `s1. v2 node state is its own and fresh: ${v2keys.map(k => `${k}=${s[k] === null ? 'absent' : `${s[k]!.length}B`}`).join(' ')}`)
  // ── s2: old keys byte-identical ──
  const same = Object.keys(OLD).filter(k => s[k] === OLD[k])
  ok(same.length === Object.keys(OLD).length, `s2. after the v2 session the old keys are byte-identical: ${same.length}/${Object.keys(OLD).length} (${Object.keys(OLD).filter(k => s[k] !== OLD[k]).join(' ') || 'all'})`)
  // ── s3: ?wilds1=1 ──
  await open(p, '&wilds1=1')
  await sleep(4000)
  const n1 = await p.evaluate(() => (window as any).__ather.wm().length)
  const led = await p.evaluate(() => localStorage.getItem('ather.nodes.v2'))
  ok(n1 === 12, `s3. ?wilds1=1: all ${n1}/12 old stones are back`)
  // the old ledger is READ (epoch 1 as seeded; a fresh one is stamped now). Its clean ids are then v1's own business: the M235 zone
  // conversion folds node ids into zones (a zone counts only when every member is clean), so the ids themselves are not asserted.
  const pr1 = await p.evaluate(() => localStorage.getItem('open.pruned.v1')), v2l = s['ather.nodes.v2.ather2']
  ok(!!led && JSON.parse(led).epoch === 1 && (v2l === null || JSON.parse(v2l).epoch !== 1), `s3. ?wilds1=1 reads the old spread ledger (epoch ${led ? JSON.parse(led).epoch : 'none'}; the v2 copy's ${v2l ? JSON.parse(v2l).epoch : 'absent'}) [${led}]`)
  ok(pr1 === OLD['open.pruned.v1'], `s3. ?wilds1=1: the old pruned-tree record is still there as seeded`)
} catch (e) { ok(false, `run: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `s4. page errors: ${errs.length}${errs.length ? ` (${errs.slice(0, 3).join(' | ')})` : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'ALL PASS')
process.exit(fails ? 1 : 0)
