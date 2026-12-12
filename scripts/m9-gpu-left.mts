// M446 s46 (12-12, M257): WHICH geometries / textures does the renderer keep at home after the Wilds? m9-heap-diff (s45) read
// renderer.info.memory geos 96 -> 126, tex 10 -> 27 at home vs the warm plot, none of them in the scene. This names them:
//   - before the page loads it defines window.__THREE_DEVTOOLS__ (three dispatches 'observe' for every Scene + WebGLRenderer), and wraps
//     Object.defineProperty so every BufferGeometry / Texture constructor ('id' is defined there) is recorded with its creation STACK;
//   - every 2 s it scans what it recorded: on the GPU = the renderer's 'dispose' listener is on it (WebGLGeometries/WebGLTextures add it
//     at upload, dispose() removes it); in the scene = a mesh / material map of an observed scene uses it (its path kept as lastPath);
//   - a FinalizationRegistry says which were garbage collected (a GPU buffer whose JS object is gone = nobody can dispose it any more).
// At home past the release: the ones on the GPU (or collected while on it) and not in the scene, made after the warm plot, grouped by
// kind/type/lastPath/creation frames. Diagnostic, no asserts.
//   tools/edesk-check.sh scripts/m9-gpu-left.mts [--wilds-min 2] [--home-sec 90] [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { GREG_WAYMARK } from '../src/app/shimmer/open/ather/waymarks'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), WMIN = Number(flag('--wilds-min', '2')), HOME_S = Number(flag('--home-sec', '90'))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
await p.evaluateOnNewDocument(() => { if (!localStorage.getItem('open.tutorial.v1')) localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true })) })
await p.evaluateOnNewDocument('globalThis.__name = globalThis.__name || ((f) => f)')   // tsx keepNames wraps the named arrows below in __name(): the page has none (1212-043054 init threw)
await p.evaluateOnNewDocument(() => {
  const g = window as any
  type Meta = { kind: string; id: number; type: string; t: number; stack: string; disposed?: boolean; gpu: boolean; scene: boolean; lastPath: string; gone: boolean; info: string }
  const metas = new Map<string, Meta>(), refs = new Map<string, WeakRef<any>>(), scenes: any[] = []
  const fin = new FinalizationRegistry((k: string) => { const m = metas.get(k); if (m) m.gone = true; refs.delete(k) })
  const dt = new EventTarget(); dt.addEventListener('observe', (e: any) => { const d = e.detail; if (d?.isScene) scenes.push(new WeakRef(d)) })
  g.__THREE_DEVTOOLS__ = dt
  const dp = Object.defineProperty
  Object.defineProperty = function (o: any, prop: PropertyKey, desc: PropertyDescriptor) {
    const r = dp(o, prop, desc)
    if (prop === 'id' && o && (o.isBufferGeometry || o.isTexture)) {
      const kind = o.isBufferGeometry ? 'geo' : 'tex', key = kind + o.id
      const lim = (Error as any).stackTraceLimit; (Error as any).stackTraceLimit = 14; const st = (new Error().stack ?? '').split('\n').slice(2, 14).map(s => s.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\/_next\/static\/chunks\//, '')).join(' < '); (Error as any).stackTraceLimit = lim
      metas.set(key, { kind, id: o.id, type: '', t: performance.now(), stack: st, gpu: false, scene: false, lastPath: '', gone: false, info: '' })
      refs.set(key, new WeakRef(o)); fin.register(o, key)
      o.addEventListener('dispose', () => { const m = metas.get(key); if (m) { m.gpu = false; m.disposed = true } })   // s46: marked AT dispose (a dispose then a GC between 2 s scans read as a GPU orphan)
    }
    return r
  } as any
  const pathOf = (ob: any) => { let s = ''; for (let q = ob; q && s.length < 160; q = q.parent) s = `${q.name || q.type}/${s}`; return s }
  const texOf = (mat: any) => { const out: any[] = []; for (const k in mat) { const v = mat[k]; if (v && v.isTexture) out.push(v) } if (mat?.uniforms) for (const k in mat.uniforms) { const v = mat.uniforms[k]?.value; if (v && v.isTexture) out.push(v) } return out }
  const scan = () => {
    const inScene = new Map<string, string>()
    for (const w of scenes) { const s = w.deref(); if (!s) continue
      s.traverse((ob: any) => { const pth = pathOf(ob)
        if (ob.geometry) inScene.set('geo' + ob.geometry.id, pth)
        const ms = ob.material ? (Array.isArray(ob.material) ? ob.material : [ob.material]) : []
        for (const m of ms) for (const t of texOf(m)) inScene.set('tex' + t.id, pth)
        if (ob.isScene) { for (const t of [s.background, s.environment]) if (t?.isTexture) inScene.set('tex' + t.id, pth) }
      }) }
    for (const [k, m] of metas) { const o = refs.get(k)?.deref(); if (!o) continue
      m.type = o.type ?? o.constructor?.name ?? '?'
      m.gpu = (o._listeners?.dispose?.length ?? 0) > 1   // > 1: our own listener is one of them
      const pth = inScene.get(k); m.scene = !!pth; if (pth) m.lastPath = pth
      if (!m.info) { if (m.kind === 'geo') { const pos = o.attributes?.position; m.info = `${o.name || ''} v${pos?.count ?? '?'} idx${o.index?.count ?? 0} attrs ${Object.keys(o.attributes ?? {}).join(',')}` } else { const im = o.image; m.info = `${o.name || ''} ${im?.width ?? '?'}x${im?.height ?? '?'} ${im?.src ? String(im.src).slice(-60) : im?.constructor?.name ?? ''}${o.isRenderTargetTexture ? ' RT' : ''}` } }
    }
  }
  setInterval(scan, 2000)
  g.__m9gpu = { scan, mark: () => performance.now(), dump: (since: number) => { scan(); return [...metas.values()].filter(m => m.t >= since).map(m => ({ ...m })) }, counts: () => { scan(); let gpu = 0, gone = 0; for (const m of metas.values()) { if (m.gpu && !m.gone) gpu++; if (m.gone) gone++ } return { recorded: metas.size, gpuLive: gpu, gone } } }
})
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
const cdp = await p.createCDPSession(); await cdp.send('HeapProfiler.enable')
const gc = async () => { for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await sleep(400) } await sleep(1000) }
const A = (fn: string, ...a: unknown[]) => p.evaluate((f: string, args: unknown[]) => (window as any).__ather[f](...args), fn, a)
const zone = () => p.evaluate(() => (window as any).__ather?.zone?.() ?? null)
const hold = async (key: string, ms: number) => { await p.keyboard.down(key); await sleep(ms); await p.keyboard.up(key) }
const walkLoop = async () => { for (const [k, ms] of [['KeyW', 3000], ['KeyD', 1500], ['KeyW', 3000], ['KeyA', 1500], ['KeyS', 3000]] as const) await hold(k, ms) }
const playFor = async (ms: number, play: () => Promise<void>) => { const end = Date.now() + ms; while (Date.now() < end) { await play().catch(() => {}); await sleep(300) } }
const greg = { kind: 'waymark', w: GREG_WAYMARK }
const toWilds = async () => { for (let k = 0; k < 40 && (await zone()) !== 'wilds'; k++) { await A('travel', greg); await sleep(4000) } await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 120000 }); await sleep(4000) }
const toHome = async () => {
  for (let k = 0; k < 12 && (await zone()) !== 'plot'; k++) { await A('travel', { kind: 'home' }); await p.waitForFunction(() => (window as any).__ather.zone() === 'plot', { timeout: 20000 }).catch(() => {}) }
  if ((await zone()) !== 'plot') { console.log(`home never reached: zone ${await zone()}`); await br.close(); process.exit(1) }
}
const stop = async (label: string) => { await gc(); const r = await p.evaluate(() => ({ gl: (window as any).__glMemory?.() ?? null, c: (window as any).__m9gpu.counts() })); console.log(`STOP ${label} ${JSON.stringify(r)}`); return r }

await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => !!(window as any).__ather?.zone, { timeout: 240000 }); await sleep(3000)
await dismissStartCard(p)
if ((await zone()) !== 'plot') await toHome()
await playFor(20000, walkLoop)
await stop('cold-plot')
await toWilds(); await playFor(30000, walkLoop)
await toHome(); await playFor(HOME_S * 1000, walkLoop)
await stop('warm-plot')
const since = await p.evaluate(() => (window as any).__m9gpu.mark()) as number
await toWilds()
let i = 0
await playFor(WMIN * 60000, async () => {   // beta-m9-heap's play: every 4th turn a waymark trip home and back, else wake a node, cast, shoot, walk
  if (i % 4 === 3) { i++
    await A('travel', { kind: 'home' }); await p.waitForFunction(() => (window as any).__ather.zone() === 'plot', { timeout: 60000 }); await sleep(2000)
    await A('travel', greg); await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 60000 }); await sleep(2000); return }
  const ns = await A('nodes') as { x: number; z: number }[] | undefined, n = ns?.[(i++ * 3) % Math.max(1, ns?.length ?? 1)]
  if (n) await A('tp', n.x + 22, n.z + 22, 0.8)
  await p.keyboard.press('KeyQ'); await sleep(400); await p.keyboard.press('KeyR'); await sleep(600)
  for (let s = 0; s < 4; s++) { await p.mouse.down(); await sleep(120); await p.mouse.up(); await sleep(350) }
  await A('setMana', 100); await walkLoop()
  await p.evaluate(() => { const c = (window as any).__ather.combat(); if (c?.keeper) c.keeper.hp = c.keeper.maxHp })
})
await stop('wilds')
await toHome(); await playFor(HOME_S * 1000, walkLoop)
await stop('home')
type Meta = { kind: string; id: number; type: string; t: number; stack: string; disposed?: boolean; gpu: boolean; scene: boolean; lastPath: string; gone: boolean; info: string }
const all = await p.evaluate((s: number) => (window as any).__m9gpu.dump(s), since) as Meta[]
const left = all.filter(m => m.gpu && !m.scene)
console.log(`\nmade since the warm plot: ${all.length} (geo ${all.filter(m => m.kind === 'geo').length}, tex ${all.filter(m => m.kind === 'tex').length}); on the GPU and NOT in the scene at home: ${left.length} (geo ${left.filter(m => m.kind === 'geo').length}, tex ${left.filter(m => m.kind === 'tex').length}); of those JS-collected (no holder, nobody can dispose): ${left.filter(m => m.gone).length}`)
const frames = (s: string) => s.split(' < ').slice(0, 6).join(' < ')
const grp = new Map<string, Meta[]>()
for (const m of left) { const k = `${m.kind} ${m.type} | ${m.lastPath.split('/').filter(Boolean).slice(0, 5).join('/') || '(never seen in a scene)'} | ${m.gone ? 'COLLECTED' : 'alive'}`; const a = grp.get(k) ?? []; a.push(m); grp.set(k, a) }
for (const [k, ms] of [...grp.entries()].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`\n x${ms.length}  ${k}`)
  for (const m of ms.slice(0, 3)) console.log(`    #${m.id} ${m.info} · full path ${m.lastPath || '-'}`)
  const st = new Map<string, number>(); for (const m of ms) st.set(frames(m.stack), (st.get(frames(m.stack)) ?? 0) + 1)
  for (const [s, n] of [...st.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)) console.log(`    made x${n} at: ${s}`)
}
console.log(`\npage errors: ${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
