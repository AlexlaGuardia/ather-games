// BETA M569 prod check (non-owner, no WebGL: safe on the box): EYUUN'S BOOKSTORE, SPIRIT TALES BY SERIES.
// At 1280x800 and 390x844, /bookstore must show:
//   1. four Spirit Tales series shelves in order Bonn, Benji, Tess, Otto (data-shelf spirit-tales:<series>), headed by the series name
//   2. every READY id on its own series shelf, in id order, with a real cover (img loaded, naturalWidth > 0, not cover-pending)
//   3. every READY id plays: open the book, tap chapter 1, the <audio> loads metadata with duration > 0 and its src answers 200 (HEAD)
//   4. no PENDING id anywhere on the page; 5. 0 page errors
//   npx tsx scripts/m569-bookstore-check.mts [--url https://ather.games] [--shots dir]
import puppeteer, { type Page } from 'puppeteer-core'
import { mkdirSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), shots = flag('--shots', '')
if (shots) mkdirSync(shots, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0; const ok = (c: unknown, m: string) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

const SERIES: Array<[string, string, number[]]> = [
  ['bonn', 'Bonn', [1, 2, 3, 4, 5, 11]],
  ['benji', 'Benji', [201, 203, 204, 205, 206]],
  ['tess', 'Tess', [301, 302, 303, 304]],
  ['otto', 'Otto', [403, 404, 405]],
]
const PENDING = [6, 7, 8, 9, 10, 202, 207, 305, 401, 402, 406, 407]

async function leg(p: Page, tag: string, w: number, h: number) {
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500 })
  await p.goto(`${url}/bookstore`, { waitUntil: 'networkidle2', timeout: 90000 })
  await sleep(800)
  const shelves = await p.$$eval('section[data-shelf^="spirit-tales:"]', els => els.map(e => ({
    key: e.getAttribute('data-shelf'), head: e.querySelector('h2')?.textContent ?? '',
    ids: [...e.querySelectorAll('[data-book-id]')].map(b => +b.getAttribute('data-book-id')!),
  })))
  ok(JSON.stringify(shelves.map(s => s.key)) === JSON.stringify(SERIES.map(s => `spirit-tales:${s[0]}`)),
    `${tag}: four series shelves in order (${shelves.map(s => s.key).join(', ')})`)
  for (const [key, label, ids] of SERIES) {
    const s = shelves.find(x => x.key === `spirit-tales:${key}`)
    ok(s && s.head.trim().endsWith(label), `${tag}: ${key} shelf headed "${s?.head.trim()}"`)
    ok(s && JSON.stringify(s.ids) === JSON.stringify(ids), `${tag}: ${key} holds ${JSON.stringify(ids)} in order (got ${JSON.stringify(s?.ids)})`)
  }
  const allIds = await p.$$eval('[data-book-id]', els => els.map(e => +e.getAttribute('data-book-id')!))
  const leaked = PENDING.filter(id => allIds.includes(id))
  ok(leaked.length === 0, `${tag}: no pending id on the page (leaked ${JSON.stringify(leaked)})`)
  const pendingCovers = await p.$$eval('img', els => els.filter(e => /cover-pending/.test((e as HTMLImageElement).src)).length)
  ok(pendingCovers === 0, `${tag}: no cover-pending image on the page`)
  if (shots) await p.screenshot({ path: `${shots}/top-${w}.jpg`, type: 'jpeg', quality: 80 })

  for (const [key, , ids] of SERIES) {
    for (const id of ids) {
      const sel = `[data-book-id="${id}"]`
      await p.$eval(sel, e => e.scrollIntoView({ block: 'center' }))
      const cover = await p.waitForFunction((s: string) => {
        const img = document.querySelector(`${s} img`) as HTMLImageElement | null
        return img && img.complete && img.naturalWidth > 0 ? { src: img.src, w: img.naturalWidth } : null
      }, { timeout: 30000 }, sel).then(h => h.jsonValue() as Promise<{ src: string; w: number }>).catch(() => null)
      ok(cover && !/cover-pending/.test(cover.src), `${tag}: ${id} cover loaded (${cover ? cover.src.split('/').pop() + ' ' + cover.w + 'px' : 'none'})`)
      await p.click(`${sel} > button`)
      await p.waitForSelector(`${sel} li button`, { timeout: 10000 })
      await p.click(`${sel} li button`)
      const au = await p.waitForFunction(() => {
        const a = document.querySelector('audio') as HTMLAudioElement | null
        return a && a.src && a.readyState >= 1 && isFinite(a.duration) && a.duration > 0 ? { src: a.src, d: a.duration } : null
      }, { timeout: 30000 }).then(h => h.jsonValue() as Promise<{ src: string; d: number }>).catch(() => null)
      const status = au ? await p.evaluate(async (s: string) => (await fetch(s, { method: 'HEAD' })).status, au.src) : 0
      ok(au && au.d > 0 && status === 200, `${tag}: ${id} ch1 plays (${au ? au.src.split('/').pop() + ' ' + au.d.toFixed(0) + 's' : 'no audio'}, HEAD ${status})`)
      // close the chapter list again so the shelf stays the shelf
      await p.click(`${sel} > button`)
      if (shots && key === 'otto' && id === 405) await p.screenshot({ path: `${shots}/playing-${w}.jpg`, type: 'jpeg', quality: 80 })
    }
  }
  await p.evaluate(() => (document.querySelector('audio') as HTMLAudioElement | null)?.pause())
  if (shots) {
    await p.$eval('section[data-shelf="spirit-tales:bonn"]', e => e.scrollIntoView({ block: 'start' }))
    await sleep(600)
    await p.screenshot({ path: `${shots}/shelves-${w}.jpg`, type: 'jpeg', quality: 80, fullPage: true })
  }
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
try {
  for (const [tag, w, h] of [['desktop', 1280, 800], ['phone', 390, 844]] as const) {
    const p = await browser.newPage()
    const errs: string[] = []
    p.on('pageerror', e => errs.push(String(e)))
    await leg(p, tag, w, h)
    ok(errs.length === 0, `${tag}: 0 page errors${errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''}`)
    await p.close()
  }
} finally { await browser.close() }
console.log(fails ? `FAIL ${fails}` : 'ALL PASS')
process.exit(fails ? 1 : 0)
