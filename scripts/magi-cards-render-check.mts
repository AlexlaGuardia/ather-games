// ── MAGI CARDS RENDER: a real-lobby deal shows cards (2026-12-03, play, URGENT "Magi shows only the table") ───────
// Loads /magi like a player (no flags unless --q), clicks Sit Down in the lobby, and counts the cards actually on
// the table: hand cards in the DOM AND visible (non-zero box, opacity > 0, on screen), plus the draw deck.
// PASS = >= 7 hand cards visible, draw deck visible, 0 page errors. Desktop 1280x800 by default, --phone = 390x844.
//   npx tsx scripts/magi-cards-render-check.mts [--url https://ather.games] [--q '?feel2=0'] [--phone] [--shot path]
import puppeteer from 'puppeteer-core'
import { skipMagiTutorial } from './lib/magi-tutorial.mts'  // M401 s5: the lesson offer now shows on desktop too
import { existsSync, readFileSync } from 'fs'
const flag = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const url = flag('--url', 'https://ather.games'), q = flag('--q', ''), shotPath = flag('--shot', '')
const phone = process.argv.includes('--phone'), owner = process.argv.includes('--owner') // --owner: sign in as the owner first (Alex's account path)
const exe = process.env.CHROME ?? ['/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const br = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] })
let fail = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fail++ }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
try {
  const p = await br.newPage()
  await skipMagiTutorial(p)  // M401 s5: past the first-visit lesson offer (desktop too)
  const errs: string[] = [], cons: string[] = []
  p.on('pageerror', e => errs.push(String(e)))
  p.on('console', m => { if (m.type() === 'error') cons.push(m.text()) })
  await p.evaluateOnNewDocument('self.__name = (f) => f') // tsx keepNames wraps named fns in __name
  if (phone) await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  else { const [w, h] = flag('--vp', '1280x800').split('x').map(Number); await p.setViewport({ width: w, height: h }) } // --vp WxH: e.g. the in-world card-table frame
  if (process.argv.includes('--signed')) { // --signed: a real signed-in keeper (the m368 dummy test account), Marks purse
    if (!process.env.ATHER_SESSION_SECRET) { const m = readFileSync('.env', 'utf8').match(/^ATHER_SESSION_SECRET=(.*)$/m); if (m) process.env.ATHER_SESSION_SECRET = m[1].trim() }
    const { mintSession } = await import('../src/lib/accounts/session')
    const { upsertGoogleAccount } = await import('../src/lib/accounts/db')
    const a = upsertGoogleAccount('dummy-m368-purse', null, null)
    await p.setCookie({ name: 'ather_session', value: mintSession(a.user_id, a.username ?? 'dummy_purse'), domain: new URL(url).hostname, path: '/', httpOnly: true })
  }
  const party = flag('--party', '') // --party CODE: a site party is set, so Sit Down goes to the networked table
  if (party) await p.evaluateOnNewDocument((c: string) => { try { localStorage.setItem('ather:mp:party', c) } catch { /* */ } }, party)
  if (owner) {
    if (!process.env.OWNER_KEY) throw new Error('OWNER_KEY not set')
    await p.goto(`${new URL(url).origin}/owner?key=${encodeURIComponent(process.env.OWNER_KEY)}`, { waitUntil: 'load', timeout: 60000 })
  }
  await p.goto(`${url}/magi${q}`, { waitUntil: 'networkidle2', timeout: 90000 })
  await p.waitForFunction(() => /Sit Down/.test(document.body.innerText), { timeout: 30000 }).catch(() => {})
  await sleep(1200)
  let sat = false
  for (const el of await p.$$('button')) {
    if (/Sit Down/.test(await el.evaluate(e => e.textContent ?? ''))) { await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await el.click(); sat = true; break }
  }
  ok(sat, 'clicked Sit Down in the lobby')
  await p.waitForSelector('[data-testid="magii-hand-card"]', { timeout: 30000 }).catch(() => {})
  await sleep(2500)
  const r = await p.evaluate(() => {
    const vis = (e: Element) => {
      const b = e.getBoundingClientRect(); if (b.width < 4 || b.height < 4) return false
      if (b.right < 0 || b.bottom < 0 || b.left > innerWidth || b.top > innerHeight) return false
      for (let n: Element | null = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false }
      return true
    }
    const hand = [...document.querySelectorAll('[data-testid="magii-hand-card"]')]
    const deck = document.querySelector('[data-testid="magii-draw"]')
    return { inDom: hand.length, visible: hand.filter(vis).length, deck: !!deck && vis(deck), phoneTable: !!document.querySelector('[data-testid="m376-phone-table"]'),
      feel2: document.querySelector('[data-feel2]')?.getAttribute('data-feel2') ?? null, text: document.body.innerText.slice(0, 300).replace(/\s+/g, ' ') }
  })
  console.log(JSON.stringify(r))
  if (shotPath) await p.screenshot({ path: shotPath })
  ok(r.visible >= 7, `hand cards visible >= 7 (dom ${r.inDom}, visible ${r.visible})`)
  ok(r.deck, 'draw deck visible')
  ok(errs.length === 0, `0 page errors ${errs.slice(0, 3).join(' | ')}`)
  if (cons.length) console.log('console errors:', cons.slice(0, 5).join(' | '))
} catch (e) { console.log('ERR', e); fail++ } finally { await br.close() }
console.log(fail ? `FAIL (${fail})` : 'ALL PASS')
process.exit(fail ? 1 : 0)
