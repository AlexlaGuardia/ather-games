// ── M287: GROUND DROPS LIVE 90 s, BLINK THEIR LAST 10 s, STACK, CAP AT 120 (fold, never delete), PICK UP STILL WORKS. 390x844, a fresh
// scratch keeper (never Alex's save). Drops are SEEDED into the save the page reads (open.loot.v1) and the shelf re-read (the keeper-swap
// event every store already answers), so a non-owner run (EliteDesk) can prove life / blink / cap fold on read / pick-up.
// --owner (this box, OWNER_KEY): the proof hook __ather.spawnLoot drives the real landing: two drops 1 m apart = one stack of the sum,
// 300 spawned = <= 120 live with the item total kept, and the Backquote gauge read before / after. The owner run goes to the GLADE
// (the box browser never loads the Wilds); the non-owner run uses the Wilds.
//   npx tsx scripts/m287-drops-check.mts [--url https://ather.games] [--owner] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { loneTree } from './lib/lone-tree.mts'
import { dismissStartCard } from './lib/start-card.mts'
import { sumOf } from './lib/loot.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m287'), OWNER = process.argv.includes('--owner'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
if (OWNER && !KEY) { console.log('FAIL --owner needs OWNER_KEY'); process.exit(1) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument(() => {
  ;(window as any).__name = (f: unknown) => f
  if (!sessionStorage.getItem('m287')) {
    sessionStorage.setItem('m287', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'seeds'] }))
    for (const k of ['open.loot.v1', 'open.gladeloot.v1']) localStorage.removeItem(k)
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
  }
})
type Row = { id: string; item: string; n: number; x: number; y: number; z: number; at: number; blink: number }
const loot = () => p.evaluate(() => (window as any).__ather.loot?.() ?? []) as Promise<Row[]>
const me = () => p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px as number, y: s.py as number, z: s.pz as number } })
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow */ } }
const LKEY = 'open.loot.v1'
/** put rows in the Wilds save and make the page read it again (the shelf re-reads on the keeper-swap event) */
const seed = (rows: object[]) => p.evaluate((k, rows) => { localStorage.setItem(k, JSON.stringify({ v: 1, drops: rows })); window.dispatchEvent(new CustomEvent('ather:keeper-swap')) }, LKEY, rows)
const bagOf = (id: string) => p.evaluate((id) => ((JSON.parse(localStorage.getItem('open.inv.v1') ?? '{}').slots ?? []) as ({ id: string; n: number } | null)[]).reduce((a, s) => a + (s?.id === id ? s.n : 0), 0), id) as Promise<number>
/** frame ms: median rAF interval over `ms` */
const frameMs = (ms = 5000) => p.evaluate((ms) => new Promise<number>(res => { const d: number[] = []; let last = performance.now(); const t0 = last; const f = (t: number) => { d.push(t - last); last = t; if (t - t0 < ms) requestAnimationFrame(f); else { d.sort((a, b) => a - b); res(+d[Math.floor(d.length / 2)].toFixed(1)) } }; requestAnimationFrame(f) }), ms)
const gauge = () => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; return g ? { fps: g.dataset.fps, calls: g.dataset.calls, tris: g.dataset.tris } : null })

try {
  if (OWNER) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__ather?.travel, { timeout: 240000, polling: 1000 }); await sleep(2000)
  await dismissStartCard(p)
  const zone = OWNER ? 'glade' : 'wilds', g = loneTree('goldwood', 12)
  // as m141: ask again until the zone answers (a travel asked while the page is still settling can be dropped); screenshots keep frames coming
  let there = false
  for (let k = 0; k < 12 && !there; k++) {
    await p.evaluate((o, x, z) => (window as any).__ather.travel(o ? { kind: 'glade' } : { kind: 'waymark', w: { id: 'check', tile: 'first-wilds', x, y: 0, z, biome: 2, made: 0 } }), OWNER, g.x + 6, g.z)
    for (let i = 0; i < 10 && !there; i++) { await sleep(1500); await shot('_f'); there = await p.evaluate((z) => (window as any).__ather?.zone?.() === z && !!(window as any).__ather?.loot, zone) }
  }
  if (!there) throw new Error(`never reached the ${zone} (zone ${await p.evaluate(() => (window as any).__ather?.zone?.())})`)
  await sleep(4000)
  ok(true, `in the ${zone}`)
  let f = await me()

  if (OWNER) {
    await p.waitForFunction(() => typeof (window as any).__ather.spawnLoot === 'function', { timeout: 30000, polling: 500 }).catch(() => null)
    ok(await p.evaluate(() => typeof (window as any).__ather.spawnLoot === 'function'), 'owner: the spawn hook is there')
    // stack: two drops 1 m apart (ring radius 2.5 from each centre, centres 1 m apart in z)
    await p.evaluate((x, y, z) => { const A = (window as any).__ather; A.spawnLoot(1, ['blankstone'], { x, y, z }); A.spawnLoot(1, ['blankstone'], { x, y, z: z + 1 }) }, f.x + 3, f.y, f.z)
    const bs = (await loot()).filter(d => d.item === 'blankstone'); ok(bs.length === 1 && bs[0].n === 2, `two blankstones 1 m apart = one stack of 2 ${JSON.stringify(bs.map(d => d.n))}`)
    await p.keyboard.press('Backquote'); await sleep(4000)
    const g0 = await gauge(), ms0 = await frameMs(); await shot('o1-before')
    const left = await p.evaluate(() => (window as any).__ather.spawnLoot(300) as number); await sleep(1500)
    const live = await loot(), sum = sumOf(live)
    ok(live.length <= 120 && left === live.length, `300 spawned: ${live.length} live (<= 120)`)
    ok(Object.values(sum).reduce((a, n) => a + n, 0) === 302, `item total kept: ${JSON.stringify(sum)}`)
    await sleep(3000); const g1 = await gauge(), ms1 = await frameMs(); await shot('o2-300')
    console.log(`  GAUGE before ${JSON.stringify(g0)} frame ${ms0} ms | after 300 spawned ${JSON.stringify(g1)} frame ${ms1} ms`)
    ok(!!g0 && !!g1, 'owner: the gauge read')
  } else {
    // ── life + blink: one seeded mast 4 m off, its life starting now
    const T = await p.evaluate(() => Date.now())
    await seed([{ id: 'm287:a', item: 'mast', n: 2, x: f.x + 4, y: f.y, z: f.z, at: T }])
    const s0 = (await loot()).find(d => d.id === 'm287:a'); ok(!!s0 && s0.blink === 1, `seeded drop lies, whole (blink ${s0?.blink})`)
    const at = async (ms: number) => { const w = T + ms - await p.evaluate(() => Date.now()); if (w > 0) await sleep(w) }
    await at(75_000); const pre = (await loot()).find(d => d.id === 'm287:a'); ok(!!pre && pre.blink === 1, `75 s: still there, not blinking (${pre?.blink})`)
    await at(80_500); const bl: number[] = []
    // 11-30 (quiet EliteDesk, swiftshader ~550 ms frames): 24 reads + a shot took past 90 s and the last reads saw the drop GONE (-1), as
    // designed. The window is bounded by the PAGE clock now (stop at 89 s), and it still needs >= 6 reads, all alive, dim and bright both.
    for (let i = 0; i < 24 && (await p.evaluate(() => Date.now())) < T + 89_000; i++) { const d = (await loot()).find(o => o.id === 'm287:a'); bl.push(d ? d.blink : -1); if (i === 8) await shot('w1-blink'); await sleep(300) }
    ok(bl.length >= 6 && bl.every(b => b >= 0) && Math.min(...bl) < 0.5 && Math.max(...bl) > 0.8, `80-89 s: it blinks (${bl.length} reads: ${bl.map(b => b.toFixed(2)).join(' ')})`)
    await at(91_000); ok(!(await loot()).some(d => d.id === 'm287:a'), '91 s: gone'); await shot('w2-gone')
    // ── cap: 300 seeded (an old save, another tab): read back as <= 120, every item kept
    f = await me(); const items = ['mast', 'blankstone', 'goldwood_log'], T2 = await p.evaluate(() => Date.now())
    const ms0 = await frameMs()
    await seed(Array.from({ length: 300 }, (_, k) => { const a = k * 2.4, r = 3 + (k % 60) * 0.3; return { id: `m287:c${k}`, item: items[k % 3], n: 1, x: f.x + Math.cos(a) * r, y: f.y, z: f.z + Math.sin(a) * r, at: T2 } }))
    await sleep(1500); const live = await loot(), sum = sumOf(live)
    ok(live.length <= 120 && live.length > 0, `300 seeded: ${live.length} live (<= 120)`); ok(items.every(i => sum[i] === 100), `item total kept ${JSON.stringify(sum)}`)
    const ms1 = await frameMs(); console.log(`  FRAME ms (rAF median, swiftshader) before ${ms0} | with the folded 300 ${ms1}`); await shot('w3-cap')
    // ── pick up: walk onto the nearest stack, it comes into the bag
    const near = [...live].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0], had = await bagOf(near.item)
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z), near.x, near.z)
    let gone = false; for (let i = 0; i < 30 && !gone; i++) { await sleep(300); gone = !(await loot()).some(d => d.id === near.id) }
    await sleep(800); const now = await bagOf(near.item), lost = (sumOf(live)[near.item] ?? 0) - (sumOf(await loot())[near.item] ?? 0)
    // every same-item stack within 2 m comes too: the bag gains exactly what left the ground (not just the one stood on)
    ok(gone && now - had === lost && lost >= near.n, `picked up: ${near.item} (stood on x${near.n}, ground lost ${lost}) -> bag ${had} -> ${now}`)
  }
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
} catch (e) { ok(false, 'threw: ' + String(e).slice(0, 300)) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
