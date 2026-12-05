// ── MEND ORBS (BETA M434, Alex 12-05) ────────────────────────────────────────────────────────────────────────────────────
// Two keepers in one chord in the Wilds (m347-ping-check's setup), 1280x800 desktop, non-owner. PROD ONLY (the game socket is
// behind the tunnel). Both wear a bracelet worded Mend (Q). Run on the EliteDesk (the Wilds never render in the box browser):
//   tools/edesk-check.sh scripts/m434-mend-orbs-check.mts
// PASS =
//   1. both live in the Wilds, each sees the other
//   2. A (full health) presses Q: A holds 3 orbs it owns (their shares sum to Mend's heal), standing ~5 s; B holds the SAME 3 within 2 s
//   3. A at FULL health walks onto orb 0 (tp): it stays (A's and B's lists), A's health unchanged
//   4. B (hurt) walks onto orb 1: B heals by that orb's share (capped at full), orb 1 is gone on A and B; A granted it
//   5. take-once: A hurt too, A and B onto orb 0 at the same moment: exactly ONE of them takes it, it is gone on both
//   6. lifetime: orb 2 (untouched) stood ~5 s on A (4.5..6 s by A's own page clock) and went on B too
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
type O = { key: string; owner: string; x: number; y: number; z: number; amount: number; left: number; pending: boolean }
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
  await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => (await mp(p, 'status')) === 'live' && (await mp(p, 'zone')) === 'open:wilds', 240000, 300), `${tag}: live in the Wilds`)
  await sleep(2000); await p.mouse.click(640, 400); await sleep(600)
  ok(await poll(async () => !!(await p.evaluate(() => !!(window as any).__mendOrbs && !!(window as any).__fight?.hurt && !!(window as any).__ather?.tp))), 60000), `${tag}: the orbs view + hooks are mounted`)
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
  // page-side samplers: when each orb was first / last seen, on each page's own clock
  for (const p of [a, b]) await p.evaluate(() => { const w = window as any; w.__orbLog = {}; setInterval(() => { const t = performance.now() / 1000; for (const o of w.__mendOrbs.list()) { const e = w.__orbLog[o.key] ??= { first: t, last: t, pending: false }; e.last = t; e.pending ||= o.pending } }, 100) })
  // 2
  const s0a = await stats(a), s0b = await stats(b)
  await key(a, 'KeyQ')
  ok(await poll(async () => (await orbs(a)).length === 3, 5000, 100), `2. A holds 3 orbs after Q (${(await orbs(a)).length})`)
  const la = await orbs(a)
  ok(la.every(o => o.owner === idA), '2. A owns them')
  ok(la.reduce((s, o) => s + o.amount, 0) === MEND_HEAL, `2. their shares sum to Mend's heal (${la.map(o => o.amount).join('+')} = ${MEND_HEAL})`)
  ok(la.every(o => o.left > 3.5 && o.left <= 5), `2. each standing ~5 s (left ${la.map(o => o.left).join(', ')})`)
  const t2 = Date.now()
  const gotB = await poll(async () => { const lb = await orbs(b); return la.every(o => lb.some(q => q.key === o.key)) }, 2000, 100)
  ok(gotB, `2. B holds the same 3 orbs within 2 s (${((Date.now() - t2) / 1000).toFixed(2)} s)`)
  const [o0, o1, o2] = la
  // 3 + 4 at once: A (full) onto orb 0, B (hurt) onto orb 1
  const hb0 = (await hp(b))!
  await Promise.all([tp(a, o0.x, o0.z), tp(b, o1.x, o1.z)])
  await poll(async () => ((await stats(b))?.taken ?? 0) > s0b!.taken && !(await orbs(a)).some(o => o.key === o1.key), 4000, 100)
  await sleep(300)
  const la3 = await orbs(a), lb3 = await orbs(b), ha3 = (await hp(a))!
  ok(la3.some(o => o.key === o0.key) && lb3.some(o => o.key === o0.key), '3. A at full health walked onto orb 0: it stays (A and B)')
  ok(ha3.hp === ha3.hpMax && ha3.hp === ha0!.hp, `3. A's health unchanged (${ha3.hp}/${ha3.hpMax})`)
  const hb4 = (await hp(b))!, healed = (await stats(b))!.healed - s0b!.healed
  ok(healed === o1.amount && hb4.hp >= Math.min(hb0.hpMax, hb0.hp + o1.amount), `4. B healed by orb 1's share (${hb0.hp} -> ${hb4.hp}, healed ${healed}, share ${o1.amount}; Wilds regen may add)`)
  ok(!la3.some(o => o.key === o1.key) && !lb3.some(o => o.key === o1.key), '4. orb 1 is gone on A and B')
  const s4a = (await stats(a))!, s4b = (await stats(b))!
  ok(s4b.taken - s0b!.taken === 1 && s4a.granted - s0a!.granted === 1, `4. B took 1, A (the owner) granted 1 (B taken ${s4b.taken}, A granted ${s4a.granted})`)
  // 5 race: A hurt, both onto orb 0 at the same moment
  await a.evaluate(() => (window as any).__fight.hurt(30))
  await poll(async () => { const v = await hp(a); return !!v && v.hp < v.hpMax }, 3000, 100)
  await Promise.all([tp(a, o0.x, o0.z + 0.1), tp(b, o0.x, o0.z - 0.1)])
  await sleep(1500)
  const s5a = (await stats(a))!, s5b = (await stats(b))!, takers = (s5a.taken - s4a.taken) + (s5b.taken - s4b.taken)
  ok(takers === 1, `5. exactly one keeper took orb 0 (A +${s5a.taken - s4a.taken}, B +${s5b.taken - s4b.taken})`)
  ok(!(await orbs(a)).some(o => o.key === o0.key) && !(await orbs(b)).some(o => o.key === o0.key && !o.pending), '5. orb 0 is gone on both')
  // 6 lifetime of the untouched orb 2
  await sleep(Math.max(0, 6500 - (Date.now() - t2)))
  const logA = await a.evaluate(() => (window as any).__orbLog), logB = await b.evaluate(() => (window as any).__orbLog)
  const ea = logA[o2.key], eb = logB[o2.key], stood = ea ? ea.last - ea.first : 0
  ok(!!ea && stood >= 4.5 && stood <= 6, `6. orb 2 stood ${stood.toFixed(2)} s on A (4.5..6)`)
  ok(!!eb && !(await orbs(b)).some(o => o.key === o2.key), `6. and B saw it ${eb ? (eb.last - eb.first).toFixed(2) : '?'} s, then it went`)
  ok((await orbs(a)).length === 0 && (await orbs(b)).length === 0, '6. no orbs left on either page')
  // 7 shots: B (still hurt? doesn't matter, B stays 3 m off) sees A's second cast; A looks at its own ring
  const pa = await mp(a, 'me') as { x: number; z: number }
  await tp(b, pa.x + 4, pa.z, Math.atan2(4, 0)); await sleep(800)
  await a.evaluate(() => (window as any).__ather.tp((window as any).__mp.me().x, (window as any).__mp.me().z))
  await sleep(1200)
  await key(a, 'KeyQ')
  await poll(async () => (await orbs(b)).length >= 2, 3000, 100)
  await Promise.all([a.screenshot({ path: `${out}/a-own-orbs.png` }), b.screenshot({ path: `${out}/b-mates-orbs.png` })])
  console.log(`7. shots in ${out} (B holds ${(await orbs(b)).length} orbs at the shot)`)
  ok(errs.length === 0, `8. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
