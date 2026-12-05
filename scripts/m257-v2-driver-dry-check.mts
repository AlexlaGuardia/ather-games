// M257 v2 s2 (magi-M257driver, 12-05): DRY RUN of the real-GPU probe driver (scripts/m257-v2-probe-drive.mjs) against prod, so the
// next unattended run is valid or aborts loudly. EliteDesk only (it renders the Wilds): tools/edesk-check.sh scripts/m257-v2-driver-dry-check.mts
// One headless Chrome (puppeteer-core launch, CDP on a fixed port) is the driver's ONE window; the driver itself is run as a child
// (plain node, M257_PORTS=<port> M257_DRY=1: load v2, guard, tp to Greg, guard, exit). Headless Chrome reports visibilityState=visible.
// PASS = 1 visible run: driver exit 0, GUARD OK at 'v2 loaded' + 'dry at Greg', and the sample there has position (x/z non-null,
//          its source named), JS heap and live GL texture/buffer/program counts non-null and > 0, ground built > 0;
//        2 hidden run (document.visibilityState / document.hidden overridden to hidden on every new document = a SIMULATED occluded
//          window, the 12-04 run's state): driver exits 3 with `ABORT [v2 loaded] A: visibilityState=hidden` and no GUARD OK.
//   npx tsx scripts/m257-v2-driver-dry-check.mts [--port 9333] [--q '&wilds1=1']
import puppeteer from 'puppeteer-core'
import { spawnSync } from 'child_process'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const PORT = flag('--port', '9333'), Q = flag('--q', '')
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', defaultViewport: { width: 1280, height: 800 },
  args: [`--remote-debugging-port=${PORT}`, '--window-size=1280,800', '--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] })
const page = (await br.pages())[0] ?? await br.newPage()
const drive = (tag: string) => {
  const r = spawnSync(process.execPath, ['scripts/m257-v2-probe-drive.mjs'], { env: { ...process.env, M257_PORTS: PORT, M257_DRY: '1', M257_DRY_Q: Q }, encoding: 'utf8', timeout: 600000 })
  const out = (r.stdout ?? '') + (r.stderr ?? '')
  console.log(`--- driver (${tag}) exit ${r.status}${r.signal ? ' signal ' + r.signal : ''}`); console.log(out.trim().split('\n').map(l => '  | ' + l.slice(0, 400)).join('\n'))
  return { code: r.status, out }
}
try {
  // 1: visible (headless)
  const v = drive('visible')
  ok(v.code === 0 && /DRY OK/.test(v.out), 'visible: driver finished the dry run (exit 0, DRY OK)')
  ok(/GUARD OK \[v2 loaded\]/.test(v.out) && /GUARD OK \[dry at Greg\]/.test(v.out), 'visible: guard passed before both sampling points')
  const line = v.out.split('\n').find(l => l.includes('[dry at Greg guard] A')), s = line ? JSON.parse(line.slice(line.indexOf('{'))) : null
  ok(s?.vis === 'visible', `visible: page reports visibilityState=${s?.vis}`)
  ok(s && s.x !== null && s.z !== null && s.pos, `visible: position non-null x=${s?.x} z=${s?.z} via ${s?.pos} (state keys ${s?.stateKeys})`)
  ok(s && s.heap > 0 && s.glTex > 0 && s.glBuf > 0 && s.glProg > 0, `visible: memory fields non-null heap=${s?.heap} MB glTex=${s?.glTex} glBuf=${s?.glBuf} glProg=${s?.glProg} calls=${s?.calls}`)
  ok(s && s.ground > 0, `visible: ground built ${s?.ground} (pending ${s?.pend}), zone ${s?.zone}`)
  // 2: simulated hidden (the 12-04 unattended state)
  await page.evaluateOnNewDocument(`Object.defineProperty(Document.prototype, 'visibilityState', { get: () => 'hidden', configurable: true }); Object.defineProperty(Document.prototype, 'hidden', { get: () => true, configurable: true })`)
  const h = drive('hidden (simulated)')
  ok(h.code === 3 && /ABORT \[v2 loaded\] A: visibilityState=hidden/.test(h.out), 'hidden: driver ABORTS at the first guard, exit 3, naming visibilityState=hidden')
  ok(!/GUARD OK/.test(h.out) && !/DRY OK/.test(h.out), 'hidden: no phase sampled past the guard')
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
