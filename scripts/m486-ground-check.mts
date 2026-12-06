// ── M486 s1 check (Alex 12-06: "buildings effecting the ground like the roads do.. so they dont get that sunken in look"):
// (s2: + the 3 pads by the Passage east mouth, mouth-aware: 38) every Nyx foundation pad levels the ground under it (world/nyx-ground.ts, a runtime layer after his layer + the Station cut).
// Against the LIVE page (window.__drive.ground = the terrain the mesh draws): for each of the 38 pads (laid here as the page lays
// them: his published layer, the bore fit, the Station cut, then the pads), the ground under its footprint is within ±0.05 m of
// its level, sampled every 0.5 m; the page reports the same 38 leveled pads (window.__nyxGround). Shots of 4 pads (the Kindled
// Mug, smith:barrier, gunshop:unnamed-village-6, smith:wind: slopes / a cliff) from 11 m out. 0 page errors.
//   npx tsx scripts/m486-ground-check.mts [--url https://ather.games] [--out docs/looks/m486-s1-2026-12-06] [--tag after] [--shots-only]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { cleanEdits } from '../src/app/shimmer/open/ather/wilds-edits'
import { applyNyxLayer } from '../src/app/shimmer/world/nyx-builder'
import { fitBoreMouths } from '../src/app/shimmer/open/continent/passage-fit'
import { cutStationFor } from '../src/app/shimmer/open/continent/station-cut'
import { setNyxClear } from '../src/app/shimmer/world/nyx-clear'
import { padSite, levelSites, levelMouthPads, stationKeep, nearBore, boreKeep, type PadSite } from '../src/app/shimmer/world/nyx-ground'
import { foundationOf } from '../src/app/shimmer/world/nyx-foundations'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m486-s1-2026-12-06'), tag = flag('--tag', 'after')
const shotsOnly = process.argv.includes('--shots-only'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }

const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
applyNyxLayer(R.meta as never, R.h, cleanEdits(await (await fetch(`${url}/shimmer/open/nyx-edits`, { cache: 'no-store' })).json()))
fitBoreMouths(R); const cut = cutStationFor(R)
setNyxClear(true)
const doors = meta.places.flatMap(p => doorsCached(R, p.id))
const sites: PadSite[] = []; const byKey = new Map(doors.map(d => [d.key, d]))
const near: PadSite[] = []
for (const d of doors) { const s = padSite(d, R.heightAt); if (s && !nearBore(R, s)) sites.push(s); else if (s) near.push(s) }
const pre = new Map(doors.flatMap(d => { const f = foundationOf(d, R.heightAt); return f ? [[d.key, f] as const] : [] }))   // where the pads stood (for the shots)
const cored = new Set<number>()
levelSites(R, sites, boreKeep(R, stationKeep(cut, R)), undefined, cored)
const mouth = levelMouthPads(R, near, cored, stationKeep(cut, R))   // s2: the 3 by the Passage's east mouth, mouth-aware
setNyxClear(null)
ok(sites.length === 35 && mouth.sites.length === 3, `35 pads + the 3 by the Passage's east mouth (s2) level their ground (${sites.length} + ${mouth.sites.length}; kept ${mouth.kept.join() || 'none'})`)
sites.push(...mouth.sites)
const SHOTS = process.argv.includes('--mouth') ? ['front:kindled-mug', 'front:smithy', 'front:gunshop:rune-hold'] : ['front:kindled-mug', 'smith:barrier', 'front:gunshop:unnamed-village-6', 'smith:wind']   // s2 --mouth: the three by the Passage's east mouth
const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz)

const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'domcontentloaded', timeout: 240000 })
  await p.evaluate(() => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.removeItem('open.loadout.v1') })
  await p.reload({ waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction('!!window.__drive && !!window.__market', { timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  await sleep(3000); await p.mouse.click(640, 380).catch(() => {}); await sleep(500)
  for (let k = 0; k < 5 && /Press any key to drive/.test(await p.evaluate(() => document.body.innerText)); k++) { await p.keyboard.press('ShiftLeft'); await sleep(1200) }
  if (!shotsOnly) {
    const rep = await p.evaluate('window.__nyxGround ?? null') as { key: string }[] | null
    ok(!!rep && rep.length === 38, `the page leveled 38 pads (window.__nyxGround: ${rep?.length ?? 'none'})`)
    // the page's terrain under every pad, sampled every 0.5 m, in one evaluate per pad
    let worst = 0
    for (const S of sites) {
      const pts: [number, number][] = []
      for (let u = S.u0; u <= S.u1 + 1e-9; u += 0.5) for (let v = S.v0; v <= S.v1 + 1e-9; v += 0.5) pts.push([S.x + S.ex * u + S.fx * v, S.z + S.ez * u + S.fz * v])
      const hs = await p.evaluate(`${JSON.stringify(pts)}.map(([x, z]) => window.__drive.ground(x, z))`) as number[]
      const w = Math.max(...hs.map(h => Math.abs(h - S.level)))
      worst = Math.max(worst, w)
      ok(w <= 0.05, `${S.key}: the page's ground under the pad within 0.05 m of its level ${S.level.toFixed(2)} (worst ${w.toFixed(3)}, ${pts.length} points)`)
    }
    console.log(`  worst over all pads ${worst.toFixed(3)} m`)
  }
  const tp = (x: number, z: number, yaw: number, pitch = -0.08) => p.evaluate(`window.__drive.footTp(${x}, ${z}, ${yaw}, ${pitch})`)
  for (const key of SHOTS) {
    const f = pre.get(key); if (!f) { ok(false, `${key}: a pad to shoot`); continue }
    // from the street ~6 m out along the walker's way in (front, or a side for a sunk pad), facing the pad's middle (the desk)
    const cx = f.at.x + f.approach.dx * 6, cz = f.at.z + f.approach.dz * 6
    await tp(cx, cz, yawTo(f.x - cx, f.z - cz), -0.16); await sleep(4000)
    await p.screenshot({ path: `${out}/${key.replace(/[:]/g, '-')}-${tag}.jpg`, quality: 80 })
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `M486: ${fails} FAIL` : 'M486: ALL PASS')
process.exit(fails ? 1 : 0)
