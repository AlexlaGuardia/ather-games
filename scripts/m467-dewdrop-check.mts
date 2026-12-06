// M467 s1 check (Dewdrop basics) on prod, 1280x800 desktop + 390x844 phone:
//  #ready  the ready card shows best (both modes) + today's Daily leader (matches GET /api/arcade/leaderboard)
//  #pause  Esc pauses (score holds), P resumes, window blur pauses (desk); blur pauses (phone)
//  #hold   after a lost life the warren holds a beat (no second death within 2.5 s of standing still)
//  #daily  a Daily run that scores > 0 submits: our player id is on the board with the shown score
//  #again  Enter on the over screen goes back to the ready card (desk)
// Usage: npx tsx scripts/m467-dewdrop-check.mts [outdir] [baseUrl]
import { postLeg, boardLeg, blockedPosts, POST_BLOCKED, testPlayer } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? 'docs/looks/m467-2026-12-06'; mkdirSync(out, { recursive: true })
const url = process.argv[3] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }

const api = await (await fetch(`${url}/api/arcade/leaderboard?game=dewdrop`, { cache: 'no-store' })).json() as any
console.log('GET board', JSON.stringify(api).slice(0, 200))

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const errs: string[] = []
const text = (p: any, sel: string) => p.evaluate((s: string) => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? null, sel)
const has = (p: any, sel: string) => p.evaluate((s: string) => !!document.querySelector(s), sel)
const clickText = (p: any, t: string) => p.evaluate((t: string) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.toLowerCase().includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
// HUD score: the [data-score] hook, else the span after the 'dew' label (prod before this slice)
const score = (p: any) => p.evaluate(() => {
  const d = document.querySelector('[data-score]') ?? [...document.querySelectorAll('span')].find(s => s.textContent === 'dew')?.nextElementSibling
  return d ? +(d.textContent || 0) : -1
})
const lives = (p: any) => p.evaluate(() => {
  const d = document.querySelector('[data-lives]') ?? [...document.querySelectorAll('span')].find(s => s.textContent === 'dew')?.parentElement?.lastElementChild
  return d ? d.children.length : -1
})
const isOver = (p: any) => p.evaluate(() => /collared|warren cleared/i.test(document.body.innerText))

async function leg(tag: string, phone: boolean) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (phone) {
    await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  } else await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag} ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument('window.__name = (f) => f')
  await p.evaluateOnNewDocument(testPlayer(tag)) // a recognisable test row, never 'wanderer'
  const nb0 = blockedPosts().length // refused POSTs before this leg (desk + phone share one list)
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 })
  const tap = async (label: string) => {
    const b = await p.evaluate((l: string) => { const el = [...document.querySelectorAll('button')].find(x => (x.getAttribute('aria-label') || x.textContent || '').toLowerCase().includes(l)); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, label)
    if (b) await p.touchscreen.tap(b.x, b.y)
    return !!b
  }
  await p.goto(`${url}/dewdrop`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
  await shot(`${tag}-a-ready-endless`)
  check(await clickText(p, 'daily #'), `${tag}: daily mode picked`); await sleep(1500)

  // #ready: best + today's Daily leader
  const bestT = await text(p, '[data-ready-best]')
  check(!!bestT && /^best \d+$/.test(bestT), `${tag} #ready: ready card shows best ("${bestT}")`)
  const lead = await text(p, '[data-ready-leader]')
  if (api.top?.length) {
    const t0 = api.top[0]
    check(!!lead && lead.includes(t0.name) && lead.includes(String(t0.score)) && lead.includes(`#${api.number}`), `${tag} #ready: leader line ${t0.name} ${t0.score} ("${lead}")`)
  } else check(lead === null, `${tag} #ready: empty board -> no leader line (got "${lead}")`)
  await shot(`${tag}-b-ready-daily`)

  // start + roam left along the spawn row (eats dew), then let the Moglins come
  if (phone) { await tap('start'); await sleep(300); await tap('left') }
  else { await p.keyboard.press('Enter'); await sleep(300); await p.keyboard.down('ArrowLeft') }
  await sleep(1400)
  const s0 = await score(p)
  check(s0 > 0, `${tag}: the Dewbear ate dew (${s0})`)
  await shot(`${tag}-c-play`)

  // #pause
  if (!phone) {
    await p.keyboard.up('ArrowLeft')
    await p.keyboard.press('Escape'); await sleep(300)
    check(await has(p, '[data-pause]'), `${tag} #pause: Esc shows the pause card`)
    const a = await score(p), la = await lives(p); await sleep(3000); const b = await score(p), lb = await lives(p)
    check(a === b && la === lb, `${tag} #pause: the warren holds while paused (score ${a}->${b}, lives ${la}->${lb})`)
    await shot(`${tag}-d-paused`)
    await p.keyboard.press('p'); await sleep(300)
    check(!(await has(p, '[data-pause]')), `${tag} #pause: P resumes`)
  }
  await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(300)
  check(await has(p, '[data-pause]'), `${tag} #pause: window blur pauses`)
  if (phone) await shot(`${tag}-d-paused`)
  if (phone) await tap('resume'); else await p.keyboard.press('Escape')
  await sleep(300)
  check(!(await has(p, '[data-pause]')), `${tag} #pause: resume after blur`)

  // #hold: stand still; after the first lost life, the second must not come inside 2.5 s
  const l0 = await lives(p)
  let tLost = 0, tLost2 = 0
  const t0 = Date.now()
  while (Date.now() - t0 < 90000 && !(await isOver(p))) {
    const l = await lives(p)
    if (!tLost && l < l0) tLost = Date.now()
    if (tLost && !tLost2 && l < l0 - 1) tLost2 = Date.now()
    await sleep(100)
  }
  if (tLost && !tLost2) tLost2 = Date.now()
  check(!!tLost && tLost2 - tLost >= 2500, `${tag} #hold: second life lasts >= 2.5 s standing still (${tLost2 - tLost} ms)`)
  check(await isOver(p), `${tag}: run ends (collared)`)
  await sleep(2500)
  const shown = await p.evaluate(() => +(document.querySelector('.gx-value')?.textContent || -1))
  await shot(`${tag}-e-over`)

  // #daily: submitted on the over card
  if (shown > 0 && POST_BLOCKED) {
    // default: the POST was refused in-page; judge the body the game tried to send (n/r when right, no row written)
    const body = blockedPosts().slice(nb0).filter(x => x?.game === 'dewdrop').at(-1)
    postLeg(check, !!body && body.score === shown, `${tag} #daily: the run POSTs its shown score (${shown}) -> ${JSON.stringify(body ?? null)}`)
    await boardLeg(check, `${tag} #daily: board has our run (${shown})`, async () => false)
  } else if (shown > 0) {
    const me = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('arcade.player') || '{}').id } catch { return null } })
    const b2 = await (await fetch(`${url}/api/arcade/leaderboard?game=dewdrop`, { cache: 'no-store' })).json() as any
    const mine = (b2.top || []).find((e: any) => e.id === me)
    check(!!mine && mine.score === shown, `${tag} #daily: board has our run (${shown}) -> ${JSON.stringify(mine ?? null)}`)
  } else check(false, `${tag} #daily: run scored 0, nothing to submit`)

  // #again
  if (!phone) {
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
    await p.keyboard.press('Enter'); await sleep(800)
    check(await has(p, '[data-ready-best]') && !(await isOver(p)), `${tag} #again: Enter on the over card -> ready card`)
    await shot(`${tag}-f-again`)
  }
  await ctx.close()
}

try {
  await leg('desk', false)
  await leg('phone', true)
} finally { await br.close() }
check(errs.length === 0, `no page errors (${errs.join(' | ')})`)
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS')
process.exit(fails ? 1 : 0)
