// ── BETA M442 CAST BOLTS TRAVEL (Alex 12-05: "make it so i can tune the speed of projectiles... the move itself doesnt match the hit") ──
// The Wilds never render in the box browser: run on the EliteDesk
//   tools/edesk-check.sh scripts/m442-cast-bolts-check.mts [--url https://ather.games] [--shots dir]
// A = an anonymous Lightning-born keeper who picked Forked Bolt (ather:shimmer:birthMove), ?hollowtest=4 (Hollows stand round, she runs them)
//   ?hollowtest Hollows CHARGE the keeper, so the check ROOTS the ones it aims at (automation-only __fight.hold) and steps the dodge
//   leg's Hollow aside in SIM time (__fight.cue: the frame the bolt has flown d - 4 m), never on a poll: every leg is deterministic
//   1. A's Q plate names Forked Bolt
//   2. SLOW (automation-only __fight.boltSpeed(6)): the bolt is IN FLIGHT a while (seen live), lands on the aimed Hollow about
//      distance / 6 game-s after it left, AT the Hollow; a second Hollow set 3 m beside it is struck by the chain HOP then
//   3. OWN SPEED (72 m/s): the same cast lands many times sooner, its reach the same (a speed change is not a reach change)
//   4. DODGE: a slow bolt (4 m/s) at a Hollow that steps 6 m aside before it gets there does not strike it
// B = an anonymous Fluid-born keeper who picked Tidal Arms
//   5. a Tidal Arms bolt at a face (a ledge first: the M440 probe) latches when it lands (__grapple.log latched +1) and reels her
//   6. 0 page errors (both)
// Before M442: 2 and 4 fail (the hit was instant: no bolt is ever live, flight 0; a dodge is impossible), no __fight.bolts.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', 'docs/looks/m442-2026-12-05')
mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const launch = () => puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const poll = async (f: () => Promise<boolean>, ms = 60000, every = 300) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(every)) { if (await f().catch(() => false)) return true } return false }

type H = { id: number; kind: string; x: number; y: number; z: number; hp: number }
type Live = { id: number; move: string; born: number; speed: number; reach: number; went: number; x: number; y: number; z: number }
type Landed = { id: number; move: string; hit: number; hops: number; struck: number[]; born: number; at: number; speed: number; x: number; y: number; z: number }
type Bolts = { launched: number; live: Live[]; log: Landed[]; clock: number }
const bolts = (p: Page) => p.evaluate(() => (window as any).__fight?.bolts?.() ?? null) as Promise<Bolts | null>
const hollows = async (p: Page) => ((await p.evaluate(() => (window as any).__fight?.ids?.() ?? [])) as H[]).filter(h => h.hp > 0)
const eyeOf = (p: Page) => p.evaluate(() => (window as any).__fight.eye()) as Promise<{ x: number; y: number; z: number }>
const look = (p: Page, yaw: number, pitch: number) => p.evaluate((y: number, q: number) => (window as any).__ather.look(y, q), yaw, pitch)
const plate = (p: Page) => p.evaluate(() => document.querySelector('[data-hud="casts"]')?.textContent ?? '')
async function qReady(p: Page) { return poll(async () => { const h = await p.evaluate(() => (window as any).__casts?.hud?.() ?? []) as { key: string; cool: number; tooDear: boolean }[]
  const q = h.find(c => c.key === 'Q'); return !!q && q.cool <= 0 && !q.tooDear }, 120000, 500) }
async function newPage(br: Awaited<ReturnType<typeof launch>>, tag: string, store: Record<string, string>) {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: Record<string, string>) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v) }, store)
  return p
}
async function toWilds(p: Page, tag: string, q = '') {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg${q}`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(p).catch(() => {})
  ok(await poll(async () => !!(await p.evaluate(() => (window as any).__fight?.bolts && (window as any).__ather?.look)), 240000), `0. ${tag}: live in the Wilds (with __fight.bolts)`)
  await sleep(2500); await p.mouse.click(640, 400); await sleep(600)
}
/** aim A's eye at a Hollow's cast-hit centre */
async function aimAt(p: Page, h: H) {
  const e = await eyeOf(p), cy = h.kind === 'floater' ? h.y : h.y + 1.05, dx = h.x - e.x, dz = h.z - e.z
  await look(p, Math.atan2(-dx, -dz), Math.atan2(cy - e.y, Math.hypot(dx, dz))); await sleep(200)
  return { e, d: Math.hypot(dx, cy - e.y, dz) }
}
/** a Hollow `lo`..`hi` m off A's eye with nothing else within 2.5 m of the line to it; null if none (A steps toward the nearest) */
async function pick(p: Page, lo: number, hi: number): Promise<H | null> {
  const e = await eyeOf(p), hs = await hollows(p)
  const clear = (t: H) => hs.every(o => { if (o.id === t.id) return true
    const dx = t.x - e.x, dz = t.z - e.z, L = Math.hypot(dx, dz), k = ((o.x - e.x) * dx + (o.z - e.z) * dz) / (L * L)
    return k < 0 || k > 1.15 || Math.hypot(e.x + dx * k - o.x, e.z + dz * k - o.z) > 2.5 })
  return hs.map(h => ({ h, d: Math.hypot(h.x - e.x, h.z - e.z) })).filter(o => o.d > lo && o.d < hi && clear(o.h)).sort((a, b) => a.d - b.d)[0]?.h ?? null
}
/** one cast at Hollow `t`; `during` runs on each poll while the bolt is live. Returns the landing and what was seen in flight */
async function castAt(p: Page, t: H, during?: (b: Live, live: number) => Promise<void>) {
  const { d } = await aimAt(p, t); await qReady(p)
  const b0 = (await bolts(p))!, n0 = b0.log.length ? b0.log[b0.log.length - 1].id : -1
  let seen = 0, mine: Live | null = null
  for (let k = 0; k < 3 && !(await poll(async () => ((await bolts(p))?.launched ?? 0) > b0.launched, 4000, 100)); k++) { await p.keyboard.press('KeyQ'); }
  const landed = await poll(async () => {
    const b = await bolts(p); if (!b) return false
    const l = b.live[b.live.length - 1]; if (l && (!mine || l.id === mine.id)) { mine = l; seen++; if (during) await during(l, seen) }
    return b.log.some(x => x.id > n0 && (!mine || x.id === mine.id))
  }, 180000, 100)
  const b = await bolts(p), land = landed ? b!.log.filter(x => x.id > n0).pop() ?? null : null
  return { land, seen, d, launched: (b?.launched ?? 0) > b0.launched }
}

const brs: Awaited<ReturnType<typeof launch>>[] = []
try {
  brs.push(await launch())
  const a = await newPage(brs[0], 'A', { 'ather:shimmer:birthRune': 'lightning', 'ather:shimmer:birthMove': JSON.stringify({ birth: 'lightning', tactical: 'forked-bolt' }) })
  await toWilds(a, 'A', '&hollowtest=4')
  ok(await poll(async () => (await plate(a)).includes('Forked Bolt'), 30000), `1. A: the Q plate names Forked Bolt (${(await plate(a)).replace(/\s+/g, ' ').slice(0, 80)})`)
  await poll(async () => (await hollows(a)).length >= 2, 180000, 1000)   // ?hollowtest's Hollows stand up a while after arrival
  console.log(`   hollows ${JSON.stringify(await hollows(a))} eye ${JSON.stringify(await eyeOf(a))}`)
  let t = await pick(a, 7, 14)
  if (!t) {   // step A 10 m off the nearest Hollow, on her side of it
    const e = await eyeOf(a), h = (await hollows(a)).sort((p, q) => Math.hypot(p.x - e.x, p.z - e.z) - Math.hypot(q.x - e.x, q.z - e.z))[0]
    if (h) { const dd = Math.hypot(e.x - h.x, e.z - h.z) || 1; await a.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), h.x + (e.x - h.x) / dd * 10, h.z + (e.z - h.z) / dd * 10); await sleep(4000) }
    t = await pick(a, 6, 15)
  }
  ok(!!t, `2. a Hollow 7-14 m off A with a clear line (${t ? `#${t.id}` : 'none'})`)
  if (t) {
    // a chain partner 3 m beside the target, across the line (never in the bolt's path)
    const e = await eyeOf(a), dx = t.x - e.x, dz = t.z - e.z, L = Math.hypot(dx, dz), px = -dz / L, pz = dx / L
    const mate = (await hollows(a)).filter(h => h.id !== t!.id).sort((p, q) => Math.hypot(p.x - t!.x, p.z - t!.z) - Math.hypot(q.x - t!.x, q.z - t!.z))[0]
    if (mate) await a.evaluate((id: number, x: number, z: number) => (window as any).__fight.shift(id, x, z), mate.id, t.x + px * 3, t.z + pz * 3)
    const held = await a.evaluate((ids: number[]) => ids.map(id => (window as any).__fight.hold(id, true)), [t.id, ...(mate ? [mate.id] : [])])
    ok(held.every(Boolean), `2. the aimed Hollow #${t.id} and its partner #${mate?.id} are held still (${held})`)
    await sleep(800)
    // 2. SLOW
    await a.evaluate(() => (window as any).__fight.boltSpeed(6))
    t = (await hollows(a)).find(h => h.id === t!.id) ?? t
    let shot = false
    const s0d = Math.hypot(t.x - e.x, t.z - e.z)
    let shot2 = false
    const s = await castAt(a, t, async (l, n) => { if (!shot && l.went > 3) { shot = true; await a.screenshot({ path: `${shots}/a-slow-bolt-in-flight.jpg`, type: 'jpeg', quality: 85 }) }
      else if (shot && !shot2 && l.went > s0d / 2 + 1) { shot2 = true; await a.screenshot({ path: `${shots}/a2-slow-bolt-halfway.jpg`, type: 'jpeg', quality: 85 }) } })
    const tNow = (await hollows(a)).find(h => h.id === t!.id) ?? t
    console.log(`   SLOW: ${JSON.stringify(s)}`)
    const flight = s.land ? s.land.at - s.land.born : 0
    ok(s.launched && s.seen >= 3 && !!s.land && s.land.speed === 6, `2. SLOW: the bolt was in flight across ${s.seen} polls at ${s.land?.speed} m/s`)
    ok(!!s.land && s.land.struck[0] === t.id, `2. SLOW: it struck the aimed Hollow #${t.id} (struck ${s.land?.struck})`)
    ok(flight > (s.d - 1.5) / 6 * 0.85 && flight < (s.d + 1) / 6 * 1.2, `2. SLOW: it landed ${flight.toFixed(2)} game-s after it left (the aimed Hollow ${s.d.toFixed(1)} m off at 6 m/s ~ ${((s.d - 0.75) / 6).toFixed(2)} s)`)
    ok(!!s.land && Math.hypot(s.land.x - tNow.x, s.land.z - tNow.z) < 1.5, `2. SLOW: it struck AT the Hollow (${s.land && Math.hypot(s.land.x - tNow.x, s.land.z - tNow.z).toFixed(2)} m off its feet)`)
    ok(!!s.land && s.land.hops >= 1 && !!mate && s.land.struck.includes(mate.id), `2. SLOW: the chain hopped on landing (hops ${s.land?.hops}, struck ${s.land?.struck}, partner #${mate?.id})`)
    await a.screenshot({ path: `${shots}/b-landed-chain.jpg`, type: 'jpeg', quality: 85 })
    // 3. OWN SPEED
    await a.evaluate(() => (window as any).__fight.boltSpeed(0)); await sleep(500)
    t = (await hollows(a)).find(h => h.id === t!.id) ?? t
    const f = await castAt(a, t)
    const ff = f.land ? f.land.at - f.land.born : 99
    console.log(`   OWN: ${JSON.stringify(f)}`)
    ok(!!f.land && f.land.speed === 72 && f.land.struck[0] === t.id && ff < flight / 4, `3. OWN SPEED (72 m/s): landed ${ff.toFixed(3)} game-s after it left (slow: ${flight.toFixed(2)} s), on #${f.land?.struck[0]}`)
    const r = (await bolts(a))!
    // 4. DODGE
    await a.evaluate(() => (window as any).__fight.boltSpeed(4)); await sleep(500)
    const t2 = (await pick(a, 6, 14)) ?? (await hollows(a)).find(h => h.id === t!.id) ?? t
    await a.evaluate((id: number) => (window as any).__fight.hold(id, true), t2.id)
    const e2 = await eyeOf(a), d2 = Math.hypot(t2.x - e2.x, t2.z - e2.z), qx = -(t2.z - e2.z) / d2, qz = (t2.x - e2.x) / d2
    // the frame the bolt is 4 m short of it, the Hollow steps 6 m aside (across the line)
    await a.evaluate((id: number, w: number, x: number, z: number) => (window as any).__fight.cue(id, w, x, z), t2.id, d2 - 4, t2.x + qx * 6, t2.z + qz * 6)
    const dg = await castAt(a, t2)
    const cue = await a.evaluate(() => (window as any).__fight.cue()) as { fired: number | null } | null, moved = cue?.fired != null
    console.log(`   DODGE: cue ${JSON.stringify(cue)} ${JSON.stringify(dg)}`)
    ok(moved && !!dg.land && dg.land.born < cue!.fired! && !dg.land.struck.includes(t2.id), `4. DODGE: the Hollow stepped 6 m aside mid-flight and the bolt did not strike it (struck ${dg.land?.struck})`)
    await a.evaluate(() => (window as any).__fight.boltSpeed(0))
    void r; void px; void pz
  }
  await a.close().catch(() => {}); await brs[0].close().catch(() => {}); brs.length = 0

  // 5. TIDAL ARMS still grapples (the line latches when the bolt lands)
  brs.push(await launch())
  const b = await newPage(brs[0], 'B', { 'ather:shimmer:birthRune': 'fluid', 'ather:shimmer:birthMove': JSON.stringify({ birth: 'fluid', tactical: 'tidal-arms' }) })
  await toWilds(b, 'B')
  ok(await poll(async () => (await plate(b)).includes('Tidal Arms'), 30000), `5. B: the Q plate names Tidal Arms (${(await plate(b)).replace(/\s+/g, ' ').slice(0, 80)})`)
  type Anchor = { x: number; y: number; z: number; face: boolean; lip: number | null; dist: number }
  const probe = (yaw: number, pitch: number) => b.evaluate((y: number, q: number) => (window as any).__grapple?.probe?.(y, q) ?? null, yaw, pitch) as Promise<Anchor | null>
  const G = () => b.evaluate(() => (window as any).__grapple?.log?.() ?? null) as Promise<{ casts: number; latched: number; ends: string[]; live: boolean } | null>
  const feet = () => b.evaluate(() => (window as any).__grapple?.feet?.() ?? null) as Promise<{ x: number; y: number; z: number } | null>
  let best: { yaw: number; pitch: number; a: Anchor; score: number } | null = null
  const scan = async () => { let bb: typeof best = null
    for (const pitch of [0, -0.12, 0.12, -0.25, 0.25]) for (let i = 0; i < 32; i++) {
      const yaw = (i / 32) * Math.PI * 2, an = await probe(yaw, pitch)
      if (!an || an.dist < 4) continue
      const score = (an.face ? 10 : 0) + (an.face && an.lip !== null ? 10 : 0) + an.dist / 10
      if (!bb || score > bb.score) bb = { yaw, pitch, a: an, score }
    }
    return bb }
  best = await scan()
  const home = await feet()
  for (let k = 0; home && !(best?.a.face) && k < 24; k++) {
    const ang = k * 2.4, rr = 18 + k * 6
    await b.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), home.x + Math.cos(ang) * rr, home.z + Math.sin(ang) * rr); await sleep(2500)
    const bb = await scan(); if (bb && (!best || bb.score > best.score)) best = bb
  }
  ok(!!best?.a.face, `5. B: a face in Tidal Arms' reach (${best?.a.face ? (best.a.lip !== null ? 'a ledge' : 'a wall') : 'none'})`)
  if (best?.a.face) {
    await qReady(b); await look(b, best.yaw, best.pitch); await sleep(600)
    const l0 = (await G())!, b0 = (await bolts(b))!, f0 = await feet()
    for (let k = 0; k < 3 && !(await poll(async () => ((await bolts(b))?.launched ?? 0) > b0.launched, 4000, 100)); k++) await b.keyboard.press('KeyQ')
    const landed = await poll(async () => ((await bolts(b))?.log.length ?? 0) > b0.log.length, 60000, 100)
    const latched = await poll(async () => ((await G())?.latched ?? 0) > l0.latched, 30000, 100)
    await poll(async () => { const l = await G(); return !!l && l.ends.length > l0.ends.length }, 60000, 300)
    await sleep(1500)
    const f1 = await feet(), lg = await G(), bl = await bolts(b)
    console.log(`   TIDAL: bolt ${JSON.stringify(bl?.log.slice(-1))} grapple ${JSON.stringify(lg)} feet ${JSON.stringify(f0)} -> ${JSON.stringify(f1)}`)
    ok(landed && bl!.log[bl!.log.length - 1].move === 'tidal-arms' && bl!.log[bl!.log.length - 1].hit === 0, '5. the Tidal Arms bolt flew and landed (caught no Hollow)')
    ok(latched && !!f0 && !!f1 && Math.hypot(f1.x - f0.x, f1.z - f0.z) > 2, `5. the line latched on landing and reeled B ${f0 && f1 ? Math.hypot(f1.x - f0.x, f1.z - f0.z).toFixed(2) : '?'} m (ends ${lg?.ends.slice(-1)})`)
    await b.screenshot({ path: `${shots}/c-tidal-reeled.jpg`, type: 'jpeg', quality: 85 })
  }
  ok(errs.length === 0, `6. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { for (const br of brs) await br.close().catch(() => {}) }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
