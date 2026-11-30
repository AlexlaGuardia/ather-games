// ── BETA M286 s4: ONE SUN SHADOW, SEEN (shared/sun-shadow-view.ts) ─────────────────────────────────────────────────────────
// The m286-blob-check scene (a fresh keeper, 3 bloomed spirits following, a Mana'mal, two Moglins), hour 13, third person.
//   1. garden: the pass is live (window.__sunShadow: on + lit, the map rendered, bodies cast, near-copies of trees/scenery)
//   2. --owner: the Backquote gauge with the pass on and off (__sunShadow.off, the same scene): calls / tris / fps both ways
//   3. --wilds 1 (EliteDesk only): the same at Greg's waymark;  --glade 1: the same in the Glade
//   4. standing still the map re-renders at the idle rate, not every frame; 0 page errors.
//   5. s4b (--owner): GL draws per frame: garden shadow-frame max <= 100; Wilds shadow frame <= OFF max + 15.
//   Shots: <zone>-on / <zone>-off (the look call: shadows under keeper + trio + a tree, acne / peter-panning).
//   npx tsx scripts/m286s4-shadow-check.mts [--url https://ather.games] [--owner] [--wilds 0|1] [--glade 0|1] [--gl swiftshader|d3d12] [--vw 390] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m286s4-shadow'), OWNER = process.argv.includes('--owner')
const wilds = flag('--wilds', '0') === '1', glade = flag('--glade', '1') === '1', gl = flag('--gl', 'swiftshader'), VW = Number(flag('--vw', '390'))
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
if (OWNER && !KEY) { console.log('FAIL --owner needs OWNER_KEY'); process.exit(1) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const now = Date.now(), at0 = now - 20 * 86400000
const BEDS = ['pa', 'pb', 'pc'].map((id, k) => ({ id, item: 'spirit_planter', x: -146, z: 90 + k * 3, q: 0, placedAt: 1 }))
const POTS = {
  pa: { seed: 'mana_seed_fox', at: at0, v: 2, tends: [], bloomed: true },
  pb: { seed: 'mana_seed_fox', at: at0 + 1, v: 2, tends: [], bloomed: true },
  pc: { seed: 'mana_seed_axolotl', at: at0 + 2, v: 2, tends: [], bloomed: true },
}
const mog = (id: string, name: string, profession: string) => ({ id, name, home: 'glade', homeName: 'the Glade', grades: { craft: 2, yield: 2, trade: 2 }, dream: 'to see the sea', profession, recruitedAt: now - 7_200_000 })
const VILLAGE = { v: 1, moglins: [mog('idle-a', 'Ash', 'carpenter'), mog('idle-b', 'Birch', 'cook')], lastTick: now }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
type Sun = { off?: boolean; on: boolean; lit: boolean; renders: number; bodies: number; receivers: number; dropped: number; sources: number; copies: number; cx: number; cz: number }
try {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  // an instrument independent of the gauge: every draw the GL context takes, per animation frame (the gauge samples ONE frame at
  // 4 Hz, and standing the map re-renders 1 frame in 4, so its median sees the idle frame; max here sees the shadow frame)
  await p.evaluateOnNewDocument(() => {
    const d = ((window as any).__draws = { cur: 0, frames: [] as number[] })
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'] as const) {
      const f = (C.prototype as any)[k]; if (!f) continue
      ;(C.prototype as any)[k] = function (this: unknown, ...a: unknown[]) { d.cur++; return f.apply(this, a) }
    }
    const tick = () => { d.frames.push(d.cur); d.cur = 0; if (d.frames.length > 600) d.frames.shift(); requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  })
  await p.evaluateOnNewDocument((s: { pieces: unknown[]; pots: unknown; tut: unknown; village: unknown }) => {
    if (sessionStorage.getItem('m286s4')) return; sessionStorage.setItem('m286s4', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: s.pieces, walls: {} }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: s.pots, met: [] }))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(['pa', 'pb', 'pc']))
    localStorage.setItem('open.companion.v1', JSON.stringify({ active: 'gemdigger', met: ['gemdigger'], sentHome: false }))
    localStorage.setItem('open.village.v1', JSON.stringify(s.village))
  }, { pieces: BEDS, pots: POTS, tut: TUT, village: VILLAGE })
  if (OWNER) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  const sun = () => p.evaluate(() => JSON.parse(JSON.stringify((window as any).__sunShadow ?? null))) as Promise<Sun | null>
  const gauge = () => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
  const readG = async (n: number) => { const s: { fps: number; calls: number; tris: number }[] = []; for (let t = 0; t < n; t++) { await sleep(1000); const g = await gauge(); if (g?.calls) s.push(g) } return { fps: med(s.map(x => x.fps)), calls: med(s.map(x => x.calls)), tris: med(s.map(x => x.tris)) } }
  const setOff = (off: boolean) => p.evaluate((o: boolean) => { const b = (window as any).__sunShadow; if (b) b.off = o }, off)
  const READ: string[] = []
  async function zone(label: string, v = true, copies = true) {
    await dismissStartCard(p, 30000).catch(() => false)
    if (v) { await p.keyboard.press('KeyV'); await sleep(1500) }   // the third-person test view (?tune=1)
    const live = await until(async () => { const s = await sun(); return !!s && s.on && s.lit && s.renders > 0 && s.bodies > 0 && (!copies || s.copies > 0) }, 60000)
    const s0 = await sun()
    ok(live, `${label}: sun shadow live (renders ${s0?.renders}, body meshes ${s0?.bodies}, props ${(s0 as any)?.props}, receivers ${s0?.receivers}, tagged ${s0?.sources}, near-copies ${s0?.copies} in ${(s0 as any)?.kinds} kinds, dead flags dropped ${s0?.dropped})`)
    // standing: the idle rate (1 in 4 frames), not every frame. rAF in a headless page can run slow: read renders per second vs fps
    const raf = () => p.evaluate(() => new Promise<number>(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2) }; requestAnimationFrame(f) }))
    const r1 = (await sun())?.renders ?? 0; const g1 = Date.now(); const fps = await raf(); await sleep(1000); const r2 = (await sun())?.renders ?? 0
    const st = await sun(); console.log('  probe', JSON.stringify(st), 'raf fps', fps)
    const rps = (r2 - r1) / ((Date.now() - g1) / 1000)
    ok(rps > 0 && rps <= Math.max(1, fps * 0.5), `${label}: standing, the map re-renders ${rps.toFixed(1)}/s at ${fps} fps (idle rate, not every frame)`)
    // frame the ground round the keeper: the Core stands south (+z), so a body's shadow falls north (-z), in front of a camera facing -z
    // ⚠ 11-30: look(0, -0.5) put the third-person camera UNDER the plot (black frames, on and off alike): keep the test view as is
    const aim = () => p.evaluate(() => { (window as any).__ather.pin?.(true) })
    await aim(); await sleep(1500); await aim(); await p.screenshot({ path: `${out}/${label}-on.png` })
    if (OWNER) {
      await p.keyboard.press('Backquote')
      ok(await until(async () => ((await gauge())?.calls ?? 0) > 0, 30000), `${label}: gauge on`)
      await sleep(3000)
      const draws = async () => { await p.evaluate(() => { (window as any).__draws.frames = [] }); await sleep(4000); const f = await p.evaluate(() => (window as any).__draws.frames.slice(2)) as number[]; const so = [...f].sort((x, y) => x - y); return { med: so[Math.floor(so.length / 2)] ?? 0, max: so[so.length - 1] ?? 0, n: f.length } }
      const dOn = await draws(); await setOff(true); await sleep(2500); const dOff = await draws(); await setOff(false); await sleep(2500)
      const dline = `DRAWS ${label} ${VW} [${gl}]: per frame ON med ${dOn.med} max ${dOn.max} (${dOn.n} frames) · OFF med ${dOff.med} max ${dOff.max} (${dOff.n} frames)`
      console.log('  ' + dline); READ.push(dline)
      // s4b budgets (row M286 s4b): the garden's shadow frame <= 100 draws; the Wilds' shadow frame adds <= 15 over the pass off
      if (label === 'garden') ok(dOn.max <= 100, `garden: shadow-frame max ${dOn.max} draws <= 100 (off ${dOff.max})`)
      if (label === 'wilds') ok(dOn.max - dOff.max <= 15, `wilds: shadow frame adds ${dOn.max - dOff.max} draws <= 15 (on max ${dOn.max}, off max ${dOff.max})`)
      const on1 = await readG(6); await setOff(true); await sleep(2500); const off = await readG(6); await setOff(false); await sleep(2500); const on2 = await readG(6)
      const line = `READING ${label} ${VW} [${gl}]: ON calls ${on1.calls}/${on2.calls} tris ${on1.tris}/${on2.tris} fps ${on1.fps.toFixed(1)}/${on2.fps.toFixed(1)} · OFF calls ${off.calls} tris ${off.tris} fps ${off.fps.toFixed(1)}`
      console.log('  ' + line); READ.push(line)
      ok(on1.calls > 0 && off.calls > 0, `${label}: gauge read both ways`)
      await p.keyboard.press('Backquote'); await sleep(800)
    }
    await setOff(true); await sleep(2000); await aim(); await sleep(300); await p.screenshot({ path: `${out}/${label}-off.png` }); await setOff(false); await sleep(1500)
    await p.evaluate(() => (window as any).__ather.pin?.(false))
  }
  await p.goto(`${url}/shimmer/open/ather?hour=13&home=1&tune=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(3000)
  if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') await p.evaluate(() => (window as any).__ather.travel({ kind: 'plot' }))
  ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'plot'), 60000), 'on the keeper\'s own plot')
  await sleep(4000)
  await zone('garden', true, false)
  if (glade) {
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' }))
    ok(await until(() => p.evaluate(() => (window as any).__ather.zone() === 'glade'), 120000), 'in the Glade')
    await sleep(8000)
    await zone('glade', false)
  }
  if (wilds) {
    await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg&tune=1`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), 'in the Wilds')
    await sleep(8000)
    await zone('wilds')
  }
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m286s4-shadow-check: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
