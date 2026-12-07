// BETA M494 s4: the arcade HALL's sounds (/arcade/all: hover, select, room loop; back + board ride SiteNav / DailyLeaderboard) and the
// title-screen ATTRACT loop in atherdash, gravitar, driftling, squall, rekindle (s4) + lucernyx, seedfall, updraft, voranyx (s4b) + dewdrop (s4c) + manana (s4d, Home), all through the yay gate (lib/arcade/sfx.ts probe
// window.__arcadeSfx: takes / fetched / played / looping / stopped). Read-only; OWNER_KEY opens the back-room lucernyx (its title card =
// the Lucernyx overlay before Start / the first lantern; without the key its legs read red).
// c1 as committed (all proposed): the hall + 11 cabinets fetch ZERO hall/attract mp3, play none, loop none, through a gesture + hover
// c2 a check-only override (?take=, never a shipped default) on the hall: the room loop starts on the first click and loops; hovering
//    a card plays the hover take; picking a card plays select and leaving the hall stops the room loop
// c3 override on 6 cabinets (atherdash, squall; s4b updraft, lucernyx; s4c dewdrop; s4d manana): the attract loop starts on the title after a gesture and stops the instant the run
//    starts (Enter), and does not come back during the run
// Run: [OWNER_KEY=...] npx tsx scripts/m494s4-hall-attract-check.mts [--url https://ather.games]   (EliteDesk: tools/edesk-check.sh)
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync } from 'fs'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
// poll a predicate with a cap (load / decode settle, not a sim wait)
async function until(f: () => Promise<boolean>, capMs = 20_000) { const t0 = Date.now(); while (Date.now() - t0 < capMs) { if (await f()) return true; await sleep(250) } return f() }
const GAMES = ['atherdash', 'gravitar', 'driftling', 'squall', 'rekindle', 'lucernyx', 'seedfall', 'updraft', 'voranyx', 'dewdrop', 'manana'] // s4b: + the 4; s4c: + dewdrop; s4d: + manana
type Row = { id: string; area: string; status: string; files?: string[] }
const rows = (JSON.parse(readFileSync('src/app/shimmer/open/shared/sounds.json', 'utf8')) as Row[]).filter(r => r.area === 'arcade-hall' || r.area === 'arcade-attract')
const file2 = (id: string) => rows.find(r => r.id === id)!.files![1]
type Probe = { takes: Record<string, Record<string, string[]>>; fetched: string[]; played: { game: string; id: string; url: string }[]; looping?: Record<string, string>; stopped?: { game: string; id: string; at: number }[] }
const probe = (p: Page) => p.evaluate(() => (window as unknown as { __arcadeSfx?: Probe }).__arcadeSfx ?? null)
const plays = async (p: Page, g: string, id: string) => ((await probe(p))?.played ?? []).filter(x => x.game === g && x.id === id).length
const isHallOrAttract = (u: string) => /\/sfx\/el\/arcade-(hall-|[a-z]+-attract-)/.test(u)

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] }) // a real browser's autoplay policy: "silent before a gesture" means it
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const got: string[] = [], errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  p.on('response', r => { if (isHallOrAttract(r.url()) && r.status() < 400) got.push(new URL(r.url()).pathname) })
  // s4b: lucernyx is a back-room cabinet (non-owner -> /room): the owner session opens it
  if (process.env.OWNER_KEY) await p.goto(`${URL0}/owner?key=${encodeURIComponent(process.env.OWNER_KEY)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
  else console.log('  .. no OWNER_KEY: /lucernyx (back room) will redirect and read red')
  const cardCenter = () => p.evaluate(() => {
    const a = document.querySelector('a[aria-label][href^="/"].absolute') as HTMLElement | null
    const r = a?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2, href: a!.getAttribute('href') } : null
  })
  // c1 as committed
  const yayHall = rows.filter(r => r.area === 'arcade-hall' && r.status === 'yay').length
  {
    got.length = 0; errs.length = 0
    await p.goto(`${URL0}/arcade/all`, { waitUntil: 'networkidle2', timeout: 30_000 })
    const loaded = await until(async () => !!(await probe(p))?.takes.hall, 30_000)
    await p.mouse.click(1240, 780); await sleep(400)
    const c = await cardCenter(); if (c) { await p.mouse.move(c.x, c.y); await sleep(300); await p.mouse.move(c.x, c.y + 40) }
    await sleep(1200)
    const pr = await probe(p)
    ok(loaded && yayHall === 0 && got.length === 0 && (pr?.fetched ?? []).length === 0 && (pr?.played ?? []).length === 0 && Object.keys(pr?.looping ?? {}).length === 0 && !!c,
      `c1 /arcade/all: ${yayHall} yay hall rows; probe ${loaded}; ${got.length} hall/attract mp3 fetched, ${pr?.played.length ?? '?'} played, loops ${JSON.stringify(pr?.looping ?? {})}, card ${!!c}${errs.length ? ` (page errors: ${errs.join(' | ')})` : ''}`)
  }
  for (const g of GAMES) {
    got.length = 0; errs.length = 0
    const at = rows.find(r => r.id === `arcade-${g}-attract`)!
    await p.goto(`${URL0}/${g}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    const loaded = await until(async () => !!(await probe(p))?.takes[g], 45_000)
    await sleep(400); await p.mouse.click(20, 780); await sleep(1500)
    const pr = await probe(p)
    ok(loaded && at.status !== 'yay' && got.length === 0 && !(pr?.takes[g] ?? {}).attract && (await plays(p, g, 'attract')) === 0 && !(pr?.looping ?? {})[`${g}:attract`],
      `c1 /${g}: attract row ${at.status}; ${got.length} hall/attract mp3 fetched, attract resolved ${!!(pr?.takes[g] ?? {}).attract}, attract plays ${await plays(p, g, 'attract')}${errs.length ? ` (page errors: ${errs.join(' | ')})` : ''}`)
  }
  // c2 hall override: hover + room (+ select)
  {
    got.length = 0
    const hv = file2('arcade-hall-hover'), rm = file2('arcade-hall-room'), se = file2('arcade-hall-select')
    const q = [`arcade-hall-hover:${hv}`, `arcade-hall-room:${rm}`, `arcade-hall-select:${se}`].map(v => `take=${encodeURIComponent(v)}`).join('&')
    await p.goto(`${URL0}/arcade/all?${q}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    const fetched = await until(async () => [hv, rm, se].every(f => got.includes(f)))
    await sleep(400)
    const before = (await probe(p))?.looping?.['hall:room']
    await p.mouse.click(1240, 780)
    const looping = await until(async () => (await probe(p))?.looping?.['hall:room'] === rm, 8000)
    const c = await cardCenter()
    if (c) { await p.mouse.move(c.x, c.y + 30); await sleep(100); await p.mouse.move(c.x, c.y) }
    const hovered = await until(async () => (await plays(p, 'hall', 'hover')) > 0, 5000)
    ok(fetched && !before && looping && hovered, `c2 /arcade/all?take= hover+room+select: fetched ${fetched}, silent before a gesture ${!before}, room loops after a click ${looping}, hover plays ${hovered}`)
    if (c) await p.mouse.click(c.x, c.y)
    const selected = await until(async () => (await plays(p, 'hall', 'select')) > 0, 5000)
    const left = await until(async () => p.evaluate(() => location.pathname !== '/arcade/all'), 15_000)
    const stopped = await until(async () => !(await probe(p))?.looping?.['hall:room'] && ((await probe(p))?.stopped ?? []).some(s => s.game === 'hall' && s.id === 'room'), 8000)
    ok(selected && left && stopped, `c2 pick a card (${c?.href}): select plays ${selected}, left the hall ${left}, room loop stopped ${stopped}`)
  }
  // c3 attract override on 2 cabinets: starts on the title after a gesture, stops the instant the run starts
  for (const g of ['atherdash', 'squall', 'updraft', 'lucernyx', 'dewdrop', 'manana']) { // s4c: + dewdrop (ready card; Enter = start); s4d: + manana (Home; the Endless button = run start)
    got.length = 0
    const id = `arcade-${g}-attract`, f = file2(id)
    await p.goto(`${URL0}/${g}?take=${encodeURIComponent(`${id}:${f}`)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    await until(async () => !!(await probe(p))?.takes[g], 45_000)
    const fetched = await until(async () => got.includes(f))
    await sleep(400)
    const before = !!(await probe(p))?.looping?.[`${g}:attract`]
    await p.mouse.click(20, 780)
    const looping = await until(async () => (await probe(p))?.looping?.[`${g}:attract`] === f, 8000)
    await sleep(800)
    const onTitle = await p.evaluate(() => location.pathname)
    if (g === 'manana') await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^Endless/.test(x.textContent ?? '')); (b as HTMLElement | undefined)?.click() })
    else await p.keyboard.press('Enter')
    const stopped = await until(async () => !(await probe(p))?.looping?.[`${g}:attract`] && ((await probe(p))?.stopped ?? []).some(s => s.game === g && s.id === 'attract'), 3000)
    const nPlays = await plays(p, g, 'attract')
    await p.mouse.click(20, 780); await sleep(1500) // a click mid-run must not bring it back
    const after = !!(await probe(p))?.looping?.[`${g}:attract`]
    const n2 = await plays(p, g, 'attract')
    ok(fetched && !before && looping && stopped && !after && n2 === nPlays, `c3 ${onTitle}?take=attract: fetched ${fetched}, silent before a gesture ${!before}, loops on the title ${looping}, stopped on run start ${stopped}, not back mid-run ${!after && n2 === nPlays} (${n2} plays)`)
  }
} finally { await browser.close() }
console.log(fails ? `FAIL: ${fails} red` : 'PASS: M494 s4 hall + attract sounds only through the yay gate (committed: none fetched/played); override: hall room loop + hover + select, attract loops on the title and stops on run start (atherdash, squall, updraft, lucernyx, dewdrop, manana), silent as committed in all 11')
process.exit(fails ? 1 : 0)
