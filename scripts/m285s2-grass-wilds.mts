// ── BETA M285 s2: blade grass WILDS-WIDE (blade-grass.ts / blade-grass-view.tsx) on prod ───────────────────────────────────────
// Default leg = a PLAIN browser, no owner key (Alex 11-30: public, "id like to test if i can with a guest"). --owner adds the key.
// Two pages, same session: grass ON (pinned ?grassd=1 so the auto step-down cannot turn it off mid-reading) then ?grass=off.
// Views (each: tp, wait for the ground, gauge median over --secs): Greg's waymark, the nearest Mana Springs square, the map's west
// edge, the dawnwood spot (130,1400). Then (ON page) the mask asserts at the nearest painted pond / open water / road / Scald square:
// the laid blades read against the WORLD (__grass.audit: biome, water level + pond boxes, path ribbon, zone square) = 0 wrong.
// Also one UNPINNED page leg: grass on by default, what the auto step-down did (density / steps) after 20 s.
//   tools/edesk-check.sh scripts/m285s2-grass-wilds.mts --gl d3d12 --vw 1280 [--owner] [--secs 8] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), gl = flag('--gl', 'swiftshader'), secs = Number(flag('--secs', '8'))
const VW = Number(flag('--vw', '1280')), out = flag('--out', '/tmp/m285s2-grass'); mkdirSync(out, { recursive: true })
const owner = process.argv.includes('--owner'), KEY = process.env.OWNER_KEY ?? ''
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0; const fails: string[] = []; const errs: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; console.log('  ok  ', m) } else { fails.push(m); console.log('  FAIL', m) } }
const until = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f().catch(() => false)) return true; await sleep(1000) } return false }
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }
const who = owner ? 'owner' : 'guest'
type Pt = { x: number; z: number } | null
const rows: Record<string, unknown>[] = []

async function open(q: string) {
  const p = await (await br.createBrowserContext()).newPage()
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  p.on('console', m => { if (m.type() === 'error' && /shader|program|webgl/i.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)) })
  await p.setViewport(VW === 390 ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: VW, height: Math.round(VW * 9 / 16) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  if (owner) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg&tune=1${q}`, { waitUntil: 'load', timeout: 240000 })
  ok(await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000), `[${q || 'default'}] in the Wilds (${who})`)
  await sleep(6000); await dismissStartCard(p, 30000).catch(() => false)
  await p.keyboard.press('Backquote')
  return p
}
const gaugeOf = (p: any) => p.evaluate(() => { const g = document.querySelector('[data-perf-gauge]') as HTMLElement | null; if (!g) return null; const d = g.dataset; return { fps: +(d.fps || 0), calls: +(d.calls || 0), tris: +(d.tris || 0) } })
async function go(p: any, x: number, z: number, yaw: number, pitch = -0.18) {
  // a fresh keeper who falls (the sea, a void) wakes in the Glade: walk back out through ?waymark=greg before the next tp
  if (await p.evaluate(() => (window as any).__ather?.zone?.()) !== 'wilds') {
    await p.goto(p.url(), { waitUntil: 'load', timeout: 240000 })
    await until(() => p.evaluate(() => (window as any).__ather?.zone?.() === 'wilds'), 240000); await sleep(6000)
    await dismissStartCard(p, 30000).catch(() => false); await p.keyboard.press('Backquote'); await sleep(2000)
  }
  await p.evaluate((X: number, Z: number, Y: number, P: number) => { const g = (window as any).__ather; g.pin?.(false); g.tp(X, Z, Y); g.look(Y, P) }, x, z, yaw, pitch)
  await sleep(2500)
  await p.evaluate((X: number, Z: number, Y: number, P: number) => { const g = (window as any).__ather; g.tp(X, Z, Y); g.look(Y, P) }, x, z, yaw, pitch)
  await until(() => p.evaluate(() => ((window as any).__groundPending?.() ?? 0) === 0), 40000)
  await sleep(2500)
  const st = await p.evaluate(() => { const g = (window as any).__ather; const s = g.state(); return { zone: g.zone?.(), x: s.px as number, z: s.pz as number } })
  if (st.zone !== 'wilds' || Math.hypot(st.x - x, st.z - z) > 30) throw new Error(`tp to (${x.toFixed(0)},${z.toFixed(0)}) landed in ${st.zone} at (${st.x.toFixed(0)},${st.z.toFixed(0)})`)
}
async function read(p: any, view: string, mode: string) {
  const s: { fps: number; calls: number; tris: number }[] = []
  for (let t = 0; t < secs; t++) { await sleep(1000); const g = await gaugeOf(p); if (g?.calls) s.push(g) }
  const r = { fps: med(s.map(x => x.fps)), calls: med(s.map(x => x.calls)), tris: med(s.map(x => x.tris)) }
  const blades = await p.evaluate(() => (window as any).__grass?.blades?.() ?? 0)
  const pos = await p.evaluate(() => { const s = (window as any).__ather.state(); return { x: Math.round(s.px), z: Math.round(s.pz) } })
  console.log(`  READING ${view} grass=${mode} ${VW} ${who}: fps ${r.fps.toFixed(1)} · calls ${r.calls} · tris ${r.tris} · blades ${blades} @(${pos.x},${pos.z})  [${gl}]`)
  rows.push({ view, mode, vw: VW, who, ...r, blades, pos })
  await p.screenshot({ path: `${out}/${view}-${mode}-${VW}.jpg`, type: 'jpeg', quality: 80 })
  return { ...r, blades }
}

try {
  if (owner && !KEY) throw new Error('--owner needs OWNER_KEY')
  // ── leg 1: grass ON, pinned density ──
  const on = await open('&grassd=1')
  const hasGauge = await until(async () => ((await gaugeOf(on))?.calls ?? 0) > 0, 30000)
  if (owner) ok(hasGauge, 'gauge on (owner)'); else console.log(`  (guest: the M283 gauge is owner-only, ${hasGauge ? 'yet it answered' : 'no readings'}; this leg proves visibility + the mask)`)
  ok(await on.evaluate(() => !!(window as any).__grass), `blade grass mounted for the ${who} with no ?grass= flag`)
  await sleep(6000)
  const greg = await on.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px as number, z: s.pz as number } })
  const sp = await on.evaluate((x: number, z: number) => (window as any).__grass.spots(x, z), greg.x, greg.z) as Record<string, Pt>
  // the map edge from the index itself (the probe's edge rides a later build): westmost land tile of Greg's row, its westmost node
  sp.edge = await on.evaluate(async (z: number) => { const d = await (await fetch('/open/wilds/tiles.json')).json(); const ty = Math.floor((z + 500) / 1000)
    const row = d.tiles.filter((t: any) => t.ty === ty && t.nodes.length); if (!row.length) return null
    const t = row.reduce((a: any, b: any) => (b.tx < a.tx ? b : a)), n = t.nodes.reduce((a: any, b: any) => (b.x < a.x ? b : a)); return { x: t.tx * 1000 + n.x, z: t.ty * 1000 + n.z } }, greg.z)
  console.log('  spots', JSON.stringify(sp))
  // mask asserts: stand at each spot, the blades laid round the keeper read against the world
  const audits: Record<string, any> = {}
  for (const k of ['pond', 'water', 'road', 'scald'] as const) {
    const pt = sp[k]; if (!pt) { console.log(`  (no ${k} spot near: skipped)`); continue }
    try { await go(on, pt.x, pt.z, 0, -0.5) } catch (e) { ok(false, `${k}: ${String(e).slice(0, 160)}`); continue }
    const a = await on.evaluate(() => (window as any).__grass.audit())
    const nearSpot = await on.evaluate((x: number, z: number) => (window as any).__grass.near(x, z, 1.2), pt.x, pt.z)
    audits[k] = { ...a, nearSpot, at: pt }
    console.log(`  AUDIT ${k} @(${pt.x.toFixed(0)},${pt.z.toFixed(0)}): ${JSON.stringify(a)} · within 1.2 m of the spot: ${nearSpot}`)
    ok(a.wet === 0 && a.road === 0 && a.scald === 0 && a.bare === 0, `${k}: no blade on water / a road / the Scald / bare ground (${JSON.stringify(a)})`)
    if (k === 'scald') ok(a.blades === 0, `deep in a Scald square: no blades at all (${a.blades})`)
    else ok(nearSpot === 0, `${k}: no blade within 1.2 m of the ${k} point (${nearSpot})`)
    await on.screenshot({ path: `${out}/mask-${k}-${VW}.jpg`, type: 'jpeg', quality: 80 })
  }
  ok(!!(sp.pond || sp.water) && !!sp.road && !!sp.scald, `found a pond/water + a road + a Scald square to test (${Object.keys(audits).join(',')})`)
  const views: [string, Pt, number][] = [['greg', greg, Math.PI], ['springs', sp.springs, Math.PI], ['dawnwood', { x: 130, z: 1400 }, Math.PI], ['edge', sp.edge, -Math.PI / 2]]
  const onR: Record<string, { calls: number; tris: number; fps: number; blades: number }> = {}
  for (const [v, pt, yaw] of views) { if (!pt) { console.log(`  (no ${v} spot)`); continue } try { await go(on, pt.x, pt.z, yaw); onR[v] = await read(on, v, 'on') } catch (e) { ok(false, `${v}: ${String(e).slice(0, 160)}`) } }
  ok(Object.values(onR).some(r => r.blades > 2000), `the ${who} sees blades in the Wilds (${Object.entries(onR).map(([k, r]) => `${k} ${r.blades}`).join(', ')})`)
  if (hasGauge) for (const [v, r] of Object.entries(onR)) ok(r.tris < 400000, `${v}: tris under the 400k Wilds budget with grass (${r.tris})`)
  await on.close()
  // ── leg 2: ?grass=off, same views ──
  const off = await open('&grass=off')
  await sleep(6000)
  ok(await off.evaluate(() => !(window as any).__grass), '?grass=off: no blade grass mounted')
  for (const [v, pt, yaw] of views) { if (!pt) continue; try { await go(off, pt.x, pt.z, yaw) } catch (e) { ok(false, `off ${v}: ${String(e).slice(0, 160)}`); continue } const r = await read(off, v, 'off'); if (onR[v]) console.log(`  DELTA ${v} ${VW}: +${onR[v].calls - r.calls} calls · +${onR[v].tris - r.tris} tris · fps ${r.fps.toFixed(1)} -> ${onR[v].fps.toFixed(1)}`) }
  await off.close()
  // ── leg 3: unpinned (the default every player gets): what the step-down did after 20 s at Greg's waymark ──
  const dflt = await open('')
  await sleep(20000)
  const g = await dflt.evaluate(() => { const s = (window as any).__grass; return s ? { density: s.density(), steps: s.steps(), blades: s.blades(), pinned: s.pinned() } : null })
  console.log(`  DEFAULT (unpinned) ${VW} ${who}: ${JSON.stringify(g)} (gauge ${JSON.stringify(await gaugeOf(dflt))})`)
  ok(!!g && g.pinned === null, 'default page: grass on, unpinned (auto step-down armed)')
  await dflt.close()
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `0 page errors (${errs.length}) ${errs.slice(0, 3).join(' | ')}`)
writeFileSync(`${out}/readings-${VW}-${who}.json`, JSON.stringify(rows, null, 1))
await br.close()
console.log(`m285s2-grass-wilds: ${pass} pass, ${fails.length} fail`)
process.exit(fails.length ? 1 : 0)
