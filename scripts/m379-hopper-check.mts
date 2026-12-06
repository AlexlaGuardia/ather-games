// ── M379: THE COMPOSTER HOPPER (Alex 12-02: "the composter would have three slots to leave items to automatically feed in as
// it's used"; deadfall from the carpentry Moglin is its fuel) ──
// A fresh anonymous keeper (never a real save): two Herb Pads A (older) + B, 30 deadfall in the bag, A's composter FULL (50)
// with bed 1 a ready Goldleaf. The check:
//   1. opens A's panel: a hopper section with 3 slots, empty (before M379: no hopper at all)
//   2. picks the deadfall in the bag, Leave in the hopper: all 30 wait in A's hopper (the composter is full, eats none)
//   3. harvests bed 1 (armed: spends a dose, 50 -> 40): the hopper refills it at once: charge 50, hopper 20
//   4. opens B's panel: B's hopper is its own, empty
//   5. reload: the save holds A's hopper (20 deadfall) + charge 50; then A's slot clicked = 20 deadfall back in the bag. 0 page errors.
//   npx tsx scripts/m379-hopper-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { benchOf, ROOMS, type Room } from '../src/app/shimmer/open/ather/rooms'
import { aimAt } from './lib/aim.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m379')
mkdirSync(out, { recursive: true })
const A: Room = { id: 'farm-m379a', kind: 'farm', x: -100, z: 100, q: 0, placedAt: 1, doneAt: 2, shell: true }
const B: Room = { id: 'farm-m379b', kind: 'farm', x: -100 + ROOMS.farm.w + 8, z: 100, q: 0, placedAt: 2, doneAt: 3, shell: true }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((a: Room, b: Room) => {
  if (sessionStorage.getItem('m379')) return; sessionStorage.setItem('m379', '1')
  localStorage.setItem('ather:shimmer:birthRune', 'star')
  const slots: unknown[] = Array(32).fill(null)
  slots[0] = { id: 'repeater', n: 1 }; slots[1] = { id: 'waymark', n: 12 }; slots[12] = { id: 'deadfall', n: 30 }
  localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
  localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [b, a], chests: [], pieces: [] }))
  const ready = [{ crop: 'goldleaf', grade: 'D', plantedAt: Date.now() - 48 * 3_600_000, watered: false }, null, null, null, null, null]
  const empty = [null, null, null, null, null, null]
  localStorage.setItem('open.farm.v1', JSON.stringify({ v: 1, farm: { beds: ready, charge: 50 }, starter: true, home: a.id, rooms: { [b.id]: { beds: empty, charge: 0 } } }))
}, A, B)
const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (b) await p.mouse.click(b.x, b.y); await sleep(500); return !!b }
const poll = async (fn: () => Promise<boolean>, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(500) } return false }
const hideCard = () => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => /Click to play|Tap to start|Tap to drive/i.test(d.textContent ?? '')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' }).catch(() => {})
const openPanel = async (r: Room) => {
  if (await p.$('[data-panel="farm"]')) { await p.keyboard.press('Escape'); await sleep(800) }
  const b = benchOf(r)
  for (let t = 0; t < 3; t++) {
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), b.x, b.z - 1.2); await sleep(1500)
    await aimAt(p, b.x, b.z, 0.6)
    await p.keyboard.down('e'); await sleep(1200); await p.keyboard.up('e')
    if (await poll(async () => !!(await p.$('[data-panel="farm"]')), 6000)) return true
  }
  return false
}
const panel = () => p.evaluate(() => {
  const h = document.querySelector('[data-panel="farm"] [data-hopper]')
  return {
    hopper: !!h, hopperN: Number(h?.getAttribute('data-hopper-n') ?? -1),
    slots: [...document.querySelectorAll('[data-panel="farm"] [data-hopper-slot]')].map(e => e.getAttribute('data-hopper-item') ?? ''),
    charge: Number(document.querySelector('[data-panel="farm"] [data-composter]')?.getAttribute('data-compost-charge') ?? -1),
    bed0: document.querySelector('[data-panel="farm"] [data-bed="0"]')?.getAttribute('data-phase') ?? '',
  }
})
const bagDf = async () => (((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]).reduce((t, x) => t + (x?.id === 'deadfall' ? x.n : 0), 0)
const res: Record<string, any> = { url }
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500); await hideCard()

console.log('legs 1-3 (pad A)')
res.openA = await openPanel(A); await sleep(1200)
res.a0 = await panel(); await shot('m379-1-A-empty-hopper')
await click('[data-compost-slot="12"]'); res.leave = await click('[data-act="hopper-in"] button'); await sleep(600)
res.a1 = await panel(); res.bag1 = await bagDf(); await shot('m379-2-A-deadfall-left')
res.harvest = await click('[data-panel="farm"] [data-harvest="0"] button'); await sleep(1000)
res.a2 = await panel(); await shot('m379-3-A-refilled')
console.log('leg 4 (pad B)')
res.openB = await openPanel(B); await sleep(1200)
res.b = await panel()
console.log('leg 5 (reload)')
await p.reload({ waitUntil: 'load', timeout: 180000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2000); await hideCard()
const sv = await read('open.farm.v1')
res.save = { charge: sv?.farm?.charge, hopper: sv?.farm?.hopper ?? null, bHopper: sv?.rooms?.[B.id]?.hopper ?? null }
res.openA2 = await openPanel(A); await sleep(1200)
res.a3 = await panel()
res.take = await click('[data-panel="farm"] [data-hopper-slot="0"]'); await sleep(600)
res.a4 = await panel(); res.bag4 = await bagDf()
console.log(JSON.stringify(res))
const checks: [boolean, string][] = [
  [res.openA === true && res.a0.hopper && res.a0.slots.length === 3 && res.a0.hopperN === 0, `1. A's panel has a hopper, 3 slots, empty (${JSON.stringify(res.a0)})`],
  [res.a0.charge === 50, `1. A's composter starts full (${res.a0.charge}, bed 1 ${res.a0.bed0})`],
  [res.leave === true && res.a1.hopperN === 30 && res.a1.slots[0] === 'deadfall' && res.a1.charge === 50 && res.bag1 === 0, `2. 30 deadfall wait in the hopper, the full composter ate none, bag empty of it (${JSON.stringify(res.a1)}, bag ${res.bag1})`],
  [res.harvest === true && res.a2.charge === 50 && res.a2.hopperN === 20, `3. the harvest spent a dose and the hopper refilled it: charge 50, hopper 20 (${JSON.stringify(res.a2)})`],
  [res.openB === true && res.b.hopper && res.b.hopperN === 0 && res.b.charge === 0, `4. B's hopper is its own, empty (${JSON.stringify(res.b)})`],
  [res.save.charge === 50 && JSON.stringify(res.save.hopper) === JSON.stringify([{ id: 'deadfall', n: 20 }]) && res.save.bHopper === null, `5. the save holds A's hopper, B none (${JSON.stringify(res.save)})`],
  [res.openA2 === true && res.a3.hopperN === 20, `5. after reload A's hopper still shows 20 (${res.a3.hopperN})`],
  [res.take === true && res.a4.hopperN === 0 && res.bag4 === 20, `5. clicking the slot takes the 20 back to the bag (${res.a4.hopperN}, bag ${res.bag4})`],
  [errs.length === 0, `0 page errors ${JSON.stringify(errs)}`],
]
for (const [c, m] of checks) console.log(`${c ? 'PASS' : 'FAIL'} ${m}`)
const pass = checks.every(c => c[0])
console.log(pass ? 'ALL PASS: the Herb Pad composter hopper takes deadfall, refills the composter as a harvest spends it, is per pad, saves, gives back' : 'FAIL')
await br.close(); process.exit(pass ? 0 : 1)
