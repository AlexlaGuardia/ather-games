// ── BETA M310: QUALITY TIERS on prod. Fresh owner keeper, hour 13, at Greg's waymark (no ?grass / ?quality pin):
//   1. Auto: the probe judges this GPU; on the EliteDesk (UHD 630, ~27 fps) the verdict is Low and it is stored with the GPU string
//   2. Low (Auto's verdict): blade grass NOT mounted, gauge reading
//   3. Options > Video: the picker is there, shows the tier; click High -> data-quality-tier=high, NO blade grass (Alex 12-01:
//      "grass off for everyone wins", the M285 pin holds on every tier), gauge reading
//   4. reload: the pick survives (settings quality=high, tier high, still NO grass); then pick Auto -> Low; 0 page errors
//   5. ?grass=blades (the dev pin) still mounts the blades
//   tools/edesk-check.sh scripts/m310-quality-check.mts --gl d3d12 --vw 1280
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), VW = Number(flag('--vw', '1280'))
const out = flag('--out', '/tmp/m310-quality'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const gauge = (p: any) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const read = async (p: any, tag: string) => { const s: any[] = []; for (let t = 0; t < 8; t++) { await sleep(1000); const r = await gauge(p); if (r?.calls) s.push(r) }
  const r = { calls: med(s.map(v => v.calls)), tris: med(s.map(v => v.tris)), fps: med(s.map(v => v.fps)) }; console.log(`  READING ${tag} greg ${VW}: fps ${r.fps.toFixed(1)} · calls ${r.calls} · tris ${r.tris} [${gl}]`); return r }
const settings = (p: any) => p.evaluate(() => JSON.parse(localStorage.getItem('open.settings.v1') ?? 'null'))
const tierShown = (p: any) => p.evaluate(() => (document.querySelector('[data-setting="quality"]') as HTMLElement | null)?.dataset.qualityTier ?? null)
const openOptions = async (p: any) => { await p.keyboard.press('KeyO'); await until(() => p.evaluate(() => !!document.querySelector('[data-panel="options"]')), 8000)
  await p.evaluate(() => { const b = [...document.querySelectorAll('[data-panel="options"] button')].find(x => /^\s*Video\s*$/.test(x.textContent ?? '')) as HTMLElement | undefined; b?.click() })
  return until(() => p.evaluate(() => !!document.querySelector('[data-setting="quality"]')), 8000) }
const closeOptions = async (p: any) => { await p.keyboard.press('KeyO'); await until(() => p.evaluate(() => !document.querySelector('[data-panel="options"]')), 8000) }
const toWilds = async (p: any) => { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds'); await sleep(4000); await dismissStartCard(p, 30000).catch(() => false) }
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: VW, height: Math.round(VW * 10 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await toWilds(p)
  await p.keyboard.press('Backquote')
  // 1. Auto
  const q0 = await p.evaluate(() => (window as any).__quality ?? null)
  ok(!!q0 && q0.pick === 'auto' && q0.tier === 'low', `Auto starts Low (${JSON.stringify(q0)})`)
  ok(await until(async () => ((await p.evaluate(() => (window as any).__quality?.verdicts?.length ?? 0)) > 0), 60000), 'Auto reached a verdict')
  const q1 = await p.evaluate(() => (window as any).__quality), s1 = await settings(p)
  console.log(`  AUTO gpu="${q1.gpu}" weak=${q1.weak} verdicts=${q1.verdicts.join(',')} tier=${q1.tier}`)
  ok(q1.tier === 'low' && s1?.autoTier === 'low' && s1?.autoGpu === q1.gpu, `Auto on this machine lands Low, stored with its GPU (${s1?.autoTier}, "${s1?.autoGpu}")`)
  // 2. Low
  ok(!(await p.evaluate(() => !!(window as any).__grass)), 'Low: no blade grass')
  const low = await read(p, 'LOW')
  await p.screenshot({ path: `${out}/a-low-${VW}.jpg`, type: 'jpeg', quality: 75 })
  // 3. Options > Video > High
  ok(await openOptions(p), 'Options > Video shows the quality picker')
  ok(await tierShown(p) === 'low', 'the picker shows the tier in force (low)')
  await p.screenshot({ path: `${out}/b-options-${VW}.jpg`, type: 'jpeg', quality: 80 })
  await p.click('[data-quality="high"]')
  ok(await until(async () => (await tierShown(p)) === 'high', 5000), 'High picked: the tier is high')
  await closeOptions(p)
  await sleep(12000)
  ok(!(await p.evaluate(() => !!(window as any).__grass)), 'High (picked, 12 s on): NO blade grass')
  const high = await read(p, 'HIGH')
  ok(high.tris > low.tris, `High draws more (${low.tris} -> ${high.tris} tris, ${low.calls} -> ${high.calls} calls)`)
  await p.screenshot({ path: `${out}/c-high-${VW}.jpg`, type: 'jpeg', quality: 75 })
  // 4. reload
  await toWilds(p)
  const s2 = await settings(p), q2 = await p.evaluate(() => (window as any).__quality ?? null)
  ok(s2?.quality === 'high' && q2?.tier === 'high' && q2?.judging === false, `the pick survives a reload (quality ${s2?.quality}, tier ${q2?.tier}, not judging)`)
  await sleep(12000)
  ok(!(await p.evaluate(() => !!(window as any).__grass)), 'after reload on High (12 s on): NO blade grass')
  ok(await openOptions(p), 'options again'); await p.click('[data-quality="auto"]')
  ok(await until(async () => (await tierShown(p)) === 'low', 5000), 'back to Auto: the stored verdict (low) is in force')
  await closeOptions(p)
  // 5. the dev pin
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&grass=blades`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds (?grass=blades)')
  await dismissStartCard(p, 30000).catch(() => false)
  ok(await until(() => p.evaluate(() => !!(window as any).__grass), 30000), '?grass=blades: the dev pin still mounts the blades')
  await p.screenshot({ path: `${out}/d-grass-pin-${VW}.jpg`, type: 'jpeg', quality: 75 })
  await ctx.close()
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m310-quality-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
