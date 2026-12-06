// Check (BETA M369, Alex 12-02 21:27Z): on prod, the Ather's Wilds at 1280x800, fresh anonymous contexts, real keys / mouse.
//   A. OPTION A (Alex 12-03 11:4x, the play3d math; replaced B): against the hands-free walker (stowed, the baseline), a drawn
//      Repeater moves x its hipMove (0.88) and in the sights x its adsMove (0.60); cut [enchant] (Handling +) the sights number is
//      the ARMED adsMove (x1.10 the row's, as play3d's sigil table), the hip unchanged.
//   E. CONTINENT: on foot in the Passage gun shop, a drawn Repeater = baseline x 0.88; a rack Lance in hand = baseline x its
//      hipMove (0.70), and aimed (the range's sights) x its adsMove (0.42).
//   B. RUN POSE: holding W to a sprint drops the gun to the low ready (__fpGun.run() > 0.9; look shot); right-click (aim) while still
//      sprinting snaps it up (< 0.1 within 1.2 s wall: one or two frames at the edesk's ~3 fps); stopping eases it back to 0.
//   C. LANCE BOLT ACTION: the drawn Lance's clip is 1; a click fires ONE round and starts the reload at once (ammo 0, reloading);
//      a second click mid-bolt fires nothing; after the bolt cycle ammo is 1 and the next click fires again.
//   D. 0 page errors.
//   npx tsx scripts/m369-check.mts [--url https://ather.games] [--out dir]   (prod: tools/edesk-check.sh scripts/m369-check.mts)
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { RANGE_GUNS } from '../src/app/shimmer/open/shared/gunplay'
import { gunWalkMult } from '../src/app/shimmer/open/shared/gun-sigil'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m369')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '  ok  ' : '  FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const VESSELS = [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }]
const lo = (guns: string[], fit: Record<string, { sigil: string[] }> = {}) => ({ v: 1, guns, primary: guns[0], secondary: guns[1] ?? null, kael: true, vessels: VESSELS, tactical: 'starter-bracelet', signature: 'starter-glove', fit })
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const poll = async (fn: () => Promise<boolean>, ms = 10000, step = 150) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }

async function open(loadout: object): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((l: string) => { if (sessionStorage.getItem('m369')) return; sessionStorage.setItem('m369', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.loadout.v1', l) }, JSON.stringify(loadout))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat && !!(window as any).__fpGun, { timeout: 240000 }); await sleep(4000)
  await p.mouse.click(640, 400); await sleep(800)
  return p
}
const draw = async (p: Page, id: string) => {
  await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR')
  return poll(async () => await p.evaluate((id) => { const a = (window as any).__ather; return a.stance().kind === 'weapon' && a.combat().gun.id === id && (window as any).__fpGun.shown() }, id), 15000)
}
const speed = (p: Page) => p.evaluate(() => (window as any).__ather.speedMult() as number)
const ads = (p: Page) => p.evaluate(() => (window as any).__fpGun.ads() as number)
const run = (p: Page) => p.evaluate(() => { const g = (window as any).__fpGun; return typeof g.run === 'function' ? g.run() as number : NaN })

try {
  // ── A. option A: hip x hipMove, sights x adsMove, Handling moves the sights ──
  const rep = RANGE_GUNS.find(g => g.id === 'repeater')!
  const want = { enchant: gunWalkMult(lo(['repeater'], { repeater: { sigil: ['enchant'] } }) as never, 'repeater', true, 'star'), none: rep.adsMove }
  ok(want.enchant / rep.adsMove > 1.05, `expected: Enchant sights x${want.enchant.toFixed(4)} (row adsMove ${rep.adsMove}, hipMove ${rep.hipMove})`)
  const ratios: Record<string, number> = {}
  for (const [tag, fit] of [['enchant', { repeater: { sigil: ['enchant'] } }], ['none', {}]] as const) {
    const p = await open(lo(['repeater'], fit))
    const st0 = await p.evaluate(() => (window as any).__ather.stance().kind as string), base = await speed(p)
    ok(st0 === 'stowed', `${tag}: hands free first (${st0}, speedMult ${base.toFixed(4)})`)
    ok(await draw(p, 'repeater'), `${tag}: the Repeater is drawn`)
    await sleep(600); const hip = await speed(p)
    await p.mouse.down({ button: 'right' })
    const inSights = await poll(async () => (await ads(p)) > 0.95, 5000); await sleep(300)
    const aimed = await speed(p), a = await ads(p)
    await p.mouse.up({ button: 'right' })
    ratios[tag] = aimed / base
    ok(inSights, `${tag}: in the sights (ads ${a.toFixed(2)})`)
    console.log(`     ${tag}: speedMult hands free ${base.toFixed(4)} -> hip ${hip.toFixed(4)} (x${(hip / base).toFixed(4)}) -> sights ${aimed.toFixed(4)} (x${ratios[tag].toFixed(4)})`)
    ok(Math.abs(hip / base - rep.hipMove) < 1e-6, `A1 ${tag}: drawn at the hip x${(hip / base).toFixed(4)} = hipMove ${rep.hipMove} (${Math.round(100 - 100 * hip / base)}% slower)`)
    ok(Math.abs(ratios[tag] - want[tag]) < 1e-6, `A2 ${tag}: in the sights x${ratios[tag].toFixed(4)} = adsMove x${want[tag].toFixed(4)} (${Math.round(100 - 100 * ratios[tag])}% slower)`)
    if (tag === 'none') {
      // ── B. the run pose (same page, no sigil) ──
      await sleep(600)
      ok((await run(p)) === 0, `B0 standing: the normal hold (run ${await run(p)})`)
      await p.keyboard.down('KeyW')
      const low = await poll(async () => (await run(p)) > 0.9, 5000, 100)
      await sleep(250)
      const r1 = await run(p)
      ok(low, `B1 sprinting: the low ready (run ${r1.toFixed(2)})`)
      await p.screenshot({ path: `${out}/m369-run-pose.jpg`, type: 'jpeg', quality: 82 })
      await p.mouse.down({ button: 'right' })
      const t0 = Date.now(); const up = await poll(async () => (await run(p)) < 0.1, 2000, 40); const ms = Date.now() - t0
      ok(up && ms < 1200, `B2 aim mid-sprint: back up (run ${(await run(p)).toFixed(2)} after ${ms} ms)`)
      await p.screenshot({ path: `${out}/m369-run-aim.jpg`, type: 'jpeg', quality: 82 })
      await p.mouse.up({ button: 'right' })
      await poll(async () => (await run(p)) > 0.9, 3000, 100)
      await p.keyboard.up('KeyW')
      ok(await poll(async () => (await run(p)) === 0, 3000, 100), `B3 stopped: eased back to the hold (run ${await run(p)})`)
    }
    await p.close()
  }
  ok(ratios.enchant - ratios.none > 0.03, `A3 the Handling rune moves the aimed walker: x${ratios.enchant?.toFixed(4)} vs x${ratios.none?.toFixed(4)}`)

  // ── E. the continent walker (on foot in the Passage gun shop) ──
  {
    const lance = RANGE_GUNS.find(g => g.id === 'lance')!
    const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument((l: string) => { if (sessionStorage.getItem('m369c')) return; sessionStorage.setItem('m369c', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.loadout.v1', l) }, JSON.stringify(lo(['repeater'])))
    await p.goto(`${url}/shimmer/open/continent?hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__drive?.stance && !!(window as any).__range, { timeout: 240000 }); await sleep(3000)
    await p.mouse.click(640, 400).catch(() => {}); await sleep(400)
    await p.keyboard.press('KeyE'); await sleep(2500)   // out of the courser: the stance (and the walker) run on foot
    // stand in the middle of the racks (the shop room): off its floor the range puts a rack gun straight back
    const rack = await p.evaluate(() => { const rs = (window as any).__range.shop().racks as { x: number; z: number }[]; return rs.length ? { x: rs.reduce((a, r) => a + r.x, 0) / rs.length, z: rs.reduce((a, r) => a + r.z, 0) / rs.length } : null })
    ok(!!rack, `E0 the gun shop's racks, centre ${JSON.stringify(rack)}`)
    if (rack) await p.evaluate((r) => (window as any).__drive.footTp(r.x, r.z, 0), rack)
    await sleep(3000)
    const W = () => p.evaluate(() => { const d = (window as any).__drive; return { kind: d.stance().kind as string, mode: d.foot().mode as string, mult: d.speedMult() as number } })
    const c0 = await W()
    ok(c0.kind === 'stowed' && c0.mode === 'foot' && c0.mult > 0, `E1 on foot, hands free: speedMult ${c0.mult?.toFixed(4)} (${c0.mode}, ${c0.kind})`)
    await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR')
    ok(await poll(async () => (await W()).kind === 'weapon', 8000), 'E2 the Repeater is drawn')
    await sleep(1500); const c1 = await W()
    ok(Math.abs(c1.mult / c0.mult - rep.hipMove) < 1e-6, `E3 continent: drawn Repeater x${(c1.mult / c0.mult).toFixed(4)} = hipMove ${rep.hipMove}`)
    await p.evaluate(() => (window as any).__range.take('REACHER'))
    ok(await poll(async () => (await p.evaluate(() => (window as any).__range.state().held)) === 'lance', 5000), 'E4 the rack Lance in hand')
    await sleep(1500); const c2 = await W(), held = await p.evaluate(() => (window as any).__range.state().held)
    ok(held === 'lance', `E4b the rack Lance stays in hand in the shop (${held})`)
    ok(Math.abs(c2.mult / c0.mult - lance.hipMove) < 1e-6, `E5 continent: rack Lance at the hip x${(c2.mult / c0.mult).toFixed(4)} = hipMove ${lance.hipMove}`)
    await p.evaluate(() => (window as any).__range.aim(true))
    const sights = await poll(async () => (await p.evaluate(() => (window as any).__range.ads() as number)) > 0.95, 8000)
    await sleep(1500); const c3 = await W()
    ok(sights && Math.abs(c3.mult / c0.mult - lance.adsMove) < 1e-6, `E6 continent: rack Lance in the sights x${(c3.mult / c0.mult).toFixed(4)} = adsMove ${lance.adsMove}`)
    await p.screenshot({ path: `${out}/m369-continent-sights.jpg`, type: 'jpeg', quality: 82 })
    await p.evaluate(() => (window as any).__range.aim(false))
    await p.close()
  }

  // ── C. the Lance ──
  {
    const lance = RANGE_GUNS.find(g => g.id === 'lance')!
    const p = await open(lo(['lance', 'spitter']))
    ok(await draw(p, 'lance'), 'C0 the Lance is drawn')
    await sleep(800)
    const K = () => p.evaluate(() => { const c = (window as any).__ather.combat(); return { clip: c.gun.clip as number, ammo: c.keeper.ammo as number, rel: c.keeper.reloading as number, shots: String((window as any).__fpGun.hands()).length } })
    const k0 = await K()
    ok(k0.clip === 1 && k0.ammo === 1, `C1 clip ${k0.clip}, ammo ${k0.ammo} (bolt action)`)
    await p.mouse.down(); await sleep(60); await p.mouse.up()
    ok(await poll(async () => (await K()).shots === k0.shots + 1, 3000, 50), 'C2 a click fires one round')
    const k1 = await K()
    ok(k1.ammo === 0 && k1.rel > 0, `C3 the bolt cycle starts at once (ammo ${k1.ammo}, reloading ${k1.rel.toFixed(2)} s)`)
    await sleep(400); await p.mouse.down(); await sleep(60); await p.mouse.up(); await sleep(300)
    ok((await K()).shots === k1.shots, 'C4 a pull mid-bolt fires nothing')
    ok(await poll(async () => (await K()).ammo === 1, 40000, 100), `C5 the bolt done: ammo 1 (reload ${lance.reloadTime} s game time; the edesk's ~3 fps caps dt, so up to 40 s wall)`)
    const k2 = await K(); await p.mouse.down(); await sleep(60); await p.mouse.up()
    ok(await poll(async () => (await K()).shots === k2.shots + 1, 3000, 50), 'C6 and the next click fires again')
    await p.close()
  }
  ok(errs.length === 0, `D 0 page errors${errs.length ? `: ${errs.join(' | ')}` : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
