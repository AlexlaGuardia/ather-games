// M383 s2 prod check: Lingston's 300 m square is LEVEL and the HUD names it (Fair = a carnival inside Lingston, Magii df89e8c). Run it on the EliteDesk
// (tools/edesk-check.sh scripts/m383-s2-check.mts; never render the Wilds on the box). 1280x800 desktop, a guest keeper:
//   travels to the ATC; at Benji's counter the HUD names Lingston, never the Fair; the Green's footprint is dead level and the
//   square's dry ground sits at its level (the walker's own ground, no void); 0 page errors.
//   npx tsx scripts/m383-s2-check.mts [--url https://ather.games] [--out /tmp/m383s2]
import { mkdirSync, readFileSync } from 'fs'
import { ATC, ATC_HALF, ATC_LEVEL_Y, COUNTER, BENJI_X, toWorld, toLocal, atcWorld } from '../src/app/shimmer/open/ather/lingston'
import { tileOf, TILE_M } from '../src/app/shimmer/open/ather/wilds-world'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/m383s2')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const errs: string[] = [], fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails.push(m) }

{
  const puppeteer = (await import('puppeteer-core')).default
  const { dismissStartCard } = await import('./lib/start-card.mts')
  const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const p = await (await br.createBrowserContext()).newPage()
    await p.setViewport({ width: 1280, height: 800 })
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
    const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
    await p.evaluateOnNewDocument('window.__name = (f) => f')
    await p.evaluateOnNewDocument((s: any) => {
      if (sessionStorage.getItem('m383s2-seeded')) return
      sessionStorage.setItem('m383s2-seeded', '1')
      localStorage.setItem('ather:shimmer:birthRune', 'star')
      localStorage.setItem('open.tutorial.v1', JSON.stringify(s.TUT))
      localStorage.setItem('open.rinquest.v1', JSON.stringify({ v: 1, state: 'done', step: 0 }))
    }, { TUT } as any)
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.travel, { timeout: 180000, polling: 1000 })
    await sleep(3000); await dismissStartCard(p)
    for (let i = 0; i < 4 && await p.evaluate(() => /Resume[\s\S]{0,40}Tooltips/.test(document.body.innerText)); i++) { await p.keyboard.press('Escape'); await sleep(600) }
    const A = (fn: string, ...a: unknown[]) => p.evaluate((f: string, x: unknown[]) => (window as any).__ather?.[f]?.(...x), fn, a)
    const face = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(-(to.x - from.x), -(to.z - from.z))
    const tp = async (at: { x: number; z: number }, look: { x: number; z: number }, pitch = -0.05) => { await p.evaluate((a: any) => { const X = (window as any).__ather; X.tp(a.x, a.z, a.yaw); X.look?.(a.yaw, a.pitch) }, { ...at, yaw: face(at, look), pitch }); await sleep(2500) }
    // travel: a waymark on the tile under the Green (waymark x/z are the tile's local metres)
    const land = atcWorld(0, 9), { tx, ty } = tileOf(land.x, land.z), tile = `w${tx}_${ty}`
    for (let i = 0; i < 6 && (await A('zone')) !== 'wilds'; i++) { await A('travel', { kind: 'waymark', w: { id: 'm383', tile, x: land.x - tx * TILE_M, y: 0, z: land.z - ty * TILE_M, biome: 2, made: 0 } }); for (let k = 0; k < 30 && (await A('zone')) !== 'wilds'; k++) await sleep(1000) }
    ok((await A('zone')) === 'wilds', `1. travelled to the ATC (tile ${tile})`)
    await sleep(5000)
    await tp(land, ATC)
    const into = (x: number, z: number) => { const q = toLocal(x, z, ATC); return Math.max(Math.abs(q.x), Math.abs(q.z)) - ATC_HALF }
    const hudLast = async () => (await p.evaluate(() => document.body.innerText)) as string
    // 3. at Benji's counter the HUD names Lingston, never the Fair
    const front = toWorld(BENJI_X, COUNTER.z + 1.5), ahead = toWorld(BENJI_X, COUNTER.z - 2)
    await tp(atcWorld(0, 120), ATC); await sleep(2000)
    await tp(front, ahead); await sleep(3000)
    const atCounter = await hudLast()
    ok(/Lingston/.test(atCounter) && !/Thistledown Fair/.test(atCounter), `2. at Benji's counter the HUD names Lingston, not the Fair (${(atCounter.match(/(Lingston|Thistledown Fair)[^\n]{0,40}/g) ?? []).join(' | ')})`)
    // 4. LEVEL: the walker's ground over the Green (r 60) and the square's dry ground
    const G: number[] = [], S: number[] = []
    for (let i = -ATC_HALF; i <= ATC_HALF; i += 15) for (let j = -ATC_HALF; j <= ATC_HALF; j += 15) { const w = atcWorld(i, j), y = await A('ground', w.x, w.z); if (typeof y !== 'number' || !Number.isFinite(y)) continue; S.push(y); if (Math.hypot(i, j) <= 60) G.push(y) }
    const offPts: string[] = []
    for (let i = -60; i <= 60; i += 15) for (let j = -60; j <= 60; j += 15) { if (Math.hypot(i, j) > 60) continue; const w = atcWorld(i, j), y = await A('ground', w.x, w.z), raw = await A('voidAt', w.x, w.z); if (typeof y === 'number' && Math.abs(y - ATC_LEVEL_Y) > 0.02) offPts.push(`${i},${j}:${y.toFixed(2)} void ${JSON.stringify(raw)}`) }
    if (offPts.length) console.log('  off-level on the Green:', offPts.join(' | '))
    const g0 = Math.min(...G), g1 = Math.max(...G), flat = S.filter(y => Math.abs(y - ATC_LEVEL_Y) < 0.3).length
    ok(G.length > 40 && g1 - g0 < 0.05 && Math.abs(g0 - ATC_LEVEL_Y) < 0.05, `3. the Green's footprint is dead level at ${ATC_LEVEL_Y} m (${G.length} pts, ${g0.toFixed(2)}..${g1.toFixed(2)})`)
    ok(S.length > 300 && flat / S.length > 0.75, `4. the square's ground sits at its level (${flat}/${S.length} points within 0.3 m; the rest = the stream bank at its back)`)
    await tp(atcWorld(-40, 175), ATC, -0.18); await sleep(4000)
    await p.screenshot({ path: `${out}/a-level-green.jpg`, type: 'jpeg', quality: 80 })
    ok(errs.length === 0, `5. no page errors (${errs.slice(0, 2).join(' | ')})`)
  } finally { await br.close() }
}
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS', `· shots ${out}`)
process.exit(fails.length ? 1 : 0)
