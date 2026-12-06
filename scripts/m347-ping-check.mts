// ── PARTY PINGS (BETA M347 s1, assets lane 12-01) ─────────────────────────────────────────────────────────────────────────
// Two keepers in one party in the Wilds (held-gun-check's setup), 1280x800. PROD ONLY (the game socket is behind the tunnel). PASS =
//   1. both live in the Wilds, each sees the other; B holds no ping
//   2. A presses the ping key (real Z): within 2 s B holds A's ping, DRAWS it in the world (beam + ring) with a plate
//      'name · N m'; the compass carries it
//   3. B opens the fold map (real M): A's ping is a pin on it
//   4. A presses Z again under 2 s: refused (A's own ping keeps its age)
//   5. the fade: ~8 s after the ping B holds nothing, draws nothing, the map pin is gone. Judged by lib/ping-fade.mts (12-01): no clear
//      (the store rev never moved) and gone only once its page-time age reached 7.4 s, so a stalled page (edesk load 55) is not a drop
//   6. A opens the map and CLICKS a map point: within 2 s B holds a new ping near that point and pins it on B's open map
//   8. (s2) the COMPASS range (CHORD_COMPASS_RANGE_M = 75): A clicks its map ~40 m from B -> B's compass shows a ping pip;
//      A clicks ~120 m from B -> B holds the ping, NO compass pip, and B's fold map pins it (the map shows all)
//   9. (s3) chord MATES on the compass, same range: A stands ~40 m from B -> B's compass has a pip titled A's name;
//      A at ~120 m -> no such pip, and B's fold map shows A (data-mate-pin; the map shows every mate)
//   7. 0 page errors
// Hooks READ only: __mp (status, zone, peers), __pings (live, shown, mates, rev); real key presses + a real click; leg 9 moves A with __ather.tp.
//   npx tsx scripts/m347-ping-check.mts [--url https://ather.games] [--out docs/looks/m347-2026-12-01]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { judgeFade, type FadeSample } from './lib/ping-fade.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m347-2026-12-01')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
// lark 12-01a SIGNED (athernyx CANON/game/shimmer-lines-batch-2026-12-01a.md, Alex 12-01): literal here so prod is read against canon, not the build
const SIGNED = { P1: 'Click the map to ping your chord · ', P2: 'ping a spot for your chord',
  quality: (tier: string | null) => `Auto picks for your machine${tier ? ` (now ${tier})` : ''}. High draws more trees and a longer view.` }
const CODE = 'pg' + Math.random().toString(36).slice(2, 8)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const poll = async (fn: () => Promise<boolean>, ms = 90000, every = 200) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(every) } return false }
const mp = (p: Page, f: string) => p.evaluate((k: string) => (window as any).__mp?.[k]?.(), f)
type P = { from: string; name: string; x: number; z: number; age: number; mine: boolean }
const live = async (p: Page): Promise<P[]> => (await p.evaluate(() => (window as any).__pings?.live?.() ?? [])) as P[]
const shown = async (p: Page): Promise<string[]> => (await p.evaluate(() => (window as any).__pings?.shown?.() ?? [])) as string[]
async function open(tag: string): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c) }, CODE)
  return p
}
async function toWilds(p: Page, tag: string) {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  ok(await poll(async () => (await mp(p, 'status')) === 'live' && (await mp(p, 'zone')) === 'open:wilds', 240000, 300), `${tag}: live in the Wilds`)
  await sleep(2000); await p.mouse.click(640, 400); await sleep(600)
}
const key = async (p: Page, code: string) => { await p.keyboard.down(code as any); await sleep(80); await p.keyboard.up(code as any) }
try {
  // 1
  const a = await open('A'); await toWilds(a, 'A')
  const b = await open('B'); await toWilds(b, 'B')
  const idA = await a.evaluate(() => localStorage.getItem('ather:mp:id')), idB = await b.evaluate(() => localStorage.getItem('ather:mp:id'))
  ok(await poll(async () => (((await mp(b, 'peers')) ?? []) as { id: string }[]).some(q => q.id === idA), 60000), '1. B sees A')
  ok(await poll(async () => (((await mp(a, 'peers')) ?? []) as { id: string }[]).some(q => q.id === idB), 60000), '1. A sees B')
  ok((await live(b)).length === 0, '1. B holds no ping yet')
  // a read-only sampler on B (every 200 ms, in the page's own time): the fade is judged off it, not off this script's slow polls
  // 12-01 (assets-m347regress): + page time t and the store's rev (a stalled page is not a dropped ping: lib/ping-fade.mts), and a
  // rAF counter: the compass is drawn on rAF, so legs 8/9 read it only after B has drawn frames (a loaded edesk drew 4 in 60 s)
  await b.evaluate(() => { const w = window as any; w.__pingLog = []; w.__raf = 0; const r = () => { w.__raf++; requestAnimationFrame(r) }; requestAnimationFrame(r); const t0 = performance.now(); setInterval(() => { const l = w.__pings?.live?.() ?? []; w.__pingLog.push({ t: (performance.now() - t0) / 1000, n: l.length, age: l[0]?.age ?? -1, rev: w.__pings?.rev?.() ?? -1, shown: w.__pings?.shown?.().length ?? 0, plate: !!document.querySelector('[data-ping-plate]') }) }, 200) })
  // 2 · A pings with the key
  const t0 = Date.now(); await key(a, 'KeyZ')
  const mine = (await live(a)).find(q => q.mine)
  ok(!!mine, `2. A holds its own ping (${mine ? `${mine.x}, ${mine.z}` : 'none'})`)
  await sleep(300); await key(a, 'KeyZ')   // 4 · the rate limit: a second Z under 2 s is refused (A's ping keeps its age)
  const again = (await live(a)).find(q => q.mine)
  ok(!!again && again.age >= 0.3, `4. a second Z under 2 s is refused (A's ping age ${again?.age.toFixed(2)} s, not renewed)`)
  const got = await poll(async () => (await live(b)).some(q => q.from === idA) && (await shown(b)).includes(idA!), 2000, 100)
  const dt = (Date.now() - t0) / 1000
  const pb = (await live(b)).find(q => q.from === idA)
  ok(got, `2. B holds A's ping and draws it in the world within 2 s (${dt.toFixed(2)} s)`)
  ok(!!pb && !!mine && Math.hypot(pb.x - mine.x, pb.z - mine.z) < 0.2, `2. at A's point (${pb?.x}, ${pb?.z})`)
  const plate = await b.evaluate((id: string) => document.querySelector(`[data-ping-plate="${id}"]`)?.textContent ?? '', idA!)
  ok(/ · \d+ m$/.test(plate), `2. B's plate reads name · distance ("${plate}")`)
  await b.screenshot({ path: `${out}/b-world.png` }); await a.screenshot({ path: `${out}/a-world.png` })
  // 5 · the fade, off B's sampler: the last sample that held the ping, then the first that did not
  type S = FadeSample & { shown: number; plate: boolean }
  let log: S[] = []
  await poll(async () => { log = await b.evaluate(() => (window as any).__pingLog) as S[]; const k = log.findIndex(x => x.n > 0); return k >= 0 && log.slice(k).some(x => x.n === 0) }, 30000, 500)
  await sleep(1500); log = await b.evaluate(() => (window as any).__pingLog) as S[]   // the scene drops a gone ping on its next 0.5 s tick
  const k0 = log.findIndex(x => x.n > 0), k1 = k0 < 0 ? -1 : log.findIndex((x, k) => k > k0 && x.n === 0)
  const fade = judgeFade(log)   // no clear (store rev still) + gone only once its page-time age reached 7.4 s (a stall is not a drop)
  ok(fade.ok && !!log[k1 + 4] && log[k1 + 4].shown === 0 && !log[k1 + 4].plate, `5. faded: B ${fade.why}, then no ping (and 0.8 s on: no beam, no plate)`)
  // 3 · B's fold map, open first (its picture is slow to compose on swiftshader), then A pings again
  await key(b, 'KeyM')
  ok(await poll(async () => !!(await b.$('[data-ping-map]')), 20000), "3. B's fold map is open")
  await sleep(1500)
  const t2 = Date.now(); await key(a, 'KeyZ')
  const mineK = (await live(a)).find(q => q.mine)
  ok(await poll(async () => !!(await b.$(`[data-ping-pin="${idA}"]`)), 2000, 100), `3. B's fold map pins A's ping within 2 s (${((Date.now() - t2) / 1000).toFixed(2)} s)`)
  await b.screenshot({ path: `${out}/b-map.png` })
  ok(await poll(async () => (await live(b)).length === 0 && !(await b.$('[data-ping-pin]')), 30000, 250), "5. and the map pin fades with it")
  void mineK
  // 6 · A clicks its own fold map
  await key(a, 'KeyM')
  ok(await poll(async () => !!(await a.$('[data-ping-map]')), 5000), "6. A's fold map offers the ping click (in a party)")
  const hintTxt = await a.$eval('[data-ping-hint]', e => e.textContent).catch(() => null)
  ok(hintTxt === SIGNED.P1, `6. and says so, signed word for word ("${hintTxt}")`)
  const box = (await (await a.$('[data-ping-map]'))!.boundingBox())!
  const t1 = Date.now(); await a.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.4)
  const mine2 = (await live(a)).find(q => q.mine)
  ok(!!mine2, `6. A's click made a ping (${mine2 ? `${mine2.x}, ${mine2.z}` : 'none'})`)
  const got2 = await poll(async () => (await live(b)).some(q => q.from === idA && !!mine2 && Math.hypot(q.x - mine2.x, q.z - mine2.z) < 0.2) && !!(await b.$(`[data-ping-pin="${idA}"]`)), 2000, 100)
  const pb2 = (await live(b)).find(q => q.from === idA)
  ok(got2 && !!mine2 && !!pb2 && Math.hypot(pb2.x - mine2.x, pb2.z - mine2.z) < 0.2, `6. B holds it + pins it on its map within 2 s (${((Date.now() - t1) / 1000).toFixed(2)} s)`)
  await b.screenshot({ path: `${out}/b-map-click.png` }); await a.screenshot({ path: `${out}/a-map-click.png` })
  // 8 · s2: the compass shows chord points only within ~75 m; the map shows all
  const raf = () => b.evaluate(() => (window as any).__raf as number)
  /** wait until B has drawn `n` more frames (the compass writes its DOM on rAF); 60 s cap */
  const frames = async (n = 4) => { const f0 = await raf(); await poll(async () => (await raf()) - f0 >= n, 60000, 150) }
  const pips = (p: Page) => p.evaluate(() => [...document.querySelectorAll('[data-hud="compass"] [title]')].filter(e => (e as HTMLElement).style.display !== 'none' && /ping$/.test((e as HTMLElement).title)).map(e => (e as HTMLElement).title)) as Promise<string[]>
  if (await b.$('[data-ping-map]')) { await key(b, 'KeyM'); await poll(async () => !(await b.$('[data-ping-map]')), 5000) }
  const clickAt = async (wx: number, wz: number) => {
    const el = (await a.$('[data-ping-map]'))!, bb = (await el.boundingBox())!
    const m = await el.evaluate(e => ({ x0: +(e as HTMLElement).dataset.x0!, z0: +(e as HTMLElement).dataset.z0!, span: +(e as HTMLElement).dataset.span! }))
    const fx = (wx - m.x0) / m.span, fz = (wz - m.z0) / m.span
    if (!(fx > 0.02 && fx < 0.98 && fz > 0.02 && fz < 0.98)) return false
    await a.mouse.click(bb.x + bb.width * fx, bb.y + bb.height * fz); return true
  }
  const near = async (d: number) => {
    const me = await mp(b, 'me') as { x: number; z: number } | null
    if (!me) return { ok: false, dist: NaN }
    for (const [dx, dz] of [[d, 0], [-d, 0], [0, d], [0, -d]]) {
      if (await clickAt(me.x + dx, me.z + dz)) {
        const got = await poll(async () => (await live(b)).some(q => q.from === idA && Math.abs(Math.hypot(q.x - me.x, q.z - me.z) - d) < 6), 3000, 100)
        const q = (await live(b)).find(x => x.from === idA)
        return { ok: got, dist: q ? Math.hypot(q.x - me.x, q.z - me.z) : NaN }
      }
    }
    return { ok: false, dist: NaN }
  }
  await sleep(2200)   // A's rate limit
  if (!(await a.$('[data-ping-map]'))) { await key(a, 'KeyM'); await poll(async () => !!(await a.$('[data-ping-map]')), 5000) }
  // 12-01 (assets-m347regress): a ping lives 8 s and a loaded edesk stalled B's page 27 s, so B could outlive the ping before it
  // drew one frame. A compass / map read counts only while B still HOLDS A's ping; one that lapsed unseen = A pings again (3 tries).
  // A pip missing (or a pip shown / no map pin) while B holds the ping is a FAIL at once.
  const holdsA = async () => (await live(b)).some(q => q.from === idA)
  let n40 = { ok: false, dist: NaN }, pip40: boolean | null = null
  for (let k = 0; k < 3 && pip40 === null; k++) {
    if (k) await sleep(2200)
    n40 = await near(40); if (!n40.ok) break
    await frames()
    if (await poll(async () => (await pips(b)).length > 0, 2000, 100)) pip40 = true
    else if (await holdsA()) pip40 = false
  }
  ok(n40.ok, `8. A pinged ~40 m from B (B holds it at ${n40.dist.toFixed(1)} m)`)
  ok(pip40 === true, `8. B's compass shows a ping pip at ~40 m (${JSON.stringify(await pips(b))}${pip40 === null ? ', B never drew while it held the ping in 3 tries' : ''})`)
  await b.screenshot({ path: `${out}/b-compass-40.png` })
  let n120 = { ok: false, dist: NaN }, quiet120: boolean | null = null, map120: boolean | null = null
  for (let k = 0; k < 3 && (quiet120 === null || map120 === null); k++) {
    if (await b.$('[data-ping-map]')) { await key(b, 'KeyM'); await poll(async () => !(await b.$('[data-ping-map]')), 5000) }
    await sleep(2200)
    n120 = await near(120); if (!n120.ok) break
    if (quiet120 === null) {
      await frames()
      let quiet = true; for (let j = 0; j < 8; j++) { if ((await pips(b)).length) quiet = false; await sleep(150) }
      if (!quiet) quiet120 = false; else if (await holdsA()) quiet120 = true
    }
    await key(b, 'KeyM')   // the map at once (the ping lives 8 s; a swiftshader screenshot first ate that on the edesk 12-01)
    if (await poll(async () => !!(await b.$(`[data-ping-pin="${idA}"]`)), 5000, 100)) map120 = true
    else if (await holdsA()) map120 = false
  }
  ok(n120.ok, `8. A pinged ~120 m from B (B holds it at ${n120.dist.toFixed(1)} m)`)
  ok(quiet120 === true, `8. B's compass shows NO ping pip at ~120 m (${JSON.stringify(await pips(b))}${quiet120 === null ? ', B never drew while it held the ping in 3 tries' : ''})`)
  ok(map120 === true, `8. but B's fold map pins the 120 m ping (the map shows all)${map120 === null ? ': B never drew while it held the ping in 3 tries' : ''}`)
  await b.screenshot({ path: `${out}/b-map-120.png` })
  // 9 · s3: chord MATES ride the compass too (same 75 m); the map shows every mate
  if (await b.$('[data-ping-map]')) { await key(b, 'KeyM'); await poll(async () => !(await b.$('[data-ping-map]')), 5000) }
  if (await a.$('[data-ping-map]')) { await key(a, 'KeyM'); await poll(async () => !(await a.$('[data-ping-map]')), 5000) }
  const nameA = (((await mp(b, 'peers')) ?? []) as { id: string; name: string }[]).find(q => q.id === idA)?.name || 'a mate'
  const matePips = (p: Page) => p.evaluate((n: string) => [...document.querySelectorAll('[data-hud="compass"] [title]')].filter(e => (e as HTMLElement).style.display !== 'none' && (e as HTMLElement).title === n).length, nameA) as Promise<number>
  type M = { id: string; x: number; z: number }
  const mateAt = async (d: number) => {
    const me = await mp(b, 'me') as { x: number; z: number } | null
    if (!me) return { ok: false, dist: NaN }
    await a.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), me.x + d, me.z)
    const got = await poll(async () => { const m = ((await b.evaluate(() => (window as any).__pings?.mates?.() ?? [])) as M[]).find(q => q.id === idA); return !!m && Math.abs(Math.hypot(m.x - me.x, m.z - me.z) - d) < 6 }, 45000, 150)   // a tp loads A's new tiles: on swiftshader A's tab can stall past STALE_MS, so B drops then re-hears A
    const m = ((await b.evaluate(() => (window as any).__pings?.mates?.() ?? [])) as M[]).find(q => q.id === idA)
    return { ok: got, dist: m ? Math.hypot(m.x - me.x, m.z - me.z) : NaN }
  }
  const m40 = await mateAt(40)
  ok(m40.ok, `9. A stands ~40 m from B (B sees its mate at ${m40.dist.toFixed(1)} m)`)
  await frames()
  ok(await poll(async () => (await matePips(b)) > 0, 2000, 100), `9. B's compass shows a mate pip for A ("${nameA}") at ~40 m`)
  await b.screenshot({ path: `${out}/b-mate-40.png` })
  const m120 = await mateAt(120)
  ok(m120.ok, `9. A stands ~120 m from B (B sees its mate at ${m120.dist.toFixed(1)} m)`)
  await sleep(1500); await frames()   // the compass writes its DOM on its next rAF; a swiftshader frame can be ~0.5 s (a loaded edesk: 15 s), and A eased in from 40 m through 75 m
  let quietM = true; for (let k = 0; k < 8; k++) { if (await matePips(b)) quietM = false; await sleep(150) }
  const diag = quietM ? '' : ` · B me ${JSON.stringify(await mp(b, 'me'))} mates ${JSON.stringify(await b.evaluate(() => (window as any).__pings?.mates?.()))} pips ${JSON.stringify(await b.evaluate(() => [...document.querySelectorAll('[data-hud="compass"] [title]')].filter(e => (e as HTMLElement).style.display !== 'none').map(e => (e as HTMLElement).title)))}`
  ok(m120.ok && quietM, `9. B's compass shows NO mate pip for A at ~120 m${diag}`)
  await b.screenshot({ path: `${out}/b-mate-120.png` })
  await key(b, 'KeyM')
  ok(await poll(async () => !!(await b.$(`[data-mate-pin="${idA}"]`)), 5000, 100), "9. but B's fold map shows A at ~120 m (the map shows every mate)")
  await sleep(400); await b.screenshot({ path: `${out}/b-map-mate-120.png` })
  // 10 · lark 12-01a SIGNED (athernyx 9263724), exact: Options key list (P2) + Options > Video Quality sub-line (M310 MAIN)
  if (await b.$('[data-ping-map]')) { await key(b, 'KeyM'); await poll(async () => !(await b.$('[data-ping-map]')), 5000) }
  await key(b, 'KeyO'); await poll(() => b.evaluate(() => !!document.querySelector('[data-panel="options"]')), 8000)
  const keyLine = () => b.evaluate((t: string) => [...document.querySelectorAll('[data-panel="options"] span')].some(e => e.textContent === t), SIGNED.P2)
  await b.evaluate(() => { const x = [...document.querySelectorAll('[data-panel="options"] button')].find(e => /^\s*Controls\s*$/.test(e.textContent ?? '')) as HTMLElement | undefined; x?.click() })
  ok(await poll(keyLine, 5000), `10. B's Options key list reads "${SIGNED.P2}"`)
  await b.evaluate(() => { const x = [...document.querySelectorAll('[data-panel="options"] button')].find(e => /^\s*Video\s*$/.test(e.textContent ?? '')) as HTMLElement | undefined; x?.click() })
  await poll(() => b.evaluate(() => !!document.querySelector('[data-setting="quality"]')), 8000)
  const q = await b.evaluate(() => { const r = document.querySelector('[data-setting="quality"]') as HTMLElement | null; return r ? { text: [...r.querySelectorAll('span')].map(e => e.textContent ?? ''), tier: r.dataset.qualityTier ?? '' } : null })
  const auto = await b.evaluate(() => !!document.querySelector('[data-setting="quality"] [data-quality="auto"][aria-pressed="true"]'))
  const want = SIGNED.quality(auto && q ? (({ auto: 'Auto', low: 'Low', high: 'High' } as Record<string, string>)[q.tier] ?? '?') : null)
  ok(!!q && q.text.includes(want), `10. B's Quality sub-line is signed word for word ("${want}" | seen ${JSON.stringify(q?.text)}, auto pressed ${auto})`)
  await b.screenshot({ path: `${out}/b-options-quality.png` })
  ok(errs.length === 0, `7. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
