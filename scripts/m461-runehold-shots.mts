// ── M461: Rune Hold / the Travelers Station, from Alex's angle (12-05 eve: at the Station, facing ~200° SW toward the cliff and the
// Passage's mouth, night) + day, and from the mouth looking back. Writes shots only (+ 0 page errors) and prints the mouth's numbers.
//   npx tsx scripts/m461-runehold-shots.mts [--url https://ather.games] [--out docs/looks/m461-2026-12-05] [--tag before]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { boreAt, makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor, toW } from '../src/app/shimmer/open/continent/station-cut'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m461-2026-12-05'), tag = flag('--tag', 'after'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(R)
const F = cutStationFor(R)!.frame
const T = R.meta.network!.tunnels![0], LEN = T.pts.slice(1).reduce((a, p, k) => a + Math.hypot(p[0] - T.pts[k][0], p[1] - T.pts[k][1]), 0)
const mouths = [0, LEN].map(s => ({ s, e: boreAt(T, s), dir: s ? 1 : -1 }))
const near = mouths.sort((a, b) => Math.hypot(a.e.x - F.x, a.e.z - F.z) - Math.hypot(b.e.x - F.x, b.e.z - F.z))[0]
console.log(`station (${F.x.toFixed(1)}, ${F.z.toFixed(1)}) yaw ${F.yaw.toFixed(3)} level ${F.level.toFixed(1)}; nearest mouth s=${near.s.toFixed(0)} at (${near.e.x.toFixed(1)}, ${near.e.z.toFixed(1)}) ${Math.hypot(near.e.x - F.x, near.e.z - F.z).toFixed(0)} m off`)
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)
const ALEX_YAW = -200 * Math.PI / 180   // heading° = −yaw (ui/hearth-hud.tsx headingDeg)
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  for (const hour of [21, 13]) {
    const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
    await p.goto(`${url}/shimmer/open/continent?hour=${hour}`, { waitUntil: 'domcontentloaded', timeout: 240000 })
    await p.evaluate(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.removeItem('open.loadout.v1') })
    await p.goto(`${url}/shimmer/open/continent?hour=${hour}&spine=1`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction('!!window.__drive', { timeout: 240000 })
    await dismissStartCard(p).catch(() => false)
    await sleep(3000); await p.mouse.click(640, 380).catch(() => {}); await sleep(500)
    for (let k = 0; k < 5 && /Press any key to drive/.test(await p.evaluate(() => document.body.innerText)); k++) { await p.keyboard.press('ShiftLeft'); await sleep(1200) }
    const hall = await p.evaluate(() => (window as any).__hall?.frame?.() ?? null)
    const G = hall ?? F
    const tp = (x: number, z: number, yaw: number, pitch: number) => p.evaluate(`window.__drive.footTp(${x}, ${z}, ${yaw}, ${pitch})`)
    const tod = hour >= 18 ? 'night' : 'day'
    // Alex's angle: on the street in front of the door, facing 200°
    for (const [what, back, pitch] of [['station', 3, 0.05], ['station-far', 12, 0.05]] as const) {
      const [x, z] = toW(G, 0, -G.d / 2 - back)
      await tp(x, z, ALEX_YAW, pitch); await sleep(5000)
      await p.screenshot({ path: `${out}/${what}-${tod}-${tag}.jpg`, quality: 85 })
    }
    // the mouth: 30 m out on the road facing it, and from the mouth looking back toward the Station
    const e = near.e, ux = e.ux * near.dir, uz = e.uz * near.dir
    for (const [what, back] of [['mouth-30m', 30], ['mouth-60m', 60]] as const) {
      const x = e.x + ux * back, z = e.z + uz * back
      await tp(x, z, yawTo(e.x - x, e.z - z), 0.08); await sleep(4500)
      await p.screenshot({ path: `${out}/${what}-${tod}-${tag}.jpg`, quality: 85 })
    }
    { const x = e.x + ux * 2, z = e.z + uz * 2
      await tp(x, z, yawTo(G.x - x, G.z - z), 0); await sleep(4500)
      await p.screenshot({ path: `${out}/from-mouth-${tod}-${tag}.jpg`, quality: 85 }) }
    await p.close()
  }
  console.log(errs.length ? `page errors: ${errs.join(' | ')}` : '0 page errors')
} finally { await br.close() }
