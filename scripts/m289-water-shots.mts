// ── BETA M289: STYLISED WATER on prod: a Glade pond, a Wilds pond and the sea, at day / dusk / night, plus ?water=off (the old flat
// water) at day for the before. Owner, fresh keeper (birth gate -> born in the Glade). The Glade pond = the centre of the biggest
// painted pond (glade-edits, gladePonds), the Wilds pond = w0_1 (-174,658), the sea = the nearest ground under the sea level found
// round Greg's waymark (in the page). Also a gauge reading + __ather.breakdown water rows per view, and 0 page errors.
//   OWNER_KEY=... npx tsx scripts/m289-water-shots.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--vw 390] [--out dir] [--hours 13,19,23]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { parseGladeLayer, gladePonds } from '../src/app/shimmer/open/ather/glade-layer'
import { GLADE_CELL, GLADE_SIZE, GLADE_TILE_CENTER } from '../src/app/shimmer/world/glade-builder'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'd3d12')
const VW = Number(flag('--vw', '390')), out = flag('--out', '/tmp/m289-water'); mkdirSync(out, { recursive: true })
const HOURS = flag('--hours', '13,19,23').split(',').map(Number)
const KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const gauge = (p: Page) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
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
// the walker's forward is (-sin yaw, -cos yaw): to look from (fx, fz) at (tx, tz)
const face = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz))
const rows: unknown[] = []

// the Glade pond: the biggest 4-connected group of painted cells, its middle cell
async function gladePond(): Promise<{ x: number; z: number; cells: number } | null> {
  const j = await (await fetch(`${url}/shimmer/open/glade-edits`)).json() as any
  const L = parseGladeLayer(j?.tiles ? j : j?.published ?? j?.draft ?? j)
  const cells = gladePonds(L); if (!cells.length) return null
  const key = (i: number, jj: number) => `${i},${jj}`, set = new Map(cells.map(c => [key(c.i, c.j), c])), seen = new Set<string>()
  let best: typeof cells = []
  for (const c of cells) {
    if (seen.has(key(c.i, c.j))) continue
    const grp: typeof cells = [], st = [c]; seen.add(key(c.i, c.j))
    while (st.length) { const q = st.pop()!; grp.push(q); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(q.i + di, q.j + dj), n = set.get(k); if (n && !seen.has(k)) { seen.add(k); st.push(n) } } }
    if (grp.length > best.length) best = grp
  }
  // a SHORE cell (wet, its +z neighbour dry and the next 3 dry too) of the biggest group, nearest the group's middle: stand on the
  // dry side 14 m out, facing -z across the water
  const mi = best.reduce((a, c) => a + c.i, 0) / best.length, mj = best.reduce((a, c) => a + c.j, 0) / best.length
  const shore = best.filter(c => [1, 2, 3, 4].every(d => !set.has(key(c.i, c.j + d))) && [1, 2, 3, 4, 5, 6].every(d => set.has(key(c.i, c.j - d))))
  const pick = (shore.length ? shore : best).reduce((a, c) => (Math.hypot(c.i - mi, c.j - mj) < Math.hypot(a.i - mi, a.j - mj) ? c : a))
  return { x: GLADE_TILE_CENTER.x - GLADE_SIZE / 2 + (pick.i + 0.5) * GLADE_CELL, z: GLADE_TILE_CENTER.z - GLADE_SIZE / 2 + (pick.j + 1) * GLADE_CELL, cells: best.length }
}
async function waterRows(p: Page) {
  const b = await p.evaluate(() => (window as any).__ather?.breakdown?.(2)).catch(() => null) as any
  if (!b) return null
  const w = (b.byGeometry ?? []).filter((x: any) => /#7cc2d6|#4aa0d0/.test(x.key))
  return { calls: b.calls, tris: b.tris, water: w.map((x: any) => `${x.calls}c ${x.tris}t ${x.key}`) }
}
async function shot(p: Page, name: string, extra: Record<string, unknown>) {
  await sleep(2500)
  const g = await gauge(p), w = await waterRows(p)
  await p.screenshot({ path: `${out}/${name}.png` })
  const st = await p.evaluate(() => (window as any).__ather?.state?.()) as any
  rows.push({ name, ...extra, gauge: g, breakdown: w, at: st ? { x: +st.px.toFixed(1), z: +st.pz.toFixed(1) } : null })
  console.log(`  SHOT ${name}: at ${st?.px?.toFixed(0)},${st?.pz?.toFixed(0)} gauge ${g?.calls}c/${Math.round((g?.tris ?? 0) / 1000)}k fps ${g?.fps} | water ${w?.water?.join(' ; ') ?? '-'}`)
}

try {
  if (!KEY) throw new Error('needs OWNER_KEY')
  const pond = await gladePond()
  ok(!!pond, `the Glade has a painted pond (${pond?.cells} cells at ${pond?.x.toFixed(0)},${pond?.z.toFixed(0)})`)
  const ctx = await br.createBrowserContext(), p = await ctx.newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && /shader|WebGLProgram|GLSL|ERROR: 0:/i.test(t)) errs.push('SHADER ' + t.slice(0, 300)) })
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?hour=13`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 120000), 'fresh profile: the birth gate')
  await tapText(p, /^BE BORN/)
  ok(await until(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 60000), 'the creator')
  await (await p.$('[data-creator-done]'))?.click()
  await sleep(1500); await dismissStartCard(p, 30000).catch(() => false)
  ok(await until(async () => (await A('zone')) === 'glade', 90000), 'born in the Glade')
  let sea: { x: number; z: number; sx: number; sz: number } | null = null
  const runs: [string, number][] = [['off', 13], ...HOURS.map(h => ['high', h] as [string, number])]
  const qsOf = (q: string, hour: number) => `hour=${hour}${q === 'off' ? '&water=off' : ''}`, tagOf = (q: string, hour: number) => (q === 'off' ? 'off' : 'h' + String(hour).padStart(2, '0'))
  for (const [q, hour] of runs) {
    const qs = qsOf(q, hour), tag = tagOf(q, hour)
    // the Glade (all hours first: a reload keeps the keeper's zone, so the Wilds come after)
    await p.goto(`${url}/shimmer/open/ather?${qs}`, { waitUntil: 'load', timeout: 240000 })
    await sleep(3000); await dismissStartCard(p, 30000).catch(() => false)
    ok(await until(async () => (await A('zone')) === 'glade', 90000), `${tag}: in the Glade`)
    await p.keyboard.press('Backquote'); await sleep(30000)   // the Glade keeps loading after arrival
    if (pond) {
      const vx = pond.x, vz = pond.z + 14, yaw = face(vx, vz, pond.x, pond.z - 30)
      await A('pin', false); await A('gladeAt', vx, vz, yaw); await sleep(4000); await p.keyboard.press('Shift'); await sleep(400)
      await A('pin', true); await A('look', yaw, -0.42)
      await shot(p, `glade-pond-${tag}-${VW}`, { zone: 'glade', hour, q })
      await A('pin', false)
    }
  }
  for (const [q, hour] of runs) {
    const qs = qsOf(q, hour), tag = tagOf(q, hour)
    // the Wilds
    await p.goto(`${url}/shimmer/open/ather?${qs}&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
    ok(await until(async () => (await A('zone')) === 'wilds', 240000), `${tag}: in the Wilds`)
    await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
    await p.keyboard.press('Backquote'); await sleep(6000)
    if (!sea) {
      sea = await p.evaluate(() => {
        const g = (window as any).__ather, st = g.state(), X = st.px, Z = st.pz
        let best: { x: number; z: number; d: number } | null = null
        for (let x = X - 1500; x <= X + 1500; x += 25) for (let z = Z - 1500; z <= Z + 1500; z += 25) {
          let wet = true
          for (let a = -50; a <= 50 && wet; a += 25) for (let b = -50; b <= 50 && wet; b += 25) { const y = g.ground(x + a, z + b); if (!Number.isFinite(y) || y > -1.5 || y < -14) wet = false }
          if (!wet) continue
          const d = Math.hypot(x - X, z - Z); if (!best || d < best.d) best = { x, z, d }
        }
        if (!best) return null
        // stand on the first dry ground walking back toward the waymark, 20 m inland of the water's edge
        const L = best.d, ux = (X - best.x) / L, uz = (Z - best.z) / L
        for (let t = 5; t < L; t += 2) { const y = g.ground(best.x + ux * t, best.z + uz * t); if (Number.isFinite(y) && y > 0.4) return { x: best.x, z: best.z, sx: best.x + ux * (t + 10), sz: best.z + uz * (t + 10) } }
        return null
      }) as typeof sea
      ok(!!sea, `found the sea near the waymark (${sea ? `${sea.x},${sea.z} from ${sea.sx.toFixed(0)},${sea.sz.toFixed(0)}` : 'none'})`)
    }
    const views: [string, number, number, number, number][] = [['wilds-pond', -174, 700, -174, 640]]
    if (sea) views.push(['sea', sea.sx, sea.sz, sea.x, sea.z])
    for (const [name, vx, vz, tx, tz] of views) {
      await p.evaluate((X, Z) => { const g = (window as any).__ather; g.pin?.(false); g.tp(X, Z, 0) }, vx, vz)
      await sleep(16000)
      await p.evaluate((X, Z) => { const g = (window as any).__ather; g.tp(X, Z, 0); g.pin?.(true) }, vx, vz)
      await p.keyboard.press('ShiftLeft'); await sleep(200)
      await A('look', face(vx, vz, tx, tz), -0.4)
      await shot(p, `${name}-${tag}-${VW}`, { zone: 'wilds', hour, q })
      await A('pin', false)
    }
  }
  writeFileSync(`${out}/m289-water-${VW}.json`, JSON.stringify(rows, null, 1))
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
await br.close()
console.log(`m289-water-shots: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
