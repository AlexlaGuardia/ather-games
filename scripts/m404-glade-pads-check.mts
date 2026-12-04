// BETA M404 s1 (sprites lane on loan, 12-04): THE GLADE PADS, behind ?spine=1, played on prod at 1280x800.
// (A) ?spine=1, a tutorial keeper Greg has sent (old-flow save, so the spine leaves them in the Glade), no rinstick, a Glowfin
//     in the bag: __gladePads has six pads; each stands beside its teacher's DRAWN figure; standing at each pad the real prompt
//     'E · <Pad>' + the real E opens its panel with the teacher's signed teach line; Use -> the signed done line. The Rinn pad's
//     Use = Yarrow's worn rinstick (scene + stick .1/.2 + toast; quest at its catch step with the stick). Then E on Fennel =
//     Your First Catch (12-03l Step C, every bubble) -> the quest is done, the catch left the bag, the journal says so.
// (B) no flag (?spine=0): no pads, no __gladePads; the live Fennel first talk is checked by scripts/glade-fennel-check.mts.
//   npx tsx scripts/m404-glade-pads-check.mts [--url https://ather.games] [--shots docs/looks/m404-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { aimAt } from './lib/aim.mts'
import { ANSWERS } from '../src/app/shimmer/open/ather/greg-talk'
import { fennelBye } from '../src/app/shimmer/open/ather/glade-fennel-talk'
import { TEACH_PADS, PAD_LINES, CATCH_STEP } from '../src/app/shimmer/open/ather/glade-teach-pads'
import { ROOMS } from '../src/app/shimmer/open/ather/rooms'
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
const tapText = async (p: Page, text: string) => {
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
const slots: unknown[] = Array(SLOTS).fill(null); slots[0] = { id: 'glowfin', n: 1 }
const INV = { v: 1, slots, gifts: ['bait1'] }
const shot = (p: Page, n: string) => shots ? p.screenshot({ path: `${shots}/${n}.jpg`, type: 'jpeg', quality: 85 }) : Promise.resolve()
try {
  // ── (A) the flag ──
  const p = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((t: string, inv: string) => {
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('open.tutorial.v1', t); localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'none', step: 0 })); localStorage.setItem('open.inv.v1', inv) }
  }, JSON.stringify(SENT), JSON.stringify(INV))
  await p.goto(`${url}/shimmer/open/ather?spine=1&hour=13`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2000)
  if ((await A(p, 'zone')) !== 'glade') await A(p, 'travel', { kind: 'glade' })
  ok(await poll(async () => (await A(p, 'zone')) === 'glade', 60000), `A0. in the Glade (zone ${await A(p, 'zone')})`)
  ok(await poll(() => p.evaluate(() => !!(window as any).__gladePads && !!(window as any).__glade?.folk), 30000), 'A0. __gladePads + __glade.folk up')
  await sleep(5000)   // the lots' blueprints land and move the folk to their doors
  const pads = await p.evaluate(() => (window as any).__gladePads.spots()) as Pad[]
  ok(pads.length === 6, `A1. six pads (${pads.map(x => x.pad).join(',')})`)
  const folk = await p.evaluate(() => (window as any).__glade.folk) as Pl[]
  const friends = await p.evaluate(() => (window as any).__glade?.friends ?? null) as Pl[] | null
  for (const tp of TEACH_PADS) {
    const s = pads.find(x => x.pad === tp.pad); if (!s) { ok(false, `A1. ${tp.pad} pad missing`); continue }
    const fig = folk.find(f => f.id === `moonwell:${tp.at}`) ?? friends?.find(f => f.id === tp.at) ?? null
    if (fig) ok(Math.hypot(fig.x - s.x, fig.z - s.z) < 4.5, `A1. ${tp.pad} pad ${Math.hypot(fig.x - s.x, fig.z - s.z).toFixed(1)} m from ${tp.at}'s drawn figure`)
    else console.log(`   (${tp.at}: no drawn-figure probe; pad at ${s.x.toFixed(1)},${s.z.toFixed(1)})`)
  }
  const q0 = await p.evaluate(() => (window as any).__rinquest?.quest())
  ok(q0?.state === 'none' && !q0?.stick, `A1. no rinstick yet (${JSON.stringify(q0)})`)
  for (const tp of TEACH_PADS) {
    const s = pads.find(x => x.pad === tp.pad); if (!s) continue
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), x = s.x + fx * 2.2, z = s.z + fz * 2.2
    await A(p, 'gladeAt', x, z, Math.atan2(-(s.x - x), -(s.z - z))); await sleep(2500); await aimAt(p, s.x, s.z, 0.5)
    const name = ROOMS[tp.room].name
    ok(await poll(() => p.evaluate((n: string) => document.body.innerText.includes(`E · ${n}`), name), 15000), `A2. ${tp.pad}: the prompt 'E · ${name}'`)
    await p.keyboard.press('KeyE')
    ok(await poll(() => p.evaluate((id: string) => !!document.querySelector(`[data-gpad="${id}"]`), tp.pad), 10000), `A2. ${tp.pad}: E opens its panel`)
    const said = async () => p.evaluate(() => document.querySelector('[data-gpad-line]')?.textContent ?? '')
    ok((await said()).includes(T(tp.teach)), `A2. ${tp.pad}: ${tp.at}'s teach line "${T(tp.teach)}"`)
    await shot(p, `pad-${tp.pad}-a-teach`)
    await p.click('[data-act="gpad-use"] button')
    ok(await poll(async () => (await said()).includes(T(tp.done)), 5000), `A3. ${tp.pad}: Use -> the done line "${T(tp.done)}"`)
    if (tp.pad === 'rinn') {
      const ex = await p.evaluate(() => [...document.querySelectorAll('[data-gpad-extra]')].map(e => e.getAttribute('data-gpad-extra')))
      ok(['yarrow.t4.stick.scene', 'yarrow.t4.stick.1', 'yarrow.t4.stick.2', 'rinstick.t1.toast'].every(i => ex.includes(i)), `A4. Yarrow hands the worn rinstick (${ex.join(' ')})`)
      const q = await p.evaluate(() => (window as any).__rinquest?.quest())
      ok(q?.state === 'active' && q?.step === CATCH_STEP && q?.stick === true, `A4. the quest stands at its catch step with the stick (${JSON.stringify(q)})`)
      const j = await p.evaluate(() => (window as any).__rinquest?.journal())
      ok(j?.some((e: { title: string; struck: boolean }) => e.title === 'Your First Catch' && !e.struck), `A4. journal: Your First Catch open (${JSON.stringify(j)})`)
    }
    await shot(p, `pad-${tp.pad}-b-used`)
    await p.evaluate(() => { for (const b of document.querySelectorAll('button')) if (b.textContent?.trim() === 'Close') { (b as HTMLElement).click(); return } })
    await sleep(600)
  }
  const used = await p.evaluate(() => (window as any).__gladePads.used()) as string[]
  ok(used.length === 6, `A3. all six pads used, saved (${used.join(',')})`)
  // Your First Catch at Fennel
  const fen = (await p.evaluate(() => (window as any).__glade.folk) as Pl[]).find(f => f.id === 'moonwell:fennel')
  ok(!!fen, 'A5. Fennel in the Glade')
  if (fen) {
    const x = fen.x + Math.sin(fen.yaw) * 1.8, z = fen.z + Math.cos(fen.yaw) * 1.8
    await A(p, 'gladeAt', x, z, Math.atan2(-(fen.x - x), -(fen.z - z))); await sleep(2500); await aimAt(p, fen.x, fen.z, 0.6)
    ok(await poll(() => p.evaluate(() => /E · talk to Fennel/.test(document.body.innerText)), 15000), "A5. the prompt 'E · talk to Fennel'")
    await p.keyboard.press('KeyE')
    const body = () => p.evaluate(() => document.body.innerText)
    const steps: [string, string][] = [['fennel.rinstick.close.1', ANSWERS.more], ['fennel.rinstick.close.2', 'Thank you.'], ['fennel.rinstick.close.thanks', '(leave)'], ['fennel.rinstick.close.leave', fennelBye]]
    let seen = 0
    for (const [id, ans] of steps) {
      if (await poll(async () => (await body()).includes(T(id)), 10000)) seen++; else console.log(`   missing bubble ${id}`)
      if (id === 'fennel.rinstick.close.1') { ok((await body()).includes(T('fennel.rinstick.close.scene')), 'A5. the scene box'); await shot(p, 'first-catch-fennel') }
      await tapText(p, ans); await sleep(700)
    }
    ok(seen === 4, `A5. Fennel's Step C, every bubble (${seen}/4)`)
    const q = await p.evaluate(() => (window as any).__rinquest?.quest())
    ok(q?.state === 'done', `A6. Your First Catch done (${JSON.stringify(q)})`)
    const inv = await p.evaluate(() => JSON.parse(localStorage.getItem('open.inv.v1') ?? '{"slots":[]}').slots) as ({ id: string } | null)[]
    ok(!inv.some(s => s?.id === 'glowfin'), 'A6. Fennel took the catch')
    const j = await p.evaluate(() => (window as any).__rinquest?.journal())
    ok(j?.some((e: { title: string; struck: boolean }) => e.title === 'Your First Catch' && e.struck), `A6. journal: struck (${JSON.stringify(j)})`)
  }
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
ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'ALL PASS')
process.exit(fails ? 1 : 0)
