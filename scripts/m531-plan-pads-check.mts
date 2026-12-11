// M531 s1 (12-10, Alex: plan first / pay on build): PASS/FAIL against prod at 1280x800 on the EliteDesk, a SEEDED dummy keeper (dummy-m526-*).
//   A Rinn Pad set from planning joins the plan: the bag's 40 logs stay 40, nothing stands, the plan card bills 16 logs and names the Pad.
//   Cancel plan: the Pad is gone, logs unchanged. Plan it again, Build: logs 40 -> 24 (paid once), the Pad stands and its raise starts at Build.
//   (before the fix: placing paid at once, 40 -> 24, scaffolding up, the plan card never showed it: M526 r3-16/17)
// Box:  npx tsx scripts/seeded-edesk.mts m531-plan-pads     (seeds, runs this via edesk-check, tears down to 0)
// Driver helpers copied from scripts/m529-plan-keys-check.mts.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { TABLE, KEEP_CLEAR } from '../src/app/shimmer/open/ather/rooms'
import { STARTING_SQUARES, squareAt, sqId } from '../src/app/shimmer/open/ather/plot'
import { billWithStore } from '../src/app/shimmer/open/ather/plot-store-bill'
import { loadSeed } from './lib/test-keepers.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m531-2026-12-10'), RUN = Number(flag('--run', '1'))
mkdirSync(out, { recursive: true })
const SEED = loadSeed('m531-plan-pads'), K = SEED.keepers[0]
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
  slots[0] = { id: 'goldwood_log', n: 40 }
  return { v: 1, slots, gifts: ['bait1'] } }
const TUT = { v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: [], gifts: ['pruner', 'spike'], b2: 'none', baitDay: null, m70: 'none', m70node: null, m70side: 'none', folded: true }
await p.setCookie({ name: 'ather_session', value: K.cookie, domain: new URL(url).hostname, path: '/', httpOnly: true })
await p.evaluateOnNewDocument((s: any) => {
  if (sessionStorage.getItem('m531')) return; sessionStorage.setItem('m531', '1')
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
const LOG0 = 40, COST = 16
const pads = () => p.evaluate(() => document.querySelector('[data-plan-bom] [data-bom-pads]')?.getAttribute('data-bom-pads') ?? '')
const planPad = async (label: string) => {
  await openCat(); await showTab('[data-catalog] [data-pick="rinnshop"]')
  ok(await click('[data-catalog] [data-pick="rinnshop"]'), `${label}: the Rinn Pad icon in the catalog`)
  await sleep(700)
  ok(await click('[data-build-card="rinnshop"] [data-act="build"] button'), `${label}: the card's Build (= plan it)`)
  await sleep(900)
  const a = await aim({ x: S!.x, z: S!.z }); await beat(`${label}-ghost`, 'the Pad on the pointer'); await p.mouse.click(a.x, a.y); await sleep(1500)
}
ok(await enterPlan(), 'E at the table: planning')
// s1b (review-M531 r1-03/r1-07: the 'Click to play' intro card sat over the builder): the builder is a mouse UI, no intro card over it.
// This run never gets a pointer lock (headless), the same as a keeper who walked to the table on the keys and pressed E unlocked.
ok(!(await has('[data-intro-card]')), 'no Click-to-play intro card over the builder')
await view(S!.x, S!.z)
ok((await bag()).log === LOG0, `seeded bag: ${LOG0} logs (${(await bag()).log})`)
// 1. place a Pad from planning: nothing paid, nothing standing, on the card
await planPad('a')
const saidA = await p.evaluate(() => document.body.innerText).catch(() => '')   // lark 12-10d C1 (signed): read before the toast's 5 s run out
let w = await works(), s = await beat('a-planned', 'a Rinn Pad set from planning')
ok(saidA.includes('Rinn Pad planned. Build pays for it and raises it.'), 'lark 12-10d C1: "Rinn Pad planned. Build pays for it and raises it."')
ok(/\b1 Rinn Pad\b/.test(s?.bom ?? '') && !/ x Rinn/.test(s?.bom ?? ''), `lark 12-10d C3: the plan card's Pad line "1 Rinn Pad" (${JSON.stringify(s?.bom)})`)
ok((w.plannedRooms ?? []).length === 1 && (w.rooms ?? []).length === 0, `the Pad is PLANNED, nothing stands (planned=${(w.plannedRooms ?? []).length} rooms=${(w.rooms ?? []).length})`)
ok((await bag()).log === LOG0, `logs unchanged at planning (${(await bag()).log})`)
ok((await pads()) === 'rinnshop:1', `the plan card names the Pad (data-bom-pads='${await pads()}')`)
ok((s?.bomLines ?? []).some((l: any) => l.id === 'goldwood_log' && l.need === COST), `the bill: ${COST} logs (${JSON.stringify(s?.bomLines)})`)
const bc = await billCheck('a'); ok(!!bc?.same, 'the card agrees with the pure bill')
// 2. Cancel plan: gone, logs unchanged
ok(await click('[data-act="cancel-plan"] button'), 'Cancel plan clicked'); await sleep(600)
ok(await click('[data-act="cancel-plan-yes"] button'), 'Throw it away clicked'); await sleep(1200)
w = await works(); await beat('b-cancelled', 'Cancel plan')
ok(!(w.plannedRooms ?? []).length && !(w.rooms ?? []).length, `Cancel plan: the Pad is gone (planned=${(w.plannedRooms ?? []).length} rooms=${(w.rooms ?? []).length})`)
ok((await bag()).log === LOG0, `logs unchanged after Cancel (${(await bag()).log})`)
ok(!(await has('[data-plan-bom]')), 'the plan card is gone')
// 3. plan it again, Build: paid once, the raise starts now
await planPad('c')
w = await works(); ok((w.plannedRooms ?? []).length === 1 && (await bag()).log === LOG0, `planned again, logs ${(await bag()).log}`)
const tBuild = Date.now()
// lark 12-10d C7: the Build toast is an 'item' line (1.8 s): record every text the page adds from the click on (a slow box reads it late)
await p.evaluate(() => { const w = window as any; w.__said531 = ''; new MutationObserver(ms => { for (const m of ms) { for (const n of m.addedNodes) w.__said531 += ' ' + (n.textContent ?? ''); if (m.type === 'characterData') w.__said531 += ' ' + (m.target.textContent ?? '') } }).observe(document.body, { childList: true, subtree: true, characterData: true }) }).catch(() => {})
ok(await click('[data-act="build-plan"] button'), 'Build clicked'); await sleep(1500)
const saidD = await p.evaluate(() => (window as any).__said531 ?? '').catch(() => '') as string
ok(saidD.includes('Built. The Rinn Pad rises in 90 s.') && !saidD.includes('scaffolding'), 'lark 12-10d C7: "Built. The Rinn Pad rises in 90 s."')
w = await works(); await beat('d-built', 'Build')
const room = (w.rooms ?? [])[0]
ok((w.rooms ?? []).length === 1 && !(w.plannedRooms ?? []).length && room?.kind === 'rinnshop', `Build: the Pad stands (rooms=${(w.rooms ?? []).length} planned=${(w.plannedRooms ?? []).length})`)
ok((await bag()).log === LOG0 - COST, `logs debited once: ${LOG0} -> ${(await bag()).log} (want ${LOG0 - COST})`)
ok(!!room && Math.abs(room.placedAt - tBuild) < 120000 && room.doneAt - room.placedAt === 90000 && room.doneAt > Date.now() - 5000, `the raise starts at Build (placedAt ${room ? ((room.placedAt - tBuild) / 1000).toFixed(1) : '?'} s from Build, raising ${room ? (room.doneAt - room.placedAt) / 1000 : '?'} s)`)
await sleep(2500); ok((await bag()).log === LOG0 - COST, `still ${LOG0 - COST} logs a moment later (no second charge)`)
await beat('e-raising', 'the Pad raising after Build')
ok(!errs.some(e => e.startsWith('pageerror')), `no page errors (${errs.filter(e => e.startsWith('pageerror')).length})`)
log(`${fails.length ? 'FAIL' : 'ALL PASS'} m531-plan-pads: ${pass} passed, ${fails.length} failed${fails.length ? '\n  ' + fails.join('\n  ') : ''}`)
await br.close()
process.exit(fails.length ? 1 : 0)
