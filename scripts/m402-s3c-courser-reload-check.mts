// BETA M402 s3c (play, 12-04): the keeper's own courser PAST act 3, behind ?spine=1.
//   (A) a newborn on the spine (sent to the continent), then her spine save is written as ?spinejump=5 writes it (spineAt(5): no
//       courser; the owner-only param itself is not used, the EliteDesk has no owner key) -> a reload on the continent: the courser
//       is granted at the act-3 spot (Kael's yard gate, kaelCourserSpot) and she stands ON FOOT beside it
//   (B) act 4 with her courser parked elsewhere (by the Station, as act 3 leaves it) -> reload: on foot by it there
//   (C) act 6, same -> reload: on foot by it; it stays where she parked it (no re-grant)
//   (D) act 3 behaviour unchanged is covered by m402-s3-courser-check; no flag by the spine walk + m350
//   npx tsx scripts/m402-s3c-courser-reload-check.mts [--url https://ather.games] [--out docs/looks/m402-s3c-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { shipyardSites, KAEL_SHIPYARD } from '../src/app/shimmer/open/business/shipyards'
import { plotToWorld, PLOT } from '../src/app/shimmer/open/business/shipyard-plots'
import { spineAt } from '../src/app/shimmer/open/shared/spine'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m402-s3c-2026-12-04'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(600) } return false }
const errs: string[] = []
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const site = shipyardSites(R).find(q => q.key === KAEL_SHIPYARD)!
const gate = plotToWorld(site.plot.frame, 0, -PLOT / 2 - 12)   // kaelCourserSpot's x/z (its yaw faces the Station)
const station = doorsCached(R, 'rune-hold').find(d => d.key === 'front:station')!
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => false)
  const tapText = (re: RegExp) => p.evaluate((src: string) => { const r = new RegExp(src); const el = [...document.querySelectorAll('button,[role=button],div')].find(e => r.test((e as HTMLElement).innerText?.trim() ?? '')) as HTMLElement | undefined; el?.click(); return !!el }, re.source)
  if (await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)) {
    await tapText(/^BE BORN/)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  }
  ok(await poll(async () => /\/shimmer\/open\/continent/.test(p.url()), 120000), `newborn on the spine is sent to the continent (${p.url()})`)
  await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
  const S = () => p.evaluate(() => (window as any).__spine?.state())
  const seat = () => p.evaluate(() => { const s = (window as any).__drive.state(); const f = (window as any).__drive.foot(); return { x: s.x, z: s.z, mode: f.mode, px: f.px, pz: f.pz } })
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}` }) } catch { /* slow frame */ } }
  /** write the spine save (the keeper's own key, found from the live one) and reload the continent with no ?at= */
  const writeAndReload = async (spine: unknown) => {
    const k = await p.evaluate((sp: string) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.endsWith('open.spine.v1')) { localStorage.setItem(k, sp); return k } } return null }, JSON.stringify(spine))
    await p.evaluate(() => sessionStorage.removeItem('open.spine.wheel'))
    await p.goto(`${url}/shimmer/open/continent?hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive && !!(window as any).__spine?.state(), { timeout: 240000 }).catch(() => {})
    await sleep(4000)
    return k
  }
  const near = (a: { x: number; z: number }, b: { x: number; z: number }, d: number) => Math.hypot(a.x - b.x, a.z - b.z) < d
  // (A) as ?spinejump=5 writes it
  const j5 = spineAt(5)
  ok(j5.courser === null, 'spineAt(5) (what ?spinejump=5 writes) has no courser')
  ok(!!(await writeAndReload(j5)), 'the spine save key found + written')
  const a = await S(), sa = await seat()
  ok(a?.act === 5 && !!a?.courser && near(a.courser, gate, 0.5), `(A) act 5 jump: the courser is granted at the act-3 spot (Kael's gate) (${JSON.stringify(a?.courser)} vs ${JSON.stringify(gate)})`)
  ok(sa.mode === 'foot' && !!a?.courser && near(sa, a.courser, 2) && near({ x: sa.px, z: sa.pz }, a.courser, 6), `(A) reload: on foot beside her courser (${JSON.stringify(sa)})`)
  await shot('a-act5-jump-by-courser.png')
  // (B) act 4, courser parked by the Station (act 3's end)
  const sfx = Math.cos(station.b.yaw), sfz = Math.sin(station.b.yaw)
  const byStation = { x: station.at.x + sfx * 25, z: station.at.z + sfz * 25, yaw: 1.2 }
  await writeAndReload({ ...spineAt(4), courser: byStation })
  const b = await S(), sb = await seat()
  ok(b?.act === 4 && near(b.courser, byStation, 0.1), `(B) act 4: the courser kept where she parked it (${JSON.stringify(b?.courser)})`)
  ok(sb.mode === 'foot' && near(sb, byStation, 2) && near({ x: sb.px, z: sb.pz }, byStation, 6), `(B) act 4 reload: on foot by her courser, not the continent start (${JSON.stringify(sb)})`)
  await shot('b-act4-reload-by-courser.png')
  // (C) act 6
  await writeAndReload({ ...spineAt(6), courser: byStation })
  const c = await S(), sc = await seat()
  ok(c?.act === 6 && near(c.courser, byStation, 0.1), `(C) act 6: the courser kept (${JSON.stringify(c?.courser)})`)
  ok(sc.mode === 'foot' && near(sc, byStation, 2) && near({ x: sc.px, z: sc.pz }, byStation, 6), `(C) act 6 reload: on foot by her courser (${JSON.stringify(sc)})`)
  await shot('c-act6-reload-by-courser.png')
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0)
