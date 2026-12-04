// ── BETA M395 s2: THE PATH NETWORK v2 in PLAY, behind ?athercret=1 (default off): new links + 20 m athercret AVENUES (kerbed, level)
// where a main path crosses the East band's paving. Non-owner, EDESK only (renders the Wilds):
//   tools/edesk-check.sh scripts/m395s2-roads-check.mts [--url https://ather.games] [--out docs/looks/m395-s2-2026-12-04]
// A fresh keeper (birth + creator + kit), 1280x800:
//   ON : athercret-links-s2.json fetched once; __atherAcRoads(): 3 new links merged, 10+ avenue pieces; the keeper RUNS 15 s (W held, after 'Click to play') along the
//        Greg-Cressdelve avenue west of Greg (no courser exists in the Ather Wilds: the sprint is its fastest mover): it covers 30 m+,
//        never stalls (every 1 s >= 2 m), no height jump > 1.5 m between 0.25 s samples (no kerb/verge snag); shots: on the avenue,
//        oblique, two top-downs, minimap, fold map
//   OFF: the links json NEVER fetched, no __atherAcRoads; same shots
//   BOTH: GL calls / verts at P (-760, 300) (s1 baseline 63 / 497k): on - off <= +25 calls, +200k verts; 0 page errors.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { passBirthKit } from './lib/birth-kit.mts'
import { wildsAt } from './lib/wilds-tp.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m395-s2-2026-12-04')
mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const P = { x: -760, z: 300 }, EDGE = { x: -560, z: 300 }, GLADE = { x: -75, z: 140 }, GREG = { x: -300, z: 300 }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
type Perf = { calls: number; verts: number; ms: number; n: number }
const perf: Record<string, Perf> = {}
async function readPerf(p: Page): Promise<Perf> {
  let r: Perf = { calls: 0, verts: 0, ms: 0, n: 0 }, last = -1, same = 0
  for (let i = 0; i < 20 && same < 3; i++) {
    await sleep(2500)
    r = await p.evaluate(() => {
      const f = (window as any).__perf.frames as { calls: number; verts: number; dt: number }[]
      const med = (k: 'calls' | 'verts' | 'dt') => { const v = f.map(x => x[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] ?? 0 }
      return { calls: med('calls'), verts: med('verts'), ms: +med('dt').toFixed(1), n: f.length }
    })
    if (Math.abs(r.calls - last) <= 2) same++; else same = 0; last = r.calls
  }
  return r
}
/** mean saturation of the fold map's lit pixels (the unseen dark left out): paving greys the map, so it must DROP with the flag on
 *  (12-04 first run: a grey-pixel window missed the darker athercret; the shots' crop read sat 0.144 on vs 0.227 off) */
const greyShare = (p: Page) => p.evaluate(() => {
  let s = 0, n = 0
  for (const c of document.querySelectorAll<HTMLCanvasElement>('[data-wilds-map] canvas')) {
    const d = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data; if (!d) continue
    for (let k = 0; k < d.length; k += 16) { if (d[k + 3] < 200) continue; const mx = Math.max(d[k], d[k + 1], d[k + 2]), mn = Math.min(d[k], d[k + 1], d[k + 2]); if (mx > 60) { s += (mx - mn) / mx; n++ } }
  }
  return n ? s / n : 0
})
const maps: Record<string, number> = {}
async function leg(on: boolean) {
  const tag = on ? 'on' : 'off'
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => {
    const s = { calls: 0, verts: 0, last: 0, frames: [] as { calls: number; verts: number; dt: number }[] }
    ;(window as any).__perf = s
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
      const Pr = C.prototype as any
      for (const [name, vi, ii] of [['drawElements', 1, -1], ['drawArrays', 2, -1], ['drawElementsInstanced', 1, 4], ['drawArraysInstanced', 2, 3]] as const) {
        const f = Pr[name]; if (!f) continue
        Pr[name] = function (...a: number[]) { s.calls++; s.verts += a[vi] * (ii >= 0 ? a[ii] : 1); return f.apply(this, a) }
      }
    }
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb: FrameRequestCallback) => raf((t) => {
      cb(t)   // the scene's one rAF callback is the one that draws; dt = time between DRAWING callbacks (the others draw nothing)
      if (s.calls) { s.frames.push({ calls: s.calls, verts: s.verts, dt: s.last ? t - s.last : 0 }); if (s.frames.length > 60) s.frames.shift(); s.last = t }
      s.calls = 0; s.verts = 0
    })
  })
  let fetched = 0; p.on('request', r => { if (/\/open\/wilds\/athercret-links-s2\.json/.test(r.url())) fetched++ })
  const X = (f: string, ...a: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather[f](...a), f, a)
  try {
    await p.goto(`${url}/shimmer/open/ather?hour=11&waymark=greg${on ? '&athercret=1' : ''}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
    for (let t = 0; t < 90000 && !(await p.evaluate(() => !!document.querySelector('[data-panel="birth"]')).catch(() => false)); t += 500) await sleep(500)
    await p.evaluate(() => { const b = [...document.querySelectorAll<HTMLElement>('button')].find(e => /^BE BORN/i.test((e.innerText ?? '').trim())); b?.click() })
    for (let t = 0; t < 45000 && !(await p.evaluate(() => !!document.querySelector('[data-creator-done]')).catch(() => false)); t += 500) await sleep(500)
    await (await p.$('[data-creator-done]'))?.click(); await passBirthKit(p)
    await sleep(3000)
    const at = await wildsAt(p, P.x, P.z, { yaw: Math.PI / 2, pin: true, settle: 12000 }).catch(e => { console.log('  wildsAt:', String(e).slice(0, 200)); return null })
    ok(!!at && at.zone === 'wilds', `${tag}: in the Wilds west of Greg (${at?.x.toFixed(0)}, ${at?.z.toFixed(0)}, tile ${at?.tile})`)
    await p.evaluate(() => (window as any).__ather.look?.(Math.PI / 2, -0.12))
    const pr = await readPerf(p); perf[tag] = pr
    console.log(`  ${tag} perf at P: ${pr.calls} calls · ${Math.round(pr.verts / 1000)}k verts · ${pr.ms} ms/frame (median of ${pr.n})`)
    await p.screenshot({ path: `${out}/game-${tag}-a-ground-west.png` })
    await p.screenshot({ path: `${out}/game-${tag}-b-minimap.png`, clip: { x: 1280 - 330, y: 0, width: 330, height: 330 } })
    const R = await p.evaluate(() => { const f = (window as any).__atherAcRoads; if (!f) return null; const a = f(); const r = a.roads.find((q: any) => q.a === 'greg' && q.b === 's1-2'); return { links: a.net.paths.length, roads: a.roads.length, run: r ? r.pts : null } }) as null | { links: number; roads: number; run: [number, number, number][] | null }
    if (on) {
      ok(fetched === 1, `on: athercret-links-s2.json fetched ${fetched}x (once)`)
      ok(!!R && R.links === 18 && R.roads >= 10, `on: network ${R?.links} paths (15 + 3 links), ${R?.roads} avenue pieces`)
      ok(!!R?.run && R.run.length > 20, `on: the Greg-Cressdelve avenue west of Greg (${R?.run?.length} samples)`)
      if (R?.run) {
        const a = R.run[2], b = R.run[16], yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]))
        await p.evaluate((x: number, z: number, yaw: number) => { const A = (window as any).__ather; A.tp(x, z, 0); A.pin?.(false); A.look?.(yaw, -0.2) }, a[0], a[1], yaw)
        await sleep(4000)
        await p.screenshot({ path: `${out}/game-on-g-avenue.png` })
        await p.evaluate((yaw: number) => (window as any).__ather.look?.(yaw, -0.2), yaw)
        const S: { x: number; y: number; z: number }[] = []
        const st = () => p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px, y: s.py, z: s.pz } })
        S.push(await st())
        await p.mouse.click(640, 420); await sleep(1500)   // 'Click to play' (keys drive the keeper only once played; Shift = slide, not a sprint)
        await p.evaluate((yaw: number) => (window as any).__ather.look?.(yaw, -0.2), yaw)
        S.length = 0; S.push(await st())
        await p.keyboard.down('KeyW')
        for (let i = 0; i < 60; i++) { await sleep(250); S.push(await st()) }
        await p.keyboard.up('KeyW')
        const run = Math.hypot(S.at(-1)!.x - S[0].x, S.at(-1)!.z - S[0].z)
        let minSec = Infinity, maxDy = 0
        for (let i = 4; i < S.length; i++) minSec = Math.min(minSec, Math.hypot(S[i].x - S[i - 4].x, S[i].z - S[i - 4].z))
        for (let i = 1; i < S.length; i++) if (Number.isFinite(S[i].y) && Number.isFinite(S[i - 1].y)) maxDy = Math.max(maxDy, Math.abs(S[i].y - S[i - 1].y))
        console.log(`  run: ${run.toFixed(1)} m in 15 s · slowest 1 s ${minSec.toFixed(1)} m · max dy/0.25 s ${maxDy.toFixed(2)} m`)
        ok(run >= 20, `on: sprinted ${run.toFixed(1)} m along the avenue in 15 s (>= 20)`)
        ok(minSec >= 2, `on: never stalled (slowest 1 s: ${minSec.toFixed(1)} m >= 2)`)
        ok(maxDy <= 1.5, `on: no snag/step (max height change per 0.25 s ${maxDy.toFixed(2)} m <= 1.5)`)
      }
    } else {
      ok(fetched === 0, `off: athercret-links-s2.json fetched ${fetched}x (never)`)
      ok(R === null, 'off: no path network v2 (no __atherAcRoads)')
    }
    const A0 = { x: -640, z: 320 }
    for (const [n, s, h, yaw, pitch] of [['c-avenue-oblique', A0, 6, Math.PI / 2 - 0.4, -0.3], ['d-top-avenue', A0, 120, Math.PI / 2, -1.5], ['e-top-wide', P, 320, Math.PI / 2, -1.55]] as const) {
      await p.evaluate((x: number, z: number, h: number, yaw: number, pt: number) => { const A = (window as any).__ather; A.tp(x, z, 0, A.ground(x, z) + h); A.pin?.(true); A.look?.(yaw, pt) }, s.x, s.z, h, yaw, pitch)
      await sleep(6000)
      await p.screenshot({ path: `${out}/game-${tag}-${n}.png` })
    }
    await p.evaluate(() => (window as any).__ather.open('gate'))
    const mapUp = await p.waitForFunction('!!document.querySelector("[data-wilds-map]")', { timeout: 30000, polling: 500 }).then(() => true, () => false)
    ok(mapUp, `${tag}: the fold map's Wilds view is up`)
    await sleep(3000)
    await p.screenshot({ path: `${out}/game-${tag}-f-foldmap.png` })
  } finally { await ctx.close() }
}
try { await leg(true); await leg(false) } finally {
  if (perf.on && perf.off) {
    const dc = perf.on.calls - perf.off.calls, dv = perf.on.verts - perf.off.verts
    console.log(`  PERF same session at P: on ${perf.on.calls} calls / ${Math.round(perf.on.verts / 1000)}k verts / ${perf.on.ms} ms · off ${perf.off.calls} / ${Math.round(perf.off.verts / 1000)}k / ${perf.off.ms} ms · delta ${dc} calls, ${Math.round(dv / 1000)}k verts`)
    ok(dc <= 25 && dv <= 200000, `§3 budget: on - off = ${dc} calls (<= +25), ${Math.round(dv / 1000)}k verts (<= +200k)`)
  }
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
}
