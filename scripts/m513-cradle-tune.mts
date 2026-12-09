// BETA M513 s7 (dev-only tuning helper): the Backbone on the gun bench under several support-mitt fits (ML_* via the bench's own
// localStorage tune), one shot + a close crop each. OWNER_KEY=... npx tsx scripts/m513-cradle-tune.mts --url http://localhost:3202 --out <dir> --v '<json [{name, fit}]>'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'http://localhost:3202'), out = flag('--out', '/tmp/m513-cradle'), gun = flag('--gun', 'backbone')
const V = JSON.parse(flag('--v', '[{"name":"base","fit":{}}]')) as { name: string; fit: Record<string, number> }[]
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(process.env.OWNER_KEY ?? '')}`, { waitUntil: 'load', timeout: 120000 })
  for (const v of V) {
    await p.evaluate((g, fit) => { localStorage.setItem('open:gun-tune.v2', JSON.stringify({ [g]: fit })) }, gun, v.fit)
    await p.goto(`${url}/shimmer/dev/guns?gun=${gun}&preview=hip`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__fpGun?.key(), { timeout: 240000 })
    await sleep(2500)
    const mm = await p.evaluate(() => (window as any).__fpGun.mitts?.()), cr = await p.evaluate(() => (window as any).__fpGun.cradle?.() ?? null)
    console.log(v.name, JSON.stringify(mm))
    console.log('   cradle', JSON.stringify(cr && { lPose: cr.lPose, palmUp: cr.palmUp, under: cr.under, below: cr.below, fwd: cr.fwd, onScreen: cr.onScreen, mid: cr.mid, bellyY: cr.bellyY, drumZ: cr.drumZ, muzzleZ: cr.muzzleZ, eye: cr.eye }))
    await p.screenshot({ path: `${out}/${v.name}.jpg`, type: 'jpeg', quality: 85, clip: { x: 640, y: 380, width: 640, height: 420 } })
  }
} catch (e) { console.log('run:', String(e).slice(0, 300)) }
await br.close()
