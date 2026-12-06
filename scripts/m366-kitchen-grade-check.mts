// ── BETA M366 GRADES IN THE KITCHEN: OWNER + ?spirits=3d (2026-12-02, assets-M366grades) ─────────────────────────────────
// Canon: CANON_GAPS 'GRADES WIN' (Alex 12-02, athernyx 5d417fe): grade = potency for potions AND cooking; the dish carries its
// grade. A fresh keeper (seeded save) whose bag holds an A Moonberry (planter-box fruit `fruit:moonberry:A`), an S Sunfruit,
// the grill's base, plus OLD-SAVE dishes (plain Grilled Rinn, Simple Spirit Meal) and a starter Mana Elixir · S:
//  A. the bag loads clean: the starter reads "Mana Elixir · S"; no retired potent condiment (Tidewater / Crackle Sauce / Ruby
//     Simmer) appears on the page, in the bag or in the Crusher / hearth panels.
//  B. the hearth lists the A grill row, titled "Grilled Rinn with Moonberry · A"; Grill -> collected; the bag slot reads
//     "Grilled Rinn with Moonberry · A" (the dish's grade in the panel + bag).
//  C. her panel (a bloomed fox): the A dish feeds for bond 11 (plain Moonberry dish 7 x 1.5), the S Sunfruit raw for 2 (1 x 1.75),
//     the plain Grilled Rinn for 4. Feeding the A dish lands +11 bond. 0 page errors.
//   npx tsx scripts/m366-kitchen-grade-check.mts [--url https://ather.games] [--out docs/looks/m366-2026-12-02]
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { benchOf, type Room } from '../src/app/shimmer/open/ather/rooms'
import { BLOOM_MS } from '../src/app/shimmer/open/ather/spirit-seeds'
import { aimAt } from './lib/aim.mts'
import { dismissStartCard } from './lib/start-card.mts'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const desk = true
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m366-2026-12-02')
mkdirSync(out, { recursive: true })
const KEY = process.env.OWNER_KEY || (existsSync('.env') ? /OWNER_KEY=(.+)/.exec(readFileSync('.env', 'utf8'))?.[1]?.trim() : undefined)
if (!KEY) { console.error('no OWNER_KEY (env or .env)'); process.exit(2) }
const P = { x: -130, z: 102.5 }, KEEP = { x: P.x - 1.5, z: P.z + 2.5 }
const PLANTER = { id: 'vx-m366', item: 'spirit_planter', x: P.x, z: P.z, q: 0, placedAt: 1 }
const ROOM: Room = { id: 'm366-cook', kind: 'cooking', x: -100, z: 100, q: 0, placedAt: 1, doneAt: 2, store: [] }
const RETIRED = /Tidewater|Crackle Sauce|Ruby Simmer/
const DISH = 'dish:grilled_rinn_moonberry:A', DISH_NAME = 'Grilled Rinn with Moonberry · A'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }
const br = await puppeteer.launch({ protocolTimeout: 600000, executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 800 })
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
  await p.goto(`${new URL(url).origin}/api/owner`, { waitUntil: 'load', timeout: 60000 })
  if (!await p.evaluate(() => fetch('/api/owner', { cache: 'no-store' }).then(r => r.json()).then(d => !!d.owner))) { ok(false, 'owner cookie took'); process.exit(1) }
  await p.evaluateOnNewDocument((at: number, room: unknown) => {
    if (sessionStorage.getItem('m366')) return; sessionStorage.setItem('m366', '1')
    localStorage.setItem('ather:shimmer:birthRune', 'star')
    const slots: unknown[] = Array(32).fill(null)
    const put: [number, string, number][] = [[1, 'waymark', 12], [8, 'shimmerscale', 2], [9, 'aqual_sauce', 2], [10, 'fruit:moonberry:A', 1], [11, 'fruit:sunfruit:S', 1],
      [12, 'grilled_rinn', 1], [13, 'simple_spirit_meal', 1], [14, 'potion:mana:S', 1], [20, 'shard_salt', 10]]
    for (const [k, id, n] of put) slots[k] = { id, n }
    localStorage.setItem('open.inv.v1', JSON.stringify({ v: 1, slots, gifts: ['bait1'] }))
    localStorage.setItem('open.works.v1', JSON.stringify({ v: 1, rooms: [room], chests: [], pieces: [] }))
    localStorage.setItem('ather.grimoire.v1', JSON.stringify({ v: 1, pages: [{ species: 'fox', stage: 'seen', at: 1 }], pots: { 'vx-m366': { seed: 'mana_seed_fox', at, bloomed: true } }, met: [] }))
    localStorage.setItem('ather.spiritParty.v1', JSON.stringify(['vx-m366']))
    localStorage.setItem('ather.spiritFollow.v1', JSON.stringify(['vx-m366']))
  }, Date.now() - BLOOM_MS - 60000, ROOM)
  const read = (k: string) => p.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), k)
  const bag = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.inv.v1'))?.slots ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
  const shot = async (n: string) => { try { await p.screenshot({ path: `${out}/${n}.png` }) } catch { /* slow frame */ } }
  const click = async (sel: string) => { const b = await p.evaluate(s => { const e = document.querySelector<HTMLElement>(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, sel); if (!b) return false; await p.mouse.click(b.x, b.y); return true }
  const poll = async (fn: () => Promise<boolean>, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(500) } return false }
  const setWorks = (w: unknown) => p.evaluate(v => localStorage.setItem('open.works.v1', JSON.stringify(v)), w)
  const load = async (q = '') => {
    await p.goto(`${url}/shimmer/open/ather?spine=0&hour=14&spirits=3d${q}`, { waitUntil: 'load', timeout: 240000 })
    await p.waitForFunction(() => !!(window as any).__ather?.state, { timeout: 240000 }); await sleep(2500)
    try { await dismissStartCard(p) } catch { /* best effort (desktop card refuses pointer lock headless) */ }
  }


  // ── A. the bag loads clean
  await load()
  await p.keyboard.press('KeyI'); await sleep(1200)
  const titles = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-panel="pack-bag"] [data-slot]')].map(e => e.title))
  ok(titles.includes('Mana Elixir · S'), `A the starter reads "Mana Elixir · S" (${titles.filter(t => /Elixir/.test(t)).join() || 'none'})`)
  ok(titles.includes('Moonberry · A') && titles.includes('Grilled Rinn with Aqual Sauce') && titles.includes('Simple Spirit Meal'), `A the graded fruit + old-save dishes load (${titles.filter(Boolean).join(' | ')})`)
  ok(!titles.some(t => RETIRED.test(t)) && !RETIRED.test(await p.evaluate(() => document.body.innerText)), 'A no retired potent condiment in the bag or on the page')
  await shot('a-bag')
  await p.keyboard.press('Escape'); await sleep(500)

  // ── B. the hearth grills the A Moonberry dish
  const b = benchOf(ROOM)
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), b.x, b.z - 1.4); await sleep(2000)
  await aimAt(p, b.x, b.z, 0.6); await p.keyboard.press('e'); await sleep(1200)
  const outOf = async () => { const r: Record<string, number> = {}; for (const s of ((await read('open.works.v1'))?.rooms?.[0]?.out ?? []) as ({ id: string; n: number } | null)[]) if (s) r[s.id] = (r[s.id] ?? 0) + s.n; return r }
  const row = await p.evaluate(() => document.querySelector<HTMLElement>('[data-panel="bench"] [data-job="grill-grilled_rinn_moonberry-A"]')?.title ?? null)
  ok(row === DISH_NAME, `B the hearth lists the A grill row titled "${DISH_NAME}" (${row})`)
  const benchText = await p.evaluate(() => document.querySelector('[data-panel="bench"]')?.textContent ?? '')
  ok(!RETIRED.test(benchText), 'B no retired condiment in the hearth panel')
  await click('[data-job-pick="grill-grilled_rinn_moonberry-A"]'); await sleep(300)
  for (const i of ['shimmerscale', 'aqual_sauce', 'fruit:moonberry:A', 'shard_salt']) { await click(`[data-src-item="${i}"] [data-move="all"]`); await sleep(400) }
  await click('[data-qty="max"]'); await sleep(200)
  await shot('b-hearth')
  await click('[data-act="focus"] button')
  ok(await poll(async () => ((await outOf())[DISH] ?? 0) === 1, 120000), `B the hearth grilled 1 ${DISH}`)
  await sleep(400)
  await shot('b-hearth-out')
  await click('[data-act="collect-all"] button'); await sleep(800)
  const cb = await bag()
  ok(cb[DISH] === 1 && !cb['fruit:moonberry:A'], `B collected: the A dish in the bag, the A Moonberry spent (${JSON.stringify({ d: cb[DISH], f: cb['fruit:moonberry:A'] })})`)
  await p.keyboard.press('Escape'); await sleep(500)
  await p.keyboard.press('KeyI'); await sleep(1200)
  const t2 = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-panel="pack-bag"] [data-slot]')].map(e => e.title))
  ok(t2.includes(DISH_NAME), `B the bag slot reads "${DISH_NAME}"`)
  await shot('b-bag')
  await p.keyboard.press('Escape'); await sleep(500)

  // ── C. feed her
  await setWorks({ v: 1, rooms: [], chests: [], pieces: [PLANTER] }); await load()
  await p.evaluate((x, z) => (window as any).__ather.tp(x, z, 0), KEEP.x, KEEP.z)
  for (let i = 0; i < 60; i++) { await sleep(500); if (await p.evaluate(() => !!(window as any).__spiritModel?.trots?.fox)) break }
  type Pan = { bar: string[]; bond: number; today: number; feeds: Record<string, string>; w: number; overflow: boolean }
  const readPanel = () => p.evaluate(() => {
    const pn = document.querySelector<HTMLElement>('[data-panel="spirit"]'); if (!pn) return null
    const bar = pn.querySelector('[data-meal-bar]'), bd = pn.querySelector('[data-bond]'), r = pn.getBoundingClientRect()
    return { bar: (bar?.getAttribute('data-meal-bar') ?? '').split(',').filter(Boolean), bond: Number(bd?.getAttribute('data-bond') ?? -1), today: Number(bd?.getAttribute('data-bond-today') ?? -1),
      feeds: Object.fromEntries([...pn.querySelectorAll('[data-feed-meal]')].map(x => [x.getAttribute('data-feed-meal')!, `${x.getAttribute('data-feed-steep')}|${x.getAttribute('data-feed-bond')}`])), w: r.width, overflow: r.right > innerWidth + 0.5 || r.left < -0.5 }
  }) as Promise<Pan | null>
  const opts = () => p.evaluate(() => [...document.querySelectorAll('[data-talk-option]')].length)
  async function openPanel(): Promise<Pan | null> {
    for (let k = 0; k < 10; k++) {
      await sleep(3000)
      const t = await p.evaluate(() => { const q = (window as any).__spiritModel?.trots?.fox; return q ? { x: q.x, z: q.z, y: q.y, h: q.h } : null }) as { x: number; z: number; y: number; h: number } | null
      if (!t) { await sleep(500); continue }
      await aimAt(p, t.x, t.z, t.y - (await p.evaluate((x, z) => (window as any).__ather.ground(x, z), t.x, t.z) as number) + t.h * 0.5, 4)
      await p.keyboard.press('e'); await sleep(900)
      if (await opts()) {
        const picked = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-talk-option]')].find(x => (x.textContent ?? '').replace('›', '').trim().startsWith('Open')) as HTMLButtonElement | undefined; b?.click(); return !!b })
        if (!picked) return null
        await sleep(2000)
        return readPanel()
      }
      await p.keyboard.press('Escape'); await sleep(400)
    }
    return null
  }
  const d0 = await openPanel()
  ok(!!d0 && d0.bond === 0, `C her panel opens, bond 0 (${d0?.bond})`)
  ok(d0?.feeds[DISH] === 'water,water,water|11' && d0?.feeds['fruit:sunfruit:S'] === '|2' && d0?.feeds.grilled_rinn === 'water,water,water|4', `C graded values: A Moonberry dish bond 11, S Sunfruit raw 2, plain Grilled Rinn 4 (${JSON.stringify(d0?.feeds)})`)
  await shot('c-0-panel')
  await click(`[data-feed-meal="${DISH}"]`); await sleep(1000)
  const d1 = await readPanel()
  ok(!!d1 && d1.bond === 11 && d1.bar.join() === 'water,water,water', `C the A dish lands +11 bond, three Water (${d1?.bond}, ${d1?.bar.join()})`)
  await shot('c-1-fed')
  ok(errs.length === 0, `0 page errors ${errs.join(' | ')}`)
} finally { await br.close() }
console.log(fails ? `${fails} FAIL` : 'ALL PASS')
process.exit(fails ? 1 : 0)
