// ── BETA M293 s4: the Wilds budget at SEVERAL viewpoints, not only Greg's waymark (owner gauge + window.__ather.breakdown()) ──
// Owner, fresh scratch keeper, hour 13. For each viewpoint: tp there, let the tiles stream in, look 4 ways (yaw 0, 90, 180, 270),
// read the gauge (median) per way; then the breakdown at the WORST way (most calls). Prints a table + the worst view's top subtrees.
// The tall vantage is FOUND in the page: the highest walkable ground sampled round the waymark (within 450 m).
//   OWNER_KEY=... npx tsx scripts/m293s4-wilds-views.mts [--url https://ather.games] [--gl d3d12] [--vw 390|1280] [--secs 5] [--only name,name]
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), secs = Number(flag('--secs', '5'))
const VW = Number(flag('--vw', '1280')), out = flag('--out', '/tmp/m293s4-views'); mkdirSync(out, { recursive: true })
const only = flag('--only', '').split(',').filter(Boolean)
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const gauge = (p: any) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
// world coords (tile centre + local; first-wilds = tile 0,0). Settlements from public/open/wilds/network-s1.json.
const VIEWS: { name: string; x: number; z: number; note: string }[] = [
  { name: 'waymark', x: -300, z: 300, note: "Greg's waymark = the first settlement's middle" },
  { name: 'road', x: -300, z: 250, note: '(-300,250), sprites-M285 reading spot, 50 m from the settlement' },
  { name: 'bryonydell', x: -90, z: 1270, note: 'generated settlement s1-10 centre (lots + trade houses)' },
  { name: 'springs', x: -400, z: -300, note: 'first-wilds springs cells (-390,-170)/(-430,-450): seeps + crystals' },
  { name: 'edge', x: -85, z: 205, note: 'meadow (-180,200) | thicket (10,210) biome edge' },
  { name: 'dawnwood', x: 130, z: 1400, note: 'M272: trails, a dense dawnwood disc near the start (tile w0_1, ~45 inside the draw ring; 2.2 km tps land in the Glade)' },
  { name: 'vantage', x: NaN, z: NaN, note: 'highest walkable ground within 450 m of the waymark (found in page)' },
  // M293 s4 shot view (only with --only bigtop): 45 m in front of the tent nearest the start (network-s1.json tents[4]), facing it
  // M293 s5 shot view (only with --only hall): 35 m from Lingston's hall (LINGSTON_STANDIN -223,236) toward the waymark, facing it
  { name: 'hall', x: -250, z: 258.4, note: "facing Lingston's hall + clocktower from 35 m", face: Math.atan2(-27, 22.4) } as any,
  { name: 'bigtop', x: 108, z: 1182, note: 'facing the big top at (172,1154) from 70 m up its path', face: Math.atan2(-64, 28), via: [-90, 1270] } as any,
]
const YAWS = [0, Math.PI / 2, Math.PI, Math.PI * 1.5]
const rows: any[] = []
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds')
  await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
  await p.keyboard.press('Backquote')
  ok(await until(async () => ((await gauge(p))?.calls ?? 0) > 0, 30000), 'gauge on')
  await sleep(6000)
  for (const v of VIEWS) {
    if (only.length ? !only.includes(v.name) : v.name === 'bigtop' || v.name === 'hall') continue
    if (v.name === 'vantage') {
      const best = await p.evaluate(() => { const g = (window as any).__ather; let b = { x: -300, z: 300, y: -1e9 }
        for (let x = -750; x <= 150; x += 15) for (let z = -150; z <= 750; z += 15) { const y = g.ground(x, z); if (Number.isFinite(y) && y > b.y) b = { x, z, y } }
        return b })
      v.x = best.x; v.z = best.z; v.note += ` -> (${best.x},${best.z}) y ${best.y.toFixed(1)}`
    }
    if ((v as any).via) { await p.evaluate((X, Z) => { const g = (window as any).__ather; g.pin?.(false); g.tp(X, Z, 0) }, (v as any).via[0], (v as any).via[1]); await sleep(12000) }
    await p.evaluate((X, Z) => { const g = (window as any).__ather; g.pin?.(false); g.tp(X, Z, 0) }, v.x, v.z)
    await sleep(14000)   // stream the tiles round the new spot
    await p.evaluate((X, Z) => { const g = (window as any).__ather; g.tp(X, Z, 0); g.pin?.(true) }, v.x, v.z)
    const ways: any[] = []
    for (const yaw of ((v as any).face !== undefined ? [(v as any).face] : YAWS)) {
      await p.keyboard.press('ShiftLeft'); await sleep(150)
      await p.evaluate((Y, P) => (window as any).__ather.look(Y, P), yaw, (v as any).face !== undefined ? 0.02 : -0.12)
      await sleep(2500)
      const s: any[] = []
      for (let t = 0; t < secs; t++) { await sleep(1000); const r = await gauge(p); if (r?.calls) s.push(r) }
      ways.push({ yaw: Math.round(yaw * 180 / Math.PI), calls: med(s.map(r => r.calls)), tris: med(s.map(r => r.tris)), fps: med(s.map(r => r.fps)) })
    }
    const worst = ways.reduce((a, b) => (b.calls > a.calls ? b : a))
    await p.keyboard.press('ShiftLeft'); await sleep(150)
    await p.evaluate((Y, P) => (window as any).__ather.look(Y, P), (v as any).face ?? worst.yaw * Math.PI / 180, (v as any).face !== undefined ? 0.02 : -0.12); await sleep(2500)
    const b = await p.evaluate(() => (window as any).__ather?.breakdown?.(2))
    await p.screenshot({ path: `${out}/${v.name}-${VW}.png` })
    const st = await p.evaluate(() => (window as any).__ather.state()), fc = await p.evaluate(() => (window as any).__fogCull ?? null)
    rows.push({ ...v, ways, worst, at: { x: +st.px.toFixed(1), z: +st.pz.toFixed(1) } })
    console.log(`  VIEW ${v.name.padEnd(10)} ${VW}: ${ways.map(w => `${String(w.yaw).padStart(3)}deg ${w.calls}c/${Math.round(w.tris / 1000)}k`).join(' | ')}  WORST ${worst.calls} calls @${worst.yaw}  [${v.note}] keeper at ${st.px.toFixed(0)},${st.pz.toFixed(0)}  fogCull ${fc ? `${fc.hidden}/${fc.kids} hidden (${fc.groups} groups)` : 'n/a'}`)
    if (b) {
      const fmt = (x: any) => `${String(x.calls).padStart(4)} calls ${String(x.tris).padStart(8)} tris ${String(x.meshes).padStart(4)} meshes  ${x.key}`
      console.log(`    breakdown est ${b.calls} calls / ${b.tris} tris`)
      b.bySubtree.slice(0, 10).forEach((x: any) => console.log('     ', fmt(x)))
      console.log('    -- by geometry --'); b.byGeometry.slice(0, 10).forEach((x: any) => console.log('     ', fmt(x)))
      writeFileSync(`${out}/breakdown-${v.name}-${VW}.json`, JSON.stringify({ view: v, ways, b }, null, 1))
    }
    await p.evaluate(() => (window as any).__ather.pin?.(false))
  }
  const w = rows.reduce((a, b) => (b.worst.calls > a.worst.calls ? b : a), rows[0])
  if (w) console.log(`  WORST VIEW ${VW}: ${w.name} ${w.worst.calls} calls / ${w.worst.tris} tris @${w.worst.yaw}deg`)
  writeFileSync(`${out}/views-${VW}.json`, JSON.stringify(rows, null, 1))
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m293s4-wilds-views: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
