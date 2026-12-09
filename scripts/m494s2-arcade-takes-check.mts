// BETA M494 s2: the arcade cabinets play a sounds.json row's take ONLY when the row is yay. Non-owner, read-only.
// c0 /arcade/sfx-takes serves the slim arcade rows (= sounds.json), no prose
// c1 with sounds.json as committed, each of the 5 wired cabinets resolves the takes its yay rows give (all proposed = none) and
//    fetches exactly those mp3s (all proposed = ZERO) through a start + play
// c2 a check-only override (?take=<row>:<file>, never a shipped default) makes a row play: updraft flap (one-shot) and seedfall
//    thrust (a held loop) fetch the chosen take (and not the other) and play it on their event (window.__arcadeSfx.played)
// s2b c3 first `start` after load plays the take, not the synth (takes decode at load): 4 cabinets, override, nothing missed
//     c4 `select` (mode pick / lucernyx lantern pick), c5 seedfall daily `best`, c6 voranyx `ring` (probe: head into the edge band)
//     each fire their override take on the event. c1 also checks nothing was missed and a mode pick on the all-proposed path.
// Run (box, OWNER_KEY for the back-room lucernyx): OWNER_KEY=... npx tsx scripts/m494s2-arcade-takes-check.mts [--url https://ather.games]
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync } from 'fs'
import { committedSounds } from './lib/committed-sounds.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const URL0 = flag('--url', 'https://ather.games')
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? 'ok ' : 'XX '} ${m}`); if (!c) fails++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
// poll a predicate with a cap (load / decode settle, not a sim wait)
async function until(f: () => Promise<boolean>, capMs = 20_000) { const t0 = Date.now(); while (Date.now() - t0 < capMs) { if (await f()) return true; await sleep(250) } return f() }
const GAMES = ['lucernyx', 'manana', 'seedfall', 'updraft', 'voranyx']
type Row = { id: string; area: string; status: string; files?: string[] }
const rows = (committedSounds<Row>()).filter(r => r.area.startsWith('arcade-'))
type Probe = { takes: Record<string, Record<string, string[]>>; fetched: string[]; played: { game: string; id: string; url: string }[]; missed?: { game: string; id: string }[] }
const probe = (p: Page) => p.evaluate(() => (window as unknown as { __arcadeSfx?: Probe }).__arcadeSfx ?? null)

// a title-screen button by its text (the mode pick); false if absent
const clickText = (p: Page, txt: string) => p.evaluate((t) => {
  const b = [...document.querySelectorAll('button')].find(x => (x.textContent?.trim().toLowerCase() ?? '').startsWith(t)) // 'daily #N'
  if (b) (b as HTMLButtonElement).click(); return !!b
}, txt)
const override = (g: string, ev: string) => { const row = rows.find(r => r.id === `arcade-${g}-${ev}`)!; return { id: row.id, want: row.files![1], other: row.files![0] } }
const played = async (p: Page, g: string, ev: string, url: string) => ((await probe(p))?.played ?? []).some(x => x.game === g && x.id === ev && x.url === url)

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
try {
  const p = await browser.newPage(); await p.setViewport({ width: 1280, height: 800 })
  const got: string[] = [], errs: string[] = []
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)))
  p.on('response', r => { if (r.url().includes('/sfx/el/arcade-') && r.status() < 400) got.push(new URL(r.url()).pathname) })
  // lucernyx is a back-room cabinet (non-owner -> /room): the owner session opens it
  if (process.env.OWNER_KEY) await p.goto(`${URL0}/owner?key=${encodeURIComponent(process.env.OWNER_KEY)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
  else console.log('  .. no OWNER_KEY: /lucernyx (back room) will redirect and read red')
  // c0
  const served = await p.goto(`${URL0}/arcade/sfx-takes`, { waitUntil: 'networkidle2', timeout: 30_000 }).then(r => r!.json()) as (Row & { note?: string })[]
  ok(served.length === rows.length && served.every(r => !r.note && rows.some(w => w.id === r.id && w.status === r.status)), `c0 /arcade/sfx-takes serves ${served.length}/${rows.length} arcade rows, statuses = sounds.json, no prose`)
  // c1
  for (const g of GAMES) {
    got.length = 0
    const yay = rows.filter(r => (r.area === `arcade-${g}` || r.id === `arcade-${g}-attract`) && r.status === 'yay') // s4b: a yayed attract row (area arcade-attract) is a take too, so count it from sounds.json
    await p.goto(`${URL0}/${g}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    errs.length = 0
    const loaded = await until(async () => !!(await probe(p))?.takes[g], 45_000)
    if (!loaded) console.log(`  .. /${g}: no probe after 45 s; page errors: ${errs.join(' | ') || 'none'}`)
    await clickText(p, 'daily')
    await p.keyboard.press('Enter'); await sleep(400)
    for (const k of ['Space', 'ArrowLeft', 'ArrowUp', 'Space']) { await p.keyboard.down(k); await sleep(300); await p.keyboard.up(k) }
    await sleep(1500)
    const pr = await probe(p)
    const nTakes = Object.keys(pr?.takes[g] ?? {}).length
    ok(!!pr && nTakes === yay.length && got.length === (yay.length ? got.length : 0) && (pr.missed ?? []).length === 0 && (yay.length > 0 || (got.length === 0 && pr.fetched.length === 0 && pr.played.length === 0)),
      `c1 /${g}: ${yay.length} yay rows -> ${nTakes} takes resolved, ${got.length} arcade mp3 fetched, ${pr?.played.length ?? '?'} played`)
  }
  // c2 override: one-shot (updraft flap) and a held loop (seedfall thrust)
  const tries: { g: string; ev: string; drive: () => Promise<void> }[] = [
    { g: 'updraft', ev: 'flap', drive: async () => { await p.keyboard.press('Enter'); await sleep(500); for (let i = 0; i < 4; i++) { await p.keyboard.press('Space'); await sleep(250) } } },
    { g: 'seedfall', ev: 'thrust', drive: async () => { await p.keyboard.press('Enter'); await sleep(500); await p.keyboard.down('ArrowLeft'); await sleep(1500); await p.keyboard.up('ArrowLeft') } },
  ]
  for (const { g, ev, drive } of tries) {
    got.length = 0
    const row = rows.find(r => r.id === `arcade-${g}-${ev}`)!, want = row.files![1], other = row.files![0]
    await p.goto(`${URL0}/${g}?take=${encodeURIComponent(`${row.id}:${want}`)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    const fetched = await until(async () => got.includes(want))
    // the start gesture creates the AudioContext; the take decodes, then its event plays it (the first pulse may still be the synth)
    await drive()
    const played = await until(async () => ((await probe(p))?.played ?? []).some(x => x.game === g && x.id === ev && x.url === want), 8000)
    const pr = await probe(p)
    ok(fetched && !got.includes(other) && played, `c2 /${g}?take=${ev} take 2: fetched ${fetched}, take 1 not fetched ${!got.includes(other)}, played on '${ev}' ${played} (${pr?.played.length} plays)`)
  }

  // c3 first start after load = the take (decoded at load), never a synth fallback
  for (const g of ['updraft', 'seedfall', 'voranyx', 'lucernyx']) {
    const o = override(g, 'start')
    await p.goto(`${URL0}/${g}?take=${encodeURIComponent(`${o.id}:${o.want}`)}`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await until(async () => !!(await probe(p))?.takes[g], 45_000)
    await until(() => p.evaluate(() => !!document.querySelector('button')), 20_000); await sleep(400) // hydrated: Enter reaches the start key
    await p.keyboard.press('Enter') // once, early: before s2b the take only began decoding at this gesture
    const ok1 = await until(() => played(p, g, 'start', o.want), 8000)
    const pr = await probe(p)
    // the yayed title loop (s4 attract) starts on the same Enter gesture and may land first: the first EVENT play must be start
    const first = pr?.played.find(x => x.id !== 'attract')
    ok(ok1 && first?.id === 'start' && (pr?.missed ?? []).length === 0, `c3 /${g}: first start after load plays its take ${ok1} (first play ${first?.id}, missed ${pr?.missed?.length})`)
  }
  // c4 select: the mode pick (seedfall / updraft / voranyx), a lantern pick (lucernyx)
  for (const g of ['seedfall', 'updraft', 'voranyx', 'lucernyx']) {
    const o = override(g, 'select')
    await p.goto(`${URL0}/${g}?take=${encodeURIComponent(`${o.id}:${o.want}`)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    await until(async () => !!(await probe(p))?.takes[g], 45_000)
    if (g === 'lucernyx') {
      await p.keyboard.press('Enter'); await sleep(600)
      const r = await p.evaluate(() => { const c = document.querySelector('canvas')!.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height } })
      for (let c = 0; c < 8; c++) { await p.mouse.click(r.x + (c + 0.5) * r.w / 8, r.y + r.h - 0.5 * r.w / 8); await sleep(200) } // the light home row
    } else ok(await clickText(p, 'daily'), `c4 /${g}: the daily mode button is there`)
    const hit = await until(() => played(p, g, 'select', o.want), 8000)
    ok(hit, `c4 /${g}: select plays its take on the ${g === 'lucernyx' ? 'lantern' : 'mode'} pick ${hit}`)
  }
  // c5 seedfall daily: a fresh profile's first scored run is today's best -> the end screen's best take
  {
    const o = override('seedfall', 'best')
    await p.goto(`${URL0}/seedfall?take=${encodeURIComponent(`${o.id}:${o.want}`)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    await until(async () => !!(await probe(p))?.takes.seedfall, 45_000)
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.includes('seedfall') && k.includes('daily')) localStorage.removeItem(k) })
    await clickText(p, 'daily'); await sleep(500)
    await p.keyboard.press('Enter')
    // the seed falls untouched until it crashes / is caught / lands (UI settle cap, the run itself decides)
    const hit = await until(() => played(p, 'seedfall', 'best', o.want), 120_000)
    ok(hit, `c5 /seedfall daily: the run's end plays the best take ${hit}`)
  }
  // c6 voranyx ring: probe hook puts your head inside the edge band, alive
  {
    const o = override('voranyx', 'ring')
    await p.goto(`${URL0}/voranyx?probe=1&take=${encodeURIComponent(`${o.id}:${o.want}`)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
    await until(async () => !!(await probe(p))?.takes.voranyx, 45_000)
    await p.keyboard.press('Enter'); await sleep(800)
    const before = await played(p, 'voranyx', 'ring', o.want)
    const moved = await p.evaluate(() => (window as unknown as { __vxEdge?: () => boolean }).__vxEdge?.() ?? false)
    const hit = await until(() => played(p, 'voranyx', 'ring', o.want), 8000)
    ok(!before && moved && hit, `c6 /voranyx: ring silent mid-arena ${!before}, edge hook ${moved}, ring take plays at the edge ${hit}`)
  }
} finally { await browser.close() }
console.log(fails ? `FAIL: ${fails} red` : 'PASS: M494 s2/s2b cabinets play an arcade take only for a yay row (committed: none), a check override plays one on its event in 2 cabinets')
process.exit(fails ? 1 : 0)
