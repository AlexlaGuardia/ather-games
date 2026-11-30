// -- M84: THE COURSER STOPS AT A PUBLISHED ZONE PART on the Nyx continent (play lane, 11-30) --
// Owner writes the LIVE nyx layer + ONE zone (one wide wall panel) to the draft, PUBLISH. A FRESH keeper (no owner key, 1280x800)
// drives the courser straight at the wall from 14 m, throttle held: it must STOP or deflect, never pass the wall line.
// ALWAYS rolls back to the start live version (live JSON identical) and the draft back exactly. 0 page errors.
// Before the M84 courser fix the courser drove through the wall (only the walker collided): FAIL.
// ★ Publish + rollback write version files under world/builder/nyx/ (tracked): commit them after a run.
//   OWNER_KEY=... npx tsx scripts/zone-courser-check.mts [--url https://ather.games] [--out dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/zone-courser-check'), only = flag('--only', '')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/glade-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
type Snap = { draft: Record<string, unknown>; live: Record<string, unknown>; index: { live: number | null; versions: { v: number }[] } }
const bget = (map: string) => op.evaluate(async (m: string) => { for (let i = 0; i < 6; i++) { const r = await fetch(`/shimmer/save-builder?map=${m}`, { cache: 'no-store' }); if (r.ok) return r.json(); await new Promise(z => setTimeout(z, 1500)) } return null }, map) as Promise<Snap | null>
const bpost = (map: string, body: Record<string, unknown>) => op.evaluate(async (m: string, b: Record<string, unknown>) => { const r = await fetch('/shimmer/save-builder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map: m, ...b }) }); return r.ok ? r.json() : { status: r.status, text: await r.text() } }, map, body) as Promise<(Snap & { status?: number }) | null>
const pubText = async (map: string) => { const r = await fetch(`${url}/shimmer/open/${map}-edits`, { cache: 'no-store' }); if (!r.ok) throw new Error(`${map}-edits ${r.status}`); return JSON.stringify(await r.json()) }
const panelsOf = (kp: Page) => kp.evaluate(() => [...document.querySelectorAll('[data-panel]')].map(e => e.getAttribute('data-panel')).filter(Boolean)) as Promise<string[]>
const zp = (kp: Page) => kp.evaluate(() => ((window as any).__zoneParts?.() ?? null)?.filter((q: { key: string }) => q.key.startsWith('zc-')) ?? null) as Promise<{ key: string; item: string; x: number; z: number; y: number }[] | null>
async function freshKeeper(path: string) {
  const ctx = await br.createBrowserContext(), kp = await ctx.newPage(); await kp.setViewport({ width: 1280, height: 800 })
  kp.on('pageerror', e => errs.push(`${path}: ` + String(e).slice(0, 200)))
  await kp.evaluateOnNewDocument('window.__name = (f) => f')
  await kp.evaluateOnNewDocument(() => localStorage.setItem('ather:shimmer:birthRune', 'star'))
  await kp.goto(`${url}${path}`, { waitUntil: 'load', timeout: 240000 })
  return { ctx, kp }
}
// the check's zone: 8 x 6 m, one wide wall panel across its middle (zone-local 4, 3; q 0 = along x)
const mkZone = (x0: number, z0: number) => ({ id: 'zc-courser', x0, z0, x1: x0 + 8, z1: z0 + 6, h: 0, prev: {}, tag: null,
  build: [{ id: 'zc-wall', item: 'goldwood_panel_wide', x: 4, z: 3, q: 0 }] })

const start = await bget('nyx')
ok(!!start, 'owner: the nyx builder draft answers')
if (!start) process.exit(1)
const startDraft = JSON.stringify(start.draft), liveText0 = await pubText('nyx'), liveV0 = start.index.live
let published = false
try {
  // flat dry land, from a probe keeper (the zone-wilds-nyx-check search)
  const probe = await freshKeeper('/shimmer/open/continent?hour=13')
  await probe.kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(1500)
  const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as { places: { id: string; x: number; z: number }[] }
  const p0 = meta.places[0]
  const s = await probe.kp.evaluate((px: number, pz: number) => {
    const G = (window as any).__drive.ground
    for (let r = 250; r <= 900; r += 25) for (let a = 0; a < 24; a++) {
      const x = Math.round(px + r * Math.cos(a * Math.PI / 12)), z = Math.round(pz + r * Math.sin(a * Math.PI / 12))
      const hs: number[] = []; for (let dx = -8; dx <= 16; dx += 4) for (let dz = -8; dz <= 30; dz += 4) hs.push(G(x + dx, z + dz))
      if (hs.every(h => Number.isFinite(h) && h > 1.5) && Math.max(...hs) - Math.min(...hs) < 1.2) return { x, z }
    }
    return null
  }, p0.x, p0.z) as { x: number; z: number } | null
  await probe.ctx.close()
  ok(!!s, `nyx: flat dry land found near ${p0.id} (${s?.x}, ${s?.z})`)
  if (!s) throw new Error('no flat land')
  const Z = mkZone(s.x, s.z), WALL = { x: s.x + 4, z: s.z + 3 }
  const liveL = JSON.parse(liveText0) as { zones?: unknown[] }
  const d = await bpost('nyx', { action: 'draft', layer: { ...liveL, zones: [...(liveL.zones ?? []), Z] } })
  ok(!!d && !d.status, `owner: the nyx draft = live + 1 zone (one wall) (${d?.status ?? 'ok'})`)
  const pub = await bpost('nyx', { action: 'publish', note: 'check: zone-courser-check' }); published = !!pub && !pub.status
  ok(published, `nyx: PUBLISH ok (${pub?.status ?? 'ok'})`)

  const { ctx, kp } = await freshKeeper('/shimmer/open/continent?hour=13')
  const Dv = (fn: string, ...a: unknown[]) => kp.evaluate((f: string, x: unknown[]) => (window as any).__drive?.[f]?.(...x), fn, a)
  await kp.waitForFunction(() => !!(window as any).__drive?.ground, { timeout: 240000 }); await sleep(3000)
  let parts: Awaited<ReturnType<typeof zp>> = null
  for (let i = 0; i < 30; i++) { parts = await zp(kp); if (parts?.length) break; await sleep(1000) }
  ok(parts?.length === 1 && Math.abs(parts[0].x - WALL.x) < 1e-6 && Math.abs(parts[0].z - WALL.z) < 1e-6, `nyx: the game stands the published wall (${parts?.map(q => `${q.item}@${q.x},${q.z}`).join(' ')})`)
  // the courser, 14 m south of the wall's middle, nose at it (yaw 0 = -z), rolling at 10 m/s, throttle held up to 40 s (swiftshader frames are slow)
  type St = { x: number; z: number; vx: number; vz: number }
  await Dv('tp', WALL.x, WALL.z + 14, 0, 0); await sleep(1500)
  let f = await Dv('foot') as { mode: string }
  if (f.mode === 'foot') { await Dv('seat'); await sleep(1500); await Dv('tp', WALL.x, WALL.z + 14, 0, 0); await sleep(1500); f = await Dv('foot') as { mode: string } }
  ok(f.mode !== 'foot', `the keeper is at the wheel (mode ${f.mode})`)
  await Dv('input', { throttle: 1, steer: 0, handbrake: false }); await Dv('tp', WALL.x, WALL.z + 14, 0, 10)
  const s0 = await Dv('state') as St
  let minZ = s0.z, crossed = false, last = s0
  for (let t = 0; t < 200 && !crossed && minZ > WALL.z - 6; t++) { await sleep(200); last = await Dv('state') as St; minZ = Math.min(minZ, last.z); if (last.z < WALL.z - 0.5 && Math.abs(last.x - WALL.x) < 1.5) crossed = true; if (t > 40 && Math.hypot(last.vx, last.vz) < 0.3) break }
  await Dv('input', null)
  await kp.screenshot({ path: `${out}/nyx-courser-wall.png` })
  ok(s0.z - minZ >= 8, `the courser drove at the wall (z ${s0.z.toFixed(1)} -> min ${minZ.toFixed(1)})`)
  ok(!crossed && minZ > WALL.z - 0.5, `the courser STOPS / deflects at the zone wall (line z ${WALL.z}; min z ${minZ.toFixed(2)}, end ${last.x.toFixed(1)},${last.z.toFixed(1)})`)
  await ctx.close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally {
  try {
    if (published) { const target = liveV0 ?? 1; const r = await bpost('nyx', { action: 'rollback', v: target }); ok(!!r && !r.status, `cleanup: rolled the check's publish back to v${target}`) }
    await bpost('nyx', { action: 'draft', layer: start.draft })
    const end = await bget('nyx')
    ok(!!end && JSON.stringify(end.draft) === startDraft, 'nyx: the draft is back exactly as it was')
    ok(await pubText('nyx') === liveText0, 'nyx: the live layer is back exactly (JSON identical)')
  } catch (e) { ok(false, `RESTORE FAILED: ${String(e)} - roll back from the editor's history by hand`) }
}
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(`shots: ${out}`)
console.log(fails ? `\n${fails} FAILED` : '\nPASS')
process.exit(fails ? 1 : 0)
