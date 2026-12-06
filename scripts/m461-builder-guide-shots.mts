// ── M461 fix (Alex 12-06 "see the tunnel entrance in creative so i can sculpt around it"): the World Builder on the Nyx map, Fly view,
// at each of the Passage's mouths: the bore guide (bore-guide.ts) is drawn and its mouths sit where the game opens them on the draft.
// OWNER-ONLY (the builder) = runs on the BOX under the browser lock. Shots only + asserts; nothing is sculpted or saved.
//   npx tsx scripts/m461-builder-guide-shots.mts [--url https://ather.games] [--out docs/looks/m461-fix-2026-12-06]
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { NYX_TILE_M } from '../src/app/shimmer/world/nyx-builder'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m461-fix-2026-12-06'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  PASS' : '  FAIL', m); if (c) pass++; else fail++ }
const errs: string[] = []
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800'] })
try {
  const ctx = await br.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 300)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.goto(`${url}/shimmer/dev?mode=terrain&map=nyx`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForSelector('select', { timeout: 120000 })
  await p.waitForFunction('window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  await p.click('[data-testid="view-fly"]')
  await p.waitForFunction('typeof window.__builderFly?.bores === "function"', { timeout: 120000, polling: 500 })
  // the mouths: read off the guide once any tile is up, then open the tile each one is on
  const first = await p.evaluate('window.__builderFly.bores()') as { mouths: { end: number; x: number; y: number; z: number; face: number | null; faceX: number; faceY: number; faceZ: number }[] }
  ok(first.mouths.length === 2, `the guide knows both mouths (${first.mouths.length})`)
  for (const m0 of first.mouths) {
    const name = m0.end === 0 ? 'west' : 'east'
    const tile = `nyx_${Math.floor((m0.x + NYX_TILE_M / 2) / NYX_TILE_M)}_${Math.floor((m0.z + NYX_TILE_M / 2) / NYX_TILE_M)}`
    const has = await p.$$eval('select option', (os, t) => os.some(o => (o as HTMLOptionElement).value === t), tile)
    if (has) { await p.select('select', tile); await p.waitForFunction(`window.__terrain?.ready === true && window.__terrain?.tile === ${JSON.stringify(tile)}`, { timeout: 240000, polling: 500 }).catch(() => {}) }
    await sleep(2500)
    const g = await p.evaluate('window.__builderFly.bores()') as { drawn: boolean; verts: number; mouths: typeof first.mouths }
    const m = g.mouths.find(q => q.end === m0.end)!
    ok(g.drawn && g.verts > 0, `${name} mouth (tile ${tile}): the bore guide is drawn (${g.verts} verts)`)
    ok(!!m && Number.isFinite(m.y) && m.face !== null, `${name} mouth: on the draft's ground at y ${m?.y.toFixed(1)}, face ${m?.face} m in`)
    // the camera 45 m out on the bore's axis, 14 m up, facing the mouth (fly-cam yaw: forward = (-sin yaw, -cos yaw))
    const dx = m.faceX - m.x, dz = m.faceZ - m.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L
    for (const [what, back, up, side] of [['front', 45, 14, 0], ['aside', 35, 22, 25]] as const) {
      const cx = m.x - ux * back + uz * side, cz = m.z - uz * back - ux * side, cy = m.y + up
      const yaw = Math.atan2(-(m.faceX - cx), -(m.faceZ - cz)), pitch = -Math.atan2(cy - (m.y + 5), Math.hypot(m.faceX - cx, m.faceZ - cz))
      await p.evaluate(`window.__builderFly.setCam(${JSON.stringify({ x: cx, y: cy, z: cz, yaw, pitch, top: false })})`)
      await sleep(3000)
      await p.screenshot({ path: `${out}/builder-${name}-mouth-${what}.jpg`, quality: 85 })
    }
  }
  ok(errs.length === 0, errs.length ? `page errors: ${errs.join(' | ')}` : '0 page errors')
} finally { await br.close() }
console.log(`m461-builder-guide-shots: ${pass} PASS / ${fail} FAIL`)
process.exit(fail ? 1 : 0)
