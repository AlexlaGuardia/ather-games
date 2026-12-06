// ── WHERE YOU WERE (Alex 11-19: a refresh in the Wilds keeps you in the same spot; world d5a9e927) ───────────────────────
//   1. out in the Wilds (?waymark=greg), stand somewhere, wait past one save (3 s), RELOAD with no params: back in the Wilds
//      within 1.5 m of where you stood, facing the same way
//   2. ?home=1 on the address: home (the plot), whatever is saved
//   3. fold home from the Wilds (the travel home), RELOAD: the plot (going home clears the spot); 0 page errors
// Hooks: __ather.tp (stand somewhere, stated), __ather.travel({kind:'home'}) (the fold home), __ather.state / zone (read).
// M67 s1b-3 (12-01): the keeper is FOLDED (the legacy tutorial save, as death-check): since M67 s1a a newborn has no plot and
//   home is the closed Glade, so 2 + 3 need a keeper whose home IS the plot. The spot stood on is where the old Wilds Glade's
//   green was (the waymark's offset, Wilds coords): the green itself moved to the closed Glade's own coords in s1b-2.
//   npx tsx scripts/last-spot-check.mts [--url https://ather.games]
import puppeteer from 'puppeteer-core'
import { GREG_WAYMARK } from '../src/app/shimmer/open/ather/waymarks'
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1000, height: 640 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((t: string) => { localStorage.setItem('ather:shimmer:birthRune', 'star'); if (!localStorage.getItem('open.tutorial.v1')) localStorage.setItem('open.tutorial.v1', t) }, JSON.stringify(TUT))
  const poll = async (fn: () => Promise<boolean>, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(300) } return false }
  const zone = () => p.evaluate(() => (window as any).__ather?.zone?.() ?? null) as Promise<string | null>
  const st = () => p.evaluate(() => { const a = (window as any).__ather.state(); return { x: a.px as number, z: a.pz as number, yaw: (a.yaw ?? a.lookYaw ?? 0) as number } })
  const load = async (q: string) => { await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13${q}`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }) }

  await load('&waymark=greg')
  ok(await poll(async () => (await zone()) === 'wilds', 240000), 'out in the Wilds (by the waymark)')
  await sleep(3000)
  const want = { x: GREG_WAYMARK.x + 6, z: GREG_WAYMARK.z - 30.75 + 3, yaw: 1.1 }   // the old Wilds Glade green + (6, 3)
  await p.evaluate((a: typeof want) => (window as any).__ather.tp(a.x, a.z, a.yaw), want)
  await poll(async () => { const s = await st(); return Math.hypot(s.x - want.x, s.z - want.z) < 0.5 }, 15000)
  await sleep(4500)   // past one 3 s save
  const saved = await p.evaluate(() => Object.keys(localStorage).filter(k => k.includes('open.lastspot')).map(k => localStorage.getItem(k)))
  ok(saved.length === 1 && saved[0]!.includes('"zone":"wilds"'), `the spot is saved while out (${saved[0]?.slice(0, 90)})`)
  // NO HOME FLASH (Alex 11-20): from the first frame after the reload until the Wilds land, the plot is never seen with
  // the veil down. A page-side sampler (every animation frame) records any frame where zone=plot and the veil is not opaque.
  await p.evaluateOnNewDocument(() => {
    const w = window as any; w.__flash = 0; w.__veilSeen = 0
    const tick = () => {
      const v = document.querySelector('[data-veil="resume"], [data-veil="fade"]') as HTMLElement | null   // not the void's black veil (31ff95f6, first in the DOM)
      const z = w.__ather?.zone?.(); const op = v ? +getComputedStyle(v).opacity : 0
      if (v?.dataset.veil === 'resume') w.__veilSeen++
      if (z === 'plot' && op < 0.99 && w.__ather?.state) w.__flash++
      if (z !== 'wilds') requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await p.reload({ waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
  ok(await poll(async () => (await zone()) === 'wilds', 240000), '1a. the reload lands in the Wilds')
  { const f = await p.evaluate(() => ({ flash: (window as any).__flash, veil: (window as any).__veilSeen })); ok(f.flash === 0 && f.veil > 0, `1a. no home flash on the reload (plot frames with the veil down: ${f.flash}, resume-veil frames: ${f.veil})`) }
  const back = await poll(async () => (await zone()) === 'wilds', 240000) && await poll(async () => { const s = await st(); return Math.hypot(s.x - want.x, s.z - want.z) < 1.5 }, 60000)
  const s1 = await st()
  ok(back, `1. a reload puts the keeper back where they stood (${s1.x.toFixed(1)}, ${s1.z.toFixed(1)} vs ${want.x}, ${want.z})`)
  await load('&home=1')
  await sleep(6000)
  ok((await zone()) === 'plot', `2. ?home=1 goes home (${await zone()})`)
  await load('')
  ok(await poll(async () => (await zone()) === 'wilds', 240000), '   ...and a plain load after it still resumes the Wilds (home=1 did not clear it)')
  await sleep(2500)
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'home' }))
  ok(await poll(async () => (await zone()) === 'plot', 30000), '   the fold home lands on the plot')
  await sleep(1500)
  await p.reload({ waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(8000)
  ok((await zone()) === 'plot', `3. after going home, a reload is home (${await zone()})`)
  ok(errs.length === 0, `0 page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
} finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'PASS'); process.exit(fails ? 1 : 0)
