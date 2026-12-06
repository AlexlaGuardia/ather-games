// M448 s5: draw calls + triangles at Rune Hold (looking at the Mug's counter, the Bookstore, the Smithy) with the foundations
// OFF (?nyxpads=0: the stand-in buildings) vs ON (?nyxpads=1), same session, same spot. renderer.info, median of 10 frames.
//   npx tsx scripts/m448s5-pads-perf.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor } from '../src/app/shimmer/open/continent/station-cut'
import { setNyxClear } from '../src/app/shimmer/world/nyx-clear'
import { foundationOf } from '../src/app/shimmer/world/nyx-foundations'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(R); cutStationFor(R); setNyxClear(true)
const mug = doorsCached(R, 'rune-hold').find(d => d.key === 'front:kindled-mug')!, f = foundationOf(mug, R.heightAt)!
const devtools = () => { const t = new EventTarget() as any, w = window as any; w.__THREE_DEVTOOLS__ = t; w.__gls = []; t.addEventListener('observe', (e: any) => { const d = e.detail; if (d?.info) w.__gls.push(d) }) }
const read = (p: Page) => p.evaluate(async () => {
  const w = window as any, gl = w.__gls[w.__gls.length - 1]; if (!gl) return null
  const proto = gl.render; let c = 0, t = 0
  gl.render = function (...a: any[]) { const r = proto.apply(gl, a); c += gl.info.render.calls; t += gl.info.render.triangles; return r }
  const cs: number[] = [], ts: number[] = []
  for (let i = 0; i < 10; i++) { c = 0; t = 0; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); cs.push(c); ts.push(t) }
  gl.render = proto
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1]
  return { calls: med(cs), tris: med(ts) }
})
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
let errs = 0
try {
  for (const v of ['0', '1']) {
    const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', () => errs++)
    await p.evaluateOnNewDocument('window.__name = (f) => f'); await p.evaluateOnNewDocument(devtools)
    await p.goto(`${url}/shimmer/open/continent?hour=13&nyxpads=${v}`, { waitUntil: 'domcontentloaded', timeout: 240000 })
    await p.evaluate(() => { localStorage.setItem('ather:shimmer:birthRune', 'star') })
    await p.reload({ waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction('!!window.__drive && !!window.__market', { timeout: 240000 })
    await dismissStartCard(p).catch(() => false); await sleep(3000); await p.mouse.click(640, 380).catch(() => {})
    for (let k = 0; k < 5 && /Press any key to drive/.test(await p.evaluate(() => document.body.innerText)); k++) { await p.keyboard.press('ShiftLeft'); await sleep(1200) }
    const x = f.at.x + f.fx * 18, z = f.at.z + f.fz * 18
    await p.evaluate(`window.__drive.footTp(${x}, ${z}, ${Math.atan2(f.fx, f.fz)}, -0.1)`); await sleep(9000)
    console.log(`nyxpads=${v}: ${JSON.stringify(await read(p))}`)
    await p.close()
  }
} finally { await br.close() }
console.log(`page errors: ${errs}`)
