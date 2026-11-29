// M272: shimmeroak thicket reading, ?treenear=55 (old) vs default 80, EDESK only. READ ONLY.
// ── BETA M272 shimmeroak: NEAR / FAR on prod (EDESK: never render the Wilds in the box browser) ──
// READ ONLY: every non-GET request to the site is aborted in the browser (owner login aside), so nothing reaches a save.
// In a thicket (shimmeroak country) the model draws only near (wilds-scene lod 'near', NODE_NEAR_R 80 m + a 12 m relay): the probe
// __nodeTrees.drawn() lists the modelled trees drawn as a model. Without the near/far split a thicket draws ~2000 shimmeroaks as models.
//   OWNER_KEY=... npx tsx scripts/m272-shimmeroak-check.mts [--url https://ather.games] [--gl d3d12]
import puppeteer from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; let blocked = 0
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  for (const near of [55, 0]) {   // 55 = the old radius via ?treenear (the "before"), 0 = the shipped default (80)
    const ctx = await br.createBrowserContext(), p = await ctx.newPage()
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
    await p.setRequestInterception(true)
    p.on('request', r => { const u = r.url(); if (r.method() !== 'GET' && u.startsWith(url) && !u.includes('/owner')) { blocked++; r.abort() } else r.continue() })
    await p.setViewport({ width: 1280, height: 720 })
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument(() => {
      localStorage.setItem('ather:shimmer:birthRune', 'star')
      const w = window as any, hub = new EventTarget(), seen: any = { r: [] }
      hub.addEventListener('observe', (e: Event) => { const d = (e as CustomEvent).detail; if (d?.isWebGLRenderer) seen.r.push(d) })
      w.__THREE_DEVTOOLS__ = hub; w.__probe = seen
    })
    await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg${near ? `&treenear=${near}` : ''}`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds')
    await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
    const [x, z] = [10, 210]
    await p.evaluate((X, Z) => { const g = (window as any).__ather; g.pin?.(false); g.tp(X, Z, 0) }, x, z)
    await sleep(15000)
    await p.evaluate((X, Z) => { const g = (window as any).__ather; g.tp(X, Z, 0); g.pin?.(true) }, x, z)
    await sleep(4000)
    const d = await p.evaluate(() => { const so = ((window as any).__nodeTrees?.drawn?.() ?? []).filter((t: any) => t.kind === 'shimmeroak'); const gl = (window as any).__probe.r[0]
      return { so: so.length, calls: gl?.info?.render?.calls, tris: gl?.info?.render?.triangles } })
    console.log(`READING treenear=${near || 'default'} at (${x},${z}) 1280: shimmeroak models ${d.so}, calls ${d.calls}, tris ${d.tris}`)
    await ctx.close()
  }
  ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
} catch (e) { fails.push(String(e)); console.log('  FAIL', String(e)) }
await br.close()
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join('; ')}` : `\nALL PASS (${pass})`); process.exit(fails.length ? 1 : 0)
