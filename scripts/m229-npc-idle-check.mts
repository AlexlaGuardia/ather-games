// ── M229 s2: NPCS LIVE AT THEIR POST (2026-12-01) ─────────────────────────────────────────────────────────────────────────
// A fresh local tutorial keeper (no account, never Alex's save), in the Glade, standing well off from everyone:
//   1. four named NPCs (Fennel, Otto, one more Glade friend or folk, Greg on his bench) each MOVE (a step > 0.1 m) or TURN (body
//      or head > 10 deg from where it started) at least once over ~20 s of game time, and every sample stays within its post's
//      radius (+5 cm); the keeper is far, so none is in 'home' mode
//   2. a talk freezes the figure: talk to Otto, he stands still (no step) for 3 s, mode 'talk'
//   3. 0 page errors
// Shots: a strip at the start / mid / end of the sampling window (--out). Run before the deploy = FAIL (statues: no __npcIdle).
//   npx tsx scripts/m229-npc-idle-check.mts [--url https://ather.games] [--out docs/looks/m229-s2-2026-12-01/after] [--secs 20]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m229-s2'), SECS = Number(flag('--secs', '20'))
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
type Pr = { x: number; z: number; hx: number; hz: number; r: number; yaw: number; glance: number; mode: string; moving: boolean; t: number }
type Pl = { id: string; x: number; z: number; yaw: number }
const SENT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'bonn', 'tess'], gifts: ['grimoire', 'spike', 'pruner', 'seeds'], b2: 'none', baitDay: null }
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((t: string) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('open.tutorial.v1', t); localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'none', step: 0 })) }
  }, JSON.stringify(SENT))
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500)
  await dismissStartCard(p).catch(() => false)
  for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
  if ((await A('zone')) !== 'glade') await A('travel', { kind: 'glade' })
  ok(await poll(async () => (await A('zone')) === 'glade', 90000), `in the Glade (zone ${await A('zone')})`)
  await poll(() => p.evaluate(() => !!(window as any).__glade?.folk && !!(window as any).__glade?.greg), 30000)
  const G = await p.evaluate(() => { const g = (window as any).__glade; return { folk: g.folk, keepers: g.keepers, greg: g.greg } }) as { folk: Pl[]; keepers: Pl[]; greg: Pl }
  // stand where every post is far (>= 5 m if we can), looking at the middle of them
  // 12-01: the middle is the MEDIAN post and only posts within 40 m of it count (a far-off folk post dragged the mean ~140 m out)
  const all0 = [...G.folk, ...G.keepers, G.greg].filter(Boolean), med = (v: number[]) => { const o = [...v].sort((a, b) => a - b); return o[o.length >> 1] }
  const mx = med(all0.map(q => q.x)), mz = med(all0.map(q => q.z))
  const posts = all0.filter(q => Math.hypot(q.x - mx, q.z - mz) < 40)
  const cx = posts.reduce((s, q) => s + q.x, 0) / posts.length, cz = posts.reduce((s, q) => s + q.z, 0) / posts.length
  let best = { x: cx, z: cz, d: -1 }
  // the nearest ring that keeps >= 5 m off every post (so the shots frame them), else the roomiest spot within 20 m
  for (let R = 6; R <= 20 && best.d < 5; R += 2) for (let a = 0; a < 24; a++) {
    const x = cx + Math.sin(a / 24 * Math.PI * 2) * R, z = cz + Math.cos(a / 24 * Math.PI * 2) * R, d = Math.min(...posts.map(q => Math.hypot(q.x - x, q.z - z)))
    if (d > best.d) best = { x, z, d }
  }
  await A('gladeAt', best.x, best.z, Math.atan2(-(cx - best.x), -(cz - best.z))); await sleep(2500); await aimAt(p, cx, cz, 0.6)
  console.log(`  keeper at ${best.x.toFixed(1)},${best.z.toFixed(1)}: ${best.d.toFixed(1)} m from the nearest post; middle ${cx.toFixed(1)},${cz.toFixed(1)} of ${posts.length}/${all0.length} posts`)
  const all = async () => (await p.evaluate(() => (window as any).__npcIdle ?? {})) as Record<string, Pr>
  ok(await poll(async () => Object.keys(await all()).length > 0, 20000), `the idle probe is up (${Object.keys(await all()).join(', ') || 'none: statues'})`)
  const k0 = await all()
  const otherFriend = ['friend:tess', 'friend:bonn'].find(k => k0[k]), otherFolk = Object.keys(k0).find(k => k.startsWith('moglin:') && k !== 'moglin:fennel')
  const kinds = ['moglin:fennel', 'friend:otto', otherFriend ?? otherFolk ?? 'friend:tess', 'greg']
  console.log(`  sampling ${kinds.join(', ')} for ${SECS} s of game time`)
  const first: Record<string, Pr> = {}, moved: Record<string, number> = {}, turned: Record<string, number> = {}, outside: Record<string, number> = {}, homes: Record<string, number> = {}
  const t0 = Date.now(); let shot = 0
  for (;;) {
    const s = await all()
    for (const k of kinds) {
      const q = s[k]; if (!q) continue
      const f = (first[k] ??= q)
      moved[k] = Math.max(moved[k] ?? 0, Math.hypot(q.x - f.x, q.z - f.z))
      turned[k] = Math.max(turned[k] ?? 0, Math.abs(wrap(q.yaw - f.yaw)) * 180 / Math.PI, Math.abs(q.glance - f.glance) * 180 / Math.PI)
      outside[k] = Math.max(outside[k] ?? 0, Math.hypot(q.x - q.hx, q.z - q.hz) - q.r)
      if (q.mode !== 'free') homes[k] = (homes[k] ?? 0) + 1
    }
    const gameT = Math.min(...kinds.map(k => s[k] && first[k] ? s[k].t - first[k].t : 0))
    if (shot === 0 || (shot === 1 && gameT > SECS / 2) || (shot === 2 && gameT >= SECS)) { await p.screenshot({ path: `${out}/idle-${shot}.png` }); shot++ }
    if (gameT >= SECS || Date.now() - t0 > Math.max(90000, SECS * 6000)) { console.log(`  game time sampled ${gameT.toFixed(1)} s in ${((Date.now() - t0) / 1000).toFixed(0)} s wall`); break }
    await sleep(700)
  }
  for (const k of kinds) {
    ok(!!first[k], `1. ${k}: on the idle probe`)
    ok((moved[k] ?? 0) > 0.1 || (turned[k] ?? 0) > 10, `1. ${k}: moved or turned (step ${(moved[k] ?? 0).toFixed(2)} m, turn ${(turned[k] ?? 0).toFixed(0)} deg)`)
    ok((outside[k] ?? 1) <= 0.05, `1. ${k}: stayed within its radius (worst ${((outside[k] ?? 1) * 100).toFixed(0)} cm past r)`)
    ok(!homes[k], `1. ${k}: free the whole window (keeper far; ${homes[k] ?? 0} samples not free)`)
  }
  // ── 2. the talk freezes the figure (Otto) ──
  const otto = G.keepers.find(k => k.id === 'otto')!
  const ang = otto.yaw + 0.6, x = otto.x + Math.sin(ang) * 1.9, z = otto.z + Math.cos(ang) * 1.9
  await A('gladeAt', x, z, Math.atan2(-(otto.x - x), -(otto.z - z))); await sleep(3000)
  await poll(async () => { const q = (await all())['friend:otto']; return !!q && !q.moving }, 20000)
  await aimAt(p, otto.x, otto.z, 1.0)
  ok(await poll(() => p.evaluate(() => /E · (talk to )?Otto/.test(document.body.innerText)), 15000), '2. Otto: the prompt')
  await p.keyboard.press('KeyE')
  ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-talk-bubble]')), 10000), '2. E opens the talk')
  await sleep(1200)
  const a = (await all())['friend:otto']; await sleep(3000); const b = (await all())['friend:otto']
  ok(!!a && !!b && a.mode === 'talk' && b.mode === 'talk', `2. Otto in talk mode (${a?.mode} -> ${b?.mode})`)
  ok(!!a && !!b && Math.hypot(a.x - b.x, a.z - b.z) < 0.005 && !b.moving, `2. Otto stands still in the talk (drift ${a && b ? (Math.hypot(a.x - b.x, a.z - b.z) * 100).toFixed(1) : '?'} cm over 3 s)`)
  // s1 still holds, judged in GAME time (the idle probe's clock), not wall time: a frame-starved box cannot fake a red or a green
  const face = async () => (await p.evaluate(() => (window as any).__npcFace?.['friend:otto'] ?? null)) as { err: number; body: number; head: number } | null
  const tFace = (await all())['friend:otto']?.t ?? 0
  await poll(async () => { const f = await face(), q = (await all())['friend:otto']; return (!!f && f.err < 15) || (!!q && q.t - tFace > 4) }, 120000)
  const fa = await face()
  ok(!!fa && fa.err < 15, `2. s1 holds: Otto faces the keeper in the talk (off ${fa ? fa.err.toFixed(1) : '?'} deg, ${(((await all())['friend:otto']?.t ?? 0) - tFace).toFixed(1)} s game time)`)
  await p.screenshot({ path: `${out}/talk-otto.png` })
  for (let i = 0; i < 4 && await p.evaluate(() => !!document.querySelector('[data-talk-bubble]')); i++) { await p.keyboard.press('Escape'); await sleep(500) }
  const bx = otto.x + Math.sin(ang) * 9, bz = otto.z + Math.cos(ang) * 9
  await A('gladeAt', bx, bz, Math.atan2(-(otto.x - bx), -(otto.z - bz)))
  const tBack = (await all())['friend:otto']?.t ?? 0
  await poll(async () => { const f = await face(), q = (await all())['friend:otto']; return (!!f && Math.abs(f.body) < 0.01 && Math.abs(f.head) < 0.01) || (!!q && q.t - tBack > 4) }, 180000)
  const fb = await face(), gt = ((await all())['friend:otto']?.t ?? 0) - tBack
  ok(!!fb && Math.abs(fb.body) < 3 * Math.PI / 180 && Math.abs(fb.head) < 3 * Math.PI / 180, `2. s1 holds: Otto's face-turn eases back to rest after the talk (body ${fb ? (fb.body * 180 / Math.PI).toFixed(1) : '?'} head ${fb ? (fb.head * 180 / Math.PI).toFixed(1) : '?'} deg, within ${gt.toFixed(1)} s game time)`)
  ok(await poll(async () => (await all())['friend:otto']?.mode === 'free', 60000), '2. Otto goes back to idle life after the keeper leaves')
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
ok(errs.length === 0, `3. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL ${fails}` : 'PASS'); process.exit(fails ? 1 : 0)
