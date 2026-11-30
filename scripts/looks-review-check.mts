// BETA M340 s1 — the look-review page on a real server: /shimmer/dev/looks as the owner at 1280x800.
// Asserts: ≥100 alex-look cards, a look image loads, a Keep click persists across reload (then the test vote is CLEARED through
// the same route, so reviews.json is left as it was), the image route 403s without the owner cookie and 400s off docs/looks.
// Run (box, owner): OWNER_KEY=... npx tsx scripts/looks-review-check.mts   (SITE=https://ather.games by default)
import puppeteer from 'puppeteer-core'

const SITE = process.env.SITE ?? 'https://ather.games'
const EXE = process.env.CHROME ?? '/usr/bin/chromium-browser'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (c: boolean, m: string) => { console.log(`  ${c ? '✓' : '✗'} ${m}`); if (!c) fails++ }

// Without the owner cookie: both doors shut.
const anonImg = await fetch(`${SITE}/shimmer/dev/looks/img?p=${encodeURIComponent('docs/looks/destination-map-2026-11-23.png')}`, { redirect: 'manual' })
ok(anonImg.status === 403, `image route without owner -> 403 (${anonImg.status})`)
const anonGet = await fetch(`${SITE}/shimmer/save-look-review`, { redirect: 'manual' })
ok(anonGet.status === 403, `review route without owner -> 403 (${anonGet.status})`)
const anonPost = await fetch(`${SITE}/shimmer/save-look-review`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"id":"M100","verdict":"keep"}', redirect: 'manual' })
ok(anonPost.status === 403, `review POST without owner -> 403 (${anonPost.status})`)

const KEY = process.env.OWNER_KEY
if (!KEY) { console.error('OWNER_KEY not set'); process.exit(2) }
const browser = await puppeteer.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1280,800'] })
let testId = ''
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 800 })
  await page.goto(`${SITE}/owner?key=${encodeURIComponent(KEY)}`, { waitUntil: 'networkidle2', timeout: 30_000 })
  await page.goto(`${SITE}/shimmer/dev/looks`, { waitUntil: 'networkidle2', timeout: 60_000 })
  await page.waitForSelector('[data-card]', { timeout: 30_000 }).catch(() => null)
  const n = await page.$$eval('[data-card]', els => els.length)
  ok(n >= 100, `page lists ≥100 cards (${n})`)

  // Off-docs/looks paths, as the owner: 400.
  const bad = await page.evaluate(async () => Promise.all(['.env', 'docs/looks/../../.env', 'docs/looks/../../public/favicon.png', 'src/app/layout.tsx', 'docs/looks/x.txt']
    .map(p => fetch(`/shimmer/dev/looks/img?p=${encodeURIComponent(p)}`).then(r => r.status))))
  ok(bad.every(s => s === 400), `image route off docs/looks -> 400 as owner (${bad.join(',')})`)

  // An image loads.
  const img = await page.$('img[data-look]')
  ok(!!img, 'a card carries a look image')
  if (img) {
    await img.evaluate(el => el.scrollIntoView())
    await page.waitForFunction((el: HTMLImageElement) => el.complete && el.naturalWidth > 0, { timeout: 20_000 }, img).catch(() => null)
    const w = await img.evaluate((el: HTMLImageElement) => el.naturalWidth)
    ok(w > 0, `the look image loaded (naturalWidth ${w})`)
  }
  const tries = await page.$$eval('a[data-try]', els => els.map(e => (e as HTMLAnchorElement).href))
  ok(tries.length > 0 && tries.every(h => h.startsWith('https://ather.games/shimmer?')), `Try it links point at ather.games/shimmer?flag (${tries.length}, e.g. ${tries[0]})`)
  await page.screenshot({ path: process.env.SHOT ?? '/tmp/looks-review.png' })

  // Keep on the first UNREVIEWED card persists across reload.
  testId = await page.$eval('[data-card]:not(:has([data-verdict]))', el => el.getAttribute('data-card') ?? '').catch(() => '')
  ok(!!testId, `an unreviewed card to test on (${testId})`)
  if (testId) {
    await page.click(`[data-card="${testId}"] button[data-v="keep"]`)
    await page.waitForSelector(`[data-card="${testId}"] [data-verdict="keep"]`, { timeout: 10_000 }).catch(() => null)
    await page.reload({ waitUntil: 'networkidle2' })
    await page.waitForSelector('[data-card]', { timeout: 30_000 }).catch(() => null)
    const v = await page.$eval(`[data-card="${testId}"] [data-verdict]`, el => el.getAttribute('data-verdict')).catch(() => null)
    ok(v === 'keep', `Keep on ${testId} persists across reload (${v})`)
    // Remove the test vote.
    const cl = await page.evaluate(async (id: string) => (await fetch('/shimmer/save-look-review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, verdict: 'clear' }) })).json(), testId)
    const after = await page.evaluate(async () => (await fetch('/shimmer/save-look-review', { cache: 'no-store' })).json()) as { reviews: Record<string, unknown> }
    ok(!!cl.ok && !(testId in after.reviews), `test vote on ${testId} cleared from reviews.json`)
    testId = ''
  }
} finally {
  await browser.close()
}
console.log(fails ? `FAIL ${fails}` : 'PASS')
process.exit(fails ? 1 : 0)
