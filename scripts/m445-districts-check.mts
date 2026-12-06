// BETA M445 s2: DISTRICTS ARE THE ZONES wired into the game (district-wire.ts over districts.ts). On prod, a FRESH non-owner keeper,
// the v2 Wilds (default), every non-GET fetch stubbed.
//  a  fresh: Brightstead's 8 district nodes are infected (champions), the old zones inside the ring are city ground (clean), every
//     wilds zone starts CLEAR (no grey); the only infected nodes are districts + camps
//  b  walk to district C's champion spot, fell its champion through the live fight (m399's bar loop) -> C cleared (zone state + ledger)
//  c  reload: C is still cleared
//  d  the city still has uncleared districts -> fast-forward the day clock (skipDays, as the spread checks do) -> the creep greys a
//     wilds zone sent by brightstead; C stays cleared, no district / camp / city ground ever greyed
//  e  0 page errors
//   npx tsx scripts/m445-districts-check.mts [--url https://ather.games] [--out dir]   (non-owner: EliteDesk)
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { STARTING_SQUARES } from '../src/app/shimmer/open/ather/plot'
import { LAYOUT } from '../src/app/shimmer/open/ather/garden-snapshot'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m445-districts'); mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms)); let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const DC = 'd:brightstead:C'
try {
  const p: Page = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument((s: any) => {
    const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
    if (sessionStorage.getItem('m445')) return; sessionStorage.setItem('m445', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('ather.garden.v1', JSON.stringify({ owned: s.owned, grey: 50, pages: 10, layout: s.layout }))
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait'] }))
  }, { owned: [...STARTING_SQUARES], layout: LAYOUT })
  const G = (f: string, ...a: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), f, a) as Promise<any>
  const Z = () => G('zones') as Promise<{ state: any; districts: { id: string; x: number; z: number; clean: boolean }[]; ringed: string[]; wilds: number; camps: string[]; infected: string[] }>
  const load = async () => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=13`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.zones?.()?.state, { timeout: 240000 }); await sleep(4000)
  }
  const goto = async (x: number, z: number, near = 120) => poll(async () => { const s = await G('state'); if ((await G('zone')) === 'wilds' && s && Math.hypot((s.x ?? s.px) - x, (s.z ?? s.pz) - z) < near) return true; await G('wmGoto', x, z); await sleep(5000); return false }, 120000)
  const tp = async (x: number, z: number) => { await p.evaluate((x, z) => (window as any).__ather.tp(x, z), x, z); await sleep(1500) }
  const champ = () => p.evaluate(() => { const c = (window as any).__ather.combat?.()?.champ; return c ? { nodeId: c.nodeId, state: c.state, bar: c.bar } : null }) as Promise<any>

  await load()
  const z0 = await Z()
  ok(z0.districts.length === 8 && z0.districts.every(d => d.id.startsWith('d:brightstead:') && !d.clean), `a. 8 Brightstead district nodes, all infected (${z0.districts.map(d => d.id.split(':')[2]).join()})`)
  ok(z0.ringed.length > 0 && z0.ringed.every(id => !z0.infected.includes(id)), `a. ${z0.ringed.length} old zones inside the ring = city ground (clean, no champion)`)
  ok(z0.wilds > 50 && Object.keys(z0.state.grey).length === 0, `a. ${z0.wilds} wilds zones, none grey (start clear)`)
  ok(z0.infected.length === 8 + z0.camps.length && z0.infected.every(id => id.startsWith('d:') || z0.camps.includes(id)), `a. infected = the districts + ${z0.camps.length} camps only (${z0.infected.length})`)
  const c = z0.districts.find(d => d.id === DC)!
  ok(await goto(c.x, c.z), `b. walked to district C (${c.x},${c.z})`)
  await p.evaluate(() => { if ((window as any).__m445hp) return; (window as any).__m445hp = setInterval(() => { const c = (window as any).__ather?.combat?.(); if (c) c.keeper.hp = c.keeper.maxHp }, 200) })
  await tp(c.x, c.z)
  if (!(await poll(async () => (await champ())?.nodeId === DC, 15000))) for (let k = 0; k < 8 && (await champ())?.nodeId !== DC; k++) { await tp(c.x + Math.cos(k * 0.785) * 20, c.z + Math.sin(k * 0.785) * 20); await sleep(5000) }
  const c0 = await champ(); ok(c0?.nodeId === DC, `b. district C's champion rose (${JSON.stringify(c0)})`)
  await poll(async () => (await champ())?.state !== 'rise', 90000); await sleep(1500); await p.screenshot({ path: `${out}/a-district-champion.png` })
  for (let bar = 0; bar < 3; bar++) {
    await p.waitForFunction((n: number) => { const ch = (window as any).__ather.combat().champ; return !ch || (ch.state !== 'submerge' && ch.state !== 'rise' && ch.bar >= n) }, { timeout: 90000 }, bar)
    await p.evaluate(() => { const ch = (window as any).__ather.combat().champ; if (ch) { ch.hp = 1; ch.state = 'recover'; ch.t = 30 } })
    await p.waitForFunction((n: number) => { const c = (window as any).__ather.combat(), ch = c.champ; if (!ch || ch.state === 'submerge' || ch.bar > n) return true
      c.keeper.hp = c.keeper.maxHp; c.rounds.push({ x: ch.x, y: ch.y + 1.7, z: ch.z + 6, vx: 0, vy: 0, vz: -40, life: 1, dmg: 10, crit: 16 }); return false }, { timeout: 60000, polling: 400 }, bar)
  }
  ok(await poll(async () => { const z = await Z(); return z.state.cleared.includes(DC) && !!z.districts.find(d => d.id === DC)?.clean }, 20000), 'b. district C cleared (zone state + ledger)')
  await sleep(3000); await p.screenshot({ path: `${out}/b-district-cleared.png` })
  await load()
  const z1 = await Z()
  ok(z1.state.cleared.includes(DC) && !!z1.districts.find(d => d.id === DC)?.clean, 'c. after a reload district C is still cleared')
  ok(z1.districts.filter(d => !d.clean).length === 7, 'c. the other 7 districts still hold champions')
  // M445 s3: the fold map draws Brightstead's ring + district lines (district-edits.ts districtEdges over the live cities)
  await p.mouse.click(200, 420); await sleep(500); await p.keyboard.press('KeyM')
  const lines = await poll(async () => Number(await p.evaluate(() => document.querySelector('[data-district-lines]')?.getAttribute('data-district-lines') ?? 0)) > 100, 15000)
  const nl = await p.evaluate(() => document.querySelector('[data-district-lines]')?.getAttribute('data-district-lines') ?? null)
  ok(lines && !!(await p.$('[data-district-lines] [data-district-city="brightstead"] circle')), `c. M445 s3: the fold map draws Brightstead's ring + district lines (${nl} segments)`)
  await sleep(1200); await p.screenshot({ path: `${out}/c-fold-map-districts.png` }); await p.keyboard.press('KeyM'); await sleep(800)
  let days = 0, z2 = z1
  for (; days < 120 && !Object.keys(z2.state.grey).length; days += 5) { await G('skipDays', 5); await sleep(400); z2 = await Z() }
  const greys = Object.entries(z2.state.grey) as [string, { city: string }][]
  ok(greys.length > 0 && greys.every(([id, g]) => g.city === 'brightstead' && !id.startsWith('d:') && !z2.camps.includes(id) && !z2.ringed.includes(id)), `d. an uncleared city creeps: after ${days} game days the grey took ${greys.map(g => g[0]).join()} (sent by brightstead, wilds only)`)
  ok(z2.state.cleared.includes(DC) && z2.infected.includes(greys[0]?.[0] ?? '-'), 'd. C stays cleared; the greyed wilds zone now has a champion (in the infected list)')
  await p.close()
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
ok(errs.length === 0, `e. 0 page errors${errs.length ? ': ' + errs.join(' | ') : ''}`)
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
