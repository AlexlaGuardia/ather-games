// ── BETA M299: WHO DRAWS WHAT in the GLADE (owner gauge + window.__ather.breakdown(), shared/scene-breakdown.ts) ─────────────
// Owner, FRESH keeper (birth gate -> creator -> born in Greg's garden = the tutorial start), hour 13. Gauge on, then for each
// vantage (the born spot as spawned, then the same spot facing N/E/S/W, keeper pinned so the camera holds): the gauge reading
// (median of --secs samples), a shot (--out) and the breakdown tables. Budget (Alex 11-29 @1280): <= 100 calls / 150k tris.
//   OWNER_KEY=... npx tsx scripts/m299-glade-breakdown.mts [--url https://ather.games] [--gl swiftshader|d3d12] [--vw 390|1280] [--secs 8] [--top 25] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), secs = Number(flag('--secs', '8'))
const VW = Number(flag('--vw', '390')), TOP = Number(flag('--top', '25')), out = flag('--out', '/tmp/m299-breakdown'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const gauge = (p: Page) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0), geo: +(d.geo || 0) } })
const tapText = async (p: Page, re: RegExp) => {
  const box = await p.evaluate((src: string) => {
    const rx = new RegExp(src, 'i'); let best: DOMRect | null = null, area = Infinity
    for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) {
      const t = (e.innerText ?? '').trim(); if (!t || !rx.test(t) || t.length > 40) continue
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue
      if (r.width * r.height < area) { area = r.width * r.height; best = r }
    }
    return best && { x: best.x + best.width / 2, y: best.y + best.height / 2 }
  }, re.source)
  if (!box) return false
  await p.mouse.click(box.x, box.y); return true
}
const summary: Record<string, unknown> = {}
try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 120000), 'fresh profile: the birth gate')
  await tapText(p, /^BE BORN/)
  ok(await until(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 60000), 'the creator')
  await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
  await sleep(1500); await dismissStartCard(p, 30000).catch(() => false)
  ok(await until(async () => (await A('zone')) === 'glade', 90000), 'born in the Glade')
  await sleep(4000)
  await p.keyboard.press('Backquote')
  ok(await until(async () => ((await gauge(p))?.calls ?? 0) > 0, 30000), 'gauge on')
  await sleep(45000)   // the Glade keeps loading for ~40 s after birth (geo 207 -> 450+): read it settled
  const st0 = await A('state') as { px: number; pz: number; yaw: number } | null
  const X = st0?.px ?? 0, Z = st0?.pz ?? 0
  console.log(`  born at x ${X.toFixed(1)} z ${Z.toFixed(1)} yaw ${st0?.yaw?.toFixed(2)}`)
  // M299 s2: views = R m from Greg on each side, facing him: the camera looks across him at 4 different quarters of the Glade.
  // the point the talk camera turns to (window.__talkLook.at: Greg's head, or the dewbears), else Greg's spot
  const G = await p.evaluate(() => ((window as any).__talkLook?.at ?? (window as any).__glade?.greg) as { x: number; z: number } | undefined)
  ok(!!G, `the talk camera's focus (${G?.x?.toFixed(1)}, ${G?.z?.toFixed(1)})`)
  const R = 9, gx = G?.x ?? X, gz = G?.z ?? Z
  // the walker's forward is (-sin yaw, -cos yaw): from (gx + dx, gz + dz) Greg is at yaw atan2(dx, dz)
  const views: [string, number, number, number][] = [['spawn', X, Z, st0?.yaw ?? 0], ...([['N', 0, -R], ['E', R, 0], ['S', 0, R], ['W', -R, 0]] as const).map(([n, dx, dz]) => [n, gx + dx, gz + dz, Math.atan2(dx, dz)] as [string, number, number, number])]
  const camYaws: number[] = []
  for (const [name, vx, vz, yaw] of views) {
    // a key first: 45 s of quiet put the camera in idle drift (idle-mode.ts IDLE_AFTER 25 s), which overrode look() and was
    // the real reason the s1 views all faced one way; input hands the view back, THEN we set it (and read inside 25 s)
    await A('pin', false); await A('gladeAt', vx, vz, yaw); await sleep(4000); await p.keyboard.press('Shift'); await sleep(400)
    await A('pin', true); await A('look', yaw, -0.08); await sleep(1500)
    const cam = await p.evaluate(() => { const st = (window as any).__ather?.state?.(); return st ? { x: st.px as number, z: st.pz as number, yaw: st.yaw as number } : null })
    if (cam) camYaws.push(cam.yaw)
    console.log(`  VIEW ${name}: asked x ${vx.toFixed(1)} z ${vz.toFixed(1)} yaw ${yaw.toFixed(2)} -> at x ${cam?.x?.toFixed(1)} z ${cam?.z?.toFixed(1)} yaw ${cam?.yaw?.toFixed(2)}`)
    const samples: any[] = []
    for (let t = 0; t < secs; t++) { await sleep(1000); const s = await gauge(p); if (s?.calls) samples.push(s) }
    const r = { fps: med(samples.map(s => s.fps)), calls: med(samples.map(s => s.calls)), callsMax: Math.max(...samples.map(s => s.calls)), tris: med(samples.map(s => s.tris)), geo: med(samples.map(s => s.geo)) }
    console.log(`  READING glade ${VW} ${name}: fps ${r.fps.toFixed(1)} · calls ${r.calls} (max ${r.callsMax}) · tris ${r.tris} · geo ${r.geo}  [${gl}]`)
    summary[name] = r
    await p.screenshot({ path: `${out}/glade-${VW}-${name}.png` })
    {
      const b = await p.evaluate(() => (window as any).__ather?.breakdown?.(3))
      ok(!!b, `breakdown() answers (${name})`)
      if (b) {
        console.log(`  BREAKDOWN ${name} est: calls ${b.calls} · tris ${b.tris} · culled calls ${b.culledCalls}`)
        Object.assign(r, { bCalls: b.calls, bTris: b.tris })   // the gauge lags a view (s1): the breakdown is read NOW
        const fmt = (x: any) => `${String(x.calls).padStart(4)} calls ${String(x.tris).padStart(8)} tris ${String(x.meshes).padStart(4)} meshes ${String(x.culled).padStart(4)} culled  ${x.key}`
        console.log('  -- by subtree --'); b.bySubtree.slice(0, TOP).forEach((x: any) => console.log('   ', fmt(x)))
        console.log('  -- by tris (subtree) --'); [...b.bySubtree].sort((a: any, c: any) => c.tris - a.tris).slice(0, 12).forEach((x: any) => console.log('   ', fmt(x)))
        console.log('  -- by geometry --'); b.byGeometry.slice(0, TOP).forEach((x: any) => console.log('   ', fmt(x)))
        console.log('  -- by tris (geometry) --'); [...b.byGeometry].sort((a: any, c: any) => c.tris - a.tris).slice(0, 12).forEach((x: any) => console.log('   ', fmt(x)))
        writeFileSync(`${out}/breakdown-${VW}-${name}.json`, JSON.stringify({ reading: r, b }, null, 1))
      }
    }
  }
  await A('pin', false)
  const worst = Object.values(summary).reduce((m: any, r: any) => ({ calls: Math.max(m.calls, r.calls), tris: Math.max(m.tris, r.tris), bCalls: Math.max(m.bCalls, r.bCalls ?? 0), bTris: Math.max(m.bTris, r.bTris ?? 0) }), { calls: 0, tris: 0, bCalls: 0, bTris: 0 }) as { calls: number; tris: number; bCalls: number; bTris: number }
  console.log(`  WORST glade ${VW}: breakdown calls ${worst.bCalls} · tris ${worst.bTris} | gauge calls ${worst.calls} · tris ${worst.tris}  (budget 100 / 150000 @1280)`)
  const spread = camYaws.slice(1).map(a => camYaws.slice(1).map(b => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))))).flat()
  ok(camYaws.length === 5 && Math.max(...spread) > 2.5, `the 4 views really face 4 ways (camera yaws ${camYaws.map(y => y.toFixed(2)).join(' ')})`)
  writeFileSync(`${out}/summary-${VW}.json`, JSON.stringify({ worst, summary }, null, 1))
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m299-glade-breakdown: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
