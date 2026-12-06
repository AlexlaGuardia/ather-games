// ── BETA M308: WHY THE SPRINGS VIEW IS OVER THE 400k TRIS BUDGET (grass off) — gauge + window.__ather.breakdown() per view ──────
// Owner, fresh scratch keeper, hour 13, ?grass=off. The SAME poses m285s2-grass-wilds reads (yaw PI, pitch -0.18): Greg's waymark,
// the nearest Mana Springs square (-400,-200), the dawnwood spot (130,1400). For each page variant (--q list, '|' separated, e.g.
// '|&sunshadow=0') and each view: gauge median (renderer.info: main pass + the shadow pass when it renders) then the breakdown
// (main pass only, shared/scene-breakdown.ts) by subtree + by geometry, top --top by tris. Asserts only 0 page errors, unless
// --budget is given: then every view's median tris must be under it (the M308 done-check: --budget 400000).
//   tools/edesk-check.sh scripts/m308-springs-breakdown.mts --gl d3d12 --vw 1280 [--q '|&sunshadow=0'] [--secs 8] [--top 20] [--budget 400000]
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { wildsAt } from './lib/wilds-tp.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), secs = Number(flag('--secs', '8'))
const VW = Number(flag('--vw', '1280')), TOP = Number(flag('--top', '20')), out = flag('--out', '/tmp/m308-springs'); mkdirSync(out, { recursive: true })
const QS = flag('--q', '').split('|'), budget = Number(flag('--budget', '0')), only = flag('--only', '').split(',').filter(Boolean)
const GRASS = flag('--grass', 'off')   // M310: --grass blades reads a High run with its grass (default off = the M308 reading)
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const gauge = (p: any) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
const VIEWS: [string, number, number][] = [['greg', -298, 302], ['springs', -400, -200], ['dawnwood', 130, 1400]]
const rows: any[] = []
const fmt = (x: any) => `${String(x.calls).padStart(4)} calls ${String(x.tris).padStart(8)} tris ${String(x.meshes).padStart(4)} meshes ${String(x.culled).padStart(4)} culled  ${x.key}`
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  for (const q of QS) {
    const ctx = await br.createBrowserContext(), p = await ctx.newPage()
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
    await p.setViewport({ width: VW, height: Math.round(VW * 9 / 16) })
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    // three announces every Scene / renderer to window.__THREE_DEVTOOLS__ ('observe'): keep the scenes so --probe can walk the live one
    await p.evaluateOnNewDocument(() => { const t = new EventTarget(); (window as any).__m308Scenes = []; t.addEventListener('observe', (e: any) => { if (e.detail?.isScene) (window as any).__m308Scenes.push(e.detail) }); (window as any).__THREE_DEVTOOLS__ = t })
    await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
    await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg&grass=${GRASS}${q}`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), `[${q || 'base'}] in the Wilds`)
    await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
    await p.keyboard.press('Backquote')
    ok(await until(async () => ((await gauge(p))?.calls ?? 0) > 0, 30000), `[${q || 'base'}] gauge on`)
    await sleep(4000)
    for (const [name, x, z] of VIEWS) {
      if (only.length && !only.includes(name)) continue
      try { await wildsAt(p, x, z, { yaw: Math.PI, tol: 30, settle: 2500 }) } catch (e) { ok(false, `${name}: ${String(e).slice(0, 160)}`); continue }
      await p.keyboard.press('ShiftLeft'); await sleep(150)
      await p.evaluate((Y: number, P: number) => (window as any).__ather.look(Y, P), Math.PI, -0.18)
      await until(() => p.evaluate(() => ((window as any).__groundPending?.() ?? 0) === 0), 40000)
      await sleep(2500)
      const s: any[] = []
      for (let t = 0; t < secs; t++) { await sleep(1000); const r = await gauge(p); if (r?.calls) s.push(r) }
      const r = { calls: med(s.map(v => v.calls)), tris: med(s.map(v => v.tris)), trisMax: Math.max(0, ...s.map(v => v.tris)), fps: med(s.map(v => v.fps)) }
      const b = await p.evaluate(() => (window as any).__ather?.breakdown?.(3))
      const sh = await p.evaluate(() => (window as any).__sunShadow ?? null)
      const st = await p.evaluate(() => (window as any).__ather.state())
      console.log(`  READING [${q || 'base'}] ${name} ${VW}: fps ${r.fps.toFixed(1)} · calls ${r.calls} · tris ${r.tris} (max ${r.trisMax}) @(${st.px.toFixed(0)},${st.pz.toFixed(0)}) [${gl}]`)
      if (sh) console.log(`    sunShadow: on ${sh.on} renders ${sh.renders} bodies ${sh.bodies} props ${sh.props} copies ${sh.copies} sources ${sh.sources}`)
      if (b) {
        console.log(`    breakdown est (main pass): ${b.calls} calls / ${b.tris} tris, culled calls ${b.culledCalls}`)
        console.log('    -- by tris (subtree) --'); [...b.bySubtree].sort((a: any, c: any) => c.tris - a.tris).slice(0, TOP).forEach((x: any) => console.log('     ', fmt(x)))
        console.log('    -- by tris (geometry) --'); [...b.byGeometry].sort((a: any, c: any) => c.tris - a.tris).slice(0, TOP).forEach((x: any) => console.log('     ', fmt(x)))
        writeFileSync(`${out}/breakdown-${name}-${(q || 'base').replace(/[^a-z0-9=]/gi, '_')}-${VW}.json`, JSON.stringify({ q, r, sh, b }, null, 1))
      }
      if (process.argv.includes('--probe')) {   // name the big meshes: who they are (parent chain, material, shader head, attributes)
        const big = await p.evaluate(() => { const out: string[] = []; const sc = ((window as any).__m308Scenes ?? []).reduce((x: any, y: any) => (!x || y.children.length > x.children.length ? y : x), null)
          const seen = new Set<any>(); const walk = (o: any, path: string[]) => { if (seen.has(o)) return; seen.add(o)
            const g = o.geometry; if (o.isMesh && g && o.visible) { const n = g.index ? g.index.count : g.attributes.position.count; const t = Math.floor(n / 3) * (o.isInstancedMesh ? o.count : 1)
              if (t > 5000) { const m = Array.isArray(o.material) ? o.material[0] : o.material
                out.push(`${t} tris ${o.type} name=${o.name || '-'} mat=${m?.type}${m?.name ? ':' + m.name : ''} attrs=${Object.keys(g.attributes).join(',')} pos=(${o.getWorldPosition(new o.position.constructor()).toArray().map((v: number) => v.toFixed(0)).join(',')}) path=${path.slice(-4).join('>')} vs=${(m?.vertexShader ?? '').replace(/\s+/g, ' ').slice(0, 90)}`) } }
            o.children?.forEach((c: any, i: number) => walk(c, [...path, `${i}${c.name ? ':' + c.name : ''}${c.type === 'Group' ? '' : ':' + c.type}`])) }
          if (sc) walk(sc, []); return sc ? out : ['(no __r3fScene)'] })
        big.forEach((l: string) => console.log('    BIG', l))
      }
      rows.push({ q, view: name, ...r })
      if (budget) ok(r.tris < budget, `[${q || 'base'}] ${name}: median tris under ${budget} (${r.tris})`)
      await p.screenshot({ path: `${out}/${name}-${(q || 'base').replace(/[^a-z0-9=]/gi, '_')}-${VW}.jpg`, type: 'jpeg', quality: 75 })
    }
    await ctx.close()
  }
  console.log('  SUMMARY'); rows.forEach(r => console.log(`    [${r.q || 'base'}] ${r.view.padEnd(9)} ${r.calls} calls · ${r.tris} tris · fps ${r.fps.toFixed(1)}`))
  writeFileSync(`${out}/readings-${VW}.json`, JSON.stringify(rows, null, 1))
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m308-springs-breakdown: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
