// ── M359: THE KINDLED MUG, OPEN behind ?mugroom=1 (sprites-M359mug, 12-02) ──────────────────────────────────────────────────────────
// PROD, 1280x800, non-owner (EliteDesk via tools/edesk-check.sh). The keeper walks to the Kindled Mug's door (Rune Hold square; the
// one `front:kindled-mug` door on the continent), presses E: with ?mugroom=1 the HALL opens (no "Closed for now"), ≥2 card tables,
// one marked the player's; at a table E opens the queue panel, PLAY loads the Lantern Well, Leave comes back to the hall, E at the
// hall's door walks back out into the world at the Mug's door. Flag OFF: the same door shows "Closed for now" and no hall. 0 errors.
//   npx tsx scripts/m359-mug-door-check.mts [--url https://ather.games] [--gl d3d12|swiftshader] [--out dir] [--b64 1]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { doorsCached } from '../src/app/shimmer/open/business/doors'
import { shopDoorPoint } from '../src/app/shimmer/open/towns/shop-door'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m359-mug'), gl = flag('--gl', 'd3d12'), B64 = flag('--b64', '0') === '1'
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
type W = any
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const mugs = meta.places.flatMap(p => { try { return doorsCached(R, p.id).filter(d => d.key === 'front:kindled-mug').map(d => ({ town: p.id, d })) } catch { return [] } })
if (!mugs.length) { console.log('FAIL: no Kindled Mug door'); process.exit(1) }
const { town, d: door } = mugs[0]
console.log(`Kindled Mug door: ${town} at ${door.at.x.toFixed(1)},${door.at.z.toFixed(1)} (${mugs.length} on the continent)`)
const at = shopDoorPoint(door.b), fx = Math.cos(door.b.yaw), fz = Math.sin(door.b.yaw), yaw = Math.atan2(fx, fz)
const glArgs = gl === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = gl === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs] })
const shots: string[] = []
const shot = async (p: any, name: string) => { try { await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 }); shots.push(`${name}.jpg`) } catch { /* slow frame */ } }

const toDoor = async (q: string, tag: string) => {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`)); await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ather:shimmer:birthRune', 'star') } catch { /* */ } })
  await p.goto(`${url}/shimmer/open/continent?hour=13${q}`, { waitUntil: 'load', timeout: 300000 })
  ok(await poll(async () => p.evaluate(() => !!(window as W).__drive?.footTp && !!(window as W).__market), 300000), `${tag}: the continent is up`)
  await sleep(2000); await p.keyboard.press('KeyW'); await sleep(800)
  await p.evaluate((x: number, z: number) => (window as W).__drive.tp(x + 30, z + 30, 0, 0), door.at.x, door.at.z); await sleep(6000)
  await p.evaluate((x: number, z: number, y: number) => (window as W).__drive.footTp(x, z, y, -0.08), at.x + fx * 0.8, at.z + fz * 0.8, yaw); await sleep(5000)
  ok(await poll(async () => await p.evaluate(() => (window as W).__market.reach()) === 'front:kindled-mug', 30000), `${tag}: the Kindled Mug's door is in reach`)
  return p
}
const panelText = (p: any) => p.evaluate(() => (document.querySelector('[data-panel="shop-panel"]') as HTMLElement | null)?.innerText ?? '') as Promise<string>

try {
  // ── flag OFF: the door is still closed
  {
    const p = await toDoor('', 'off')
    await p.keyboard.press('KeyE')
    ok(await poll(async () => /Closed for now/i.test(await panelText(p)), 15000), 'off: E at the Mug door shows "Closed for now"')
    ok(await p.evaluate(() => !document.querySelector('[data-panel="mug-hall"]')), 'off: no hall')
    await shot(p, 'a-off-closed')
    await p.browserContext().close()
  }
  // ── flag ON
  const p = await toDoor('&mugroom=1', 'on')
  await shot(p, 'b-door')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-panel="mug-hall"] canvas') && !!(window as W).__mugHall), 15000), 'on: E at the Mug door opens the hall')
  ok(!/Closed for now/i.test(await panelText(p)) && !(await p.evaluate(() => /Closed for now/i.test(document.body.innerText))), 'on: no "Closed for now"')
  await sleep(2500)
  const h = await p.evaluate(() => { const m = (window as W).__mugHall; return { tables: m.tables, reserved: m.reserved, calls: m.calls(), tris: m.tris(), fps: m.fps(), reach: m.reach() } }) as any
  ok(h.tables >= 2 && h.reserved >= 0 && h.reserved < h.tables, `the hall has ${h.tables} card tables, table ${h.reserved} is the player's`)
  ok(h.calls > 20 && h.reach === null, `the hall draws (${h.calls} calls, ${h.tris} tris), you stand clear of tables and door`)
  const lit = await p.evaluate(() => { const c = document.querySelector('[data-panel="mug-hall"] canvas') as HTMLCanvasElement, g = document.createElement('canvas'); g.width = 64; g.height = 40
    const x = g.getContext('2d')!; x.drawImage(c, 0, 0, 64, 40); const d = x.getImageData(0, 0, 64, 40).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3 })
  ok(lit > 10, `the hall is lit (mean ${lit.toFixed(1)}/255)`)
  await shot(p, 'c-hall')
  // walk (real keys) a step, then stand at the player's table
  const p0 = await p.evaluate(() => (window as W).__mugHall.pos()) as any
  await p.keyboard.down('KeyW'); await sleep(700); await p.keyboard.up('KeyW')
  const p1 = await p.evaluate(() => (window as W).__mugHall.pos()) as any
  ok(Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.5, `W walks you in (${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2)} m)`)
  const ti = h.reserved, t = await p.evaluate((i: number) => (window as W).__mugHall.table(i), ti) as any
  await p.evaluate((x: number, z: number) => (window as W).__mugHall.tp(x, z + 1.9, 0), t.x, t.z); await sleep(800)
  await p.evaluate(() => { const m = (window as W).__mugHall; const q = m.pos(); m.tp(q.x, q.z, 0) }); await sleep(300)
  const pr = await p.evaluate(() => { const e = document.querySelector('[data-testid="mug-hall-prompt"]') as HTMLElement | null; return e ? { reach: e.dataset.reach, reserved: e.dataset.reserved, text: e.innerText } : null }) as any
  ok(pr?.reach === `table:${ti}` && pr.reserved === '1' && /Card table/.test(pr.text), `at the player's table the prompt reads E Card table (${JSON.stringify(pr)})`)
  await shot(p, 'd-at-table')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-panel="card-table"][data-mug="queue"]')), 10000), 'E at the table opens the queue panel')
  const panel = await p.evaluate(() => ({ chairs: document.querySelectorAll('[data-testid="mug-chair"]').length, play: document.querySelector('[data-testid="mug-play"]')?.textContent })) as any
  ok(panel.chairs === 4 && panel.play === 'PLAY', `panel: ${panel.chairs} chairs, ${panel.play}`)
  await shot(p, 'e-panel')
  await p.click('[data-testid="mug-play"]')
  ok(await poll(async () => p.evaluate(() => !!document.querySelector('[data-mug="room"] canvas') && !!(window as W).__mugRoom), 15000), 'PLAY loads the Lantern Well room')
  await sleep(3500); await shot(p, 'f-room')
  await p.click('[data-testid="card-table-leave"]')
  ok(await poll(async () => p.evaluate(() => !(window as W).__mugRoom && !document.querySelector('[data-panel="card-table"]') && !!document.querySelector('[data-panel="mug-hall"]') && (window as W).__mugHall?.seated() === null), 10000), 'Leave returns you to the hall (not the world)')
  await sleep(800); await shot(p, 'g-back-in-hall')
  // walk to the door and E out
  const dr = await p.evaluate(() => (window as W).__mugHall.door()) as any
  await p.evaluate((x: number, z: number) => (window as W).__mugHall.tp(x, z - 0.8, Math.PI), dr.x, dr.z); await sleep(800)
  ok(await poll(async () => p.evaluate(() => (document.querySelector('[data-testid="mug-hall-prompt"]') as HTMLElement | null)?.dataset.reach === 'door'), 5000), 'by the hall door the prompt is the door (The Kindled Mug)')
  await shot(p, 'h-hall-door')
  await p.keyboard.press('KeyE')
  ok(await poll(async () => p.evaluate(() => !document.querySelector('[data-panel="mug-hall"]') && !(window as W).__mugHall), 10000), 'E at the door walks you back out: the hall is gone')
  await sleep(2500)
  const back = await p.evaluate(() => (window as W).__market.reach()) as string | null
  ok(back === 'front:kindled-mug', `back in the world at the Mug's door (reach ${back})`)
  await shot(p, 'i-out')
  console.log(`  READING hall ${h.calls} calls · ${h.tris} tris · fps ${h.fps.toFixed(1)} (world behind) · gl ${gl}`)
  await p.browserContext().close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
if (errs.length) { console.log(`page errors:\n  ${errs.slice(0, 8).join('\n  ')}`); fails += errs.length } else console.log('✓ 0 page errors')
if (B64) for (const f of shots) { try { console.log(`B64_BEGIN ${f}\n${readFileSync(`${out}/${f}`).toString('base64')}\nB64_END`) } catch { /* */ } }
console.log(fails ? `FAIL ${fails}` : 'PASS')
process.exit(fails ? 1 : 0)
