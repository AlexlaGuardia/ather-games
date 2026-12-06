// Check (BETA M369 s2, Alex 12-02: "...or the reloading animations"): on prod, the Ather's Wilds at 1280x800, fresh anonymous
// contexts, real keys / mouse. Every gun's first-person reload plays its own pose over its reload and ends at rest.
//   A. per gun (all 7): draw it, one round short (keeper.ammo = clip - 1; the Lance by a real shot), E reloads; while the reload runs
//      __fpGun.reload() names the gun + its style, its progress u climbs, the pose leaves rest (mag > 0.1) and the held gun's
//      rotation changes; once the reload is done the pose is back at rest (w 0, mag 0). Mid-reload crop shots for the look strip.
//   B. the LANCE: a click fires, the bolt pose runs between shots (style bolt), it ends at rest, the next click fires again.
//   C. interrupts: a SWAP (tap R) mid-reload brings the other gun up at rest; a SPRINT (W) mid-reload hands the gun to the run pose
//      (run > 0.9, reload pose mag < 0.05).
//   D. 0 page errors.
//   npx tsx scripts/m369s2-reload-check.mts [--url https://ather.games] [--out dir]   (prod: tools/edesk-check.sh scripts/m369s2-reload-check.mts)
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m369s2')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '  ok  ' : '  FAIL'} ${m}`); if (!c) fails++ }
const errs: string[] = []
const VESSELS = [{ id: 'starter-bracelet', kind: 'bracelet', label: 'Bracelet', word: null }, { id: 'starter-glove', kind: 'glove', label: 'Glove', word: null }]
const lo = (guns: string[]) => ({ v: 1, guns, primary: guns[0], secondary: guns[1] ?? null, kael: true, vessels: VESSELS, tactical: 'starter-bracelet', signature: 'starter-glove', fit: {} })
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const poll = async (fn: () => Promise<boolean>, ms = 10000, step = 150) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const ONLY1 = process.argv.includes('--only-swap')   // page 1 alone (repeater / spitter + the swap leg)
const SHOTS = new Set(['repeater', 'roar', 'twins', 'lance'])

async function open(loadout: object): Promise<Page> {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((l: string) => { if (sessionStorage.getItem('m369s2')) return; sessionStorage.setItem('m369s2', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.loadout.v1', l) }, JSON.stringify(loadout))
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.combat && !!(window as any).__fpGun, { timeout: 240000 }); await sleep(4000)
  await p.mouse.click(640, 400); await sleep(800)
  return p
}
const tapR = async (p: Page) => { await p.keyboard.down('KeyR'); await sleep(80); await p.keyboard.up('KeyR') }
const drawn = (p: Page, id: string) => poll(async () => await p.evaluate((id) => { const a = (window as any).__ather; return a.stance().kind === 'weapon' && a.combat().gun.id === id && (window as any).__fpGun.shown() }, id), 15000)
type R = { gun: string; style: string | null; u: number; w: number; mag: number; held: number[] } | null
const RL = (p: Page): Promise<R> => p.evaluate(() => { const g = (window as any).__fpGun; return typeof g.reload === 'function' ? g.reload() : null })
const K = (p: Page) => p.evaluate(() => { const c = (window as any).__ather.combat(); return { gun: c.gun.id as string, clip: c.gun.clip as number, ammo: c.keeper.ammo as number, rel: c.keeper.reloading as number, total: c.gun.reloadTime as number, shots: String((window as any).__fpGun.hands()).length } })
const startReload = async (p: Page) => {
  await p.evaluate(() => { const c = (window as any).__ather.combat(); c.keeper.ammo = Math.max(0, c.gun.clip - 1) })
  await sleep(200); await p.keyboard.down('KeyE'); await sleep(80); await p.keyboard.up('KeyE')
  return poll(async () => (await K(p)).rel > 0, 5000, 60)
}
/** watch one reload from start to rest; true = the pose played and ended at rest */
async function watch(p: Page, id: string, style: string) {
  const k0 = await K(p), rest = await RL(p)
  let maxMag = 0, maxU = 0, firstU = 2, heldMoved = 0, sawStyle = '', shot = false, n = 0
  const t0 = Date.now()
  while (Date.now() - t0 < 60000) {
    const [r, k] = [await RL(p), await K(p)]
    if (!r) break
    if (k.rel <= 0) break
    n++; sawStyle = r.style ?? ''; maxMag = Math.max(maxMag, r.mag); maxU = Math.max(maxU, r.u); if (r.u >= 0) firstU = Math.min(firstU, r.u)
    if (rest) heldMoved = Math.max(heldMoved, ...r.held.map((v, i) => Math.abs(v - rest.held[i])))
    if (!shot && SHOTS.has(id) && r.u > 0.3 && r.u < 0.6) { shot = true; await p.screenshot({ path: `${out}/mid-${id}.jpg`, type: 'jpeg', quality: 85, clip: { x: 520, y: 260, width: 760, height: 540 } }); console.log(`     ${id}: shot at u ${r.u.toFixed(2)} mag ${r.mag.toFixed(2)}`) }
    await sleep(100)
  }
  const atRest = await poll(async () => { const r = await RL(p); return !!r && r.w === 0 && r.mag === 0 }, 5000, 80)
  const r1 = await RL(p), k1 = await K(p)
  console.log(`     ${id}: reload ${k0.total} s (game), ${n} samples, u ${firstU.toFixed(2)}..${maxU.toFixed(2)}, pose peak ${maxMag.toFixed(2)}, held rot moved ${heldMoved.toFixed(2)} rad, after: w ${r1?.w} mag ${r1?.mag}, ammo ${k1.ammo}/${k1.clip}`)
  ok(sawStyle === style, `A ${id}: reload style ${sawStyle || '(none)'} (want ${style})`)
  ok(n >= 3 && maxU > 0.5 && firstU < 0.5, `A ${id}: progress climbs over the reload (u ${firstU.toFixed(2)}..${maxU.toFixed(2)})`)
  ok(maxMag > 0.1 && heldMoved > 0.05, `A ${id}: the pose changes over the reload window (peak ${maxMag.toFixed(2)}, held ${heldMoved.toFixed(2)} rad)`)
  ok(atRest && k1.ammo === k1.clip, `A ${id}: ends at rest (w ${r1?.w}, mag ${r1?.mag}), clip full`)
}

try {
  // ── A + C(swap): repeater / spitter ──
  {
    const p = await open(lo(['repeater', 'spitter']))
    await tapR(p); ok(await drawn(p, 'repeater'), 'repeater drawn')
    ok(await startReload(p), 'repeater: reload started'); await watch(p, 'repeater', 'mag')
    await tapR(p); ok(await drawn(p, 'spitter'), 'spitter drawn (swap)')
    await sleep(600)
    ok(await startReload(p), 'spitter: reload started'); await watch(p, 'spitter', 'mag')
    // C1 swap mid-reload: start the spitter's reload, wait for its pose, tap R: the repeater comes up at rest
    ok(await startReload(p), 'C1 spitter: reload started again')
    await poll(async () => ((await RL(p))?.mag ?? 0) > 0.1, 15000, 80)
    const k0 = await K(p); console.log(`     C1: tapping R mid-reload (spitter reloading ${k0.rel.toFixed(2)} s left)`)
    await tapR(p); let sw = await drawn(p, 'repeater')
    if (!sw) { console.log(`     C1: no swap after one tap (stance ${await p.evaluate(() => JSON.stringify((window as any).__ather.stance()))}); tapping again`); await tapR(p); sw = await drawn(p, 'repeater') }
    await poll(async () => (await RL(p))?.gun === 'repeater', 4000, 80)   // the fp-gun steps its pose on its own frame: at the edesk's ~3 fps the stance can lead it by one
    const r = await RL(p)
    ok(sw && !!r && r.gun === 'repeater' && r.mag < 0.02, `C1 swap mid-reload: the repeater comes up at rest (gun ${r?.gun}, mag ${r?.mag})`)
    await p.close()
  }
  // ── A + C(sprint): backbone / roar ──
  if (!ONLY1) {
    const p = await open(lo(['backbone', 'roar']))
    await tapR(p); ok(await drawn(p, 'backbone'), 'backbone drawn')
    ok(await startReload(p), 'backbone: reload started'); await watch(p, 'backbone', 'mag')
    // C2 sprint mid-reload: the run pose takes the gun, the reload pose fades under it
    ok(await startReload(p), 'C2 backbone: reload started again')
    await poll(async () => ((await RL(p))?.mag ?? 0) > 0.1, 15000, 80)
    await p.keyboard.down('KeyW')
    const low = await poll(async () => await p.evaluate(() => (window as any).__fpGun.run() > 0.9), 8000, 80)
    const r = await RL(p), k = await K(p)
    ok(low && !!r && r.mag < 0.05, `C2 sprint mid-reload: run pose up, reload pose gone (mag ${r?.mag}, still reloading ${k.rel > 0})`)
    await p.keyboard.up('KeyW')
    await poll(async () => (await K(p)).rel <= 0, 40000, 150)
    await tapR(p); ok(await drawn(p, 'roar'), 'roar drawn (swap)'); await sleep(600)
    ok(await startReload(p), 'roar: reload started'); await watch(p, 'roar', 'shells')
    await p.close()
  }
  // ── A: charred rifle / twins ──
  if (!ONLY1) {
    const p = await open(lo(['charred-rifle', 'twins']))
    await tapR(p); ok(await drawn(p, 'charred-rifle'), 'charred rifle drawn')
    ok(await startReload(p), 'charred: reload started'); await watch(p, 'charred-rifle', 'cell')
    await tapR(p); ok(await drawn(p, 'twins'), 'twins drawn (swap)'); await sleep(600)
    ok(await startReload(p), 'twins: reload started'); await watch(p, 'twins', 'break')
    await p.close()
  }
  // ── B: the Lance, bolt between shots ──
  if (!ONLY1) {
    const p = await open(lo(['lance', 'spitter']))
    await tapR(p); ok(await drawn(p, 'lance'), 'B0 the Lance is drawn'); await sleep(800)
    const k0 = await K(p)
    await p.mouse.down(); await sleep(60); await p.mouse.up()
    ok(await poll(async () => (await K(p)).shots === k0.shots + 1, 3000, 50), 'B1 a click fires one round')
    ok(await poll(async () => (await K(p)).rel > 0, 3000, 50), 'B2 and the bolt cycle starts')
    await watch(p, 'lance', 'bolt')
    const k2 = await K(p); await p.mouse.down(); await sleep(60); await p.mouse.up()
    ok(await poll(async () => (await K(p)).shots === k2.shots + 1, 3000, 50), 'B3 the next click fires again')
    ok(await poll(async () => (await K(p)).rel > 0, 3000, 50) && await poll(async () => ((await RL(p))?.mag ?? 0) > 0.1, 20000, 80), 'B4 and its bolt plays again')
    await p.close()
  }
  ok(errs.length === 0, `D 0 page errors${errs.length ? `: ${errs.join(' | ')}` : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS')
process.exit(fails ? 1 : 0)
