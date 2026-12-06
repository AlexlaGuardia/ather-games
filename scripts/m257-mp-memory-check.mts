// ── MULTIPLAYER: CLIENT MEMORY IN A FIGHT WITH SHARED DROPS (BETA M257, assets / Jin, 11-28) ───────────────────────────────
// Alex 11-28 (live MP test, his PC and his tester's Task Manager): the game's memory climbs on entering the WILDS with Hollows
// about and SHARED DROPS in a party. play-M258 measured 2 keepers IDLE in the Wilds: JS heap flat. This one FIGHTS.
// PROD ONLY (the game socket lives behind the public tunnel). Two throwaway browsers in one throwaway party (H starts it,
// N the guest), seeded past the tutorial; nothing of Alex's. Saves are stubbed (POSTs answered locally).
// SETUP (stated): both keepers tough (hp 1e6) and stood beside the host's Hollows. Every tick the HOST takes up to 2 of its
//   own Hollows to 0 (hp written through __ather.combat(), the sim's "a Hollow taken to 0 outside this step" path: a kill
//   event + a drop, which the host relays to N as a shared drop), and both keepers walk onto the nearest drop to pick it up.
// SAMPLES every --every s (10) for --secs s (150), host and guest: renderer geometries / textures / programs (__glMemory),
//   JS heap after a forced GC, Hollows drawn, drops lying, drops seen in total, meshes in the scene (__programOwners).
// FINDINGS (prod, 11-28): standing still through 3 min of fight + shared drops, geometries / textures / programs / JS heap stay
//   flat on host AND guest (no per-mob or per-drop leak). --roam (tp to each new Hollow / drop) steps geometries ~+100 per new
//   spot and adds a ground env per new biome: world streaming, bounded by the 5x5 tile ring (wilds-world.ts stream), not the
//   fight; so the plateau asserts are made standing still. Browser RSS for the two keepers ~2.4 GB on SwiftShader (GPU process ~0.6).
// PASS = 1 a fight happened: >= 6 Hollows killed on the host, the guest was shown drops (its drop list grew);
//   2 on BOTH: textures and programs PLATEAU (the last third's max <= the first third's max + slack), geometries the same
//     measured against the Hollows drawn (geometries - 4 per Hollow, a Hollow mounts at most a few per-instance pieces);
//   3 JS heap after GC grows < 25 MB from the first third to the last; 4 no page errors.
// ★ s2 (assets-M257s2-ground, 11-28): the RSS climb was the Wilds GROUND: every mounted tile (5x5 ring) built all 64 pieces
//   (~234 KB of arrays each) whatever the distance and kept them; the renderer's geometry count only sees DRAWN pieces, so it
//   stayed flat while memory climbed. Now: the baseline waits for __groundPending() = 0, then STAND (the fight, --secs), then
//   ROAM (--roam-secs: both keepers WALK in small steps, ~10 m/s, then --tps far teleports). New asserts:
//   5 standing: ground pieces built flat (__groundBuilt, or the white vertex-colour meshes on an older build);
//   6 roaming: ground pieces built stay under a cap (pieces near the keeper, not the ring's 1600); 7 after the teleports the
//   renderer's geometries come back to the standing plateau (tiles that leave give theirs back).
//   npx tsx scripts/m257-mp-memory-check.mts [--url https://ather.games] [--secs 150] [--every 10] [--roam-secs 150] [--tps 3]
import puppeteer, { type Page } from 'puppeteer-core'
import { readdirSync, readFileSync } from 'fs'
import { GAME_DAY_MS } from '../src/app/shimmer/open/ather/nodes'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const ROAM = false   // s2: the fight phase always stands; roaming is its own phase below
const ROAM_SECS = +flag('--roam-secs', '150'), TPS = +flag('--tps', '3'), GROUND_CAP = +flag('--ground-cap', '150')
const url = flag('--url', 'https://ather.games'), SECS = +flag('--secs', '150'), EVERY = +flag('--every', '10')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'MM' + Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[^A-Z2-9]/g, 'X')
const rid = (p: string) => p + Math.random().toString(36).slice(2, 8), IDH = rid('p_zz'), IDN = rid('p_mm')
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--js-flags=--expose-gc'] })
const poll = async (fn: () => Promise<unknown>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(400) } return false }
const ev = (p: Page, obj: string, f: string) => p.evaluate((o: string, k: string) => (window as any)[o]?.[k]?.(), obj, f) as Promise<any>
async function open(tag: string, id: string, seed: Record<string, unknown>): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.4 })   // M305 desktop layout; DPR 0.4 kept: two swiftshader pages must stay cheap
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 180)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((c: string, id: string, s: string) => {
    if (location.protocol !== 'https:') return
    { const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET' && /save|garden|owner/.test(String(u))) ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i) }
    if (sessionStorage.getItem('m257')) return; sessionStorage.setItem('m257', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('ather:mp:party', c); localStorage.setItem('ather:mp:id', id)
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, JSON.stringify(v))
  }, CODE, id, JSON.stringify(seed))
  return p
}
const load = async (p: Page) => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.zone && !!(window as any).__mp && !!(window as any).__lobby, { timeout: 240000, polling: 1000 })
  await sleep(2500)
}
const wilds = async (p: Page) => { for (let i = 0; i < 30 && (await ev(p, '__ather', 'zone')) !== 'wilds'; i++) {
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'greg', tile: 'first-wilds', x: -300, y: 0, z: 300, biome: 2, made: 0 } }))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 15000, polling: 1000 }).catch(() => {}) } }
const tough = (p: Page) => p.evaluate(() => { const k = (window as any).__ather.combat().keeper; k.maxHp = 1e6; k.hp = 1e6 })
const met = (a: Page, b: Page, ia: string, ib: string) => poll(async () => (await ev(a, '__mp', 'peers'))?.some((q: any) => q.id === ib) && (await ev(b, '__mp', 'peers'))?.some((q: any) => q.id === ia), 90000)
/** the scene's meshes by owner path (the last 3 names) + geometry type: what the diff names when a count climbs */
const census = (p: Page) => p.evaluate(() => { const o: Record<string, number> = {}; for (const r of ((window as any).__programOwners?.() ?? []) as { path: string; geo: string; obj: string; mat: string; col?: string; inst: boolean; n?: number }[]) { const k = `${r.obj}${r.inst ? `(${r.n})` : ''} ${r.mat} ${r.geo} #${r.col ?? '-'} @${r.path.slice(-90)}`; o[k] = (o[k] ?? 0) + 1 } return o }) as Promise<Record<string, number>>
/** what Task Manager shows (Linux /proc): resident MB of the browser's whole process tree, and of its GPU process alone (under
 *  SwiftShader the "GPU" memory, buffers + textures, lives in that process's RAM, so a GPU-side leak shows here) */
function rss(root: number): { all: number; gpu: number } {
  const kids = new Map<number, number[]>(), mb = (pid: number) => { try { return +(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0) / 1024 } catch { return 0 } }
  for (const d of readdirSync('/proc')) { if (!/^\d+$/.test(d)) continue; try { const pp = +readFileSync(`/proc/${d}/stat`, 'utf8').split(') ')[1].split(' ')[1]; kids.set(pp, [...(kids.get(pp) ?? []), +d]) } catch { /* gone */ } }
  let all = 0, gpu = 0; const todo = [root]
  while (todo.length) { const q = todo.pop()!; const m = mb(q); all += m
    try { if (readFileSync(`/proc/${q}/cmdline`, 'utf8').includes('--type=gpu-process')) gpu += m } catch { /* gone */ }
    todo.push(...(kids.get(q) ?? [])) }
  return { all: Math.round(all), gpu: Math.round(gpu) }
}
const R: { all: number; gpu: number }[] = []
type S = { envs: number; geo: number; tex: number; prog: number; heap: number; hollows: number; drops: number; meshes: number; ground: number; pend: number }
async function sample(p: Page): Promise<S> {
  const cdp = await p.createCDPSession()
  await cdp.send('HeapProfiler.collectGarbage').catch(() => {}); await sleep(200); await cdp.send('HeapProfiler.collectGarbage').catch(() => {})
  const heap = ((await cdp.send('Runtime.getHeapUsage')) as { usedSize: number }).usedSize / 1048576
  await cdp.detach().catch(() => {})
  const r = await p.evaluate(() => { const w = window as any, m = w.__glMemory?.() ?? {}, c = w.__ather?.combat?.()
    return { geo: m.geometries ?? -1, tex: m.textures ?? -1, prog: m.programs ?? -1, hollows: c?.hollows?.length ?? -1, envs: w.__goop?.envs?.() ?? 0, drops: c?.drops?.length ?? -1, meshes: w.__programOwners?.()?.length ?? -1,
      // ground pieces resident: the s2 probe, else (an older build) the white vertex-colour ground meshes in the scene
      ground: w.__groundBuilt ? w.__groundBuilt() : ((w.__programOwners?.() ?? []) as { geo: string; obj: string; col?: string }[]).filter(r => r.obj === 'Mesh' && r.geo === 'BufferGeometry' && r.col === 'ffffff').length,
      pend: w.__groundPending?.() ?? -1 } })
  return { ...r, heap: +heap.toFixed(1) }
}
try {
  const now = Date.now(), WORKS = { v: 1, rooms: [], chests: [], pieces: [] }
  const rule = { seed: 7, day: Math.floor(now / GAME_DAY_MS) + 1, since: now }
  const base = { 'open.works.v1': WORKS, 'open.tutorial.v1': { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], owned: true } }
  const map = { v: 1, seen: {}, first: true, grey: {}, rule }
  const h = await open('H', IDH, { ...base, 'ather.spreadmap.v1': map })
  await load(h); await wilds(h); await sleep(3000)
  const n = await open('N', IDN, { ...base, 'ather.spreadmap.v1': map })
  await load(n); await wilds(n)
  ok(await met(h, n, IDH, IDN), '0. both in the Wilds, one party')
  ok(await poll(async () => (await ev(h, '__fight', 'hostId')) === IDH && (await ev(n, '__fight', 'hostId')) === IDH, 30000), '0. H hosts, both agree')
  await tough(h); await tough(n)
  ok(await poll(async () => ((await ev(h, '__fight', 'ids')) as any[])?.length > 0, 120000), '0. the host has Hollows')
  { const hs0 = (await ev(h, '__fight', 'ids')) as { x: number; z: number }[]
    if (hs0.length) { await h.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), hs0[0].x + 5, hs0[0].z + 2); await n.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), hs0[0].x - 1, hs0[0].z + 3) }
    const t = Date.now(), settled = await poll(async () => (await h.evaluate(() => (window as any).__groundPending?.())) === 0 && (await n.evaluate(() => (window as any).__groundPending?.())) === 0, 240000)
    ok(settled, `0. baseline after the ground came in: __groundPending 0 on both (${((Date.now() - t) / 1000).toFixed(0)} s)`) }
  const H: S[] = [], N: S[] = []
  let kills = 0, nDropsSeen = 0, lastN = 0, anchor: { x: number; z: number } | null = null
  const census0 = [await census(h), await census(n)]
  const t0 = Date.now()
  while (Date.now() - t0 < SECS * 1000) {
    // both stand beside the host's nearest Hollow; the host fells two; each keeper walks onto its nearest drop
    // --roam: the old walk (tp beside the nearest Hollow, onto each drop); default: BOTH STAND at one spot the whole run, so
    // nothing the world streams in for a new place can pass for a fight leak (run 1 on prod: geometries stepped +100 per new spot)
    const hs = (await ev(h, '__fight', 'ids')) as { id: number; x: number; z: number }[]
    if (!anchor && hs.length) anchor = { x: hs[0].x + 5, z: hs[0].z + 2 }
    const at = ROAM && hs.length ? { x: hs[0].x + 5, z: hs[0].z + 2 } : anchor
    if (at) { await h.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), at.x, at.z)
      await n.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), at.x - 6, at.z + 1) }
    await tough(h); await tough(n)
    await sleep(1500)
    kills += await h.evaluate(() => { const c = (window as any).__ather.combat(); let k = 0; for (const o of c.hollows) { if (k >= 3) break; if (o.hp > 0) { o.hp = 0; k++ } } return k }) as number
    await sleep(2500)
    const dn = (await ev(n, '__fight', 'drops')) as number; if (dn > lastN) nDropsSeen += dn - lastN; lastN = dn
    if (ROAM) for (const p of [h, n]) await p.evaluate(() => { const a = (window as any).__ather, d = a.combat().drops[0]; if (d) a.tp(d.x, d.z) })
    await sleep(1000)
    lastN = (await ev(n, '__fight', 'drops')) as number
    const [sh, sn] = [await sample(h), await sample(n)]; H.push(sh); N.push(sn)
    const pid = br.process()?.pid; const r = pid ? rss(pid) : { all: -1, gpu: -1 }; R.push(r)
    console.log(`   t=${((Date.now() - t0) / 1000).toFixed(0).padStart(3)}s  H gnd ${sh.ground} pend ${sh.pend} N gnd ${sn.ground} pend ${sn.pend} | H geo ${sh.geo} tex ${sh.tex} env ${sh.envs} prog ${sh.prog} heap ${sh.heap} hol ${sh.hollows} drops ${sh.drops} meshes ${sh.meshes}  |  N geo ${sn.geo} tex ${sn.tex} env ${sn.envs} prog ${sn.prog} heap ${sn.heap} hol ${sn.hollows} drops ${sn.drops} meshes ${sn.meshes}  |  browser RSS ${r.all} MB (gpu ${r.gpu})`)
    const wait = EVERY * 1000 - 5000 - 1500; if (wait > 0) await sleep(wait)
  }
  { const c1 = [await census(h), await census(n)]
    for (const [i, tag] of [[0, 'H'], [1, 'N']] as const) { const d = Object.entries(c1[i]).map(([k, v]) => [k, v - (census0[i][k] ?? 0)] as const).filter(([, v]) => v).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6)
      console.log(`   (census ${tag}) scene meshes that changed most, first -> last: ${d.map(([k, v]) => `\n      ${v > 0 ? '+' : ''}${v} ${k}`).join('') || 'none'}`) } }
  ok(kills >= 6, `1. a fight: ${kills} Hollows felled on the host`)
  ok(nDropsSeen > 0, `1. the guest was shown shared drops (${nDropsSeen} laid on N)`)
  const third = Math.max(1, Math.floor(H.length / 3))
  const mx = (a: S[], f: (s: S) => number) => Math.max(...a.map(f)), mean = (a: S[], f: (s: S) => number) => a.reduce((s, x) => s + f(x), 0) / a.length
  for (const [tag, A] of [['H', H], ['N', N]] as const) {
    const first = A.slice(0, third), last = A.slice(-third)
    const g = (s: S) => s.geo - 4 * Math.max(0, s.hollows)
    const tx = (s: S) => s.tex - Math.max(0, s.hollows) - 2 * s.envs   // a Walker's skeleton holds one bone texture while it stands (freed with it); each ground env (hollow-goop.ts, one per biome x grey step, <= 50, freed on leaving the Wilds) is a texture + its PMREM
    ok(mx(last, tx) <= mx(first, tx) + 3, `2. ${tag} textures plateau, net of Hollows drawn (first third max ${mx(first, tx)}, last ${mx(last, tx)}; raw ${mx(first, s => s.tex)} -> ${mx(last, s => s.tex)})`)
    console.log(`   (info) ${tag} scene meshes ${mx(first, s => s.meshes)} -> ${mx(last, s => s.meshes)}: the Wilds ground pieces (white vertex-colour Lambert) build one a frame under SwiftShader, bounded by the tiles loaded; the census below names any other climber`)
    ok(mx(last, s => s.prog) <= mx(first, s => s.prog) + 2, `2. ${tag} programs plateau (first ${mx(first, s => s.prog)}, last ${mx(last, s => s.prog)})`)
    ok(mx(last, g) <= mx(first, g) + 12, `2. ${tag} geometries plateau, net of Hollows drawn (first ${mx(first, g)}, last ${mx(last, g)}; raw ${mx(first, s => s.geo)} -> ${mx(last, s => s.geo)})`)
    const dh = mean(last, s => s.heap) - mean(first, s => s.heap)
    ok(dh < 25, `3. ${tag} JS heap after GC ${mean(first, s => s.heap).toFixed(1)} -> ${mean(last, s => s.heap).toFixed(1)} MB (+${dh.toFixed(1)})`)
  }
  if (R.length && R[0].all > 0) { const first = R.slice(0, third), last = R.slice(-third), m = (a: typeof R, k: 'all' | 'gpu') => a.reduce((s, x) => s + x[k], 0) / a.length
    ok(m(last, 'all') - m(first, 'all') < 150, `3. browser RSS (both keepers, Task Manager's number) ${m(first, 'all').toFixed(0)} -> ${m(last, 'all').toFixed(0)} MB; gpu process ${m(first, 'gpu').toFixed(0)} -> ${m(last, 'gpu').toFixed(0)} MB`) }
  // 5 standing: the ground pieces resident stay flat once the baseline is taken (before s2 the far tiles kept building)
  for (const [tag, A] of [['H', H], ['N', N]] as const) { const first = A.slice(0, third), last = A.slice(-third)
    ok(mx(last, s => s.ground) <= mx(first, s => s.ground) + 8, `5. ${tag} standing: ground pieces built flat (first third max ${mx(first, s => s.ground)}, last ${mx(last, s => s.ground)})`) }
  // ROAM: both keepers walk (small steps, ~10 m/s, one heading), then teleport far a few times, waiting for the ground each time
  const stand = { H: mx(H.slice(-third), s => s.geo), N: mx(N.slice(-third), s => s.geo) }
  const RH: S[] = [], RN: S[] = [], RR: typeof R = []
  const rsample = async (label: string) => { const [a, b] = [await sample(h), await sample(n)]; RH.push(a); RN.push(b); const pid = br.process()?.pid; const r = pid ? rss(pid) : { all: -1, gpu: -1 }; RR.push(r)
    console.log(`   ${label}  H gnd ${a.ground} pend ${a.pend} geo ${a.geo} tex ${a.tex} heap ${a.heap}  |  N gnd ${b.ground} pend ${b.pend} geo ${b.geo} tex ${b.tex} heap ${b.heap}  |  RSS ${r.all} MB (gpu ${r.gpu})`) }
  { const p0 = await h.evaluate(() => { const a = (window as any).__ather.state?.(); return a ? { x: a.px, z: a.pz } : null })   // walker state = the loco (px, pz) as { x: number; z: number } | null
    const st = p0 ?? anchor ?? { x: 0, z: 0 }, t1 = Date.now(); let k = 0, lastS = 0
    while (Date.now() - t1 < ROAM_SECS * 1000) { k++
      const x = st.x + k * 2.5, z = st.z + k * 0.8   // ~2.6 m a step, a step every ~250 ms
      await h.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), x, z); await n.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), x - 3, z + 1)
      await sleep(200)
      if (Date.now() - lastS > EVERY * 1000) { lastS = Date.now(); await rsample(`walk t=${((Date.now() - t1) / 1000).toFixed(0).padStart(3)}s x+${(k * 2.5).toFixed(0)}m`) } }
    for (let i = 1; i <= TPS; i++) { const x = st.x + (i % 2 ? -1 : 1) * 1500 * i, z = st.z + 900 * (i % 3 - 1)
      await h.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), x, z); await n.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z), x - 3, z + 1)
      await sleep(4000)
      await poll(async () => (await h.evaluate(() => (window as any).__groundPending?.())) === 0 && (await n.evaluate(() => (window as any).__groundPending?.())) === 0, 120000)
      await sleep(10000); await rsample(`tp ${i} (${x.toFixed(0)}, ${z.toFixed(0)})`) }
    await sleep(20000); await rsample('settled') }
  for (const [tag, A] of [['H', RH], ['N', RN]] as const) {
    ok(mx(A, s => s.ground) <= GROUND_CAP, `6. ${tag} roaming: ground pieces built stay near the keeper (max ${mx(A, s => s.ground)}, cap ${GROUND_CAP}; the 5x5 ring holds 1600)`)
    const end = A[A.length - 1].geo - 4 * Math.max(0, A[A.length - 1].hollows), sp = stand[tag]
    ok(end <= sp + 60, `7. ${tag} after the teleports, renderer geometries back near the standing plateau (standing ${sp}, end ${A[A.length - 1].geo}, net of Hollows ${end})`) }
  if (RR.length && RR[0].all > 0) console.log(`   (info) roam RSS ${RR.map(r => r.all).join(' ')} MB; gpu ${RR.map(r => r.gpu).join(' ')}`)
  ok(errs.length === 0, `4. page errors: ${errs.length} ${errs.join(' | ')}`)
} catch (e) { ok(false, `error: ${String(e).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
