// ── AIM PINGS (BETA M364 s1, play lane 12-02) ──────────────────────────────────────────────────────────────────────────────────
// Alex 12-01: a TAP of the mana-skin key (F) pings what you aim at; every keeper in the chord sees a translucent icon there, but
// only within 90 m of the ping (the compass rule). A HOLD is the skin, unchanged. Two keepers in one chord in the Wilds (m347's
// setup), 1280x800. PROD ONLY (the game socket is behind the tunnel). PASS =
//   1. both live in the Wilds, each sees the other
//   2. A stands ~7 m from a gather node and looks at it: __pings.aim() reads kind 'node' at the node's x / z
//   3. B stands ~30 m from the node. A TAPS F (real key, 80 ms): within 1 s B holds A's ping, kind 'node', within 1 m of the
//      node, and DRAWS it (a [data-aim-ping] icon, kind node)
//   4. B steps ~120 m off the node; A taps again (past the 2 s gap): B's store hears it (the relay), but B sees nothing: not in
//      seen(), not drawn, no icon in the DOM
//   5. A HOLDS F until the skin rises (past the gap): no new ping reaches B (the store rev holds), and A's skin rose (the hold's old job)
//   6. 0 page errors
// Hooks READ only: __mp, __pings (live, seen, shown, aim, rev), __skin.cur, __wildsNodes; moves with __ather.tp / look (lib/aim).
//   npx tsx scripts/m364-aim-ping-check.mts [--url https://ather.games] [--out docs/looks/m364-2026-12-02]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { aimAt } from './lib/aim.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m364-2026-12-02')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const CODE = 'ap' + Math.random().toString(36).slice(2, 8)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const poll = async (fn: () => Promise<boolean>, ms = 90000, every = 200) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(every) } return false }
const mp = (p: Page, f: string) => p.evaluate((k: string) => (window as any).__mp?.[k]?.(), f)
type P = { from: string; x: number; z: number; age: number; mine: boolean; kind: string | null }
const pings = (p: Page, f: 'live' | 'seen'): Promise<P[]> => p.evaluate((k: string) => (window as any).__pings?.[k]?.() ?? [], f) as Promise<P[]>
const shown = (p: Page): Promise<string[]> => p.evaluate(() => (window as any).__pings?.shown?.() ?? []) as Promise<string[]>
const icon = (p: Page, id: string) => p.evaluate((i: string) => document.querySelector(`[data-aim-ping="${i}"]`)?.getAttribute('data-aim-kind') ?? null, id)
const rev = (p: Page) => p.evaluate(() => (window as any).__pings?.rev?.() ?? -1) as Promise<number>
const frames = (p: Page, n = 6) => p.evaluate(`new Promise(r => { let k = ${n}; (function t() { if (--k <= 0) r(0); else requestAnimationFrame(t) })() })`)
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
const tapF = async (p: Page, ms = 80) => { await p.keyboard.down('KeyF'); await sleep(ms); await p.keyboard.up('KeyF') }
const tp = (p: Page, x: number, z: number) => p.evaluate((a: number, b: number) => (window as any).__ather.tp(a, b), x, z)
try {
  // 1
  const a = await open('A'); await toWilds(a, 'A')
  const b = await open('B'); await toWilds(b, 'B')
  const idA = (await a.evaluate(() => localStorage.getItem('ather:mp:id')))!, idB = await b.evaluate(() => localStorage.getItem('ather:mp:id'))
  ok(await poll(async () => (((await mp(b, 'peers')) ?? []) as { id: string }[]).some(q => q.id === idA), 60000), '1. B sees A')
  ok(await poll(async () => (((await mp(a, 'peers')) ?? []) as { id: string }[]).some(q => q.id === idB), 60000), '1. A sees B')
  // 2 · a node near A, A ~7 m off it, looking at it
  const me = await a.evaluate(() => { const s = (window as any).__ather.state(); return { x: s.px ?? s.x, z: s.pz ?? s.z } }) as { x: number; z: number }
  type N = { id: string; x: number; z: number }
  const near = await a.evaluate((x: number, z: number) => (window as any).__wildsNodes?.(x, z, 90) ?? { trees: [], crystals: [] }, me.x, me.z) as { trees: N[]; crystals: N[] }
  const cands = [...near.crystals.map(n => ({ ...n, ty: 0.5, k: 'crystal' })), ...near.trees.map(n => ({ ...n, ty: 1.2, k: 'tree' }))]
  ok(cands.length > 0, `2. a gather node near A (${near.crystals.length} crystals, ${near.trees.length} trees)`)
  let node: (typeof cands)[number] | null = null, aim: { kind: string; x: number; z: number } | null = null
  for (const n of cands.slice(0, 8)) {
    // stand 7 m off the node on the side towards A's spawn (open ground more likely), then look at it
    const dx = me.x - n.x, dz = me.z - n.z, d = Math.hypot(dx, dz) || 1
    await tp(a, n.x + (dx / d) * 7, n.z + (dz / d) * 7); await sleep(1500)
    for (let i = 0; i < 6; i++) {
      await aimAt(a, n.x, n.z, n.ty); await frames(a, 4)
      aim = await a.evaluate(() => (window as any).__pings?.aim?.() ?? null)
      if (aim?.kind === 'node' && Math.hypot(aim.x - n.x, aim.z - n.z) < 0.5) break
      await sleep(700)
    }
    if (aim?.kind === 'node' && Math.hypot(aim.x - n.x, aim.z - n.z) < 0.5) { node = n; break }
  }
  ok(!!node, `2. A's crosshair is on a node: aim = ${JSON.stringify(aim)} (node ${node ? `${node.k} ${node.id} at ${node.x.toFixed(1)}, ${node.z.toFixed(1)}` : 'none'})`)
  if (!node) throw new Error('no node under the crosshair')
  // 3 · B ~30 m from the node, looking at it; A taps F
  const dx = me.x - node.x, dz = me.z - node.z, d = Math.hypot(dx, dz) || 1
  await tp(b, node.x - (dz / d) * 30, node.z + (dx / d) * 30); await sleep(2000); await aimAt(b, node.x, node.z, 2); await frames(b, 4)
  await aimAt(a, node.x, node.z, node.ty); await frames(a, 3)
  const t0 = Date.now(); await tapF(a)
  const got = await poll(async () => (await pings(b, 'seen')).some(q => q.from === idA && q.kind === 'node'), 1500, 50)
  const dt = (Date.now() - t0) / 1000
  const pb = (await pings(b, 'seen')).find(q => q.from === idA)
  ok(got && dt <= 1.0, `3. B sees A's node ping within 1 s (${got ? dt.toFixed(2) + ' s' : 'never'})`)
  ok(!!pb && Math.hypot(pb.x - node.x, pb.z - node.z) <= 1, `3. at the node's position ±1 m (${pb ? `${pb.x}, ${pb.z} vs ${node.x.toFixed(1)}, ${node.z.toFixed(1)}` : 'none'})`)
  ok(await poll(async () => (await shown(b)).includes(idA) && (await icon(b, idA)) === 'node', 3000, 100), `3. B draws it: a [data-aim-ping] icon of kind node (${await icon(b, idA)})`)
  await b.screenshot({ path: `${out}/b-sees-node-ping.png` }); await a.screenshot({ path: `${out}/a-pinged-node.png` })
  // 4 · B 120 m off the node: hears it, sees nothing
  await tp(b, node.x - (dz / d) * 120, node.z + (dx / d) * 120); await sleep(2500)
  await aimAt(a, node.x, node.z, node.ty); await frames(a, 3)
  const r0 = await rev(b); await tapF(a)
  const heard = await poll(async () => (await rev(b)) !== r0 && (await pings(b, 'live')).some(q => q.from === idA && q.age < 1.5), 4000, 100)
  ok(heard, '4. B (120 m off) hears the second ping on the relay')
  await frames(b, 4); await sleep(300)
  const seen4 = (await pings(b, 'seen')).some(q => q.from === idA), drawn4 = (await shown(b)).includes(idA), icon4 = await icon(b, idA)
  ok(heard && !seen4 && !drawn4 && icon4 === null, `4. ...and sees nothing (seen ${seen4}, drawn ${drawn4}, icon ${icon4})`)
  await b.screenshot({ path: `${out}/b-far-nothing.png` })
  // 5 · a HOLD: the skin, no ping
  await sleep(2500)
  const skin0 = await a.evaluate(() => (window as any).__skin?.cur?.() ?? -1) as number, mana0 = await a.evaluate(() => (window as any).__ather?.mana?.() ?? -1) as number
  const r5 = await rev(b), mineAt = (await pings(a, 'live')).find(q => q.mine)?.age ?? -1
  // hold until the skin rises (the skin's 1 s stall runs on capped frame time: a slow edesk page needs far longer than 2.5 s wall)
  await a.keyboard.down('KeyF'); const th = Date.now()
  const heldOn = await a.evaluate(() => (window as any).__skin?.held?.() ?? null)
  await poll(async () => ((await a.evaluate(() => (window as any).__skin?.cur?.() ?? -1)) as number) > skin0, 30000, 250)
  await sleep(500); await a.keyboard.up('KeyF'); const heldS = (Date.now() - th) / 1000; await sleep(1500)
  console.log(`   hold: ${heldS.toFixed(1)} s wall, __skin.held ${heldOn}`)
  const skin1 = await a.evaluate(() => (window as any).__skin?.cur?.() ?? -1) as number
  const mine5 = (await pings(a, 'live')).find(q => q.mine)
  ok((await rev(b)) === r5 && (!mine5 || mine5.age > 2), `5. a hold sends no ping (B rev ${r5} -> ${await rev(b)}; A's own ping age ${mine5?.age.toFixed(1) ?? 'gone'}, was ${mineAt.toFixed(1)})`)
  ok(skin1 > skin0 || mana0 === 0, `5. the hold still charges the skin (${skin0.toFixed(1)} -> ${skin1.toFixed(1)}, mana ${mana0})`)
  // 6
  ok(errs.length === 0, `6. 0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 200)}`) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
