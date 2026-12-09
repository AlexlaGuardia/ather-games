// ── BETA M493 s10: THE CRUCIBLE'S COVER + PROPS PASS (in a match: ?crucible=1&squads=4&match=<code>, owner) ─────────────────────
// PROD, OWNER (OWNER_KEY: env / .env; the EliteDesk has it in owner.env). One throwaway keeper, saves stubbed (m360 pattern).
// PASS =
//   v1 the dressed map is live: __crucible.props >= 500 clusters, every City chamber + street arm + Dawn quarter + Throne side +
//      the Vault holds some, parts >= 3500
//   v2 COLLISION (solo page, no bots): the keeper running (W held, 4 game s) into a fallen lintel, then a machine vat, in a City
//      chamber is NEVER inside the prop (it stops at it, or wall-catches and climbs over it: the movement's own verb); the probe
//      sees the prop as a solid; control: running the other way from the same spot moves >= 2 m
//   v3 the status floor line follows a PINNED camera (s9 known bug): pinned over the Dawn reads 'Dawn', pinned in a City street
//      reads 'City', pinned on the Throne reads 'Throne'
//   v4 frame cost: calls / tris / frame ms at the whole-map pose and the street pose, dressed vs &cdress=0 (same session, logged)
//   v5 0 page errors
//   shots -> docs/looks/m493-s10-<date>/: s9's 8 angles (whole map, 4 quarters, outside, street, throne) + 2 eye-level fight spots
//   (a City chamber, the Dawn). OPEN them: a bare-floor or void frame is a FAIL, not a look.
//   npx tsx scripts/m493-cover-check.mts [--url https://ather.games] [--out docs/looks/m493-s10-2026-12-09] [--gl d3d12]
import puppeteer, { type Page, type BrowserContext } from 'puppeteer-core'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', `docs/looks/m493-s10-${new Date().toISOString().slice(0, 10)}`)
const GL = flag('--gl', 'swiftshader')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.log('no OWNER_KEY (env or .env)'); process.exit(2) }
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const br = await puppeteer.launch({ env: glEnv as Record<string, string>, protocolTimeout: 900000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
const base = { 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
async function ctx(): Promise<BrowserContext> {
  const c = await br.createBrowserContext()
  const op = await c.newPage(); await op.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await op.close()
  return c
}
async function open(c: BrowserContext, tag: string): Promise<Page> {
  const p = await c.newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    // every 'zone' message line ever drawn, stamped with whether the Crucible was up (the observer outlives the line's ttl)
    const seen: { text: string; crucible: boolean }[] = []; (window as any).__zoneSays = seen
    const scan = () => { for (const d of document.querySelectorAll('[data-say="zone"]')) { const t = (d.textContent ?? '').trim(), cu = !!(window as any).__crucible; if (t && !seen.some(s => s.text === t && s.crucible === cu)) seen.push({ text: t, crucible: cu }) } }
    setInterval(scan, 100)
    if (sessionStorage.getItem('m493c')) return; sessionStorage.setItem('m493c', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  }, JSON.stringify(base))
  const cdp = await p.createCDPSession(); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {})
  return p
}
const load = async (p: Page, q: string) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__ather?.wmNodes, { timeout: 240000, polling: 1000 })
}
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => (d.textContent ?? '').includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat?.()?.keeper; if (k) { k.maxHp = 1e6; k.hp = 1e6 } }).catch(() => {})
const status = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="status"]')?.textContent ?? '') as Promise<string>
const hasMini = (p: Page) => p.evaluate(() => !!document.querySelector('canvas[data-map="mini"]')) as Promise<boolean>
const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz))
const BIOME = /infected|cleared|meadow|wilds|thicket|marsh|grove|camp/i
const ATHER_TOAST = /wilds|burrfolk|camp|settlement|moglin|infected|cleared|fair|lingston/i
type Floor = { level: number; y: number; x0: number; x1: number; z0: number; z1: number }


type Cl = { set: string; zone: string; level: number; x: number; z: number; x0: number; x1: number; z0: number; z1: number }
const frameMs = (p: Page) => p.evaluate(() => new Promise<number>(res => { const d: number[] = []; let t0 = performance.now(); const t1 = t0 + 3000; const f = (t: number) => { d.push(t - t0); t0 = t; if (t < t1) requestAnimationFrame(f); else { d.sort((a, b) => a - b); res(d[Math.floor(d.length / 2)]) } }; requestAnimationFrame(f) })) as Promise<number>
const info = (p: Page) => p.evaluate(() => (window as any).__crucible.info()) as Promise<{ calls: number; tris: number }>
const pinAt = async (p: Page, clk: Awaited<ReturnType<typeof installGameClock>>, x: number, y: number, z: number, yaw: number, pitch: number) => {
  await p.evaluate((x: number, y: number, z: number, yw: number, pt: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.pin(true); a.look(yw, pt) }, x, y, z, yaw, pitch)
  await waitGameSeconds(clk, 2); await sleep(2000)
}
const unpin = (p: Page) => p.evaluate(() => (window as any).__ather.pin(false))

const OW = await ctx()
const p = await open(OW, 'owner')
const clk = await installGameClock(p)
const code = 'S10' + Math.random().toString(36).slice(2, 7).toUpperCase()
await load(p, `&crucible=1&squads=4&match=${code}&pad=0`)
const up = await waitFor(clk, () => p.evaluate(() => !!(window as any).__crucible), { gameS: 60, minRealS: 60, capRealS: 400 })
ok(up.ok, `v0. in match ${code}: the Crucible is up (${up.gameS.toFixed(0)} game s)`)
if (!up.ok) { console.log('errors:', errs); await br.close(); process.exit(1) }
await waitGameSeconds(clk, 6)
await tough(p); await hideCard(p)
const C = await p.evaluate(() => { const c = (window as any).__crucible; return { y: c.y, cx: c.cx, cz: c.cz, half: c.half, parts: c.parts, floors: c.floors, props: c.props ?? [] } }) as { y: number; cx: number; cz: number; half: number; parts: number; floors: Floor[]; props: Cl[] }
const zones: Record<string, number> = {}; for (const c of C.props) zones[c.zone] = (zones[c.zone] ?? 0) + 1
const NEED = ['NW', 'NE', 'SE', 'SW', 'st-N', 'st-E', 'st-S', 'st-W', 'dawn-NW', 'dawn-NE', 'dawn-SE', 'dawn-SW', 'throne-W', 'throne-E', 'vault']
ok(C.props.length >= 500 && C.parts >= 3500 && NEED.every(z => (zones[z] ?? 0) > 0), `v1. dressed: ${C.props.length} clusters, ${C.parts} parts, per zone ${JSON.stringify(zones)}`)

// ── v2 collision, on a SOLO Crucible page (no squads: a match's bots knock the keeper about, run 1 hopped a lintel mid-walk) ──
{
  const sp = await open(OW, 'solo'), sc = await installGameClock(sp)
  await load(sp, '&crucible=1&pad=0')
  const su = await waitFor(sc, () => sp.evaluate(() => !!(window as any).__crucible), { gameS: 60, minRealS: 60, capRealS: 400 })
  await waitGameSeconds(sc, 4); await hideCard(sp)
  const near = (set: string) => C.props.filter(c => c.set === set && c.zone === 'NW').sort((a, b) => Math.hypot(a.x - (C.cx - 110), a.z - (C.cz - 110)) - Math.hypot(b.x - (C.cx - 110), b.z - (C.cz - 110)))[0]
  const walk = async (sx: number, z: number, yaw: number) => {
    await sp.evaluate((x: number, z: number, yw: number, y: number) => { const a = (window as any).__ather; a.tp(x, z, yw, y); a.look(yw, 0) }, sx, z, yaw, C.y + 0.2)
    await waitGameSeconds(sc, 1.5)
    await sp.evaluate((yw: number) => { const w = window as any; w.__ather.look(yw, 0); const DK = ['crate', 'lintel', 'column', 'rubble', 'vat', 'vatrim', 'stall', 'awning']; const t = w.__v2 = { maxY: -1e9, minX: 1e9, maxX: -1e9, maxDz: 0, inside: 0, samples: 0, z0: w.__ather.state().pz }; clearInterval(w.__v2i); w.__v2i = setInterval(() => { const s = w.__ather.state(); t.maxY = Math.max(t.maxY, s.py); t.minX = Math.min(t.minX, s.px); t.maxX = Math.max(t.maxX, s.px); t.maxDz = Math.max(t.maxDz, Math.abs(s.pz - t.z0)); t.samples++; if ((w.__crucible.at(s.px, s.py + 0.9, s.pz, 0.05) as string[]).some(k => DK.includes(k))) t.inside++ }, 30) }, yaw)
    await sp.keyboard.down('KeyW'); await waitGameSeconds(sc, 4); await sp.keyboard.up('KeyW'); await waitGameSeconds(sc, 0.5)
    return sp.evaluate(() => { const w = window as any; clearInterval(w.__v2i); const s = w.__ather.state(); return { px: s.px, py: s.py, pz: s.pz, ...w.__v2 } }) as Promise<{ px: number; py: number; pz: number; maxY: number; minX: number; maxX: number; maxDz: number; inside: number; samples: number }>
  }
  ok(su.ok, `v2. solo Crucible page up (${su.gameS.toFixed(0)} game s)`)
  for (const set of ['lintel', 'vat'] as const) {
    const L = near(set)
    if (!L) { ok(false, `v2. no ${set} in the NW chamber`); continue }
    const sx = L.x1 + 2.5
    const into = await walk(sx, L.z, Math.PI / 2)
    // the probe sees the prop where it stands (control for the body test below)
    const seen = await sp.evaluate((x: number, z: number, y: number) => (window as any).__crucible.at(x, y, z, 0.6) as string[], (L.x0 + L.x1) / 2, (L.z0 + L.z1) / 2, C.y + 0.4)
    ok(seen.some(k => ['lintel', 'vat', 'vatrim'].includes(k)), `v2. the ${set} is a solid where it stands (${JSON.stringify(seen)})`)
    // ★ MEANING (run 1+2 on prod): a keeper running into cover at speed CATCHES it and climbs over (the M-parkour wall catch:
    // forward into a face = climb, locomotion.ts catchClimb). So the pass is: the body is NEVER inside the prop (it stops at it,
    // or goes up and over it), never 'did not cross its line'.
    const how = into.minX > L.x0 ? 'stopped at it' : into.maxY - C.y > 1 ? `climbed over it (feet up ${(into.maxY - C.y).toFixed(2)} m)` : 'PASSED THROUGH IT'
    ok(into.inside === 0 && how !== 'PASSED THROUGH IT' && into.samples > 20, `v2. running into a ${set} (footprint x ${(L.x0 - C.cx).toFixed(1)}..${(L.x1 - C.cx).toFixed(1)}): ${how}; body inside a prop in ${into.inside}/${into.samples} samples; reached x ${(into.minX - C.cx).toFixed(1)}, sideways drift ${into.maxDz.toFixed(1)} m`)
    const away = await walk(sx, L.z, -Math.PI / 2)
    ok(away.maxX - sx >= 2, `v2. control, walking away from the ${set} from the same spot: moved ${(away.maxX - sx).toFixed(1)} m`)
  }
  await sp.close()
}

// ── v3 the floor line with the camera PINNED ──
const F = C.floors
for (const [lbl, x, y, z] of [['Dawn', C.cx + 120, F[1].y + 1.6, C.cz + 100], ['City', C.cx + 120, C.y + 1.6, C.cz + 6], ['Throne', C.cx + 40, F[2].y + 1.6, C.cz + 50]] as [string, number, number, number][]) {
  await pinAt(p, clk, x, y, z, 0, 0)
  const s = await status(p); await unpin(p)
  ok(new RegExp(`Pyramid Zero · ${lbl}`).test(s), `v3. pinned on the ${lbl}: status "${s.slice(0, 80)}"`)
}

// ── shots (pinned camera; the keeper teleported to the eye): s9's 8 angles + 2 eye-level fight spots ──
const shot = async (x: number, y: number, z: number, yaw: number, pitch: number, file: string) => {
  await pinAt(p, clk, x, y, z, yaw, pitch); await hideCard(p)
  await p.screenshot({ path: `${out}/${file}`, type: 'jpeg', quality: 82 })
  const s = await status(p), i = await info(p)
  console.log(`  shot ${file}: eye (${(x - C.cx).toFixed(0)}, ${(y - C.y).toFixed(0)}, ${(z - C.cz).toFixed(0)}) pitch ${pitch} · "${s.slice(0, 40)}" · calls ${i.calls} tris ${i.tris}`)
  await unpin(p)
}
const Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => ({ x: C.cx + sx * C.half * 0.55, z: C.cz + sz * C.half * 0.55 }))
await shot(C.cx, C.y + 300, C.cz + 120, 0, -1.2, 'a-whole-map-from-above.jpg')
const QN = ['nw', 'ne', 'se', 'sw']
for (const [i, q] of Q.entries()) await shot(q.x, C.y + 150, q.z + 70, 0, -1.1, `b-quarter-${QN[i]}-above.jpg`)
await shot(C.cx - 300, C.y + 110, C.cz - 300, yawTo(-300, -300, 0, 0), -0.22, 'c-pyramid-from-outside.jpg')
await shot(C.cx + 120, C.y + 1.6, C.cz + 6, yawTo(120, 6, 0, 6), 0.02, 'd-street-eye-level.jpg')
await shot(C.cx, F[2].y + 1.6, C.cz + 70, 0, 0.02, 'e-throne-room.jpg')
await shot(C.cx - 60, C.y + 1.6, C.cz - 60, yawTo(-60, -60, -150, -150), 0.0, 'f-fight-city-chamber-eye.jpg')
await shot(C.cx + 110, F[1].y + 1.6, C.cz + 110, yawTo(110, 110, 40, 40), 0.0, 'g-fight-dawn-eye.jpg')

// ── v4 frame cost, dressed vs bare, same session, same poses ──
const cost = async (pg: Page, ck: typeof clk) => {
  const r: Record<string, string> = {}
  for (const [k, x, y, z, yw, pt] of [['whole', C.cx, C.y + 300, C.cz + 120, 0, -1.2], ['street', C.cx + 120, C.y + 1.6, C.cz + 6, yawTo(120, 6, 0, 6), 0.02]] as [string, number, number, number, number, number][]) {
    await pinAt(pg, ck, x, y, z, yw, pt)
    const ms = await frameMs(pg), i = await info(pg); await unpin(pg)
    r[k] = `calls ${i.calls} tris ${i.tris} frame ${ms.toFixed(1)} ms`
  }
  return r
}
const dressed = await cost(p, clk)
await p.close()
{
  const b = await open(OW, 'bare'), bc = await installGameClock(b)
  await load(b, `&crucible=1&squads=4&match=${code}B&pad=0&cdress=0`)
  const u = await waitFor(bc, () => b.evaluate(() => !!(window as any).__crucible), { gameS: 60, minRealS: 60, capRealS: 400 })
  await waitGameSeconds(bc, 6); await tough(b); await hideCard(b)
  const bp = await b.evaluate(() => { const c = (window as any).__crucible; return { parts: c.parts, props: (c.props ?? []).length } })
  const bare = u.ok ? await cost(b, bc) : null
  ok(u.ok && bp.props === 0, `v4. &cdress=0 is s9's bare map: ${bp.parts} parts, ${bp.props} clusters`)
  console.log(`  v4. cost dressed ${C.parts} parts: ${JSON.stringify(dressed)}`)
  console.log(`  v4. cost bare    ${bp.parts} parts: ${JSON.stringify(bare)}`)
  await b.close()
}
ok(errs.length === 0, `v5. no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
