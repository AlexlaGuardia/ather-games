// ── BETA M400 (Alex 12-03): THE SCALE AVATAR in the World Builder's Fly view, every map ─────────────────────────────────────────
// Owner opens ?mode=builder&map=<m> for each map, switches to Fly:
//   1. the keeper figure is drawn (meshes > 0), feet on the ground: his lowest point within FEET_CM of heightAt there, and heightAt
//      within DRAWN_M of the DRAWN terrain under him (a ray down the Fly mesh: a second instrument)
//   2. his size is the game's: drawn crown - ground within 6% of the game's own crown height for this look (buildKeeper().height)
//   3. a REAL click on him picks him up (carrying, the pointer NOT locked, nothing sculpted); the mouse moves him over the ground;
//      a click sets him down: moved > 3 m, still grounded, nothing sculpted
//   4. pick up + move + Esc puts him back where he was
//   ALWAYS: every map's draft + live unchanged; 0 page errors. Nothing is saved or published.
// SETUP: OWNER_KEY from .env or env (run on the BOX inside `coord.sh browser run`).
//   npx tsx scripts/m400-scale-avatar-check.mts [--url https://ather.games] [--out docs/looks/m400-2026-12-03] [--maps glade,nyx,dash,green,wilds]   (M396 12-04: the 'wilds2' map was removed)
import puppeteer from 'puppeteer-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m400-2026-12-03')
const MAPS = flag('--maps', 'glade,nyx,dash,green,wilds').split(',')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
const FEET_CM = 5, DRAWN_M = 0.6
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
type A = { x: number; z: number; y: number; ground: number; visible: boolean; meshes: number; minY: number; maxY: number; drawnH: number; crown: number; sculpt: boolean; carrying: boolean; page: { x: number; y: number } }

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const owner = await br.createBrowserContext()
const op = await owner.newPage()
await op.goto(`${url}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await op.goto(`${url}/shimmer/open/nyx-edits`, { waitUntil: 'domcontentloaded', timeout: 120000 })
const bget = (m: string) => op.evaluate(async (mm: string) => {
  for (let i = 0; i < 4; i++) { const r = await fetch(`/shimmer/save-builder?map=${mm}`, { cache: 'no-store' }); if (r.ok) return JSON.stringify(await r.json()); if (r.status === 400) return null; await new Promise(z => setTimeout(z, 1500)) }
  return null }, m) as Promise<string | null>
const before: Record<string, string | null> = {}
for (const m of MAPS) before[m] = await bget(m)
const maps = MAPS.filter(m => { if (before[m] === null) console.log(`  (${m}: the builder does not answer for it on ${url}: skipped)`); return before[m] !== null })
ok(maps.length >= 5, `the builder answers for ${maps.join(', ')}`)

try {
  for (const m of maps) {
    console.log(`── ${m}`)
    const p = await owner.newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(`${m}: ${String(e).slice(0, 200)}`))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    try {
      await p.goto(`${url}/shimmer/dev?mode=builder&map=${m}`, { waitUntil: 'load', timeout: 240000 })
      await p.waitForFunction(`window.__terrain?.ready === true && window.__terrain?.map === "${m}"`, { timeout: 240000, polling: 500 })
      await p.click('[data-testid="view-fly"]')
      await p.waitForFunction('!!window.__builderFly?.cam() && window.__scaleAvatar?.()?.visible === true', { timeout: 120000, polling: 300 }).catch(() => {})
      const A = () => p.evaluate('window.__scaleAvatar?.() ?? null') as Promise<A | null>
      const drawn = (x: number, z: number) => p.evaluate(`window.__builderFly.drawnAt(${x}, ${z})`) as Promise<number | null>
      let a = await A()
      ok(!!a && a.visible && a.meshes > 0, `${m}: the keeper stands in Fly (${a?.meshes} meshes at ${a?.x.toFixed(1)}, ${a?.z.toFixed(1)})`)
      if (!a) continue
      const grounded = async (a: A, what: string) => {
        const d = await drawn(a.x, a.z)
        ok(Math.abs(a.minY - a.ground) * 100 <= FEET_CM && d !== null && Math.abs(d - a.ground) <= DRAWN_M,
          `${m}: ${what}: feet ${((a.minY - a.ground) * 100).toFixed(1)} cm off heightAt ${a.ground.toFixed(2)} m; drawn ground ${d?.toFixed(2)} m`)
      }
      await grounded(a, 'spawn')
      const tall = a.maxY - a.ground
      ok(Math.abs(tall - a.crown) / a.crown <= 0.06, `${m}: his size is the game's keeper: ${tall.toFixed(3)} m drawn vs crown ${a.crown.toFixed(3)} m${a.sculpt ? ' (wearing the sculpt)' : ''}`)
      // look at him from close: 9 m back, 5 m up, looking down at him
      // setCam only sets the camera's target pose; the drawn camera takes it on the next frame. A software-GL frame can outlast a fixed
      // sleep (12-04: nyx/wilds 'was 0.0 m away' = the probe read his page spot off the OLD camera, the click landed after the frame
      // moved it, and missed), so wait for real frames before reading where he is on the page
      const frames = () => p.evaluate('new Promise(r => { let n = 0; const f = () => (++n >= 3 ? r(n) : requestAnimationFrame(f)); requestAnimationFrame(f) })')
      await p.evaluate(`window.__builderFly.setCam({ x: ${a.x}, y: ${a.y + 5}, z: ${a.z + 9}, yaw: 0, pitch: -0.45, top: false })`); await frames(); await sleep(900)
      await p.screenshot({ path: `${out}/${m}-a-stands.png` })
      a = (await A())!
      const s0 = { x: a.x, z: a.z }
      // ── pick up ──
      await p.mouse.move(a.page.x, a.page.y); await p.mouse.down(); await p.mouse.up(); await sleep(300)
      a = (await A())!
      const lockedAfter = await p.evaluate('window.__builderFly.locked()') as boolean
      ok(a.carrying && !lockedAfter && (await p.evaluate('window.__terrain.dirty()') as string[]).length === 0, `${m}: a click on him picks him up (carrying ${a.carrying}, pointer locked ${lockedAfter}, nothing sculpted)`)
      // ── move + set down ──
      for (let i = 1; i <= 8; i++) { await p.mouse.move(a.page.x + i * 22, a.page.y - i * 6); await sleep(40) }
      // he follows the cursor in useFrame: on the Wilds a software-GL frame can take longer than a fixed sleep (12-04: 'was 0.0 m away'
      // = no frame had run yet), so wait (capped) for the frame that moves him; the asserts below are unchanged
      const carried = (sx: number, sz: number, d: number) => p.waitForFunction(`(() => { const a = window.__scaleAvatar?.(); return !!a && a.carrying && Math.hypot(a.x - ${sx}, a.z - ${sz}) > ${d} })()`, { timeout: 20000, polling: 100 }).catch(() => {})
      await carried(s0.x, s0.z, 3); await sleep(400)
      const mid = (await A())!
      await p.screenshot({ path: `${out}/${m}-b-carried.png` })
      await p.mouse.down(); await p.mouse.up(); await sleep(400)
      a = (await A())!
      const moved = Math.hypot(a.x - s0.x, a.z - s0.z)
      ok(!a.carrying && moved > 3 && Math.hypot(a.x - mid.x, a.z - mid.z) < 0.5, `${m}: set down ${moved.toFixed(1)} m from where he stood`)
      await grounded(a, 'set down')
      ok(!(await p.evaluate('window.__builderFly.locked()') as boolean) && (await p.evaluate('window.__terrain.dirty()') as string[]).length === 0, `${m}: the set-down click sculpted nothing and locked nothing`)
      await p.screenshot({ path: `${out}/${m}-c-set-down.png` })
      // ── Esc puts him back ──
      const s1 = { x: a.x, z: a.z }
      await p.evaluate(`window.__builderFly.setCam({ x: ${a.x}, y: ${a.y + 5}, z: ${a.z + 9}, yaw: 0, pitch: -0.45, top: false })`); await frames(); await sleep(700)
      a = (await A())!
      await p.mouse.move(a.page.x, a.page.y); await p.mouse.down(); await p.mouse.up(); await sleep(200)
      for (let i = 1; i <= 6; i++) { await p.mouse.move(a.page.x - i * 25, a.page.y + i * 4); await sleep(40) }
      await carried(s1.x, s1.z, 1); await sleep(300)
      const away = (await A())!
      await p.keyboard.press('Escape'); await sleep(300)
      a = (await A())!
      ok(away.carrying && Math.hypot(away.x - s1.x, away.z - s1.z) > 1 && !a.carrying && Math.hypot(a.x - s1.x, a.z - s1.z) < 1e-6, `${m}: Esc while carried puts him back (was ${Math.hypot(away.x - s1.x, away.z - s1.z).toFixed(1)} m away)`)
    } finally { try { await p.close({ runBeforeUnload: false }) } catch { /* */ } }
  }
} finally {
  const after: Record<string, string | null> = {}
  for (const m of maps) after[m] = await bget(m)
  ok(maps.every(m => after[m] === before[m]), `drafts + live layers unchanged (${maps.map(m => `${m} ${after[m] === before[m] ? 'same' : 'MOVED'}`).join(', ')})`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
  await br.close()
  console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
}
