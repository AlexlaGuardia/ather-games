// ── BETA M361 MEASURE (report only, no speed assert): how many Hollows the Wilds holds AS IT IS NOW (Alex 12-01). Non-owner.
// One page per N at /shimmer/open/ather?hour=13&waymark=greg&hollowtest=N (N=0 = no flag = today's strays), 1280x800 desktop.
// Two conditions on the same page: STILL (keeper stands, the Hollows close in) then FIGHT (real R to draw, real mouse held, aimed
// at the nearest by __ather.look). Per condition: rAF interval p50/p95 (the frame), rAF JS ms p50/p95 (everything the main thread
// does in the frame, three.js's render submit included), the Hollows' own sim+AI ms (stepCombat, timed in-page under the flag),
// GL draw calls + vertices per frame, JS heap + renderer/GPU process RSS at start and end (a climb = a leak).
// Real GPU = the EliteDesk with --gl d3d12 (mesa d3d12 over /dev/dxg = Intel UHD 630). SwiftShader: counts valid, frame RATE not.
//   tools/edesk-check.sh scripts/m361-hollow-stress.mts --gl d3d12 --n 48 [--secs 20] [--url https://ather.games]
// FAIL only when the page cannot be measured (no Wilds, the flag did not hold N, page errors); the numbers are the report.
import puppeteer from 'puppeteer-core'
import { readFileSync, readdirSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), secs = Number(flag('--secs', '20'))
const Ns = flag('--n', '12').split(',').map(Number)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
// RSS (MB) of the browser's renderer + GPU processes, from /proc (children of the launched browser)
function procMB(root: number): { renderer: number; gpu: number } {
  const kids = new Map<number, number[]>(), cmd = new Map<number, string>(), rss = new Map<number, number>()
  for (const d of readdirSync('/proc')) { if (!/^\d+$/.test(d)) continue
    try { const st = readFileSync(`/proc/${d}/stat`, 'utf8'), pp = Number(st.slice(st.lastIndexOf(')') + 2).split(' ')[1])
      kids.set(pp, [...(kids.get(pp) ?? []), +d]); cmd.set(+d, readFileSync(`/proc/${d}/cmdline`, 'utf8'))
      const m = readFileSync(`/proc/${d}/status`, 'utf8').match(/VmRSS:\s+(\d+)/); rss.set(+d, m ? +m[1] / 1024 : 0) } catch { /* gone */ } }
  const all: number[] = [], q = [root]; while (q.length) { const x = q.pop()!; for (const k of kids.get(x) ?? []) { all.push(k); q.push(k) } }
  let renderer = 0, gpu = 0
  for (const k of all) { const c = cmd.get(k) ?? ''; if (c.includes('--type=renderer')) renderer += rss.get(k) ?? 0; else if (c.includes('--type=gpu-process')) gpu += rss.get(k) ?? 0 }
  return { renderer: Math.round(renderer), gpu: Math.round(gpu) }
}
const rows: string[] = [], errs: string[] = []
let failed = false
for (const N of Ns) {
  const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--enable-precise-memory-info', ...glArgs] })
  try {
    const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(`N=${N} ${String(e).slice(0, 200)}`))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument(() => {
      localStorage.setItem('ather:shimmer:birthRune', 'star')
      const s = { calls: 0, verts: 0, on: false, f: [] as { calls: number; verts: number; js: number; dt: number }[], last: 0 }
      ;(window as any).__m361 = s
      for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
        const P = C.prototype as any
        for (const [name, vi, ii] of [['drawElements', 1, -1], ['drawArrays', 2, -1], ['drawElementsInstanced', 1, 4], ['drawArraysInstanced', 2, 3]] as const) {
          const f = P[name]; if (!f) continue
          P[name] = function (...a: number[]) { s.calls++; s.verts += a[vi] * (ii >= 0 ? a[ii] : 1); return f.apply(this, a) }
        }
      }
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (cb: FrameRequestCallback) => raf((t) => {
        const t0 = performance.now(); cb(t); const js = performance.now() - t0
        if (s.calls) { if (s.on) s.f.push({ calls: s.calls, verts: s.verts, js, dt: s.last ? t0 - s.last : 0 }); s.last = t0 }
        s.calls = 0; s.verts = 0
      })
    })
    const q = N ? `&hollowtest=${N}` : ''
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds', { timeout: 240000 })
    const renderer = await p.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2')!, e = c.getExtension('WEBGL_debug_renderer_info'); return e ? String(c.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '?' })
    const nudge = () => p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', code: 'F13' }))).catch(() => {})   // keeps idle mode off
    // wait for the ring to fill (the top-up runs every 1.5 s once settled)
    const t0 = Date.now(); let have = 0
    while (Date.now() - t0 < 90000) { await nudge(); have = await p.evaluate(() => (window as any).__ather?.combat?.()?.hollows?.length ?? 0); if (!N || have >= N) break; await sleep(1500) }
    if (N && have < N) { failed = true; errs.push(`N=${N}: only ${have} Hollows after 90 s`) }
    await sleep(6000)
    const mem = async () => ({ heap: await p.evaluate(() => Math.round(((performance as any).memory?.usedJSHeapSize ?? 0) / 1048576)), ...procMB(br.process()!.pid!) })
    const measure = async (label: string, fight: boolean) => {
      await p.evaluate(() => { const s = (window as any).__m361; s.f = []; s.on = true })
      const m0 = await mem(), sp0 = N ? (await p.evaluate(() => (window as any).__ather.hollowTest().spawned)) : 0
      const tEnd = Date.now() + secs * 1000; let shots = 0
      const ammo0 = await p.evaluate(() => (window as any).__ather.combat().keeper.ammo)
      if (fight) await p.mouse.down()
      while (Date.now() < tEnd) {
        await nudge()
        if (fight) {
          const aim = await p.evaluate(() => { const A = (window as any).__ather, st = A.state(), hs = A.combat().hollows as { x: number; y: number; z: number }[]
            let b: { x: number; y: number; z: number } | null = null, bd = 1e9
            for (const h of hs) { const d = Math.hypot(h.x - st.px, h.z - st.pz); if (d < bd) { bd = d; b = h } }
            if (!b) return null
            const dx = b.x - st.px, dz = b.z - st.pz, dy = b.y + 0.9 - (st.py + 1.6)
            A.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))); return Math.round(bd)
          })
          void aim
          const k = await p.evaluate(() => (window as any).__ather.combat().keeper as { ammo: number; reloading: number })
          if (k.ammo <= 0 && k.reloading <= 0) { await p.keyboard.press('KeyE'); }
          shots++
        }
        await sleep(300)
      }
      if (fight) await p.mouse.up()
      await p.evaluate(() => { (window as any).__m361.on = false })
      const m1 = await mem()
      const r = await p.evaluate(() => {
        const f = (window as any).__m361.f as { calls: number; verts: number; js: number; dt: number }[]
        const pc = (k: 'calls' | 'verts' | 'js' | 'dt', q: number) => { const v = f.map(x => x[k]).filter(x => x > 0).sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.floor(q * v.length))] ?? 0 }
        const ht = (window as any).__ather.hollowTest?.() ?? null
        return { n: f.length, dt50: pc('dt', 0.5), dt95: pc('dt', 0.95), js50: pc('js', 0.5), js95: pc('js', 0.95), calls: pc('calls', 0.5), verts: pc('verts', 0.5), ht, live: (window as any).__ather.combat().hollows.length }
      })
      const killed = N ? (r.ht?.spawned ?? 0) - sp0 : 0
      const ammo1 = await p.evaluate(() => (window as any).__ather.combat().keeper.ammo)
      const line = `N=${String(N).padStart(3)} ${label.padEnd(5)} | frame p50 ${r.dt50.toFixed(1)} p95 ${r.dt95.toFixed(1)} ms | rAF JS p50 ${r.js50.toFixed(1)} p95 ${r.js95.toFixed(1)} ms | Hollow sim p50 ${r.ht?.simP50 ?? '-'} p95 ${r.ht?.simP95 ?? '-'} ms | calls ${r.calls} verts ${Math.round(r.verts / 1000)}k | live ${r.live} refilled ${killed} | heap ${m0.heap}->${m1.heap} MB renderer ${m0.renderer}->${m1.renderer} MB gpu-proc ${m0.gpu}->${m1.gpu} MB | ${r.n} frames${fight ? ` ammo ${ammo0}->${ammo1}` : ''}`
      console.log(line); rows.push(line)
    }
    console.log(`renderer: ${renderer}`)
    await measure('still', false)
    if (N) {   // the fight: draw (real R), lock (a click), hold the trigger
      const cv = await p.$('canvas'), bx = await cv?.boundingBox(); if (bx) await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2)
      await sleep(500); for (let t = 0; t < 3; t++) { await p.keyboard.down('KeyR'); await sleep(120); await p.keyboard.up('KeyR'); await sleep(900); const k = await p.evaluate(() => (window as any).__ather.stance?.()?.kind); if (k && k !== 'stowed') break }
      await measure('fight', true)
    }
  } catch (e) { failed = true; errs.push(`N=${N} threw ${String(e).slice(0, 300)}`) } finally { await br.close() }
}
console.log('── M361 table'); for (const r of rows) console.log(r)
if (errs.length) console.log('errors:', JSON.stringify(errs.slice(0, 8), null, 1))
console.log(failed ? 'FAIL: a step could not be measured' : 'PASS (report only)')
process.exit(failed ? 1 : 0)
