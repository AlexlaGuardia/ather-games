// ── BETA M272 tensacia: the Tensacia node draws as its MODEL (one model out to the fog: placed by hand only), on prod (EDESK: never the box browser) ──
// No zone grows a Tensacia and the live Wilds has none placed yet (11-29), so this check serves ONE tab a SCRATCH Wilds layer: the real
// live wilds-edits + N Tensacia nodes beside Greg's waymark (m135-tensacia-check's trick). READ ONLY: every non-GET request to the site is
// aborted in the browser, so nothing reaches a save. A fresh keeper (no owner key) walks there; __nodeTrees.drawn() must list every scratch
// Tensacia as a model, full (dep 0), plus a shot. 0 page errors.
//   npx tsx scripts/m272-tensacia-check.mts [--url https://ather.games] [--gl d3d12] [--n 12] [--shot out.jpg]
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { WILDS_DIR, WILDS_EDITS_URL } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), N = Number(flag('--n', '12'))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; let blocked = 0
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number }[] }).tiles
const g0 = tiles.find(t => t.name === 'first-wilds')!
const B = { x: g0.tx * 1000 - 300 + 10, z: g0.ty * 1000 + 300 - 8 }   // beside Greg's waymark (m85's flat spot)
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
try {
  const live = JSON.parse(await (await fetch(url + WILDS_EDITS_URL, { cache: 'no-store' } as RequestInit)).text())
  const liveT = (live.props ?? []).filter((p: { k: string }) => p.k === 'node:tensacia').length
  console.log(`  live Wilds layer: ${(live.props ?? []).length} props, ${liveT} Tensacia placed`)
  const nodes = Array.from({ length: N }, (_, i) => ({ id: `n${(8e6 + i).toString(36)}`, k: 'node:tensacia', x: B.x + 8 + (i % 4) * 11, z: B.z + 14 + Math.floor(i / 4) * 12, q: 0, s: 1 }))
  const scratch = JSON.stringify({ ...live, props: [...(live.props ?? []), ...nodes] })
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setRequestInterception(true)
  p.on('request', r => { const u = r.url()
    if (r.method() === 'GET' && u.includes('/shimmer/open/wilds-edits')) r.respond({ status: 200, contentType: 'application/json', body: scratch })
    else if (r.method() !== 'GET' && u.startsWith(url)) { blocked++; r.abort() } else r.continue() })
  await p.setViewport({ width: 1280, height: 720 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }))
  })
  const KEY = process.env.OWNER_KEY ?? ''   // optional: owner = the perf gauge (calls/tris at the cove); the scratch layer is served either way
  if (KEY) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p, 30000).catch(() => false)
  const A = <T,>(fn: string, ...a: unknown[]) => p.evaluate((f: string, x: unknown[]) => (window as any).__ather?.[f]?.(...x), fn, a) as Promise<T>
  await p.waitForFunction(() => (window as any).__ather?.wildsLoaded?.().length > 0, { timeout: 240000, polling: 1000 }); await sleep(2000)
  const greg = { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 0, made: 0 }
  for (let i = 0; i < 6 && (await A('zone')) !== 'wilds'; i++) { await A('travel', { kind: 'waymark', w: greg }); for (let k = 0; k < 30 && (await A('zone')) !== 'wilds'; k++) await sleep(1000) }
  ok((await A('zone')) === 'wilds', `a fresh keeper${KEY ? ' (owner: gauge on)' : ''} is in the Wilds, on the scratch layer`)
  if (KEY) { await p.keyboard.press('Backquote'); await sleep(800) }   // the owner's perf gauge (M283)
  await A('tp', B.x + 24, B.z - 4, 0); await sleep(12000)
  await p.evaluate(() => (window as any).__ather?.pin?.(true)); await sleep(3000)
  const d = await p.evaluate(() => { const all = ((window as any).__nodeTrees?.drawn?.() ?? []) as { id: string; dep: number; kind: string }[]
    const t = all.filter(x => x.kind === 'tensacia'); return { n: t.length, full: t.filter(x => x.dep === 0).length, ids: t.map(x => x.id), kinds: [...new Set(all.map(x => x.kind))] } })
  const calls = await A<number>('calls')
  console.log(`  tensacia models drawn ${d.n} (full ${d.full}); modelled kinds drawn: ${d.kinds.join(',')}; ${calls} draw calls`)
  ok(d.n === N + liveT, `every Tensacia draws as the model (${d.n} of ${N} scratch + ${liveT} live)`)
  ok(nodes.every(n => d.ids.includes(`wnode:${n.id}:tensacia`)), 'each scratch node is a Wilds node drawn by its own id (wnode:<id>:tensacia)')
  ok(d.full === d.n, `read only, nothing pruned: every drawn Tensacia is full (${d.full}/${d.n})`)
  if (KEY) {   // the M283 gauge at the cove: 4 ways, median of 5 reads each, the worst way
    const gauge = () => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; return g ? { calls: +(g.dataset.calls || 0), tris: +(g.dataset.tris || 0) } : null })
    const ways: string[] = []; let worst = { calls: 0, tris: 0, yaw: 0 }
    for (const yaw of [0, 90, 180, 270]) { await A('tp', B.x + 24, B.z - 4, yaw * Math.PI / 180); await sleep(2500); const s: { calls: number; tris: number }[] = []
      for (let i = 0; i < 5; i++) { const r = await gauge(); if (r) s.push(r); await sleep(700) }
      const med = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0, w = { calls: med(s.map(r => r.calls)), tris: med(s.map(r => r.tris)), yaw }
      ways.push(`${yaw}deg ${w.calls}c/${Math.round(w.tris / 1000)}k`); if (w.tris > worst.tris) worst = w }
    console.log(`  GAUGE cove 1280: ${ways.join(' | ')}  WORST ${worst.calls}c/${Math.round(worst.tris / 1000)}k @${worst.yaw}`)
  }
  const shot = flag('--shot', ''); if (shot) {
    await A('tp', B.x + 24, B.z - 6, Math.PI); await sleep(4000)   // yaw pi faces +z: the cove
    await p.screenshot({ path: shot as `${string}.jpg`, type: 'jpeg', quality: 82 }) }
  ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
  console.log(`  (read only: ${blocked} writes aborted in the browser)`)
} catch (e) { fails.push(String(e)); console.log('  FAIL', String(e)) }
await br.close()
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join('; ')}` : `\nALL PASS (${pass})`); process.exit(fails.length ? 1 : 0)
