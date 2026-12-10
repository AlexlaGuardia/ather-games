// Check: BETA M523 F7 (walk 3, 12-10): ON THE M MAP, THE KEEPER'S DOT NEVER COVERS THE HOME TOWN'S NAME.
// Walk 3 shot r2-beat-70: the dot at Rune Hold's landing read "R•sage Hold". Fix (continent/map.tsx + ui/map-kit.ts liftLabel):
// a name the dot touches is drawn just above the dot. The map publishes the names as DRAWN (base canvas data-labels) and the dot
// (marks canvas data-keeper), both CSS px of the box.
//   leg MUT: window.__mapNoLift = true (the fix off): the dot must cover a name (proves the keeper really stands on the town)
//   leg FIX: the fix on: no name under the dot, the lifted name sits above it; a shot of the map at home.
// Desktop 1280x800 on prod, run on the EliteDesk:  tools/edesk-check.sh scripts/m523-map-label-check.mts [--out docs/looks/m523-s2-2026-12-10]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL = flag('--url', process.env.URL ?? 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m523-s2-2026-12-10')
mkdirSync(out, { recursive: true })
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const GL = flag('--gl', 'd3d12')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', env: glEnv as Record<string, string>,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--window-size=1280,800'] })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
type L = { name: string; x: number; y: number; w: number; h: number }
type K = { x: number; y: number; r: number; lift: boolean }
const covers = (l: L, k: K, pad = 0) => { const R = k.r + pad; return k.x + R > l.x && k.x - R < l.x + l.w && k.y + R > l.y - l.h / 2 && k.y - R < l.y + l.h / 2 }
/** two names drawn over each other (walk 3's "R•sage Hold" = Passage printed over Rune Hold) */
const clash = (ls: L[]) => { const o: string[] = []; for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { const a = ls[i], b = ls[j]; if (a.x < b.x + b.w && b.x < a.x + a.w && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 1) o.push(`${a.name}/${b.name}`) } return o }

const p: Page = await (await br.createBrowserContext()).newPage()
await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument('window.__name = (f) => f')
// a keeper who has been born and is past the chain (as m100): the map names Rune Hold, the home town
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('ather:shimmer:birthRune', 'star'); localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: true, greg: { welcome: true, moglins: false, spirits: false, wilds: false }, heard: [], gifts: [], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: false })); localStorage.setItem('open.chain.v1', JSON.stringify({ v: 1, step: 'dig', past: true, read: true, died: false, pinged: true, nudged: true, hinted: true, flipped: true, page: true, pageRead: true })) } catch { /* sandboxed */ } })
// ?at=rune-hold: the Hallway landing at home (Rune Hold's square, or in front of the Travelers Station), where walk 3 stood
await p.goto(`${URL}/shimmer/open/continent?at=rune-hold`, { waitUntil: 'load', timeout: 300000 })
await p.waitForFunction(() => !!(window as any).__drive, { timeout: 300000 }).catch(() => {})
await wait(8000)
const BOX = '[data-panel="continent-map"] [data-panzoom]'
const open = async () => { for (let i = 0; i < 8 && !(await p.$(BOX)); i++) { await p.keyboard.press('KeyM'); await wait(3000) } return !!(await p.$(BOX)) }
const close = async () => { for (let i = 0; i < 4 && (await p.$(BOX)); i++) { await p.keyboard.press('Escape'); await wait(2000) } }
const read = async () => p.evaluate(() => {
  const b = document.querySelector('canvas[data-map="base"]') as HTMLCanvasElement | null, m = b?.nextElementSibling as HTMLCanvasElement | null
  return { labels: b?.dataset.labels ? JSON.parse(b.dataset.labels) : null, keeper: m?.dataset.keeper ? JSON.parse(m.dataset.keeper) : null }
}) as Promise<{ labels: L[] | null; keeper: K | null }>
/** two equal reads (the lift re-lays the base canvas one frame after the dot is drawn) */
const settle = async () => { let last = '', cur = ''; for (let i = 0; i < 30; i++) { cur = JSON.stringify(await read()); if (cur === last && cur.includes('"keeper":{')) break; last = cur; await wait(700) } return JSON.parse(cur) as { labels: L[] | null; keeper: K | null } }

// ── leg MUT: the fix off ──
await p.evaluate(() => { (window as any).__mapNoLift = true })
ok(await open(), 'MUT: M opens the continent map')
const a = await settle()
ok(!!a.labels && !!a.keeper, `MUT: the map publishes its names + the dot (labels ${a.labels?.length ?? 'none'}, keeper ${JSON.stringify(a.keeper)})`)
const hitA = (a.labels ?? []).filter(l => a.keeper && covers(l, a.keeper, 2))
console.log(`MUTATION applied (__mapNoLift): lift=${a.keeper?.lift}; names under the dot: ${JSON.stringify(hitA)}`)
ok(a.keeper?.lift === false && hitA.length > 0, `MUT (expected): the dot covers a name with the fix off (${hitA.map(l => l.name).join(', ') || 'none: the keeper is not on a town'})`)
console.log(`MUT names overprinting: ${JSON.stringify(clash(a.labels ?? []))}`)
const home = hitA.map(l => l.name)
await close()
// ── leg FIX ──
await p.evaluate(() => { (window as any).__mapNoLift = false })
ok(await open(), 'FIX: M opens the continent map')
await p.evaluate(() => { for (const an of document.getAnimations()) try { an.finish() } catch { /* infinite */ } })
const b = await settle()
const hitB = (b.labels ?? []).filter(l => b.keeper && covers(l, b.keeper, 2))   // 2 px of air: a dot touching the first letter reads as covering it
ok(home.length > 0 && b.keeper?.lift === true, `FIX: the map re-lays the names at home (${home.join(', ')}; lift=${b.keeper?.lift})`)
ok(!!b.labels && hitB.length === 0, `FIX: no name under the dot, 2 px of air (${JSON.stringify(hitB)}; all ${JSON.stringify(b.labels)})`)
for (const h of home) { const hb = (b.labels ?? []).find(l => l.name === h); ok(!!hb && !!b.keeper && hb.y < b.keeper.y && b.keeper.y - hb.y < 45, `FIX: ${h} sits just above the dot (name y ${hb?.y}, dot y ${b.keeper?.y})`) }
ok(clash(b.labels ?? []).length === 0, `FIX: no two names overprint (${JSON.stringify(clash(b.labels ?? []))})`)
const el = await p.$('[data-panel="continent-map"]')
if (el) { await el.screenshot({ path: `${out}/map-at-home-1280.jpg`, type: 'jpeg', quality: 85 }); console.log('shot', `${out}/map-at-home-1280.jpg`) }
if (b.keeper) {   // a close crop around the dot (CSS px of the box -> page px)
  const r = await p.$eval(BOX, e => { const q = e.getBoundingClientRect(); return { l: q.left + e.clientLeft, t: q.top + e.clientTop } })
  await p.screenshot({ path: `${out}/map-at-home-crop.jpg`, type: 'jpeg', quality: 90, clip: { x: Math.max(0, r.l + b.keeper.x - 120), y: Math.max(0, r.t + b.keeper.y - 70), width: 300, height: 130 } })
}
ok(errs.length === 0, `no page errors (${errs.slice(0, 2).join(' | ')})`)
console.log(fails ? `M523 F7: FAIL (${fails})` : 'M523 F7: ALL PASS')
await br.close(); process.exit(fails ? 1 : 0)
