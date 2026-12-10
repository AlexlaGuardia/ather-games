// M526 (Alex 12-10): THE PLANNING-MODE TESTER, a playtester's driver (not pass/fail). "use PLANNING MODE and all its features; there
// are a lot of little bugs in there that the tester can point out better than I could." Output = a bug list (cortex/watch), no fixes.
// A SEEDED dummy keeper (dummy-m526-*, signed in, the starting 3x3 plot, a bag of planks / bricks / panes / logs) walks to the planning
// table, presses E and uses every feature: camera (WASD/QZ/wheel, the plot clamp), the Catalog (tabs, cards), walls, door, window,
// railing, column, stairs, open floor, paint, pieces (place / R turn / G snap / T step / overlap / plot edge / outside), Pads (rooms),
// Erase, Edit / Cancel plan / Keep it / Throw away, floors 1-3, House (walls down, roof, foundation), Build (the bill vs the bag),
// keys while flying and while placing (M I Tab C J Space E Esc), rapid clicks, exit mid-placement, exit with an unsaved draft, reload.
// Every beat: a screenshot + the visible plan UI + panels + HUD text + cut-off text + the worst frame gap since the last beat.
// --run 1|2|3 varies the order (2: exit mid-placement + reload first; 3: an EMPTY bag: the short bill, Build refused, rapid Build).
// EliteDesk real GPU only (the plot renders there):  npx tsx <scratch>/m526-seed.mts  (box: seeds, runs this via edesk-check, tears down)
//   SEED_FILE=... npx tsx scripts/m526-planning-walk.mts [--url https://ather.games] [--out docs/looks/m526-2026-12-10] [--run 1]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { TABLE, KEEP_CLEAR } from '../src/app/shimmer/open/ather/rooms'
import { STARTING_SQUARES, squareAt, sqId } from '../src/app/shimmer/open/ather/plot'
import { billWithStore } from '../src/app/shimmer/open/ather/plot-store-bill'
import { loadSeed } from './lib/test-keepers.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m526-2026-12-10'), RUN = Number(flag('--run', '1'))
mkdirSync(out, { recursive: true })
const SEED = loadSeed('m526-planning'), K = SEED.keepers[0]
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const T0 = Date.now(), log = (...a: unknown[]) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a)
const GL = flag('--gl', 'd3d12')
const glArgs = GL === 'd3d12' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const glEnv = GL === 'd3d12' ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env

// a clear 6 x 6 spot on held ground, away from the table / Greg / the keep-clear rings
const held = new Set<string>(STARTING_SQUARES)
const isHeld = (x: number, z: number) => { const s = squareAt(x, z); return !!s && held.has(sqId(s.i, s.j)) }
let S: { x: number; z: number } | null = null
for (const R of [12, 10, 8]) { for (let z = 150; z >= 90 && !S; z--) for (let x = -150; x <= -90 && !S; x++) {
  let good = KEEP_CLEAR.every(c => Math.hypot(c.x - x, c.z - z) > c.r + R)
  for (let a = 0; a < 16 && good; a++) for (const d of [0, R / 2, R]) if (!isHeld(x + Math.cos(a * Math.PI / 8) * d, z + Math.sin(a * Math.PI / 8) * d)) good = false
  if (good) S = { x, z } } if (S) break }
if (!S) { console.log('no clear spot'); process.exit(1) }
const X0 = S.x - 3, X1 = S.x + 3, Z0 = S.z - 3, Z1 = S.z + 3
// the plot's inner edges (the 3x3 start corner is x -150..-90, z 90..150): x = -90 is the east edge
const EDGE_X = -90
log(`run ${RUN} · room ${X0}..${X1} x ${Z0}..${Z1} · table (${TABLE.x}, ${TABLE.z}) · keeper ${K.name}`)

const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', ...glArgs, '--window-size=1280,800'], env: glEnv as Record<string, string> })
const p: Page = await (await br.createBrowserContext()).newPage()
await p.setViewport({ width: 1280, height: 800 })
const errs: string[] = []
p.on('pageerror', e => { errs.push('pageerror: ' + String(e).slice(0, 220)); log('PAGEERROR', String(e).slice(0, 220)) })
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { const t = `${m.type()}: ${m.text().slice(0, 200)}`; if (m.type() === 'error') errs.push(t); log('CONSOLE', t) } })
p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(url)) { errs.push(`http ${r.status()} ${r.url().slice(url.length, url.length + 100)}`); log('HTTP', r.status(), r.url().slice(url.length, url.length + 100)) } })
await p.evaluateOnNewDocument('window.__name = (f) => f')
// frame-gap meter: the worst rAF gap since the last read (a hitch = > 250 ms on this ~10-20 fps box)
await p.evaluateOnNewDocument(`(function(){var l=0;window.__gap=0;function f(t){if(l&&document.visibilityState==='visible'){var g=t-l;if(g>window.__gap)window.__gap=g}l=t;requestAnimationFrame(f)}requestAnimationFrame(f)})()`)

const EMPTY = RUN === 4
const inv = () => { const slots: unknown[] = Array(32).fill(null)
  if (!EMPTY) { slots[0] = { id: 'goldwood_plank', n: 99 }; slots[1] = { id: 'goldwood_plank', n: 99 }; slots[2] = { id: 'stone_brick', n: 99 }; slots[3] = { id: 'stone_brick', n: 99 }; slots[4] = { id: 'crystal_pane', n: 12 }; slots[5] = { id: 'goldwood_log', n: 40 } }
  return { v: 1, slots, gifts: ['bait1'] } }
const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
await p.setCookie({ name: 'ather_session', value: K.cookie, domain: new URL(url).hostname, path: '/', httpOnly: true })
await p.evaluateOnNewDocument((s: any) => {
  if (sessionStorage.getItem('m526')) return; sessionStorage.setItem('m526', '1')
  for (const pre of ['', `u:${s.id}:`]) {
    localStorage.setItem(`${pre}ather:shimmer:birthRune`, 'star')
    localStorage.setItem(`${pre}open.tutorial.v1`, JSON.stringify(s.TUT))
    localStorage.setItem(`${pre}open.rinquest.v1`, JSON.stringify({ v: 1, state: 'done', step: 0 }))
    localStorage.setItem(`${pre}open.inv.v1`, JSON.stringify(s.inv))
    localStorage.setItem(`${pre}open.works.v1`, JSON.stringify({ v: 1, rooms: [], chests: [], pieces: [] }))
  }
}, { id: K.id, TUT, inv: inv() } as any)

// ── reading what a player sees ──
const STATE = `(function(){
  function vis(e){if(!e)return false;var r=e.getBoundingClientRect();if(r.width<2||r.height<2)return false;var s=getComputedStyle(e);return s.visibility!=='hidden'&&s.display!=='none'&&Number(s.opacity)>0.05}
  function t(e){return (e.innerText||'').replace(/\\s+/g,' ').trim()}
  var B=window.__build||{};var g=window.__gap||0;window.__gap=0
  var plan=Array.prototype.slice.call(document.querySelectorAll('[data-build-bar],[data-wall-tools],[data-tool-tabs],[data-plan-bom],[data-catalog],[data-plan-back],[data-floor-switch],[data-build-hint],[data-house-options],[data-build-card]')).filter(vis)
  var cut=[];Array.prototype.slice.call(document.querySelectorAll('[data-catalog] span,[data-plan-bom] span,[data-plan-bom] div,[data-build-hint],[data-wall-tools] button,[data-build-card] span,[data-hud] *')).forEach(function(e){if(vis(e)&&e.children.length===0&&(e.scrollWidth>e.clientWidth+1)&&t(e))cut.push(t(e).slice(0,60))})
  return {on:B.on?B.on():null,tool:B.tool?B.tool():null,view:B.view?B.view():null,
    panels:Array.prototype.slice.call(document.querySelectorAll('[data-panel]')).filter(vis).map(function(e){return e.getAttribute('data-panel')}),
    hud:Array.prototype.slice.call(document.querySelectorAll('[data-hud]')).filter(vis).map(function(e){return e.getAttribute('data-hud')+': '+t(e).slice(0,160)}).filter(function(s){return !/: $/.test(s)}),
    hint:(function(){var e=document.querySelector('[data-build-hint]');return e&&vis(e)?t(e)+' [erase-target='+e.getAttribute('data-erase-target')+']':''})(),
    bom:(function(){var e=document.querySelector('[data-plan-bom]');return e&&vis(e)?t(e).slice(0,300):''})(),
    bomLines:Array.prototype.slice.call(document.querySelectorAll('[data-plan-bom] [data-bom-line]')).map(function(e){return {id:e.getAttribute('data-bom-line'),need:+e.getAttribute('data-need'),have:+e.getAttribute('data-have'),short:e.getAttribute('data-short')}}),
    catalog:(function(){var e=document.querySelector('[data-catalog]');return e&&vis(e)?e.getAttribute('data-tab'):null})(),
    placing:!!document.querySelector('[data-act="place"]'),
    plan:plan.map(function(e){return (e.getAttributeNames().filter(function(a){return /^data-/.test(a)})[0]||'?')}),
    locked:!!document.pointerLockElement, gap:Math.round(g), cut:cut.slice(0,8)}
})()`
type St = { on: boolean | null; tool: string | null; view: any; panels: string[]; hud: string[]; hint: string; bom: string; bomLines: any[]; catalog: string | null; placing: boolean; plan: string[]; locked: boolean; gap: number; cut: string[] }
const st = () => p.evaluate(STATE).catch(() => null) as Promise<St | null>
const beats: any[] = []; let nShot = 0
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 44)
const rd = (k: string) => p.evaluate((key: string, id: string) => JSON.parse(localStorage.getItem(`u:${id}:${key}`) ?? localStorage.getItem(key) ?? 'null'), k, K.id).catch(() => null)
const works = async () => ((await rd('open.works.v1')) ?? {}) as any
const count = async (id: string) => ((((await rd('open.inv.v1'))?.slots ?? []) as any[]).reduce((t, s) => t + (s?.id === id ? s.n : 0), 0))
const bag = async () => ({ plank: await count('goldwood_plank'), brick: await count('stone_brick'), pane: await count('crystal_pane'), log: await count('goldwood_log') })
const wsum = (w: any) => ({ walls: Object.keys(w.walls ?? {}).length, draftWalls: Object.values(w.walls ?? {}).filter((x: any) => x?.draft).length, planned: (w.planned ?? []).length, pieces: (w.pieces ?? []).length, rooms: (w.rooms ?? []).length, upper: (w.upper ?? []).length, cols: Object.keys(w.cols ?? {}).length, stairs: Object.keys(w.stairs ?? {}).length, decks: Object.keys(w.decks ?? {}).length })
/** a beat: what the player sees now + a shot; `expect` = what a player would expect (logged next to what happened) */
const beat = async (name: string, note = '') => {
  await sleep(500)
  const s = await st(), w = await works(), f = `r${RUN}-${String(++nShot).padStart(2, '0')}-${slug(name)}.jpg`
  try { await p.screenshot({ path: `${out}/${f}`, type: 'jpeg', quality: 78 }) } catch { /* slow frame */ }
  const b = { n: nShot, name, note, shot: f, s, works: wsum(w), bag: await bag(), errs: errs.length }
  beats.push(b); writeFileSync(`${out}/r${RUN}-beats.json`, JSON.stringify({ run: RUN, spot: { X0, X1, Z0, Z1 }, beats, errs }, null, 1))
  log(`BEAT ${f} :: ${note}\n   on=${s?.on} tool=${s?.tool} placing=${s?.placing} cat=${s?.catalog} panels=[${s?.panels}] plan=[${s?.plan}] locked=${s?.locked} gap=${s?.gap}ms\n   hud=${JSON.stringify(s?.hud)}\n   hint="${s?.hint}"\n   bom="${s?.bom}" lines=${JSON.stringify(s?.bomLines)}\n   works=${JSON.stringify(b.works)} bag=${JSON.stringify(b.bag)}${s?.cut.length ? `\n   CUT OFF: ${JSON.stringify(s.cut)}` : ''}`)
  return s
}
// the bill as the game's own pure code computes it from the save: does the card agree?
const billCheck = async (label: string) => {
  const w = await works(), iv = await rd('open.inv.v1'), bk = await rd('open.bank.v1')
  try { const b = billWithStore(w, iv, bk) as any; const s = await st()
    const card = Object.fromEntries((s?.bomLines ?? []).map((l: any) => [l.id, l.need])), pure = Object.fromEntries((b.lines ?? []).map((l: any) => [l.id, l.n]))
    const same = JSON.stringify(card) === JSON.stringify(pure)
    log(`BILL ${label}: card ${JSON.stringify(card)} · pure ${JSON.stringify(pure)} · ${same ? 'AGREE' : 'DIFFER'} · bag ${JSON.stringify(await bag())}`)
    return { card, pure, same }
  } catch (e) { log(`BILL ${label}: pure bill threw ${String(e).slice(0, 120)}`); return null }
}

// ── driving ──
const B = <T,>(f: string, ...a: unknown[]) => p.evaluate((fn: string, x: unknown[]) => { const o = (window as any).__build; return o?.[fn]?.(...x) }, f, a).catch(() => null) as Promise<T>
const click = async (sel: string) => { const b = await p.evaluate((s: string) => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); if (r.width < 1) return null; return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (b) await p.mouse.click(b.x, b.y); await sleep(400); return !!b }
const has = (sel: string) => p.evaluate((s: string) => !!document.querySelector(s), sel)
const catOpen = () => p.evaluate(() => { const e = document.querySelector('[data-catalog]') as HTMLElement | null; return !!e && e.getBoundingClientRect().height > 2 })
const openCat = async () => { if (!(await catOpen())) await click('[data-act="wall-catalog"]'); await sleep(500); return catOpen() }
const showTab = async (sel: string) => { await p.evaluate((s: string) => { const t = document.querySelector(s)?.closest('[data-in-tab]')?.getAttribute('data-in-tab'); if (!t) return; const b = document.querySelector<HTMLElement>(`[data-cat-tab="${t}"]`); if (b && b.getAttribute('aria-pressed') !== 'true') b.click() }, sel); await sleep(400) }
const pickCard = async (key: string) => { await openCat(); const sel = `[data-catalog] [data-cat="${key}"]`; await showTab(sel); const r = await click(sel); await sleep(500); return r }
const press = async (k: string, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k as any); await sleep(250) } }
const hold = async (k: string, ms: number) => { await p.keyboard.down(k as any); await sleep(ms); await p.keyboard.up(k as any); await sleep(300) }
const view = async (x: number, z: number) => { await B('to', x, z); await sleep(2200) }
// aim the pointer at a ground point (m315's local linear fit of screen -> ground)
const aim = async (t: { x: number; z: number }) => {
  const at = async (gx: number, gy: number) => { await p.mouse.move(gx, gy); await sleep(160); return B<{ x: number; z: number } | null>('point') }
  let cx = 640, cy = 460, best = { x: cx, y: cy, d: Infinity }
  for (let it = 0; it < 6; it++) {
    const q0 = await at(cx, cy), qx = await at(cx + 30, cy), qy = await at(cx, cy + 30)
    if (!q0 || !qx || !qy) { cy -= 40; continue }
    const d0 = Math.hypot(q0.x - t.x, q0.z - t.z); if (d0 < best.d) best = { x: cx, y: cy, d: d0 }
    if (d0 < 0.15) break
    const a = (qx.x - q0.x) / 30, b = (qy.x - q0.x) / 30, c = (qx.z - q0.z) / 30, d = (qy.z - q0.z) / 30, det = a * d - b * c
    if (Math.abs(det) < 1e-9) break
    const ex = t.x - q0.x, ez = t.z - q0.z
    cx = Math.max(20, Math.min(1260, cx + (d * ex - b * ez) / det)); cy = Math.max(160, Math.min(700, cy + (-c * ex + a * ez) / det))
  }
  const q = await at(cx, cy); if (q) { const dd = Math.hypot(q.x - t.x, q.z - t.z); if (dd < best.d) best = { x: cx, y: cy, d: dd } }
  await p.mouse.move(best.x, best.y); await sleep(400); return best
}
const drag = async (a: { x: number; z: number }, b: { x: number; z: number }) => {
  const A = await aim(a), Bp = await aim(b)
  await p.mouse.move(A.x, A.y); await sleep(200); await p.mouse.down()
  for (let n = 1; n <= 10; n++) { await p.mouse.move(A.x + (Bp.x - A.x) * n / 10, A.y + (Bp.y - A.y) * n / 10); await sleep(60) }
  await sleep(300); await p.mouse.up(); await sleep(900)
  return Math.max(A.d, Bp.d)
}
const tapAt = async (g: { x: number; z: number }) => { const a = await aim(g); log(`TAP (${g.x.toFixed(1)}, ${g.z.toFixed(1)}) aim err ${a.d.toFixed(2)} m`); await p.mouse.click(a.x, a.y); await sleep(1000); return a.d }
const enterPlan = async () => {
  for (let i = 0; i < 3; i++) {
    await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, Math.PI / 4), TABLE.x + 1.6, TABLE.z + 1.6); await sleep(1800)
    const prompt = await p.evaluate(() => [...document.querySelectorAll('[data-hud]')].map(e => (e as HTMLElement).innerText).join(' | ').slice(0, 200))
    log('at table, HUD:', JSON.stringify(prompt))
    await press('KeyE'); await sleep(2500)
    if (await B('on')) return true
  }
  return false
}
const leave = async () => { if (await B('on')) await click('[data-act="land"]'); await sleep(1500); return !(await B('on')) }
/** a page key while planning: what opened? (a panel or a world action = the key leaked) */
const keyProbe = async (keys: string[], label: string) => {
  for (const k of keys) {
    const before = await st(); await press(k); await sleep(700); const after = await st()
    const newP = (after?.panels ?? []).filter(x => !(before?.panels ?? []).includes(x))
    const changed = newP.length || after?.on !== before?.on || after?.catalog !== before?.catalog || after?.placing !== before?.placing || after?.locked !== before?.locked
    log(`KEY ${label} ${k}: on ${before?.on}->${after?.on} cat ${before?.catalog}->${after?.catalog} placing ${before?.placing}->${after?.placing} locked ${before?.locked}->${after?.locked} new panels [${newP}] hud ${JSON.stringify(after?.hud)}`)
    if (changed) await beat(`key-${label}-${k}`, `${k} while ${label}: new panels [${newP}] on=${after?.on} cat=${after?.catalog} placing=${after?.placing}`)
    if (newP.length) { await press('Escape'); await sleep(600) }   // shut what leaked (and note what Esc then did)
  }
}

// ── 0. load ──
await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&home=1`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => !!(window as any).__ather?.tp, { timeout: 240000, polling: 1000 })
await sleep(4000)
log('signed in:', await p.evaluate(() => fetch('/api/me', { cache: 'no-store' }).then(r => r.status + ' ' + r.statusText).catch(e => String(e))))
await beat('loaded', 'the plot, before planning')
// the "Click to play" card: a player clicks the canvas
await p.mouse.click(640, 480); await sleep(1500)

// ── the walk (order varies by run) ──
async function sCamera() {
  const v0 = await B<any>('view'); await hold('KeyW', 1200); await hold('KeyD', 1200); const v1 = await B<any>('view')
  await hold('KeyQ', 900); const v2 = await B<any>('view'); await p.mouse.move(640, 420); for (let i = 0; i < 6; i++) { await p.mouse.wheel({ deltaY: -240 }); await sleep(120) } await sleep(900); const v3 = await B<any>('view')
  for (let i = 0; i < 14; i++) { await p.mouse.wheel({ deltaY: 300 }); await sleep(100) } await sleep(1200); const v4 = await B<any>('view')
  log(`CAMERA start ${JSON.stringify(v0)} · after W+D ${JSON.stringify(v1)} · after Q ${JSON.stringify(v2)} · wheel in ${JSON.stringify(v3)} · wheel out ${JSON.stringify(v4)}`)
  await beat('camera-zoomed-out', `WASD/Q/wheel: h ${v0?.h?.toFixed?.(1)} -> in ${v3?.h?.toFixed?.(1)} -> out ${v4?.h?.toFixed?.(1)}`)
  await hold('KeyD', 7000); const v5 = await B<any>('view'); await beat('camera-pan-far-east', `held D 7 s: view x ${v5?.x?.toFixed?.(1)} (plot east edge x=${EDGE_X}, margin 6)`)
  await hold('KeyS', 7000); const v6 = await B<any>('view'); await beat('camera-pan-far-south', `held S 7 s: view z ${v6?.z?.toFixed?.(1)} (plot south edge z=150)`)
  // a right-drag pans
  await p.mouse.move(640, 400); await p.mouse.down({ button: 'right' }); for (let i = 1; i <= 8; i++) { await p.mouse.move(640 - i * 30, 400); await sleep(60) } await p.mouse.up({ button: 'right' }); await sleep(800)
  const v7 = await B<any>('view'); log(`CAMERA right-drag: ${JSON.stringify(v7)}`)
  await hold('KeyZ', 900); for (let i = 0; i < 6; i++) { await p.mouse.wheel({ deltaY: -200 }); await sleep(100) }
  await view(S!.x, S!.z)
}
async function sCatalog() {
  await press('KeyE'); await sleep(900); const s = await st(); log(`E in plan mode -> catalog ${s?.catalog}`)
  for (const t of ['homes', 'rooms', 'exterior']) { await p.evaluate(() => { const e = document.querySelector<HTMLElement>('[data-catalog]'); if (e) e.scrollTop = 0 }); await sleep(300); await click(`[data-cat-tab="${t}"]`); await sleep(600)
    const cards = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-catalog] [data-cat]')].filter(e => e.getBoundingClientRect().height > 2).map(e => `${e.getAttribute('data-cat')}${e.getAttribute('data-lit') === 'true' ? '' : '(dim)'}: ${e.innerText.replace(/\s+/g, ' ').slice(0, 70)}`))
    const pads = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-catalog] [data-pick]')].filter(e => e.getBoundingClientRect().height > 2).map(e => `${e.getAttribute('data-pick')}(${e.getAttribute('data-state')})`))
    log(`CATALOG tab ${t}: ${cards.length} cards${pads.length ? ` · pads ${pads.join(' ')}` : ''}\n   ${cards.join('\n   ')}`)
    // scroll the catalog to its end (a card past the fold?)
    const sc = await p.evaluate(() => { const e = document.querySelector<HTMLElement>('[data-catalog]'); if (!e) return null; const r = { sh: e.scrollHeight, ch: e.clientHeight }; e.scrollTop = e.scrollHeight; return r })
    await beat(`catalog-${t}`, `tab ${t}: ${cards.length} cards, scroll ${JSON.stringify(sc)}`)
  }
  // a Pad card: what does tapping it show?
  await p.evaluate(() => { const e = document.querySelector<HTMLElement>('[data-catalog]'); if (e) e.scrollTop = 0 }); await click('[data-cat-tab="rooms"]'); await click('[data-catalog] [data-pick]'); await sleep(700)
  await beat('catalog-pad-card', 'tapped the first Pad')
  await press('KeyE'); await sleep(700); log(`E again -> catalog ${(await st())?.catalog}`)
}
async function sWalls() {
  await view(S!.x, S!.z); await pickCard('walls:goldwood'); await sleep(400)
  await beat('walls-picked', 'Catalog: Goldwood walls picked (what does the screen say to do now?)')
  const d1 = await drag({ x: X0, z: Z0 }, { x: X1, z: Z0 }); const d2 = await drag({ x: X1, z: Z0 }, { x: X1, z: Z1 })
  const d3 = await drag({ x: X1, z: Z1 }, { x: X0, z: Z1 }); const d4 = await drag({ x: X0, z: Z1 }, { x: X0, z: Z0 })
  await beat('walls-6x6-drawn', `four drags round a 6x6 (aim err ${[d1, d2, d3, d4].map(d => d.toFixed(2))})`); await billCheck('6x6 room')
  // a wall drawn straight across the drawn room (a divider) and one off the plot, over the east edge
  await drag({ x: X0, z: S!.z }, { x: X1, z: S!.z }); await beat('walls-divider', 'a divider across the room'); await billCheck('divider')
  await view(EDGE_X - 2, S!.z); const de = await drag({ x: EDGE_X - 3, z: S!.z + 1 }, { x: EDGE_X + 4, z: S!.z + 1 })
  await beat('walls-across-plot-edge', `a wall dragged from 3 m inside to 4 m past the east edge (aim ${de.toFixed(2)})`)
  await view(S!.x, S!.z)
}
async function sCuts() {
  await pickCard('door'); await beat('door-picked', 'Door picked'); await tapAt({ x: X0 + 2, z: Z0 }); await beat('door-cut', 'tapped the north wall'); await billCheck('door')
  await pickCard('window'); await tapAt({ x: X1, z: Z0 + 2 }); await beat('window-cut', 'tapped the east wall'); await billCheck('window')
  await pickCard('window'); await tapAt({ x: S!.x + 1.2, z: S!.z + 1.4 }); await beat('window-on-nothing', 'window tapped on open floor (no wall)')
  await pickCard('column'); await tapAt({ x: X0 - 3, z: Z0 - 3 }); await beat('column', 'a column on a grid corner outside the room'); await billCheck('column')
  await pickCard('railing'); await drag({ x: X0, z: Z1 + 3 }, { x: X1, z: Z1 + 3 }); await beat('railing', 'a railing run south of the room'); await billCheck('railing')
  await pickCard('floor'); await drag({ x: X1 + 2, z: Z0 }, { x: X1 + 5, z: Z0 + 3 }); await beat('open-floor', 'an open floor (patio) east of the room'); await billCheck('patio')
  await pickCard('stairs'); await tapAt({ x: S!.x + 1.5, z: S!.z + 1.5 }); await beat('stairs', 'stairs inside the room'); await billCheck('stairs')
  const paint = await p.evaluate(() => document.querySelector('[data-catalog] [data-cat^="paint:"]')?.getAttribute('data-cat'))
  if (paint) { await pickCard(paint); await beat('paint-picked', `${paint} picked`); await tapAt({ x: S!.x - 1, z: S!.z - 1.5 }); await beat('paint-room', 'painted the room'); await billCheck('paint') }
}
async function sPieces() {
  await openCat(); const pieces = await p.evaluate(() => { const e = document.querySelectorAll('[data-catalog] [data-cat^="piece:"]'); return [...e].map(x => x.getAttribute('data-cat')) })
  log(`PIECES in the catalog: ${pieces.join(' ')}`)
  const pc = pieces.find(x => /slab$/.test(x ?? '')) ?? pieces[0]; if (!pc) return
  await view(X0 - 6, Z0 - 1); await pickCard(pc!); await aim({ x: X0 - 6, z: Z0 - 2 })
  await beat('piece-ghost', `${pc} on the pointer: the ghost + its bar`)
  await press('KeyR'); await press('KeyG'); await press('KeyT'); await beat('piece-r-g-t', 'pressed R, G, T on the ghost')
  if (RUN !== 5) await keyProbe(['KeyM', 'KeyI', 'Tab', 'KeyC', 'KeyJ', 'Space'], 'placing')
  if (!(await has('[data-act="place"]'))) { await pickCard(pc!); await aim({ x: X0 - 6, z: Z0 - 2 }) }
  await p.mouse.click((await aim({ x: X0 - 6, z: Z0 - 2 })).x, (await aim({ x: X0 - 6, z: Z0 - 2 })).y); await sleep(1000)
  await beat('piece-placed', `clicked to place ${pc}`); await billCheck('piece')
  // overlap: the same piece on the same spot
  if (!(await has('[data-act="place"]'))) await pickCard(pc!)
  const a = await aim({ x: X0 - 6, z: Z0 - 2 }); await beat('piece-overlap-ghost', 'a 2nd ghost on top of the first'); await p.mouse.click(a.x, a.y); await sleep(1000)
  await beat('piece-overlap-click', 'clicked to place it on top');
  // inside the drafted wall line
  if (!(await has('[data-act="place"]'))) await pickCard(pc!)
  const w = await aim({ x: X0 + 2, z: Z0 }); await p.mouse.click(w.x, w.y); await sleep(1000); await beat('piece-on-wall-line', 'placed across the drafted north wall')
  // the plot edge, and past it
  await view(EDGE_X - 2, S!.z - 4); if (!(await has('[data-act="place"]'))) await pickCard(pc!)
  const e1 = await aim({ x: EDGE_X - 0.4, z: S!.z - 4 }); await beat('piece-at-edge-ghost', 'ghost straddling the east plot edge'); await p.mouse.click(e1.x, e1.y); await sleep(1000)
  await beat('piece-at-edge', 'clicked on the edge')
  if (!(await has('[data-act="place"]'))) await pickCard(pc!)
  const e2 = await aim({ x: EDGE_X + 3, z: S!.z - 4 }); await p.mouse.click(e2.x, e2.y); await sleep(1000); await beat('piece-past-edge', `clicked 3 m past the edge (aim ${e2.d.toFixed(2)})`)
  await press('Escape'); await sleep(600); await beat('piece-esc', 'Esc with a ghost up (cancel the ghost, stay planning?)')
  // a piece placed: click it (Turn / Pick up)
  await view(X0 - 6, Z0 - 2); const c = await aim({ x: X0 - 6, z: Z0 - 2 }); await p.mouse.click(c.x, c.y); await sleep(1200)
  await beat('piece-clicked', 'clicked the placed piece (no tool): what opens?')
  if (await click('[data-act="turn-piece"]')) await beat('piece-turned', 'Turn on the placed piece')
  if (await click('[data-act="pickup-piece"]')) await beat('piece-picked-up', 'Pick up on the placed piece')
  await press('Escape'); await sleep(500)
}
async function sPads() {
  await view(S!.x, S!.z - 13); await openCat(); await click('[data-cat-tab="rooms"]'); await sleep(500)
  const pick = await p.evaluate(() => [...document.querySelectorAll('[data-catalog] [data-pick]')].map(e => e.getAttribute('data-pick') + ':' + e.getAttribute('data-state')))
  log(`PADS ${pick.join(' ')}`); const k = (pick.find(x => /ready/.test(x ?? '')) ?? pick.find(x => /rinnshop/.test(x ?? '')) ?? pick[1] ?? pick[0])?.split(':')[0]
  if (!k) return
  await click(`[data-catalog] [data-pick="${k}"]`); await sleep(700); await beat(`pad-card-${k}`, `the ${k} card`)
  const logs0 = await count('goldwood_log')
  const built = await click(`[data-build-card="${k}"] [data-act="build"] button`); await sleep(1200); await beat(`pad-ghost-${k}`, `pressed Build/Set on ${k}: ${built}`)
  const a = await aim({ x: S!.x, z: S!.z - 13 }); await p.mouse.click(a.x, a.y); await sleep(1800)
  await beat(`pad-placed-${k}`, `placed ${k} (logs ${logs0} -> ${await count('goldwood_log')})`)
  // a 2nd pad right on top of the first
  await openCat(); await click('[data-cat-tab="rooms"]'); await click(`[data-catalog] [data-pick="${k}"]`); await click(`[data-build-card="${k}"] [data-act="build"] button`); await sleep(800)
  const b = await aim({ x: S!.x + 1, z: S!.z - 12 }); await beat(`pad-overlap-ghost-${k}`, 'a 2nd pad ghost over the first'); await p.mouse.click(b.x, b.y); await sleep(1500)
  await beat(`pad-overlap-click-${k}`, `clicked (logs now ${await count('goldwood_log')})`); await press('Escape'); await sleep(400)
}
async function sErase() {
  await view(S!.x, S!.z); await click('[data-tool="erase"]'); await aim({ x: X0 + 1, z: Z1 }); await beat('erase-aim-wall', 'Erase aimed at the drafted south wall')
  const before = wsum(await works()); await drag({ x: X0, z: Z1 }, { x: X0 + 2, z: Z1 }); const after = wsum(await works())
  await beat('erase-drag', `erase drag 2 m: walls ${before.walls} -> ${after.walls}`); await billCheck('erased 2 m')
  await aim({ x: X0 - 6, z: Z0 - 2 }); await beat('erase-aim-piece', 'Erase aimed at the planned piece'); await p.mouse.click(640, 400).catch(() => {})
  await click('[data-tool="erase"]')
}
async function sPlanActs() {
  await beat('plan-card', 'the materials card as it stands')
  await click('[data-act="edit-plan"] button'); await sleep(1500); await beat('edit-plan', 'Edit pressed (view flies to the plan, Erase on)')
  await click('[data-act="edit-plan"] button'); await sleep(800); await beat('edit-done', 'Done pressed')
  await click('[data-act="cancel-plan"] button'); await sleep(600); await beat('cancel-ask', 'Cancel plan -> the ask')
  await press('KeyM'); await sleep(700); await beat('cancel-ask-then-M', 'pressed M with the ask up'); await press('Escape'); await sleep(500)
  if (!(await B('on'))) { log('Esc left plan mode from the ask'); await enterPlan() }
  if (await has('[data-act="keep-plan"]')) { await click('[data-act="keep-plan"] button'); await beat('keep-it', 'Keep it') }
}
async function sFloors() {
  await view(S!.x, S!.z); await click('[data-floor-switch] [data-floor="1"]'); await sleep(900); await beat('floor-2', 'Floor 2 on the left switch')
  await pickCard('walls:goldwood'); await drag({ x: X0, z: Z0 }, { x: X0 + 3, z: Z0 }); await beat('floor-2-wall', 'a 3 m wall on floor 2'); await billCheck('floor 2 wall')
  await click('[data-floor-switch] [data-floor="2"]'); await sleep(900); await beat('floor-3', 'Floor 3 (nothing below it on 2 but one wall)')
  await click('[data-floor-switch] [data-floor="0"]'); await sleep(900); await beat('floor-1-again', 'back to floor 1')
}
async function sHouse() {
  await click('[data-act="house-settings"]'); await sleep(700); await beat('house-panel', 'House')
  const opts = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-house-options] button')].map(b => b.innerText.replace(/\s+/g, ' ').trim()))
  log(`HOUSE options: ${JSON.stringify(opts)}`)
  if (await click('[data-act="walls-down"]')) await beat('walls-down', 'Walls down')
  await click('[data-act="walls-down"]')
  for (const o of opts.slice(0, 6)) { const hit = await p.evaluate((t: string) => { const b = [...document.querySelectorAll<HTMLElement>('[data-house-options] button')].find(x => x.innerText.replace(/\s+/g, ' ').trim() === t); if (!b) return false; b.click(); return true }, o); if (hit) { await sleep(700); await beat(`house-${o}`, `House option "${o}"`) } }
  await billCheck('house options'); await click('[data-act="house-settings"]')
}
async function sKeysFlying() { await keyProbe(['KeyM', 'KeyI', 'Tab', 'KeyC', 'KeyJ', 'KeyP', 'KeyU', 'KeyO', 'Space', 'KeyF', 'KeyX', 'KeyB', 'KeyH', 'Digit1', 'Digit2'], 'flying') }
async function sRapid() {
  for (let i = 0; i < 9; i++) { await click('[data-act="wall-catalog"]'); await sleep(60) } await sleep(800); await beat('rapid-catalog-x9', 'Catalog clicked 9 times fast (should be open)')
  for (let i = 0; i < 6; i++) { await click('[data-tool="erase"]'); await sleep(40) } await sleep(600); await beat('rapid-erase-x6', 'Erase clicked 6 times fast')
  const b0 = await bag(), w0 = wsum(await works())
  const bb = await p.evaluate(() => { const e = document.querySelector('[data-act="build-plan"] button') as HTMLButtonElement | null; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, dis: e.disabled } })
  if (bb) { for (let i = 0; i < 5; i++) await p.mouse.click(bb.x, bb.y); await sleep(1500) }
  await beat('rapid-build-x5', `Build clicked 5x fast (disabled=${bb?.dis}): bag ${JSON.stringify(b0)} -> ${JSON.stringify(await bag())}, works ${JSON.stringify(w0)} -> ${JSON.stringify(wsum(await works()))}`)
}
async function sBuild() {
  const pre = await billCheck('before Build'), b0 = await bag()
  if (!(await click('[data-act="build-plan"] button'))) { await beat('no-build-button', 'no Build button'); return }
  await sleep(2500); const b1 = await bag()
  await beat('built', `Build: bag ${JSON.stringify(b0)} -> ${JSON.stringify(b1)} · the bill said ${JSON.stringify(pre?.card)}`)
}
async function sExitMidPlacement() {
  await openCat(); const pieces = await p.evaluate(() => [...document.querySelectorAll('[data-catalog] [data-cat^="piece:"]')].map(x => x.getAttribute('data-cat')))
  const pc = pieces[0] ?? (await p.evaluate(() => document.querySelector('[data-catalog] [data-cat^="piece:"]')?.getAttribute('data-cat')))
  if (pc) { await pickCard(pc); await aim({ x: S!.x, z: S!.z + 6 }); await beat('ghost-then-back', `${pc} on the pointer, then 'Back to the garden'`) }
  await click('[data-act="land"]'); await sleep(2000); await beat('landed-mid-placement', 'landed with a ghost up: is it gone? keeper free?')
  await hold('KeyW', 1500); await beat('walk-after-land', 'W after landing (keeper moves? ghost?)')
}
async function sReload(label: string) {
  const w0 = wsum(await works()); await p.reload({ waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.tp, { timeout: 240000, polling: 1000 }); await sleep(5000)
  await p.mouse.click(640, 480); await sleep(1200)
  const w1 = wsum(await works()); await beat(`reload-${label}`, `reload: works ${JSON.stringify(w0)} -> ${JSON.stringify(w1)}`)
  const cloud = await p.evaluate(() => fetch('/api/save', { cache: 'no-store' }).then(r => r.status).catch(() => -1)); log(`cloud /api/save GET: ${cloud}`)
}

const entered = await enterPlan(); await beat('entered-plan', `E at the table -> plan mode ${entered}`)
if (!entered) { log('could not enter plan mode'); }
else if (RUN === 1) {
  await sCamera(); await sKeysFlying(); await sCatalog(); await sWalls(); await sCuts(); await sPieces(); await sPads(); await sErase(); await sPlanActs(); await sFloors(); await sHouse(); await sRapid()
  // exit with an unsaved (unbuilt) draft, then reload, then come back
  await leave(); await beat('left-with-draft', 'Back to the garden with an unbuilt plan'); await sReload('draft')
  await enterPlan(); await beat('re-entered', 'back at the table: is the plan there?'); await billCheck('after reload'); await sBuild()
  await press('Escape'); await sleep(1500); await beat('esc-out', 'Esc (nothing on the pointer) -> lands?')
  await sReload('built')
} else if (RUN === 2) {
  await sExitMidPlacement(); await enterPlan(); await sWalls(); await press('Escape'); await sleep(1500); await beat('esc-with-wall-tool', 'Esc with the walls tool on (no ghost)')
  await sReload('esc-draft'); await enterPlan(); await beat('re-entered', 'plan there after Esc + reload?'); await billCheck('after reload')
  await sPieces(); await sPads(); await sKeysFlying(); await sPlanActs()
  await click('[data-act="cancel-plan"] button'); await click('[data-act="cancel-plan-yes"] button'); await sleep(900); await beat('thrown-away', 'Cancel plan -> Throw it away'); await billCheck('thrown away')
  await sReload('thrown'); await enterPlan(); await beat('after-throw-reload', 'plan mode after throw-away + reload')
  await sCamera()
} else if (RUN === 5) {
  // pieces only, no key probe in the way: place / overlap / wall line / edge, then Build them and reload
  await sPieces(); if (!(await B('on'))) await enterPlan(); await billCheck('pieces planned'); await sBuild(); await sReload('pieces-built'); await enterPlan(); await beat('re-entered5', 'after building pieces + reload')
} else if (RUN === 3) {
  // pieces + Pads + keys while a ghost is up + Build with planned pieces; then Esc on the Cancel ask
  await sPieces(); if (!(await B('on'))) await enterPlan()
  await sPads(); if (!(await B('on'))) await enterPlan()
  await sWalls(); await sBuild(); await sReload('after-build3'); await enterPlan(); await beat('re-entered3', 'after Build + reload')
  await sCuts(); await sPlanActs(); await sRapid()
} else {
  await sWalls(); await sCuts(); await beat('empty-bag-bill', 'an EMPTY bag: the bill'); await sRapid(); await sCatalog(); await sPads(); await sHouse(); await sFloors()
  await leave(); await sReload('empty')
}
log(`DONE run ${RUN}: ${beats.length} beats, ${errs.length} errors${errs.length ? '\n  ' + [...new Set(errs)].slice(0, 20).join('\n  ') : ''}`)
writeFileSync(`${out}/r${RUN}-beats.json`, JSON.stringify({ run: RUN, spot: { X0, X1, Z0, Z1 }, beats, errs }, null, 1))
await br.close()
process.exit(0)
