// M252 (Alex 11-28 08:0x): a champion's ground wears a ~30 m INFECTED MASK; when it falls the mask crumbles away outward over a few
// seconds, every Hollow inside crumbles (a dissolve, not a pop) and leaves grey matter; Hollows outside are not touched.
// A fresh NON-owner keeper (every POST stubbed), landed in the Wilds by Greg's waymark:
//  - the keeper stands 30 m from node 0, facing it: its mask is SHOWN (probe) and drawn (frames counted);
//  - the champion is woken and stands in it;
//  - 3 Hollows are set inside the radius, 2 outside (rooted, so they stay where set); the champion falls (__ather.fell: its last bar
//    through the one hurt path, the owner/debug kill);
//  - the mask's progress climbs 0 -> 1 with samples in between (and the shader drew mid-crumble frames);
//  - each inside Hollow is seen part-way through its dissolve (phase in (0,1)) before it is gone; then all three are gone;
//  - crumble drops == the Hollows the mask took (probe `took`), and those took include all three of ours;
//  - the 2 outside are never marked and still there after; 0 page errors.
//   npx tsx scripts/m252-crumble-check.mts [--url https://ather.games] [--view 390|desk] [--out docs/looks/m252-2026-11-28]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m252-2026-11-28'), view = flag('--view', '390')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const poll = async (f: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f().catch(() => false)) return true; await sleep(250) } return false }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
let bad = 0
const say = (ok: boolean, m: string) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', m) }
const TUT = { v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }

const p: Page = await (await br.createBrowserContext()).newPage()
if (view === 'desk') await p.setViewport({ width: 1280, height: 760 }); else await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
p.on('pageerror', e => errs.push(`${view}: ` + String(e).slice(0, 200))); p.on('console', m => { if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) errs.push(`${view} shader: ` + m.text().slice(0, 300)) }); await p.evaluateOnNewDocument('window.__name = (f) => f')
await p.evaluateOnNewDocument((s: any) => {
  const f = window.fetch.bind(window); window.fetch = (u, i) => ((i?.method ?? 'GET').toUpperCase() !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, i); navigator.sendBeacon = () => true
  if (sessionStorage.getItem('m252')) return; sessionStorage.setItem('m252', '1'); localStorage.setItem('ather:shimmer:birthRune', 'star')
  localStorage.setItem('open.tutorial.v1', JSON.stringify(s.tut)) }, { tut: TUT })
await p.goto(`${url}/shimmer/open/ather?hour=14&waymark=greg`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => (window as any).__ather?.zone?.() === 'wilds' && !!(window as any).__ather?.infection && (window as any).__ather.nodes().length > 0, { timeout: 240000 }); await sleep(3000)
await dismissStartCard(p); await sleep(1000)

// stand 30 m from node 0, facing it (a sturdy keeper: this is not a fight)
const node = await p.evaluate(async () => {
  const A = (window as any).__ather, n = A.nodes()[0], k = A.combat().keeper; k.maxHp = k.hp = 1e7
  const sx = n.x, sz = n.z + 34
  for (const yaw of [0, Math.PI]) {
    A.tp(sx, sz, yaw); await new Promise(r => setTimeout(r, 800))
    const f = A.camAim(); if (f.x * (n.x - f.cx) + f.z * (n.z - f.cz) > 0) break
  }
  return { id: n.id, x: n.x, z: n.z }
})
await sleep(2500)
const m0 = await p.evaluate((id: string) => (window as any).__ather.infection().masks.find((m: any) => m.node === id), node.id)
const f0 = await p.evaluate(() => (window as any).__ather.infection().seen.maskFrames)
say(!!m0?.shown && m0.prog === null && f0 > 0, `${view}: node ${node.id}'s mask is shown and drawn before the fight (${JSON.stringify(m0)}, ${f0} frames)`)
await p.screenshot({ path: `${out}/${view}-a-patch.png` })

// the champion stands in it
await p.evaluate(() => { const A = (window as any).__ather; if (!A.combat().champ) A.wake(0) })
// up = woken at this node (a swiftshader phone can sit in its 2 s rise for a minute of wall time: risen or rising, it is IN its patch)
await poll(() => p.evaluate(() => { const c = (window as any).__ather.combat().champ; return !!c && c.state !== 'rise' }), 45000)
const up = await p.evaluate(() => !!(window as any).__ather.combat().champ)
const ch = await p.evaluate(() => { const c = (window as any).__ather.combat().champ; return c ? { node: c.nodeId, x: c.x, z: c.z, state: c.state } : null })
say(up && ch?.node === node.id && Math.hypot(ch.x - node.x, ch.z - node.z) < 30, `${view}: the champion stands in its patch (${JSON.stringify(ch)})`)
await p.screenshot({ path: `${out}/${view}-b-champion.png` })

// 3 inside, 2 outside (rooted where set); then it falls
const set = await p.evaluate((n: { x: number; z: number }) => {
  const A = (window as any).__ather, C = A.combat(), mk = (dx: number, dz: number, kind: string) => {
    A.spawn(0, -20, kind); const h = C.hollows.at(-1); h.x = n.x + dx; h.z = n.z + dz; h.fx = { rooted: 120 }; h.state = 'wander'; return h.id }
  const inside = [mk(5, -2, 'shambler'), mk(-14, -6, 'floater'), mk(12, -24, 'shambler')]
  const outside = [mk(-36, -4, 'shambler'), mk(31, -14, 'shambler')]
  const fell = A.fell()
  return { inside, outside, fell }
}, node)
say(set.fell, `${view}: the champion fell (debug kill through the hurt path)`)

const progs: number[] = [], phases = new Map<number, number[]>()
let outsideMarked = false, shots = 0, mid = 0, tookSeen: number | null = null
const done = await poll(async () => {
  const s = await p.evaluate(() => { const A = (window as any).__ather, I = A.infection(); return { I, ids: A.combat().hollows.map((h: any) => h.id) } })
  const m = s.I.masks.find((x: any) => x.node === node.id)
  if (m?.prog !== null && m?.prog !== undefined) { progs.push(m.prog); tookSeen = m.took }
  for (const c of s.I.crumbling) { if (set.inside.includes(c.id)) phases.set(c.id, [...(phases.get(c.id) ?? []), c.phase]); if (set.outside.includes(c.id)) outsideMarked = true }
  const pr = m?.prog ?? 0
  if (shots < 3 && pr > [0.12, 0.4, 0.7][shots]) { await p.screenshot({ path: `${out}/${view}-c-crumble-${shots + 1}.png` }); shots++ }
  if (s.I.crumbling.some((c: any) => c.phase > 0 && c.phase < 1)) mid++
  return !set.inside.some((id: number) => s.ids.includes(id)) && (m?.prog === null || m?.prog >= 1)
}, 180000)
await p.screenshot({ path: `${out}/${view}-d-after.png` })
const end = await p.evaluate((n: string) => { const A = (window as any).__ather, I = A.infection(); return { I, ids: A.combat().hollows.map((h: any) => h.id), mask: I.masks.find((x: any) => x.node === n) } }, node.id)
const inMid = progs.filter(x => x > 0.05 && x < 0.95)
say(done && progs.length > 2 && inMid.length > 0 && progs.every((x, i) => i === 0 || x >= progs[i - 1]) && (end.mask?.prog === null || end.mask?.prog >= 1) && end.mask?.shown === false,
  `${view}: the mask crumbled 0 -> 1 over time (${progs.length} samples, ${inMid.length} mid: ${progs.slice(0, 8).map(x => x.toFixed(2)).join(' ')}...; shown after: ${end.mask?.shown})`)
say(end.I.seen.maskMidFrames > 0, `${view}: the shader drew mid-crumble frames (${end.I.seen.maskMidFrames}; max prog drawn ${end.I.seen.maskProgMax.toFixed(2)})`)
const dissolved = set.inside.filter((id: number) => (phases.get(id) ?? []).some(ph => ph > 0 && ph < 1))
say(dissolved.length === 3, `${view}: each inside Hollow was seen mid-dissolve before it went (${dissolved.length}/3; ${set.inside.map((id: number) => (phases.get(id) ?? []).filter(ph => ph > 0 && ph < 1).length).join('/')} samples; body drawn down to ${end.I.seen.bodyMinScale.toFixed(2)}, ${end.I.seen.bitFrames} crumb frames)`)
say(set.inside.every((id: number) => !end.ids.includes(id)), `${view}: all three inside are gone`)
say(tookSeen !== null && tookSeen >= 3 && end.I.drops === tookSeen, `${view}: grey matter: ${end.I.drops} crumble drops == the ${tookSeen} Hollows the crumble took (ours 3 among them)`)
say(!outsideMarked && set.outside.every((id: number) => end.ids.includes(id)), `${view}: the 2 outside never crumbled and are still there`)
say(errs.length === 0, `${view}: 0 page errors (${errs.length}${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''})`)
await br.close()
console.log(bad ? `FAILED ${bad}` : 'ALL PASS')
process.exit(bad ? 1 : 0)
