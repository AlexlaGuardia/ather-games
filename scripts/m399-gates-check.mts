// BETA M399 s2+s3: GATES (Alex 12-03; s3 Alex 12-05: a settlement's gate opens when its HOLLOWS are cleared). On prod, fresh profiles,
// the v2 Wilds (default), every non-GET fetch stubbed. Two keepers: the OWNER, then a NON-owner (s3: gates work for every keeper).
// OWNER: the keeper's cleared list (open.gates.v1) is seeded with s1-2; the infection record has s1-9 SAVED (s3: that opens nothing).
//  a  Greg's portal: the fold map's old "Gregory's waymark" stop is gone; its stop is Brightstead's gate and it sets the keeper down
//     outside Brightstead's gate (settlement-gates.ts gateArrival)
//  b  s1-9's gate is SHUT (infection-saved no longer counts): no stop, travel refused with the signed 12-05b toast
//  c  the cleared s1-2 is an open stop and travels. Then s1-9's Hollows: the keeper goes to the zone its middle stands in and fells
//     that zone's champion through the live fight (m128's bar loop) -> the gate opens (no reload), the id is in the keeper's list,
//     it is a stop on the map and travel lands at it; after a reload it is still open.
//  n  NON-owner keeper, nothing seeded: s1-9 shut + refused; fell its zone's champion -> open, a stop, travel lands.   d  0 page errors.
//   npx tsx scripts/m399-gates-check.mts [--url https://ather.games] [--out dir] [--only owner|guest]   (OWNER_KEY from env or .env; EliteDesk)
import puppeteer, { type Page } from 'puppeteer-core'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { STARTING_SQUARES } from '../src/app/shimmer/open/ather/plot'
import { LAYOUT } from '../src/app/shimmer/open/ather/garden-snapshot'
import { allGates, gateArrival, BRIGHTSTEAD_AT, GATE_R } from '../src/app/shimmer/open/ather/settlement-gates'
import { GATE_REFUSED } from '../src/app/shimmer/open/ather/settlement-gate-words'
import type { Network } from '../src/app/shimmer/open/ather/network'
import { installGameClock, waitFor, type Clock } from './lib/game-time.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m399-gates'), only = flag('--only', ''); mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /^OWNER_KEY=(.+)$/m.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY && only !== 'guest') { console.error('no OWNER_KEY'); process.exit(2) }
const net = JSON.parse(readFileSync('public/open/ather2/network-s1.json', 'utf8')) as Network
const INF = { v: 1, season: 1, next: null, active: null, saved: ['s1-9'], lost: ['s1-6'], told: 1, assigned: 1 }
const want = (id: string) => gateArrival(allGates(net, [id]).find(g => g.id === id)!)!
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
// M487: a poll that gates an assert counts GAME time (lib/game-time.mts): ms of game time AND of real time, never shorter than before
let clk: Clock | null = null
const poll = async (f: () => Promise<boolean>, ms = 60000) => { if (clk) return (await waitFor(clk, f, { gameS: ms / 1000 })).ok
  for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []

async function keeper(owner: boolean) {
  const L = owner ? '' : 'n. ', tag = owner ? 'owner' : 'guest'
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  clk = await installGameClock(p)
  p.on('pageerror', e => errs.push(`${tag}: ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (owner) await p.goto(`${url}/owner?key=${encodeURIComponent(KEY!)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${url}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  ok(await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner)) === owner, owner ? '0. the OWNER' : 'n. NOT the owner')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m399g')) return; sessionStorage.setItem('m399g', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('ather.garden.v1', JSON.stringify({ owned: s.owned, grey: 50, pages: 10, layout: s.layout }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait'] }))
    if (s.inf) localStorage.setItem('ather.infection.v1', JSON.stringify(s.inf))
    if (s.cleared) localStorage.setItem('open.gates.v1', JSON.stringify({ v: 1, cleared: s.cleared }))
  }, { owned: [...STARTING_SQUARES], layout: LAYOUT, inf: owner ? INF : null, cleared: owner ? ['s1-2'] : null })
  const G = (f: string, ...a: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), f, a) as Promise<any>
  const at = async () => { const s = await G('state'); return { zone: await G('zone'), x: s?.x ?? s?.px, z: s?.z ?? s?.pz } }
  const arrived = (w: { x: number; z: number }) => poll(async () => { const h = await at(); return h.zone === 'wilds' && Math.hypot(h.x - w.x, h.z - w.z) < 8 }, 90000)
  const openMap = async () => { await G('open', 'gate'); await p.waitForSelector('[data-panel="fold-map"]', { timeout: 20000 }); await sleep(800) }
  const closeMap = async () => { await p.keyboard.press('Escape'); await sleep(600) }
  const stopBtn = (id: string) => p.$(`[data-panel="fold-map"] button[data-gate-stop="${id}"]`)
  const said = () => p.evaluate(() => [...document.querySelectorAll('[data-say]')].map(e => (e.textContent ?? '').trim())) as Promise<string[]>
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.gates && ((window as any).__ather.gates()?.length ?? 0) > 0, { timeout: 240000 }); await sleep(4000)
  }
  const goto = async (x: number, z: number, near = 120) => poll(async () => { const s = await G('state'); if ((await G('zone')) === 'wilds' && s && Math.hypot((s.x ?? s.px) - x, (s.z ?? s.pz) - z) < near) return true; await G('wmGoto', x, z); await sleep(5000); return false }, 120000)
  const tp = async (x: number, z: number) => { await p.evaluate((x, z) => (window as any).__ather.tp(x, z), x, z); await sleep(1500) }
  const alive = () => p.evaluate(() => { if ((window as any).__m399hp) return; (window as any).__m399hp = setInterval(() => { const c = (window as any).__ather?.combat?.(); if (c) c.keeper.hp = c.keeper.maxHp }, 200) })
  const champ = () => p.evaluate(() => { const c = (window as any).__ather.combat?.()?.champ; return c ? { nodeId: c.nodeId, state: c.state, bar: c.bar } : null }) as Promise<any>
  const shutRefused = async (id: string, what: string) => {   // travel to a shut gate: the keeper stays, the signed toast shows
    const here = await at(); await G('travel', { kind: 'gate', id })
    const told = await poll(async () => (await said()).includes(GATE_REFUSED), 5000); await sleep(3000)
    const after = await at(), w = want(id)
    ok(Math.hypot(after.x - here.x, after.z - here.z) < 20 && Math.hypot(after.x - w.x, after.z - w.z) > 200, `${L}b. travel to ${what} refused (stayed at ${after.x?.toFixed(0)},${after.z?.toFixed(0)})`)
    ok(told, `${L}b. the toast reads the signed 12-05b line "${GATE_REFUSED}" (${JSON.stringify(await said())})`)
  }
  /** s3: fell the champion of the zone s1-9's middle stands in, through the live fight (m128-infection-check's bar loop) */
  const fellHollows = async (sid: string) => {
    const zn = await G('gateZone', sid) as { id: string; x: number; z: number; clean: boolean } | null
    ok(!!zn && !zn.clean, `${L}c. ${sid}'s Hollows = the zone its middle stands in, infected (${JSON.stringify(zn)})`); if (!zn) return
    ok(await goto(zn.x, zn.z), `${L}c. walked to that zone`); await alive(); await tp(zn.x, zn.z)
    if (!(await poll(async () => (await champ())?.nodeId === zn.id, 15000))) for (let k = 0; k < 8 && (await champ())?.nodeId !== zn.id; k++) { await tp(zn.x + Math.cos(k * 0.785) * 20, zn.z + Math.sin(k * 0.785) * 20); await sleep(5000) }
    const c0 = await champ(); ok(c0?.nodeId === zn.id, `${L}c. its champion rose (${JSON.stringify(c0)})`)
    await poll(async () => (await champ())?.state !== 'rise', 90000); await p.screenshot({ path: `${out}/${tag}-c-champion.png` })
    for (let bar = 0; bar < 3; bar++) {
      await p.waitForFunction((n: number) => { const ch = (window as any).__ather.combat().champ; return !ch || (ch.state !== 'submerge' && ch.state !== 'rise' && ch.bar >= n) }, { timeout: 90000 }, bar)
      await p.evaluate(() => { const ch = (window as any).__ather.combat().champ; if (ch) { ch.hp = 1; ch.state = 'recover'; ch.t = 30 } })
      await p.waitForFunction((n: number) => { const c = (window as any).__ather.combat(), ch = c.champ; if (!ch || ch.state === 'submerge' || ch.bar > n) return true
        c.keeper.hp = c.keeper.maxHp; c.rounds.push({ x: ch.x, y: ch.y + 1.7, z: ch.z + 6, vx: 0, vy: 0, vz: -40, life: 1, dmg: 10, crit: 16 }); return false }, { timeout: 60000, polling: 400 }, bar)
    }
    ok(await poll(async () => !!(await G('gateZone', sid))?.clean, 20000), `${L}c. the zone is clean in the keeper's ledger`)
  }

  await load()
  const g0 = await G('gates') as { id: string; open: boolean }[], open0 = g0.filter(g => g.open).map(g => g.id).join()
  const want0 = owner ? 'brightstead,s1-2' : 'brightstead'
  ok(g0.length === 12 && open0 === want0, `${L}0. 12 gates; open = ${want0} (got ${g0.length}: ${open0})${owner ? ': s1-9 SAVED in the infection record opens nothing' : ''}`)
  if (owner) {
    // ── a · Greg's portal -> Brightstead's gate ──
    await openMap()
    const texts = await p.$$eval('[data-panel="fold-map"] button', bs => bs.map(b => (b as HTMLElement).innerText.split('\n')[0].trim()))
    ok(!texts.includes("Gregory's waymark"), `a. the old "Gregory's waymark" stop is gone (${texts.join(' | ')})`)
    const bBtn = await stopBtn('brightstead')
    // M455 (Alex 12-05: one Brightstead row, lands at the gate): the gate's stop is THE Brightstead row now, named 'Brightstead'
    ok(!!bBtn && (await bBtn.evaluate(b => (b as HTMLElement).innerText.split('\n')[0].trim())) === 'Brightstead', 'a. its stop is the one Brightstead row')
    // the Stops rows only (a map pin is a button too, labelled 'Brightstead gate': not a row)
    const rows = await p.$$eval('[data-panel="fold-map"] button:not([data-map-icon]), [data-panel="fold-map"] [data-map-place]:not(:has(button))', bs => bs.map(b => (b as HTMLElement).innerText.split('\n')[0].trim()))
    ok(rows.filter(t => /Brightstead/.test(t)).length === 1, `a. ONE Brightstead row on the Stops (${rows.filter(t => /Brightstead/.test(t)).join(' | ')})`)
    await p.screenshot({ path: `${out}/a0-stops-one-brightstead.png` })
    await bBtn?.click()
    const wb = want('brightstead')
    // M399 s5 (Alex 12-06): Brightstead's gate moved from Greg's road (305, -686) to the CITY CENTRE: the landing is on the plaza
    ok(Math.hypot(wb.x - BRIGHTSTEAD_AT.x, wb.z - BRIGHTSTEAD_AT.z) < GATE_R, `a. Brightstead's gate landing is on the plaza (${wb.x.toFixed(1)},${wb.z.toFixed(1)}; plaza ${BRIGHTSTEAD_AT.x},${BRIGHTSTEAD_AT.z})`)
    ok(await arrived(wb), `a. Greg's portal set the keeper down outside Brightstead's gate (${JSON.stringify(await at())} want ${wb.x.toFixed(1)},${wb.z.toFixed(1)})`)
    await sleep(4000); await p.screenshot({ path: `${out}/a-brightstead-gate.png` })
  } else {
    await openMap(); const bBtn = await stopBtn('brightstead'); await bBtn?.click()
    ok(await arrived(want('brightstead')), 'n. Brightstead gate travels for a non-owner')
  }
  // ── b · an uncleared settlement's gate is shut ──
  await openMap()
  ok(!(await stopBtn('s1-9')), `${L}b. no travel stop for s1-9 (Hollows not cleared)`)
  const shutRows = await p.$$eval('[data-panel="fold-map"] [data-gate-open="0"]', es => es.map(e => (e as HTMLElement).dataset.gateStop ?? (e as HTMLElement).dataset.gatePin))
  ok(shutRows.every(id => id !== 's1-2' || !owner) && !shutRows.includes('brightstead'), `${L}b. shut rows/pins are uncleared ones only (${shutRows.join()})`)
  await closeMap()
  await shutRefused('s1-9', "s1-9's shut gate")
  if (owner) {
    // ── c · a cleared settlement's gate is an open travel point ──
    await openMap()
    const c2 = await stopBtn('s1-2')
    ok(!!c2 && (await c2.evaluate(b => (b as HTMLElement).dataset.gateOpen)) === '1', 'c. the cleared s1-2 gate is a stop on the map')
    await c2?.click()
    ok(await arrived(want('s1-2')), `c. travelled to s1-2's gate (${JSON.stringify(await at())})`)
    await sleep(4000); await p.screenshot({ path: `${out}/c-open-gate-s1-2.png` })
  }
  // ── c · kill s1-9's Hollows: its gate opens, becomes a stop, travel lands ──
  await fellHollows('s1-9')
  ok(await poll(async () => !!((await G('gates')) as any[]).find(g => g.id === 's1-9')?.open, 15000), `${L}c. s1-9's Hollows cleared -> its gate is OPEN (no reload)`)
  const list = await G('gatesCleared') as string[], stored = await p.evaluate(() => JSON.parse(localStorage.getItem('open.gates.v1') ?? 'null'))
  ok(list.includes('s1-9') && !!stored?.cleared?.includes('s1-9'), `${L}c. s1-9 saved in the keeper's own cleared list (${JSON.stringify(stored)})`)
  await p.screenshot({ path: `${out}/${tag}-c-cleared.png` })
  await openMap(); await sleep(500)
  const c9 = await stopBtn('s1-9')
  ok(!!c9 && (await c9.evaluate(b => (b as HTMLElement).dataset.gateOpen)) === '1', `${L}c. s1-9 gate now a stop on the map`)
  await p.screenshot({ path: `${out}/${tag}-c-map-s1-9-stop.png` })
  await c9?.click()
  const w9 = want('s1-9')
  ok(await arrived(w9), `${L}c. travelled to s1-9's gate (${JSON.stringify(await at())} want ${w9.x.toFixed(1)},${w9.z.toFixed(1)})`)
  await sleep(4000); await p.screenshot({ path: `${out}/${tag}-c-opened-gate-s1-9.png` })
  if (owner) {
    await load(); await arrived(w9); await sleep(2000)
    ok(!!((await G('gates')) as any[]).find(g => g.id === 's1-9')?.open, 'c. after a reload s1-9 is still open')
  }
  await p.close()
}
try {
  if (only !== 'guest') await keeper(true).catch(e => ok(false, `owner threw: ${String(e).slice(0, 300)}`))
  if (only !== 'owner') await keeper(false).catch(e => ok(false, `guest threw: ${String(e).slice(0, 300)}`))
} finally { await br.close() }
ok(errs.length === 0, `d. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
