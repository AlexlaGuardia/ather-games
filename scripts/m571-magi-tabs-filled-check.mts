// BETA M571 (Alex 12-12 "Fill the other tabs"): the Magi hub's Cards, Taverns and Social tabs each show REAL content and no
// tab leaves a big empty band on a tall phone. Default /magi (hub b), per size, SIGNED OUT and SIGNED IN (dummy_cards511,
// the M511 test keeper; read-only here: no account writes beyond the idempotent upsert):
//   1. ★ Cards: signed out = a Sign in button + the picked collection's 24 cards (4 element rows x 6); signed in = the M511
//      deck editor (data-cards-tab=ready)
//   2. ★ Taverns: the hub look: the road panel (games played) + one card per tavern (3), each with its hero art LOADED
//   3. ★ Social: signed out = a Sign in button in the Friends panel; signed in = the friends list answered (a list or the empty line)
//   4. ★ no empty band taller than 30% of the viewport between the tab's title and the tab bar (union of the visible content
//      boxes at scroll 0; the largest uncovered vertical run)
//   5. 0 page errors. Shots: tab-<k>-<out|in>-<w>.jpg (the 390 ones are the look).
//   npx tsx scripts/m571-magi-tabs-filled-check.mts [--url https://ather.games] [--out docs/looks/m571-2026-12-12] [--sizes 390x844,1280x800] [--legs out,in]
// ⚠ the signed-in leg reads ATHER_SESSION_SECRET from .env and the LIVE accounts db: run from the repo root, on the box.
import puppeteer, { type Page } from 'puppeteer-core'
import { readFileSync, mkdirSync } from 'node:fs'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'

const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), out = flag('--out', 'docs/looks/m571-2026-12-12')
const SIZES = flag('--sizes', '390x844,1280x800').split(',').map(x => { const [w, h] = x.split('x').map(Number); return { w, h } })
const LEGS = flag('--legs', 'out,in').split(',')
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const fails: string[] = []
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails.push(m) }
const poll = async (fn: () => Promise<boolean>, ms = 20000, step = 300) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await sleep(step) } return false }
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

let cookie: string | null = null
if (LEGS.includes('in')) {
  if (!process.env.ATHER_SESSION_SECRET) {
    const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m)
    if (m) process.env.ATHER_SESSION_SECRET = m[1].trim()
  }
  const { mintSession } = await import('../src/lib/accounts/session')
  const { upsertGoogleAccount, claimUsername } = await import('../src/lib/accounts/db')
  const a = upsertGoogleAccount('dummy-m511-cards', null, null)
  if (!a.username) { const c = claimUsername(a.user_id, 'dummy_cards511'); if (!c.ok) throw new Error(`claim: ${JSON.stringify(c)}`) }
  cookie = mintSession(a.user_id, 'dummy_cards511')
}

/** the largest vertical run between the tab title's bottom and the tab bar's top that no visible content box covers */
async function emptyBand(p: Page, k: string) {
  return p.evaluate((k) => {
    const page = document.querySelector(`[data-home-tabpage="${k}"]`) as HTMLElement | null
    const nav = document.querySelector('[data-home-tabs]') as HTMLElement | null
    if (!page || !nav) return { band: 9999, top: 0, bottom: 0 }
    page.scrollTop = 0
    const title = page.querySelector('p') as HTMLElement
    const top = title.getBoundingClientRect().bottom, bottom = nav.getBoundingClientRect().top
    const runs: [number, number][] = []
    for (const el of page.querySelectorAll('*')) {
      if (el === title) continue
      const leaf = el.children.length === 0 || ['IMG', 'svg', 'BUTTON'].includes(el.tagName)
      if (!leaf) continue
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
      if (r.width < 4 || r.height < 4 || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue
      runs.push([Math.max(top, r.top), Math.min(bottom, r.bottom)])
    }
    runs.sort((a, b) => a[0] - b[0])
    let cur = top, band = 0
    for (const [a, b] of runs) { if (b <= a) continue; if (a > cur) band = Math.max(band, a - cur); cur = Math.max(cur, b) }
    band = Math.max(band, bottom - cur)
    return { band: Math.round(band), top: Math.round(top), bottom: Math.round(bottom) }
  }, k)
}

const br = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium-browser', protocolTimeout: 300000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  for (const leg of LEGS) for (const { w, h } of SIZES) {
    const phone = w < 800, tag = `${w} ${leg}`
    const ctx = await br.createBrowserContext()
    const p: Page = await ctx.newPage()
    const errs: string[] = []
    p.on('pageerror', e => errs.push(String((e as Error).message ?? e).slice(0, 160)))
    await skipMagiTutorial(p)
    if (phone) await p.setUserAgent(UA)
    await p.setViewport({ width: w, height: h, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 })
    if (leg === 'in' && cookie) await p.setCookie({ name: 'ather_session', value: cookie, domain: new URL(url).hostname, path: '/', httpOnly: true })
    const tap = async (sel: string) => { const el = await p.waitForSelector(sel, { visible: true, timeout: 15000 }); if (phone) await el!.tap(); else await el!.click() }
    await p.goto(`${url}/magi`, { waitUntil: 'networkidle2', timeout: 90000 })
    ok(await poll(async () => p.evaluate(() => { const b = document.querySelector('[data-home-tab="cards"]'); return !!b && Object.keys(b).some(k => k.startsWith('__reactProps')) }), 60000), `${tag} hub hydrated`)

    // 1. Cards
    await tap('[data-home-tab="cards"]')
    if (leg === 'out') {
      const c = await poll(async () => p.evaluate(() => {
        const rows = [...document.querySelectorAll('[data-home-deck-preview] [data-home-preview-row]')]
        return rows.length === 4 && rows.every(r => r.querySelectorAll('.grid > *').length === 6) && !!document.querySelector('[data-home-tabpage="cards"] [data-home-signin]')
      }))
      ok(c, `${tag} ★ Cards signed out: Sign in button + the collection's 24 cards (4 rows x 6)`)
    } else {
      ok(await poll(async () => !!(await p.$('[data-cards-tab="ready"]')), 30000), `${tag} ★ Cards signed in: the M511 deck editor is ready`)
    }
    await sleep(500)   // UI settle (images)
    let b = await emptyBand(p, 'cards')
    ok(b.band <= 0.3 * h, `${tag} ★ Cards: largest empty band ${b.band}px <= 30% of ${h}`)
    await p.screenshot({ path: `${out}/tab-cards-${leg}-${w}.jpg`, type: 'jpeg', quality: 80 })

    // 2. Taverns
    await tap('[data-home-tab="taverns"]')
    const t = await poll(async () => p.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-taverns-look="hub"] [data-tavern-card]')]
      const imgs = cards.map(c => c.querySelector('img[data-tavern-art]') as HTMLImageElement | null)
      return cards.length === 3 && imgs.every(i => !!i && i.complete && i.naturalWidth > 0) && !!document.querySelector('[data-taverns-road] [data-tavern-games]')
    }), 30000)
    ok(t, `${tag} ★ Taverns: road panel + 3 tavern cards, every hero art loaded`)
    const tv = await p.evaluate(() => [...document.querySelectorAll('[data-tavern-card]')].map(c => `${(c as HTMLElement).dataset.tavern}:${(c as HTMLElement).dataset.tavernOpen}`).join(' '))
    console.log(`   taverns ${tv}`)
    b = await emptyBand(p, 'taverns')
    ok(b.band <= 0.3 * h, `${tag} ★ Taverns: largest empty band ${b.band}px <= 30% of ${h}`)
    await p.screenshot({ path: `${out}/tab-taverns-${leg}-${w}.jpg`, type: 'jpeg', quality: 80 })

    // 3. Social
    await tap('[data-home-tab="social"]')
    const s = await poll(async () => p.evaluate((leg) => {
      const root = document.querySelector('[data-home-social]') as HTMLElement | null
      if (!root || !root.querySelector('[data-social-list]') || !root.querySelector('[data-social-soon]')) return false
      return leg === 'out' ? !!root.querySelector('[data-home-signin]') : root.dataset.socialFriends !== ''
    }, leg), 30000)
    const sf = await p.evaluate(() => (document.querySelector('[data-home-social]') as HTMLElement | null)?.dataset.socialFriends ?? null)
    ok(s, `${tag} ★ Social: Friends panel ${leg === 'out' ? 'with Sign in' : `answered (${sf} friends)`} + the coming-soon card`)
    b = await emptyBand(p, 'social')
    ok(b.band <= 0.3 * h, `${tag} ★ Social: largest empty band ${b.band}px <= 30% of ${h}`)
    await p.screenshot({ path: `${out}/tab-social-${leg}-${w}.jpg`, type: 'jpeg', quality: 80 })

    ok(errs.length === 0, `${tag} 0 page errors ${errs.join(' | ')}`)
    await ctx.close()
  }
} finally { await br.close() }
console.log(fails.length ? `FAIL ${fails.length}` : 'ALL PASS')
process.exit(fails.length ? 1 : 0)
