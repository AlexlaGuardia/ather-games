// ── M43 STATION REWORK, PLAYED (2026-11-20, play / Jin hub) ───────────────────────────────────────────────────────
// A Carpentry already standing at (-100, 100) with a carpenter Moglin on it (seeded in the test guest's OWN fresh localStorage,
// doneAt in the past: the raise is plot-rooms-check's job). PACK: 36 goldwood logs; KEEPSTONE bank: 4 goldwood logs. Alex's real
// save is never touched. Time passes by shifting the station's `last` timestamp back in the guest save and reloading (the offline
// catch-up path: the Moglin works the hours away).
//   1. E at the bench: the work panel + a SEPARATE store panel with the Pack / Keepstone toggle
//   2. pick Saw into planks: the logs are lit with have / need; one tap +10 and All from the pack, All from the Keepstone: 40 in the store
//   3. STOCKPILE (default): time passes (5 min): 30 logs REMAIN (the reserve), the 10 surplus became 20 planks (one product at a time, no bark yet)
//   4. FOCUS planks, Max: the Moglin uses ALL the logs (30 -> 0), 60 more planks, past the 30 cap and the reserve; falls back to stockpile
//   5. the planning table: plan mode has NO [data-act=catalog] button beside Back to keeper (the Catalog toggle lives in the tool row)
//   6. phone 390x844: both panels reachable and tappable (move a log in on the phone)
//   0 page errors throughout.
//   npx tsx scripts/station-check.mts [--url https://ather.games] [--out dir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { benchOf, TABLE, type Room } from '../src/app/shimmer/open/ather/rooms'
import { aimAt } from './lib/aim.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', '/tmp/station')
mkdirSync(out, { recursive: true })
const ROOM: Room = { id: 'carpentry-check', kind: 'carpentry', x: -100, z: 100, q: 0, placedAt: 1, doneAt: 2 }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
async function session(w: number, h: number, touch = false) {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: w, height: h, hasTouch: touch, isMobile: touch })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((room: Room) => {
    if (sessionStorage.getItem('st')) return; sessionStorage.setItem('st', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null); slots[0] = { id: 'repeater', n: 1 }; slots[10] = { id: 'goldwood_log', n: 36 }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [room], chests: [] }))
    localStorage.setItem('open.village.v1', JSON.stringify({ v: 1, lastTick: Date.now(), moglins: [{ id: 'mog-check', name: 'Heath', home: 'check', grades: { craft: 3, yield: 3, trade: 3 }, dream: '', profession: 'carpenter', recruitedAt: 1, room: room.id }] }))
    localStorage.setItem('open.bank.v1', JSON.stringify({ v: 1, stacks: [{ id: 'goldwood_log', n: 4 }] }))
  }, ROOM)
  const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
  const hideCard = () => p.evaluate(() => { const hits = [...document.querySelectorAll('div')].filter(d => d.textContent?.includes('Click to play')); for (const d of hits.filter(d => !hits.some(o => o !== d && d.contains(o)))) (d as HTMLElement).style.visibility = 'hidden' })
  const shot = async (n: string) => { await hideCard(); try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
  const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.click(b.x, b.y); return true }
  const poll = async (fn: () => Promise<boolean>, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(250) } return false }
  const tally = (st: ({ id: string; n: number } | null)[] | undefined) => { const r: Record<string, number> = {}; for (const s of st ?? []) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
  const bag = async () => tally((await read('open.inv.v1'))?.slots)
  const room = async () => (await read('open.works.v1'))?.rooms?.[0]
  const store = async () => tally((await room())?.store)
  const output = async () => tally((await room())?.out)
  const bankN = async () => tally((await read('open.bank.v1'))?.stacks)
  const open = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(2500)
    const b = benchOf(ROOM)
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), b.x, b.z - 1.2); await sleep(1500); await hideCard()
    await aimAt(p, b.x, b.z, 0.6)
    await p.keyboard.press('e'); await sleep(900)
  }
  return { p, read, shot, click, poll, bag, room, store, output, bankN, open, hideCard }
}

// ── desktop ─────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const s = await session(1280, 800); const { p } = s
  // time passes: leave the game for a static page on the same origin (nothing of the game is alive to write its state back),
  // shift the station's clock in the guest save, and come back: the load runs the offline catch-up
  const reload = async (d: number) => {
    await p.goto(`${url}/robots.txt`, { waitUntil: 'load', timeout: 60000 })
    await p.evaluate((d: number) => { const w = JSON.parse(localStorage.getItem('open.works.v1')!); w.rooms[0].work.last -= d; localStorage.setItem('open.works.v1', JSON.stringify(w)) }, d)
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14`, { waitUntil: 'load', timeout: 180000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 180000 }); await sleep(3500)
  }
  await s.open()
  // M199 (Alex 11-26) REWROTE this assert: the store moved to the LEFT of the work panel (was: store right of it)
  const panels = await p.evaluate(() => { const a = document.querySelector('[data-panel="bench"]')?.getBoundingClientRect(), b = document.querySelector('[data-panel="station-store"]')?.getBoundingClientRect(); return a && b ? { aL: a.left, bR: b.right } : null })
  ok(!!panels, '1. E at the bench: the station panel AND a separate store panel are up')
  ok(!!panels && panels.bR <= panels.aL + 1, `   desktop: side by side, store on the left (store ends x=${panels?.bR.toFixed(0)}, work panel starts x=${panels?.aL.toFixed(0)})`)
  ok(await p.evaluate(() => [...document.querySelectorAll('[data-bench-tab]')].map(e => e.getAttribute('data-bench-tab')).join() === 'refine,furniture,blades,spikes,keeper'), '   bench tabs: Refine / Furniture / Pruners / Spikes / Moglin (icons; Spikes since focuses.ts BENCH.prospecting = carpentry)')
  ok(await p.evaluate(() => !!document.querySelector('[data-panel="crafting"]') && !document.querySelector('[data-panel="bench"] [data-work]')), '   what is crafting sits in its OWN panel, not in the bench panel')
  ok(await p.evaluate(() => !!document.querySelector('[data-panel="bench"] [data-craft-tiles]')), '   jobs are icon tiles, not a list')
  ok(await p.evaluate(() => { const t = document.querySelector<HTMLElement>('[data-bench-tab="furniture"]'); t?.click(); return true }) && await s.poll(() => p.evaluate(() => !!document.querySelector('[data-job-pick="goldwood_bench"]') && !document.querySelector('[data-job-pick="goldwood-plank"]')), 3000), '   the Furniture tab swaps the tiles')
  await p.evaluate(() => document.querySelector<HTMLElement>('[data-bench-tab="refine"]')?.click()); await sleep(300)
  ok(await p.evaluate(() => !!document.querySelector('[data-src="pack"]') && !!document.querySelector('[data-src="bank"]')), '   the Pack / Keepstone toggle is there')
  await s.shot('st-1-open')
  ok(await s.click('[data-job-pick="goldwood-plank"]'), '2. pick "Saw into planks"')
  ok(await s.click('[data-qty="10"]'), '   quantity 10')
  const lit = await p.evaluate(() => { const e = document.querySelector('[data-src-item="goldwood_log"]'); return e ? { need: +e.getAttribute('data-need')!, have: +e.getAttribute('data-have')!, text: e.textContent } : null })
  ok(!!lit && lit.need === 5 && lit.have === 0, `   the logs are lit with have / need (${lit?.text})`)
  await s.shot('st-2-lit')
  ok(await s.click('[data-src-item="goldwood_log"] [data-move="10"]'), '   one tap: +10 logs from the pack')
  await sleep(400)
  ok(await s.click('[data-src-item="goldwood_log"] [data-move="all"]'), '   All the rest of the pack logs')
  await sleep(400)
  ok(await s.click('[data-src="bank"]'), '   switch the source to the Keepstone')
  await sleep(300)
  ok(await s.click('[data-src-item="goldwood_log"] [data-move="all"]'), '   All of the Keepstone logs')
  await sleep(500)
  ok((await s.store()).goldwood_log >= 39 && !(await s.bag()).goldwood_log && !(await s.bankN()).goldwood_log, `   store 40 (39 + one log already in the Moglin's first run), pack and Keepstone empty (${JSON.stringify(await s.store())})`)
  const tStocked = Date.now()
  await s.shot('st-3-stocked')
  // 3. stockpile: let the Moglin work; real seconds first (one run at a time), then 5 minutes pass (offline catch-up).
  // Since the crafting panel (11-20) a run LANDS the moment its bar fills, so the real seconds count: bound the runs taken by
  // the time that actually passed (a plank run is 8 s at base pace, a Moglin is at most x2 = 4 s), never into the reserve.
  await sleep(3000)
  const r1 = await s.room(), st1 = await s.store()
  const maxRuns = Math.ceil((Date.now() - tStocked) / 4000) + 1
  ok(!!r1?.work?.run && st1.goldwood_log >= Math.max(30, 39 - maxRuns), `3. stockpile started by itself: runs taken one at a time at the Moglin's pace, not the surplus at once (store ${st1.goldwood_log} of 40, at most ${maxRuns} runs in ${((Date.now() - tStocked) / 1000).toFixed(1)} s)`)
  await reload(5 * 60_000)
  const st2 = await s.store(), o2 = await s.output()
  ok(st2.goldwood_log === 30, `   after 5 minutes: 30 logs REMAIN, the reserve (${st2.goldwood_log})`)
  // M46 s1 (11-20): a Moglin's LUCK can add +1 output per run (moglin-skills.ts), so a run yields its base or base+1: 10 runs = 20..30
  const n1 = o2.goldwood_plank ?? 0
  ok(n1 >= 20 && n1 <= 30 && !o2.goldwood_bark, `   the 10 surplus logs became 20 planks (+ up to 10 luck), no bark yet (${JSON.stringify(o2)})`)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), benchOf(ROOM).x, benchOf(ROOM).z - 1.2); await sleep(1500); await s.hideCard(); await aimAt(p, benchOf(ROOM).x, benchOf(ROOM).z, 0.6); await p.keyboard.press('e'); await sleep(900)
  await s.shot('st-4-stockpile')
  // 4. focus planks, max
  ok(await s.click('[data-job-pick="goldwood-plank"]'), '4. pick planks')
  ok(await s.click('[data-qty="max"]'), '   quantity Max')
  ok(await s.click('[data-act="focus"] button'), '   Focus')
  await sleep(1500)
  ok(await p.evaluate(() => !!document.querySelector('[data-panel="crafting"] [data-focus-line="goldwood-plank"]')), '   the crafting panel shows the focus')
  const f1 = await p.evaluate(() => +(document.querySelector('[data-panel="crafting"] [data-run="goldwood-plank"]')?.getAttribute('data-run-frac') ?? -1)); await sleep(1500)
  const f2 = await p.evaluate(() => +(document.querySelector('[data-panel="crafting"] [data-run="goldwood-plank"]')?.getAttribute('data-run-frac') ?? -1))
  ok(f1 >= 0 && f2 >= 0 && f2 !== f1, `   the run bar MOVES while you watch (${f1} -> ${f2})`)
  ok(await p.evaluate(() => !!document.querySelector('[data-panel="crafting"] [data-focus-bar="goldwood-plank"]')), '   the focus has its overall bar')
  await s.shot('st-5-focus')
  await reload(10 * 60_000)
  const st3 = await s.store(), o3 = await s.output()
  ok((st3.goldwood_log ?? 0) === 0, `   focus used ALL the logs: 30 -> ${st3.goldwood_log ?? 0}`)
  const n4 = (o3.goldwood_plank ?? 0) - n1   // 30 focus runs: 60 planks + up to 30 luck
  ok(n4 >= 60 && n4 <= 90, `   planks ${n1} + 60 (+ up to 30 luck) = ${o3.goldwood_plank}, past the 30 cap`)
  ok(!(await s.room())?.work?.focus, '   the focus ended and the station is back on stockpile')
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), benchOf(ROOM).x, benchOf(ROOM).z - 1.2); await sleep(1500); await s.hideCard(); await aimAt(p, benchOf(ROOM).x, benchOf(ROOM).z, 0.6); await p.keyboard.press('e'); await sleep(900)
  ok(await s.click('[data-act="collect-all"] button'), '   Collect all')
  await sleep(600)
  ok((await s.bag()).goldwood_plank === o3.goldwood_plank && !(await s.output()).goldwood_plank, `   all ${o3.goldwood_plank} planks in the bag, output empty (${JSON.stringify(await s.bag())})`)
  await s.shot('st-6-done')
  await p.keyboard.press('Escape'); await sleep(300)
  // 5. plan mode: no catalog button beside Back to keeper
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, Math.PI / 4), TABLE.x + 1.6, TABLE.z + 1.6); await sleep(1500)
  await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('[data-panel="bench"],[data-panel="station-store"]')) e.closest<HTMLElement>('.fixed')?.click() }); await sleep(400)
  await p.keyboard.press('e'); await sleep(1000)
  await s.click('[data-act="plan"]'); await s.poll(() => p.evaluate(() => (window as any).__build?.on() === true))
  await sleep(800)
  ok(await p.evaluate(() => !!document.querySelector('[data-act="land"]')), '5. plan mode is up (Back to keeper)')
  ok(await p.evaluate(() => !document.querySelector('[data-act="catalog"]')), '   the CATALOG button beside Back to keeper is gone')
  ok(await p.evaluate(() => !!document.querySelector('[data-act="wall-catalog"]')), '   the catalog is still reachable from the tool row')
  ok(await s.click('[data-act="wall-catalog"]') && await s.poll(() => p.evaluate(() => !!document.querySelector('[data-catalog]')), 4000), '   and it opens')
  await s.shot('st-7-plan')
}
// ── phone ───────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const s = await session(390, 844, true); const { p } = s
  await s.open()
  const g = await p.evaluate(() => { const a = document.querySelector('[data-panel="bench"]')?.getBoundingClientRect(), b = document.querySelector('[data-panel="station-store"]')?.getBoundingClientRect(); return a && b ? { aL: a.left, aR: a.right, bL: b.left, bR: b.right, aB: a.bottom, bT: b.top } : null })
  ok(!!g && g.aL >= 0 && g.aR <= 390 && g.bL >= 0 && g.bR <= 390, `6. phone: both panels fit the 390 width (${JSON.stringify(g)})`)
  ok(!!g && g.bT >= g.aB - 1, '   stacked: the store panel sits under the station panel')
  ok(await s.click('[data-job-pick="goldwood-plank"]'), '   phone: pick a job')
  ok(await s.click('[data-src-item="goldwood_log"] [data-move="10"]'), '   phone: +10 logs into the store (scrolled to, tapped)')
  await sleep(500)
  ok((await s.store()).goldwood_log === 10, `   moved (${JSON.stringify(await s.store())})`)
  await s.shot('st-7-phone-store')
  await s.shot('st-8-phone-work')
}
ok(errs.length === 0, `0 page errors (${errs.length}${errs.length ? ': ' + errs.join(' | ') : ''})`)
await br.close()
console.log(fails ? `FAIL (${fails})` : 'PASS: station panel + store panel (pack/Keepstone, have/need), 30-log reserve, stockpile from the surplus, focus uses all, catalog button gone, phone ok')
process.exit(fails ? 1 : 0)
