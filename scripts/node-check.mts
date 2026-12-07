// ── Prod check for the Wilds' infected nodes + the champion (2026-11-15, hub) ─────────────────────────────
// Loads the Ather, travels to the Wilds by the gate's Stops list, walks (teleports) toward the first infected node,
// and proves from the sim that the champion WAKES, RISES, shows its three bars in the HUD, draws a tell before it
// strikes, STAGGERS on each bar break (champ2 default since 2c0af3f02: no submerge, no wave), and clears the node on the kill. Screenshots to --out.
//   npx tsx scripts/node-check.mts [--url https://ather.games] [--out dir]
// ⚠ swiftshader runs the sim slowly: poll state, never trust a fixed sleep.
import puppeteer from 'puppeteer-core'
import { gateToWilds } from './lib/glade-gate.mts'   // M446 s14: map OR the First Steps straight walk
import { gladeAtVeil, veilDown } from './lib/veil.mts'   // M172: E at the Glade's gate opens the fold map; the Wilds is a stop on it
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { WK, presentMsg } from './lib/wilds-state.mts'
import { installGameClock, waitFor, waitGameSeconds } from './lib/game-time.mts'   // M487: waits that gate an assert count game time
import { CHAMP2 } from '../src/app/shimmer/open/ather/champ2'   // M446 s15: the stagger + body dims, read from the game's own dials (no mirror)   // M446 s11: v2 node-state keys (ather.nodes.v2.ather2)

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const out = flag('--out', '/tmp')
// the desktop 'Click to play' card shows whenever the pointer is not locked (always, headless): hide it for the shots
const shot = async (path: string) => { await p.evaluate(() => { for (const d of document.querySelectorAll('div')) if (d.textContent === 'Ather · your plot and the Wilds') (d.parentElement!.parentElement as HTMLElement).style.display = 'none' }); try { await p.screenshot({ path }) } catch (e) { console.log('shot skipped', path, String(e).slice(0, 60)) } }
const b = await puppeteer.launch({ protocolTimeout: 90000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage()
// ★ no rune seed any more: a seeded rune skips the birth and lands a tutorial-live keeper on the PLOT, whose fold-map stop no longer
//   reaches the Wilds (M67: the way out is the Glade's gate). A truly fresh profile is born into the Glade, as a player is.
await p.setViewport({ width: 1100, height: 680 })
const clk = await installGameClock(p)
await p.goto(`${flag('--url', 'https://ather.games')}/shimmer/open/ather?hour=13&spine=0${process.argv.includes('--legacy') ? '&champ2=0' : ''}`, { waitUntil: 'load', timeout: 120000 })
await p.evaluate((k: string) => { localStorage.removeItem('ather.nodes.v2'); localStorage.removeItem(k); localStorage.removeItem('ather.nodes.skew') }, WK('ather.nodes.v2'))
await p.reload({ waitUntil: 'load', timeout: 120000 })
await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 120000 })
await new Promise(r => setTimeout(r, 2000))
// ★ M67 (11-23): a fresh profile is born in the closed Glade (no fold-map stops there); the way out is the real E at the Glade's
//   gate, the same route m70-settlement-check walks. Born -> creator -> stand at the gate -> E -> the Wilds.
const sleep0 = (ms: number) => new Promise(r => setTimeout(r, ms))
for (let t = 0; t < 90000 && !(await p.evaluate(() => (window as any).__ather.zone() === 'glade' || !!document.querySelector('[data-panel="birth"]') || !!document.querySelector('[data-creator-done]'))); t += 500) await sleep0(500)
console.log('open: zone', await p.evaluate(() => (window as any).__ather.zone()), 'birth', await p.evaluate(() => !!document.querySelector('[data-panel="birth"]')))
if (await p.evaluate(() => !!document.querySelector('[data-panel="birth"]'))) {   // the real tap on BE BORN (m70-settlement-check's tapText)
  const box = await p.evaluate(() => { let best: DOMRect | null = null, area = Infinity
    for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) { const t = (e.innerText ?? '').trim(); if (!t || !/^BE BORN/i.test(t) || t.length > 40) continue
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue; if (r.width * r.height < area) { area = r.width * r.height; best = r } }
    return best && { x: best.x + best.width / 2, y: best.y + best.height / 2 } })
  if (box) await p.mouse.click(box.x, box.y)
}
for (let t = 0; t < 45000 && !(await p.evaluate(() => (window as any).__ather.zone() === 'glade')); t += 500) { await p.evaluate(() => document.querySelector<HTMLElement>('[data-creator-done]')?.click()).then(() => passBirthKit(p, 0)); await sleep0(500) }
console.log('born: zone', await p.evaluate(() => (window as any).__ather.zone()))
await p.waitForFunction(() => (window as any).__ather.zone() === 'glade', { timeout: 60000 })
{ const gate = { x: -212, z: 212 }, sx = gate.x + 2.4, sz = gate.z - 0.4
  // M446 s14 (edesk 1207-155147: no fold map in 20 s): a newborn is in First Steps, where the Glade's gate reads 'E · the gate' and goes
  // STRAIGHT to the Wilds (M251 s2, 17bccc5c); gateToWilds takes either. gladeAt is a full arrival: wait its veil out before E (lib/veil).
  await gladeAtVeil(p, (k: string, ...a: any[]) => p.evaluate((k: string, a: any[]) => (window as any).__ather[k](...a), k, a), sx, sz, Math.atan2(-(gate.x - sx), -(gate.z - sz)), 1500)
  await p.waitForFunction(() => /E · the gate/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await veilDown(p); await p.keyboard.press('KeyE'); console.log('gate:', await gateToWilds(p)) }
await p.waitForFunction(() => (window as any).__ather.zone() === 'wilds' && (window as any).__ather.nodes?.().length > 0, { timeout: 90000 })
const nodes = await p.evaluate(() => (window as any).__ather.nodes())
console.log('nodes', JSON.stringify(nodes))
// ★ 1baed69d (Alex 11-18): nodes are OFF the fold map and the compass; the section tint is all that marks infected ground
await p.evaluate(() => (window as any).__ather.open('gate'))
await new Promise(r => setTimeout(r, 1000))
const blots = await p.$$eval('div[title="Infected ground"]', d => d.length)
await shot(`${out}/node-1-map.png`)
await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })))
// stand 40 m off the first node, looking at it: no champion yet; then 18 m: it wakes
const n = nodes[0]
const look = (dz: number) => p.evaluate((x, z, dz) => (window as any).__ather.tp(x, z + dz, 0), n.x, n.z, dz)   // yaw 0 faces -z
await look(40); await new Promise(r => setTimeout(r, 3000))
const before = await p.evaluate(() => !!(window as any).__ather.combat().champ)
await shot(`${out}/node-2-mound.png`)
await look(18)
await p.waitForFunction(() => !!(window as any).__ather.combat().champ, { timeout: 60000 })
await p.waitForFunction(() => (window as any).__ather.combat().champ?.state !== 'rise', { timeout: 90000 })
// park the keeper in god mode for the shots (the sim is slow here; it would win on attrition)
const god = () => p.evaluate(() => { const k = (window as any).__ather.combat().keeper; k.hp = k.maxHp })
await god()
const hudBars = await p.evaluate(() => [...document.querySelectorAll('div')].some(d => d.textContent?.startsWith('HOLLOW')))
// catch a tell on screen
await p.waitForFunction(() => (window as any).__ather.combat().champ?.state === 'windup', { timeout: 90000, polling: 50 })
const tell = await p.evaluate(() => (window as any).__ather.combat().champ.attack)
await shot(`${out}/node-3-tell.png`)
// and a slam, held mid-tell for the photo
await p.evaluate(() => { const ch = (window as any).__ather.combat().champ; Object.assign(ch, { state: 'windup', attack: 'slam', t: 0.6 }) })
await shot(`${out}/node-3b-slam.png`)
// ★ M446 s15 (Alex 12-07): the DEFAULT champion is champ2 since 2c0af3f02 (M357/M358). A bar break = chunks off + a STAGGER (rooted: it
//   tears free), NO submerge, NO wave (the crawlers are the adds). The old legs (wait for 'submerge', count a wave >= 4) are rewritten
//   to that; nothing pins ?champ2=0. `--legacy` loads ?champ2=0 = the deliberate break: every rewritten assert must go red on it.
// A page-side per-frame watcher (source text: tsx keepNames would hand the page __name) logs each bar break on the frame it lands:
//   the state + timer it left, whether it was rooted/tearing, and how many NON-crawler Hollows were born that frame (a wave = 4-6).
await p.evaluate(`(function () { var w = window; if (w.__ncWatch) return; var L = w.__ncWatch = { breaks: [], submerge: 0, prevBar: null, prevId: null, prevRoot: null }
  function tick() { try { var c = w.__ather.combat(), ch = c && c.champ
    if (c && ch) {
      if (ch.state === 'submerge') L.submerge++
      if (L.prevBar !== null && ch.bar > L.prevBar) L.breaks.push({ from: L.prevBar, to: ch.bar, state: ch.state, t: ch.t, tearing: !!ch.tearing, attack: ch.attack, rootBefore: L.prevRoot, root: ch.root,
        born: c.hollows.filter(function (h) { return h.id >= L.prevId && !h.shed }).length, shed: c.hollows.filter(function (h) { return h.id >= L.prevId && !!h.shed }).length })
      L.prevBar = ch.bar; L.prevRoot = ch.root === undefined ? null : ch.root
    } else L.prevBar = null
    if (c) L.prevId = c.nextId } catch (e) {} requestAnimationFrame(tick) }
  requestAnimationFrame(tick) })()`)
const watch = () => p.evaluate(() => (window as any).__ncWatch) as Promise<{ breaks: any[]; submerge: number }>
// break the bar it is on: god the keeper, drop it to 1 hp, fire real rounds at its chest (the hit test's own formula: feet + facing x bodyZ,
// bodyY; champ2 dims from champ2.ts, the loose stoop once torn free) until the bar ticks over (or it dies on the last bar)
const breakIt = async (from: number) => {
  await god()
  await p.evaluate(() => { const ch = (window as any).__ather.combat().champ; ch.hp = 1; if (!ch.tearing) { ch.state = 'recover'; ch.t = 30 } })
  const r = await waitFor(clk, () => p.evaluate((from: number, D: any) => {
    const A = (window as any).__ather, c = A.combat(), ch = c.champ
    if (!ch || ch.bar > from) return true
    c.keeper.hp = c.keeper.maxHp; if (ch.hp > 1) ch.hp = 1
    const d = ch.root === 0 ? D.loose : D.rooted, fx = Math.sin(ch.yaw), fz = Math.cos(ch.yaw)
    const aims = c.champ2 || ch.root !== undefined ? [{ x: ch.x + fx * d.bodyZ, y: ch.y + d.bodyY, z: ch.z + fz * d.bodyZ }] : [{ x: ch.x, y: ch.y + 1.7, z: ch.z }]
    for (const a of aims) c.rounds.push({ x: a.x, y: a.y, z: a.z + 6, vx: 0, vy: 0, vz: -40, life: 1, dmg: 10, crit: 16 })
    return false
  }, from, { rooted: { bodyY: CHAMP2.bodyY, bodyZ: CHAMP2.bodyZ }, loose: CHAMP2.loose }), { gameS: 40, capRealS: 420, pollMs: 400 })
  if (!r.ok) {   // M446 s14 probe: say what the champion did
    console.log('breakIt probe', JSON.stringify(await p.evaluate(() => { const c = (window as any).__ather.combat(), ch = c.champ
      return { ch: ch && { state: ch.state, hp: ch.hp, bar: ch.bar, root: ch.root, tearing: ch.tearing }, champ2: !!c.champ2, rounds: c.rounds.length } })))
    throw new Error(`bar ${from} never broke (${r.gameS.toFixed(1)} game s)`)
  }
}
// between bars: let the break play out (the tear lands and it is torn free; the stagger runs down), in GAME time
const settle = () => waitFor(clk, () => p.evaluate(() => { const ch = (window as any).__ather.combat().champ
  return !ch || (ch.state !== 'submerge' && ch.root !== 1 && !ch.tearing && ch.state !== 'recover') }), { gameS: 30, capRealS: 420 })
await breakIt(0)
await waitGameSeconds(clk, 1.5)
await shot(`${out}/node-4-break.png`)
await settle()
await breakIt(1)
await settle()
await breakIt(2)
await waitFor(clk, () => p.evaluate(() => !(window as any).__ather.combat().champ), { gameS: 20, capRealS: 300 })
await new Promise(r => setTimeout(r, 2000))
const W = await watch()
console.log('breaks', JSON.stringify(W.breaks), 'submergeFrames', W.submerge)
const b1 = W.breaks.find(x => x.from === 0), b2 = W.breaks.find(x => x.from === 1)
// a break staggers it: torn free = 'recover' for CHAMP2.breakStagger (timer read on the break's frame, one step down at most);
// still rooted = it tears free instead (the tear's slam tell)
const staggered = (x: any) => !!x && (x.rootBefore === 1 ? x.tearing && x.state === 'windup' : x.state === 'recover' && x.t > 0 && x.t <= CHAMP2.breakStagger + 1e-6 && x.t > CHAMP2.breakStagger - 0.25)
const champLegs = {
  bothBars: !!b1 && !!b2,                                          // bar 0 -> 1 -> 2 seen
  noSubmerge: W.submerge === 0,                                    // never sank on any frame of the fight
  noWave: W.breaks.length >= 2 && W.breaks.every(x => x.born <= 1),   // no non-crawler Hollows born on a break's frame (a wave was 4-6)
  stagger1: staggered(b1), stagger2: staggered(b2) && b2?.rootBefore !== 1,   // the second break is on the torn-free body: the true stagger
}
console.log('champ legs', JSON.stringify(champLegs))
// ★ Alex 11-15: cleared ground must stay quiet. Give the stray top-up (every 1.5 s) a good while, standing on the node.
await p.evaluate((x, z) => (window as any).__ather.tp(x, z + 5, 0), n.x, n.z)
const idAtClear = await p.evaluate(() => (window as any).__ather.combat().nextId)
// M446 s15: ownerAt answers the fused ZONE id (page.tsx zoneId), not the node id: compare strays to the zone at the node (was n.id = vacuous when they differ)
const ownN = await p.evaluate((x: number, z: number) => (window as any).__ather.ownerAt(x, z) ?? null, n.x, n.z + 5)
console.log('cleared node', n.id, 'its ground', ownN)
for (let s = 0; s < 20; s += 5) {   // diagnostics only (play-quiet 11-24): who stands on the cleared ground, and since when
  await new Promise(r => setTimeout(r, 5000))
  console.log('quiet@' + (s + 5) + 's', JSON.stringify(await p.evaluate((id: string, n0: number, kx: number, kz: number) => { const A = (window as any).__ather, C = A.combat(), k = { x: kx, z: kz }
    return C.hollows.filter((h: any) => A.ownerAt(h.x, h.z) === id).map((h: any) => ({ id: h.id, born: h.id >= n0 ? 'after' : 'before', kind: h.kind, st: h.state, pack: h.pack ?? null, d: Math.round(Math.hypot(h.x - k.x, h.z - k.z)) })) }, ownN ?? n.id, idAtClear, n.x, n.z + 5)))
}
const quiet = await p.evaluate((id: string) => { const A = (window as any).__ather; return A.combat().hollows.filter((h: any) => A.ownerAt(h.x, h.z) === id).length }, ownN ?? n.id)   // strays on ITS ground (neighbours stay infested)
const ledgerRaw = await p.evaluate((k: string) => JSON.parse(localStorage.getItem(k) ?? 'null'), WK('ather.nodes.v2')); console.log(presentMsg('ather.nodes.v2', ledgerRaw))
const ledger = ledgerRaw ?? {}
// ★ nodes() is every STREAMED tile's infected nodes, so its length grows as tiles load (16 -> 23 on 11-18): ask whether
// THIS node left the infected list, not whether the list got shorter
await p.waitForFunction((id: string) => !(window as any).__ather.nodes().some((m: any) => m.id === id), { timeout: 60000 }, n.id).catch(() => {})
const gone = await p.evaluate((id: string) => !(window as any).__ather.nodes().some((m: any) => m.id === id), n.id)
await shot(`${out}/node-5-clear.png`)
// the borders: the cleared country reads green-edged, the other still grey and dashed (Alex 11-15); HUD names the ground
// read the HUD's own line (a leaf), not the first container whose text happens to include it
const hudTag = () => p.evaluate(() => [...document.querySelectorAll('div,span')].filter(d => !d.children.length).map(d => d.textContent ?? '').find(t => /(cleared|infected) ground/i.test(t)) ?? '')
const tag = await hudTag()
await p.evaluate(() => (window as any).__ather.open('gate'))
await new Promise(r => setTimeout(r, 1500))
// the streamed fold map paints its borders on a canvas (AreaView), so the DOM holds no polygons to count: the shot is
// the look; the TRUTH both read is infectedSet, so prove it from the other side too: a neighbour's ground still reads infected
await shot(`${out}/node-6-borders.png`)
await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })))
// M446 s15 (edesk 1207-184456): the nearest listed node (d:brightstead:B) read 'cleared ground' 3 m off it: log who OWNS each candidate's
// ground (ownerAt = the fused ZONE id the HUD names), then stand on the nearest infected node whose ground is NOT the zone just cleared
// (a node fused into the cleared node's zone clears with it); the HUD assert itself is unchanged
const cands = await p.evaluate((x: number, z: number) => { const A = (window as any).__ather, ns = A.nodes()
  return ns.map((m: any) => ({ id: m.id, x: m.x, z: m.z, d: Math.round(Math.hypot(m.x - x, m.z - z)), own: A.ownerAt(m.x, m.z + 3) ?? null })).sort((a: any, b: any) => a.d - b.d) }, n.x, n.z)
console.log('cleared zone', ownN, 'other candidates', JSON.stringify(cands.slice(0, 8)))
const other = cands.find((m: any) => m.id !== n.id && m.own && m.own !== ownN) ?? cands[0]
await p.evaluate((x, z) => (window as any).__ather.tp(x, z + 3, 0), other.x, other.z)
await p.waitForFunction(() => [...document.querySelectorAll('div,span')].some(d => !d.children.length && /infected ground/i.test(d.textContent ?? '')), { timeout: 30000 }).catch(() => {})
const otherTag = await hudTag()
console.log(JSON.stringify({ tag: tag.slice(0, 60), otherTag: otherTag.slice(0, 60), other: other?.id }))
// ★ M445 s5 (Alex 12-07): STRAYS POOL IN UNCLEARED DISTRICTS. Stand on an uncleared district's ground, well off its champion (no wake:
//   WAKE_R 26), and give the top-up game time: strays must be born on that district's ground (ownerAt = d:<city>:<key>). Before s5 the
//   fight read the old ringed zone (always clean) and city ground stayed empty. The cleared district (n, C) stays quiet (the quiet leg).
//   The spot = the uncleared district's first seed (districts.ts), read from the game module (no mirror).
const { CITIES } = await import('../src/app/shimmer/open/ather/districts')
const ring = CITIES.flatMap(c => c.districts.map(d => ({ id: `d:${c.id}:${d.key}`, seed: d.seeds[0], champ: d.champ })))
const unclearedD = ring.find(d => d.id === (n.id === 'd:brightstead:B' ? 'd:brightstead:D' : 'd:brightstead:B'))   // a fresh profile: every district but n is uncleared
const strays: { district: string | null; bornThere: number; total: number; inCity: number; far: number } = { district: unclearedD?.id ?? null, bornThere: 0, total: 0, inCity: 0, far: 0 }
if (unclearedD) {
  const [sx, sz] = unclearedD.seed
  strays.far = Math.round(Math.hypot(sx - unclearedD.champ.x, sz - unclearedD.champ.z))
  await p.evaluate((x: number, z: number) => (window as any).__ather.tp(x, z, 0), sx, sz)
  await god()
  const n0 = await p.evaluate(() => (window as any).__ather.combat().nextId)
  const born = () => p.evaluate((id: string, n0: number) => { const A = (window as any).__ather, c = A.combat(); A.combat().keeper.hp = c.keeper.maxHp
    return { there: c.hollows.filter((h: any) => h.id >= n0 && A.ownerAt(h.x, h.z) === id).length, total: c.hollows.length, inCity: c.hollows.filter((h: any) => /^d:/.test(A.ownerAt(h.x, h.z) ?? '')).length, champ: !!c.champ } }, unclearedD.id, n0)
  const r = await waitFor(clk, async () => (await born()).there >= 2, { gameS: 25, capRealS: 420, pollMs: 1000 })
  const b2 = await born(); strays.bornThere = b2.there; strays.total = b2.total; strays.inCity = b2.inCity
  console.log('district strays', JSON.stringify({ ...strays, champ: b2.champ, ok: r.ok, gameS: +r.gameS.toFixed(1) }))
  await shot(`${out}/node-7-district-strays.png`)
  // diagnostics (hub 12-07): a waymark planted on this uncleared district's ground is refused as infected ground (the verdict, logged)
  console.log('district waymark', JSON.stringify(await p.evaluate(() => { const A = (window as any).__ather; return { ground: A.wmGround?.(), plant: A.wmPlant?.() ?? null, bag: A.wmBag?.() } })))
}
const res = { quiet, blots, before, hudBars, tell, ...champLegs, cleared: (ledger.clean ?? []) as string[], gone, of: nodes.length, strays }
console.log(JSON.stringify(res))
const pass = ledgerRaw !== null && blots === 0 && !before && hudBars && !!tell && Object.values(champLegs).every(Boolean) && res.cleared.includes(n.id) && gone && quiet <= 1 && /cleared ground/i.test(tag) && /infected ground/i.test(otherTag) && other.id !== n.id
  && !!unclearedD && strays.bornThere >= 1
console.log(pass ? 'PASS' : 'FAIL')
await b.close()
process.exit(pass ? 0 : 1)
