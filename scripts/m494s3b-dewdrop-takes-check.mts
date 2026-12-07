// BETA M494 s3b: DEWDROP plays a sounds.json arcade-dewdrop-* row's take ONLY when the row is yay (the last unwired cabinet).
// Non-owner, read-only. Same probe as s2/s3 (window.__arcadeSfx from lib/arcade/sfx.ts).
// c1 with sounds.json as committed, /dewdrop resolves exactly the takes its yay rows give (all proposed = none) and, through a mode
//    pick + start + a few seconds of roaming (dewdrops eaten), fetches exactly those mp3s (all proposed = ZERO fetched, ZERO played)
// c2 a check-only override (?take=<row>:<file>, never a shipped default) plays its take on START: take 2 fetched, take 1 not
// c3 the same on an in-game event: 'drop' (a dewdrop hoovered while roaming)
// Run: npx tsx scripts/m494s3b-dewdrop-takes-check.mts [--url https://ather.games]   (EliteDesk: tools/edesk-check.sh)
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync } from 'fs'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
async function until(f: () => Promise<boolean>, capMs = 20_000) { const t0 = Date.now(); while (Date.now() - t0 < capMs) { if (await f()) return true; await sleep(250) } return f() }
const G = 'dewdrop'
type Row = { id: string; area: string; status: string; files?: string[] }
const allRows = JSON.parse(readFileSync('src/app/shimmer/open/shared/sounds.json', 'utf8')) as Row[]
const rows = allRows.filter(r => r.area === `arcade-${G}`)
type Probe = { takes: Record<string, Record<string, string[]>>; fetched: string[]; played: { game: string; id: string; url: string }[]; missed?: { game: string; id: string }[] }
const probe = (p: Page) => p.evaluate(() => (window as unknown as { __arcadeSfx?: Probe }).__arcadeSfx ?? null)
const clickText = (p: Page, txt: string) => p.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find(x => x.textContent?.trim().toLowerCase().startsWith(t))
  if (b) (b as HTMLButtonElement).click(); return !!b
}, txt)
const played = async (p: Page, ev: string, url?: string) => ((await probe(p))?.played ?? []).some(x => x.game === G && x.id === ev && (!url || x.url === url))
const score = (p: Page) => p.evaluate(() => (window as unknown as { __dewdrop?: { state: () => { score: number } | null } }).__dewdrop?.state()?.score ?? 0)
// roam: hold each direction in turn until `done` (dewdrops eaten / a take played) or the cap; the bear stops at walls, so cycle
async function roam(p: Page, done: () => Promise<boolean>, capMs = 30_000) {
  const t0 = Date.now(); let i = 0
  const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']
  while (Date.now() - t0 < capMs) {
    const k = keys[i++ % 4]; await p.keyboard.down(k)
    const hit = await until(done, 1500); await p.keyboard.up(k)
    if (hit) return true
  }
  return done()
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const got: string[] = [], errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  p.on('response', r => { if (r.url().includes('/sfx/el/arcade-') && r.status() < 400) got.push(new URL(r.url()).pathname) })
  const open = async (q = '') => {
    got.length = 0; errs.length = 0
    await p.goto(`${URL0}/${G}${q}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    const loaded = await until(async () => !!(await probe(p))?.takes[G], 45_000)
    await until(() => p.evaluate(() => !!document.querySelector('button')), 20_000); await sleep(400)
    return loaded
  }
  // c1 as committed
  const yay = [...rows, ...allRows.filter(r => r.id === `arcade-${G}-attract`)].filter(r => r.status === 'yay') // s4c: a yayed attract row (area arcade-attract) is a take too, so count it from sounds.json
  const loaded = await open()
  const picked = await clickText(p, 'daily'); await sleep(300)
  await p.keyboard.press('Enter'); await sleep(400)
  const ate = await roam(p, async () => (await score(p)) >= 50, 25_000)
  await sleep(1200)
  const pr = await probe(p)
  const nTakes = Object.keys(pr?.takes[G] ?? {}).length
  ok(loaded && picked && ate && nTakes === yay.length && (pr?.missed ?? []).length === 0 && (yay.length > 0 || (got.length === 0 && pr!.fetched.length === 0 && pr!.played.length === 0)),
    `c1 /${G}: probe ${loaded}, mode pick ${picked}, roamed + ate (score>=50) ${ate}; ${rows.length} rows, ${yay.length} yay -> ${nTakes} takes resolved, ${got.length} arcade mp3 fetched, ${pr?.played.length ?? '?'} played${errs.length ? ` (page errors: ${errs.join(' | ')})` : ''}`)
  // c2 start, c3 drop (in-game)
  for (const ev of ['start', 'drop']) {
    const row = rows.find(r => r.id === `arcade-${G}-${ev}`)!, want = row.files![1], other = row.files![0]
    await open(`?take=${encodeURIComponent(`${row.id}:${want}`)}`)
    const fetched = await until(async () => got.includes(want))
    const before = await played(p, ev, want)
    await p.keyboard.press('Enter') // START
    const hit = ev === 'start' ? await until(() => played(p, ev, want), 8000) : await roam(p, () => played(p, ev, want), 30_000)
    const q = await probe(p)
    ok(fetched && !got.includes(other) && !before && hit, `c${ev === 'start' ? 2 : 3} /${G}?take=${ev} take 2: fetched ${fetched}, take 1 not fetched ${!got.includes(other)}, silent before ${!before}, played on '${ev}' ${hit} (${q?.played.length} plays, missed ${q?.missed?.length ?? 0})`)
  }
} finally { await browser.close() }
console.log(fails ? `FAIL: ${fails} red` : 'PASS: M494 s3b dewdrop plays an arcade take only for a yay row (committed: none fetched, none played); an override plays its take on start and on an in-game dewdrop')
process.exit(fails ? 1 : 0)
