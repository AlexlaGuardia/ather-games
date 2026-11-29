// BETA M299 s2: close-ups of the friends + Greg on their benches (owner-gated dev pages), with each frame's draw calls, so a
// before (per-joint meshes) and an after (skinned, figure-skin.ts) can be laid side by side. Same framing every run.
//   OWNER_KEY=... npx tsx scripts/m299s2-figures-shot.mts --out <dir> [--url https://ather.games] [--gl swiftshader|d3d12]
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), out = flag('--out', '/tmp/m299s2-figures'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const b = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const errs: string[] = [], calls: Record<string, number> = {}
let fails = 0
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  { const p = await b.newPage(); await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }).catch(() => {}); await p.close() }
  const shot = async (name: string, page: string, probe: string, q: string) => {
    const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 }); p.on('pageerror', e => errs.push(`${name}: ${String(e).slice(0, 200)}`))
    await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
    await p.goto(`${url}/shimmer/dev/${page}?${q}`, { waitUntil: 'domcontentloaded', timeout: 240000 })
    await p.waitForFunction((k: string) => !!(window as any)[k], { timeout: 240000 }, probe); await new Promise(r => setTimeout(r, 4000))
    calls[name] = await p.evaluate((k: string) => (window as any)[k].calls(), probe)
    await p.screenshot({ path: `${out}/${name}.png` as `${string}.png` }); console.log(`  ${name}: ${calls[name]} draw calls`)
    await p.close()
  }
  await shot('friends', 'friends', '__friendBench', '')
  await shot('friends-wave', 'friends', '__friendBench', 'action=wave')
  await shot('otto-turns', 'friends', '__friendBench', 'who=otto')
  await shot('greg', 'greg-blue', '__gregBench', '')
  await shot('greg-sit', 'greg-blue', '__gregBench', 'pose=sit')
  await shot('greg-wave', 'greg-blue', '__gregBench', 'action=wave')
  writeFileSync(`${out}/calls.json`, JSON.stringify(calls, null, 1))
} catch (e) { fails++; console.log('  FAIL crashed', String(e).slice(0, 300)) }
console.log(errs.length ? errs.join('\n') : '  0 page errors'); if (errs.length) fails++
await b.close()
console.log(`m299s2-figures-shot: ${fails} fail`)
process.exit(fails ? 1 : 0)
