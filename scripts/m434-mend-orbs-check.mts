// ── MEND ORBS (BETA M434, Alex 12-05) ────────────────────────────────────────────────────────────────────────────────────
// Two keepers in one chord in the Wilds (m347-ping-check's setup), 1280x800 desktop, non-owner. PROD ONLY (the game socket is
// behind the tunnel). Both wear a bracelet worded Mend (Q). Run on the EliteDesk (the Wilds never render in the box browser):
//   tools/edesk-check.sh scripts/m434-mend-orbs-check.mts
// PASS =
//   1. both live in the Wilds, each sees the other
//   2. A (full health) presses Q: A holds 3 orbs it owns (their shares sum to Mend's heal); B holds the SAME 3 within 2 s
//   3. A at FULL health walks onto orb 0 (tp): it stays (A's and B's lists), A's health unchanged
//   4. B (hurt) walks onto orb 1: B heals by that orb's share (capped at full), orb 1 is gone on A and B; A granted it
//   5. take-once: A hurt too, A and B onto orb 0 at the same moment: exactly ONE of them takes it, it is gone on both
//   6. lifetime: a fresh untouched cast stands 5 s: ~5 s on B (the mate) and never past 5 s on A; legs 2-5 hold orbs 40 s (__mendOrbs.secs) for a slow box
//   7. shots: a second cast, A's and B's view of the orbs (docs/looks/m434-2026-12-05/)
//   8. 0 page errors
// Hooks: __mendOrbs (list / stats / vitals: READ), __mp (READ), __ather.tp (moves a keeper), __fight.hurt (automation-only: a keeper below full).
//   npx tsx scripts/m434-mend-orbs-check.mts [--url https://ather.games] [--out docs/looks/m434-2026-12-05]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m434-2026-12-05')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'mo' + Math.random().toString(36).slice(2, 8)
const MEND_HEAL = 35   // play3d/cast.ts mend.heal (the orbs' shares must sum to it)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const poll = async (fn: () => Promise<boolean>, ms = 90000, every = 150) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(every) } return false }
const mp = (p: Page, f: string) => p.evaluate((k: string) => (window as any).__mp?.[k]?.(), f)
type O = { key: string; owner: string; x: number; y: number; z: number; amount: number; left: number; life: number; pending: boolean }
const orbs = async (p: Page): Promise<O[]> => (await p.evaluate(() => (window as any).__mendOrbs?.list?.() ?? [])) as O[]
const stats = async (p: Page) => (await p.evaluate(() => (window as any).__mendOrbs?.stats?.() ?? null)) as { taken: number; healed: number; granted: number; asked: number; drops: number } | null
const hp = async (p: Page) => (await p.evaluate(() => (window as any).__mendOrbs?.vitals?.() ?? null)) as { hp: number; hpMax: number } | null
const tp = (p: Page, x: number, z: number, yaw?: number) => p.evaluate((x: number, z: number, y: number | null) => y === null ? (window as any).__ather.tp(x, z) : (window as any).__ather.tp(x, z, y), x, z, yaw ?? null)
async function open(tag: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c)
    localStorage.setItem('open.loadout.v1', JSON.stringify({ v: 1, guns: ['repeater'], primary: null, secondary: 'repeater', kael: false,
      vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: 'Mend' }], tactical: 'starter-bracelet', signature: null }))
  }, CODE)
  return p
}
async function toWilds(p: Page, tag: string) {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => (await mp(p, 'status')) === 'live' && (await mp(p, 'zone')) === 'open:wilds', 240000, 300), `${tag}: live in the Wilds`)
  await sleep(2000); await p.mouse.click(640, 400); await sleep(600)
  ok(await poll(async () => !!(await p.evaluate(() => !!(window as any).__mendOrbs && !!(window as any).__fight?.hurt && !!(window as any).__ather?.tp)), 60000), `${tag}: the orbs view + hooks are mounted`)
}
const key = async (p: Page, code: string) => { await p.keyboard.down(code as any); await sleep(80); await p.keyboard.up(code as any) }
try {
  // 1
  const a = await open('A'); await toWilds(a, 'A')
  const b = await open('B'); await toWilds(b, 'B')
  const idA = await a.evaluate(() => localStorage.getItem('ather:mp:id')), idB = await b.evaluate(() => localStorage.getItem('ather:mp:id'))
  ok(await poll(async () => (((await mp(b, 'peers')) ?? []) as { id: string }[]).some(q => q.id === idA), 60000), '1. B sees A')
  ok(await poll(async () => (((await mp(a, 'peers')) ?? []) as { id: string }[]).some(q => q.id === idB), 60000), '1. A sees B')
  // set up: B 3 m from A, facing A; B hurt; A full
  const me = await mp(a, 'me') as { x: number; z: number }
  await tp(b, me.x + 3, me.z, Math.atan2(3, 0)); await sleep(800)
  await b.evaluate(() => (window as any).__fight.hurt(30))
  ok(await poll(async () => { const v = await hp(b); return !!v && v.hp < v.hpMax }, 10000), `setup: B below full (${JSON.stringify(await hp(b))})`)
  const ha0 = await hp(a)
  ok(!!ha0 && ha0.hp === ha0.hpMax, `setup: A at full (${JSON.stringify(ha0)})`)
  // the EliteDesk's swiftshader Wilds draws a frame every 1-3 s with two pages up (12-05 run 1: an orb laid in one frame had 1.7 s
  // left by the next). The touch legs (2-5) hold orbs 40 s (__mendOrbs.secs, automation only); leg 6 measures the real 5 s.
  const secs = async (n: number) => { for (const p of [a, b]) await p.evaluate((n: number) => (window as any).__mendOrbs.secs(n), n) }
  await secs(40)
  // 2
  const s0a = await stats(a), s0b = await stats(b)
  await key(a, 'KeyQ'); let castAt = Date.now()
  ok(await poll(async () => (await orbs(a)).length === 3, 20000, 100), `2. A holds 3 orbs after Q (${(await orbs(a)).length})`)
  const la = await orbs(a)
  ok(la.every(o => o.owner === idA), '2. A owns them')
  ok(la.reduce((s, o) => s + o.amount, 0) === MEND_HEAL, `2. their shares sum to Mend's heal (${la.map(o => o.amount).join('+')} = ${MEND_HEAL})`)
  const t2 = Date.now()
  const gotB = await poll(async () => { const lb = await orbs(b); return la.every(o => lb.some(q => q.key === o.key)) }, 2000, 100)
  ok(gotB, `2. B holds the same 3 orbs (read after ${((Date.now() - t2) / 1000).toFixed(2)} s: one page.evaluate on a frame-starved page takes seconds, so this is not the wire's latency)`)
  const [o0, o1] = la
  // 3 + 4 at once: A (full) onto orb 0, B (hurt) onto orb 1
  const hb0 = (await hp(b))!
  await Promise.all([tp(a, o0.x, o0.z), tp(b, o1.x, o1.z)])
  await poll(async () => ((await stats(b))?.taken ?? 0) > s0b!.taken && !(await orbs(a)).some(o => o.key === o1.key), 20000, 200)
  await poll(async () => ((await hp(b))?.hp ?? 0) >= Math.min(hb0.hpMax, hb0.hp + o1.amount), 20000, 200)   // the Wilds heal lands on B's next combat frame
  const la3 = await orbs(a), lb3 = await orbs(b), ha3 = (await hp(a))!
  ok(la3.some(o => o.key === o0.key) && lb3.some(o => o.key === o0.key), '3. A at full health walked onto orb 0: it stays (A and B)')
  ok(ha3.hp === ha3.hpMax && ha3.hp === ha0!.hp, `3. A's health unchanged (${ha3.hp}/${ha3.hpMax})`)
  const hb4 = (await hp(b))!, healed = (await stats(b))!.healed - s0b!.healed
  ok(healed === o1.amount && hb4.hp >= Math.min(hb0.hpMax, hb0.hp + o1.amount), `4. B healed by orb 1's share (${hb0.hp.toFixed(1)} -> ${hb4.hp.toFixed(1)}, healed ${healed}, share ${o1.amount}; Wilds regen may add)`)
  ok(!la3.some(o => o.key === o1.key) && !lb3.some(o => o.key === o1.key), '4. orb 1 is gone on A and B')
  const s4a = (await stats(a))!, s4b = (await stats(b))!
  ok(s4b.taken - s0b!.taken === 1 && s4a.granted - s0a!.granted === 1, `4. B took 1, A (the owner) granted 1 (B taken ${s4b.taken}, A granted ${s4a.granted})`)
  // 5 race: A hurt, both onto orb 0 at the same moment
  // (a FRESH cast: leg 2's orbs may have run out their 40 s on this box)
  await a.evaluate(() => (window as any).__fight.hurt(30))
  await poll(async () => { const v = await hp(a); return !!v && v.hp < v.hpMax }, 20000, 200)
  await sleep(Math.max(0, 7000 - (Date.now() - castAt)))
  const before5 = new Set((await orbs(a)).map(o => o.key))
  await key(a, 'KeyQ'); castAt = Date.now()
  await poll(async () => { const lb = await orbs(b); return (await orbs(a)).filter(o => !before5.has(o.key)).every(o => lb.some(q => q.key === o.key)) && (await orbs(a)).some(o => !before5.has(o.key)) }, 30000, 200)
  const r0 = (await orbs(a)).filter(o => !before5.has(o.key))[0]
  ok(!!r0, `5. a fresh orb to race for (${r0?.key})`)
  const o0r = r0 ?? o0
  const s5pre = [(await stats(a))!, (await stats(b))!]   // run 3: A, hurt while still standing on leg 2's orb 0, took THAT one here; count the race only
  await Promise.all([tp(a, o0r.x, o0r.z + 0.1), tp(b, o0r.x, o0r.z - 0.1)])
  const gone0 = async () => !(await orbs(a)).some(o => o.key === o0r.key) && !(await orbs(b)).some(o => o.key === o0r.key && !o.pending)
  await poll(gone0, 20000, 200); await sleep(4000)   // any late second take would land in this window
  const s5a = (await stats(a))!, s5b = (await stats(b))!, takers = (s5a.taken - s5pre[0].taken) + (s5b.taken - s5pre[1].taken)
  ok(takers === 1, `5. exactly one keeper took the raced orb (A +${s5a.taken - s5pre[0].taken}, B +${s5b.taken - s5pre[1].taken})`)
  ok(await gone0(), '5. the raced orb is gone on both')
  // 6 the real lifetime (5 s): a fresh cast nobody touches; B (the mate) and A sample them on their own page clocks
  await secs(5)
  await tp(b, (await mp(a, 'me')).x + 6, (await mp(a, 'me')).z); await sleep(1500)
  for (const p of [a, b]) await p.evaluate(() => { const w = window as any; w.__orbLog = {}; clearInterval(w.__orbIv); w.__orbIv = setInterval(() => { const t = performance.now() / 1000; for (const o of w.__mendOrbs.list()) { const e = w.__orbLog[o.key] ??= { first: t, last: t, left0: o.left }; e.last = t; (w.__orbLife ??= {})[o.key] = o.life } }, 100) })
  ok(await poll(async () => (await orbs(a)).length === 0 && (await orbs(b)).length === 0, 60000, 300), '6. legs 2-5 orbs ran out first (a clean slate)')
  await sleep(Math.max(0, 7000 - (Date.now() - castAt)))
  console.log(`   A mana before the leg 6 cast: ${await a.evaluate(() => (window as any).__casts?.mana?.())}`)
  await key(a, 'KeyQ'); castAt = Date.now()
  const six = await poll(async () => (await orbs(a)).length === 3, 20000, 100) ? await orbs(a) : []
  ok(six.length === 3 && six.every(o => o.left <= 5), `6. a fresh cast stands 5 s at most (left ${six.map(o => o.left).join(', ')})`)
  ok(await poll(async () => (await orbs(a)).length === 0 && (await orbs(b)).length === 0, 30000, 200), '6. all gone on A and B')
  const logA = await a.evaluate(() => (window as any).__orbLog), logB = await b.evaluate(() => (window as any).__orbLog)
  // B (the mate) lays each on ITS clock with the seconds left on the wire: life = that span; it must have stood until it ran out
  const lifeB = await b.evaluate(() => (window as any).__orbLife ?? {})
  const okB = six.map(o => { const e = logB[o.key], life = lifeB[o.key]; return !!e && life >= 4.5 && life <= 5 && e.last - e.first + 0.15 >= e.left0 - 0.4 })
  ok(okB.every(Boolean), `6. on B (the mate) each was laid for ~5 s and stood until B's clock ran it out (life ${six.map(o => lifeB[o.key]).join(', ')}; stood/left-at-first-sample ${six.map(o => logB[o.key] ? `${(logB[o.key].last - logB[o.key].first).toFixed(2)}/${logB[o.key].left0}` : '?').join(', ')})`)
  const stA = six.map(o => logA[o.key] ? logA[o.key].last - logA[o.key].first + 0.15 >= logA[o.key].left0 - 0.4 && logA[o.key].last - logA[o.key].first <= 5.3 : false)
  ok(stA.every(Boolean), `6. on A each stood until its own clock ran out, never past 5 s (${six.map(o => logA[o.key] ? `${(logA[o.key].last - logA[o.key].first).toFixed(2)}/${logA[o.key].left0}` : '?').join(', ')})`)
  // 7 shots: B 4 m off facing A sees A's third cast; A looks at its own ring
  await secs(40)
  const pa = await mp(a, 'me') as { x: number; z: number }
  await tp(b, pa.x + 4, pa.z, Math.atan2(4, 0)); await sleep(1500)
  await sleep(Math.max(0, 7000 - (Date.now() - castAt)))
  await key(a, 'KeyQ')
  await poll(async () => (await orbs(b)).length >= 3, 20000, 100); await sleep(4000)
  await a.screenshot({ path: `${out}/a-own-orbs.png` }); await b.screenshot({ path: `${out}/b-mates-orbs.png` })
  console.log(`7. shots in ${out} (A holds ${(await orbs(a)).length}, B ${(await orbs(b)).length} orbs at the shot)`)
  ok(errs.length === 0, `8. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
