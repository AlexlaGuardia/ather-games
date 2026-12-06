// ── P1 11-30: a FAILED cluster poll (a deploy's restart 502) must not walk a keeper home from the Wilds ────────────────────────
// Guest at 1280, in through Greg's waymark. /api/cluster is intercepted: a 2-keeper cluster, then a 502 (the restart window), then
// the same cluster again (polls every 30 s). Pre-fix the hook read the 502 as "no cluster" and the next read as a GAIN, so the
// M262 merge sent the keeper home (a guest with no garden = the Glade). Pass = still in the Wilds after both flips.
//   tools/edesk-check.sh scripts/wilds-cluster-flicker-check.mts --gl d3d12
import puppeteer from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const view = { cluster: { cluster_id: 'c_check', folded_by: 'u_a', name: null, offers: [], members: [
  { user_id: 'u_a', username: 'checka', quarter: 'nw', seed: 1, tier: 0 }, { user_id: 'u_b', username: 'checkb', quarter: 'ne', seed: 2, tier: 0 }] }, quarter: null, invites: [], asked: [] }
let mode: 'ok' | 'fail' = 'ok', served = { ok: 0, fail: 0 }
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  await p.setRequestInterception(true)
  p.on('request', r => {
    if (new URL(r.url()).pathname === '/api/cluster' && r.method() === 'GET') {
      served[mode]++
      return mode === 'fail' ? r.respond({ status: 502, contentType: 'text/html', body: 'Bad gateway' }) : r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(view) })
    }
    r.continue()
  })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&grass=off`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds (guest, cluster of 2 served)')
  await sleep(4000); await dismissStartCard(p, 30000).catch(() => false)
  const zone = () => p.evaluate(() => (window as any).__ather?.zone?.())
  // the restart window: fail every poll for 35 s (>= one 30 s poll), then answer again for 70 s
  mode = 'fail'; const t0 = Date.now(); while (Date.now() - t0 < 35000) { await sleep(2000) }
  console.log(`  after the 502 window: zone ${await zone()} · served ${JSON.stringify(served)}`)
  mode = 'ok'; let left = ''
  const t1 = Date.now(); while (Date.now() - t1 < 70000) { await sleep(2000); const z = await zone(); if (z !== 'wilds') { left = `${z} at +${((Date.now() - t1) / 1000).toFixed(0)} s`; break } }
  console.log(`  served ${JSON.stringify(served)}`)
  ok(served.fail >= 1 && served.ok >= 2, `the poll saw the cluster, a 502, then the cluster again (${JSON.stringify(served)})`)
  ok(!left, `a failed cluster poll does not walk the keeper home (${left ? 'LEFT the Wilds for the ' + left : 'stayed in the Wilds'})`)
} catch (e) { fails.push('crash: ' + String(e).slice(0, 300)); console.log('  CRASH', e) }
await br.close()
console.log(`\n${pass} ok · ${fails.length} fail`); for (const f of fails) console.log('  ✗', f)
process.exit(fails.length ? 1 : 0)
