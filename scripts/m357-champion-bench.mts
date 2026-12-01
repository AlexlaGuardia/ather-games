// BETA M357 model s1: the reworked champion off its bench (/shimmer/dev/champion), A / B / C, rooted + torn free, day + night
// (the night shot from a keeper's stance, looking up: the sky-blot read). Desktop only (M305).
//   OWNER_KEY=... npx tsx scripts/m357-champion-bench.mts --url http://localhost:3202 [--out docs/looks/m357-2026-12-01]
import puppeteer from 'puppeteer-core'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'http://localhost:3202'), out = flag('--out', 'docs/looks/m357-2026-12-01'), only = flag('--only', '')
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let fails = 0
try {
  const p = await br.newPage(); p.on('pageerror', e => { fails++; console.log('pageerror', String(e).slice(0, 200)) })
  const KEY = process.env.OWNER_KEY
  if (KEY) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }).catch(() => {})
  await p.setViewport({ width: 900, height: 760 })
  const shot = async (name: string, q: string) => { if (only && !name.includes(only)) return
    await p.goto(`${url}/shimmer/dev/champion?${q}`, { waitUntil: 'domcontentloaded', timeout: 240000 })
    await p.waitForFunction(() => (window as any).__champBench?.calls() > 0, { timeout: 180000 }); await new Promise(r => setTimeout(r, 1500))
    const r = await p.evaluate(() => ({ calls: (window as any).__champBench.calls(), tris: (window as any).__champBench.tris() }))
    console.log(name, 'calls', r.calls, 'champion tris', r.tris); if (!(r.tris > 0)) fails++
    await p.screenshot({ path: `${out}/${name}.png` as `${string}.png` }) }
  for (const v of ['A', 'B', 'C']) {
    await shot(`${v}-rooted-day`, `v=${v}&turn=-25`)
    await shot(`${v}-rooted-side`, `v=${v}&turn=-90`)
    await shot(`${v}-free-day`, `v=${v}&pose=free&turn=-60`)
    await shot(`${v}-night-eye`, `v=${v}&time=night&cam=eye&turn=15`)
  }
} finally { await br.close() }
process.exit(fails ? 1 : 0)
