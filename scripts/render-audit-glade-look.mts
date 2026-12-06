// ── RENDER-AUDIT NIGHT CHORE (play, 12-04): the Glade draws as before ─────────────────────────────────────────────────────
// The chore moved moglin-figure / wend-look / keeper-bodies constructions into shared consts + named helpers (same params) and
// gave rinning-fx scratch vectors. Nothing should LOOK different. A fresh guest keeper at 1280x800 arrives in the Glade; shots:
// the arrival view, then set down beside each Moglin folk (facing it). Run before and after the build with --out <dir> and
// compare the shots. PASS = in the Glade, Moglin folk listed, every shot taken, 0 page errors.
//   npx tsx scripts/render-audit-glade-look.mts [--url https://ather.games] [--out /tmp/ra-look]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/ra-look')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
type W = any
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errs: string[] = []
try {
  const g = await (await br.createBrowserContext()).newPage(); g.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await g.setViewport({ width: 1280, height: 800 }); await g.evaluateOnNewDocument('window.__name = (f) => f')
  await g.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await g.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await g.waitForFunction(() => typeof (window as W).__ather?.travel === 'function', { timeout: 240000 })
  for (let i = 0; i < 40 && !(await g.evaluate(() => (window as W).__ather?.zone?.() === 'glade')); i++) { await g.evaluate(() => (window as W).__ather.travel({ kind: 'glade' })); await sleep(4000) }
  ok(await g.evaluate(() => (window as W).__ather?.zone?.() === 'glade'), 'in the Glade')
  await sleep(8000); await dismissStartCard(g, 20000).catch(() => false); await sleep(1500)
  await g.screenshot({ path: `${out}/0-arrival.png` })
  const folk = await g.evaluate(() => ((window as W).__glade?.folk ?? []).map((f: any) => ({ id: String(f.id), x: f.x, z: f.z }))) as { id: string; x: number; z: number }[]
  const keepers = await g.evaluate(() => ((window as W).__glade?.keepers ?? []).map((f: any) => ({ id: String(f.id), x: f.x, z: f.z }))) as { id: string; x: number; z: number }[]
  console.log(`  folk: ${folk.map(f => f.id).join(', ')}`); console.log(`  keepers: ${keepers.map(f => f.id).join(', ')}`)
  ok(folk.length > 0, `the Glade lists its folk (${folk.length})`)
  let n = 1
  for (const t of [...folk, ...keepers].slice(0, 6)) {
    const x = t.x, z = t.z + 2.2
    await g.evaluate((a: number, b: number, y: number) => (window as W).__ather.gladeAt(a, b, y), x, z, Math.atan2(-(t.x - x), -(t.z - z)))
    await sleep(3500)
    await g.screenshot({ path: `${out}/${n++}-${t.id.split(':').pop()}.png` })
  }
  ok(n > 1, `shots beside ${n - 1} of them`)
} finally { await br.close() }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
console.log(fails ? `FAIL ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0)
