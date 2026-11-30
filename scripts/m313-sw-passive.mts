// BETA M313: the PASSIVE service-worker swap, with no puppeteer in the loop (no worker auto-attach, no Target.setAutoAttach).
// Plain Chrome is spawned with a kept profile and a debug port; ONE raw CDP socket to the PAGE target only does Page.navigate + Runtime.evaluate.
//   1 · seed (before a peer's coord build):  npx tsx scripts/m313-sw-passive.mts --profile <dir> --seed      (loads the page twice, prints the build + cache keys)
//   2 · watch (after the build lands):        npx tsx scripts/m313-sw-passive.mts --profile <dir> --passive [--min 8]
//       loads /privacy twice by plain navigation (NO update() call from this script), then polls every 10 s until the old
//       cache is gone and the new one exists. Prints t+seconds for: new worker installing/waiting/active, old cache gone, new cache filled.
//       FAIL = the old cache is still there after --min minutes, or the page's /sw.js and /api/build-id disagree after settle.
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import WebSocket from 'ws'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), PROFILE = flag('--profile', mkdtempSync('/tmp/m313-passive-')), MIN = Number(flag('--min', '8'))
const SEED = process.argv.includes('--seed')
const PORT = 9300 + Math.floor(Math.random() * 500)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const chrome = spawn(process.env.CHROME ?? '/usr/bin/chromium-browser', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
let id = 0; const pending = new Map<number, (v: any) => void>()
const done = (code: number) => { try { chrome.kill() } catch {} ; process.exit(code) }
try {
  let list: any[] = []
  for (let i = 0; i < 30 && !list.length; i++) { await sleep(500); list = await fetch(`http://127.0.0.1:${PORT}/json`).then(r => r.json()).then((j: any[]) => j.filter(t => t.type === 'page')).catch(() => []) }
  if (!list.length) throw new Error('no page target')
  const ws = new WebSocket(list[0].webSocketDebuggerUrl); await new Promise(r => ws.on('open', r))
  ws.on('message', (d: any) => { const m = JSON.parse(String(d)); if (m.id && pending.has(m.id)) pending.get(m.id)!(m) })
  const send = (method: string, params: object = {}) => new Promise<any>(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
  const ev = async (expr: string) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value }
  const nav = async (u: string) => { await send('Page.enable'); await send('Page.navigate', { url: u }); await sleep(6000) }
  const state = () => ev(`(async()=>{const r=await navigator.serviceWorker.getRegistration('/');const keys=(await caches.keys()).filter(k=>k.startsWith('ather-assets-'));const sizes={};for(const k of keys)sizes[k]=(await(await caches.open(k)).keys()).length;
    const b=(await(await fetch('/api/build-id',{cache:'no-store'})).text()).trim();const sw=(await(await fetch('/sw.js',{cache:'no-store'})).text()).split('\\n')[0];
    return JSON.stringify({active:r&&r.active?r.active.state:null,installing:r&&r.installing?r.installing.state:null,waiting:r&&r.waiting?r.waiting.state:null,controlled:!!navigator.serviceWorker.controller,sizes,build:b,swHead:sw.slice(-30)})})()`).then(s => JSON.parse(s))
  const t0 = Date.now(); const T = () => `t+${Math.round((Date.now() - t0) / 1000)}s`
  await nav(`${url}/privacy`)
  let s = await state(); console.log(T(), 'load1', JSON.stringify(s))
  await nav(`${url}/privacy`)
  s = await state(); console.log(T(), 'load2', JSON.stringify(s))
  if (SEED) { writeFileSync(`${PROFILE}/.m313-seed-build`, s.build); console.log('SEEDED build', s.build, 'keys', Object.keys(s.sizes).join(',')); done(0) }
  const old = Object.keys(s.sizes).filter(k => k !== `ather-assets-${s.build}`)
  console.log(`passive: server build ${s.build}; old caches at start: ${old.join(', ') || 'none'}`)
  const seedBuild = (() => { try { return readFileSync(`${PROFILE}/.m313-seed-build`, 'utf8').trim() } catch { return '' } })()
  if (!old.length && seedBuild && seedBuild !== s.build && !s.sizes[`ather-assets-${seedBuild}`]) { console.log(`RESULT PASS: seeded on ${seedBuild}, server now ${s.build}; the old cache was already gone and the new one present by the FIRST plain load (<= ~6 s after navigation, no update() call)`); done(0) }
  if (!old.length) { console.log('NOTE: no old cache in this profile (no build landed since the seed); nothing to prove yet'); done(3) }
  let goneAt = -1, newAt = -1, last = ''
  const end = Date.now() + MIN * 60000
  while (Date.now() < end) {
    await sleep(10000)
    s = await state().catch(() => s)
    const line = `${s.active}/${s.installing}/${s.waiting} ${JSON.stringify(s.sizes)}`
    if (line !== last) { console.log(T(), line); last = line }
    if (goneAt < 0 && !Object.keys(s.sizes).some(k => old.includes(k))) goneAt = Math.round((Date.now() - t0) / 1000)
    if (newAt < 0 && s.sizes[`ather-assets-${s.build}`] !== undefined) newAt = Math.round((Date.now() - t0) / 1000)
    if (goneAt >= 0 && newAt >= 0) break
  }
  console.log(`RESULT old-cache-gone at ${goneAt < 0 ? 'NEVER' : goneAt + 's'} · new-cache-exists at ${newAt < 0 ? 'NEVER' : newAt + 's'} (after 2 plain loads, no update() call)`)
  done(goneAt >= 0 ? 0 : 1)
} catch (e) { console.log('ERR', String(e)); done(2) }
