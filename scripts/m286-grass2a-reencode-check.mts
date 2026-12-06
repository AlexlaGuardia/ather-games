// ── M286 grass2-a re-encode (12-04): prod sanity at 1280x800 that ?ground2=A still draws its strip after the re-encode ─────────
// Asserts: the served /open/ground2/grass2-a.webp is the re-encoded file (<= 280,000 B, s2's budget; == --bytes when given),
// window.__ground2 loaded that strip as 4 x 1024 with every layer present on the plot and in the Glade, the garden close
// frame is green grass (not a black/blank ground), 0 page errors, 0 shader errors. No Wilds leg (box-safe; still run on edesk).
//   npx tsx scripts/m286-grass2a-reencode-check.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--out dir] [--bytes N] [--b64 1]
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { mkdirSync, readFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m286-grass2a'), gl = flag('--gl', 'd3d12')
const BYTES = Number(flag('--bytes', '0')), B64 = flag('--b64', '0') === '1', STRIP = '/open/ground2/grass2-a.webp'
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = [], errs: string[] = [], shaderErrs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', ...glArgs] })
const ground2 = (p: puppeteer.Page) => p.evaluate(() => (window as any).__ground2 ?? null) as Promise<{ loaded: boolean; url: string; layers: number; px: number; shares: number[] } | null>
try {
  const res = await fetch(`${url}${STRIP}?v=${Date.now()}`); const n = (await res.arrayBuffer()).byteLength
  ok(res.ok && n > 50_000 && n <= 280_000 && (!BYTES || n === BYTES), `served ${STRIP} = ${n} B (<= 280,000${BYTES ? `, == ${BYTES}` : ''})`)
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) shaderErrs.push(m.text().slice(0, 240)) })
  await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { if (sessionStorage.getItem('g2a')) return; sessionStorage.setItem('g2a', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star') })
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=11&home=1&ground2=A`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  await dismissStartCard(p, 30000).catch(() => false)
  if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
  ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'plot'), 60000), "on the keeper's plot")
  ok(await until(async () => !!(await ground2(p))?.loaded, 60000), '__ground2 loaded')
  await sleep(4000)
  let g = await ground2(p)
  ok(!!g && g.url === STRIP && g.layers === 4 && g.px === 1024 && g.shares.every(s => s > 0.01), `plot: strip ${STRIP} 4 x 1024, all layers in the map ${JSON.stringify({ ...g, on: undefined })}`)
  await p.evaluate(() => { const a = (window as any).__ather; a.look?.(a.state().yaw + Math.PI, -0.6) })
  await sleep(1500); await p.screenshot({ path: `${out}/garden.jpg`, type: 'jpeg', quality: 88 })
  const { channels: [r, gg, b] } = await sharp(`${out}/garden.jpg`).extract({ left: 0, top: 480, width: 1280, height: 320 }).stats()
  ok(gg.mean > 40 && gg.mean > r.mean && gg.mean > b.mean, `garden lower third reads green (rgb ${r.mean.toFixed(0)} ${gg.mean.toFixed(0)} ${b.mean.toFixed(0)})`)
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' }))
  ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'glade'), 120000), 'in the Glade')
  await sleep(6000)
  await p.evaluate(() => { const a = (window as any).__ather, gx = -212, gz = 212, sx = gx + 15, sz = gz + 12; a.gladeAt(sx, sz, Math.atan2(sx - gx, sz - gz) + Math.PI) })
  await sleep(3000); await p.screenshot({ path: `${out}/glade.jpg`, type: 'jpeg', quality: 88 })
  g = await ground2(p)
  ok(!!g && g.loaded && g.url === STRIP && g.layers === 4, `glade: strip ${STRIP} still loaded`)
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
ok(shaderErrs.length === 0, `0 shader errors (${shaderErrs.length}) ${shaderErrs.slice(0, 3).join(' | ')}`)
await br.close()
if (B64) for (const f of ['garden.jpg', 'glade.jpg']) { try { console.log(`B64_BEGIN ${f}\n${readFileSync(`${out}/${f}`).toString('base64')}\nB64_END`) } catch { /* missing */ } }
console.log(`m286-grass2a-reencode-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
