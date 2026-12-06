// BETA asset audit 2i step 1 (assets, 2026-11-29): WHAT A SESSION LOADS WITH SPIRITS OUT. Measurement only (no asserts on weight; asserts
// only that the setup took: the rigs drawn are the ones seeded). A TEST keeper: fresh NON-owner profile, seeded localStorage, every
// non-GET stubbed, nothing saved. Hour 14, 390x844. Cases (each its own browser context, cache disabled, same walk):
//   0 none     no spirits, no Mana'mal (the audit's newborn baseline)
//   A trio+mm  3 bloomed base spirits following (fox, fox, axolotl) + the Mana'mal Tuskroot
//   B aurl     3 awakened Aurlotl-line (Aurlok, Aurlysse, Aurlis = the 3 heaviest glbs) following
//   C croak    3 awakened Croakarc-line (Croakarkor, Croakarielle, Arcvik) following
// Per case: bytes over the wire by class (CDP encodedDataLength), glb count + names, tris of the rigs drawn, renderer.info memory, JS heap, GPU.
//   --realgpu drops the SwiftShader flags (EliteDesk: real GPU)   npx tsx scripts/asset-spirits-out-check.mts [--url ..] [--realgpu] [--only 0,A]
import puppeteer from 'puppeteer-core'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), real = process.argv.includes('--realgpu'), only = flag('--only', '0,A,B,C').split(',')
const desk = true /* M305 desktop only (was process.argv.includes('--desk')) */   // ask #19 (11-30): 1280x800 desktop (M305: the game is desktop only); + clip modes seen + bones moving per rig
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const BEDS = ['pa', 'pb', 'pc'].map((id, k) => ({ id, item: 'spirit_planter', x: -146, z: 90 + k * 3, q: 0, placedAt: 1 }))
const at0 = Date.now() - 20 * 86400000
const pot = (sp: string, i: number, extra: object = {}) => ({ seed: `mana_seed_${sp}`, at: at0 + i, v: 2, tends: [], bloomed: true, ...extra })
const CASES: Record<string, { name: string; pots: object; mm: boolean }> = {
  '0': { name: 'none', pots: {}, mm: false },
  A: { name: 'trio+mm', pots: { pa: pot('fox', 0), pb: pot('fox', 1), pc: pot('axolotl', 2) }, mm: true },
  B: { name: 'aurl', pots: { pa: pot('axolotl', 0, { element: 'mana', awakened: 'champion' }), pb: pot('axolotl', 1, { element: 'mana', awakened: 'virtuoso' }), pc: pot('axolotl', 2, { element: 'mana', awakened: 'ace' }) }, mm: false },
  C: { name: 'croak', pots: { pa: pot('frog', 0, { element: 'storm', awakened: 'champion' }), pb: pot('frog', 1, { element: 'storm', awakened: 'virtuoso' }), pc: pot('frog', 2, { element: 'storm', awakened: 'ace' }) }, mm: false },
}
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const cls = (u: string, mime: string, type: string) => /\.glb(\?|$)/.test(u) ? 'glb' : /\.(png|jpe?g|webp|gif|svg|ktx2?)(\?|$)/.test(u) || /^image\//.test(mime) ? 'image' : /\.js(\?|$)/.test(u) || type === 'Script' ? 'js' : /\.(woff2?|ttf)(\?|$)/.test(u) ? 'font' : /\.(bin|biome|gz)(\?|$)|\/open\/continent/.test(u) ? 'world-data' : type === 'Document' ? 'html' : 'other'
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: real ? ['--no-sandbox', '--mute-audio'] : ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const rows: any[] = []
try {
  for (const k of only) {
    const C = CASES[k]; if (!C) continue
    const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport(desk ? { width: 1280, height: 800 } : { width: 1280, height: 800 })
    const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.goto(`${url}/api/owner`, { waitUntil: 'load', timeout: 60000 })
    const owner = await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))
    if (owner) { console.log('REFUSED: this profile is the owner'); process.exit(2) }
    await p.evaluateOnNewDocument((s: any) => {
      const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
      if (sessionStorage.getItem('asc')) return; sessionStorage.setItem('asc', '1')
      const ids = Object.keys(s.pots)
      localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
      localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces: s.beds.filter((b: any) => ids.includes(b.id)), walls: {} }))
      localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut))
      localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: s.pots, met: [] }))
      localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(ids)); localStorage.setItem('ather.spiritParty.v1', JSON.stringify(ids))
      localStorage.setItem('open.companion.v1', JSON.stringify(s.mm ? { active: 'tuskroot', met: ['tuskroot'], sentHome: false } : { active: null, met: [], sentHome: true }))
    }, { pots: C.pots, beds: BEDS, tut: TUT, mm: C.mm })
    const cdp = await p.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    const reqs = new Map<string, { u: string; mime: string; type: string }>(); const bytes: Record<string, { n: number; b: number }> = {}; const glbs: string[] = []
    cdp.on('Network.responseReceived', (e: any) => reqs.set(e.requestId, { u: e.response.url, mime: e.response.mimeType ?? '', type: e.type }))
    cdp.on('Network.loadingFinished', (e: any) => { const r = reqs.get(e.requestId); if (!r) return; const c = cls(r.u, r.mime, r.type); (bytes[c] ??= { n: 0, b: 0 }); bytes[c].n++; bytes[c].b += e.encodedDataLength; if (c === 'glb') glbs.push(`${r.u.split('/').pop()!.split('?')[0]}:${e.encodedDataLength}`) })
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(5000)
    await dismissStartCard(p); await sleep(600)
    // same walk for every case: stay by the beds, then 10 m out and back (the formation follows), so every follower's glb is asked for
    const modes: Record<string, string[]> = {}
    for (let t = 0; t < 40; t++) { await p.evaluate((x: number, z: number) => (window as any).__ather?.tp?.(x, z, 0), -139 + (t % 8 < 4 ? 0 : -10), 97); await sleep(500)
      const ms = await p.evaluate(() => [...(((window as any).__spiritModel?.rigs ?? new Map()) as Map<string, any>).values()].map(r => [r.id, String(r.mode)]))
      for (const [id, md] of ms) if (!(modes[id] ??= []).includes(md)) modes[id].push(md) }
    // bones moving = a clip is playing: every rig's skeleton bone quaternions, 400 ms apart
    const boneQ = () => p.evaluate(() => Object.fromEntries([...(((window as any).__spiritModel?.rigs ?? new Map()) as Map<string, any>).values()].map(r => {
      let q: number[] = []; for (const g of Object.values(r?.body?.meshes ?? {}) as any[]) { const sk = g?.skeleton; if (sk) { q = sk.bones.flatMap((b: any) => b.quaternion.toArray()); break } } return [r.id, q] })))
    const q0 = await boneQ(); await sleep(400); const q1 = await boneQ()
    const moving = Object.fromEntries(Object.keys(q0).map(id => [id, +Math.max(0, ...q0[id].map((v: number, i: number) => Math.abs(v - (q1[id]?.[i] ?? v)))).toFixed(4)]))
    const m = await p.evaluate(() => {
      const P = (window as any).__spiritModel, out: any = { rigs: [] }
      for (const [id, r] of (P?.rigs ?? new Map()) as Map<string, any>) {
        let tris = 0; const meshes = r?.body?.meshes ?? {}
        for (const g of Object.values(meshes) as any[]) { try { const ge = g.geometry; tris += (ge.index ? ge.index.count : ge.getAttribute('position').count) / 3 } catch { /* */ } }
        out.rigs.push({ id, tris: Math.round(tris), h: r?.h })
      }
      out.urls = P ? Object.keys(P.urls ?? {}).filter((u: string) => P.urls[u] && /rigged/.test(u)) : []
      out.gl = (window as any).__glMemory?.() ?? null
      out.heapMB = (performance as any).memory ? Math.round((performance as any).memory.usedJSHeapSize / 1048576) : null
      const c = document.createElement('canvas').getContext('webgl2')!, e = c.getExtension('WEBGL_debug_renderer_info'); out.gpu = e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'
      return out
    })
    const tot = Object.values(bytes).reduce((a, v) => a + v.b, 0)
    rows.push({ case: k, name: C.name, totalMB: +(tot / 1048576).toFixed(2), byClass: Object.fromEntries(Object.entries(bytes).map(([c, v]) => [c, `${v.n} / ${(v.b / 1048576).toFixed(2)} MB`])), glbs, rigs: m.rigs, rigTris: m.rigs.reduce((a: number, r: any) => a + r.tris, 0), modes, moving, gl: m.gl, heapMB: m.heapMB, gpu: m.gpu, errs: errs.length })
    console.log(JSON.stringify(rows[rows.length - 1]))
    await ctx.close()
  }
} finally { await br.close() }
