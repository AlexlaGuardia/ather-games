// BETA M235 s1: FEWER, BIGGER ZONES, UNCOVERED WHOLE, A SLOW RETURN. On prod, non-owner, fresh/seeded test keepers only.
// npx tsx scripts/m235-zones-check.mts [--url ...] [--out ...]   (1280x800 desktop, M305)
// REPLACES m121-spread-check.mts, whose asserts' MEANING changed with M235 (Alex 11-27 reverses M121).
// ★ M446 s7 (12-07): every zone id now comes from the GAME (__spreadMap here / zoneOf / members, __ather.wmNodes), never an offline
// fuse; the ledger key is the v2 one (ather.nodes.v2.ather2) and the zone state is ather.zones.v1.ather2. MEANING MOVED by M445 s2
// (579a7882, Alex 12-05 ZONES RULING): "every zone starts infected" -> THE WILDS START CLEAR; "a cleared zone's slow seeded return"
// -> THE CREEP (districts.ts rollCreep: a city with an uncleared district greys wilds near its ring, ZONE_RULE chance/grace/cap);
// the old-save convert no longer leaves a half-cleared zone infected (the ledger is derived from the zone state). Asserted below as
// the new rule, not dropped.
//   A A fresh keeper: nothing uncovered before the gate; through it the WHOLE zone stood in is uncovered and reads Clear (not
//     infected: the wilds start clear), the fold map paints a far corner of that zone (never walked) out of the mist while a
//     never-entered zone stays under it; another zone stepped into reads Clear; a wilds zone the creep holds (the game's own greyAt)
//     stepped into reads Hollow ground, its champion's ground cleared -> Clear; the legend is the three signed words with three
//     swatches, nothing overflows; zones ~ a quarter of the old sections
//   B the creep: a fresh save, days skipped one by one from the plot: some wilds zones turn (only wilds, never a district / camp), at
//     most one a day, none in the grace days; the same seed gives the same zones on the same days, another seed differs
//   C an old-format save (sections, no zones flag) converts: the map is keyed by zones; no section id is left in the ledger; a zone
//     with 4 of 4 sections clear AND one with 3 of 4 both read Clear (M445 s2: the wilds start clear)
//   D a waymark bound on a cleared wilds zone: the creep takes it (greyAt) -> DARK + travel refused; cleared again -> lit
//   0 page errors
import puppeteer, { type Page } from 'puppeteer-core'
import { pickWilds } from './lib/glade-gate.mts'   // M172: E at the Glade's gate opens the fold map; the Wilds is a stop on it
import { mkdirSync, readFileSync } from 'node:fs'
import { SETTLEMENT } from '../src/app/shimmer/open/ather/first-settlement'
import { ZONE_RULE, LEGEND, AREA_STATES } from '../src/app/shimmer/open/ather/spread-map'
import { dismissStartCard } from './lib/start-card.mts'
import { GAME_DAY_MS as D } from '../src/app/shimmer/open/ather/nodes'
import { STARTING_SQUARES } from '../src/app/shimmer/open/ather/plot'
import { LAYOUT } from '../src/app/shimmer/open/ather/garden-snapshot'
import { GREG_WAYMARK } from '../src/app/shimmer/open/ather/waymarks'
import { passBirthKit } from './lib/birth-kit.mts'   // M407: the kit after the look
import { WILDS_DIR } from './lib/wilds-data.mts'   // M446: the live (v2) Wilds data root
import { installGameClock, waitFor } from './lib/game-time.mts'   // M446 s25: leg D's set-down waits on GAME time

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games').replace(/\/$/, ''), out = flag('--out', '/tmp/m235')
mkdirSync(out, { recursive: true })
// the no-touch "Click to play" card needs pointer lock, which headless refuses: it is pointer-events none and sits under the panels,
// so failing to close it is not a failure of the check
const card = async (p: any) => { try { await dismissStartCard(p, 5000) } catch { /* see above */ } }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }
// raw SECTION positions only (the tile index the game parses itself: same ids, same spots; guarded against the game's count in A).
// Every ZONE id / membership below is read from the game.
const tiles = (JSON.parse(readFileSync(WILDS_DIR + 'tiles.json', 'utf8')) as { tiles: { name: string; tx: number; ty: number; nodes: any[] }[] }).tiles
const secPos = new Map(tiles.flatMap(t => t.nodes.map(n => [n.id as string, { id: n.id as string, x: n.x + t.tx * 1000, z: n.z + t.ty * 1000 }] as const)))
const fwSecs = tiles.find(t => t.name === 'first-wilds')!.nodes.map(n => secPos.get(n.id)!)
const dS = (n: { x: number; z: number }) => Math.hypot(n.x - SETTLEMENT.x, n.z - SETTLEMENT.z)
const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const errs: string[] = []
const poll = async (f: () => Promise<boolean>, ms = 60000) => { for (let t = 0; t < ms; t += 500) { if (await f().catch(() => false)) return true; await sleep(500) } return false }
type Store = Record<string, string>
async function page(seed?: Store) {
  const p: Page = await (await br.createBrowserContext()).newPage()
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  if (seed) await p.evaluateOnNewDocument((s: Record<string, string>) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v) }, seed)
  const A = (fn: string, ...args: unknown[]) => p.evaluate((f: string, a: unknown[]) => (window as any).__ather?.[f]?.(...a), fn, args) as Promise<any>
  const SM = (fn: string, ...a: unknown[]) => p.evaluate((f: string, args: unknown[]) => { const s = (window as any).__spreadMap?.(); return s ? (typeof s[f] === 'function' ? s[f](...args) : s[f]) : null }, fn, a) as Promise<any>
  const store = (suffix: string) => p.evaluate((s: string) => { const k = Object.keys(localStorage).find(x => x.endsWith(s)); return k ? JSON.parse(localStorage.getItem(k) ?? 'null') : null }, suffix) as Promise<any>
  const load = async () => { await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 }); await p.waitForFunction(() => !!(window as any).__ather?.wm, { timeout: 240000 }); await sleep(3000); await card(p) }
  const toWilds = async () => { if ((await A('zone')) !== 'wilds') { await poll(async () => { if ((await A('zone')) === 'wilds') return true; await A('travel', { kind: 'waymark', w: GREG_WAYMARK }); await sleep(4000); return (await A('zone')) === 'wilds' }, 120000) } ; return poll(async () => !!(await SM('seen'))?.length, 60000) }
  return { p, A, SM, store, load, toWilds }
}
// M446: the v2 Wilds keep their own node-state copies (wilds-base.ts wildsStateKey); the spread map itself is one per garden
const MAP = 'ather.spreadmap.v1', LEDGER = 'ather.nodes.v2.ather2', ZONES = 'ather.zones.v1.ather2'
const keyOf = (s: Store, suffix: string) => { const k = Object.keys(s).find(k => k.endsWith(suffix)); if (!k) throw new Error(`no ${suffix} in the snapshot`); return k }
const edit = (s: Store, suffix: string, f: (v: any) => any): Store => ({ ...s, [keyOf(s, suffix)]: JSON.stringify(f(JSON.parse(s[keyOf(s, suffix)]))) })
const seeded = (): Store => ({
  'ather:shimmer:birthRune': 'star', 'ather.garden.v1': JSON.stringify({ owned: [...STARTING_SQUARES], grey: 50, pages: 10, layout: LAYOUT }),
  'open.tutorial.v1': JSON.stringify({ v: 1, live: true, greg: { welcome: true, moglins: true, spirits: true, wilds: true }, heard: ['otto', 'tess', 'bonn', 'fennel'], gifts: ['grimoire', 'spike', 'pruner', 'seeds', 'bait', 'rinquest'], b2: 'accepted', baitDay: null, m70: 'thanked', m70node: null, m70side: 'none' }),
})
type GNode = { id: string; tile: string; x: number; z: number; infected: boolean; d: number }
try {
  // ── A · fresh ──
  let snap: Store
  let G: GNode | null = null                                                     // a wilds zone the creep can take (for A + D)
  const four: { z: string; secs: string[] }[] = []                               // first-wilds zones of 4 sections, not infected (for C)
  {
    const { p, A, SM, store } = await page()
    const tap = async (src: string) => { const b = await p.evaluate((s: string) => { const rx = new RegExp(s, 'i'); let best: DOMRect | null = null, area = Infinity; for (const e of document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span')) { const t = (e.innerText ?? '').trim(); if (!t || !rx.test(t) || t.length > 40) continue; const r = e.getBoundingClientRect(); if (r.width && r.height && r.width * r.height < area) { area = r.width * r.height; best = r } } return best ? { x: best.x + best.width / 2, y: best.y + best.height / 2 } : null }, src); if (b) await p.mouse.click(b.x, b.y); return !!b }
    await p.goto(`${url}/shimmer/open/ather?hour=13&spine=0`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 })
    await card(p)
    await poll(() => p.evaluate(() => !!document.querySelector('[data-panel="birth"]')), 90000)
    await tap('^BE BORN')
    await poll(() => p.evaluate(() => !!document.querySelector('[data-creator-done]')), 45000)
    await (await p.$('[data-creator-done]'))?.click().then(() => passBirthKit(p))
    ok(await poll(async () => (await A('zone')) === 'glade', 60000), `A. fresh: born in the Glade (${await A('zone')})`)
    ok(((await store(MAP))?.seen && Object.keys((await store(MAP)).seen).length) ? false : true, 'A. fresh: nothing uncovered (all Unseen)')
    const gate = { x: -212, z: 212 }, sx = gate.x + 2.4, sz = gate.z - 0.4
    await A('gladeAt', sx, sz, Math.atan2(-(gate.x - sx), -(gate.z - sz)))
    // M251 s2 (11-28): a fresh keeper is in the tutorial, so the Glade gate reads 'E · the gate' and leaves straight to the Wilds (no fold map); out of the tutorial it is still 'the gate (fold map)' + the Wilds stop
    await poll(() => p.evaluate(() => /E · the gate/.test(document.body.innerText)), 15000)
    await p.keyboard.press('KeyE')
    if (!(await poll(async () => (await A('zone')) === 'wilds', 12000))) await pickWilds(p)
    ok(await poll(async () => (await A('zone')) === 'wilds', 120000), 'A. through the gate')
    await poll(async () => !!(await SM('seen'))?.length, 60000)
    const zs = await SM('zones'), secs = await SM('sections')
    console.log(`  zones ${zs} / sections ${secs}`)
    ok(secs === secPos.size, `A. guard: the game parses the same ${secPos.size} sections as the tile index (${secs})`)
    ok(secs > 0 && zs / secs < 0.34 && zs / secs > 0.2, `A. champions: ${zs} zones where there were ${secs} sections (${(zs / secs).toFixed(2)})`)
    const here: string = await SM('here')
    ok(!!here && (await SM('state', here)) === 'clear' && (await SM('infected', here)) === false, `A. M445 s2 the wilds start clear: the first zone ${here} reads Clear, not infected (${await SM('state', here)}; was M235 'every zone starts infected')`)
    ok(((await SM('seen')) as string[]).join() === here, `A. only the zone stood in is uncovered (${await SM('seen')})`)
    // the game's zones over first-wilds: membership read from the game
    const zoneOf = new Map<string, string>(); for (const s of fwSecs) zoneOf.set(s.id, await SM('zoneOf', s.id))
    for (const z of new Set(zoneOf.values())) { const m: string[] = await SM('members', z); if (m.length === 4 && m.every(id => id.startsWith('first-wilds:')) && !(await SM('infected', z))) four.push({ z, secs: m }) }
    // the fold map: a corner of this zone the keeper never walked is out of the mist; a never-entered zone stays under it
    const mem = ((await SM('members', here)) as string[]).map(id => secPos.get(id)).filter(Boolean) as { id: string; x: number; z: number }[]
    const far = [...mem].sort((a, b) => dS(b) - dS(a))[0]
    const unseen = fwSecs.find(n => zoneOf.get(n.id) !== here && dS(n) > 250)!
    const lum = async (n: { x: number; z: number }) => p.evaluate((x, z) => { const cv = document.querySelector<HTMLCanvasElement>('[data-panel] canvas'); if (!cv || cv.width !== 1500) return null; const d = cv.getContext('2d')!.getImageData(Math.round((x / 1000 + 1.5) * 500) - 4, Math.round((z / 1000 + 1.5) * 500) - 4, 8, 8).data; let s = 0; for (let k = 0; k < d.length; k += 4) s += d[k] + d[k + 1] + d[k + 2]; return s / (d.length / 4) / 3 }, n.x, n.z) as Promise<number | null>
    await A('open', 'gate'); await sleep(2500)
    const lFar = far ? await lum(far) : null, lUn = unseen ? await lum(unseen) : null
    console.log(`  far corner ${far?.id} of ${here} (${far ? Math.round(dS(far)) : '?'} m off) lum ${lFar?.toFixed(0)}; unseen ${unseen?.id} (${zoneOf.get(unseen?.id)}) lum ${lUn?.toFixed(0)}`)
    ok(lFar !== null && lUn !== null && lFar > lUn + 25, `A. the whole zone is uncovered on the map: its far corner ${lFar?.toFixed(0)} vs a never-entered zone ${lUn?.toFixed(0)}`)
    await p.evaluate(() => document.querySelector('[data-panel] canvas')?.scrollIntoView({ block: 'start' })); await p.screenshot({ path: `${out}/a-zone-uncovered.png` }); await p.keyboard.press('Escape'); await sleep(800)
    // another zone stepped in: uncovered whole, and (the wilds start clear) Clear
    let next: { id: string; x: number; z: number } | undefined
    for (const n of fwSecs.filter(n => zoneOf.get(n.id) !== here && dS(n) < 400).sort((a, b) => dS(a) - dS(b))) if (!(await SM('infected', zoneOf.get(n.id)))) { next = n; break }
    const zNext = zoneOf.get(next!.id)!
    ok((await SM('state', zNext)) === 'unseen', `A. ${zNext} Unseen before`)
    await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), next!.x, next!.z + 12)
    ok(await poll(async () => (await SM('state', zNext)) === 'clear', 30000), `A. ${zNext} stepped into: uncovered, Clear (${await SM('state', zNext)})`)
    // a wilds zone the creep holds (the game's own greyAt, the creep's write): stepped into -> Hollow ground; cleared -> Clear
    const seen0 = new Set<string>(await SM('seen'))
    for (const n of ((await A('wmNodes', '*', 300)) as GNode[]).filter(n => /^z/.test(n.id) && !seen0.has(n.id) && !n.infected)) if (await A('wmGrey', n.id)) { G = n; break }
    ok(!!G, `A. a wilds zone the creep can take (greyAt accepts it): ${G?.id} at (${G?.x.toFixed(0)}, ${G?.z.toFixed(0)}) on ${G?.tile}`)
    if (G) {
      await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), G.x, G.z)
      ok(await poll(async () => (await SM('state', G!.id)) === 'hollow' && (await SM('infected', G!.id)) === true, 60000), `A. ${G.id} (grey) stepped into: Hollow ground + infected (${await SM('state', G.id)}, here ${await SM('here')})`)
      ok(((await SM('seen')) as string[]).every(id => id.startsWith('z')), 'A. the map is keyed by zones')
      await A('wmClear', G.id); await sleep(1500)   // its champion's ground cleared (the check hook clears it as a kill does)
      ok((await SM('state', G.id)) === 'clear', `A. ${G.id} cleared: Clear`)
    }
    await A('open', 'gate'); await sleep(2500)
    const map = await p.evaluate(() => {
      const L = document.querySelector<HTMLElement>('[data-spread-legend]'); if (!L) return null
      const sw = [...L.querySelectorAll<HTMLElement>('[data-legend-state]')]
      const panel = L.closest<HTMLElement>('[data-panel]') ?? document.body
      const out = [...panel.querySelectorAll<HTMLElement>('div, span, button')].filter(e => { const r = e.getBoundingClientRect(); return (e.textContent ?? '').trim() && r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5) }).length
      return { states: sw.map(s => s.dataset.legendState), words: sw.map(s => s.innerText.replace(/·/g, '').trim()), looks: new Set(sw.map(s => { const c = getComputedStyle(s.querySelector('span')!); return `${c.backgroundImage}|${c.borderTopStyle}|${c.borderTopColor}` })).size, out, wide: document.documentElement.scrollWidth - innerWidth, legendWide: L.scrollWidth - L.clientWidth, body: document.body.innerText }
    })
    ok(!!map && map.words.join(' · ') === 'Unseen · Hollow ground · Clear' && map.words.join(' · ') === LEGEND().join(' · ') && map.states.join() === AREA_STATES.join(), `A. the legend: ${map?.words.join(' · ')}`)
    ok(map?.looks === 3, `A. three different swatches (${map?.looks})`)
    ok(!!map && !/charted/i.test(map.body), 'A. the retired word is nowhere on the page')
    ok(!!map && map.out === 0 && map.wide <= 0 && map.legendWide <= 0, `A. no text overflows (${JSON.stringify({ ...map, body: undefined })})`)
    await p.evaluate(() => document.querySelector('[data-spread-legend]')?.scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${out}/a-legend.png` })
    await p.keyboard.press('Escape')
    const m = await store(MAP)
    ok(!!m?.rule && m.zones === 1, `A. saved: zones + the return rule (${JSON.stringify(m?.rule)})`)
    const zst = await store(ZONES)
    ok(!!zst?.rule && Object.keys(zst.grey ?? {}).length === 0, `A. saved: the zone state (${ZONES}), nothing grey after the clear (${JSON.stringify(zst?.grey)})`)
    snap = await p.evaluate(() => Object.fromEntries(Object.entries(localStorage))) as Store
    await p.close()
  }
  // ── B · the creep (M445 s2 replaced M235's slow return) ──
  const DAYS = 40
  // M446 s25: the creep rolls on ABSOLUTE game days (rollCreep: sectionRoll(seed, d, id), d up to dayOf(clock)), a day is 64 real
  // minutes, and each play reads Date.now(): on a slow EliteDesk play a and play b straddled a day boundary and covered different days
  // (edesk 1208-213356 'same seed' RED, 1208-212210 green). Every play's clock is pinned to ONE instant (the page's own skew key,
  // ather.nodes.skew), at least 15 min before a boundary, so 'same seed, same days' compares the same days. --mut-shift pins the
  // second same-seed play one day later (mutation: 'same seed' must go RED; the skew it seeded is read back, exit 3 if it missed).
  const zk = keyOf(snap, ZONES), SKEWK = zk.slice(0, zk.length - ZONES.length) + 'ather.nodes.skew'
  const now0 = Date.now(), T_REF = D - (now0 % D) < 15 * 60e3 ? now0 - 15 * 60e3 : now0
  const shift = process.argv.includes('--mut-shift')
  const play = async (seed: number, late = 0) => {
    const s1 = edit(snap, ZONES, z => ({ ...z, grey: {}, rule: { ...z.rule, seed } }))
    const s0: Store = { ...s1, [SKEWK]: String(T_REF + late * D - Date.now()) }
    const { p, A, store, load } = await page(s0)
    await load()
    const sk = Number(await p.evaluate((k: string) => localStorage.getItem(k), SKEWK)), cday = Math.floor((Date.now() + sk) / D)
    console.log(`   play seed ${seed}${late ? ` late ${late} (MUTATION --mut-shift)` : ''}: clock on game day ${cday} (pinned day ${Math.floor((T_REF + late * D) / D)})`)
    if (late && cday !== Math.floor((T_REF + late * D) / D)) { console.log(`MUTATION NOT APPLIED: --mut-shift wanted day ${Math.floor((T_REF + late * D) / D)}, read ${cday}`); await br.close().catch(() => {}); process.exit(3) }
    await A('travel', { kind: 'home' }); await poll(async () => (await A('zone')) === 'plot', 60000); await sleep(1500)
    const perDay: number[] = []; let firstTurn = Infinity
    const greyN = async () => Object.keys((await store(ZONES))?.grey ?? {}).length
    for (let d = 1; d <= DAYS; d++) { const b = await greyN(); await A('skipDays', 1); await sleep(250); const a = await greyN(); perDay.push(a - b); if (a > b) firstTurn = Math.min(firstTurn, d) }
    const z = await store(ZONES)
    await p.close()
    return { z, perDay, firstTurn }
  }
  {
    const a = await play(12345), b = await play(12345, shift ? 1 : 0), c = await play(777)
    const g = (z: any) => JSON.stringify(Object.entries(z.grey as Record<string, { at: number }>).map(([k, v]) => [k, v.at]).sort())
    const ids = Object.keys(a.z.grey)
    console.log(`  seed 12345 per day ${a.perDay.join('')}; seed 777 ${c.perDay.join('')}; greyed ${ids.slice(0, 8).join(' ')}`)
    ok(ids.length > 0 && ids.length < 254, `B. over ${DAYS} days the creep greyed some wilds zones (${ids.length})`)
    ok(ids.every(id => /^z-?\d+,-?\d+$/.test(id)), 'B. only wilds zones: never a district or a camp (isolated)')
    ok(a.firstTurn > ZONE_RULE.graceDays, `B. none in the ${ZONE_RULE.graceDays} grace days (first on day ${a.firstTurn})`)
    ok(a.perDay.every(k => k <= ZONE_RULE.capPerCatchUp), `B. at most ${ZONE_RULE.capPerCatchUp} a day`)
    ok(g(a.z) === g(b.z), 'B. same seed: the same zones on the same days')
    ok(g(c.z) !== g(a.z), 'B. another seed: a different result')
  }
  // ── C · an old-format save (sections) converts ──
  {
    const now = Date.now()
    console.log(`  first-wilds zones of 4 sections (game): ${four.map(f => f.z).join(' ')}`)
    ok(four.length > 0, 'C. setup: the game has a first-wilds zone of 4 sections')
    const [fa, fb] = [four[0], four[1] ?? four[0]]
    const zA = fa.z, gA = fa.secs, zB = fb.z, gB = fb.secs
    const seen = Object.fromEntries([gA[0], gB[1]].map(id => [id, now - 3600e3]))
    const clean = [...gA, ...gB.slice(0, 3)].sort()
    const { p, SM, store, load, toWilds } = await page({ ...seeded(), [MAP]: JSON.stringify({ v: 1, seen, first: true, grey: {}, rule: { seed: 9, day: Math.floor(now / D), since: now - 3600e3 } }), [LEDGER]: JSON.stringify({ v: 2, epoch: now - 400 * D, at: now - 100 * D, clean }) })
    await load(); await toWilds(); await sleep(5000)
    const m = await store(MAP), l = await store(LEDGER)
    ok(m?.zones === 1 && !Object.keys(m.seen).some((id: string) => id.startsWith('first-wilds:')), `C. converted: the map is keyed by zones (${Object.keys(m?.seen ?? {}).slice(0, 4)})`)
    ok(!!l && !(l.clean as string[]).some(id => id.includes(':') && !/^[dc]:/.test(id)), 'C. no section id left in the ledger')
    ok(!!l && (l.clean as string[]).includes(zA) && (l.clean as string[]).includes(zB), `C. M445 s2: ${zA} (4 of 4 sections clear) and ${zB} (3 of 4) both clear (the wilds start clear; was '3 of 4 still infected')`)
    ok((await SM('state', zA)) === 'clear' && (await SM('state', zB)) === 'clear', `C. on the map: ${zA} ${await SM('state', zA)}, ${zB} ${await SM('state', zB)}`)
    ok(m.rule?.seed === 9, 'C. its seed carries')
    await load(); await toWilds(); await sleep(3000)
    ok(JSON.stringify((await store(LEDGER)).clean) === JSON.stringify(l.clean), 'C. a second load: unchanged')
    await p.close()
  }
  // ── D · the waymark ──
  if (G) {
    const { p, A, load, toWilds } = await page(seeded())
    await load(); await toWilds()
    // M446 s25: the set-down is a waymark travel (veil + load); a fixed 6 s wall sleep read wmClearHere while the keeper still stood at
    // the gate inside Brightstead's ring on a slow EliteDesk (edesk 1208-212210: d:brightstead:E; aimed z-1,3 at (-800,1000)). Wait in
    // GAME time until the keeper stands at G (the same point leg A tp'd onto and read 'here z-1,3'), and say where it stood.
    const clk = await installGameClock(p)
    if (process.argv.includes('--mut-stay')) console.log('   MUTATION --mut-stay: no set-down (the keeper stays where toWilds left it)')   // D set-down + planted must go RED
    else await A('wmGoto', G.x, G.z)
    const at = await waitFor(clk, async () => { const g = await A('wmGround'); return (await A('zone')) === 'wilds' && !!g && Math.hypot(g.x - G!.x, g.z - G!.z) < 12 }, { gameS: 20, minRealS: 6, capRealS: 600 })
    const g0 = await A('wmGround')
    ok(at.ok, `D. set down at ${G.id} (stood ${g0 ? `${g0.x.toFixed(0)},${g0.z.toFixed(0)}` : '?'}; ${at.gameS.toFixed(1)} game s, ${at.realS.toFixed(0)} real s)`)
    await waitFor(clk, () => false, { gameS: 1.5, minRealS: 1.5 })
    const node = await A('wmClearHere'); await sleep(1500)
    const r = await A('wmPlant'), w = (await A('wm'))[0]
    ok(r?.ok === true && w?.node === node && /^z/.test(String(node)), `D. planted on a cleared wilds zone (${node}; aimed ${G.id})`)
    const lit = async () => ((await A('wmLit')) as { id: string; lit: boolean }[]).find(k => k.id === w?.id)?.lit
    ok((await lit()) === true, 'D. lit')
    await A('travel', { kind: 'home' }); await poll(async () => (await A('zone')) === 'plot', 30000); await sleep(2000)
    ok((await A('wmGrey', node)) === true, `D. the creep takes ${node} (greyAt)`); await sleep(1000)
    ok((await lit()) === false, 'D. its waymark: DARK')
    await A('travel', { kind: 'waymark', w }); await sleep(3500)
    ok((await A('zone')) === 'plot', 'D. dark: travel refused')
    ok((await A('wmClear', node)) === true, 'D. cleared again'); await sleep(1000)
    ok((await lit()) === true, 'D. RELIT')
    await p.close()
  } else ok(false, 'D. not run: no greyable wilds zone found in A')
  ok(errs.length === 0, `Z. page errors: ${errs.length} ${errs.slice(0, 3).join(' | ')}`)
} catch (e) { ok(false, `threw: ${String(e).slice(0, 300)}`) } finally { await br.close() }
console.log(fails ? `FAIL (${fails})` : 'ALL PASS'); process.exit(fails ? 1 : 0)
