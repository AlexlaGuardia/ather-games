// ── M448 s2: close shots of the Passage's two mouths (Alex 12-05: "glitched patches near it on the floor and the frame of the
// entrance"; the blue patch left of the east portal). For each mouth: the floor + frame from 10 m out on the road, the floor
// looking down from 4 m, and the portal's left foot. Writes shots only (+ 0 page errors).
//   npx tsx scripts/m448s2-mouth-shots.mts [--url https://ather.games] [--out docs/looks/m448-s2-2026-12-05] [--tag before]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { boreAt, type RegionMeta } from '../src/app/shimmer/open/region'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { makeRegion } from '../src/app/shimmer/open/region'
import { gunzipSync } from 'node:zlib'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m448-s2-2026-12-05'), tag = flag('--tag', 'after'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(R)
const T = R.meta.network!.tunnels![0], LEN = T.pts.slice(1).reduce((a, p, k) => a + Math.hypot(p[0] - T.pts[k][0], p[1] - T.pts[k][1]), 0)
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'domcontentloaded', timeout: 240000 })
  await p.evaluate(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.removeItem('open.loadout.v1') })
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('!!window.__drive', { timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  await sleep(3000); await p.mouse.click(640, 380).catch(() => {}); await sleep(500)
  for (let k = 0; k < 5 && /Press any key to drive/.test(await p.evaluate(() => document.body.innerText)); k++) { await p.keyboard.press('ShiftLeft'); await sleep(1200) }
  const tp = (x: number, z: number, yaw: number, pitch: number) => p.evaluate(`window.__drive.footTp(${x}, ${z}, ${yaw}, ${pitch})`)
  for (const [name, s, dir] of [['east', LEN, 1], ['west', 0, -1]] as const) {
    const e = boreAt(T, s), ux = e.ux * dir, uz = e.uz * dir   // outward
    const shots: [string, number, number, number][] = [['road-10m', 10, 0, -0.08], ['floor-4m', 4, 0, -0.55], ['frame-left', 6, -5, -0.2], ['frame-right', 6, 5, -0.2]]
    for (const [what, back, side, pitch] of shots) {
      const x = e.x + ux * back + uz * side, z = e.z + uz * back - ux * side
      await tp(x, z, yawTo(e.x - x, e.z - z), pitch); await sleep(3500)
      await p.screenshot({ path: `${out}/mouth-${name}-${what}-${tag}.jpg`, quality: 85 })
    }
  }
  console.log(errs.length ? `page errors: ${errs.join(' | ')}` : '0 page errors')
} finally { await br.close() }
