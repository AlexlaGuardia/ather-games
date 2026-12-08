// BETA M508 (12-08): Alex's garden went WHITE again: Wilds (ADS at a far Hollow) -> travel home -> walking INTO the plot ->
// 'Graphics reset' card -> a white canvas with the live UI. M492's still-garden soak never lost the context. This check walks
// Alex's path on the EliteDesk's real GPU (UHD 630, mesa d3d12) and READS what the GPU holds at every step, so whatever climbs
// or spikes before a loss shows up as a number:
//   per sample: context lost?, draw calls, tris, renderer geometries / textures / programs, unique scene geometry MB, unique
//   texture MB (w*h*4), ground + underlay mesh counts, WebGL canvases on the page, Wilds tiles held, JS heap, Windows GPU
//   shared / dedicated MB (powershell -EncodedCommand, so no /bin/sh quoting).
// Path, --cycles N times in ONE page: (1) Green landing -> walk into the plot (2) a far Wilds point, look round 4 headings
// (3) travel home -> walk into the plot again, sampling every --every game s.
// ASSERTS: A the context never drops on the path; B the plot reading after the last cycle is within 15% of the first cycle's
// (renderer geometries + textures + scene MB: a trip must give its GPU memory back); C no ground / underlay doubling at the
// plot (counts equal cycle to cycle); D the loss card SHOWS when the context is forced away (WEBGL_lose_context, no restore),
// with the pointer released; E 0 page errors.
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
const EVERY = Number(flag('--every', '4')), Q = flag('--q', '')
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
    const out = execSync(`powershell.exe -NoProfile -EncodedCommand ${enc}`, { timeout: 40000, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split(/\s+/).map(Number)
    return Number.isFinite(out[0]) ? { sharedMB: out[0], dedicatedMB: out[1] } : null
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
  const w = window as any, hub = new EventTarget(), seen: any = { scenes: [], renderers: [] }
  hub.addEventListener('observe', (e: Event) => { const d = (e as CustomEvent).detail; if (d?.isScene) seen.scenes.push(d); if (d?.render && d?.domElement) seen.renderers.push(d) })
  w.__THREE_DEVTOOLS__ = hub; w.__probe = seen
  localStorage.setItem('ather:epoch', '2'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify(tut))
  const owned: string[] = []; for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) owned.push(`${i},${j}`)
  localStorage.setItem('ather.garden.v1', JSON.stringify({ owned, grey: 0, pages: 9, layout: 3 }))
}, TUT)
const clk = await installGameClock(p)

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
  const g = R.getContext(), mem = (performance as any).memory, A = w.__ather
  const st = A?.state?.()
  return { zone: A?.zone?.() ?? null, x: Math.round(st?.px ?? st?.x ?? 0), z: Math.round(st?.pz ?? st?.z ?? 0), lost: g.isContextLost(), calls: R.info.render.calls, tris: R.info.render.triangles,
    geoms: R.info.memory.geometries, textures: R.info.memory.textures, programs: R.info.programs?.length ?? null, meshes, sceneMB: +(bytes / 1048576).toFixed(1), texMB: +(tex / 1048576).toFixed(1),
    ground, under, canvases: document.querySelectorAll('canvas').length, renderers: pr.renderers.filter((r: any) => r.domElement?.isConnected).length,
    wilds: (A?.wildsLoaded?.() ?? []).length, heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null, glLoss: w.__glLoss ?? null, card: !!document.querySelector('[data-gl-loss-card]') }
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
  const from = await pos(), to = { x: 0, z: 0 }, aim = Math.min(40, Math.hypot(to.x - from.x, to.z - from.z) - 2)
  await p.evaluate((y: number) => (window as any).__ather.look?.(y, -0.05), Math.atan2(from.x - to.x, from.z - to.z))
  let walked = 0, nextAt = 0
  await p.keyboard.down('KeyW')
  try {
    await walkUntilNoProgress(clk, { dist: async () => { const s = await pos(); walked = Math.hypot(s.x - from.x, s.z - from.z)
      if (walked >= nextAt) { nextAt += 8; await sample(`${tag} ${walked.toFixed(0)}m`) } return aim - walked }, done: async () => walked >= aim, stallGameS: 8, capRealS: 400 })
  } finally { await p.keyboard.up('KeyW') }
  await waitGameSeconds(clk, EVERY, { capRealS: 120 })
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
    for (let h = 0; h < 4 && !lostAt; h++) {
      await p.evaluate((y: number) => (window as any).__ather.look?.(y, -0.02), h * Math.PI / 2)
      await waitGameSeconds(clk, EVERY, { capRealS: 120 }); await sample(`c${c} wilds h${h}`)
    }
    if (lostAt) break
    await p.evaluate(() => (window as any).__ather.travel({ kind: 'home' }))
    await waitFor(clk, async () => (await p.evaluate(() => (window as any).__ather.zone())) === 'plot', { gameS: 30, capRealS: 300 })
    await waitGameSeconds(clk, EVERY, { capRealS: 120 }); await sample(`c${c} home green`)
  }
  if (!lostAt) plots.push(await walkInto(`c${CYCLES + 1} plot`))
  await p.screenshot({ path: `${DIR}/walk-${gl}-plot.png` }).catch(() => {})
  ok(!lostAt, `A context held over ${CYCLES} Wilds -> home -> plot cycles${lostAt ? `: LOST at ${lostAt}` : ''}`)
  if (plots.length >= 2) {
    const a = plots[0], b = plots[plots.length - 1], grew = (k: string) => (b[k] - a[k]) / Math.max(1, a[k])
    const worst = Math.max(grew('geoms'), grew('textures'), grew('sceneMB'), grew('texMB'))
    ok(worst <= 0.15, `B plot after the last trip vs the first: geoms ${a.geoms}->${b.geoms} textures ${a.textures}->${b.textures} sceneMB ${a.sceneMB}->${b.sceneMB} texMB ${a.texMB}->${b.texMB} programs ${a.programs}->${b.programs} heap ${a.heapMB}->${b.heapMB} win shared ${a.win?.sharedMB ?? 'n/a'}->${b.win?.sharedMB ?? 'n/a'} (worst +${(100 * worst).toFixed(0)}%)`)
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
