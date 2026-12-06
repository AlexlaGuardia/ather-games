// ── M347 DIAG (assets-m347regress 12-01): legs 1-2-5 with a wide sampler on B (why B drops A's ping early). Not a gate.
// ── PARTY PINGS (BETA M347 s1, assets lane 12-01) ─────────────────────────────────────────────────────────────────────────
// Two keepers in one party in the Wilds (held-gun-check's setup), 1280x800. PROD ONLY (the game socket is behind the tunnel). PASS =
//   1. both live in the Wilds, each sees the other; B holds no ping
//   2. A presses the ping key (real Z): within 2 s B holds A's ping, DRAWS it in the world (beam + ring) with a plate
//      'name · N m'; the compass carries it
//   3. B opens the fold map (real M): A's ping is a pin on it
//   4. A presses Z again under 2 s: refused (A's own ping keeps its age)
//   5. the fade: ~8 s after the ping B holds nothing, draws nothing, the map pin is gone
//   6. A opens the map and CLICKS a map point: within 2 s B holds a new ping near that point and pins it on B's open map
//   8. (s2) the COMPASS range (CHORD_COMPASS_RANGE_M = 75): A clicks its map ~40 m from B -> B's compass shows a ping pip;
//      A clicks ~120 m from B -> B holds the ping, NO compass pip, and B's fold map pins it (the map shows all)
//   9. (s3) chord MATES on the compass, same range: A stands ~40 m from B -> B's compass has a pip titled A's name;
//      A at ~120 m -> no such pip, and B's fold map shows A (data-mate-pin; the map shows every mate)
//   7. 0 page errors
// Hooks READ only: __mp (status, zone, peers), __pings (live, shown, mates); real key presses + a real click; leg 9 moves A with __ather.tp.
//   npx tsx scripts/m347-ping-check.mts [--url https://ather.games] [--out docs/looks/m347-2026-12-01]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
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
  await b.evaluate(() => { const w = window as any; w.__pingLog = []; w.__raf = 0; const r = () => { w.__raf++; requestAnimationFrame(r) }; requestAnimationFrame(r); w.__pings.__tag = 1; const cv = document.querySelector('canvas') as any; if (cv) cv.__tag = 1; const t0 = performance.now()
    setInterval(() => { const l = w.__pings?.live?.() ?? []; const c = document.querySelector('canvas') as any; w.__pingLog.push({ t: +((performance.now() - t0) / 1000).toFixed(2), n: l.length, age: l[0]?.age ?? -1, shown: w.__pings?.shown?.().length ?? 0, plate: !!document.querySelector('[data-ping-plate]'), vis: document.visibilityState, foc: document.hasFocus(), cv: !!c?.__tag, ncv: document.querySelectorAll('canvas').length, tag: !!w.__pings?.__tag, mp: w.__mp?.status?.(), zone: w.__mp?.zone?.(), walk: JSON.stringify(w.__walk?.() ?? null), raf: w.__raf, mates: (w.__pings?.mates?.() ?? []).length }) }, 200) })
  await a.evaluate(() => { const w = window as any; w.__alog = []; const t0 = performance.now(); setInterval(() => { w.__alog.push({ t: +((performance.now() - t0) / 1000).toFixed(2), vis: document.visibilityState, walk: JSON.stringify(w.__walk?.() ?? null), mp: w.__mp?.status?.() }) }, 500) })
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
  type S = { n: number; age: number; shown: number; plate: boolean; [k: string]: unknown }
  let log: S[] = []
  await poll(async () => { log = await b.evaluate(() => (window as any).__pingLog) as S[]; const k = log.findIndex(x => x.n > 0); return k >= 0 && log.slice(k).some(x => x.n === 0) }, 30000, 500)
  await sleep(1500); log = await b.evaluate(() => (window as any).__pingLog) as S[]   // the scene drops a gone ping on its next 0.5 s tick
  const k0 = log.findIndex(x => x.n > 0), k1 = k0 < 0 ? -1 : log.findIndex((x, k) => k > k0 && x.n === 0), held = k1 > 0 ? log[k1 - 1] : null
  console.log('B LOG', JSON.stringify(log.filter((x: any, i: number) => i % 2 === 0 || x.n === 0)))
  console.log('A LOG', JSON.stringify(await a.evaluate(() => (window as any).__alog)))
  ok(!!held && held.age > 7.4 && held.age <= 8 && !!log[k1 + 4] && log[k1 + 4].shown === 0 && !log[k1 + 4].plate, `5. faded: B held it to age ${held?.age.toFixed(2)} s, then no ping (and 0.8 s on: no beam, no plate)`)
  ok(errs.length === 0, `7. page errors: ${errs.length} ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
