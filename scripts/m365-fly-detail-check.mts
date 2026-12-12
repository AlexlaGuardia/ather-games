// ── M365 A: CREATIVE FLY DRAWS FULL DETAIL NEAR THE CAMERA (world lane, 12-02) ───────────────────────────────────────────────────
// Alex 12-02: "sculpting in Creative, fine bits don't load even zoomed in". Fly drew every 2nd 4 m vertex on the Wilds, so a small dab
// could land on a vertex Fly never drew. Now the tile near the camera draws every vertex; far tiles keep stride 2; a brush tick
// rebuilds only the tiles it touched. Same-session A/B through __builderFly.nearDetail(false) (= the old stride 2 everywhere):
//   A. near: the tile under the camera draws the full grid (251x251), a far tile stride 2 (126x126)
//   B. OLD (near detail off): a 4 m dab on a vertex stride 2 skips does NOT change the drawn ground (the bug, reproduced)
//   C. NEW: the same vertex drawn at stride 1 shows the dab; a second 4 m dab moves the drawn ground by its height
//   D. only the touched tile rebuilt its heights on the dab (the 8 neighbours: 0)
//   E. frame rate near-on vs near-off, same session (report; the done-check wants on >= off - 2 fps) + calls/tris
//   F. ALWAYS: the owner's draft (map 'ather2') is unchanged: editor writes aborted (M446 s48). 0 page errors.
// SETUP: owner-only (OWNER_KEY in .env), runs on the BOX under the browser lock. npx tsx scripts/m365-fly-detail-check.mts [--url] [--tile] [--out]
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), TILE = flag('--tile', 'w-4_-2'), out = flag('--out', '/tmp/m365-fly-detail-check')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
interface Detail { near: boolean; tiles: { name: string; stride: number; verts: number }[]; rebuilds: Record<string, number> }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
let blocked = 0
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/wilds-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const bget = () => op.evaluate(async () => { const r = await fetch('/shimmer/save-builder?map=ather2', { cache: 'no-store' }); return r.ok ? r.json() : null }) as Promise<{ draft: unknown } | null>
const bpost = (body: Record<string, unknown>) => op.evaluate(async (b: Record<string, unknown>) => { const r = await fetch('/shimmer/save-builder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map: 'wilds', ...b }) }); return r.ok }, body)
const start = await bget()
ok(!!start, 'owner: GET save-builder answers')
if (!start) { await br.close(); console.log('FAIL (no builder)'); process.exit(1) }

try {
  const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  // M446 s48: READ ONLY on the live v2 map (the editor with no ?map= opens 'ather2' since M396 s2, while this check restored the v1
  // 'wilds' store: wrong map). Every non-GET to save-builder from the editor is ABORTED; F reads the ather2 draft back unchanged.
  await p.setRequestInterception(true); p.on('request', rq => { if (rq.method() !== 'GET' && rq.url().includes('/shimmer/save-builder')) { blocked++; rq.abort().catch(() => {}); return } rq.continue().catch(() => {}) })
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/shimmer/dev?mode=terrain&map=ather2`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForSelector('select', { timeout: 120000 })
  await p.waitForFunction('window.__terrain?.ready === true', { timeout: 240000, polling: 500 })
  await p.select('select', TILE)
  await p.waitForFunction(`window.__terrain?.ready === true && window.__terrain?.tile === ${JSON.stringify(TILE)}`, { timeout: 240000, polling: 500 })
  await p.click('[data-testid="view-fly"]')
  await p.click('[data-testid="fly-lock"]')   // mouse-look off: no click locks the pointer
  await p.waitForFunction('typeof window.__builderFly?.detail === "function" && window.__builderFly.detail().tiles.length > 0', { timeout: 120000, polling: 500 })
  const o = await p.evaluate('window.__terrain.origin()') as { x: number; z: number }
  const g = await p.evaluate('window.__terrain.heightAt(0, 0)') as number
  const detail = () => p.evaluate('window.__builderFly.detail()') as Promise<Detail>
  const drawn = () => p.evaluate(`window.__builderFly.drawnAt(${o.x}, ${o.z})`) as Promise<number | null>
  const fps = () => p.evaluate(() => new Promise<number>(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)) }; requestAnimationFrame(f) }))
  const cost = () => p.evaluate('window.__costMeter') as Promise<{ calls: number; tris: number } | undefined>
  // the camera low over the tile's centre vertex (local 0,0 = grid vertex 125,125: an ODD index, which stride 2 never draws)
  const oblique = { x: o.x, z: o.z + 22, y: (Number.isFinite(g) ? g : 0) + 12, yaw: 0, pitch: -0.5, top: false }
  await p.evaluate(`window.__builderFly.setCam(${JSON.stringify(oblique)})`); await sleep(1500)

  // ── A. near = full grid, far = stride 2 ──
  const d0 = await detail()
  const me = d0.tiles.find(t => t.name === TILE), far = d0.tiles.filter(t => t.name !== TILE)
  ok(!!me && me.stride === 1 && me.verts === 251 * 251, `A near: ${TILE} draws the full grid (stride ${me?.stride}, ${me?.verts} verts, want 63001)`)
  ok(far.length > 0 && far.every(t => t.stride === 2 && t.verts === 126 * 126), `A far: the ${far.length} neighbours stride 2 (${[...new Set(far.map(t => `${t.stride}/${t.verts}`))].join(',')}, want 2/15876)`)
  await sleep(500); const costOn = await cost(); const fpsOn = await fps()

  // ── B. OLD behaviour (near detail off): a 4 m dab on the hidden vertex does not show ──
  await p.evaluate('window.__builderFly.nearDetail(false)'); await sleep(1500)
  // M446 s48: the stride is re-picked per FRAME (BuilderFly flyStride in the frame loop): at the box's ~2 fps 1.5 s was ~3 frames. Wait (cap 30 s) for
  // the tile to report stride 2 before the assert reads it; the assert itself is unchanged.
  await p.waitForFunction((t: string) => (window as any).__builderFly.detail().tiles.find((d: any) => d.name === t)?.stride === 2, { timeout: 30000, polling: 500 }, TILE).catch(() => {})
  const dOff = await detail()
  ok(dOff.tiles.find(t => t.name === TILE)?.stride === 2, 'B near detail off: the tile under the camera is back to stride 2 (the old Fly)')
  await sleep(500); const costOff = await cost(); const fpsOff = await fps()
  const hB0 = await drawn()
  await p.evaluate('window.__terrain.stroke("raise", 0, 0, 4, 2, 1)'); await sleep(1200)
  const hB1 = await drawn()
  ok(hB0 !== null && hB1 !== null && Math.abs(hB1 - hB0) < 0.05, `B OLD: a 4 m dab (+2 m) on vertex 125,125 does NOT change the drawn ground at stride 2 (${hB0?.toFixed(2)} -> ${hB1?.toFixed(2)})`)
  await p.screenshot({ path: `${out}/a-before-stride2.png` })

  // ── C. NEW: near detail on draws that vertex; a second dab moves the drawn ground ──
  await p.evaluate('window.__builderFly.nearDetail(true)'); await sleep(1500)
  const hC0 = await drawn()
  ok(hC0 !== null && hB0 !== null && hC0 - hB0 > 1.5, `C NEW: the hidden dab now shows (${hB0?.toFixed(2)} -> ${hC0?.toFixed(2)}, the dab was +2 m)`)
  await p.screenshot({ path: `${out}/b-after-stride1.png` })
  const r0 = (await detail()).rebuilds
  await p.evaluate('window.__terrain.stroke("raise", 0, 0, 4, 2, 1)'); await sleep(1200)
  const hC1 = await drawn(), r1 = (await detail()).rebuilds
  ok(hC0 !== null && hC1 !== null && Math.abs(hC1 - hC0 - 2) < 0.2, `C NEW: a 4 m dab moves the drawn ground by its 2 m (${hC0?.toFixed(2)} -> ${hC1?.toFixed(2)})`)

  // ── D. only the touched tile rebuilt ──
  const dr = Object.fromEntries(Object.keys(r1).map(k => [k, (r1[k] ?? 0) - (r0[k] ?? 0)]))
  const others = Object.entries(dr).filter(([k]) => k !== TILE)
  ok((dr[TILE] ?? 0) >= 1 && others.length > 0 && others.every(([, n]) => n === 0), `D only ${TILE} rebuilt on the dab (${TILE} +${dr[TILE]}, the ${others.length} others +${others.reduce((a, [, n]) => a + n, 0)})`)

  // ── E. frame rate, same session ──
  console.log(`  E fps near-on ${fpsOn.toFixed(1)} / near-off ${fpsOff.toFixed(1)} · calls/tris on ${costOn?.calls}/${costOn?.tris} off ${costOff?.calls}/${costOff?.tris} (box swiftshader: read beside, the edesk is the real reading)`)
  ok(fpsOn >= fpsOff - 2, `E fps near-on ${fpsOn.toFixed(1)} >= near-off ${fpsOff.toFixed(1)} - 2`)
  await p.close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally {
  try {
    await sleep(1000)
    const now = await bget()
    ok(!!now && JSON.stringify(now.draft) === JSON.stringify(start.draft), `F the owner's draft is exactly as it was (read only: ${blocked} editor writes aborted, nothing put back)`)
  } catch (e) { ok(false, `RESTORE FAILED: ${String(e)}`) }
  await br.close()
}
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
console.log(`shots: ${out}`)
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
