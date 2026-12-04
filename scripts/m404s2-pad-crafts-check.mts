// BETA M404 s2 (sprites lane on loan, 12-04): THE GLADE PADS CRAFT FOR REAL, behind ?spine=1, on prod at 1280x800.
// (A) ?spine=1, a sent tutorial keeper with an EMPTY bag: at each pad the real prompt + E opens the REAL bench (data-station =
//     the pad's kind) on a VISITING station; the teacher hands the first recipe's inputs once (data-gpad-gift); the keeper crafts
//     it with the real controls (stock from the Pack, pick, Focus, Collect; or Make bait), the output lands in the BAG, and only
//     THEN the signed done line plays (a bare open never fires it). Rinn: the first bait = Yarrow's worn rinstick too. Smith: the
//     station opens with no crash (binding metal = a later row: nothing to craft yet). Herb (since s3): the VISITING
//     FARM opens (data-gpad-visit="farm"; planting -> harvest is scripts/m404s3-herb-pad-check.mts). M404 s5: every opened pad is
//     HEARD (save.heard), the smith too, while smith stays un-used (binding is tier 3). The plot save (open.works) is byte-identical before and after. 0 page errors.
// (B) no flag: no pads.
// (s1 header kept below for the shared helpers)
// (A) ?spine=1, a tutorial keeper Greg has sent (old-flow save, so the spine leaves them in the Glade), no rinstick, a Glowfin
//     in the bag: __gladePads has six pads; each stands beside its teacher's DRAWN figure; standing at each pad the real prompt
//     'E · <Pad>' + the real E opens its panel with the teacher's signed teach line; Use -> the signed done line. The Rinn pad's
//     Use = Yarrow's worn rinstick (scene + stick .1/.2 + toast; quest at its catch step with the stick). Then E on Fennel =
//     Your First Catch (12-03l Step C, every bubble) -> the quest is done, the catch left the bag, the journal says so.
// (B) no flag (?spine=0): no pads, no __gladePads; the live Fennel first talk is checked by scripts/glade-fennel-check.mts.
//   npx tsx scripts/m404s2-pad-crafts-check.mts [--url https://ather.games] [--shots docs/looks/m404-2026-12-04]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { aimAt } from './lib/aim.mts'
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
// the first recipe per pad: what to stock (from the Pack), the job tile, and the product that must land in the bag
const PLAN: Record<string, { stock: string[]; job?: string; bait?: string; out: string; n: number }> = {
  woodwork: { stock: ['goldwood_log'], job: 'goldwood-plank', out: 'goldwood_plank', n: 2 },
  stone: { stock: ['blankstone'], job: 'stone-brick', out: 'stone_brick', n: 3 },
  rinn: { stock: [], bait: 'mast', out: 'bait', n: 2 },
  hearth: { stock: ['shimmerscale', 'shard_salt'], job: 'roast-roast_rinn', out: 'roast_rinn', n: 1 },
}
const KIND: Record<string, string> = { woodwork: 'carpentry', stone: 'stonemason', rinn: 'rinnshop', hearth: 'cooking', smith: 'smith' }
try {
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
  ok(await poll(() => p.evaluate(() => !!(window as any).__gladePads), 30000), 'A0. __gladePads up')
  await sleep(5000)
  const pads = await p.evaluate(() => (window as any).__gladePads.spots()) as Pad[]
  ok(pads.length === 6, `A1. six pads (${pads.map(x => x.pad).join(',')})`)
  const plot0 = await works(p)
  for (const tp of TEACH_PADS) {
    const s = pads.find(x => x.pad === tp.pad); if (!s) { ok(false, `${tp.pad} pad missing`); continue }
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), x = s.x + fx * 2.2, z = s.z + fz * 2.2
    await A(p, 'gladeAt', x, z, Math.atan2(-(s.x - x), -(s.z - z))); await sleep(2500); await aimAt(p, s.x, s.z, 0.5)
    const name = ROOMS[tp.room].name
    ok(await poll(() => p.evaluate((n: string) => document.body.innerText.includes(`E · ${n}`), name), 15000), `A2. ${tp.pad}: the prompt 'E · ${name}'`)
    await p.keyboard.press('KeyE')
    ok(await poll(() => p.evaluate((id: string) => !!document.querySelector(`[data-gpad="${id}"]`), tp.pad), 10000), `A2. ${tp.pad}: E opens it`)
    const said = async () => p.evaluate(() => document.querySelector('[data-gpad-line]')?.textContent ?? '')
    ok((await said()).includes(T(tp.teach)), `A2. ${tp.pad}: the teach line "${T(tp.teach)}"`)
    const plan = PLAN[tp.pad]
    if (KIND[tp.pad]) {
      ok(await poll(() => p.evaluate((k: string) => !!document.querySelector(`[data-station="${k}"]`) && !!document.querySelector('[data-panel="station-store"], [data-room-store]'), KIND[tp.pad]), 8000), `A3. ${tp.pad}: the REAL ${KIND[tp.pad]} bench opens (visiting)`)
    }
    if (plan) {
      const gift = await p.evaluate(() => document.querySelector('[data-gpad-gift]')?.textContent ?? '')
      const has = await Promise.all([...plan.stock, ...(plan.bait ? [plan.bait] : [])].map(id => bagN(p, id)))
      ok(!!gift && has.every(n => n >= 1), `A3. ${tp.pad}: ${tp.at} hands the inputs ("${gift}")`)
      await shot(p, `pad-${tp.pad}-a-open`)
      ok(!(await said()).includes(T(tp.done)), `A3. ${tp.pad}: no done line on a bare open`)
      const before = await bagN(p, plan.out)
      if (plan.bait) {
        ok(await clickSel(p, `[data-bait-from="${plan.bait}"] button`), `A4. ${tp.pad}: Make bait`)
      } else {
        for (const id of plan.stock) { ok(await clickSel(p, `[data-src-list="pack"] [data-src-item="${id}"] [data-move="1"]`), `A4. ${tp.pad}: +1 ${id} from the Pack into the store`); await sleep(400) }
        ok(await clickSel(p, `[data-job-pick="${plan.job}"]`), `A4. ${tp.pad}: pick ${plan.job}`); await sleep(300)
        await clickSel(p, '[data-qty="1"]'); await sleep(200)
        ok(await clickSel(p, '[data-act="focus"] button'), `A4. ${tp.pad}: Focus 1`)
        await sleep(1500); await shot(p, `pad-${tp.pad}-b-crafting`)
        ok(await poll(() => p.evaluate((o: string) => !!document.querySelector(`[data-out-item="${o}"]`), plan.out), 60000), `A4. ${tp.pad}: the run lands ${plan.out} in Done`)
        ok(await clickSel(p, '[data-act="collect-all"] button'), `A4. ${tp.pad}: Collect all`)
      }
      ok(await poll(async () => (await bagN(p, plan.out)) - before >= plan.n, 8000), `A5. ${tp.pad}: ${plan.n} ${plan.out} in the bag (${before} -> ${await bagN(p, plan.out)})`)
      ok(await poll(async () => (await said()).includes(T(tp.done)), 8000), `A5. ${tp.pad}: the first craft -> the done line "${T(tp.done)}"`)
      if (tp.pad === 'rinn') {
        const ex = await p.evaluate(() => [...document.querySelectorAll('[data-gpad-extra]')].map(e => e.getAttribute('data-gpad-extra')))
        ok(['yarrow.t4.stick.scene', 'yarrow.t4.stick.1', 'yarrow.t4.stick.2', 'rinstick.t1.toast'].every(i => ex.includes(i)), `A5. Yarrow hands the worn rinstick (${ex.join(' ')})`)
        const q = await p.evaluate(() => (window as any).__rinquest?.quest())
        ok(q?.state === 'active' && q?.step === CATCH_STEP && q?.stick === true, `A5. Your First Catch at its catch step with the stick (${JSON.stringify(q)})`)
      }
      await shot(p, `pad-${tp.pad}-c-done`)
    } else if (tp.pad === 'smith') {
      ok(await p.evaluate(() => !!document.querySelector('[data-edges]')), 'A3. smith: the Smithy bench, its Edges tab (binding metal = a later row)')
      await shot(p, 'pad-smith-a-open')
    } else {   // herb: the s3 visiting farm (its bed + Tess's seed; the full grow is the s3 check)
      ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-gpad="herb"][data-gpad-visit="farm"] [data-pad-bed]')), 8000), `A3. ${tp.pad}: the visiting farm opens with its bed (s3)`)
      await shot(p, `pad-${tp.pad}-a-farm`)
    }
    await p.keyboard.press('Escape'); await sleep(300)
    if (await p.$('[data-gpad]')) { await p.mouse.click(6, 400); await sleep(400) }
    if (await p.$('[data-gpad]')) await p.evaluate(() => { for (const b of document.querySelectorAll('button')) if (b.textContent?.trim() === 'Close') { (b as HTMLElement).click(); return } })
    await sleep(600)
    ok(!(await p.$('[data-gpad]')), `A6. ${tp.pad}: the panel closes`)
  }
  ok((await works(p)) === plot0, 'A7. the plot save (open.works) is byte-identical: no plot write')
  const used = await p.evaluate(() => (window as any).__gladePads.used()) as string[]
  ok(['woodwork', 'stone', 'rinn', 'hearth'].every(u => used.includes(u)) && !used.includes('smith') && !used.includes('herb'), `A7. done saved for the four crafted pads, not the smith / unharvested herb (${used.join(',')})`)
  const heard = await p.evaluate(() => (window as any).__gladePads.save().heard ?? []) as string[]
  ok(TEACH_PADS.every(t => heard.includes(t.pad)), `A7. s5: every opened pad heard, Otto's too (${heard.join(',')})`)
  // re-open the woodwork pad: no second hand-out, the done line stays
  {
    const s = pads.find(x => x.pad === 'woodwork')!, x = s.x + Math.sin(s.yaw) * 2.2, z = s.z + Math.cos(s.yaw) * 2.2
    await A(p, 'gladeAt', x, z, Math.atan2(-(s.x - x), -(s.z - z))); await sleep(2500); await aimAt(p, s.x, s.z, 0.5)
    await p.keyboard.press('KeyE')
    ok(await poll(() => p.evaluate(() => !!document.querySelector('[data-gpad="woodwork"]')), 10000), 'A8. woodwork re-opens')
    ok(!(await p.$('[data-gpad-gift]')), 'A8. Hazel hands the log only once')
    await p.keyboard.press('Escape'); await sleep(300); if (await p.$('[data-gpad]')) await p.mouse.click(6, 400)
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
