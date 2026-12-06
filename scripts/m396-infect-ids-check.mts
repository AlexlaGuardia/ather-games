// BETA M396 (hub audit "v1 settlement ids in the infection record"): a save made on the v1 Wilds, read on the v2 Wilds (the default).
// The infection record keeps settlement IDS only; the v2 bake keeps season 1's ids under the same names (infection.test.ts asserts
// it from the files). This walks it on prod, owner + ?infect=1 (the m128 hook), fresh profile, every non-GET fetch stubbed:
//  1 a v1-format ather.infection.v1 (held s1-3, saved s1-2, lost s1-6) loads on v2: read back as it was, every id a v2 settlement
//    (the page's own __atherNet, its spots the v2 bake's, not v1's)
//  2 a v2 settlement discovered by walking there   3 the held one runs out its clock: LOST, the event names its v2 town
//  4 a week on: the next infection STARTS by the tick on a v2 settlement the save never spent   5 0 page errors
//   npx tsx scripts/m396-infect-ids-check.mts [--url https://ather.games] [--out dir]      (OWNER_KEY from env or .env; run on the EliteDesk)
import puppeteer, { type Page } from 'puppeteer-core'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { INFECT_WEEK_MS as W } from '../src/app/shimmer/open/ather/infection'
import { STARTING_SQUARES } from '../src/app/shimmer/open/ather/plot'
import { LAYOUT } from '../src/app/shimmer/open/ather/garden-snapshot'
import type { Network } from '../src/app/shimmer/open/ather/network'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m396-infect-ids'); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /^OWNER_KEY=(.+)$/m.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY'); process.exit(2) }
const v1 = JSON.parse(readFileSync('public/open/wilds/network-s1.json', 'utf8')) as Network
const v2 = JSON.parse(readFileSync('public/open/ather2/network-s1.json', 'utf8')) as Network
const A = v2.settlements.find(s => s.id === 's1-9')!   // Plantainbank: pickable, 863 m from Greg on v2
const SEED = { v: 1, season: 1, next: null, active: { id: 's1-3', at: Date.now() - 60_000, online: 0, clue: 2, sent: ['start'] }, saved: ['s1-2'], lost: ['s1-6'], told: 1, assigned: 2 }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${url}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  ok(await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner)), '0. the OWNER')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    ;(window as any).__m396ev = []; window.addEventListener('ather-infection', e => (window as any).__m396ev.push((e as CustomEvent).detail))
    if (sessionStorage.getItem('m396i')) return; sessionStorage.setItem('m396i', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('ather.garden.v1', JSON.stringify({ owned: s.owned, grey: 50, pages: 10, layout: s.layout }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait'] }))
    localStorage.setItem('ather.infection.v1', JSON.stringify(s.save))
  }, { owned: [...STARTING_SQUARES], layout: LAYOUT, save: SEED })
  const G = (f: string, ...a: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), f, a) as Promise<any>
  const I = (f: string, ...a: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__infect?.[f]?.(...a), f, a) as Promise<any>
  const pings = () => p.evaluate(() => (window as any).__m396ev) as Promise<any[]>
  const goto = async (x: number, z: number, near = 120) => poll(async () => { const s = await G('state'); if ((await G('zone')) === 'wilds' && s && Math.hypot((s.x ?? s.px) - x, (s.z ?? s.pz) - z) < near) return true; await G('wmGoto', x, z); await sleep(5000); return false }, 180000)
  await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13&infect=1`, { waitUntil: 'load', timeout: 240000 })
  await p.waitForFunction(() => !!(window as any).__ather?.wm, { timeout: 240000 }); await sleep(5000)
  ok(await poll(async () => Array.isArray(await I('known')), 60000), '0. the engine is on')
  // ── 1 · the v1 save on the v2 map ──
  const net = (await p.evaluate(() => (window as any).__atherNet?.()?.settlements?.map((s: any) => ({ id: s.id, name: s.name, x: s.x, z: s.z })) ?? null)) as { id: string; name: string; x: number; z: number }[] | null
  const b3 = v2.settlements.find(s => s.id === 's1-3')!, a3 = v1.settlements.find(s => s.id === 's1-3')!, n3 = net?.find(s => s.id === 's1-3')
  ok(!!n3 && n3.x === b3.x && n3.z === b3.z && (n3.x !== a3.x || n3.z !== a3.z), `1. the page is on the v2 map (${b3.name} at ${n3?.x},${n3?.z}; v1 had ${a3.x},${a3.z})`)
  const st = await I('state'), ids = new Set((net ?? []).map(s => s.id)), spent = [...st.saved, ...st.lost, ...(st.active ? [st.active.id] : [])]
  ok(st.active?.id === 's1-3' && st.saved.join() === 's1-2' && st.lost.join() === 's1-6', `1. the v1 save reads back as it was (${JSON.stringify({ a: st.active?.id, s: st.saved, l: st.lost })})`)
  ok(spent.length === 3 && spent.every((k: string) => ids.has(k)), `1. every id in it is a v2 settlement (${spent.join()})`)
  // ── 2 · discover one on v2 ──
  ok(await goto(A.x, A.z), `2. walked to ${A.name} (v2 ${A.x},${A.z})`)
  await p.evaluate(() => { (window as any).__m396hp = setInterval(() => { const c = (window as any).__ather?.combat?.(); if (c) c.keeper.hp = c.keeper.maxHp }, 200) })
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z), A.x + 2, A.z + 16); await sleep(1500)
  ok(await poll(async () => (await I('known')).includes(A.id), 30000), `2. discovered: ${await I('known')}`)
  await p.screenshot({ path: `${out}/1-discovered.png` })
  // ── 3 · the held one runs out ──
  await G('travel', { kind: 'home' }); ok(await poll(async () => (await G('zone')) === 'plot', 40000), '3. home')
  await I('pass', W + 1000); await I('play', W)
  ok(await poll(async () => (await I('state')).lost.includes('s1-3'), 40000), `3. the held one is lost (${JSON.stringify((await I('state')).lost)})`)
  const lost = (await pings()).find(e => e.kind === 'lost')
  ok(!!lost && lost.id === 's1-3' && lost.name === b3.name, `3. the lost event names its v2 town (${JSON.stringify(lost)})`)
  // ── 4 · the next one starts on v2 ──
  await I('pass', W + 1000)
  ok(await poll(async () => !!(await I('state')).active, 40000), `4. a week on: one held again (${JSON.stringify((await I('state')).active)})`)
  const starts = (await pings()).filter(e => e.kind === 'start'), s = starts[0]
  ok(starts.length === 1 && ids.has(s.id) && !spent.includes(s.id) && s.name === net!.find(n => n.id === s.id)?.name, `4. ONE start event, on a v2 settlement the save never spent (${JSON.stringify(starts)})`)
  const fin = await I('state'); ok([...fin.saved, ...fin.lost, fin.active.id].every((k: string) => ids.has(k)), `4. the record holds v2 ids only (${JSON.stringify({ a: fin.active.id, s: fin.saved, l: fin.lost })})`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
ok(errs.length === 0, `5. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
