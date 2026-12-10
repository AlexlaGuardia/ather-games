// M529 + M530 (12-10): PASS/FAIL check of the planning keys, against prod at 1280x800 on the EliteDesk, a SEEDED dummy keeper (dummy-m526-*).
//   M529: with a piece on the pointer AND with nothing on it, every page key (M I Tab J P U C O Space) opens nothing, planning stays,
//         and the ghost stays up (before the fix M opened the fold map over planning: r3-05). Esc then cancels the ghost, planning stays.
//   M530: Esc on "Throw the plan away?" closes the ask and planning stays, the plan untouched (before: planning left, 3/3 runs).
// Box:  npx tsx scripts/seeded-edesk.mts m529-plan-keys     (seeds, runs this via edesk-check, tears down to 0)
// Driver helpers copied from scripts/m526-planning-walk.mts (the M526 tester's own; that file stays the tester's).
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { TABLE, KEEP_CLEAR } from '../src/app/shimmer/open/ather/rooms'
import { STARTING_SQUARES, squareAt, sqId } from '../src/app/shimmer/open/ather/plot'
import { billWithStore } from '../src/app/shimmer/open/ather/plot-store-bill'
import { loadSeed } from './lib/test-keepers.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m529-2026-12-10'), RUN = Number(flag('--run', '1'))
mkdirSync(out, { recursive: true })
const SEED = loadSeed('m529-plan-keys'), K = SEED.keepers[0]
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
  if (sessionStorage.getItem('m529')) return; sessionStorage.setItem('m529', '1')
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
log('signed in:', await p.evaluate(() => fetch('/api/auth/session', { cache: 'no-store' }).then(r => r.json()).then(j => !!j?.session).catch(e => String(e))))   // M532: was /api/me, a route that does not exist (its 404 = the beats' errs=2)
await beat('loaded', 'the plot, before planning')
// the "Click to play" card: a player clicks the canvas
await p.mouse.click(640, 480); await sleep(1500)

// ── the check ──
let pass = 0; const fails: string[] = []
const ok = (c: boolean, m: string) => { if (c) { pass++; log('PASS', m) } else { fails.push(m); log('FAIL', m) } }
const KEYS = ['KeyM', 'KeyI', 'Tab', 'KeyJ', 'KeyP', 'KeyU', 'KeyC', 'KeyO', 'Space']
const probe = async (label: string, wantPlacing: boolean) => {
  for (const k of KEYS) {
    const before = await st(); await press(k); await sleep(600); const after = await st()
    const newP = (after?.panels ?? []).filter(x => !(before?.panels ?? []).includes(x))
    ok(!newP.length && after?.on === true && after?.placing === wantPlacing && !after?.locked, `${label}: ${k} opens nothing, planning stays (new panels [${newP}] on=${after?.on} placing=${after?.placing})`)
    if (newP.length) { await beat(`leak-${label}-${k}`, `${k} leaked: [${newP}]`); await press('Escape'); await sleep(500); if (!(await B('on'))) await enterPlan() }
  }
}
ok(await enterPlan(), 'E at the table: planning')
await view(S!.x, S!.z)
await openCat(); const pieces = await p.evaluate(() => [...document.querySelectorAll('[data-catalog] [data-cat^="piece:"]')].map(x => x.getAttribute('data-cat')))
const pc = pieces.find(x => /slab$/.test(x ?? '')) ?? pieces[0]
ok(!!pc, `a piece in the catalog (${pc})`)
await pickCard(pc!); await aim({ x: S!.x - 2, z: S!.z - 2 })
let s0 = await beat('a-ghost-up', `${pc} on the pointer`)
ok(!!s0?.placing && s0?.on === true, 'a ghost is up in planning')
// M529 leg 1: every page key with a piece on the pointer
await probe('placing', true)
await beat('b-keys-while-placing', 'pressed M I Tab J P U C O Space with the ghost up')
// place it (a planned piece = a plan to throw away later), then Esc cancels the ghost, planning stays
const a = await aim({ x: S!.x - 2, z: S!.z - 2 }); await p.mouse.click(a.x, a.y); await sleep(1200)
const w1 = await works(); ok((w1.planned ?? []).length >= 1, `the piece is planned (planned=${(w1.planned ?? []).length})`)
if (!(await has('[data-act="place"]'))) { await pickCard(pc!); await aim({ x: S!.x + 3, z: S!.z + 3 }) }
await press('Escape'); await sleep(700); s0 = await st()
ok(s0?.on === true && !s0?.placing && !(s0?.panels ?? []).length, `Esc with a ghost: the ghost goes, planning stays (on=${s0?.on} placing=${s0?.placing} panels=[${s0?.panels}])`)
// M529 leg 2: every page key with nothing on the pointer
if (await catOpen()) { await press('KeyE'); await sleep(500) }
await probe('flying', false)
await beat('c-keys-while-flying', 'pressed M I Tab J P U C O Space, nothing on the pointer')
// M530: Cancel plan -> the ask -> Esc
const planned0 = ((await works()).planned ?? []).length, bag0 = await bag()
ok(await click('[data-act="cancel-plan"] button'), 'Cancel plan clicked')
ok(await has('[data-act="keep-plan"]'), 'the ask is up ("Throw the plan away?")')
await beat('d-ask-up', 'Cancel plan: the ask')
await press('Escape'); await sleep(900); const s1 = await st()
ok(s1?.on === true, `Esc on the ask: planning stays (on=${s1?.on})`)
ok(!(await has('[data-act="keep-plan"]')) && await has('[data-act="cancel-plan"]'), 'Esc on the ask: the ask closes, Cancel plan is back (= Keep it)')
const planned1 = ((await works()).planned ?? []).length
ok(planned1 === planned0 && planned0 > 0, `the plan is untouched (${planned0} -> ${planned1} planned)`)
ok(JSON.stringify(await bag()) === JSON.stringify(bag0), 'nothing spent')
await beat('e-esc-on-ask', 'Esc on the ask: still planning, the plan kept')
// a 2nd Esc now leaves planning (nothing open, nothing on the pointer)
await press('Escape'); await sleep(900); ok((await B('on')) === false, 'a 2nd Esc (nothing open) leaves planning, as before')
await beat('f-second-esc', 'a 2nd Esc: back at the table')
ok(!errs.some(e => e.startsWith('pageerror')), `no page errors (${errs.filter(e => e.startsWith('pageerror')).length})`)
log(`${fails.length ? 'FAIL' : 'ALL PASS'} m529-plan-keys: ${pass} passed, ${fails.length} failed${fails.length ? '\n  ' + fails.join('\n  ') : ''}`)
await br.close()
process.exit(fails.length ? 1 : 0)
