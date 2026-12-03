// Check (BETA M369, Alex 12-02 21:27Z): on prod, the Ather's Wilds at 1280x800, fresh anonymous contexts, real keys / mouse.
//   A. HANDLING (option B): a Repeater cut [enchant] (Handling +): the walker's live speedMult in the sights / at the hip = the
//      sigil's armed.adsMove / row.adsMove (> 1); the same Repeater with NO sigil: in the sights = at the hip (x1, zero change).
//   B. RUN POSE: holding W to a sprint drops the gun to the low ready (__fpGun.run() > 0.9; look shot); right-click (aim) while still
//      sprinting snaps it up (< 0.1 within 1.2 s wall: one or two frames at the edesk's ~3 fps); stopping eases it back to 0.
//   C. LANCE BOLT ACTION: the drawn Lance's clip is 1; a click fires ONE round and starts the reload at once (ammo 0, reloading);
//      a second click mid-bolt fires nothing; after the bolt cycle ammo is 1 and the next click fires again.
//   D. 0 page errors.
//   npx tsx scripts/m369-check.mts [--url https://ather.games] [--out dir]   (prod: tools/edesk-check.sh scripts/m369-check.mts)
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { RANGE_GUNS } from '../src/app/shimmer/open/shared/gunplay'
import { gunAdsHandling } from '../src/app/shimmer/open/shared/gun-sigil'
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
  await p.goto(`${url}/shimmer/open/ather?hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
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
  // ── A. Handling ──
  const rep = RANGE_GUNS.find(g => g.id === 'repeater')!
  const want = gunAdsHandling(lo(['repeater'], { repeater: { sigil: ['enchant'] } }) as never, 'repeater', 'star')
  ok(want > 1.05, `expected: Enchant Handling x${want.toFixed(4)} in the sights (row adsMove ${rep.adsMove})`)
  const ratios: Record<string, number> = {}
  for (const [tag, fit] of [['enchant', { repeater: { sigil: ['enchant'] } }], ['none', {}]] as const) {
    const p = await open(lo(['repeater'], fit))
    ok(await draw(p, 'repeater'), `${tag}: the Repeater is drawn`)
    await sleep(600); const hip = await speed(p)
    await p.mouse.down({ button: 'right' })
    const inSights = await poll(async () => (await ads(p)) > 0.95, 5000); await sleep(300)
    const aimed = await speed(p), a = await ads(p)
    await p.mouse.up({ button: 'right' })
    ratios[tag] = aimed / hip
    ok(inSights, `${tag}: in the sights (ads ${a.toFixed(2)})`)
    console.log(`     ${tag}: speedMult hip ${hip.toFixed(4)} -> sights ${aimed.toFixed(4)} (x${ratios[tag].toFixed(4)})`)
    if (tag === 'enchant') ok(Math.abs(ratios[tag] - want) < 1e-6, `A1 enchant: aimed walker x${ratios[tag].toFixed(4)} = the sigil's Handling x${want.toFixed(4)}`)
    else {
      ok(Math.abs(ratios[tag] - 1) < 1e-9, `A2 no sigil: aimed walker x${ratios[tag].toFixed(4)} (zero change)`)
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
  ok(Math.abs(ratios.enchant - ratios.none) > 0.05, `A3 the Handling rune changes the aimed walker: x${ratios.enchant?.toFixed(4)} vs x${ratios.none?.toFixed(4)}`)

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
