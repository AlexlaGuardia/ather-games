// BETA M453 FLAME BARRAGE VOLLEY, on prod (desktop 1280x800). npx tsx scripts/m453-flame-barrage-check.mts [--url U] [--shots DIR]
// A = an anonymous keeper in the Wilds, ?hollowtest=4. Three Hollows are stepped round A 11 m off, ~23 deg apart (a fan's width), and
// HELD where they stand (automation-only __fight.shift / __fight.hold, M442 s2). A casts Flame Barrage down the middle one's line
// (automation-only __fight.castNow: the same benchCastSpec -> runCast path a worn cast takes; an anonymous keeper's bar does not
// hold it) at a slowed 8 m/s (__fight.boltSpeed) so the flock is seen in flight.
//   1. the cast loosed a VOLLEY: >= 5 flame-barrage bolts live at once
//   (the aim is ~29 deg off the middle Hollow, to one side: a straight fan would miss the far Hollow, so a hit there is a curve)
//   2. the bolts CURVE: at least two change heading by > 4 deg between their first and last seen legs
//   3. it HITS MORE THAN ONE: the landed bolts struck >= 2 of the 3 held Hollows
//   4. 0 page errors. Shot mid-volley (a-flock-in-flight.jpg) and after (b-landed.jpg).
// Before M453: 1 fails (one bolt: volley 6 was read nowhere), so 2 and 3 fail too.
// M453 s2 (Alex 12-05: unshelved, each bolt deals REAL damage + 3 s Burning, the 5 s through-wall mark dropped):
//   7. each struck held Hollow's hp JUMPS by >= one bolt (12 x the M245 scale = 40) between two polls (before s2: damage 0, only
//      the burn's ~1 hp a poll)
//   8. a struck Hollow wears Burning and NOTHING else (no 'revealed' / mark), and its hp keeps falling after the flock (Burning ticks)
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), shots = flag('--shots', 'docs/looks/m453-2026-12-05')
mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const launch = () => puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const poll = async (f: () => Promise<boolean>, ms = 60000, every = 300) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(every)) { if (await f().catch(() => false)) return true } return false }

type H = { id: number; kind: string; x: number; y: number; z: number; hp: number; fx?: string[] }
type Live = { id: number; move: string; born: number; speed: number; reach: number; went: number; x: number; y: number; z: number }
type Landed = { id: number; move: string; hit: number; hops: number; struck: number[]; born: number; at: number; speed: number; x: number; y: number; z: number }
type Bolts = { launched: number; live: Live[]; log: Landed[]; clock: number }
const bolts = (p: Page) => p.evaluate(() => (window as any).__fight?.bolts?.() ?? null) as Promise<Bolts | null>
const allH = async (p: Page) => (await p.evaluate(() => (window as any).__fight?.ids?.() ?? [])) as H[]
const hollows = async (p: Page) => (await allH(p)).filter(h => h.hp > 0)
const eyeOf = (p: Page) => p.evaluate(() => (window as any).__fight.eye()) as Promise<{ x: number; y: number; z: number }>
const look = (p: Page, yaw: number, pitch: number) => p.evaluate((y: number, q: number) => (window as any).__ather.look(y, q), yaw, pitch)

/** the cast is aimed this far (rad, ~29 deg) to one side of the middle Hollow, so the fan must CURVE to reach the far ones */
const AIM_OFF = 0.5
const brs: Awaited<ReturnType<typeof launch>>[] = []
try {
  brs.push(await launch())
  const a = await (await brs[0].createBrowserContext()).newPage(); await a.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  a.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await a.evaluateOnNewDocument('window.__name = (f) => f')
  await a.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'lightning') })
  await a.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg&hollowtest=4&spine=0`, { waitUntil: 'load', timeout: 240000 })
  await dismissStartCard(a).catch(() => {})   // M457 (12-06): a clean profile is a newborn and starts on the spine course: spine=0 keeps A in the Wilds
  ok(await poll(async () => !!(await a.evaluate(() => (window as any).__fight?.castNow && (window as any).__ather?.look)), 240000), '0. live in the Wilds (with __fight.castNow)')
  await sleep(2500); await a.mouse.click(640, 400); await sleep(600)
  await a.bringToFront()
  ok(await poll(async () => (await hollows(a)).length >= 3, 180000, 1000), `0. three Hollows stand (${(await hollows(a)).length})`)
  const e = await eyeOf(a), hs0 = await hollows(a)
  const near = hs0.sort((p, q) => Math.hypot(p.x - e.x, p.z - e.z) - Math.hypot(q.x - e.x, q.z - e.z))[0]
  const base = Math.atan2(-(near.x - e.x), -(near.z - e.z)), R = 11, offs = [-0.4, 0, 0.4]   // look(): yaw y faces (-sin y, -cos y)
  const three = hs0.slice(0, 3)
  for (let i = 0; i < 3; i++) {
    const y = base + offs[i], x = e.x - Math.sin(y) * R, z = e.z - Math.cos(y) * R
    await a.evaluate((id: number, x: number, z: number) => (window as any).__fight.shift(id, x, z), three[i].id, x, z)
  }
  const held = await a.evaluate((ids: number[]) => ids.map(id => (window as any).__fight.hold(id, true)), three.map(h => h.id))
  ok(held.every(Boolean), `1. three Hollows #${three.map(h => h.id)} held 11 m off A, ~23 deg apart (${held})`)
  await sleep(800)
  const hs = (await hollows(a)).filter(h => three.some(t => t.id === h.id))
  console.log(`   eye ${JSON.stringify(e)} held ${JSON.stringify(hs)}`)
  const mid = hs.find(h => h.id === three[1].id)!
  await look(a, base - AIM_OFF, Math.atan2(mid.y + 1.05 - e.y, Math.hypot(mid.x - e.x, mid.z - e.z))); await sleep(400)
  await a.evaluate(() => (window as any).__fight.boltSpeed(8))
  const b0 = (await bolts(a))!, n0 = b0.log.length ? b0.log[b0.log.length - 1].id : -1
  const cast = await a.evaluate(() => (window as any).__fight.castNow('flame-barrage'))
  ok(cast === true, `2. Flame Barrage cast through __fight.castNow (${cast})`)
  const tracks = new Map<number, { x: number; z: number }[]>()
  let maxLive = 0, shot = false
  const lastHp = new Map<number, number>(), jump = new Map<number, number>(), fxSeen = new Map<number, Set<string>>()
  const sampleHp = async () => {
    for (const h of await allH(a)) { if (!three.some(t => t.id === h.id)) continue
      const was = lastHp.get(h.id); if (was !== undefined) jump.set(h.id, Math.max(jump.get(h.id) ?? 0, was - Math.max(0, h.hp))); lastHp.set(h.id, Math.max(0, h.hp))
      const s = fxSeen.get(h.id) ?? new Set<string>(); for (const k of h.fx ?? []) s.add(k); fxSeen.set(h.id, s) }
  }
  await sampleHp()
  const done = await poll(async () => {
    await sampleHp()
    const b = await bolts(a); if (!b) return false
    const mine = b.live.filter(l => l.move === 'flame-barrage' && l.id > n0)
    maxLive = Math.max(maxLive, mine.length)
    for (const l of mine) { const t = tracks.get(l.id) ?? [], q = t[t.length - 1]; if (!q || Math.hypot(l.x - q.x, l.z - q.z) > 0.05) t.push({ x: l.x, z: l.z }); tracks.set(l.id, t) }   // a poll can outrun a frame: keep only moved samples
    if (!shot && mine.length >= 4 && mine.some(l => l.went > 3)) { shot = true; await a.screenshot({ path: `${shots}/a-flock-in-flight.jpg`, type: 'jpeg', quality: 85 }) }
    return b.live.every(l => l.move !== 'flame-barrage') && b.log.some(x => x.id > n0 && x.move === 'flame-barrage')
  }, 120000, 80)
  await a.evaluate(() => (window as any).__fight.boltSpeed(0))
  const b1 = (await bolts(a))!, landed = b1.log.filter(x => x.id > n0 && x.move === 'flame-barrage')
  console.log(`   live max ${maxLive}, landed ${JSON.stringify(landed.map(l => ({ id: l.id, hit: l.hit, struck: l.struck })))}`)
  ok(maxLive >= 5, `3. a VOLLEY: ${maxLive} flame-barrage bolts in the air at once (want >= 5; before M453: 1)`)
  const heading = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.atan2(q.x - p.x, q.z - p.z)
  let curved = 0
  for (const [id, t] of tracks) {
    if (t.length < 4) continue
    const a0 = heading(t[0], t[1]), a1 = heading(t[t.length - 2], t[t.length - 1])   // first moved leg vs last
    const d = Math.abs(Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0))) * 180 / Math.PI
    console.log(`   bolt ${id}: ${t.length} samples, heading turned ${d.toFixed(1)} deg`)
    if (d > 4) curved++
  }
  ok(curved >= 2, `4. the bolts CURVE: ${curved} turned > 4 deg in flight`)
  const struck = new Set(landed.flatMap(l => l.struck).filter(id => three.some(t => t.id === id)))
  ok(done && struck.size >= 2, `5. it hit MORE THAN ONE: ${struck.size} of the 3 held Hollows struck (${[...struck]})`)
  await sampleHp()
  const hp0 = new Map(lastHp)
  await sleep(300); await a.screenshot({ path: `${shots}/b-landed.jpg`, type: 'jpeg', quality: 85 })
  await sleep(1200); await sampleHp()
  const sj = [...struck].map(id => ({ id, jump: jump.get(id) ?? 0, fx: [...(fxSeen.get(id) ?? [])], after: (hp0.get(id) ?? 0) - (lastHp.get(id) ?? 0), left: lastHp.get(id) }))
  console.log(`   struck: ${JSON.stringify(sj)}`)
  ok(sj.length >= 2 && sj.every(s => s.jump >= 35), `7. each bolt HURTS: the struck Hollows' biggest single-poll hp drops ${sj.map(s => s.jump)} (want >= 35 = one bolt, 12 x 10/3)`)
  const burnt = sj.filter(s => (s.left ?? 0) > 0)
  ok(sj.every(s => s.fx.includes('burning') && s.fx.every(k => k === 'burning')) && burnt.length > 0 && burnt.every(s => s.after > 0),
    `8. Burning, no mark: fx ${JSON.stringify(sj.map(s => s.fx))}; hp still falling 1.5 s after the flock on the living ones ${burnt.map(s => s.after)}`)
  ok(errs.length === 0, `6. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { for (const br of brs) await br.close().catch(() => {}) }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
