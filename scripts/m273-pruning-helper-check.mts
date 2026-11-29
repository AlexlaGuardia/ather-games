// ── M273 s1: THE FORESTRY MANA'MAL COMES ON CUE, PLAYED (390x844 touch; --desk = 1280x800). A fresh keeper in the Wilds:
//  A. NO Forestry Mana'mal: 5 Goldwoods pruned fast = nobody comes.
//  B. Drifthorn earned (open.companion.v1 met): 5 prunes fast = she walks in from ~20 m (first seen >= 15 m out), gathers the
//     drops 5 at a time and carries them to the keeper (the bag rises while the keeper stands > 2 m from every drop), a 6th
//     prune with her near rolls with the x1.1 (bonus flag), and she is gone 20-40 s after the last prune.
//  C (s1b, walls): in the Glade (its mist walls, Greg's home, lots) a streak calls her: she sets off on open ground, comes up
//     to the keeper and goes, with 0 frames of her centre inside a wall box (every frame, the page's own solids); B too.
//  Throughout: no Mana'mal in the follow formation, none drawn while she is away. 0 page errors.
//   npx tsx scripts/m273-pruning-helper-check.mts [--url https://ather.games] [--out dir] [--desk]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
import { W, V } from './lib/lone-tree.mts'
import { walkableIn } from '../src/app/shimmer/open/ather/wilds'
import { aimAt } from './lib/aim.mts'
import { lootOf } from './lib/loot.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const desk = process.argv.includes('--desk')
const url = flag('--url', 'https://ather.games'), out = flag('--out', `/tmp/m273${desk ? '-desk' : ''}`); mkdirSync(out, { recursive: true })
let fails = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
// five Goldwoods within 14 m of the first, each with solid level ground 2.5 m east of it
const stand = (t: { x: number; z: number }) => ({ x: t.x + 2.5, z: t.z })
const good = (t: { x: number; z: number; kind: string }) => { const s = stand(t); return t.kind === 'goldwood' && walkableIn(W, s.x, s.z, 0.5) && V.weight(s.x, s.z) === 0 && !W.trees.some(o => o !== t && Math.hypot(o.x - s.x, o.z - s.z) < 1.5) }
const GROUP = (() => { for (const t of W.trees) { if (Math.abs(t.x) > 400 || Math.abs(t.z) > 400 || !good(t)) continue
  const g = W.trees.filter(o => good(o) && Math.hypot(o.x - t.x, o.z - t.z) < 14); if (g.length >= 6) return g.slice(0, 6) } return null })()
if (!GROUP) { console.log('FAIL no Goldwood group'); process.exit(1) }
const C = { x: GROUP.reduce((a, t) => a + t.x, 0) / GROUP.length, z: GROUP.reduce((a, t) => a + t.z, 0) / GROUP.length }
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await br.newPage(); await p.setViewport(desk ? { width: 1280, height: 800 } : { width: 390, height: 844, isMobile: true, hasTouch: true })
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await p.evaluateOnNewDocument(() => {
  const real = Date.now.bind(Date), skip = Number(sessionStorage.getItem('skip') ?? 0); (window as any).__skip = skip; Date.now = () => real() + (window as any).__skip
  if (!sessionStorage.getItem('m273')) {
    sessionStorage.setItem('m273', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    localStorage.setItem('open.tutorial.v1', JSON.stringify({ v: 1, live: false, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null }))
    for (const k of ['open.pruned.v1', 'open.mined.v1', 'open.gather.v1', 'open.loot.v1', 'open.skills.v1', 'open.tools.v1', 'open.companion.v1']) localStorage.removeItem(k)
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots: Array(32).fill(null), gifts: ['bait1'] }))
  }
})
const A = <T,>(fn: string) => p.evaluate(`window.__ather.${fn}`) as Promise<T>
const H = <T,>(fn: string) => p.evaluate(`window.__manamalHelper.${fn}`) as Promise<T>
const frame = async () => { try { await p.screenshot({ path: `${out}/_f.png`, clip: { x: 0, y: 0, width: 64, height: 64 } }) } catch { /* slow */ } }
const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow */ } }
const ls = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
const logs = async () => (((await ls('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]).filter(s => s && s.id === 'goldwood_log').reduce((a, s) => a + s!.n, 0)
const now = () => p.evaluate(() => Date.now()) as Promise<number>
let formationMana = 0, drawnAway = 0
const watch = async () => {
  const r = await p.evaluate(() => { const w = window as any, f = w.__formation, h = w.__manamalHelper?.state()
    return { mana: (f?.members ?? []).filter((m: any) => m.kind === 'manamal').length, phase: h?.phase, drawn: !!w.__manamalHelper?.drawn() } })
  if (r.mana) formationMana++
  return r
}
const load = async () => {
  await p.goto(`${url}/shimmer/open/ather?hour=14`, { waitUntil: 'load', timeout: 180000 })
  await dismissStartCard(p, 90000)   // a loaded desk took >15 s on the second load
  await p.waitForFunction(() => !!(window as any).__ather?.state && !!(window as any).__ather?.prune && !!(window as any).__manamalHelper, { timeout: 180000, polling: 1000 }); await sleep(3000)
}
const travel = async (x: number, z: number) => { for (let k = 0; k < 8; k++) { await p.evaluate((x, z) => (window as any).__ather.travel({ kind: 'waymark', w: { id: 'check', tile: 'first-wilds', x, y: 0, z, biome: 2, made: 0 } }), x, z); await sleep(5000); await frame(); const s = await A<{ px: number; pz: number }>('state()'); if (await A('zone()') === 'wilds' && Math.hypot(s.px - x, s.pz - z) < 30) { await sleep(3000); return true } } return false }
const tp = async (x: number, z: number) => { await p.evaluate((x, z) => (window as any).__ather.tp(x, z, Math.PI / 2), x, z); await sleep(500); await frame() }
const prune = async (t: { x: number; z: number; id: string }) => {
  const s = stand(t); await tp(s.x, s.z)
  for (let i = 0; i < 16; i++) { await aimAt(p, t.x, t.z, 1); await frame(); if (await A('aim()') === t.id) break; await sleep(300) }
  await p.evaluate(() => (window as any).__ather.setMana(100))
  await A('prune()'); const started = !!(await A('chan()'))
  for (let i = 0; i < 120 && await A('chan()'); i++) { await frame(); await watch() }
  return started && !!(await ls('open.pruned.v1'))?.[t.id]
}
const regrow = async () => { await p.evaluate(() => { const w = window as any; w.__skip += 4 * 60000; sessionStorage.setItem('skip', String(w.__skip)) }); await frame() }
try {
  await load()
  // ── A: no Forestry Mana'mal
  ok(await travel(C.x, C.z), `at the Goldwood group (${GROUP.length} trees round ${C.x.toFixed(0)},${C.z.toFixed(0)})`)
  ok(await H('who()') === null, 'A: this keeper has earned no Forestry Mana\'mal')
  let n = 0, t0 = await now()
  for (const t of GROUP.slice(0, 5)) if (await prune(t)) n++
  ok(n === 5, `A: 5 prunes (${n}) in ${((await now() - t0) / 1000).toFixed(0)} s`)
  for (let i = 0; i < 10; i++) { await frame(); await sleep(300); const w = await watch(); if (w.drawn) drawnAway++ }
  ok((await H<{ phase: string }>('state()')).phase === 'away' && drawnAway === 0, 'A: nobody came')
  // ── B: Drifthorn earned
  await p.evaluate(() => localStorage.setItem('open.companion.v1', JSON.stringify({ active: 'drifthorn', met: ['drifthorn'], sentHome: false })))
  await regrow(); await load()
  ok(await travel(C.x, C.z), 'B: back at the group, trees grown back')
  ok(await H('who()') === 'drifthorn', `B: her Forestry Mana'mal is Drifthorn (${await H('who()')})`)
  for (let i = 0; i < 6; i++) { await frame(); const w = await watch(); if (w.drawn || w.phase !== 'away') drawnAway++ }
  ok(drawnAway === 0, 'B: before the streak no Mana\'mal is about (none walks beside her)')
  // her clock = the frame clock (manamal-helper.ts), so the 60 s window is measured on it, not the wall (swiftshader runs slow)
  const fr0 = await H<{ out: number; walled: number }>('frames()')
  n = 0; const ends: number[] = []
  for (const t of GROUP.slice(0, 5)) { if (await prune(t)) n++; ends.push(await H<number>('clock()')) }
  const called = (await H<{ phase: string }>('state()')).phase !== 'away'
  ok(n === 5 && called && ends[4] - ends[0] < 60000, `B: the 5th prune calls her (5 prunes over ${((ends[4] - ends[0]) / 1000).toFixed(0)} s of her clock)`)
  for (let i = 0; i < 6; i++) { await frame(); await sleep(200) }
  const tr0 = await H<{ phase: string; d: number }[]>('trace()'), first = tr0.find(r => r.phase === 'arriving')
  ok(!!first && first.d >= 15, `B: she walks in from ${first?.d.toFixed(1)} m (no pop-in)`)
  // ★ the bonus prune first, as she reaches the keeper (s1b: at 390 the carry wait outlasted her 20 s stay, so a 6th prune after it
  //   rolled while she walked off, which by the rule gives no bonus); then the keeper steps clear and she carries
  // the 6th prune with her near: the bonus
  const b0 = await H<number>('bonusRolls()')
  { const s6 = stand(GROUP[5]); await tp(s6.x, s6.z)
    for (let i = 0; i < 120; i++) { await frame(); const h = await H<{ x: number; z: number; phase: string }>('state()'); if (h.phase === 'working' && Math.hypot(h.x - s6.x, h.z - s6.z) < 12) break; await sleep(200) } }
  const h6 = await H<{ x: number; z: number; phase: string }>('state()'), st6 = await A<{ px: number; pz: number }>('state()')
  const ok6 = await prune(GROUP[5])
  const tLast = await H<number>('clock()')
  ok(ok6 && (await H<number>('bonusRolls()')) > b0, `B: a prune with her within 15 m rolls with the x1.1 (bonus rolls ${b0} -> ${await H('bonusRolls()')}; pruned ${ok6}; she was ${h6.phase} ${Math.hypot(h6.x - st6.px, h6.z - st6.pz).toFixed(1)} m off as it began)`)
  await shot('b-2-near')
  // the keeper steps clear of every drop (> 2.5 m, inside 12 m) and stands still
  const drops = (await lootOf(p)).filter(d => d.id.startsWith('tree:'))
  const spot = [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ x: C.x + Math.cos(k * 0.785) * 9, z: C.z + Math.sin(k * 0.785) * 9 })).find(s => walkableIn(W, s.x, s.z, 0.5) && V.weight(s.x, s.z) === 0 && drops.every(d => Math.hypot(d.x - s.x, d.z - s.z) > 2.5)) ?? { x: C.x, z: C.z + 9 }
  await tp(spot.x, spot.z)
  const bag0 = await logs(), ground0 = drops.length
  let seenWorking = false, maxHeld = 0, drawnOut = false
  for (let i = 0; i < 200; i++) {
    await frame(); await sleep(150)
    const w = await watch(), h = await H<{ phase: string; held: string[]; carried: number }>('state()')
    if (w.phase === 'working') seenWorking = true; if (w.drawn) drawnOut = true
    maxHeld = Math.max(maxHeld, h.held.length)
    if (i === 12) await shot('b-1-carrying')
    if (h.carried >= Math.min(5, ground0) && (await logs()) > bag0) break
  }
  const st = await H<{ carried: number; trips: number }>('state()'), bag1 = await logs()
  const st0 = await p.evaluate(() => (window as any).__ather.state()), near = (await lootOf(p)).some(d => Math.hypot(d.x - st0.px, d.z - st0.pz) <= 2)
  ok(seenWorking && drawnOut, 'B: she came up and set to work (drawn)')
  // her arms fill and empty between two slow polls: read her own half-second trace and the per-trip average too (the cap of 5 is the unit test's)
  const trH = await H<{ held: number }[]>('trace()'), perTrip = st.trips ? st.carried / st.trips : 0, armful = Math.max(maxHeld, ...trH.map(r => r.held), perTrip)
  ok(armful > 1 && armful <= 5 && Math.max(maxHeld, ...trH.map(r => r.held)) <= 5, `B: she carries up to 5 at a time (polled ${maxHeld}, trace ${Math.max(0, ...trH.map(r => r.held))}, ${perTrip.toFixed(1)} a trip)`)
  ok(st.carried >= Math.min(5, ground0) && bag1 > bag0, `B: logs in the bag ${bag0} -> ${bag1} (she carried ${st.carried} in ${st.trips} trips; ${ground0} lay)`)
  ok(!near, 'B: the keeper never walked up to a drop (none within her 2 m pull)')
  // she finishes, stays 20 s, wanders off, gone
  let goneAt = 0
  for (let i = 0; i < 400 && !goneAt; i++) { await frame(); await sleep(150); const w = await watch(); if (w.phase === 'away') goneAt = await H<number>('clock()') }
  const stay = (goneAt - tLast) / 1000
  ok(goneAt > 0 && stay >= 20 && stay <= 40, `B: gone ${stay.toFixed(1)} s (her clock) after the last prune`)
  const tr = await H<{ phase: string; d: number }[]>('trace()'), lastLeave = [...tr].reverse().find(r => r.phase === 'leaving')
  ok(!!lastLeave && lastLeave.d > 10, `B: she walked off (last seen leaving ${lastLeave?.d.toFixed(1)} m out)`)
  for (let i = 0; i < 6; i++) { await frame(); const w = await watch(); if (w.drawn) drawnAway++ }
  ok(drawnAway === 0, 'B: once gone she is not drawn')
  { const fr = await H<{ out: number; walled: number }>('frames()'); ok(fr.out - fr0.out > 50 && fr.walled - fr0.walled === 0, `B: 0 of ${fr.out - fr0.out} frames out with her inside a wall box (${fr.walled - fr0.walled})`) }
  // ── C (s1b): the Glade's walls. A streak's worth of actions at the keeper's feet (the page's own call: what 5 prunes do)
  await p.evaluate(() => (window as any).__ather.travel({ kind: 'glade' }))
  for (let i = 0; i < 60; i++) { await sleep(1000); await frame(); if (await A('zone()') === 'glade') break }
  ok(await A('zone()') === 'glade', 'C: in the Glade')
  await sleep(4000)
  const cfr0 = await H<{ out: number; walled: number }>('frames()'), ctr0 = (await H<unknown[]>('trace()')).length
  const cph = await H<string>('call()')
  ok(cph === 'arriving', `C: in the Glade a streak calls her (${cph})`)
  let cWorked = false, cGone = false
  for (let i = 0; i < 500 && !cGone; i++) { await frame(); await sleep(150); const w = await watch(); if (w.phase === 'working') cWorked = true; if (cWorked && w.phase === 'away') cGone = true }
  const ctr = (await H<{ phase: string; d: number; x: number; z: number; wall: boolean }[]>('trace()')).slice(ctr0), c1 = ctr.find(r => r.phase === 'arriving')
  const cfr = await H<{ out: number; walled: number }>('frames()')
  ok(!!c1 && c1.d >= 4.5 && (await H<boolean | null>(`wallAt(${c1.x}, ${c1.z})`)) === false, `C: she sets off on open ground ${c1?.d.toFixed(1)} m out (${c1?.x.toFixed(1)},${c1?.z.toFixed(1)})`)
  ok(cWorked && cGone, `C: she came up to the keeper (working) and went (gone ${cGone})`)
  ok(cfr.out - cfr0.out > 30 && cfr.walled - cfr0.walled === 0 && !ctr.some(r => r.wall), `C: 0 of ${cfr.out - cfr0.out} Glade frames with her inside a wall box (${cfr.walled - cfr0.walled}; trace ${ctr.filter(r => r.wall).length})`)
  await shot('c-glade')
  ok(formationMana === 0, `never a Mana'mal in the follow formation (${formationMana} samples)`)
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
} catch (e) { ok(false, 'threw: ' + String(e).slice(0, 300)) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
