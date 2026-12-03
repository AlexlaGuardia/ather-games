// M131 s2b fix (hub ask 12-03): how much of ring 1's edge (the measured rim, 76 km) lies over the void a keeper falls into (page.tsx
// voidFall: weight >= FALL_LIP; cloud voids + LOST zones, M235)? Samples the rim every 20 m at 0 / 20 / 40 m inland through the page's
// read-only __ather.voidAt. Lost zones are read off the tiles HELD, so it streams each rim tile in (wildsAt) before reading it.
// Edesk only (the Wilds). npx tsx scripts/m131-rim-void-survey.mts [--url https://ather.games] [--stream 0]
import puppeteer from 'puppeteer-core'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), streamAll = flag('--stream', '0') !== '0'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/open/ather?hour=13&rootwalkers=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.roots?.() && !!(window as any).__ather?.voidAt, { timeout: 240000 })
  const survey = () => p.evaluate(() => {
    const A = (window as any).__ather, r = A.roots(), L = r.ring.rimLen, lip = A.voidAt(0, 0).lip, held = new Set(A.wildsLoaded?.() ?? [])
    const tileOf = (x: number, z: number) => { const tx = Math.floor((x + 500) / 1000), ty = Math.floor((z + 500) / 1000); return tx === 0 && ty === 0 ? 'first-wilds' : `w${tx}_${ty}` }
    const runs: any[] = []; let cur: any = null, n = 0, bad = 0, unheld = 0
    for (let s = 0; s < L; s += 20) {
      const P = r.rimAt(s), I = r.inward(P.x, P.z); n++
      if (!held.has(tileOf(P.x, P.z))) unheld++
      const w = Math.max(...[0, 20, 40].map(k => A.voidAt(P.x + I.x * k, P.z + I.z * k).w)), over = w >= lip
      if (over) { bad++; if (!cur) cur = { s0: s, x: Math.round(P.x), z: Math.round(P.z), len: 0 }; cur.len += 20 } else if (cur) { runs.push(cur); cur = null }
    }
    if (cur) runs.push(cur)
    return { samples: n, overLip: bad, km: +(bad * 0.02).toFixed(2), pct: +(100 * bad / n).toFixed(1), unheldPct: +(100 * unheld / n).toFixed(0), runs: runs.length, longest: runs.sort((a, b) => b.len - a.len).slice(0, 12) }
  })
  console.log('as loaded: ' + JSON.stringify(await survey()))
  if (streamAll) {   // stream every rim tile in (a hop every ~900 m of rim), then read again
    const pts = await p.evaluate(() => { const r = (window as any).__ather.roots(), L = r.ring.rimLen, out: any[] = []; const seen = new Set<string>()
      for (let s = 0; s < L; s += 300) { const P = r.rimAt(s), I = r.inward(P.x, P.z), x = P.x + I.x * 30, z = P.z + I.z * 30, k = `${Math.floor((x + 500) / 1000)},${Math.floor((z + 500) / 1000)}`; if (!seen.has(k)) { seen.add(k); out.push({ x, z }) } }
      return out })
    console.log(`streaming ${pts.length} rim tiles`)
    for (const q of pts) { await wildsAt(p, q.x, q.z, { log: false, tol: 1e9, settle: 500 }).catch(e => console.log('  (skip) ' + String(e).slice(0, 120))); await sleep(200) }
    console.log('all rim tiles streamed: ' + JSON.stringify(await survey()))
  }
} finally { await br.close() }
