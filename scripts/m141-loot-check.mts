// ── M141 s1: GROUND LOOT, PLAYED at 390x844 (touch). A fresh keeper: a Goldwood and a raw crystal, finished from 6 m, drop their rolled
// yield beside the node (bag empty, XP now); at 3 m nothing comes; a reload keeps it; travel away and back keeps it; the node's
// reset passes and it lies there still; walked over, the bag holds exactly the roll and the ground is bare; a reload does not
// bring it back. Full bag: it stays, says so once, and comes when there is room. 90 s: gone (M287).
// M286 s1 chore: m287-drops-check does NOT cover these asserts (node drop placement, 2 m reach, XP at the finish, reload / travel keep,
// full-bag word, exact pick-up), so this check stays, with the loot's age HELD under 20 s by the page (see the clock below).
//   npx tsx scripts/m141-loot-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { loneTree, loneSeepNear, levelEast, W, V } from './lib/lone-tree.mts'
import { heldPick } from './lib/game-node.mts'   // M446 s12: work the seep the GAME holds
import { walkableIn } from '../src/app/shimmer/open/ather/wilds'
import { aimAt } from './lib/aim.mts'
import { collect, lootOf, sumOf } from './lib/loot.mts'
import { WK, WILDS_STATE_KEYS, presentMsg } from './lib/wilds-state.mts'   // M446 s11: v2 node-state keys (open.*.v1.ather2)
const NKEYS: Record<string, string> = Object.fromEntries(WILDS_STATE_KEYS.map(b => [b, WK(b)]))
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m141'); mkdirSync(out, { recursive: true })
// M446 s12: v2 first-wilds holds no small seep 8 m clear of a trunk: the seep is the nearest by the SAME rule (8 m, level, no void) in
// the nearest tile that holds one (lone-tree.mts › loneSeepNear), reached by a waymark in that tile's own coords, and swapped on arrival
// for the one the GAME holds (game-node.mts › heldPick). Its ground reads (walkable, side) use THAT tile's parse (rawP.TW, local coords).
const gold = loneTree('goldwood', 12), rawP = loneSeepNear()
if (!rawP || !gold) { console.log(`FAIL (no pick: goldwood ${gold?.id} seep ${rawP?.id})`); process.exit(1) }
const raw = { id: rawP.id, x: rawP.x, z: rawP.z, y: rawP.y }
const walkAt = (x: number, z: number, r: number) => (x - rawP.ox) ** 2 + (z - rawP.oz) ** 2 < (x ** 2 + z ** 2) ? walkableIn(rawP.TW, x - rawP.ox, z - rawP.oz, r) : walkableIn(W, x, z, r)   // the seep's tile or first-wilds, whichever centre is nearer
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await br.newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument((NK: Record<string, string>) => {
  const real = Date.now.bind(Date), skip = Number(sessionStorage.getItem('skip') ?? 0); (window as any).__skip = skip; Date.now = () => real() + (window as any).__skip
  // M287 (drops live 90 s): this flow spends minutes between a drop and its pick-up (travels, reloads), so the page HOLDS the loot's age
  // under 20 s: once a second, game time is wound back to the newest drop + 20 s (never before any drop: no negative age) and the skip
  // persists across reloads. The 90 s life itself is m287-drops-check's; the last two steps here turn the hold off (__hold = false).
  ;(window as any).__hold = sessionStorage.getItem('hold') !== '0'
  setInterval(() => {
    const w = window as any; if (!w.__hold) return
    const ds = (JSON.parse(localStorage.getItem(NK['open.loot.v1']) ?? 'null')?.drops ?? []) as { at: number }[]; if (!ds.length) return
    const over = Date.now() - (Math.max(...ds.map(d => d.at)) + 20000); if (over > 0) { w.__skip -= over; sessionStorage.setItem('skip', String(w.__skip)) }
  }, 1000)
  if (!sessionStorage.getItem('m141')) {
    sessionStorage.setItem('m141', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }))
    for (const k of ['open.pruned.v1', 'open.mined.v1', 'open.gather.v1', 'open.loot.v1', 'open.skills.v1', 'open.tools.v1']) { localStorage.removeItem(k); if (NK[k]) localStorage.removeItem(NK[k]) }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
  }
}, NKEYS)
const A = <T,>(fn: string) => p.evaluate(`window.__ather.${fn}`) as Promise<T>
const frame = async () => { try { await p.screenshot({ path: `${out}/_f.png`, clip: { x: 0, y: 0, width: 64, height: 64 } }) } catch { /* slow */ } }
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow */ } }
const ls = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), NKEYS[k] ?? k)
const text = () => p.evaluate(() => document.body.innerText)
const IDS = new Set(['goldwood_log', 'goldwood_sapling', 'mast', 'blankstone', 'raw_mana_shard', 'dewl'])
const bag = async () => sumOf((((await ls('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]).filter(s => s && IDS.has(s.id)).map(s => ({ item: s!.id, n: s!.n })))
const same = (a: object, b: object) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())
const load = async () => {
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__ather?.prune, { timeout: 180000, polling: 1000 }); await sleep(3000)
}
const travel = async (x: number, z: number, tile = 'first-wilds', ox = 0, oz = 0) => { for (let k = 0; k < 8; k++) { await p.evaluate((x, z, t) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'check', tile: t, x, y: 0, z, biome: 2, made: 0 } }), x - ox, z - oz, tile); await sleep(5000); await frame(); const s = await A<{ px: number; pz: number }>('state()'); if (await A('zone()') === 'wilds' && Math.hypot(s.px - x, s.pz - z) < 30) { await sleep(3000); return true } } return false }
const tp = async (x: number, z: number) => { await p.evaluate((x, z) => (window as any).__ather.tp(x, z, Math.PI / 2), x, z); await sleep(700); await frame() }
const finish = async (s: { node: 'tree' | 'crystal'; x: number; z: number; id: string }) => {
  for (let i = 0; i < 16; i++) { await aimAt(p, s.x, s.z, s.node === 'tree' ? 1 : 0.5); await frame(); const id = s.node === 'tree' ? await A('aim()') : (await A<{ id: string } | null>('crystal()'))?.id; if (id === s.id) break; await sleep(400) }
  await p.evaluate(() => (window as any).__ather.setMana(100)); const key = `${s.node}:${s.id}`
  await A(s.node === 'tree' ? 'prune()' : 'mine()'); const grec = await ls('open.gather.v1'); ok(grec !== null, presentMsg('open.gather.v1', grec)); const rec = grec?.[key] as { until: number; drops: { id: string; n: number }[] } | undefined
  for (let i = 0; i < 80 && await A('chan()'); i++) await frame()
  await frame(); return rec
}
try {
  await load()
  // M446 s12: into the seep's tile first, then the seep the game holds (same rule on its lists), before any side is chosen
  ok(await travel(raw.x + 6, raw.z, rawP.tile, rawP.ox, rawP.oz), 'seep tile: there')
  { const h = await heldPick(p, { ...raw, kind: 'seep_s' }, 'crystal', levelEast(rawP)); ok(!!h, `the game holds a small seep by the rule near ${raw.id}`); if (h?.swapped) { raw.id = h.id; raw.x = h.x; raw.z = h.z; raw.y = rawP.TW.heightAt(h.x - rawP.ox, h.z - rawP.oz) } }
  const side = [[6, 0], [-6, 0], [0, 6], [0, -6]].map(([a, b]) => ({ x: raw.x + a, z: raw.z + b })).find(q => walkableIn(rawP.TW, q.x - rawP.ox, q.z - rawP.oz, 0.5) && V.weight(q.x, q.z) === 0 && Math.abs(rawP.TW.heightAt(q.x - rawP.ox, q.z - rawP.oz) - raw.y) < 1.2) ?? { x: raw.x + 4, z: raw.z }
  const spots = [{ node: 'tree' as const, x: gold.x, z: gold.z, y: gold.y, id: gold.id, sx: gold.x + 6, sz: gold.z, tile: 'first-wilds', ox: 0, oz: 0 }, { node: 'crystal' as const, x: raw.x, z: raw.z, y: raw.y, id: raw.id, sx: side.x, sz: side.z, tile: rawP.tile, ox: rawP.ox, oz: rawP.oz }]
  const want: Record<string, number> = {}
  for (const s of spots) {
    ok(await travel(s.sx, s.sz, s.tile, s.ox, s.oz), `${s.node}: at it`); await tp(s.sx, s.sz)
    const xp0 = JSON.stringify(((await ls('open.skills.v1')) as { id: string }[] | null)?.find(k => k.id === (s.node === 'tree' ? 'forestry' : 'prospecting'))), before = await bag(), had = (await lootOf(p)).length, rec = await finish(s)
    ok(!!rec, `${s.node}: worked`); if (!rec) throw new Error('never worked')
    const roll = sumOf(rec.drops.filter(d => d.n > 0).map(d => ({ item: d.id, n: d.n }))), mine = (await lootOf(p)).filter(d => d.id.startsWith(`${s.node}:${s.id}:`))
    ok(had === (await lootOf(p)).length - mine.length && same(sumOf(mine), roll), `${s.node}: the whole roll on the ground ${JSON.stringify(roll)}`)
    ok(same(await bag(), before), `${s.node}: none of it in the bag yet`)
    ok(JSON.stringify(((await ls('open.skills.v1')) as { id: string }[] | null)?.find(k => k.id === (s.node === 'tree' ? 'forestry' : 'prospecting'))) !== xp0, `${s.node}: the XP lands at the finish`)
    ok(!!(await ls(s.node === 'tree' ? 'open.pruned.v1' : 'open.mined.v1'))?.[s.id], `${s.node}: spent`)
    // the ground is the LIVE one (the owner publishes maps): the page's own ground, the parse only for trunks and pits
    const gy = (x: number, z: number) => p.evaluate((x, z) => (window as any).__ather.ground(x, z) as number, x, z), base = await gy(s.x, s.z)
    const at = await Promise.all(mine.map(async d => ({ r: +Math.hypot(d.x - s.x, d.z - s.z).toFixed(2), walk: walkAt(d.x, d.z, 0.3), pit: +V.weight(d.x, d.z).toFixed(2), off: +(d.y - await gy(d.x, d.z)).toFixed(2), up: +(d.y - base).toFixed(2) })))
    ok(at.every(d => d.r > 0.5 && d.r < 3 && d.walk && d.pit < 0.06 && Math.abs(d.off) < 0.05 && Math.abs(d.up) < 2), `${s.node}: beside it, on the ground, on foot ${JSON.stringify(at)}`)
    await shot(`1-${s.node}`)
    for (const [k, n] of Object.entries(roll)) want[k] = (want[k] ?? 0) + n
    const far = { x: s.x + (s.sx - s.x) * 0.95, z: s.z + (s.sz - s.z) * 0.95 }; await tp(far.x, far.z); for (let i = 0; i < 6; i++) await frame()
    ok(mine.length === (await lootOf(p)).filter(d => d.id.startsWith(`${s.node}:`)).length, `${s.node}: past 2 m nothing comes`)
  }
  const down = await lootOf(p)
  await load(); ok(same(sumOf(await ls('open.loot.v1').then(r => r.drops)), want), 'a reload keeps it all')
  ok(await travel(gold.x + 6, gold.z), 'back'); ok(JSON.stringify(await lootOf(p)) === JSON.stringify(down), 'the same drops, the same places')
  // M287 (Alex 11-29): loot lives 90 s now, so "the node's reset passes and it lies there still" is retired (m287-drops-check owns the life)
  // travel mid pick-up: step in, one frame, gone home and back
  const first = (await lootOf(p)).find(d => d.id.startsWith('tree:'))!; await p.evaluate((x, z) => (window as any).__ather.tp(x, z), first.x, first.z); await p.evaluate(() => (window as any).__ather.travel({ kind: 'home' })); await sleep(5000); await frame()
  ok(await A('zone()') !== 'wilds', `left mid pick-up (${await A('zone()')})`)
  const both = await bag(); for (const d of ((await ls('open.loot.v1'))?.drops ?? []) as { item: string; n: number }[]) both[d.item] = (both[d.item] ?? 0) + d.n
  ok(same(both, want), `bag + ground = the rolls (${JSON.stringify(both)})`)
  // full bag
  ok(await travel(gold.x + 6, gold.z), 'back at the Goldwood')
  await p.evaluate(() => { const i = JSON.parse(localStorage.getItem('open.inv.v1')!); localStorage.setItem('open.inv.v1', JSON.stringify({ ...i, slots: i.slots.map((s: unknown) => s ?? { id: 'repeater_x', n: 99 }) })) })
  await load(); ok(await travel(gold.x + 6, gold.z), 'back with a full bag')
  const lie = (await lootOf(p)).filter(d => d.id.startsWith('tree:')), fb = await bag()
  if (lie.length) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z), lie[0].x, lie[0].z); let said = 0, shown = false
    for (let i = 0; i < 14; i++) { await frame(); const on = /Your bag is full\./.test(await text()); if (on && !shown) said++; shown = on; await sleep(500) }
    ok(said === 1, `full: says why once (${said})`); await shot('2-full')
    const stackable = sumOf(lie), now = (await lootOf(p)).filter(d => d.id.startsWith('tree:')), bn = await bag()
    ok(Object.keys(stackable).every(k => (bn[k] ?? 0) + (sumOf(now)[k] ?? 0) === (fb[k] ?? 0) + stackable[k]), 'full: nothing lost')
    ok(now.length > 0 || Object.keys(fb).length > 0, 'full: it stays on the ground')
  }
  await p.evaluate(() => { const i = JSON.parse(localStorage.getItem('open.inv.v1')!); localStorage.setItem('open.inv.v1', JSON.stringify({ ...i, slots: i.slots.map((s: { id: string } | null) => s?.id === 'repeater_x' ? null : s) })) })
  await load()
  for (const s of spots) { ok(await travel(s.sx, s.sz, s.tile, s.ox, s.oz), `${s.node}: room again`); await collect(p, frame) }
  ok((await lootOf(p)).length === 0 && same(await bag(), want), `walked over: the bag holds exactly the rolls ${JSON.stringify(await bag())} want ${JSON.stringify(want)}`); await shot('3-taken')
  await load(); const lrec = await ls('open.loot.v1'); ok(Array.isArray(lrec?.drops), presentMsg('open.loot.v1', lrec)); ok(((lrec?.drops ?? []) as unknown[]).length === 0 && same(await bag(), want), 'a reload brings nothing back')
  // 30 minutes: gone
  // the hold kept game time near the drops, so the Goldwood's cycle has not passed in game time: step past its reset
  await p.evaluate((GK: string) => { const w = window as any, g = JSON.parse(localStorage.getItem(GK) ?? '{}') as Record<string, { until?: number }>
    const pr = Object.keys(localStorage).filter(k => k.includes('open.pruned.v1') || k.includes('open.mined.v1')).flatMap(k => Object.values(JSON.parse(localStorage.getItem(k) ?? '{}') as Record<string, number>)).filter(t => typeof t === 'number')
    const u = Math.max(0, ...Object.values(g).map(r => r.until ?? 0), ...pr), over = u - Date.now() + 2000; if (over > 0) { w.__skip += over; sessionStorage.setItem('skip', String(w.__skip)) } }, WK('open.gather.v1'))
  await sleep(11000)   // forestry re-reads its regrow list every 10 s
  ok(await travel(gold.x + 6, gold.z), 'once more'); const rec = await finish(spots[0]); ok(!!rec && (await lootOf(p)).length > 0, 'the next cycle drops its own')
  await p.evaluate(() => { const w = window as any; w.__hold = false; sessionStorage.setItem('hold', '0'); w.__skip += 60000 }); await frame(); ok((await lootOf(p)).length > 0, '60 s: still there')
  await p.evaluate(() => { (window as any).__skip += 31000 }); await frame(); ok((await lootOf(p)).length === 0 && same(await bag(), want), '91 s: gone, the bag untouched (M287)')
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
} catch (e) { ok(false, 'threw: ' + String(e).slice(0, 300)) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
