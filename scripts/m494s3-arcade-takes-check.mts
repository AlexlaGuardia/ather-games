// BETA M494 s3: atherdash, gravitar, driftling, squall, rekindle play a sounds.json row's take ONLY when the row is yay.
// Non-owner, read-only (none of the 5 is a back-room cabinet). Same probe as s2 (window.__arcadeSfx from lib/arcade/sfx.ts).
// c1 with sounds.json as committed, each cabinet resolves the takes its yay rows give (all proposed = none) and fetches exactly those
//    mp3s (all proposed = ZERO fetched, ZERO played) through a mode pick + start + play
// c2 a check-only override (?take=<row>:<file>, never a shipped default) makes a row play on its event: start (one-shot) in atherdash,
//    driftling, squall; select (the title mode chip) in rekindle; thrust (a held loop) in gravitar. Take 2 fetched, take 1 not.
// Run: npx tsx scripts/m494s3-arcade-takes-check.mts [--url https://ather.games]   (EliteDesk: tools/edesk-check.sh)
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync } from 'fs'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
// poll a predicate with a cap (load / decode settle, not a sim wait)
async function until(f: () => Promise<boolean>, capMs = 20_000) { const t0 = Date.now(); while (Date.now() - t0 < capMs) { if (await f()) return true; await sleep(250) } return f() }
const GAMES = ['atherdash', 'gravitar', 'driftling', 'squall', 'rekindle']
type Row = { id: string; area: string; status: string; files?: string[] }
const rows = (JSON.parse(readFileSync('src/app/shimmer/open/shared/sounds.json', 'utf8')) as Row[]).filter(r => r.area.startsWith('arcade-'))
type Probe = { takes: Record<string, Record<string, string[]>>; fetched: string[]; played: { game: string; id: string; url: string }[]; missed?: { game: string; id: string }[] }
const probe = (p: Page) => p.evaluate(() => (window as unknown as { __arcadeSfx?: Probe }).__arcadeSfx ?? null)
// a title-screen mode button by the start of its text ('daily' also matches rekindle's 'daily #N'); false if absent
const clickText = (p: Page, txt: string) => p.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find(x => x.textContent?.trim().toLowerCase().startsWith(t))
  if (b) (b as HTMLButtonElement).click(); return !!b
}, txt)
const played = async (p: Page, g: string, ev: string, url: string) => ((await probe(p))?.played ?? []).some(x => x.game === g && x.id === ev && x.url === url)
const hydrated = (p: Page) => until(() => p.evaluate(() => !!document.querySelector('button')), 20_000)

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const got: string[] = [], errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  p.on('response', r => { if (r.url().includes('/sfx/el/arcade-') && r.status() < 400) got.push(new URL(r.url()).pathname) })
  // c1 as committed
  for (const g of GAMES) {
    got.length = 0; errs.length = 0
    const yay = rows.filter(r => (r.area === `arcade-${g}` || r.id === `arcade-${g}-attract`) && r.status === 'yay') // s4b: a yayed attract row (area arcade-attract) is a take too, so count it from sounds.json
    await p.goto(`${URL0}/${g}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    const loaded = await until(async () => !!(await probe(p))?.takes[g], 45_000)
    if (!loaded) console.log(`  .. /${g}: no probe after 45 s; page errors: ${errs.join(' | ') || 'none'}`)
    await hydrated(p); await sleep(300)
    const picked = await clickText(p, g === 'rekindle' ? 'endless' : 'daily'); await sleep(300)
    await p.keyboard.press('Enter'); await sleep(500)
    for (const k of ['Space', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'Space']) { await p.keyboard.down(k); await sleep(300); await p.keyboard.up(k) }
    await p.mouse.click(640, 420); await sleep(1500)
    const pr = await probe(p)
    const nTakes = Object.keys(pr?.takes[g] ?? {}).length
    ok(!!pr && picked && nTakes === yay.length && (pr.missed ?? []).length === 0 && (yay.length > 0 || (got.length === 0 && pr.fetched.length === 0 && pr.played.length === 0)),
      `c1 /${g}: mode pick ${picked}; ${yay.length} yay rows -> ${nTakes} takes resolved, ${got.length} arcade mp3 fetched, ${pr?.played.length ?? '?'} played${errs.length ? ` (page errors: ${errs.join(' | ')})` : ''}`)
  }
  // c2 override on the event
  const tries: { g: string; ev: string; drive: () => Promise<void> }[] = [
    { g: 'atherdash', ev: 'start', drive: async () => { await p.keyboard.press('Enter') } },
    { g: 'driftling', ev: 'start', drive: async () => { await p.keyboard.press('Enter') } },
    { g: 'squall', ev: 'start', drive: async () => { await p.keyboard.press('Enter') } },
    { g: 'rekindle', ev: 'select', drive: async () => { await clickText(p, 'endless') } },
    { g: 'gravitar', ev: 'thrust', drive: async () => { await p.keyboard.down('ArrowUp'); await sleep(1600); await p.keyboard.up('ArrowUp') } }, // held: loops
  ]
  for (const { g, ev, drive } of tries) {
    got.length = 0
    const row = rows.find(r => r.id === `arcade-${g}-${ev}`)!, want = row.files![1], other = row.files![0]
    await p.goto(`${URL0}/${g}?take=${encodeURIComponent(`${row.id}:${want}`)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    await until(async () => !!(await probe(p))?.takes[g], 45_000)
    const fetched = await until(async () => got.includes(want))
    await hydrated(p); await sleep(400)
    const before = await played(p, g, ev, want)
    await drive()
    const hit = await until(() => played(p, g, ev, want), 8000)
    const pr = await probe(p)
    ok(fetched && !got.includes(other) && !before && hit, `c2 /${g}?take=${ev} take 2: fetched ${fetched}, take 1 not fetched ${!got.includes(other)}, silent before ${!before}, played on '${ev}' ${hit} (${pr?.played.length} plays, missed ${pr?.missed?.length ?? 0})`)
  }
} finally { await browser.close() }
console.log(fails ? `FAIL: ${fails} red` : 'PASS: M494 s3 atherdash/gravitar/driftling/squall/rekindle play an arcade take only for a yay row (committed: none); an override plays its take on start/select (one-shot) and thrust (held)')
process.exit(fails ? 1 : 0)
