// M532 (12-10): PASS/FAIL check of the M526 planning polish, against prod at 1280x800 on the EliteDesk, a SEEDED dummy keeper (dummy-m526-*).
//   (1) planning toasts: one at a time, placed under the plan bar (never under it), gone after a short life, gone on leaving planning
//   (2) Catalog: no card line cut off (the cost in full), the tabs + Floor toggle pinned when the list scrolls
//   (3) a wall dragged across the plot's east edge is CLIPPED at the edge (3 m kept), fully off the plot is still refused
//   (4) the plan card's header is one line
// Box:  npx tsx scripts/seeded-edesk.mts m532-plan-polish     (seeds, runs this via edesk-check, tears down to 0)
// Driver helpers copied from scripts/m529-plan-keys-check.mts (itself from the M526 tester's walk).
// The toast life is WALL time (hud-say.ts ages lines on performance.now), so its waits are wall-clock sleeps on purpose.
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { TABLE, KEEP_CLEAR } from '../src/app/shimmer/open/ather/rooms'
import { STARTING_SQUARES, squareAt, sqId } from '../src/app/shimmer/open/ather/plot'
import { billWithStore } from '../src/app/shimmer/open/ather/plot-store-bill'
import { loadSeed } from './lib/test-keepers.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', 'docs/looks/m532-2026-12-10'), RUN = Number(flag('--run', '1'))
mkdirSync(out, { recursive: true })
const SEED = loadSeed('m532-plan-polish'), K = SEED.keepers[0]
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
  if (sessionStorage.getItem('m532')) return; sessionStorage.setItem('m532', '1')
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
/** the message line: its lines (text), its box, and the plan bar's bottom */
const msgs = () => p.evaluate(() => {
  const m = document.querySelector('[data-hud="messages"]') as HTMLElement | null, bar = document.querySelector('[data-build-bar]') as HTMLElement | null
  // a line counts while it is SEEN (M532: a line fades itself out at the end of its life, then the HUD drops it)
  const lines = m ? [...m.children].filter(c => c.tagName === 'DIV' && Number(getComputedStyle(c).opacity) > 0.05).map(c => (c as HTMLElement).innerText.trim()).filter(Boolean) : []
  const r = m?.getBoundingClientRect(), b = bar?.getBoundingClientRect()
  return { lines, top: r ? Math.round(r.top) : -1, left: r ? Math.round(r.left) : -1, barBottom: b && b.height > 0 ? Math.round(b.bottom) : -1 }
})
const draftWalls = async () => Object.values((await works()).walls ?? {}).filter((x: any) => x?.draft).length

ok(await enterPlan(), 'E at the table: planning')
await view(S!.x, S!.z)

// ── (2) Catalog ──
ok(await openCat(), 'the Catalog opens')
await p.evaluate(() => { const b = document.querySelector<HTMLElement>('[data-cat-tab="homes"]'); b?.click() }); await sleep(600)
const cat = await p.evaluate(() => {
  const subs = [...document.querySelectorAll<HTMLElement>('[data-catalog] [data-cat-sub]')].filter(e => e.getBoundingClientRect().height > 0)
  const cut = subs.filter(e => e.scrollWidth > e.clientWidth + 1 || /…$/.test(e.innerText)).map(e => e.innerText.slice(0, 60))
  const costs = subs.map(e => e.innerText).filter(t => / \/ \d+ /.test(t))
  return { n: subs.length, cut, costs: costs.slice(0, 4), cards: document.querySelectorAll('[data-catalog] [data-cat]').length }
})
log('CATALOG', JSON.stringify(cat))
ok(cat.n > 10, `Homes shows its cards (${cat.n} lines)`)
ok(cat.cut.length === 0, `no card line cut off (${JSON.stringify(cat.cut)})`)
ok(cat.costs.some(t => /\d+ \/ \d+ Stone Brick/.test(t)), `a piece's cost reads in full ('${cat.costs.find(t => /Stone/.test(t)) ?? cat.costs[0]}')`)
await beat('2a-catalog-top', 'the Catalog, Homes: every card line in full')
const pin = await p.evaluate(async () => {
  const c = document.querySelector('[data-catalog]') as HTMLElement, h = document.querySelector('[data-cat-head]') as HTMLElement | null
  c.scrollTop = c.scrollHeight; await new Promise(r => setTimeout(r, 400))
  const cr = c.getBoundingClientRect(), hr = h?.getBoundingClientRect(), tab = document.querySelector('[data-cat-tab="exterior"]')?.getBoundingClientRect(), fl = document.querySelector('[data-cat-floor]')?.getBoundingClientRect()
  return { scrolled: c.scrollTop, max: c.scrollHeight - c.clientHeight, catTop: Math.round(cr.top), headTop: hr ? Math.round(hr.top) : null, tabIn: !!tab && tab.top >= cr.top - 1 && tab.bottom <= cr.bottom, floorIn: !!fl && fl.top >= cr.top - 1 && fl.bottom <= cr.bottom }
})
log('PIN', JSON.stringify(pin))
ok(pin.scrolled > 100, `the list scrolled (${pin.scrolled} of ${pin.max} px)`)
ok(pin.headTop !== null && Math.abs(pin.headTop - pin.catTop) <= 2 && pin.tabIn && pin.floorIn, `scrolled to the bottom: the tabs + Floor toggle stay pinned at the top (${JSON.stringify(pin)})`)
await beat('2b-catalog-scrolled', 'the Catalog scrolled to the bottom: tabs + Floor still on top')
// switch tab from the bottom of the list (the pinned row works)
await click('[data-cat-tab="exterior"]'); ok((await st())?.catalog === 'exterior', 'a tab clicked at the bottom of the list works')
await click('[data-cat-tab="homes"]')
log('tab after homes click:', (await st())?.catalog)

// ── (3) a wall across the plot's east edge ──
const hh = await p.evaluate(() => Math.round((document.querySelector('[data-cat-head]') as HTMLElement | null)?.getBoundingClientRect().height ?? -1)); log('pinned row height', hh)
await p.evaluate(() => { const c = document.querySelector('[data-catalog]') as HTMLElement | null; if (c) c.scrollTop = c.scrollHeight })   // a card from the bottom of the list: brought into view, it lands clear of the pinned row
await pickCard('walls:goldwood'); await sleep(400)
ok((await st())?.tool === 'walls', `the Walls card picked from a scrolled list (tool=${(await st())?.tool}; pinned row ${hh} px)`)
const zE = S!.z + 1
await view(EDGE_X - 2, zE)
const w0 = await draftWalls()
const de = await drag({ x: EDGE_X - 3, z: zE }, { x: EDGE_X + 4, z: zE })
const w1 = await draftWalls(), m3 = await msgs()
log(`EDGE drag aim ${de.toFixed(2)} m: draft walls ${w0} -> ${w1} · msgs ${JSON.stringify(m3.lines)}`)
ok(w1 - w0 === 3, `dragged 3 m inside -> 4 m past the east edge: clipped, 3 m planned (${w0} -> ${w1}, aim err ${de.toFixed(2)} m)`)
ok(!m3.lines.some(l => /ground you hold/.test(l)), `not refused (${JSON.stringify(m3.lines)})`)
await beat('3a-wall-clipped-at-edge', `a wall dragged across the east edge: ${w1 - w0} m kept, stopping at the edge`)
const df = await drag({ x: EDGE_X + 1, z: zE - 2 }, { x: EDGE_X + 5, z: zE - 2 })
const w2 = await draftWalls(), m3b = await msgs()
log(`OFF drag aim ${df.toFixed(2)} m: draft walls ${w1} -> ${w2} · msgs ${JSON.stringify(m3b.lines)}`)
ok(w2 === w1 && m3b.lines.some(l => /ground you hold/.test(l)), `fully off the plot: still refused (${w1} -> ${w2}, ${JSON.stringify(m3b.lines)})`)
await beat('3b-wall-off-plot-refused', 'a wall dragged wholly past the edge: refused, as before')

// ── (4) the plan card header: a 6x6 room + a divider (2 rooms) ──
await view(S!.x, S!.z)
await drag({ x: X0, z: Z0 }, { x: X1, z: Z0 }); await drag({ x: X1, z: Z0 }, { x: X1, z: Z1 }); await drag({ x: X1, z: Z1 }, { x: X0, z: Z1 }); await drag({ x: X0, z: Z1 }, { x: X0, z: Z0 })
await drag({ x: X0, z: S!.z }, { x: X1, z: S!.z })
const head = await p.evaluate(() => { const e = document.querySelector('[data-plan-head]') as HTMLElement | null; if (!e) return null; const r = e.getBoundingClientRect(); return { text: e.innerText, h: Math.round(r.height), sw: e.scrollWidth, cw: e.clientWidth, lh: parseFloat(getComputedStyle(e).lineHeight) || 14 } })
log('HEAD', JSON.stringify(head))
ok(!!head && head.h <= 18 && head.sw <= head.cw + 1, `the plan card header is one line, nothing cut ('${head?.text}', ${head?.h} px tall, ${head?.sw}/${head?.cw} px)`)
ok(!!head && /room/i.test(head.text), `the header counts the rooms ('${head?.text}')`)
await beat('4-plan-card-header', `the plan card: '${head?.text}' on one line`)

// ── (1) planning toasts ──
if (await catOpen()) { await press('KeyE'); await sleep(500) }
await click('[data-act="edit-plan"] button'); await sleep(1500)
let m = await msgs()
log('TOAST edit', JSON.stringify(m))
ok(m.lines.length === 1 && /^Editing the plan/.test(m.lines[0]), `Edit: one toast (${JSON.stringify(m.lines)})`)
ok(m.barBottom > 0 && m.top >= m.barBottom, `the toast sits under the plan bar, clear of it (toast top ${m.top}, bar bottom ${m.barBottom})`)
await beat('1a-toast-under-bar', 'Edit: the toast under the plan bar')
// a second action: an erase tap on bare ground -> that toast REPLACES the first
await tapAt({ x: X1 + 4, z: Z1 + 4 })
m = await msgs(); log('TOAST erase', JSON.stringify(m))
ok(m.lines.length === 1 && !m.lines.some(l => /^Editing the plan/.test(l)), `a second toast replaces the first, one at a time (${JSON.stringify(m.lines)})`)
await beat('1b-toast-one-at-a-time', `a second action: ${JSON.stringify(m.lines)}`)
await p.evaluate(() => { (window as any).__ticks = 0; setInterval(() => { (window as any).__ticks++ }, 250) })
const diag = () => p.evaluate(() => ({ ticks: (window as any).__ticks, inDom: document.querySelector('[data-hud="messages"]')?.children.length, vis: document.visibilityState, said: (window as any).__rinquest?.said?.() ?? null, now: Math.round(performance.now()) }))
log('DIAG at the tap', JSON.stringify(await diag()))
for (let i = 1; i <= 5; i++) { await sleep(1000); log(`DIAG +${i}s`, JSON.stringify(await diag()), JSON.stringify((await msgs()).lines)) }
m = await msgs(); log('TOAST +5s', JSON.stringify(m))
ok(m.lines.length === 0, `5 s later the toast is gone (${JSON.stringify(m.lines)})`)
// M532 s2: GONE from the DOM, not only faded (the store's own expiry timer; before s2 the faded div stayed until the next line)
const domLines = await p.evaluate(() => [...(document.querySelector('[data-hud="messages"]')?.children ?? [])].filter(c => c.tagName === 'DIV').map(c => (c as HTMLElement).textContent?.trim() ?? ''))
ok(domLines.length === 0, `5 s later the toast's line is out of the DOM, not just faded (${JSON.stringify(domLines)})`)
await beat('1c-toast-gone', 'five seconds on: the line is clear')
// leave planning with a toast up: it goes with planning
await click('[data-act="edit-plan"] button'); await sleep(400)
await tapAt({ x: X1 + 4, z: Z1 + 4 })
const before = (await msgs()).lines
await press('Escape'); await sleep(300); if (await B('on')) { await press('Escape'); await sleep(300) }
if (await B('on')) await leave()
m = await msgs(); log('TOAST out', JSON.stringify({ before, after: m }))
ok((await B('on')) === false, 'left planning')
ok(!m.lines.some(l => before.includes(l)), `leaving planning takes its toast down (before ${JSON.stringify(before)}, after ${JSON.stringify(m.lines)})`)
await beat('1d-left-planning', 'out of planning: no planning toast follows the keeper')

ok(!errs.some(e => e.startsWith('pageerror')), `no page errors (${errs.filter(e => e.startsWith('pageerror')).length})`)
log(`errs (console/http, incl. this check's own /api/me probe): ${JSON.stringify([...new Set(errs)])}`)
log(`${fails.length ? 'FAIL' : 'ALL PASS'} m532-plan-polish: ${pass} passed, ${fails.length} failed${fails.length ? '\n  ' + fails.join('\n  ') : ''}`)
await br.close()
process.exit(fails.length ? 1 : 0)
