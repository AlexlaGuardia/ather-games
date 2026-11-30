// BETA M313 s2 smoke: attach to an ALREADY RUNNING Ather.exe or chrome.exe (started with --remote-debugging-port=<port> in the
// desktop session), sign in as a dummy_ test keeper (session cookie) + the owner cookie (for the frame-time gauge), walk to the
// Wilds at Greg's waymark at 1280x800 and read the gauge. Same script for both, so the numbers compare.
//   node smoke.mjs --port 9333 --label electron --keys keys.json [--url https://ather.games] [--secs 20] [--shot out.png]
// keys.json = { "owner": "<OWNER_KEY>", "session": "<jwt>", "cookie": "<session cookie name>" } (delete it after the run).
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'
const flag = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const port = flag('--port', '9333'), label = flag('--label', 'app'), url = flag('--url', 'https://ather.games'), secs = Number(flag('--secs', '20'))
const keys = JSON.parse(readFileSync(flag('--keys', 'keys.json'), 'utf8'))
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
let fails = 0; const ok = (c, m) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const until = async (f, ms) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const med = (v) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const br = await puppeteer.connect({ browserURL: `http://127.0.0.1:${port}`, defaultViewport: null, protocolTimeout: 300000 })
const errs = []
try {
  const ver = await br.version()
  const p = (await br.pages()).find(x => !x.url().startsWith('devtools')) ?? await br.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport({ width: 1280, height: 800 })
  const host = new URL(url).hostname
  await p.setCookie({ name: 'ather_owner', value: keys.owner, domain: host, path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    { name: keys.cookie, value: keys.session, domain: host, path: '/', httpOnly: true, secure: true, sameSite: 'Lax' })
  await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await sleep(5000)   // the world may re-navigate once after load (waymark / front door)
  const me = await p.evaluate(async () => { const r = await fetch('/api/auth/session').catch(() => null); return r ? { s: r.status, j: await r.json().catch(() => null) } : null })
  console.log(`  ${label}: ${ver} · ua ${(await br.userAgent()).slice(0, 120)}`)
  console.log(`  ${label}: signed in as ${JSON.stringify(me?.j ?? me)}`)
  const gpu = await p.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return { webgl: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null, webgpu: 'gpu' in navigator } })
  console.log(`  ${label}: renderer ${gpu.webgl} · navigator.gpu ${gpu.webgpu}`)
  ok(await until(() => p.evaluate(() => window.__ather?.zone?.() === 'wilds'), 240000), `${label}: in the Wilds`)
  await sleep(6000)
  const card = () => p.evaluate(() => [...document.querySelectorAll('div')].some(d => [...d.childNodes].some(n => n.nodeType === 3 && /Click to play/i.test(n.textContent ?? ''))))
  for (let i = 0; i < 20 && await card(); i++) { await p.mouse.click(640, 480); await sleep(700) }   // scripts/lib/start-card.mts, desktop branch
  await p.keyboard.press('Backquote')
  const gauge = () => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]'); if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
  ok(await until(async () => ((await gauge())?.calls ?? 0) > 0, 30000), `${label}: the frame-time gauge reads`)
  await sleep(8000)
  const s = []; for (let i = 0; i < secs; i++) { await sleep(1000); const g = await gauge(); if (g?.calls) s.push(g) }
  console.log(`  READING ${label} wilds 1280 greg: fps ${med(s.map(x => x.fps)).toFixed(1)} (min ${Math.min(...s.map(x => x.fps)).toFixed(1)}, max ${Math.max(...s.map(x => x.fps)).toFixed(1)}) · calls ${med(s.map(x => x.calls))} · tris ${med(s.map(x => x.tris))} · ${s.length} samples`)
  const shot = flag('--shot', ''); if (shot) await p.screenshot({ path: shot })
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `${label}: 0 page errors (${errs.length}) ${errs.slice(0, 2).join(' | ')}`)
await br.disconnect()
process.exit(fails ? 1 : 0)
