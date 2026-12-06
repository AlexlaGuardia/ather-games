// ── THRESHOLD = AN INSTANT BUBBLE (BETA M451) + HUSH = ITS CLOUD'S TIME (BETA M450), Alex 12-05 ─────────────────────────────────────
// Two keepers in one chord in the Wilds (m434-mend-orbs-check's setup), 1280x800 desktop, non-owner. PROD ONLY (the game socket is
// behind the tunnel). A wears a bracelet worded Threshold (Q); B wears one worded Hush (Q). Run on the EliteDesk:
//   tools/edesk-check.sh scripts/m451-threshold-bubble-check.mts
// PASS =
//   1. both live in the Wilds, each sees the other
//   2. A aims at B (B 4 m ahead) and presses Q: B wears A's bubble (B's __bubble.worn), A's list shows it on B, A wears none
//   3. B takes a 12 blow (__fight.blow: the real hurtKeeper path): health unchanged, the bubble absorbed it (20 -> 8)
//   4. B takes a 15 blow: the bubble breaks (none worn), the rest reaches health; A hears the break (gone on A within 5 s)
//   5. A turns away (nobody under the aim), presses Q: A wears her own bubble; B sees it on A
//   6. one at a time: A turns back onto B and recasts: the bubble moves to B, A wears none
//   7. Hush: B presses Q: its hiding cloud stands the bench cloud's time (move-fx.json keeper:hush shape.duration), not cast.ts 6 s;
//      still standing past 6 s
//   8. shots: A looking at B in the bubble, B in its Hush (docs/looks/m451-2026-12-05/)
//   9. 0 page errors
// Hooks: __bubble (list / worn / aim / stats: READ), __fight.blow + .hides (automation-only), __mp (READ), __ather.tp.
//   npx tsx scripts/m451-threshold-bubble-check.mts [--url https://ather.games] [--out docs/looks/m451-2026-12-05]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, readFileSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m451-2026-12-05')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'tb' + Math.random().toString(36).slice(2, 8)
const SAVED = JSON.parse(readFileSync(new URL('../src/app/shimmer/open/shared/move-fx.json', import.meta.url), 'utf8'))
const HUSH_SECS: number = SAVED['keeper:hush']?.shape?.duration ?? 6
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const poll = async (fn: () => Promise<boolean>, ms = 90000, every = 150) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(every) } return false }
const mp = (p: Page, f: string) => p.evaluate((k: string) => (window as any).__mp?.[k]?.(), f)
type W = { caster: string; hp: number; max: number; left: number } | null
type L = { caster: string; wearer: string; hp: number; max: number; left: number }[]
const worn = (p: Page) => p.evaluate(() => (window as any).__bubble?.worn?.() ?? null) as Promise<W>
const list = (p: Page) => p.evaluate(() => (window as any).__bubble?.list?.() ?? []) as Promise<L>
const aim = (p: Page) => p.evaluate(() => (window as any).__bubble?.aim?.(6) ?? null) as Promise<string | null>
const blow = (p: Page, n: number) => p.evaluate((n: number) => (window as any).__fight.blow(n), n) as Promise<{ hp0: number; hp: number; bubble: number | null } | null>
const tp = (p: Page, x: number, z: number, yaw: number) => p.evaluate((x: number, z: number, y: number) => (window as any).__ather.tp(x, z, y), x, z, yaw)
async function open(tag: string, word: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string, w: string) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c)
    localStorage.setItem('open.loadout.v1', JSON.stringify({ v: 1, guns: ['repeater'], primary: null, secondary: 'repeater', kael: false,
      vessels: [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: w }], tactical: 'starter-bracelet', signature: null }))
  }, CODE, word)
  return p
}
async function toWilds(p: Page, tag: string) {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => (await mp(p, 'status')) === 'live' && (await mp(p, 'zone')) === 'open:wilds', 240000, 300), `${tag}: live in the Wilds`)
  await sleep(2000); await p.mouse.click(640, 400); await sleep(600)
  ok(await poll(async () => !!(await p.evaluate(() => !!(window as any).__bubble && !!(window as any).__fight?.blow && !!(window as any).__ather?.tp)), 60000), `${tag}: the bubble view + hooks are mounted`)
}
const key = async (p: Page, code: string) => { await p.keyboard.down(code as any); await sleep(80); await p.keyboard.up(code as any) }
const COOL = 8500   // cast.ts threshold cooldownMs 8000
try {
  // 1
  const a = await open('A', 'Threshold'); await toWilds(a, 'A')
  const b = await open('B', 'Hush'); await toWilds(b, 'B')
  const idA = await a.evaluate(() => localStorage.getItem('ather:mp:id')), idB = await b.evaluate(() => localStorage.getItem('ather:mp:id'))
  ok(await poll(async () => (((await mp(b, 'peers')) ?? []) as { id: string }[]).some(q => q.id === idA), 60000), '1. B sees A')
  ok(await poll(async () => (((await mp(a, 'peers')) ?? []) as { id: string }[]).some(q => q.id === idB), 60000), '1. A sees B')
  // A faces +x (yaw -pi/2 looks down +x), B 4 m ahead facing A
  const me = await mp(a, 'me') as { x: number; z: number }
  const faceB = async () => { await tp(a, me.x, me.z, -Math.PI / 2); await tp(b, me.x + 4, me.z, Math.PI / 2) }
  // the EliteDesk draws a frame every 1-3 s with two pages up: legs 2-6 hold bubbles 30 s (__bubble.secs, automation only; run 2 lost a 5 s one between reads)
  for (const p of [a, b]) await p.evaluate(() => (window as any).__bubble.secs(30))
  await faceB()
  ok(await poll(async () => (await aim(a)) === idB, 30000, 300), `2. A's crosshair is on B (aim pick ${await aim(a)})`)
  // 2
  await key(a, 'KeyQ'); let castAt = Date.now()
  ok(await poll(async () => (await worn(b))?.caster === idA, 20000, 150), `2. B wears A's bubble (${JSON.stringify(await worn(b))})`)
  const la = await list(a)
  ok(la.length === 1 && la[0].wearer === idB && la[0].caster === idA && (await worn(a)) === null, `2. A's list: one bubble, on B; A wears none (${JSON.stringify(la)})`)
  const w0 = (await worn(b))!
  await b.bringToFront(); await sleep(1500)   // the wearer tells the room on ITS next frame; a background tab's frames nearly stop (run 3: A never heard)
  // 3 a blow inside the bubble
  const r3 = await blow(b, 12)
  ok(!!r3 && r3.hp === r3.hp0 && r3.bubble !== null && r3.bubble > 0 && r3.bubble < w0.hp, `3. a 12 blow (the frame's defence applies first, combat.ts blowCost): health ${r3?.hp0} -> ${r3?.hp}, bubble ${w0.hp} -> ${r3?.bubble}`)
  // 4 the next blow breaks it
  const r4 = await blow(b, 15)
  ok(!!r4 && (r4.bubble === 0 || r4.bubble === null) && r4.hp < r4.hp0, `4. a 15 blow: the bubble breaks (${r4?.bubble}), the rest reaches health (${r4?.hp0} -> ${r4?.hp})`)
  ok(await poll(async () => (await worn(b)) === null, 5000, 150), '4. B wears none')
  ok(await poll(async () => (await list(a)).length === 0, 8000, 200), `4. A heard the break: gone on A (${JSON.stringify(await list(a))})`)
  // 5 nobody under the aim: herself
  await a.bringToFront(); await sleep(1000)
  await tp(a, me.x, me.z, Math.PI / 2)   // facing -x, away from B
  ok(await poll(async () => (await aim(a)) === idA, 15000, 300), `5. nobody under A's crosshair (aim pick ${await aim(a)})`)
  await sleep(Math.max(0, COOL - (Date.now() - castAt)))
  await key(a, 'KeyQ'); castAt = Date.now()
  ok(await poll(async () => (await worn(a))?.caster === idA, 20000, 150), `5. A wears her own bubble (${JSON.stringify(await worn(a))})`)
  ok(await poll(async () => (await list(b)).some(q => q.caster === idA && q.wearer === idA), 8000, 200), '5. B sees it on A')
  await sleep(1500); await a.screenshot({ path: `${out}/a-self-bubble.png` })
  // 6 a recast moves it
  await faceB()
  await poll(async () => (await aim(a)) === idB, 15000, 300)
  await sleep(Math.max(0, COOL - (Date.now() - castAt)))
  await key(a, 'KeyQ'); castAt = Date.now()
  ok(await poll(async () => (await worn(b))?.caster === idA && (await worn(a)) === null, 20000, 150), '6. the recast moved it: B wears it, A none')
  ok((await list(a)).length === 1, `6. one bubble of A's out (${(await list(a)).length})`)
  await sleep(1500); await a.screenshot({ path: `${out}/b-bubble-on-mate.png` })
  // 7 Hush lasts its bench cloud (B in front: a background tab's frames, so its fight clock, nearly stop: run 1 read 3.6 s of clock in 90 s)
  await b.bringToFront(); await sleep(1500)
  await key(b, 'KeyQ')
  ok(await poll(async () => ((await b.evaluate(() => (window as any).__fight.hides())) as { moveId: string }[]).some(h => h.moveId === 'hush'), 15000, 150), '7. B laid a Hush cloud')
  const h0 = ((await b.evaluate(() => (window as any).__fight.hides())) as { moveId: string; left: number }[]).find(h => h.moveId === 'hush')!
  ok(Math.abs(h0.left - HUSH_SECS) <= 0.6, `7. it stands the bench cloud's ${HUSH_SECS} s (left at first read ${h0.left}), not cast.ts 6 s`)
  // the cloud's clock is the fight's (c.clock, frame-stepped): wait until 6.5 s of IT have passed, then it must still stand
  let h1: { left: number } | undefined, gone = false
  await poll(async () => { h1 = ((await b.evaluate(() => (window as any).__fight.hides())) as { moveId: string; left: number }[]).find(h => h.moveId === 'hush'); if (!h1) { gone = true; return true } return h0.left - h1.left >= 6.5 }, 360000, 500)   // the fight clock is frame-stepped: run 3 saw 2.4 s of it in 90 s on this box
  ok(!gone && !!h1 && h0.left - h1.left >= 6.5 && h1.left > 0, `7. still standing ${h1 ? (h0.left - h1.left).toFixed(1) : '?'} s on (past the old 6 s): left ${h1?.left}`)
  await b.screenshot({ path: `${out}/c-hush-cloud.png` })
  ok(errs.length === 0, `9. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
