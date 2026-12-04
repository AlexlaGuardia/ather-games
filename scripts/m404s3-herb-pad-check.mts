// BETA M404 s3 (sprites lane on loan, 12-04): THE HERB PAD IS A VISITING FARM, behind ?spine=1, on prod at 1280x800.
// (A) ?spine=1, a sent tutorial keeper with an EMPTY bag and a seeded HOME farm save (a growing Ather Wheat bed): E at the Herb
//     pad opens the pad's own one-bed farm (data-gpad-visit="farm"), Tess's teach line, Tess hands ONE goldleaf seed; Plant ->
//     it grows (the 20 s tutorial shortcut, spine only) -> Harvest: 1 Goldleaf + seeds in the BAG, Mallow's done line. Re-open:
//     no second seed. The home farm save + plot works/water keys are byte-identical. 0 page errors.
// (B) no flag: no pads.
//   npx tsx scripts/m404s3-herb-pad-check.mts [--url https://ather.games] [--shots docs/looks/m404-s3-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { aimAt } from './lib/aim.mts'
import { PAD_LINES } from '../src/app/shimmer/open/ather/glade-teach-pads'
import { SLOTS } from '../src/app/shimmer/open/shared/inventory'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', '')
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const A = (p: Page, fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args)
const T = (id: string) => PAD_LINES[id].text
const _tapText = async (p: Page, text: string) => {
  const box = await p.evaluate((t: string) => {
    for (const e of document.querySelectorAll<HTMLElement>('[data-talk-option]')) {
      if ((e.textContent ?? '').replace(/^\s*›\s*/, '').trim() !== t) continue
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    return null
  }, text)
  if (!box) return false
  await p.mouse.click(box.x, box.y); return true
}
type Pl = { id: string; x: number; z: number; yaw: number }
type Pad = { pad: string; x: number; z: number; yaw: number }
const SENT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'bonn', 'tess'], gifts: ['grimoire', 'spike', 'pruner', 'seeds'], b2: 'none', baitDay: null }
const slots: unknown[] = Array(SLOTS).fill(null)
const INV = { v: 1, slots, gifts: ['bait1'] }
const shot = (p: Page, n: string) => shots ? p.screenshot({ path: `${shots}/${n}.jpg`, type: 'jpeg', quality: 85 }) : Promise.resolve()
const bagN = (p: Page, id: string) => p.evaluate((i: string) => (JSON.parse(localStorage.getItem('open.inv.v1') ?? '{"slots":[]}').slots as ({ id: string; n: number } | null)[]).reduce((a, s) => a + (s?.id === i ? s.n : 0), 0), id)
const works = (p: Page) => p.evaluate(() => Object.keys(localStorage).filter(k => /works/.test(k)).sort().map(k => `${k}=${localStorage.getItem(k)}`).join('\n'))
const clickSel = async (p: Page, sel: string) => { const h = await p.$(sel); if (!h) return false; await h.click(); return true }

const HOME_FARM = JSON.stringify({ v: 1, farm: { beds: [{ crop: 'ather_wheat', grade: 'D', plantedAt: 1700000000000, watered: false }, null, null, null, null, null], charge: 3 }, starter: true })
const farmKeys = (p: Page) => p.evaluate(() => Object.keys(localStorage).filter(k => /farm|works|water/.test(k) && !/gladepads/.test(k)).sort().map(k => `${k}=${localStorage.getItem(k)}`).join('\n'))
const T0 = Date.now()
try {
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((t: string, inv: string, farm: string) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('open.tutorial.v1', t); localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'none', step: 0 })); localStorage.setItem('open.inv.v1', inv); localStorage.setItem('open.farm.v1', farm) }
  }, JSON.stringify(SENT), JSON.stringify(INV), HOME_FARM)
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2000)
  if ((await A(p, 'zone')) !== 'glade') await A(p, 'travel', { kind: 'glade' })
  ok(await poll(async () => (await A(p, 'zone')) === 'glade', 60000), `A0. in the Glade (zone ${await A(p, 'zone')})`)
  ok(await poll(() => p.evaluate(() => !!(window as any).__gladePads), 30000), 'A0. __gladePads up')
  await sleep(5000)
  const home0 = await farmKeys(p)
  ok(home0.includes('open.farm.v1=') && home0.includes('1700000000000'), 'A0. the seeded home farm save is there')
  const pads = await p.evaluate(() => (window as any).__gladePads.spots()) as Pad[]
  const s = pads.find(x => x.pad === 'herb')!
  ok(!!s, 'A1. the Herb pad stands')
  const open = async () => {
    const x = s.x + Math.sin(s.yaw) * 2.2, z = s.z + Math.cos(s.yaw) * 2.2
    await A(p, 'gladeAt', x, z, Math.atan2(-(s.x - x), -(s.z - z))); await sleep(2500); await aimAt(p, s.x, s.z, 0.5)
    ok(await poll(() => p.evaluate(() => document.body.innerText.includes('E · Herb Pad')), 15000), "A2. the prompt 'E · Herb Pad'")
    await p.keyboard.press('KeyE')
    return poll(() => p.evaluate(() => !!document.querySelector('[data-gpad="herb"][data-gpad-visit="farm"]')), 10000)
  }
  const close = async () => { await p.keyboard.press('Escape'); await sleep(300); if (await p.$('[data-gpad]')) await p.evaluate(() => { for (const b of document.querySelectorAll('button')) if (b.textContent?.trim() === 'Close') { (b as HTMLElement).click(); return } }); await sleep(500) }
  const said = () => p.evaluate(() => document.querySelector('[data-gpad-line]')?.textContent ?? '')
  const bed = () => p.evaluate(() => document.querySelector('[data-pad-bed]')?.getAttribute('data-pad-bed') ?? '')
  ok(await open(), 'A2. E opens the Herb pad as a VISITING farm (not the lesson tap, not the plot FarmPanel)')
  ok(!(await p.$('[data-act="gpad-use"]')) && !(await p.$('[data-panel="farm"]')), 'A2. no lesson Use button, no plot farm panel')
  ok((await said()).includes(T('tess.b1.teach')), `A2. Tess's teach line (${await said()})`)
  const gift = await p.evaluate(() => document.querySelector('[data-gpad-gift]')?.textContent ?? '')
  ok(!!gift && (await bagN(p, 'seed:goldleaf:D')) === 1, `A3. Tess hands one seed ("${gift}")`)
  ok((await bed()) === 'empty', 'A3. the pad bed is empty')
  await shot(p, 'herb-a-open')
  ok(await clickSel(p, '[data-act="gpad-plant"][data-seed="seed:goldleaf:D"] button'), 'A4. Plant the goldleaf seed')
  ok(await poll(async () => (await bed()) === '0', 5000) && (await bagN(p, 'seed:goldleaf:D')) === 0, 'A4. planted (phase 0), the seed left the bag')
  ok(!(await said()).includes(T('mallow.b1.done')), 'A4. no done line on planting')
  await sleep(11000); ok(['1', '2'].includes(await bed()), `A5. it grows (phase ${await bed()})`); await shot(p, 'herb-b-growing')
  ok(await poll(async () => (await bed()) === '3', 20000), 'A5. ready within the 20 s lesson time')
  await shot(p, 'herb-c-ready')
  ok(await clickSel(p, '[data-act="gpad-harvest"] button'), 'A6. Harvest')
  ok(await poll(async () => (await bagN(p, 'crop:goldleaf:D')) === 1, 5000), `A6. 1 Goldleaf in the bag (+${await bagN(p, 'seed:goldleaf:D')} seeds back)`)
  ok(await poll(async () => (await said()).includes(T('mallow.b1.done')), 5000), `A6. Mallow's done line "${T('mallow.b1.done')}"`)
  ok((await bed()) === 'empty', 'A6. the bed is empty again')
  await shot(p, 'herb-d-done')
  const sv = await p.evaluate(() => (window as any).__gladePads.save())
  ok(sv.used.includes('herb') && sv.handed.includes('herb') && !!sv.fm?.herb, `A7. the pad save keeps used/handed/fm.herb (${JSON.stringify(sv.fm)})`)
  await close()
  ok(!(await p.$('[data-gpad]')), 'A7. the panel closes')
  ok(await open(), 'A8. re-open')
  ok(!(await p.$('[data-gpad-gift]')) && (await said()).includes(T('mallow.b1.done')), 'A8. no second seed, the done line stays')
  await close()
  ok((await farmKeys(p)) === home0, 'A9. the home farm save (open.farm.v1) + plot works/water keys are byte-identical')
  // ── (B) no flag ──
  const q2 = await (await br.createBrowserContext()).newPage()
  await q2.setViewport({ width: 1280, height: 800 })
  q2.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await q2.evaluateOnNewDocument('window.__name = (f) => f')
  await q2.evaluateOnNewDocument((t: string) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('open.tutorial.v1', t) } }, JSON.stringify(SENT))
  await q2.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await q2.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2000)
  if ((await A(q2, 'zone')) !== 'glade') await A(q2, 'travel', { kind: 'glade' })
  ok(await poll(async () => (await A(q2, 'zone')) === 'glade', 60000), 'B0. no flag: in the Glade')
  await sleep(6000)
  ok(!(await q2.evaluate(() => !!(window as any).__gladePads)), 'B1. no flag: no pads')
  await shot(q2, 'no-flag-glade')
} catch (e) { ok(false, `crashed: ${String(e).slice(0, 300)}`) }
void T0
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'ALL PASS')
process.exit(fails ? 1 : 0)
