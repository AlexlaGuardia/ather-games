// BETA M508 (12-08): Alex's garden went WHITE again: Wilds (ADS at a far Hollow) -> travel home -> walking INTO the plot ->
// 'Graphics reset' card -> a white canvas with the live UI. M492's still-garden soak never lost the context. This check walks
// Alex's path on the EliteDesk's real GPU (UHD 630, mesa d3d12) and READS what the GPU holds at every step, so whatever climbs
// or spikes before a loss shows up as a number:
//   per sample: context lost?, draw calls, tris, renderer geometries / textures / programs, unique scene geometry MB, unique
//   texture MB (w*h*4), ground + underlay mesh counts, WebGL canvases on the page, Wilds tiles held, JS heap, Windows GPU
//   shared / dedicated MB (powershell -EncodedCommand, so no /bin/sh quoting).
// Path, --cycles N times in ONE page: (1) Green landing -> walk into the plot (2) a far Wilds point, look round 4 headings
// (3) travel home -> walk into the plot again, sampling every --every game s.
// ASSERTS: A the context never drops on the path; B the plot reading after the last trip is within 15% of the one after trip 1
// (renderer geometries + scene MB + GL bytes: a trip must give its GPU memory back; trip 1's one-time caching is reported); C no ground / underlay doubling at the
// plot (counts equal cycle to cycle); D the loss card SHOWS when the context is forced away (WEBGL_lose_context, no restore),
// with the pointer released; E 0 page errors; F the JS heap at the plot (forced GC) after the last trip within +20 MB of trip 1.
// --mut-leak-mb N (M257 s10 mutation): the page keeps N MB of JS objects per Wilds arrival (a per-visit cache that never lets go) -> F red.
// (M257 s10: m508's 135->291 MB plot heap was read with NO forced GC = mostly uncollected garbage; scripts/m257-trip-heap.mts
// read the game's retained heap flat 64.5->63.2 MB over trips 1..3. The probe's old strong hold was ~+1-3 MB/trip of its own.)
//   tools/edesk-check.sh scripts/m508-gpu-walk-check.mts [--cycles 3] [--every 4] [--gl d3d12|swiftshader] [--q '&underlay=0']
import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
import { wildsAt } from './lib/wilds-tp.mts'
import { WILDS_DIR } from './lib/wilds-data.mts'
import { installGameClock, waitFor, waitGameSeconds, walkUntilNoProgress } from './lib/game-time.mts'
const flag = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12'), CYCLES = Number(flag('--cycles', '3'))
const MUT_LEAK = Number(flag('--mut-leak-mb', '0')), EVERY = Number(flag('--every', '4')), Q = flag('--q', ''), WALK = Number(flag('--walk', '230'))
const DIR = flag('--out', 'docs/looks/m508-2026-12-08'); mkdirSync(DIR, { recursive: true })
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const fails: string[] = []; const ok = (c: boolean, m: string) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails.push(m) }
const errs: string[] = []
// a far Wilds point: the nearest tile with nodes 3+ tiles from Greg's (as wilds-release-check)
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: { x: number; z: number }[] }[] }).tiles
const far = tiles.filter(t => t.nodes.length && Math.max(Math.abs(t.tx), Math.abs(t.ty)) >= 3).sort((a, b) => Math.max(Math.abs(a.tx), Math.abs(a.ty)) - Math.max(Math.abs(b.tx), Math.abs(b.ty)))[0]
const FAR = { x: far.tx * 1000 + far.nodes[0].x, z: far.ty * 1000 + far.nodes[0].z }

function winGpu(): { sharedMB: number; dedicatedMB: number } | null {
  if (gl !== 'd3d12') return null
  try {
    const ps = "$s=(Get-Counter '\\GPU Process Memory(*)\\Shared Usage').CounterSamples|Measure-Object CookedValue -Sum;$d=(Get-Counter '\\GPU Process Memory(*)\\Dedicated Usage').CounterSamples|Measure-Object CookedValue -Sum;Write-Output (\"{0} {1}\" -f [math]::Round($s.Sum/1MB),[math]::Round($d.Sum/1MB))"
    const enc = Buffer.from(ps, 'utf16le').toString('base64')
    // `su - ajin` has no Windows PATH: the absolute path; stdout carries a CLIXML progress block, so pick the 'N N' line
    const out = execSync(`/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe -NoProfile -EncodedCommand ${enc}`, { timeout: 40000, stdio: ['ignore', 'pipe', 'ignore'] }).toString()
    const m = out.match(/^(\d+) (\d+)\s*$/m)
    return m ? { sharedMB: Number(m[1]), dedicatedMB: Number(m[2]) } : null
  } catch { return null }
}

const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--enable-precise-memory-info', '--window-size=1280,800', ...glArgs] })
const p = await br.newPage()
p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
p.on('console', m => { const t = m.text(); if (/context|M492|M508/i.test(t)) console.log('  [page]', t.slice(0, 160)) })
await p.setViewport({ width: 1280, height: 800 })
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((tut: unknown) => {
  // M257 s10 (12-08): the probe holds scenes / renderers / tracked objects WEAKLY. It used to keep every Scene it ever saw in an
  // array and every geometry/material/texture read() traversed in a strong Map = its own small hold on the heap (m257-trip-heap
  // --probe m508: ~+1-3 MB/trip; the ~45 MB/trip this check printed was mostly garbage read without a forced GC, see F).
  const w = window as any, hub = new EventTarget(), refs: any = { scenes: [] as WeakRef<any>[], renderers: [] as WeakRef<any>[] }
  const alive = (a: WeakRef<any>[]) => { const out: any[] = []; for (let i = a.length - 1; i >= 0; i--) { const v = a[i].deref(); if (v) out.unshift(v); else a.splice(i, 1) } return out }
  hub.addEventListener('observe', (e: Event) => { const d = (e as CustomEvent).detail; if (d?.isScene) refs.scenes.push(new WeakRef(d)); if (d?.render && d?.domElement) refs.renderers.push(new WeakRef(d)) })
  const seen = { get scenes() { return alive(refs.scenes) }, get renderers() { return alive(refs.renderers) } }
  w.__THREE_DEVTOOLS__ = hub; w.__probe = seen
  // GPU bytes the PAGE holds, read off the GL calls themselves (renderer.info counts objects, not bytes, and misses a geometry
  // or texture that left the scene undisposed): buffers by bufferData, textures by texImage*/texStorage* level 0 (x1.33 with
  // mips), renderbuffers by renderbufferStorage*; freed by delete*. Per context, so a panel's own canvas counts too.
  const A: any = { buf: new Map(), tex: new Map(), rb: new Map() }, cur = new WeakMap<object, any>()
  const st = (c: object) => { let v = cur.get(c); if (!v) cur.set(c, v = {}); return v }
  const bpp = 4
  for (const C of [w.WebGLRenderingContext, w.WebGL2RenderingContext].filter(Boolean)) {
    const P = C.prototype, wrap = (k: string, f: (self: any, a: any[]) => void) => { const o = P[k]; if (!o) return; P[k] = function (this: any, ...a: any[]) { const r = o.apply(this, a); try { f(this, a) } catch { /* reading only */ } return r } }
    wrap('bindBuffer', (c, a) => { st(c)['b' + a[0]] = a[1] })
    wrap('bufferData', (c, a) => { const b = st(c)['b' + a[0]]; if (!b) return; const d = a[1]; const n = typeof d === 'number' ? d : a[4] ? a[4] * (d.BYTES_PER_ELEMENT ?? 1) : d?.byteLength ?? 0; A.buf.set(b, n) })
    wrap('deleteBuffer', (_c, a) => { A.buf.delete(a[0]) })
    wrap('bindTexture', (c, a) => { st(c)['t' + (a[0] === 0x8513 ? 0x8513 : a[0])] = a[1] })
    const texOf = (c: any, target: number) => st(c)['t' + (target >= 0x8515 && target <= 0x851a ? 0x8513 : target)]
    wrap('texStorage2D', (c, a) => { const t = texOf(c, a[0]); if (t) A.tex.set(t, a[3] * a[4] * bpp * (a[1] > 1 ? 1.33 : 1) * (a[0] === 0x8513 ? 6 : 1)) })
    wrap('texStorage3D', (c, a) => { const t = texOf(c, a[0]); if (t) A.tex.set(t, a[3] * a[4] * a[5] * bpp * (a[1] > 1 ? 1.33 : 1)) })
    wrap('texImage2D', (c, a) => { if (a[1] !== 0) return; const t = texOf(c, a[0]); if (!t) return
      const wd = a.length >= 8 ? a[3] : a[5]?.width ?? a[5]?.videoWidth ?? 0, ht = a.length >= 8 ? a[4] : a[5]?.height ?? a[5]?.videoHeight ?? 0
      const key = a[0] >= 0x8515 && a[0] <= 0x851a ? 6 : 1; A.tex.set(t, Math.max(A.tex.get(t) ?? 0, wd * ht * bpp * key)) })
    wrap('texImage3D', (c, a) => { if (a[1] !== 0) return; const t = texOf(c, a[0]); if (t) A.tex.set(t, a[3] * a[4] * a[5] * bpp) })
    wrap('deleteTexture', (_c, a) => { A.tex.delete(a[0]) })
    wrap('bindRenderbuffer', (c, a) => { st(c).rb = a[1] })
    wrap('renderbufferStorage', (c, a) => { const r = st(c).rb; if (r) A.rb.set(r, a[2] * a[3] * bpp) })
    wrap('renderbufferStorageMultisample', (c, a) => { const r = st(c).rb; if (r) A.rb.set(r, a[3] * a[4] * bpp * Math.max(1, a[1])) })
    wrap('deleteRenderbuffer', (_c, a) => { A.rb.delete(a[0]) })
  }
  const sum = (m: Map<any, number>) => { let t = 0; for (const v of m.values()) t += v; return t }
  // LEAK FINDER: every geometry / material / texture the scene ever showed gets a dispose listener + a descriptor (owning mesh's
  // name chain); __leaks() = what is no longer in the scene and was never disposed (it still holds GPU memory), grouped
  const seenO = new Map<number, { ref: WeakRef<any>; kind: string; desc: string; bytes: number; gone: boolean }>(), tracked = new WeakSet<object>(); let nextId = 0
  const descOf = (o: any) => { const ch: string[] = []; for (let q = o, k = 0; q && k < 5; q = q.parent, k++) ch.push(q.name || q.type); const ud = Object.keys(o.userData ?? {}).slice(0, 3).join(','); return ch.join('<') + (ud ? ` {${ud}}` : '') }
  const gBytes = (g: any) => { let b = 0; for (const k in g.attributes) b += g.attributes[k].array?.byteLength ?? 0; if (g.index) b += g.index.array.byteLength; return b }
  const track = (x: any, kind: string, desc: string, bytes: number) => { if (!x || tracked.has(x)) return; tracked.add(x); const id = nextId++, e = { ref: new WeakRef(x), kind, desc, bytes, gone: false }; seenO.set(id, e); x.addEventListener?.('dispose', () => { e.gone = true; seenO.delete(id) }) }
  w.__tagScene = (sc: any) => sc?.traverse((o: any) => {
    const d = descOf(o)
    if (o.geometry) track(o.geometry, 'geometry', `${o.geometry.type} ${d}`, gBytes(o.geometry))
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
      track(m, 'material', `${m.type}${m.name ? ' ' + m.name : ''} ${d}`, 0)
      for (const k in m) { const v = m[k]; if (v?.isTexture) track(v, 'texture', `${k} ${d}`, (v.image?.width ?? 0) * (v.image?.height ?? 0) * 4) }
      for (const k in (m.uniforms ?? {})) { const v = m.uniforms[k]?.value; if (v?.isTexture) track(v, 'texture', `${k} ${d}`, (v.image?.width ?? 0) * (v.image?.height ?? 0) * 4) }
    }
  })
  w.__leaks = (sc: any) => {
    const live = new Set<any>(); sc?.traverse((o: any) => { if (o.geometry) live.add(o.geometry); for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { live.add(m); for (const k in m) if (m[k]?.isTexture) live.add(m[k]); for (const k in (m.uniforms ?? {})) if (m.uniforms[k]?.value?.isTexture) live.add(m.uniforms[k].value) } })
    const g = new Map<string, { n: number; bytes: number }>()
    for (const [id, e] of seenO) { const x = e.ref.deref(); if (!x) { seenO.delete(id); continue } if (e.gone || live.has(x)) continue; const k = `${e.kind}: ${e.desc}`; const v = g.get(k) ?? { n: 0, bytes: 0 }; v.n++; v.bytes += e.bytes; g.set(k, v) }
    return [...g.entries()].sort((a, b) => b[1].bytes - a[1].bytes || b[1].n - a[1].n).slice(0, 25).map(([k, v]) => `${v.n}x ${(v.bytes / 1048576).toFixed(2)}MB ${k}`)
  }
  w.__glAcct = () => ({ bufMB: +(sum(A.buf) / 1048576).toFixed(1), nBuf: A.buf.size, gtexMB: +(sum(A.tex) / 1048576).toFixed(1), nTex: A.tex.size, rbMB: +(sum(A.rb) / 1048576).toFixed(1) })
  localStorage.setItem('ather:epoch', '2'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
  const owned: string[] = []; for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) owned.push(`${i},${j}`)
  localStorage.setItem('ather.garden.v1', JSON.stringify({ owned, grey: 0, pages: 9, layout: 3 }))
}, TUT)
const clk = await installGameClock(p)
const cdp = await p.createCDPSession()   // M257 s10: a forced GC before each plot reading, so heapMB is what the page HOLDS

// one reading of the MAIN renderer (the Ather canvas = the biggest one) and its scene
const read = () => p.evaluate(() => {
  const w = window as any, pr = w.__probe, big = (r: any) => (r.domElement?.width ?? 0) * (r.domElement?.height ?? 0)
  const R = [...pr.renderers].filter((r: any) => r.domElement?.isConnected).sort((a: any, b: any) => big(b) - big(a))[0] ?? pr.renderers[pr.renderers.length - 1]
  let s: any = null, best = -1
  for (const sc of pr.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } }
  const seenG = new Set<any>(), seenT = new Set<any>(); let bytes = 0, tex = 0, under = 0, ground = 0, meshes = 0
  const gb = (g: any) => { let b = 0; for (const k in g.attributes) b += g.attributes[k].array?.byteLength ?? 0; if (g.index) b += g.index.array.byteLength; return b }
  const tb = (t: any) => { const im = t?.image; const wd = im?.width ?? im?.data?.width ?? 0, ht = im?.height ?? im?.data?.height ?? 0; return wd * ht * 4 * (t.generateMipmaps === false ? 1 : 1.33) }
  s?.traverse((o: any) => {
    if (o.isMesh) meshes++
    if (o.userData?.groundUnderlay) under++
    if (o.userData?.gladeGround) ground++
    if (o.geometry && !seenG.has(o.geometry)) { seenG.add(o.geometry); bytes += gb(o.geometry) }
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
    for (const m of ms) for (const k in m) { const v = (m as any)[k]; if (v?.isTexture && !seenT.has(v)) { seenT.add(v); tex += tb(v) } }
    for (const m of ms) for (const k in (m.uniforms ?? {})) { const v = m.uniforms[k]?.value; if (v?.isTexture && !seenT.has(v)) { seenT.add(v); tex += tb(v) } }
  })
  w.__tagScene?.(s)
  const g = R.getContext(), mem = (performance as any).memory, A = w.__ather
  const st = A?.state?.()
  return { zone: A?.zone?.() ?? null, x: Math.round(st?.px ?? st?.x ?? 0), z: Math.round(st?.pz ?? st?.z ?? 0), lost: g.isContextLost(), calls: R.info.render.calls, tris: R.info.render.triangles,
    geoms: R.info.memory.geometries, textures: R.info.memory.textures, programs: R.info.programs?.length ?? null, meshes, sceneMB: +(bytes / 1048576).toFixed(1), texMB: +(tex / 1048576).toFixed(1),
    ground, under, canvases: document.querySelectorAll('canvas').length, renderers: pr.renderers.filter((r: any) => r.domElement?.isConnected).length,
    wilds: (A?.wildsLoaded?.() ?? []).length, heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null, gl: w.__glAcct?.() ?? null, glLoss: w.__glLoss ?? null, card: !!document.querySelector('[data-gl-loss-card]') }
})
type R = Awaited<ReturnType<typeof read>>
const log: any[] = []
let lostAt: string | null = null
async function sample(tag: string) {
  const r = await read(), win = winGpu(), s = { tag, ...r, win }
  log.push(s); console.log(`  ${tag.padEnd(18)} ${JSON.stringify({ ...r, win })}`)
  if (r.lost && !lostAt) lostAt = tag
  return s as R & { tag: string; win: typeof win }
}
const pos = () => p.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px ?? s.x, z: s.pz ?? s.z } }) as Promise<{ x: number; z: number }>
async function walkInto(tag: string) {   // from the Green landing toward the plot's middle, sampling every EVERY game s
  const from = await pos(), to = { x: 0, z: 0 }, aim = Math.min(WALK, Math.hypot(to.x - from.x, to.z - from.z) - 2)   // the Green landing sits ~290 m from the plot's middle
  await p.evaluate((y: number) => (window as any).__ather.look?.(y, -0.05), Math.atan2(from.x - to.x, from.z - to.z))
  let walked = 0, nextAt = 0
  await p.keyboard.down('KeyW')
  try {
    await walkUntilNoProgress(clk, { dist: async () => { const s = await pos(); walked = Math.hypot(s.x - from.x, s.z - from.z)
      if (walked >= nextAt) { nextAt += 25; await sample(`${tag} ${walked.toFixed(0)}m`) } return aim - walked }, done: async () => walked >= aim, stallGameS: 8, capRealS: 900 })
  } finally { await p.keyboard.up('KeyW') }
  await waitGameSeconds(clk, EVERY, { capRealS: 120 })
  await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage')
  return sample(`${tag} in`)
}

const plots: any[] = []
try {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&home=1${Q}`, { waitUntil: 'load', timeout: 400000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__probe?.renderers?.length, { timeout: 400000, polling: 1000 })
  await waitGameSeconds(clk, 4, { capRealS: 120 })
  await dismissStartCard(p, 30000).catch(() => false)
  if ((await p.evaluate(() => (window as any).__ather.zone())) !== 'plot') { await p.evaluate(() => (window as any).__ather.travel({ kind: 'home' })); await waitGameSeconds(clk, 6, { capRealS: 180 }) }
  const base = winGpu(); console.log('windows GPU at boot:', JSON.stringify(base), '· far Wilds point', far.name, JSON.stringify(FAR))
  await sample('boot green')
  for (let c = 1; c <= CYCLES && !lostAt; c++) {
    plots.push(await walkInto(`c${c} plot`))
    if (lostAt) break
    await wildsAt(p, FAR.x, FAR.z, { pin: false, log: false, settle: 6000 })
    if (MUT_LEAK) await p.evaluate((mb: number) => { const w = window as any; (w.__m257mut ??= []).push(Array.from({ length: mb * 1048576 / 48 }, (_, i) => ({ i, v: i * 0.5 }))) }, MUT_LEAK)   // mutation only
    for (let h = 0; h < 4 && !lostAt; h++) {
      await p.evaluate((y: number) => (window as any).__ather.look?.(y, -0.02), h * Math.PI / 2)
      await waitGameSeconds(clk, EVERY, { capRealS: 120 }); await sample(`c${c} wilds h${h}`)
    }
    if (lostAt) break
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'home' }))
    await waitFor(clk, async () => (await p.evaluate(() => (window as any).__ather.zone())) === 'plot', { gameS: 30, capRealS: 300 })
    await waitGameSeconds(clk, EVERY, { capRealS: 120 }); await sample(`c${c} home green`)
    const lk = await p.evaluate(() => { const w = window as any; let s: any = null, best = -1; for (const sc of w.__probe.scenes) { let n = 0; sc.traverse(() => n++); if (n > best) { best = n; s = sc } } return w.__leaks(s) })
    console.log(`  c${c} home: held but out of the scene and never disposed (top 25):\n    ` + lk.join('\n    '))
  }
  if (!lostAt) plots.push(await walkInto(`c${CYCLES + 1} plot`))
  await p.screenshot({ path: `${DIR}/walk-${gl}-plot.png` }).catch(() => {})
  ok(!lostAt, `A context held over ${CYCLES} Wilds -> home -> plot cycles${lostAt ? `: LOST at ${lostAt}` : ''}`)
  if (plots.length >= 2) {
    // the FIRST Wilds trip caches for good (its programs, shared geometries: edesk 1208-203917 +11 geoms, +64 programs, once);
    // a LEAK is what every later trip adds: compare the plot after trip 1 with the plot after the last trip
    const z = plots[0], a = plots[1] ?? plots[0], b = plots[plots.length - 1], grew = (k: string) => (b[k] - a[k]) / Math.max(1, a[k])
    console.log(`  first trip one-time step at the plot: geoms ${z.geoms}->${a.geoms} textures ${z.textures}->${a.textures} programs ${z.programs}->${a.programs} GL ${JSON.stringify(z.gl)} -> ${JSON.stringify(a.gl)}`)
    const glMB = (r: any) => (r.gl ? r.gl.bufMB + r.gl.gtexMB + r.gl.rbMB : 0), gA = glMB(a), gB = glMB(b)
    const worst = Math.max(grew('geoms'), grew('sceneMB'), (gB - gA) / Math.max(1, gA))   // textures: a COUNT of tiny ones swings it; their bytes are in GL
    ok(worst <= 0.15, `B plot after the last trip vs after trip 1: geoms ${a.geoms}->${b.geoms} textures ${a.textures}->${b.textures} sceneMB ${a.sceneMB}->${b.sceneMB} texMB ${a.texMB}->${b.texMB} programs ${a.programs}->${b.programs} GL bytes ${gA.toFixed(1)}->${gB.toFixed(1)} MB (buffers ${a.gl?.bufMB}->${b.gl?.bufMB}, textures ${a.gl?.gtexMB}->${b.gl?.gtexMB}) heap ${a.heapMB}->${b.heapMB} win shared ${a.win?.sharedMB ?? 'n/a'}->${b.win?.sharedMB ?? 'n/a'} (worst +${(100 * worst).toFixed(0)}%)`)
    // F (M257 s10): JS heap at the plot, after a forced GC: a trip must give its heap back too (budget +20 MB trip 1 -> last)
    ok(b.heapMB != null && a.heapMB != null && b.heapMB - a.heapMB <= 20, `F plot JS heap after forced GC, trip 1 -> last: ${plots.map(x => x.heapMB).join(' -> ')} MB (+${((b.heapMB ?? 0) - (a.heapMB ?? 0)).toFixed(0)}, budget +20)`)
    ok(a.under === b.under && a.ground === b.ground && b.renderers <= a.renderers, `C no doubling at the plot: underlay ${a.under}->${b.under} ground ${a.ground}->${b.ground} live renderers ${a.renderers}->${b.renderers} canvases ${a.canvases}->${b.canvases}`)
  }
  // D: force the context away, no restore: the card must show (and the pointer be free to click it)
  const mid = await p.evaluate(async () => {
    const w = window as any, pr = w.__probe, big = (r: any) => (r.domElement?.width ?? 0) * (r.domElement?.height ?? 0)
    const R = [...pr.renderers].filter((r: any) => r.domElement?.isConnected).sort((a: any, b: any) => big(b) - big(a))[0]
    R.getContext().getExtension('WEBGL_lose_context').loseContext(); await new Promise(f => setTimeout(f, 500)); return w.__glLoss ?? null
  })
  const card = await waitFor(clk, async () => (await read().catch(() => ({ card: false } as any))).card, { gameS: 10, capRealS: 90 })
  await p.screenshot({ path: `${DIR}/forced-loss-card.png` }).catch(() => {})
  const info = await p.evaluate(() => { const el = document.querySelector('[data-gl-loss-card]') as HTMLElement | null; if (!el) return null
    const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return { text: el.textContent, onTop: !!top && (el === top || el.contains(top)), pointer: !!document.pointerLockElement } })
  ok(card.ok && !!info?.onTop && !info.pointer && /Graphics reset/.test(info.text ?? ''), `D forced loss -> card shown=${card.ok} on top=${info?.onTop} pointer free=${info ? !info.pointer : '?'} text="${info?.text}" (guard ${JSON.stringify(mid)})`)
} catch (e) { fails.push(`threw: ${String(e).slice(0, 300)}`); console.log('FAIL threw', e) }
ok(!errs.length, `E page errors ${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
writeFileSync(`${DIR}/walk-${gl}.json`, JSON.stringify({ far: far.name, lostAt, log }, null, 1))
await br.close()
console.log(fails.length ? `M508 FAIL ${fails.length}` : 'M508 ALL PASS')
process.exit(fails.length ? 1 : 0)
