// ── BETA M449 LOOK SHOTS (sprites-looks 12-06): the solid-wall half of Meltbore, framed for Alex. Not a pass/fail check (the asserts
// live in m449-meltbore-check.mts); it only stages the scene so the wall, the stuck bolt and the break READ:
//   the check's wall shots came out blank / brown: A2 stood where Greg's waymark faces a cliff and C laid the wall into it, so A2's
//   camera saw cliff, not wall. Here both keepers first move to OPEN, FLAT, void-free ground near the waymark (scanned in-page with
//   the walker's own bodyFree + ground + voidAt), C lays her SOLID line (?solidtest=1, the Stonewall stand-in) there, and A2 stands
//   broadside to it ~9 m off and a little to one side, so the whole wall is in frame:
//   a-wall-stands.jpg (before) · b-meltbore-stuck.jpg (the bolt stuck, boring) · c-boring-late.jpg (late in the bore) · d-wall-broken.jpg (after)
// The Wilds never render in the box browser: run on the EliteDesk
//   tools/edesk-check.sh scripts/m449-wall-look.mts [--url https://ather.games] [--shots dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', '/tmp/m449-look')
mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const launch = () => puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const poll = async (f: () => Promise<boolean>, ms = 60000, every = 300) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(every)) { if (await f().catch(() => false)) return true } return false }
type Slab = { id: number; cx: number; cz: number; base: number; ang: number; w: number; t: number; h: number }
const sticks = (p: Page) => p.evaluate(() => (window as any).__fight?.sticks?.() ?? null) as Promise<any>
const launched = (p: Page) => p.evaluate(() => (window as any).__fight?.bolts?.()?.launched ?? 0) as Promise<number>
const eyeOf = (p: Page) => p.evaluate(() => (window as any).__fight.eye()) as Promise<{ x: number; y: number; z: number }>
const look = (p: Page, yaw: number, pitch: number) => p.evaluate((y: number, q: number) => (window as any).__ather.look(y, q), yaw, pitch)
const slabs = (p: Page) => p.evaluate(() => (window as any).__solidWalls?.() ?? []) as Promise<Slab[]>
const wallOn = (p: Page, heard: boolean) => p.evaluate((hd: boolean) => { const C = (window as any).__ather?.combat(); if (!C) return null
  const f = [...(C.fields ?? [])].reverse().find((x: any) => x.moveId === 'firewall' && x.wall && !!x.from === hd && x.until > C.clock)
  return f ? { id: f.id as number, x: f.x as number, y: f.y as number, z: f.z as number, solid: (f.solid ?? null) as number | null } : null }, heard)
async function qReady(p: Page) { return poll(async () => { const h = await p.evaluate(() => (window as any).__casts?.hud?.() ?? []) as { key: string; cool: number; tooDear: boolean }[]
  const q = h.find(c => c.key === 'Q'); return !!q && q.cool <= 0 && !q.tooDear }, 120000, 500) }
async function castQ(p: Page) {
  await qReady(p); const n0 = await launched(p)
  for (let k = 0; k < 3; k++) { await p.keyboard.press('KeyQ'); if (await poll(async () => (await launched(p)) > n0, 4000, 100)) return true; await p.mouse.click(640, 400); await sleep(400) }
  return false
}
async function newPage(br: Awaited<ReturnType<typeof launch>>, tag: string, store: Record<string, string>) {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => console.log(`   ${tag} pageerror: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: Record<string, string>) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v) }, store)
  return p
}
async function toWilds(p: Page, tag: string, q = '') {
  await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg&spine=0${q}`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => {})
  const live = await poll(async () => !!(await p.evaluate(() => (window as any).__fight?.sticks && (window as any).__ather?.look)), 240000)
  if (!live) { await p.screenshot({ path: `${shots}/z-${tag.split(' ')[0]}-not-live.jpg`, type: 'jpeg', quality: 70 }).catch(() => {}); console.log(`   ${tag} url ${p.url()} body: ${(await p.evaluate(() => document.body?.innerText ?? '').catch(() => '?')).replace(/\s+/g, ' ').slice(0, 300)}`) }
  ok(live, `0. ${tag}: live in the Wilds (probes: ${await p.evaluate(() => ['__fight', '__ather', '__lanceProbe', '__solidWalls'].filter(k => !!(window as any)[k]).join(','))}, zone ${await p.evaluate(() => (window as any).__ather?.zone?.() ?? '?')})`)
  await sleep(2500); await p.mouse.click(640, 400); await sleep(600)
}
/** an open, flat, void-free disc (radius R) near the keeper: every ring sample free for the body, ground within `flat` m */
const openSpot = (p: Page, R: number, flat: number) => p.evaluate((R: number, flat: number) => {
  const A = (window as any).__ather, P = (window as any).__lanceProbe ?? { free: () => true }, st = A.state(), me = { x: st.px, z: st.pz }
  const good = (cx: number, cz: number) => {
    const g0 = A.ground(cx, cz); if (!Number.isFinite(g0)) return false
    for (const r of [0, R / 3, 2 * R / 3, R]) for (let a = 0; a < (r ? 16 : 1); a++) {
      const x = cx + Math.cos(a * Math.PI / 8) * r, z = cz + Math.sin(a * Math.PI / 8) * r, g = A.ground(x, z)
      if (!Number.isFinite(g) || Math.abs(g - g0) > flat) return false
      if (!P.free(x, z, g + 0.05)) return false
      if ((A.voidAt?.(x, z)?.w ?? 0) > 0) return false
    }
    return true
  }
  for (let d = 0; d <= 90; d += 6) for (let a = 0; a < (d ? Math.max(8, Math.round(d / 3)) : 1); a++) {
    const t = a / Math.max(8, Math.round(d / 3)) * Math.PI * 2, x = me.x + Math.cos(t) * d, z = me.z + Math.sin(t) * d
    if (good(x, z)) return { x, z, from: { x: me.x, z: me.z } }
  }
  return null
}, R, flat) as Promise<{ x: number; z: number; from: { x: number; z: number } } | null>
const tpTo = async (p: Page, x: number, z: number, yaw: number) => { await p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, y), x, z, yaw); await sleep(3500) }
const hideCard = (p: Page) => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => /Click to play|Tap to play/.test(d.textContent ?? '')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' })
const shot = async (p: Page, n: string) => { await hideCard(p); await p.screenshot({ path: `${shots}/${n}.jpg`, type: 'jpeg', quality: 86 }); console.log(`   shot ${shots}/${n}.jpg`) }

const MAGMA = { 'ather:shimmer:birthRune': 'magma', 'ather:shimmer:birthMove': JSON.stringify({ birth: 'magma', tactical: 'meltbore' }) }
const brs: Awaited<ReturnType<typeof launch>>[] = []
try {
  brs.push(await launch(), await launch())
  const CODE = 'ML' + Math.random().toString(36).slice(2, 8).toUpperCase()
  const a2 = await newPage(brs[0], 'A2', { ...MAGMA, 'ather:mp:party': CODE })
  const c = await newPage(brs[1], 'C', { 'ather:shimmer:birthRune': 'star', 'ather:shimmer:birthMove': JSON.stringify({ birth: 'star', tactical: 'firewall' }), 'ather:mp:party': CODE })
  await toWilds(a2, 'A2'); await toWilds(c, 'C (solid)', '&solidtest=1')
  await sleep(4000)
  let S = await openSpot(a2, 14, 1.2); if (!S) S = await openSpot(a2, 11, 1.8)
  ok(!!S, `1. open flat ground near the waymark: ${JSON.stringify(S)}`)
  if (!S) throw new Error('no open spot')
  // C stands 4 m east of the spot's centre, facing west: her wall lands round the centre, running north-south
  await tpTo(c, S.x + 4, S.z, Math.PI / 2); await tpTo(a2, S.x + 9, S.z + 5, Math.PI / 2)
  await c.evaluate(() => (window as any).__ather.look(Math.PI / 2, -0.3)); await sleep(600)
  let laid = false
  for (let k = 0; k < 3 && !laid; k++) { await qReady(c); await c.keyboard.press('KeyQ'); laid = await poll(async () => !!(await wallOn(c, false)), 3000, 100); if (!laid) { await c.mouse.click(640, 400); await sleep(400) } }
  ok(laid, '2. C: her SOLID line stands')
  ok(await poll(async () => !!(await wallOn(a2, true)) && (await slabs(a2)).length > 0, 15000, 150), '2. A2: the solid wall reached her')
  const sl = (await slabs(a2))[0]
  console.log(`   slab ${JSON.stringify(sl)}`)
  if (!sl) throw new Error('no slab on A2')
  // broadside: the wall's normal toward C's side, A2 ~9 m out and 2.5 m along it, eye on the wall's middle
  const tx = Math.cos(sl.ang), tz = Math.sin(sl.ang)   // the slab's run (shared/solid-wall.ts slabBoxes: u = cos, sin of ang)
  let nx = -tz, nz = tx
  const cp = await eyeOf(c); if ((cp.x - sl.cx) * nx + (cp.z - sl.cz) * nz < 0) { nx = -nx; nz = -nz }
  const ax = sl.cx + nx * 9 + tx * 2.5, az = sl.cz + nz * 9 + tz * 2.5
  await tpTo(a2, ax, az, Math.atan2(-(sl.cx - ax), -(sl.cz - az)))
  const e = await eyeOf(a2), mid = sl.base + sl.h * 0.5
  await look(a2, Math.atan2(-(sl.cx - e.x), -(sl.cz - e.z)), Math.atan2(mid - e.y, Math.hypot(sl.cx - e.x, sl.cz - e.z)) + 0.04); await sleep(1200)
  await shot(a2, 'a-wall-stands')
  // the bore
  await look(a2, Math.atan2(-(sl.cx - e.x), -(sl.cz - e.z)), Math.atan2(mid - e.y, Math.hypot(sl.cx - e.x, sl.cz - e.z))); await sleep(300)
  ok(await castQ(a2), '3. A2: Q loosed a Meltbore bolt at the wall')
  ok(await poll(async () => ((await sticks(a2))?.live ?? []).some((s: any) => s.on.kind === 'wall'), 30000, 100), '3. the Meltbore STUCK on the solid wall')
  const st = (await sticks(a2))!.live.find((s: any) => s.on.kind === 'wall')
  await look(a2, Math.atan2(-(sl.cx - e.x), -(sl.cz - e.z)), Math.atan2(mid - e.y, Math.hypot(sl.cx - e.x, sl.cz - e.z)) + 0.04)
  await sleep(250); await shot(a2, 'b-meltbore-stuck')
  // late in the bore (the stick's own clock: until - born = the wall-break time)
  await poll(async () => { const s = await sticks(a2); return !!s && (s.clock - st.born) > (st.until - st.born) * 0.7 }, 30000, 100)
  if (((await sticks(a2))?.live ?? []).some((s: any) => s.id === st.id)) await shot(a2, 'c-boring-late')
  ok(await poll(async () => ((await sticks(a2))?.log ?? []).some((x: any) => x.id === st.id), 60000, 150), '4. the bore ended')
  const end = (await sticks(a2))!.log.find((x: any) => x.id === st.id)
  ok(end?.why === 'broke', `4. it BROKE the wall (${end?.why}, ${(end?.at - st.born).toFixed(2)} s)`)
  await poll(async () => (await slabs(a2)).length === 0, 8000, 150); await sleep(900)
  await shot(a2, 'd-wall-broken')
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) }
finally { for (const b of brs) await b.close().catch(() => {}) }
console.log(fails ? `M449 wall look: ${fails} FAIL` : 'M449 wall look: ALL PASS')
process.exit(fails ? 1 : 0)
