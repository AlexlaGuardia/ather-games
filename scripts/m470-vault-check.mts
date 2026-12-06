// M470 s1 check (Vault basics) on prod, 1280x800 desktop + 390x844 phone:
//  #title  the page opens on a title card (card art, VAULT, mode chips, START, best, daily leader), not the locked stage list
//  #start  picking endless + Enter launches a run (score climbs); story START opens the trail
//  #mouse  a click on the game screen vaults (desk); the deck VAULT button vaults (phone)
//  #pause  Esc pauses (score holds), P resumes, window blur pauses
//  #daily  a Daily run that scores > 0 submits (name jin-check): our id is on the board with the shown score
//  #again  Enter on the result card restarts the same crossing (desk)
// Usage: npx tsx scripts/m470-vault-check.mts [outdir] [baseUrl]
import { postLeg, boardLeg, blockedPosts, POST_BLOCKED, testPlayer } from './lib/arcade-post-guard.mts'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2] ?? 'docs/looks/m470-2026-12-06'; mkdirSync(out, { recursive: true })
const url = process.argv[3] ?? 'https://ather.games'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let fails = 0
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) fails++ }

const api = await (await fetch(`${url}/api/arcade/leaderboard?game=vault`, { cache: 'no-store' })).json() as any
console.log('GET board', JSON.stringify(api).slice(0, 200))

const br = await puppeteer.launch({ protocolTimeout: 300000, executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'] })
const errs: string[] = []
const text = (p: any, sel: string) => p.evaluate((s: string) => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? null, sel)
const has = (p: any, sel: string) => p.evaluate((s: string) => !!document.querySelector(s), sel)
const clickText = (p: any, t: string) => p.evaluate((t: string) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent?.toLowerCase().includes(t)); (b as HTMLButtonElement | undefined)?.click(); return !!b }, t)
// HUD score: [data-score], else the span after the 'crossing' label (prod before this slice)
const score = (p: any) => p.evaluate(() => {
  const d = document.querySelector('[data-score]') ?? [...document.querySelectorAll('span')].find(s => s.textContent === 'crossing')?.nextElementSibling
  return d ? +(d.textContent || 0) : -1
})
const jumps = (p: any) => p.evaluate(() => +(document.querySelector('[data-jumps]')?.getAttribute('data-jumps') ?? -1))
const isOver = (p: any) => p.evaluate(() => /the grey takes the light/i.test(document.body.innerText))

async function leg(tag: string, phone: boolean) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage()
  if (phone) {
    await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  } else await p.setViewport({ width: 1280, height: 800 })
  p.on('pageerror', e => errs.push(`${tag} ${String(e).slice(0, 200)}`))
  await p.evaluateOnNewDocument(`window.__name = (f) => f; try { localStorage.setItem('arcade.player', JSON.stringify({ id: 'jinchk${tag}' + Date.now().toString(36), name: 'jin-check-${tag}' })) } catch {}`)
  const nb0 = blockedPosts().length // refused POSTs before this leg (desk + phone share one list)
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 })
  const tapAt = async (label: string) => {
    const b = await p.evaluate((l: string) => { const el = [...document.querySelectorAll('button')].find(x => (x.getAttribute('aria-label') || x.textContent || '').toLowerCase().includes(l)); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, label)
    if (b) await p.touchscreen.tap(b.x, b.y)
    return !!b
  }
  await p.goto(`${url}/vault`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1500)
  await shot(`${tag}-a-open`)

  // #title
  check(await has(p, '[data-vault-title]'), `${tag} #title: opens on the title card`)
  const lockedList = await p.evaluate(() => /locked/i.test(document.body.innerText) || document.querySelectorAll('button[disabled]').length > 2)
  check(!lockedList, `${tag} #title: no locked stage list on first view`)
  const bestT = await text(p, '[data-title-best]')
  check(!!bestT && /^best \d+$/.test(bestT), `${tag} #title: best line ("${bestT}")`)
  const lead = await text(p, '[data-title-leader]')
  if (api.top?.length) {
    const t0 = api.top[0]
    check(!!lead && lead.includes(t0.name) && lead.includes(String(t0.score)), `${tag} #title: leader line ${t0.name} ${t0.score} ("${lead}")`)
  } else check(lead === null, `${tag} #title: empty board -> no leader line (got "${lead}")`)

  // #start: story START -> trail (desk only, then back)
  if (!phone) {
    await p.keyboard.press('Enter'); await sleep(700)
    const trail = await p.evaluate(() => /first light/i.test(document.body.innerText))
    check(trail && !(await has(p, '[data-vault-title]')), `${tag} #start: story START opens the trail`)
    await shot(`${tag}-b-trail`)
    await p.goto(`${url}/vault`, { waitUntil: 'networkidle2', timeout: 120000 }); await sleep(1200)
  }

  // daily run: pick the chip, START
  check(await clickText(p, 'daily #'), `${tag}: daily chip`); await sleep(500)
  await shot(`${tag}-c-title-daily`)
  if (phone) await tapAt('start'); else await p.keyboard.press('Enter')
  await sleep(900)
  const s0 = await score(p)
  check(s0 > 0, `${tag} #start: START launches a run (score ${s0})`)

  // #mouse / deck vault
  const j0 = await jumps(p)
  if (phone) await tapAt('vault')
  else {
    const c = await p.evaluate(() => { const r = document.querySelector('canvas')!.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    await p.mouse.move(c.x, c.y); await p.mouse.down(); await sleep(120); await p.mouse.up()
  }
  await sleep(250)
  const j1 = await jumps(p)
  check(j0 >= 0 && j1 > j0, `${tag} #mouse: ${phone ? 'deck VAULT' : 'click on the screen'} vaults (jumps ${j0}->${j1})`)
  await shot(`${tag}-d-play`)

  // #pause
  if (!phone && !(await isOver(p))) {
    await p.keyboard.press('Escape'); await sleep(300)
    check(await has(p, '[data-pause]'), `${tag} #pause: Esc shows the pause card`)
    const a = await score(p); await sleep(2000); const b = await score(p)
    check(a === b && a > 0, `${tag} #pause: the crossing holds while paused (${a}->${b})`)
    await shot(`${tag}-e-paused`)
    await p.keyboard.press('p'); await sleep(300)
    check(!(await has(p, '[data-pause]')), `${tag} #pause: P resumes`)
  }
  if (!(await isOver(p))) {
    await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(300)
    check(await has(p, '[data-pause]'), `${tag} #pause: window blur pauses`)
    if (phone) { await shot(`${tag}-e-paused`); await tapAt('resume') } else await p.keyboard.press('Escape')
    await sleep(300)
    check(!(await has(p, '[data-pause]')), `${tag} #pause: resume after blur`)
  }

  // run on until the grey takes it (no more input)
  const t0 = Date.now()
  while (Date.now() - t0 < 60000 && !(await isOver(p))) await sleep(200)
  check(await isOver(p), `${tag}: run ends`)
  await sleep(2500)
  const shown = await p.evaluate(() => +(document.querySelector('.gx-value')?.textContent || -1))
  await shot(`${tag}-f-over`)

  // #daily
  if (shown > 0 && POST_BLOCKED) {
    // default: the POST was refused in-page; judge the body the game tried to send (n/r when right, no row written)
    const body = blockedPosts().slice(nb0).filter(x => x?.game === 'vault').at(-1)
    postLeg(check, !!body && body.score === shown, `${tag} #daily: the run POSTs its shown score (${shown}) -> ${JSON.stringify(body ?? null)}`)
    await boardLeg(check, `${tag} #daily: board has our run (${shown})`, async () => false)
  } else if (shown > 0) {
    const me = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('arcade.player') || '{}').id } catch { return null } })
    const b2 = await (await fetch(`${url}/api/arcade/leaderboard?game=vault`, { cache: 'no-store' })).json() as any
    const mine = (b2.top || []).find((e: any) => e.id === me)
    check(!!mine && mine.score === shown && /^jin-check/.test(mine.name), `${tag} #daily: board has our run (${shown}) -> ${JSON.stringify(mine ?? null)}`)
  } else check(false, `${tag} #daily: run scored 0, nothing to submit`)

  // #again
  if (!phone) {
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
    await p.keyboard.press('Enter'); await sleep(800)
    check(!(await isOver(p)) && /start/i.test(await p.evaluate(() => document.body.innerText)), `${tag} #again: Enter on the result card -> the crossing's ready card`)
    await shot(`${tag}-g-again`)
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
