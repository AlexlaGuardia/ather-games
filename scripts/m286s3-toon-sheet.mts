// ── BETA M286 s3: ONE MATERIAL STYLE, the before / after SHEET (shared/toon-world.ts, owner-only ?toon=1) ─────────────────────
// Same camera, flag off | on, at hours 9 / 13 / 19, in four places: the garden (keeper's own plot), the Glade, a Wilds meadow and
// a generated settlement (wildsAt). Asserts:
//   1. off: no toon pass (window.__toonWorld absent or off); on (owner): the pass ran and swapped (twins > 0) in every place
//   2. a NON-owner page with ?toon=1 gets nothing (players unchanged)
//   3. 0 page errors and 0 shader compile errors both ways
//   4. the Backquote gauge (M283) both ways at hour 13 in each place: tris the same (materials only), calls within jitter
// Writes <out>/<zone>-h<hour>-<off|on>.png and <out>/sheet.jpg (the grid), prints the gauge table.
//   OWNER_KEY=... npx tsx scripts/m286s3-toon-sheet.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--hours 9,13,19] [--out dir] [--b64 1]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m286s3-toon'), gl = flag('--gl', 'd3d12')
const HOURS = flag('--hours', '9,13,19').split(',').map(Number), B64 = flag('--b64', '0') === '1', VW = 1280, VH = 800
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
if (!KEY) { console.log('FAIL needs OWNER_KEY (the flag is owner-only)'); process.exit(1) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []; const shaderErrs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
// the settlement: the first generated one with a few lots (m117's pick), stood 22 m off its centre looking in
const net = JSON.parse(readFileSync(WILDS_DIR + 'network-s1.json', 'utf8')) as { settlements: { id: string; name: string; x: number; z: number }[] }
const ST = net.settlements.find(s => s.id !== 'moonwell')!
const MEADOW = { x: -330, z: 1520 }   // w0_2 meadow (m272-gems' landing). Not (-300,300): that tile is named first-wilds, wildsAt reads w0_0
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
type G = { calls: number; tris: number; fps: number }
const READ: Record<string, G> = {}
const ZONES = ['garden', 'glade', 'meadow', 'settlement'] as const

async function newPage(tag: string, owner: boolean, seedKey: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  p.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram|program not valid|THREE\.WebGL/i.test(m.text())) shaderErrs.push(`${tag}: ${m.text().slice(0, 240)}`) })
  await p.setViewport({ width: VW, height: VH })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((tut: unknown, k: string) => {
    if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
  }, TUT, seedKey)
  if (owner) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  return p
}
const toonProbe = (p: Page) => p.evaluate(() => JSON.parse(JSON.stringify((window as any).__toonWorld ?? null))) as Promise<{ on: boolean; twins: number; swapped: number; kinds: Record<string, number> } | null>
const gauge = (p: Page) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
async function readGauge(p: Page, key: string) {
  await p.keyboard.press('Backquote')
  const on = await until(async () => ((await gauge(p))?.calls ?? 0) > 0, 30000)
  await sleep(2500); const s: G[] = []
  for (let t = 0; t < 8; t++) { await sleep(1000); const g = await gauge(p); if (g?.calls) s.push(g) }
  const r = { fps: med(s.map(x => x.fps)), calls: med(s.map(x => x.calls)), tris: med(s.map(x => x.tris)) }; READ[key] = r
  console.log(`  READING ${key} [${gl}]: calls ${r.calls} tris ${r.tris} fps ${r.fps.toFixed(1)}${on ? '' : ' (gauge never came on)'}`)
  await p.keyboard.press('Backquote'); await sleep(800)
}

async function shoot(p: Page, zone: string, hour: number, toon: boolean) {
  const tag = `${zone}-h${hour}-${toon ? 'on' : 'off'}`
  await sleep(toon ? 3000 : 2000)   // a toon pass runs twice a second: let it catch what just streamed in
  const pr = await toonProbe(p)
  if (toon) ok(!!pr?.on && pr.twins > 0, `${tag}: toon pass on (${pr ? `${pr.twins} twins ${JSON.stringify(pr.kinds)}` : 'no probe'})`)
  else ok(!pr?.on, `${tag}: no toon pass (players' look)`)
  await p.screenshot({ path: `${out}/${tag}.png` })
  if (hour === 13) await readGauge(p, `${zone}-${toon ? 'on' : 'off'}`)
}

async function run(hour: number, toon: boolean) {
  const tag = `h${hour}-${toon ? 'on' : 'off'}`, q = `hour=${hour}&tune=1${toon ? '&toon=1' : ''}`
  const p = await newPage(tag, true, `m286s3-${tag}`)
  try {
    await p.goto(`${url}/shimmer/open/ather?spine=0&${q}&home=1`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
    await dismissStartCard(p, 30000).catch(() => false)
    if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'plot'), 60000), `${tag}: on the keeper's own plot`)
    await sleep(4000)
    // garden: the spawn, its own heading, a touch down (the m286s2 frame)
    await p.evaluate(() => { const a = (window as any).__ather; a.look?.(a.state().yaw, -0.22) })
    await shoot(p, 'garden', hour, toon)
    // Glade: a fixed spot inside the gate, looking in
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'glade'), 120000), `${tag}: in the Glade`)
    await sleep(6000)
    // just inside the gate (m117's spot), turned away from it: looking into the Glade
    await p.evaluate(() => { const a = (window as any).__ather, gx = -212, gz = 212, sx = gx + 2.4, sz = gz - 0.4; a.gladeAt(sx, sz, Math.atan2(gx - sx, gz - sz)) })
    await sleep(3000); await p.evaluate(() => { const a = (window as any).__ather; a.look?.(a.state().yaw, -0.12) })
    await shoot(p, 'glade', hour, toon)
    // a Wilds meadow
    await wildsAt(p, MEADOW.x, MEADOW.z, { yaw: 0.6, pin: true, log: false })
    await sleep(5000); await p.evaluate(() => { const a = (window as any).__ather; a.look?.(0.6, -0.1) })
    await shoot(p, 'meadow', hour, toon)
    // a settlement: 22 m south-west of its centre, looking at it
    const sx = ST.x - 16, sz = ST.z + 16, yaw = Math.atan2(-(ST.x - sx), -(ST.z - sz))   // m117's facing rule
    await wildsAt(p, sx, sz, { yaw, pin: true, log: false, tol: 6 })
    await until(() => p.evaluate((id: string) => !!((window as any).__settlements?.built?.() ?? []).find((b: { id: string }) => b.id === id), ST.id), 60000)
    await sleep(6000); await p.evaluate((y: number) => { const a = (window as any).__ather; a.look?.(y, -0.08) }, yaw)
    await shoot(p, 'settlement', hour, toon)
  } catch (e) { ok(false, `${tag}: crashed ${String(e).slice(0, 300)}`) }
  await p.close()
}

async function nonOwner() {
  const p = await newPage('player', false, 'm286s3-player')
  try {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&home=1&tune=1&toon=1`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(12000)
    const pr = await toonProbe(p)
    ok(!pr?.on, `a player (not owner) with ?toon=1 gets nothing (${JSON.stringify(pr)})`)
  } catch (e) { ok(false, `player leg crashed ${String(e).slice(0, 200)}`) }
  await p.close()
}

async function sheet() {
  const cell = (f: string) => { try { return `data:image/png;base64,${readFileSync(`${out}/${f}`).toString('base64')}` } catch { return '' } }
  const W = 400, H = 250
  let html = `<html><body style="margin:0;background:#15120f;color:#eee;font:15px system-ui"><div style="padding:8px 10px;font-size:20px">M286 s3: ONE MATERIAL STYLE (?toon=1, owner only). Each pair: as shipped | toon on the folk ramp. Same camera, ${url.replace(/^https?:\/\//, '')} ${gl} 1280x800</div><table style="border-collapse:collapse"><tr><td></td>`
  for (const h of HOURS) html += `<td colspan=2 style="text-align:center;padding:4px">hour ${h}: before | after</td>`
  html += '</tr>'
  for (const z of ZONES) {
    html += `<tr><td style="padding:4px 8px;writing-mode:vertical-rl;transform:rotate(180deg)">${z}</td>`
    for (const h of HOURS) for (const t of ['off', 'on']) { const src = cell(`${z}-h${h}-${t}.png`); html += `<td style="padding:2px"><div style="width:${W}px;height:${H}px;background:#000">${src ? `<img src="${src}" width=${W} height=${H}>` : 'missing'}</div></td>` }
    html += '</tr>'
  }
  html += '</table></body></html>'
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 30 + HOURS.length * 2 * (W + 4), height: 60 + ZONES.length * (H + 4) })
  await p.setContent(html, { waitUntil: 'load' })
  await p.screenshot({ path: `${out}/sheet.jpg`, type: 'jpeg', quality: 82, fullPage: true })
  await p.close()
}

try {
  await nonOwner()
  for (const h of HOURS) { await run(h, false); await run(h, true) }
  await sheet()
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
console.log('\nGAUGE hour 13 (calls / tris / fps, median of 8 s):')
for (const z of ZONES) {
  const a = READ[`${z}-off`], b = READ[`${z}-on`]
  console.log(`  ${z.padEnd(11)} off ${a ? `${a.calls} / ${a.tris} / ${a.fps.toFixed(1)}` : '-'}   on ${b ? `${b.calls} / ${b.tris} / ${b.fps.toFixed(1)}` : '-'}`)
  // materials only: the same geometry draws. tris within 3% (scene drift: folk walk, culling), calls within 5
  ok(!!a && !!b && a.tris > 0 && Math.abs(a.tris - b.tris) <= 0.03 * a.tris && Math.abs(a.calls - b.calls) <= 5, `${z}: gauge geometry unchanged by toon (calls ${a?.calls} -> ${b?.calls}, tris ${a?.tris} -> ${b?.tris})`)
}
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
ok(shaderErrs.length === 0, `0 shader errors (${shaderErrs.length}) ${shaderErrs.slice(0, 3).join(' | ')}`)
await br.close()
if (B64) { try { console.log(`SHEET_B64_BEGIN\n${readFileSync(`${out}/sheet.jpg`).toString('base64')}\nSHEET_B64_END`) } catch { /* no sheet */ } }
writeFileSync(`${out}/gauge.json`, JSON.stringify(READ, null, 1))
console.log(`m286s3-toon-sheet: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
