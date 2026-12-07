// ── M445 city triage (world-citytriage 12-07): what a PUBLIC keeper sees standing on Brightstead's painted streets ───────────
// Alex 12-07: "the city isnt here for me.. the map shows the outlines and the districts but i have a bare meadow with nodes".
// A fresh public keeper: born -> Glade gate -> the Wilds (v2) -> stands on a fully painted street block by Brightstead's plaza
// (-510,125 inside the city ring + 470,-905 at the old road hub; each a 20 m box with 100/100 path cells in the PUBLISHED ather2 layer). Shot A = default ground (what Alex sees),
// then the same spot under ?ground2=comic (the only ground that reads the World Builder's paint layer, M367).
// Records __groundPaint (set only on the comic ground) per leg. Exit 0 = both legs shot; this is a reading, not a pass/fail gate.
// M445 comic default (Alex 12-07 ruling): --after 1 shoots the AFTER pair instead: d-optout (?ground2=0, the old tiles) then
// c-after-default (the BARE url) and ASSERTS: bare url plaza has __groundComic mode 0 + __groundPaint on with cells > 0 (paved
// streets for a public keeper, no param); ?ground2=0 has neither. Exit 1 on a miss. Before pair = a-default-ground + b-ground2-comic.
//   npx tsx scripts/m445-city-shot.mts [--url https://ather.games] [--out docs/looks/m445-city-2026-12-07]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { gateToWilds } from './lib/glade-gate.mts'
import { gladeAtVeil, veilDown } from './lib/veil.mts'
import { passBirthKit } from './lib/birth-kit.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m445-city-2026-12-07'), AFTER = flag('--after', '0') === '1'
const fails: string[] = []
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails.push(m) }
const seen: Record<string, any> = {}
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const b = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage()
await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []
p.on('pageerror', e => errs.push(String(e).slice(0, 120)))
const A = (k: string, ...a: any[]) => p.evaluate((k: string, a: any[]) => (window as any).__ather[k](...a), k, a)
const zone = () => p.evaluate(() => (window as any).__ather?.zone?.())
const hideCard = () => p.evaluate(() => { for (const d of document.querySelectorAll('div')) if (d.textContent === 'Ather · your plot and the Wilds') (d.parentElement!.parentElement as HTMLElement).style.display = 'none' })

async function load(q: string) {
  await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0${q}`, { waitUntil: 'load', timeout: 180000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 })
  await sleep(2000)
}
async function toWilds() {
  for (let t = 0; t < 90000 && !(await p.evaluate(() => ['glade', 'wilds'].includes((window as any).__ather.zone()) || !!document.querySelector('[data-panel="birth"]') || !!document.querySelector('[data-creator-done]'))); t += 500) await sleep(500)
  if (await zone() === 'wilds') return
  if (await p.evaluate(() => !!document.querySelector('[data-panel="birth"]'))) {
    const box = await p.evaluate(() => { let best: DOMRect | null = null, area = Infinity
      for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) { const t = (e.innerText ?? '').trim(); if (!t || !/^BE BORN/i.test(t) || t.length > 40) continue
        const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue; if (r.width * r.height < area) { area = r.width * r.height; best = r } }
      return best && { x: best.x + best.width / 2, y: best.y + best.height / 2 } })
    if (box) await p.mouse.click(box.x, box.y)
  }
  for (let t = 0; t < 45000 && await zone() !== 'glade'; t += 500) { await p.evaluate(() => document.querySelector<HTMLElement>('[data-creator-done]')?.click()).then(() => passBirthKit(p, 0)); await sleep(500) }
  await p.waitForFunction(() => (window as any).__ather.zone() === 'glade', { timeout: 60000 })
  const gate = { x: -212, z: 212 }, sx = gate.x + 2.4, sz = gate.z - 0.4
  await gladeAtVeil(p, A, sx, sz, Math.atan2(-(gate.x - sx), -(gate.z - sz)), 1500)
  await p.waitForFunction(() => /E · the gate/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await veilDown(p); await p.keyboard.press('KeyE'); console.log('gate:', await gateToWilds(p))
  await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds', { timeout: 120000 })
}
async function leg(tag: string, q: string) {
  await load(q); await toWilds()
  for (const s of SPOTS) {
    await A('tp', s.x, s.z, 0)   // yaw 0 faces -z: looking down a fully painted 20 m street block 25-35 m ahead
    await sleep(25000)           // let the tiles round the spot stream in (frame-starved swiftshader: generous)
    const info = await p.evaluate((x: number, z: number) => ({ gp: (window as any).__groundPaint ?? null, comic: (window as any).__groundComic ? { mode: (window as any).__groundComic.mode } : null, zone: (window as any).__ather.zone(), owner: (() => { try { return (window as any).__ather.ownerAt?.(x, z) ?? null } catch { return 'n/a' } })() }), s.x, s.z)
    console.log(`leg ${tag} ${s.tag}:`, JSON.stringify(info)); seen[`${tag}-${s.tag}`] = info
    await hideCard(); await p.screenshot({ path: `${out}/${tag}-${s.tag}.png` })
  }
}
// in Brightstead's ring (-655,-150 r 1100), by the plaza / district C; and the old road hub at (450,-950) where Alex's paint starts
const SPOTS = [{ tag: 'plaza', x: -510, z: 125 }, { tag: 'hub', x: 470, z: -905 }]
// comic first: the fresh keeper's 'Who are you?' card covers the first leg's shots (run 1207-215904); the default leg then reloads a made keeper
if (!AFTER) {
  await leg('b-ground2-comic', '&ground2=comic')
  await leg('a-default-ground', '')
} else {
  await leg('d-optout', '&ground2=0')
  await leg('c-after-default', '')
  const d = seen['c-after-default-plaza'], o = seen['d-optout-plaza']
  ok(d?.comic?.mode === 0, `bare url plaza: comic ground is the default (mode ${d?.comic?.mode})`)
  ok(d?.gp?.on === 1 && d?.gp?.cells > 0, `bare url plaza: __groundPaint on, ${d?.gp?.cells} painted cells (paved streets)`)
  ok(o?.comic == null && o?.gp == null, `?ground2=0 plaza: old tiles, no comic + no paint (${JSON.stringify(o?.comic)} ${JSON.stringify(o?.gp)})`)
  ok(errs.length === 0, `0 page errors (${errs.length})`)
  console.log(`m445-city-shot after: ${fails.length ? 'FAIL ' + fails.length : 'ALL PASS'}`)
}
console.log('page errors', errs.length, errs.slice(0, 3).join(' | '))
await b.close()
process.exit(fails.length ? 1 : 0)
