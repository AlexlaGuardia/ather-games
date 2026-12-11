// ── BETA M541 s1: PLANTERS BREAK LIKE FURNITURE (world-M541, 2026-12-11) ───────────────────────────────────────────────
// Alex 12-10 eve: "punch a normal planter a few times and it breaks, same as furniture". A FRESH keeper (seeded, no owner key),
// 1280 x 800. The plot holds, side by side: a Ruin Column (the furniture yardstick), an empty Planter Box, an empty Spirit Bed,
// and a Banded Planter Box with a Moonberry growing in it. For each: tp facing it, the aim lands on it, stowed swings land one
// hit each (it still stands after hit MELEE_HITS-1), the last hit takes it off the plot and puts exactly ONE of its own item
// in the bag (the furniture refund: whole, nothing else). The planted box's plant rides along (CARRIED), never lost. Then the
// planter cards carry no 'Pick up' (the punch is the way). 0 page errors.
// Hooks: tp + reading (__melee.target/hits/need) + __melee.swing (the same call the right-click and the button make).
//   npx tsx scripts/m541-planter-break-check.mts [--url http://localhost:3210] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { dismissStartCard } from './lib/start-card.mts'
import { aimAt } from './lib/aim.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m541-check')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const KEY = 'ather.planterBox.v1'
const PIECES = [
  { id: 'm541-col', item: 'ruin_column', x: -130, z: 100, q: 0, placedAt: 1 },
  { id: 'm541-box', item: 'planter_box', x: -124, z: 100, q: 0, placedAt: 1 },
  { id: 'm541-bed', item: 'spirit_planter', x: -118, z: 100, q: 0, placedAt: 1 },
  { id: 'm541-grow', item: 'planter_box_banded', x: -112, z: 100, q: 0, placedAt: 1 },
]
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((pieces: unknown, key: string) => {
  if (sessionStorage.getItem('m541')) return; sessionStorage.setItem('m541', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null); slots[1] = { id: 'waymark', n: 12 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [], chests: [], pieces })); localStorage.removeItem('open.bank.v1')
  localStorage.setItem(key, JSON.stringify({ 'm541-grow': { sapling: 'moonberry', at: Date.now() - 1000, exp: 0 } }))
}, PIECES, KEY)
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&home=1`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => typeof (window as any).__ather?.tp === 'function' && !!(window as any).__melee, { timeout: 180000 }); await sleep(2500)
await dismissStartCard(p)
const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const standing = async (id: string) => ((await read('open.works.v1'))?.pieces ?? []).some((x: { id: string }) => x.id === id)
const bag = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
const target = () => p.evaluate(() => (window as any).__melee.target()?.id ?? null)
const hits = () => p.evaluate(() => (window as any).__melee.hits()?.n ?? 0)
const need = await p.evaluate(() => (window as any).__melee.need as number)
const pollUntil = async (f: () => Promise<boolean>, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(250) } return false }
const refunds: Record<string, string> = {}
for (const pc of PIECES) {
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z + 1.8, 0), pc.x, pc.z); await sleep(2000)
  await aimAt(p, pc.x, pc.z, 0.3)   // look down at it, as a keeper punching a low thing does
  if (pc.item !== 'ruin_column') {   // the planter's card: tending only, no Pick up (the punch is the way)
    await p.keyboard.press('e'); await sleep(1200)
    const c = await p.evaluate(() => ({ open: !!document.querySelector('[data-panel]'), pick: !!document.querySelector('[data-act="pickup-piece"]') }))
    ok(c.open && !c.pick, `${pc.item}: E opens its card, no Pick up on it (${JSON.stringify(c)})`)
    await p.keyboard.press('Escape'); await sleep(800); await aimAt(p, pc.x, pc.z, 0.3)
  }
  ok(await pollUntil(async () => (await target()) === pc.id, 12000), `${pc.item}: facing it, a swing would land on it (${await target()})`)
  const before = await bag()
  for (let i = 1; i <= need; i++) {
    const r = await p.evaluate(() => (window as any).__melee.swing()); await sleep(700)
    if (i < need) ok(r === 'hit' && (await hits()) === i && (await standing(pc.id)), `${pc.item}: hit ${i} lands, it still stands (${r}, hits ${await hits()})`)
  }
  ok(await pollUntil(async () => !(await standing(pc.id)), 5000), `${pc.item}: hit ${need} breaks it, gone from the plot`)
  const after = await bag(), diff = Object.entries(after).map(([k, n]) => [k, n - (before[k] ?? 0)] as const).filter(([, n]) => n !== 0)
  refunds[pc.item] = diff.map(([k, n]) => `${k}+${n}`).join(',')
  ok(diff.length === 1 && diff[0][0] === pc.item && diff[0][1] === 1, `${pc.item}: refund = one ${pc.item} in the bag, like furniture (${refunds[pc.item]})`)
}
const boxes = await read(KEY) ?? {}
ok(Object.entries(boxes).some(([k, v]: [string, any]) => k.startsWith('carried:') && v.sapling === 'moonberry'), `the planted box's Moonberry rides along (${JSON.stringify(boxes)})`)
ok(refunds.ruin_column === 'ruin_column+1', 'furniture yardstick: the column refunds the same way')
try { await p.screenshot({ path: `${out}/m541-after.png` }) } catch { /* slow frame */ }
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
await br.close()
console.log(fails ? `m541-planter-break-check: ${fails} FAIL` : 'm541-planter-break-check: PASS')
process.exit(fails ? 1 : 0)
