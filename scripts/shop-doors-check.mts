// Check: the canon storefronts' doors on the continent. Walk to each step stone, E, and see that shop's panel:
// the Bookstore (go in), a closed shop (the Kindled Mug), the Enchant Temple's counters, the Travelers Station (the Starforge ticket boards you).
// npx tsx scripts/shop-doors-check.mts   (URL= to point elsewhere). Writes /tmp/shop-<n>.png
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeRegion, type RegionMeta } from '../src/app/shimmer/open/region'
import { cachedPlan } from '../src/app/shimmer/open/foot-solids'
import { shopDoorPoint } from '../src/app/shimmer/open/towns/shop-door'
import { IDONY_HUSH, IDONY_AFTER } from '../src/app/shimmer/open/business/errand-lines'
import { BRACELET_ERRAND_RETIRED } from '../src/app/shimmer/open/business/errand'   // M407 s1 (dfbc0a721): the keeper arrives kitted, Idony speaks her after-line
import { DOOR_ASK } from '../src/app/shimmer/open/continent/door-talk'   // lark's labels: a reword never stales the check
const meta = JSON.parse(readFileSync('public/open/continent.json', 'utf8')) as RegionMeta
const raw = gunzipSync(readFileSync('public/open/continent.bin.gz'))
const R = makeRegion(meta, new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2))
const front = (town: string, id: string) => cachedPlan(R, meta.places.findIndex(p => p.id === town)).buildings.find(b => b.front === id)!
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const URL = process.env.URL ?? 'https://ather.games'
const br = await puppeteer.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await br.newPage()
const errs: string[] = []; p.on('pageerror', e => errs.push(String(e)))
await p.evaluateOnNewDocument(() => { localStorage.setItem('ather:shimmer:birthRune', 'star') })
await p.setViewport({ width: 960, height: 600 })
let fails = 0, shot = 0
const ok = (c: boolean, m: string) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) fails++ }
const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await wait(500) } return false }
// M457 (635381d3e, 12-06): a fresh keeper with no flag starts on the spine (the Station course); the doors are the off-spine town
await p.goto(`${URL}/shimmer/open/continent?spine=0&hour=19`, { waitUntil: 'load', timeout: 240000 })
await p.waitForFunction(() => !!(window as any).__drive?.state && !!(window as any).__market, { timeout: 240000 }); await wait(2000)
await p.keyboard.press('KeyW'); await wait(500)
// M446 rotation (12-07): the door the GAME draws, not the offline plan's. M461 (9caf125ff) + M448 s4 (d938a511f) re-seated Rune Hold's
// fronts to Alex's sculpt (bookstore 11 m off the offline cachedPlan point), so the offline point stood the keeper beside the house.
// The offline plan only says which town to fly to; the step + facing come from __market.doors() once the town is dressed.
const gameDoor = async (id: string, fb: { at: { x: number; z: number }; yaw: number }) => {
  let d: { at: { x: number; z: number }; yaw: number } | null = null
  await poll(async () => { d = await p.evaluate((k: string) => (window as any).__market.doors().find((o: any) => o.key === k) ?? null, `front:${id}`); return !!d }, 20000)
  console.log(`  ${id}: game door ${d ? `(${d!.at.x.toFixed(1)}, ${d!.at.z.toFixed(1)})` : 'NOT LISTED'} vs offline (${fb.at.x.toFixed(1)}, ${fb.at.z.toFixed(1)})`)
  if (!d) console.log(`  ${id}: doors listed now: ${JSON.stringify(await p.evaluate(() => ((window as any).__market.doors() as any[]).map(o => o.key)))} keeper at ${JSON.stringify(await p.evaluate(() => (window as any).__drive.foot?.()))}`)
  const g = d ?? fb, fx = Math.cos(g.yaw), fz = Math.sin(g.yaw)
  return { at: g.at, fx, fz, yaw: Math.atan2(fx, fz) }
}
const visit = async (town: string, id: string) => {
  const b = front(town, id), at0 = shopDoorPoint(b)
  await p.evaluate((x, z) => (window as any).__drive.footTp(x + 6, z + 6, 0), at0.x, at0.z); await wait(6000)   // on foot: __drive.tp moves the parked courser, not the keeper, so the next town never dressed
  const { at, fx, fz, yaw } = await gameDoor(id, { at: at0, yaw: b.yaw })
  await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.1), at.x + fx * 5, at.z + fz * 5, yaw); await wait(5000)
  await p.screenshot({ path: `/tmp/shop-${++shot}.png` })
  await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.08), at.x + fx * 1, at.z + fz * 1, yaw)
  ok(await poll(async () => await p.evaluate(() => (window as any).__market.reach()) === `front:${id}`), `${id}: in reach at its step`)
  await p.keyboard.press('KeyE')
  ok(await poll(async () => !!(await p.$(`[data-panel="shop-panel"] [data-shop="${id}"]`)), 15000), `${id}: E opens its panel`)
  await p.screenshot({ path: `/tmp/shop-${++shot}.png` })
}
/** a door that TALKS first (continent/door-talk.ts): E shows the bubble, not a panel */
const visitTalk = async (town: string, id: string) => {
  const b = front(town, id), at0 = shopDoorPoint(b)
  await p.evaluate((x, z) => (window as any).__drive.footTp(x + 6, z + 6, 0), at0.x, at0.z); await wait(6000)   // on foot: __drive.tp moves the parked courser, not the keeper, so the next town never dressed
  const { at, fx, fz, yaw } = await gameDoor(id, { at: at0, yaw: b.yaw })
  await p.evaluate((x, z, y) => (window as any).__drive.footTp(x, z, y, -0.08), at.x + fx * 1, at.z + fz * 1, yaw)
  ok(await poll(async () => await p.evaluate(() => (window as any).__market.reach()) === `front:${id}`), `${id}: in reach at its step`)
  await p.keyboard.press('KeyE')
  ok(await poll(async () => !!(await p.$('[data-talk-bubble]')) && !(await p.$('[data-panel="shop-panel"]')), 15000), `${id}: E starts a talk, no panel`)
  await p.screenshot({ path: `/tmp/shop-${++shot}.png` })
}
await visit('rune-hold', 'bookstore')
await p.evaluate(() => document.querySelector<HTMLElement>('[data-panel="shop-panel"] button[aria-label]')?.click()); await wait(800)
await visit('rune-hold', 'kindled-mug')
ok(!!(await p.$('[data-shop="kindled-mug"][data-closed]')), 'the Kindled Mug says closed for now')
await p.evaluate(() => document.querySelector<HTMLElement>('[data-panel="shop-panel"] button[aria-label]')?.click()); await wait(800)
// the Enchant Temple TALKS first since M13 part 3 (49eac508): Idony's line in a bubble over the door, the counters are answers.
// Live since 204e8fab (11-16): Idony + the runesmith serve. Since 34afcbb0 (M93 s3, 11-23) her twin Idris serves too
// (he cuts letters into a gun's sigil), so "Is Idris in?" (signed, 491f462) is the third counter answer, then goodbye.
await visitTalk('citadel', 'enchant-temple')
const temple = await p.evaluate(() => ({ line: document.querySelector('[data-talk-bubble]')?.textContent ?? '', answers: [...document.querySelectorAll('[data-talk-option]')].map(e => (e.textContent ?? '').replace('›', '').trim()) }))
ok(temple.line.includes(BRACELET_ERRAND_RETIRED ? IDONY_AFTER : IDONY_HUSH) && temple.answers.includes(DOOR_ASK.inscribe) && temple.answers.includes(DOOR_ASK.letters) && temple.answers.includes(DOOR_ASK.idris) && temple.answers.includes(DOOR_ASK.byeTemple) && temple.answers.length === 4,
  `the Enchant Temple (Citadel): Idony talks, her vessels + the runesmith + Idris are answers, then goodbye (${JSON.stringify(temple)})`)
await p.evaluate((l: string) => ([...document.querySelectorAll<HTMLElement>('[data-talk-option]')].find(e => (e.textContent ?? '').includes(l)))?.click(), DOOR_ASK.byeTemple); await wait(800)
ok(!(await p.$('[data-talk-choices]')), 'goodbye ends the talk (the next door is reachable again)')
await visit('rune-hold', 'station')
// M498 (Alex 12-07): the Station is the Starforge ONLY now; Expedition + Season Crucible moved onto the player's ship (m498 check)
ok(!!(await p.$('[data-hero="starforge"]')) && (await p.$$('[data-shop="station"] [data-card]')).length === 0, 'the Station: the Starforge only (M498)')
const before = await p.evaluate(() => JSON.parse(localStorage.getItem('ather:trade:trial-ledger') ?? '{"marks":1500}').marks ?? 1500)
// Nolmir is shelved (back-room): unsigned, the line must say so and take nothing; as the owner (OWNER=1 with a cookie) it boards
const closed = await poll(async () => !!(await p.$('[data-starforge-closed]')), 10000)
await p.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>('[data-hero="starforge"] button')].find(b => /Ticket/.test(b.textContent ?? ''))?.click()); await wait(2500)
const after = await p.evaluate(() => JSON.parse(localStorage.getItem('ather:trade:trial-ledger') ?? '{"marks":1500}').marks ?? 1500)
ok(closed && before === after && p.url().includes('/shimmer/open/continent'), `public: the Starforge line says not running, no charge, no trip (${before} -> ${after})`)
ok(errs.length === 0, `no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`)
await br.close()
console.log(fails ? `shop-doors-check: ${fails} FAIL` : 'shop-doors-check: PASS')
process.exit(fails ? 1 : 0)
