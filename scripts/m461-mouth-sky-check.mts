// ── M461 fix (Alex 12-06 "from here i can already tell the top has gaps"): no sky / void seen through the top of the Passage's mouths.
// For each mouth (west, east), from 3 viewpoints (the road 30 m out at eye height; 40 m out 25 m up; 30 m out 20 m aside 18 m up), a
// ray to every point of the hill's (seated) surface round the mouth's top (3+ m over the floor, out to the face + 15 m, the portal's
// width + 10 m either side) through the page's own drawn meshes (window.__mouthSky). A ray that hits NOTHING drawn (or only something
// 60 m past its point) sees the sky / the void under the ground: a gap. Shots at each mouth from the road.
//   npx tsx scripts/m461-mouth-sky-check.mts [--url https://ather.games] [--collar 0|1] [--out docs/looks/m461-fix-2026-12-06]
// --collar 0 = ?mouthcollar=0 (the 1.6 m slab only, the shipped-before look) and the check EXPECTS gaps (the fail-before leg).
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { boreAt, makeRegion, TUNNEL_WALK, type RegionMeta } from '../src/app/shimmer/open/region'
import { fitBoreMouths, SEAT_TOP } from '../src/app/shimmer/open/continent/passage-fit'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m461-fix-2026-12-06'), collar = flag('--collar', '1') !== '0'
mkdirSync(out, { recursive: true })
const tag = collar ? 'after' : 'before'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  PASS' : '  FAIL', m); if (c) pass++; else fail++ }

const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(R)   // the game's fit + seat (the height grid as drawn)
const T = R.meta.network!.tunnels![0], LEN = T.pts.slice(1).reduce((a, p, k) => a + Math.hypot(p[0] - T.pts[k][0], p[1] - T.pts[k][1]), 0)
const hw = T.width / 2 + TUNNEL_WALK, wide = hw + 6.5
type V3 = [number, number, number]
const mouths = ([['west', 0, 1], ['east', LEN, -1]] as const).map(([name, s, dir]) => {
  const e = boreAt(T, s), ix = e.ux * dir, iz = e.uz * dir   // inward
  return { name, x: e.x, y: e.y, z: e.z, ix, iz }
})
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
let gapsTotal = 0
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  const q = `hour=13${collar ? '' : '&mouthcollar=0'}`
  await p.goto(`${url}/shimmer/open/continent?${q}`, { waitUntil: 'domcontentloaded', timeout: 240000 })
  await p.evaluate(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.removeItem('open.loadout.v1') })
  await p.goto(`${url}/shimmer/open/continent?${q}&spine=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('!!window.__drive && typeof window.__mouthSky === "function"', { timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  await sleep(3000); await p.mouse.click(640, 380).catch(() => {}); await sleep(500)
  for (let k = 0; k < 5 && /Press any key to drive/.test(await p.evaluate(() => document.body.innerText)); k++) { await p.keyboard.press('ShiftLeft'); await sleep(1200) }
  for (const m of mouths) {
    const nx = -m.iz, nz = m.ix   // across
    const P = (d: number, o: number, up: number): V3 => [m.x + m.ix * d + nx * o, m.y + up, m.z + m.iz * d + nz * o]
    // the hill's surface round the mouth's top
    const targets: V3[] = []
    for (let d = -4; d <= 32; d += 1.5) for (let o = -(wide + 10); o <= wide + 10; o += 1.5) {
      const x = m.x + m.ix * d + nx * o, z = m.z + m.iz * d + nz * o, y = R.heightAt(x, z)
      // the mouth's TOP: 3 m over the floor up to 6 m over the portal's top edge (SEAT_TOP + 1), the portal's width + 4 m either side.
      // (1206-164815 after-run: the only sky rays left were 18-47 m up the hill, 24-32 m in, the SAME points with and without the
      // collar: the hill's own far ridge, not the mouth)
      if (Number.isFinite(y) && y - m.y >= 3 && y - m.y <= SEAT_TOP + 7 && Math.abs(o) <= wide + 4) targets.push([x, y + 0.05, z])
    }
    // stand on the road 30 m out facing the mouth (the near chunks at full detail round it), then shoot + probe
    const [fx, , fz] = P(-30, 0, 0)
    await p.evaluate(`window.__drive.footTp(${fx}, ${fz}, ${Math.atan2(-m.ix, -m.iz)}, 0.12)`); await sleep(7000)
    await p.screenshot({ path: `${out}/game-${m.name}-mouth-${tag}.jpg`, quality: 85 })
    const views: [string, V3][] = [['road 30 m', P(-30, 0, 1.7)], ['40 m out 25 m up', P(-40, 0, 25)], ['aside 20 m, 18 m up', P(-30, 20, 18)]]
    for (const [vn, o] of views) {
      // only the points of the hill that FACE this viewpoint: a ray grazing past a ridge's silhouette sees the sky legitimately
      const facing = targets.filter(([x, y, z]) => {
        const e = 0.5, gx = (R.heightAt(x + e, z) - R.heightAt(x - e, z)) / (2 * e), gz = (R.heightAt(x, z + e) - R.heightAt(x, z - e)) / (2 * e)
        const nl = Math.hypot(gx, 1, gz), vx = o[0] - x, vy = o[1] - y, vz = o[2] - z, vl = Math.hypot(vx, vy, vz)
        return (-gx * vx + vy - gz * vz) / (nl * vl) > 0.2
      })
      const r = await p.evaluate((o, t) => (window as any).__mouthSky(o, t), o, facing) as { t: V3; d: number; hit: number | null }[]
      const sky = r.filter(x => x.hit === null)
      gapsTotal += sky.length
      const ex = sky.slice(0, 3).map(x => `(${x.t.map(v => v.toFixed(0)).join(',')})`).join(' ')
      const line = `${m.name} mouth from ${vn}: ${sky.length} of ${r.length} rays to the hill round the mouth's top see sky/void ${ex}`
      if (collar) ok(sky.length === 0, line); else console.log('  (before)', line)
    }
  }
  if (!collar) ok(gapsTotal > 0, `before (?mouthcollar=0): the gaps are there to find (${gapsTotal} sky rays)`)
  ok(errs.length === 0, errs.length ? `page errors: ${errs.join(' | ')}` : '0 page errors')
} finally { await br.close() }
console.log(`m461-mouth-sky-check (${tag}): ${pass} PASS / ${fail} FAIL`)
process.exit(fail ? 1 : 0)
